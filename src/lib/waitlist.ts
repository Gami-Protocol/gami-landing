/**
 * Waitlist signup: posts an email (and an optional referral code) to the Supabase `waitlist-join`
 * edge function, which stores the row, emails a welcome note with the person's own referral link
 * and alerts the team. Only the public publishable key is used here, never a secret key.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE_RE = /^[A-Z0-9_-]{3,32}$/;

export interface WaitlistConfig {
  url: string;
  /** Database function that returns a member's quests and XP. */
  questsUrl: string;
  key: string;
}

/** Endpoint + key from the build env, or null when the form should stay hidden. */
export function waitlistConfig(env: { VITE_SUPABASE_URL?: string; VITE_SUPABASE_PUBLISHABLE_KEY?: string }): WaitlistConfig | null {
  const base = (env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
  const key = (env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim();
  if (!/^https:\/\//.test(base) || !key) return null;
  return { url: `${base}/functions/v1/waitlist-join`, questsUrl: `${base}/rest/v1/rpc/waitlist_quests`, key };
}

export function validateEmail(raw: string): string | null {
  const email = raw.trim();
  if (!email) return 'Enter your email.';
  if (email.length > 254 || !EMAIL_RE.test(email)) return 'That email does not look right.';
  return null;
}

/** Referral code from `?ref=CODE`, uppercased, or null when absent or malformed. */
export function readReferral(search: string): string | null {
  const ref = new URLSearchParams(search).get('ref');
  if (!ref) return null;
  const code = ref.trim().toUpperCase();
  return CODE_RE.test(code) ? code : null;
}

export function referralLink(code: string, origin = 'https://gamiprotocol.io'): string {
  return `${origin.replace(/\/+$/, '')}/?ref=${encodeURIComponent(code)}`;
}

export interface JoinResult {
  ok: boolean;
  referralCode?: string;
  already?: boolean;
  error?: string;
}

export async function joinWaitlist(
  cfg: WaitlistConfig,
  email: string,
  referredBy: string | null,
  fetcher: typeof fetch = fetch,
  timeoutMs = 15000,
): Promise<JoinResult> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetcher(cfg.url, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', apikey: cfg.key, Authorization: `Bearer ${cfg.key}` },
      body: JSON.stringify({ email: email.trim().toLowerCase(), referral_code: referredBy ?? undefined, source: 'website' }),
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; referral_code?: string; already?: boolean; error?: string };
    if (!res.ok || !data.ok) {
      return { ok: false, error: res.status === 400 ? 'That email does not look right.' : 'Something went wrong. Try again in a minute.' };
    }
    return { ok: true, referralCode: data.referral_code, already: Boolean(data.already) };
  } catch {
    return { ok: false, error: 'Could not reach the server. Check your connection and try again.' };
  } finally {
    clearTimeout(timer);
  }
}

/** What `waitlist_quests` returns. The rewards and the cap are set in the database. */
export interface WaitlistQuests {
  xp: number;
  join_xp: number;
  friend_xp: number;
  friends: number;
  friends_in_window: number;
  friend_cap: number;
  cap_days: number;
}

const QUEST_FIELDS = ['xp', 'join_xp', 'friend_xp', 'friends', 'friends_in_window', 'friend_cap', 'cap_days'] as const;

/** A member's quests, or null when they can't be loaded. XP is an extra, so a failure is never shown as an error. */
export async function loadQuests(cfg: WaitlistConfig, code: string, fetcher: typeof fetch = fetch, timeoutMs = 10000): Promise<WaitlistQuests | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetcher(cfg.questsUrl, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', apikey: cfg.key },
      body: JSON.stringify({ code }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as WaitlistQuests | null;
    return data && QUEST_FIELDS.every((f) => Number.isFinite(data[f])) ? data : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** The cap in words, such as "5 friends every 7 days". */
export function capText(q: WaitlistQuests): string {
  return `${q.friend_cap} ${q.friend_cap === 1 ? 'friend' : 'friends'} every ${q.cap_days === 1 ? 'day' : `${q.cap_days} days`}`;
}
