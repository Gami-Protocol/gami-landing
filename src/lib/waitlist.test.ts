import { describe, expect, it, vi } from 'vitest';
import { joinWaitlist, readReferral, referralLink, validateEmail, waitlistConfig } from './waitlist';

describe('waitlistConfig', () => {
  it('builds the function URL', () => {
    expect(waitlistConfig({ VITE_SUPABASE_URL: 'https://abc.supabase.co/', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x' })).toEqual({
      url: 'https://abc.supabase.co/functions/v1/waitlist-join',
      key: 'sb_publishable_x',
    });
  });
  it('returns null when unset or not https', () => {
    expect(waitlistConfig({})).toBeNull();
    expect(waitlistConfig({ VITE_SUPABASE_URL: 'http://abc', VITE_SUPABASE_PUBLISHABLE_KEY: 'k' })).toBeNull();
  });
});

describe('validateEmail', () => {
  it('accepts a normal email and rejects bad ones', () => {
    expect(validateEmail(' a@b.co ')).toBeNull();
    expect(validateEmail('')).not.toBeNull();
    expect(validateEmail('a@b')).not.toBeNull();
  });
});

describe('referrals', () => {
  it('reads and uppercases ?ref=', () => {
    expect(readReferral('?ref=abc123')).toBe('ABC123');
    expect(readReferral('?ref=<x>')).toBeNull();
    expect(readReferral('')).toBeNull();
  });
  it('builds a share link', () => {
    expect(referralLink('ABC123')).toBe('https://gamiprotocol.io/?ref=ABC123');
  });
});

describe('joinWaitlist', () => {
  const cfg = { url: 'https://x/functions/v1/waitlist-join', key: 'k' };
  it('returns the referral code on success', async () => {
    const f = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true, referral_code: 'ZZ9', already: false }), { status: 200 }));
    const r = await joinWaitlist(cfg, 'A@B.co', 'REF1', f as unknown as typeof fetch);
    expect(r).toEqual({ ok: true, referralCode: 'ZZ9', already: false });
    const body = JSON.parse(f.mock.calls[0][1].body);
    expect(body).toEqual({ email: 'a@b.co', referral_code: 'REF1', source: 'website' });
  });
  it('maps errors', async () => {
    const f = vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: 'bad' }), { status: 400 }));
    expect((await joinWaitlist(cfg, 'a@b.co', null, f as unknown as typeof fetch)).ok).toBe(false);
    const g = vi.fn().mockRejectedValue(new Error('net'));
    expect((await joinWaitlist(cfg, 'a@b.co', null, g as unknown as typeof fetch)).error).toMatch(/reach/);
  });
  it('gives up after the deadline', async () => {
    const hang = vi.fn((_u: string, init: RequestInit) => new Promise<Response>((_r, rej) => init.signal!.addEventListener('abort', () => rej(new Error('aborted')))));
    const r = await joinWaitlist(cfg, 'a@b.co', null, hang as unknown as typeof fetch, 20);
    expect(r.ok).toBe(false);
  });
});
