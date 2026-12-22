/**
 * Reads what people can do on a page from its HTML: sign up, book, review, join a community and so on.
 *
 * Runs on our server against pages anyone can choose, so every pattern is length-bounded and the page is walked once.
 * Nothing from the page is returned except a short name and `data-gami-action` slugs.
 */
export interface SiteSignals {
  name: string | null;
  signup: boolean;
  newsletter: boolean;
  shop: boolean;
  reviews: boolean;
  booking: boolean;
  events: boolean;
  referral: boolean;
  blog: boolean;
  courses: boolean;
  video: boolean;
  contact: boolean;
  app: boolean;
  discord: boolean;
  telegram: boolean;
  /** Links to networks that do not let anyone confirm a follow. */
  followOnly: boolean;
  onchain: boolean;
  tagged: string[];
}

export const MAX_HTML = 1_000_000;

const TAG = /<(\/?)([a-z][a-z0-9]{0,15})((?:\s[^<>]{0,2000})?)\/?>/gi;
const ATTR = /(?:^|\s)([a-z][a-z:-]{0,40})\s{0,3}=\s{0,3}(?:"([^"]*)"|'([^']*)'|([^\s"']+))/gi;

function attrsOf(raw: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of raw.matchAll(ATTR)) out[m[1].toLowerCase()] ??= m[2] ?? m[3] ?? m[4] ?? '';
  return out;
}

