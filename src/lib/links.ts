import type { FeaturePack } from './gamify/engine';

/** Outbound links, from env. Empty values fall back to in-page anchors so the page never links to nowhere. */
const env = import.meta.env;

/** Only a well-formed 20-byte hex address is ever published; anything else is treated as "not launched". */
const rawToken = (env.VITE_GAMI_TOKEN_ADDRESS || '').trim();
const tokenAddress = /^0x[0-9a-fA-F]{40}$/.test(rawToken) ? rawToken : '';

export const links = {
  /** GAMI contract on Base. Empty until published; set only from your own deploy output. */
  tokenAddress,
  tokenExplorer: tokenAddress ? `https://basescan.org/token/${tokenAddress}` : '',
  appStore: env.VITE_APP_STORE_URL || '/#cta',
  playStore: env.VITE_PLAY_STORE_URL || '/#cta',
  /** iOS TestFlight beta for trying the wallet before the App Store release. Override with VITE_TESTFLIGHT_URL. */
  testFlight: env.VITE_TESTFLIGHT_URL || 'https://testflight.apple.com/join/C8yYkmFr',
  /** Chrome Web Store listing. Override with VITE_CHROME_STORE_URL. */
  chromeStore: env.VITE_CHROME_STORE_URL || 'https://chromewebstore.google.com/detail/gami/jncjhnnikcigmhmlikpfbjnnflfbadbo',
  docs: env.VITE_DOCS_URL || '/docs',
  /** Live sale app. Empty until the round is cleared to open; the raise page then asks for an allocation by email. */
  raise: env.VITE_RAISE_URL || '',
  /** POST endpoint for partner submissions. Empty falls back to email. */
  partnersApi: env.VITE_PARTNERS_API_URL || '',
  /** Hosted partner portal, once it has a public address. Empty uses this site's own /partners page. */
  portal: (env.VITE_PORTAL_URL || '').replace(/\/+$/, ''),
  /** Public Privy app ID (not a secret). Empty hides card funding. */
  privyAppId: env.VITE_PRIVY_APP_ID || '',
  contact: 'admin@gamiprotocol.io',
};

/** The partner portal, with whatever the one-link engine already worked out filled in. */
export function portalHref(site?: string, pack?: FeaturePack): string {
  const q = new URLSearchParams();
  if (site) q.set('site', site.split('/')[0]);
  if (links.portal) return `${links.portal}/onboarding${site ? `?${q}` : ''}`;
  const top = pack?.quests[0];
  if (pack) q.set('name', pack.product);
  if (top) {
    q.set('trigger', `quest.${top.id.replace(/-/g, '_')}`);
    q.set('xp', String(top.xp));
  }
  return pack ? `/partners?${q}#register` : '/partners';
}

export const isExternal = (href: string) => /^https?:\/\//.test(href);
