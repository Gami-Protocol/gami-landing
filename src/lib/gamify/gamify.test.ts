import { describe, expect, it } from 'vitest';
import { actionsForTopic, actionsFromKit, actionsFromSignals, kitFor, KITS } from './actions';
import { featureModule, generateFeatures, isGameOfChance } from './engine';
import { parseTarget, readTarget, siteName, targetHref } from './request';
import { extractSignals, MAX_HTML } from './signals';
import { partnerFromQuery } from '../partners';

const SCHOOL = `<!doctype html><html><head><title>Acme School | Learn guitar</title>
<script type="application/ld+json">{"@type":"Course","name":"Guitar"}</script></head><body>
<a href="/courses">Courses</a><a href="/register">Sign up</a><a href="/blog">Blog</a>
<a href="https://discord.gg/acme">Discord</a><a href="https://instagram.com/acme">IG</a>
<form action="/subscribe"><input type="email" name="email"><button>Subscribe</button></form>
<form action="/contact"><textarea name="msg"></textarea><button>Send</button></form></body></html>`;

describe('the box', () => {
  it('reads links and words', () => {
    expect(parseTarget(' HTTPS://Acme.com/shop/?token=secret ')).toEqual({ kind: 'site', site: 'acme.com/shop' });
    expect(parseTarget('http://acme.com')).toEqual({ kind: 'site', site: 'acme.com' });
    expect(parseTarget('my running club')).toEqual({ kind: 'topic', topic: 'my running club' });
  });
  it('refuses addresses that are not public sites', () => {
    for (const bad of ['', 'a', 'http://localhost', 'https://127.0.0.1', 'https://acme.com:8080', 'ftp://acme.com', 'javascript://x']) expect(parseTarget(bad), bad).toBeNull();
  });
  it('makes an address that reads back the same', () => {
    for (const raw of ['acme.com/a b'.replace(' ', '-'), 'Kids & chores']) {
      const t = parseTarget(raw)!;
      expect(readTarget(targetHref(t).split('?')[1])).toEqual(t);
    }
  });
  it('strips markup from words in a shared link', () => {
    expect(readTarget('?for=%3Cb%3Ehi%3C%2Fb%3E')).toEqual({ kind: 'topic', topic: 'b hi b' });
  });
});

describe('reading a page', () => {
  it('finds what people can do', () => {
    const s = extractSignals(SCHOOL);
    expect(s).toMatchObject({ name: 'Acme School', signup: true, courses: true, blog: true, newsletter: true, discord: true, contact: true, followOnly: true, shop: false, booking: false });
    const { actions, leftOut } = actionsFromSignals(s);
    expect(actions.map((a) => a.title)).toContain('Lesson of the day');
    expect(leftOut.map((l) => l.what)).toContain('Following social accounts');
  });
  it('shows a name, not a slogan', () => {
    expect(siteName('Acme School', 'acme.com')).toBe('Acme School');
    expect(siteName('Learn to Code for Free. Coding Courses & Certifications', 'www.freecodecamp.org')).toBe('freecodecamp.org');
    expect(siteName('Home', 'acme.com')).toBe('acme.com');
    expect(siteName(null, 'acme.com')).toBe('acme.com');
  });
  it('tells a login form from a sign-up form', () => {
    const form = (button: string) => `<form><input type="email"><input type="password"><button>${button}</button></form>`;
    expect(extractSignals(form('Log in')).signup).toBe(false);
    expect(extractSignals(form('Create account')).signup).toBe(true);
  });
  it('finds nothing on an empty app shell', () => {
    const s = extractSignals('<html><head><title>App</title></head><body><div id="root"></div></body></html>');
    expect(actionsFromSignals(s).actions).toEqual([]);
  });
  it('stays fast on hostile pages', () => {
    for (const piece of ['<form', '<a ', '<a href="', '<script', '<meta content="', 'a= "', '<a x="', '<!--', '<a>', '<title>', '"@type" : ', '<form><input a=b>']) {
      const page = piece.repeat(Math.ceil(MAX_HTML / piece.length));
      const start = performance.now();
      extractSignals(page);
      expect(performance.now() - start, piece).toBeLessThan(2500);
    }
  });
});

describe('the engine', () => {
  it('makes a full pack for every kit and for anything else', () => {
    for (const actions of [...KITS.map(actionsFromKit), actionsForTopic('origami')]) {
      const pack = generateFeatures('X', actions);
      expect(pack.quests.length).toBeGreaterThanOrEqual(3);
      for (const q of pack.quests) expect(q.xp % 25).toBe(0);
    }
  });
  it('picks the closest kit', () => {
    expect(kitFor('my running club')?.id).toBe('gym');
    expect(kitFor('coffee shop')?.id).toBe('shop');
    expect(kitFor('origami')).toBeNull();
  });
  it('never rewards a wager', () => {
    expect(isGameOfChance('online casino')).toBe(true);
    const [a] = actionsForTopic('origami');
    expect(generateFeatures('X', [{ ...a, action: 'place a bet' }]).quests).toEqual([]);
  });
  it('exports code that pays once per period', async () => {
    const pack = generateFeatures('Line\nbreak', actionsForTopic('origami'));
    const mod = await import(/* @vite-ignore */ `data:text/javascript,${encodeURIComponent(featureModule(pack))}`);
    const id = pack.quests[0].id;
    const first = mod.complete(mod.newPlayer(), id, 0);
    expect(first.earned).toBe(pack.quests[0].xp);
    expect(mod.complete(first.player, id, 1000).earned).toBe(0);
    expect(mod.complete(first.player, id, 86_400_000).streak).toBe(2);
  });
});

it('fills in the portal form and ignores bad values', () => {
  expect(partnerFromQuery('?site=acme.com&name=Acme&trigger=quest.show_up&xp=200')).toMatchObject({ origin: 'https://acme.com', name: 'Acme', trigger: 'quest.show_up', xp: '200' });
  expect(partnerFromQuery('?site=localhost&trigger=<x>&xp=-1')).toMatchObject({ origin: '', trigger: 'mission.completed', xp: '100' });
});
