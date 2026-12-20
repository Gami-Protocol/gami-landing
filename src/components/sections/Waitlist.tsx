import { useMemo, useState, type FormEvent } from 'react';
import { joinWaitlist, readReferral, referralLink, validateEmail, waitlistConfig } from '../../lib/waitlist';

const cfg = waitlistConfig(import.meta.env);

/** Email signup for the Gami waitlist. Renders nothing until the Supabase env vars are set. */
export function Waitlist() {
  const referredBy = useMemo(() => (typeof window === 'undefined' ? null : readReferral(window.location.search)), []);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [already, setAlready] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!cfg) return null;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const bad = validateEmail(email);
    if (bad) return setError(bad);
    setBusy(true);
    setError(null);
    const r = await joinWaitlist(cfg!, email, referredBy);
    setBusy(false);
    if (!r.ok) return setError(r.error ?? 'Something went wrong.');
    setAlready(Boolean(r.already));
    setCode(r.referralCode ?? '');
  }

  async function copy(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: the link is still visible to copy by hand */
    }
  }

  if (code !== null) {
    const link = code ? referralLink(code) : null;
    return (
      <div className="wl wl-done" role="status">
        <strong>{already ? "You're already on the list." : "You're on the list."}</strong>
        <p>Check your inbox for a welcome email. Invite friends with your link: every friend who joins earns you XP.</p>
        {link && (
          <div className="wl-row">
            <input className="wl-input" readOnly value={link} aria-label="Your referral link" onFocus={(e) => e.currentTarget.select()} />
            <button type="button" className="btn ink" onClick={() => copy(link)}>{copied ? 'Copied' : 'Copy link'}</button>
          </div>
        )}
      </div>
    );
  }

  return (
    <form className="wl" onSubmit={onSubmit} noValidate>
      <label htmlFor="wl-email" className="wl-label">Join the waitlist</label>
      <div className="wl-row">
        <input
          id="wl-email"
          className="wl-input"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="you@email.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'wl-error' : undefined}
          disabled={busy}
        />
        <button type="submit" className="btn ink" disabled={busy}>{busy ? 'Joining…' : 'Join'}</button>
      </div>
      {error && <p id="wl-error" className="wl-error">{error}</p>}
      <p className="wl-note">Early access and launch news. Earn XP for every friend you bring. No spam, unsubscribe any time.</p>
    </form>
  );
}
