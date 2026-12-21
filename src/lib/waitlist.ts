/**
 * Waitlist signup: posts an email (and an optional referral code) to the Supabase `waitlist-join`
 * edge function, which stores the row, emails a welcome note with the person's own referral link
 * and alerts the team. Only the public publishable key is used here, never a secret key.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE_RE = /^[A-Z0-9_-]{3,32}$/;

export interface WaitlistConfig {
  url: string;
  key: string;
}

/** Endpoint + key from the build env, or null when the form should stay hidden. */
export function waitlistConfig(env: { VITE_SUPABASE_URL?: string; VITE_SUPABASE_PUBLISHABLE_KEY?: string }): WaitlistConfig | null {
  const base = (env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
  const key = (env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim();
  if (!/^https:\/\//.test(base) || !key) return null;
  return { url: `${base}/functions/v1/waitlist-join`, key };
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
