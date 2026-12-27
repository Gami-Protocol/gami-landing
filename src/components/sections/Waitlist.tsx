import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { capText, joinWaitlist, loadQuests, readReferral, referralLink, validateEmail, waitlistConfig, type WaitlistQuests } from '../../lib/waitlist';

const cfg = waitlistConfig(import.meta.env);

/** Remembers the member's own referral code, so their XP is there when they come back. */
const CODE_KEY = 'gami.waitlist.code';
function savedCode(): string | null {
  try {
    return localStorage.getItem(CODE_KEY);
  } catch {
    return null;
  }
}
function saveCode(code: string | null) {
  try {
    if (code) localStorage.setItem(CODE_KEY, code);
    else localStorage.removeItem(CODE_KEY);
  } catch {
    /* storage blocked: XP still shows until they leave the page */
  }
}

/** Email signup for the Gami waitlist. Renders nothing until the Supabase env vars are set. */
export function Waitlist() {
  const referredBy = useMemo(() => (typeof window === 'undefined' ? null : readReferral(window.location.search)), []);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(savedCode);
  const [quests, setQuests] = useState<WaitlistQuests | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!cfg || !code) return;
    let live = true;
    void loadQuests(cfg, code).then((q) => live && setQuests(q));
    return () => {
      live = false;
    };
  }, [code]);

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
    saveCode(r.referralCode ?? null);
    setCode(r.referralCode ?? '');
  }

  function reset() {
    saveCode(null);
    setQuests(null);
    setEmail('');
    setCode(null);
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
        <strong>You're on the list.</strong>
        <p>{link ? 'Your invite link is below and in your welcome email. Share it with friends.' : 'Check your email for your invite link.'}</p>
        {link && (
          <div className="wl-row">
            <input className="wl-input" readOnly value={link} aria-label="Your referral link" onFocus={(e) => e.currentTarget.select()} />
            <button type="button" className="btn ink" onClick={() => copy(link)}>{copied ? 'Copied' : 'Copy link'}</button>
          </div>
        )}
        {quests && <QuestList q={quests} />}
        <button type="button" className="wl-reset" onClick={reset}>Use a different email</button>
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
          onChange={(e) => {
            setEmail(e.target.value);
            if (error) setError(null);
          }}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'wl-error' : undefined}
          disabled={busy}
        />
        <button type="submit" className="btn ink" disabled={busy}>{busy ? 'Joining…' : 'Join'}</button>
      </div>
      {error && <p id="wl-error" className="wl-error">{error}</p>}
      <p className="wl-note">Early access and launch news. Earn XP for joining and for bringing friends. No spam, unsubscribe any time.</p>
    </form>
  );
}

function QuestList({ q }: { q: WaitlistQuests }) {
  const full = q.friends_in_window >= q.friend_cap;
  return (
    <div className="wl-quests">
      <div className="wl-xp"><span>Your waitlist XP</span><b>{q.xp.toLocaleString('en-GB')}</b></div>
      <ul>
        <li><span>✓ Join the waitlist</span><b>+{q.join_xp} XP</b></li>
        <li>
          <span>Bring a friend<small>Paid for {q.friends} so far. {full ? `You've reached the limit of ${capText(q)}.` : `The limit is ${capText(q)}.`}</small></span>
          <b>+{q.friend_xp} XP each</b>
        </li>
      </ul>
    </div>
  );
}
