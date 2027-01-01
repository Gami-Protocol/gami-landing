import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GET, HEAD } from './gone';

describe('withdrawn raise page', () => {
  it('answers 410 and stays out of search', () => {
    for (const res of [GET(), HEAD()]) {
      expect(res.status).toBe(410);
      expect(res.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    }
  });

  it('is what /raise and the raise subdomain reach, before the app catch-all', () => {
    const { rewrites, redirects } = JSON.parse(readFileSync('vercel.json', 'utf8'));
    expect(rewrites[0]).toEqual({ source: '/raise', destination: '/api/gone' });
    expect(rewrites.at(-1).destination).toBe('/index.html');
    expect(redirects[0].has[0].value).toBe('raise.gamiprotocol.io');
    expect(redirects[0].destination).toBe('https://gamiprotocol.io/raise');
  });
});
