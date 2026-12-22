import { useEffect, useMemo, useState } from 'react';
import { GamifyBox } from '../components/GamifyBox';
import { Doors } from '../components/sections/Doors';
import { Eyebrow, SectionHead } from '../components/ui/Primitives';
import { actionsForTopic, actionsFromKit, actionsFromSignals, kitById, KITS } from '../lib/gamify/actions';
import { featureModule, generateFeatures, isGameOfChance, type FeaturePack, type Frequency, type Proof } from '../lib/gamify/engine';
import { siteName, readTarget, targetHref, type Target } from '../lib/gamify/request';
import type { SiteSignals } from '../lib/gamify/signals';
import { navigate, useSearch } from '../lib/router';

type Scan = { state: 'reading' } | { state: 'read'; signals: SiteSignals } | { state: 'failed'; message: string };

const FAILURES: Record<string, string> = {
  not_found: 'That page does not exist.',
  refused: 'That site turned our reader away.',
  not_html: 'That link is a file, not a web page.',
  timeout: 'That site took too long to answer.',
  rate_limited: 'That is a lot of checks in one minute. Wait a moment and reload.',
};

const HOW_OFTEN: Record<Frequency, string> = { once: 'Once', daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly' };
const PROVED_BY: Record<Proof, string> = { scan: 'QR scan', check_in: 'Check-in', action: 'Your server confirms', quiz: 'Quiz' };

const DEFAULT_LEFT_OUT = [{ what: 'Page views and time on site', why: 'Scripts would collect the XP, not people.' }];

function useScan(site: string | null): Scan {
  const [result, setResult] = useState<{ site: string; scan: Scan } | null>(null);
  useEffect(() => {
    if (!site) return;
    const stop = new AbortController();
    fetch(`/api/gamify?site=${encodeURIComponent(site)}`, { signal: stop.signal })
      .then((r) => r.json())
      .then((b: { ok: true; signals: SiteSignals } | { ok: false; code: string }) => {
        setResult({ site, scan: b.ok ? { state: 'read', signals: b.signals } : { state: 'failed', message: FAILURES[b.code] ?? 'We could not open that site.' } });
      })
      .catch(() => {
        if (!stop.signal.aborted) setResult({ site, scan: { state: 'failed', message: 'We could not check that site just now.' } });
      });
    return () => stop.abort();
  }, [site]);
  return result && result.site === site ? result.scan : { state: 'reading' };
}

export function Gamify() {
  const search = useSearch();
  const target = useMemo(() => readTarget(search), [search]);
  return (
    <main id="top">
      <section className="pghead hexbg">
        <div className="wrap pgrid one">
          <div>
            <Eyebrow>ONE LINK · GAMIFY ANYTHING</Eyebrow>
            <h1>Paste it. Play it.</h1>
            <p className="intro">A site, a shop, a class, a habit. Get quests with XP, streaks and badges in seconds, and a link to share them.</p>
            <GamifyBox initial={target ? (target.kind === 'site' ? target.site : target.topic) : ''} />
            {!target && (
              <div className="presets" aria-label="Examples">
                {KITS.map((k) => <a key={k.id} href={`/gamify?for=${encodeURIComponent(k.label)}`}>{k.label}</a>)}
              </div>
            )}
          </div>
        </div>
      </section>
      {target ? (
        target.kind === 'site' ? <SiteResult key={target.site} target={target} kitId={new URLSearchParams(search).get('kit')} /> : <TopicResult topic={target.topic} target={target} />
      ) : (
        <section className="sec band">
          <div className="wrap">
            <SectionHead eyebrow="WHAT HAPPENS NEXT" title="Three places to play" size="md" />
            <Doors />
          </div>
        </section>
      )}
    </main>
  );
}

function SiteResult({ target, kitId }: { target: Extract<Target, { kind: 'site' }>; kitId: string | null }) {
  const scan = useScan(target.site);
  const kit = kitById(kitId);
  if (scan.state === 'reading') {
    return <Notice title={`Reading ${target.site}`} body="Looking for sign-ups, bookings, events, courses and communities." busy />;
  }
  const signals = scan.state === 'read' ? scan.signals : null;
  const host = target.site.split('/')[0];
  const name = siteName(signals?.name ?? null, host);
  // The whole page title is checked, not only the short name that is shown.
  if (isGameOfChance(`${signals?.name ?? ''} ${host.replace(/[.-]/g, ' ')}`)) return <Refused />;

  const found = signals ? actionsFromSignals(signals) : { actions: [], leftOut: DEFAULT_LEFT_OUT };
  const have = new Set(found.actions.map((a) => a.title));
  const actions = [...found.actions, ...(kit ? actionsFromKit(kit).filter((a) => !have.has(a.title)) : [])];
  const pack = generateFeatures(name, actions);
  const thin = !kit && pack.quests.length < 3;
  const share = targetHref(target) + (kit ? `&kit=${kit.id}` : '');

  return (
    <>
      {thin && (
        <section className="sec slim band">
          <div className="wrap" role="status">
            <h2 className="h2 md">What kind of place is it?</h2>
            <p className="intro">
              {scan.state === 'failed' ? scan.message : 'There was little to read on that page. Some sites only load in a browser.'} Pick the closest and we will add a starter kit.
            </p>
            <div className="presets">
              {KITS.map((k) => <button key={k.id} type="button" onClick={() => navigate(`${targetHref(target)}&kit=${k.id}`)}>{k.label}</button>)}
            </div>
          </div>
        </section>
      )}
      {pack.quests.length > 0 && <Result pack={pack} leftOut={found.leftOut} share={share} site={target.site} />}
    </>
  );
}

function TopicResult({ topic, target }: { topic: string; target: Target }) {
  if (isGameOfChance(topic)) return <Refused />;
  const pack = generateFeatures(topic.charAt(0).toUpperCase() + topic.slice(1), actionsForTopic(topic));
  return <Result pack={pack} leftOut={DEFAULT_LEFT_OUT} share={targetHref(target)} />;
}

const Refused = () => <Notice title="Not this one" body="XP is earned for doing something, never for a wager, so Gami does not make quests for betting or games of chance." />;

function Notice({ title, body, busy = false }: { title: string; body: string; busy?: boolean }) {
  return (
    <section className="sec band">
      <div className="wrap" role="status" aria-busy={busy}>
        <h2 className="h2 md">{title}</h2>
        <p className="intro">{body}</p>
      </div>
    </section>
  );
}

function Result({ pack, leftOut, share, site }: { pack: FeaturePack; leftOut: { what: string; why: string }[]; share: string; site?: string }) {
  const [copied, setCopied] = useState<'yes' | 'blocked' | null>(null);
  const link = window.location.origin + share;
  const oneTime = pack.quests.filter((q) => q.frequency === 'once').length;

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied('yes');
    } catch {
      setCopied('blocked');
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([featureModule(pack)], { type: 'text/javascript' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gami-features.mjs';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <section className="sec slim">
        <div className="wrap">
          <Eyebrow>DRAFT · NOTHING IS LIVE YET</Eyebrow>
          <h2 className="h2 md gname">Quests for {pack.product}</h2>
          <ul className="quests">
            {pack.quests.map((q) => (
              <li key={q.id}>
                <div className="qtop"><span className="pill">{HOW_OFTEN[q.frequency]}</span><b className="qxp">{q.xp} XP</b></div>
                <h3>{q.title}</h3>
                <p>{q.action.charAt(0).toUpperCase() + q.action.slice(1)}.</p>
                <p className="qwhy">{q.why} Proof: {PROVED_BY[q.proof].toLowerCase()}.</p>
              </li>
            ))}
          </ul>

          <div className="gfacts">
            <dl className="facts">
              <div><dt>Regular play</dt><dd>{pack.weeklyXp > 0 ? `${pack.weeklyXp} XP a week` : 'One-time quests only'}</dd></div>
              {oneTime > 0 && <div><dt>One-time quests</dt><dd>{pack.oneTimeXp} XP in all</dd></div>}
              <div><dt>Level 5</dt><dd>{pack.weeksToLevel5 ? `About ${pack.weeksToLevel5} ${pack.weeksToLevel5 === 1 ? 'week' : 'weeks'}` : 'Needs a repeating quest'}</dd></div>
              <div><dt>Badges</dt><dd>{pack.badges.map((b) => b.title).join(', ')}</dd></div>
              <div><dt>Leaderboard</dt><dd>Top {pack.leaderboard.size} each {pack.leaderboard.period}</dd></div>
            </dl>
            <div>
              <h3>What we left out</h3>
              <ul className="leftout">{leftOut.map((l) => <li key={l.what}><b>{l.what}.</b> {l.why}</li>)}</ul>
            </div>
          </div>

          <div className="pgcta">
            <button type="button" className="btn" onClick={() => void copy()}>{copied === 'yes' ? 'Link copied' : 'Copy this link'}</button>
            <button type="button" className="btn outline" onClick={download}>Download the code</button>
          </div>
          {copied === 'blocked' && <p className="note" role="status">Copy it by hand: {link}</p>}
          <p className="note gnote">These are starting points. The code keeps XP inside your own product; it does not convert to GAMI. XP in the Gami wallet comes only from quests on a listed site.</p>
        </div>
      </section>
      <section className="sec band">
        <div className="wrap">
          <SectionHead eyebrow="TAKE IT FURTHER" title="List it, play it, keep it" size="md" />
          <Doors site={site} pack={pack} />
        </div>
      </section>
    </>
  );
}
