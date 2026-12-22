/**
 * GET /api/gamify?site=example.com
 *
 * Reads one public page and returns what people can do there, never the page itself, so it cannot be used as a proxy.
 * The quests are worked out in the browser from these signals (src/lib/gamify/engine.ts).
 */
import { extractSignals, MAX_HTML } from '../src/lib/gamify/signals.js';
import { parseSite } from '../src/lib/gamify/request.js';
import { fetchPage, PageError } from './_fetchPage.js';

export const config = { maxDuration: 15 };

const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 10;
const hits = new Map<string, number[]>();

/** Best effort: memory is per instance. Put a Vercel Firewall rule on this path for a hard limit. */
function allow(client: string, now = Date.now()): boolean {
  if (hits.size > 5_000) hits.clear();
  const recent = (hits.get(client) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) return false;
  hits.set(client, [...recent, now]);
  return true;
}

const reply = (status: number, body: unknown, cache = 'no-store') =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cache } });

export async function GET(request: Request): Promise<Response> {
  const site = parseSite(new URL(request.url, 'http://localhost').searchParams.get('site') ?? '');
  if (!site) return reply(400, { ok: false, code: 'invalid_site' });
  const client = (request.headers.get('x-real-ip') ?? request.headers.get('x-forwarded-for') ?? 'unknown').split(',')[0].trim();
  if (!allow(client)) return reply(429, { ok: false, code: 'rate_limited' });
  try {
    const page = await fetchPage(`https://${site}`, { maxBytes: MAX_HTML });
    // The CDN keeps each answer for an hour, so a shared link does not fetch the site again for every visitor.
    return reply(200, { ok: true, host: new URL(page.url).hostname, signals: extractSignals(page.html) }, 'public, max-age=0, s-maxage=3600');
  } catch (cause) {
    return reply(200, { ok: false, code: cause instanceof PageError ? cause.code : 'unreachable' });
  }
}
