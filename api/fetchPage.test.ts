import { describe, expect, it, vi } from 'vitest';
import { assertPublicUrl, fetchPage, isPublicAddress } from './_fetchPage';

vi.mock('node:dns', () => ({
  lookup: (_host: string, _options: unknown, cb: (e: null, a: { address: string; family: number }[]) => void) =>
    cb(null, [{ address: '93.184.216.34', family: 4 }, { address: '127.0.0.1', family: 4 }]),
}));

describe('fetchPage', () => {
  it('allows only public addresses', () => {
    for (const ip of ['93.184.216.34', '2606:4700::1111']) expect(isPublicAddress(ip), ip).toBe(true);
    for (const ip of ['127.0.0.1', '10.1.2.3', '169.254.169.254', '100.64.0.1', '172.31.0.1', '192.168.1.1', '0.0.0.0', '::1', '::ffff:127.0.0.1', 'fd00::1', 'fe80::1', '64:ff9b::7f00:1', '2002:7f00:1::', 'x']) {
      expect(isPublicAddress(ip), ip).toBe(false);
    }
  });
  it('refuses literal private addresses, ports, logins and other schemes', () => {
    for (const url of ['http://127.0.0.1/', 'http://2130706433/', 'http://[::1]/', 'http://[::ffff:7f00:1]/', 'http://localhost/', 'https://a.com:8443/', 'https://u:p@a.com/', 'file:///etc/passwd']) {
      expect(() => assertPublicUrl(new URL(url)), url).toThrow('blocked_address');
    }
  });
  it('refuses a name when any of its addresses is private', async () => {
    await expect(fetchPage('https://rebind.example')).rejects.toMatchObject({ code: 'blocked_address' });
  });
});
