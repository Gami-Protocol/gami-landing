import { useEffect, useRef, useState } from 'react';
import { CONVERT_FLOOR_XP, R0_GAMI_PER_XP } from '../../lib/economics';
import { links } from '../../lib/links';
import { journeyLine, scrollHub, type HubItem } from '../../lib/story/scroll';
import type { Station } from '../../lib/story/stage';
import { Button } from '../ui/Primitives';
import '../../styles/story.css';

/** Example amounts. They add up to the 1,250 XP the wallet screens show. */
const sources: HubItem[] = [
  { name: 'Payments', form: 'pill', color: '#ffeb55', xp: 500, say: 'Settled payments earn 1 XP for every £1.', icon: 'M3 6h18v12H3zM3 10h18M7 15h3' },
  { name: 'Quests', form: 'square', color: '#ff3d8b', xp: 250, say: 'Quests are small tasks with a set XP reward.', icon: 'M5 12.5l4.5 4.5L19 7.5' },
  { name: 'Streaks', form: 'triangle', color: '#ff9a3d', xp: 150, say: 'Come back day after day and a streak multiplies your XP.', icon: 'M12 5c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 .5 1.5 1.5 2 2 2 1-2 0-5 1-8z' },
  { name: 'NOVA', form: 'pentagon', color: '#b794ff', xp: 100, say: 'NOVA, the quest agent, suggests what to do next.', icon: 'M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z' },
  { name: 'Chrome', form: 'circle', color: '#4ade80', xp: 100, say: 'The Chrome extension finds XP on the sites you visit.', icon: 'M3 5h18v14H3zM3 9h18M6 7h.01M9 7h.01' },
  { name: 'Friends', form: 'diamond', color: '#6fd3ff', xp: 150, say: 'Invite a friend to the waitlist for 150 XP.', icon: 'M9 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM3.5 19c0-3 2.5-5 5.5-5s5.5 2 5.5 5M16 5.5a3 3 0 0 1 0 5M17.5 14.5c2 .7 3 2.3 3 4.5' },
];

const fmt = (n: number) => n.toLocaleString('en-GB', { maximumFractionDigits: 1 });
const quote = (xp: number) => `${fmt(xp * R0_GAMI_PER_XP)} GAMI`;
const START_XP = 1250;
const MAX_XP = 10000;

const stops = [
  { at: 0, title: 'Open your wallet', body: 'Sign in and your addresses are ready on Base and Solana.' },
  { at: 25, title: 'Finish Welcome Aboard', body: 'The first starter quest. Next come funding the wallet, a first send, asking NOVA and adding a passkey.' },
  { at: 500, title: 'Pay and browse as usual', body: 'Settled payments earn 1 XP per £1, and NOVA suggests quests on sites you visit in Chrome.' },
  { at: CONVERT_FLOOR_XP, title: 'Reach the converter minimum', body: 'Your XP now qualifies for a conversion quote.' },
  links.tokenAddress
    ? { at: START_XP, title: 'Convert to GAMI', body: 'The converter in the wallet shows the live rate before you confirm.' }
    : { at: START_XP, title: 'Convert when GAMI launches', body: `At the wallet’s current rate that is ${quote(START_XP)}. Conversion stays closed until the token is live.` },
];

function Hub() {
  const root = useRef<HTMLElement>(null);
  const [say, setSay] = useState('');
  useEffect(
    () =>
      scrollHub(root.current!, {
        items: sources,
        onProgress: (p, i) =>
          setSay(p >= 0.9 ? 'Six sources, one balance. The XP amounts are examples.' : i < 0 ? 'Keep scrolling to connect them.' : sources[i].say),
      }),
    [],
  );
  return (
    <section className="hub" id="hub" ref={root}>
      <div data-pin>
        <header>
          <h2>Everything feeds one balance</h2>
          <p aria-hidden="true">{say}</p>
          <ul className="sr-only">{sources.map((s) => <li key={s.name}>{s.name}: {s.say}</li>)}</ul>
        </header>
      </div>
    </section>
  );
}

function Rate() {
  const [xp, setXp] = useState(START_XP);
  return (
    <>
      <h2>XP converts to GAMI</h2>
      <output className="amount" htmlFor="story-xp">{quote(xp)}</output>
      <div className="conv">
        <label htmlFor="story-xp"><span>Your XP</span><span>{fmt(xp)} XP</span></label>
        <input
          type="range"
          id="story-xp"
          min={CONVERT_FLOOR_XP}
          max={MAX_XP}
          step={50}
          value={xp}
          style={{ '--fill': `${((xp - CONVERT_FLOOR_XP) / (MAX_XP - CONVERT_FLOOR_XP)) * 100}%` } as React.CSSProperties}
          onChange={(e) => setXp(+e.target.value)}
        />
      </div>
      <p>
        The wallet currently quotes {R0_GAMI_PER_XP} GAMI per XP, with a {fmt(CONVERT_FLOOR_XP)} XP minimum. The rate can change. This is a quote, not an
        offer.
      </p>
    </>
  );
}

