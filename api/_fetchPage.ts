/**
 * Fetches a public web page a visitor named, and nothing else.
 *
 * The address is checked where the socket connects, not before, so a name that resolves to a private address,
 * or changes its answer between two lookups, is still refused. Every redirect goes through the same checks.
 */
import { lookup as dnsLookup, type LookupAddress } from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import { BlockList, isIP, type LookupFunction } from 'node:net';
import { createBrotliDecompress, createGunzip, createInflate } from 'node:zlib';

export type FetchFailure = 'blocked_address' | 'not_found' | 'refused' | 'not_html' | 'timeout' | 'unreachable';

export class PageError extends Error {
  constructor(readonly code: FetchFailure) {
    super(code);
  }
}

const v4 = new BlockList();
for (const [net, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15],
  ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const) v4.addSubnet(net, bits, 'ipv4');

/** IPv6 is allowed only from the public range, minus the blocks in it that wrap or stand in for other addresses. */
const v6Public = new BlockList();
v6Public.addSubnet('2000::', 3, 'ipv6');
const v6 = new BlockList();
for (const [net, bits] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20]] as const) v6.addSubnet(net, bits, 'ipv6');

export function isPublicAddress(ip: string): boolean {
  const family = isIP(ip);
  if (family === 4) return !v4.check(ip, 'ipv4');
  if (family === 6) return v6Public.check(ip, 'ipv6') && !v6.check(ip, 'ipv6');
  return false;
}

const publicLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true }, (err, found) => {
    if (err) return callback(err, '', 0);
    const addresses = found as LookupAddress[];
    if (addresses.length === 0 || !addresses.every((a) => isPublicAddress(a.address))) return callback(new PageError('blocked_address'), '', 0);
    if (options.all) return (callback as unknown as (e: null, a: LookupAddress[]) => void)(null, addresses);
    callback(null, addresses[0].address, addresses[0].family);
  });
};

export function assertPublicUrl(url: URL): void {
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new PageError('blocked_address');
  if (url.port || url.username || url.password) throw new PageError('blocked_address');
  // Literal addresses never reach `lookup`, so they are checked here.
  if (isIP(host) ? !isPublicAddress(host) : !host.includes('.')) throw new PageError('blocked_address');
}

type Step = { redirect: string } | { html: string };

function getOnce(url: URL, maxBytes: number, signal: AbortSignal): Promise<Step> {
  assertPublicUrl(url);
  return new Promise<Step>((resolve, reject) => {
    const request = (url.protocol === 'https:' ? https : http).get(
      url,
      {
        lookup: publicLookup,
        signal,
        agent: false,
        headers: { 'user-agent': 'GamiSiteCheck/1.0 (+https://gamiprotocol.io/gamify)', accept: 'text/html,application/xhtml+xml', 'accept-encoding': 'gzip, br, deflate' },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        const fail = (code: FetchFailure) => {
          res.destroy();
          reject(new PageError(code));
        };
        if (status >= 300 && status < 400 && res.headers.location) {
          res.destroy();
          return resolve({ redirect: res.headers.location });
        }
        if (status === 404 || status === 410) return fail('not_found');
        if (status < 200 || status >= 300) return fail('refused');
        if (!/text\/html|application\/xhtml/i.test(res.headers['content-type'] ?? '')) return fail('not_html');

        const encoding = (res.headers['content-encoding'] ?? '').toLowerCase();
        const unzip = encoding === 'gzip' ? createGunzip() : encoding === 'br' ? createBrotliDecompress() : encoding === 'deflate' ? createInflate() : null;
        const stream = unzip ? res.pipe(unzip) : res;
        const chunks: Buffer[] = [];
        let size = 0;
        const done = () => resolve({ html: Buffer.concat(chunks).subarray(0, maxBytes).toString('utf8') });
        // The cap is on the unpacked size, so a small file cannot expand into a huge one.
        stream.on('data', (chunk: Buffer) => {
          chunks.push(chunk);
          size += chunk.length;
          if (size >= maxBytes) {
            done();
            res.destroy();
            unzip?.destroy();
          }
        });
        stream.on('end', done);
        stream.on('error', reject);
        res.on('error', reject);
      },
    );
    request.on('error', reject);
  });
}

export async function fetchPage(start: string, { maxBytes = 1_000_000, timeoutMs = 9_000, maxRedirects = 4 } = {}): Promise<{ url: string; html: string }> {
  const signal = AbortSignal.timeout(timeoutMs);
  try {
    let url = new URL(start);
    for (let hop = 0; hop <= maxRedirects; hop += 1) {
      const step = await getOnce(url, maxBytes, signal);
      if ('html' in step) return { url: url.href, html: step.html };
      url = new URL(step.redirect, url);
    }
    throw new PageError('unreachable');
  } catch (cause) {
    if (cause instanceof PageError) throw cause;
    throw new PageError(signal.aborted ? 'timeout' : 'unreachable');
  }
}