const ENTITIES: Record<string, string> = { amp: '&', quot: '"', apos: "'", '#39': "'", '#x27': "'", lt: '<', gt: '>', nbsp: ' ', ndash: '-', mdash: '-', middot: '·' };
const decode = (s: string) => s.replace(/&(#?[a-z0-9]{1,8});/gi, (all, e: string) => ENTITIES[e.toLowerCase()] ?? all);

function cleanName(raw: string | undefined): string | null {
  const text = decode(raw ?? '').replace(/\s+/g, ' ').trim();
  return text ? text.slice(0, 60) : null;
}

type Form = { fields: string; text: string; passwords: number; textarea: boolean };

/** What a form is for. The submit wording counts more than the text around it. */
function purposeOf(f: Form): 'signup' | 'login' | 'search' | 'checkout' | 'newsletter' | 'review' | 'booking' | 'contact' | 'other' {
  const all = `${f.fields} ${f.text}`.toLowerCase();
  if (/checkout|card-?number|cc-number|billing/.test(all)) return 'checkout';
  if (/\bsearch\b/.test(f.fields.toLowerCase())) return 'search';
  if (f.passwords > 0) return f.passwords > 1 || /sign ?up|register|create (an |your )?account/.test(all) ? 'signup' : 'login';
  if (/newsletter|subscribe|mailing list|klaviyo|mailchimp|convertkit|beehiiv|substack/.test(all)) return 'newsletter';
  if (/wait ?list|sign ?up|register|join/.test(all) && /email/.test(all)) return 'signup';
  if (/\b(review|rating)\b/.test(all)) return 'review';
  if (/\bbook\b|booking|appointment|reservation|reserve/.test(all)) return 'booking';
  if (f.textarea || /contact|enquir|inquir/.test(all)) return 'contact';
  return 'other';
}

export function extractSignals(rawHtml: string): SiteSignals {
  const html = rawHtml.slice(0, MAX_HTML);
  const lower = html.toLowerCase();
  const hrefs: string[] = [];
  const labels: string[] = [];
  const purposes = new Set<string>();
  const ldTypes = new Set<string>();
  const tagged = new Set<string>();
  let siteName: string | undefined;
  let title: string | undefined;
  let form: Form | null = null;
  let label: string | null = null;
  let cursor = 0;

  TAG.lastIndex = 0;
  for (let m = TAG.exec(html); m; m = TAG.exec(html)) {
    const closing = m[1] === '/';
    const tag = m[2].toLowerCase();
    const between = html.slice(cursor, Math.min(m.index, cursor + 300));
    cursor = TAG.lastIndex;
    if (form && form.text.length < 4000) form.text += ` ${between}`;
    if (label !== null && label.length < 200) label += ` ${between}`;

    if (closing) {
      if (tag === 'form' && form) {
        purposes.add(purposeOf(form));
        form = null;
      } else if ((tag === 'a' || tag === 'button') && label !== null) {
        labels.push(decode(label).replace(/\s+/g, ' ').trim().toLowerCase());
        label = null;
      }
      continue;
    }

    const attrs = attrsOf(m[3] ?? '');
    if (attrs['data-gami-action'] && tagged.size < 5 && /^[a-z0-9][a-z0-9_-]{2,40}$/i.test(attrs['data-gami-action'])) {
      tagged.add(attrs['data-gami-action'].toLowerCase());
    }
    if (tag === 'script' || tag === 'style' || tag === 'title') {
      const end = lower.indexOf(`</${tag}`, cursor);
      const body = html.slice(cursor, end < 0 ? html.length : end);
      if (tag === 'title') title ??= body.slice(0, 200);
      if (attrs.type?.toLowerCase() === 'application/ld+json') {
        for (const t of body.slice(0, 200_000).matchAll(/"@type"\s{0,3}:\s{0,3}\[?\s{0,3}"([a-z]{1,40})"/gi)) ldTypes.add(t[1].toLowerCase());
      }
      if (end < 0) break;
      cursor = end;
      TAG.lastIndex = end;
    } else if (tag === 'meta') {
      if ((attrs.property ?? attrs.name)?.toLowerCase() === 'og:site_name') siteName ??= attrs.content;
    } else if (tag === 'form') {
      form = { fields: Object.values(attrs).join(' '), text: '', passwords: 0, textarea: false };
    } else if (tag === 'a' || tag === 'button') {
      if (attrs.href) hrefs.push(attrs.href.slice(0, 500));
      label = attrs['aria-label'] ?? '';
    }
    if (form && (tag === 'input' || tag === 'textarea' || tag === 'button')) {
      if (form.fields.length < 8000) form.fields += ` ${Object.values(attrs).join(' ')}`;
      if (attrs.type?.toLowerCase() === 'password') form.passwords += 1;
      if (tag === 'textarea') form.textarea = true;
    }
  }

  const href = (re: RegExp) => hrefs.some((h) => re.test(h));
  const text = (re: RegExp) => labels.some((l) => re.test(l));
  const firstTitlePart = decode(title ?? '').split(/\s[|·•–—:-]\s|:\s/)[0];

  return {
    name: cleanName(siteName) ?? cleanName(firstTitlePart),
    signup:
      purposes.has('signup') ||
      href(/\/(sign-?up|register|join|create-account|waitlist)\b/i) ||
      text(/^(sign ?up( free| now)?|register( now)?|create (an |your )?account|join( now| free| us)?|get started( free| now)?|start (your )?free trial|join the waitlist)$/),
    newsletter: purposes.has('newsletter'),
    shop:
      purposes.has('checkout') ||
      ldTypes.has('product') ||
      href(/\/(cart|basket|checkout|bag)\b/i) ||
      text(/^add to (cart|bag|basket)$/) ||
      /cdn\.shopify\.com|woocommerce|snipcart/.test(lower),
    reviews: purposes.has('review') || ldTypes.has('review') || ldTypes.has('aggregaterating') || /trustpilot|yotpo|judge\.me|reviews\.io|okendo|bazaarvoice/.test(lower),
    booking: purposes.has('booking') || href(/calendly\.com|\/\/cal\.com\/|acuityscheduling|opentable\.|resy\.com|\/book(ing|ings|-now)?\b/i),
    events: ldTypes.has('event') || href(/\/events?\b|eventbrite\.|lu\.ma\/|luma\.com\/|meetup\.com\//i),
    referral: href(/\/(refer|referral|referrals|refer-a-friend|invite)\b/i) || text(/refer a friend|invite (a friend|friends)/),
    blog: ldTypes.has('blogposting') || ldTypes.has('article') || ldTypes.has('newsarticle') || href(/\/(blog|news|articles|journal|stories|guides)\b/i),
    courses: ldTypes.has('course') || href(/\/(courses?|lessons?|academy|tutorials?|learn)\b/i),
    video: /<video\b|youtube(-nocookie)?\.com\/embed|player\.vimeo\.com/.test(lower),
    contact: purposes.has('contact'),
    app: href(/apps\.apple\.com\/|play\.google\.com\/store\/apps/i),
    discord: href(/discord\.gg\/|discord\.com\/invite\//i),
    telegram: href(/\/\/(t|telegram)\.me\//i),
    followOnly: href(/\/\/(www\.)?(x|twitter|instagram|tiktok|facebook|linkedin|youtube)\.com\//i),
    onchain: /\bwagmi\b|rainbowkit|walletconnect|window\.ethereum|eip6963|@privy|thirdweb/.test(lower),
    tagged: [...tagged],
  };
}