function Journey() {
  const path = useRef<HTMLDivElement>(null);
  useEffect(() => journeyLine(path.current!), []);
  return (
    <section className="journey" id="journey">
      <div className="wrap">
        <h2>From sign-in to conversion</h2>
        <p>One example player’s route. Your XP depends on partner rules.</p>
        <div className="path" ref={path}>
          {stops.map((s) => (
            <div className="stop" key={s.at}>
              <span className="dot" />
              <article><b>{fmt(s.at)} XP</b><h3>{s.title}</h3><p>{s.body}</p></article>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

interface ChapterProps {
  pose: Station;
  tone: 'purple' | 'white' | 'yellow';
  id?: string;
  /** Shown only when the 3D stage cannot run. */
  still?: { src: string; alt: string } | false;
  children: React.ReactNode;
}

const Chapter = ({ pose, tone, id, still, children }: ChapterProps) => (
  <section className={`chap ${tone}`} data-pose={pose} id={id}>
    <div className="wrap">
      <div className="copy">{children}</div>
      {still && <img className="still" src={still.src} alt={still.alt} />}
    </div>
  </section>
);

/** The opening scroll story: card → wallet → where XP comes from → what the token is → one player's route. */
export function Story() {
  const root = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const [flat, setFlat] = useState(false);

  useEffect(() => {
    let stop = () => {};
    let gone = false;
    import('../../lib/story/stage')
      .then(({ startStage }) => {
        if (gone || !root.current || !host.current) return;
        stop = startStage(host.current, [...root.current.querySelectorAll<HTMLElement>('.chap')], root.current.querySelector<HTMLElement>('.hub')!, () => {
          // A wallet screen did not load: drop the 3D stage and show the still pictures.
          if (gone) return;
          stop();
          stop = () => {};
          setFlat(true);
        });
      })
      .catch(() => {
        // No WebGL, or the 3D chunk did not load: show still pictures instead.
        if (!gone) setFlat(true);
      });
    return () => {
      gone = true;
      stop();
    };
  }, []);

  const still = (name: string, alt: string) => flat && { src: `/story/${name}.png`, alt };

  return (
    <div className={flat ? 'story flat' : 'story'} ref={root}>
      <div className="story-stage" ref={host} aria-hidden="true" />

      <Chapter pose="hero" tone="purple" still={still('card', 'Black Gami card with a purple G mark')}>
        <h1>Your spending should level you up</h1>
        <p>Pay, finish quests and keep a streak going. Gami counts all of it as XP, in a wallet you control.</p>
        <div className="actions">
          <Button variant="ink" href={links.testFlight}>Get the iPhone beta</Button>
          <Button variant="outline" href="/gamify">Gamify any link</Button>
        </div>
        <p className="story-note">Card shown is a concept design.</p>
      </Chapter>

      <Chapter pose="home" tone="white" id="wallet" still={still('home', 'Gami Wallet home screen with balance and level')}>
        <h2>Money and XP on one screen</h2>
        <p>Open the wallet and your USDC balance sits right above your level. In this example, 1,250 XP is level 2, with 250 XP left to reach level 3.</p>
      </Chapter>
      <Chapter pose="wallet" tone="white" still={still('wallet', 'Gami Wallet screen with Base and Solana addresses')}>
        <h2>You hold the keys</h2>
        <p>One wallet gives you an address on Base and another on Solana. Receive, send and bridge from the same tab. Sign-in is secured by Privy.</p>
      </Chapter>
      <Chapter pose="convert" tone="white" still={still('convert', 'XP converter screen in Gami Wallet')}>
        <h2>XP has somewhere to go</h2>
        <p>
          The converter shows what your XP would come to in GAMI, from {fmt(CONVERT_FLOOR_XP)} XP up.
          {links.tokenAddress ? '' : ' It gives a quote today and opens when the token launches.'}
        </p>
      </Chapter>

      <Hub />

      <Chapter pose="rate" tone="yellow" id="token"><Rate /></Chapter>
      <Chapter pose="two" tone="yellow">
        <h2>Two things, two jobs</h2>
        <dl>
          <div><dt>XP counts what you do</dt><dd>You earn it from payments, quests and streaks. It sets your level.</dd></div>
          <div><dt>GAMI is what XP becomes</dt><dd>A token on Base, held in your own wallet next to your USDC and ETH.</dd></div>
        </dl>
      </Chapter>
      <Chapter pose="live" tone="yellow">
        {links.tokenAddress ? (
          <>
            <h2>Check it on Base</h2>
            <p>GAMI transfers are public. Use the contract address on <a href={links.tokenExplorer} target="_blank" rel="noopener noreferrer">the block explorer</a> and ignore any other token with the same name.</p>
          </>
        ) : (
          <>
            <h2>GAMI is not live yet</h2>
            <p>No token has launched, so there is no contract address and no market price. Treat any GAMI token you see on an exchange as fake.</p>
            <p>At launch, the converter opens inside the wallet, and transfers will be public on Base for anyone to check.</p>
          </>
        )}
        <p className="story-note">Crypto is high risk. Nothing on this page is financial advice.</p>
      </Chapter>

      <Journey />
    </div>
  );
}
