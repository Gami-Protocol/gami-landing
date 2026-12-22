/** The one box: a link goes to `?site=`, anything else to `?for=`. Both make a page that can be shared. */
import { normaliseOrigin } from '../partners.js';

export type Target = { kind: 'site'; site: string } | { kind: 'topic'; topic: string };

const cleanTopic = (raw: string) =>
  raw.normalize('NFKC').replace(/[^\p{L}\p{N} &'’+-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 40).trim();

/** A public web address as `host/path`, or null. Query strings are dropped: they can carry private tokens. */
export function parseSite(raw: string): string | null {
  const text = raw.trim();
  if (!text || /\s/.test(text) || text.includes('@') || text.length > 300) return null;
  const https = text.replace(/^http:\/\//i, 'https://');
  if (!normaliseOrigin(https)) return null;
  const url = new URL(/^https:\/\//i.test(https) ? https : `https://${https}`);
  if (url.port || !/\.[a-z][a-z0-9-]*$/i.test(url.hostname)) return null;
  return url.hostname + (url.pathname === '/' ? '' : url.pathname.replace(/\/+$/, ''));
}

export function parseTarget(raw: string): Target | null {
  const site = parseSite(raw);
  if (site) return { kind: 'site', site };
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(raw.trim())) return null;
  const topic = cleanTopic(raw);
  return topic.length >= 2 ? { kind: 'topic', topic } : null;
}

export const targetHref = (t: Target) => (t.kind === 'site' ? `/gamify?site=${encodeURIComponent(t.site)}` : `/gamify?for=${encodeURIComponent(t.topic)}`);

export function readTarget(search: string): Target | null {
  const q = new URLSearchParams(search);
  const site = parseSite(q.get('site') ?? '');
  if (site) return { kind: 'site', site };
  const topic = cleanTopic(q.get('for') ?? '');
  return topic.length >= 2 ? { kind: 'topic', topic } : null;
}

/** The name to show for a site. A long page title is a slogan ("Learn to code for free"), so the address is used instead. */
export function siteName(title: string | null, host: string): string {
  const short = title && title.length <= 30 && title.split(' ').length <= 3 && !/^(home|homepage|welcome|index)$/i.test(title);
  return short ? title : host.replace(/^www\./, '');
}
