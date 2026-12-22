import { Hexagon } from '../ui/Icons';
import { Eyebrow, LiveBadge } from '../ui/Primitives';
import { PhoneMock } from '../mocks/PhoneMock';
import { GamifyBox } from '../GamifyBox';

export function Hero() {
  return (
    <section className="hero hexbg">
      <div className="wrap grid">
        <div className="stage" aria-label="Gami Wallet showing XP balance, with XP, GAMI, USDC and card badges">
          <div className="hexfill" />
          <Hexagon className="bighex" />
          <div className="square" />
          <PhoneMock />
          <div className="coin xp">XP<span>+186</span></div>
          <div className="coin gami"><img src="/gami-token.png" alt="GAMI token" width={112} height={112} /></div>
          <div className="coin usdc">USDC<span>ON BASE</span></div>
          <div className="coin card">CARD<span>•• 4417</span></div>
        </div>
        <div>
          <Eyebrow>ONE LINK · GAMIFY ANYTHING</Eyebrow>
          <h1 style={{ marginTop: 16 }}>One link. <span className="p">Gamify</span> anything.</h1>
          <p className="lead">
            Paste a site, a shop, a class or a habit. Gami drafts the quests, XP, streaks and badges. List it in the portal, play it in
            Chrome and keep the XP in your wallet.
          </p>
          <GamifyBox />
          <div className="stats">
            <div className="stat"><div className="v">1<em>:</em>1</div><div className="l">XP per £1 settled · base rate</div></div>
            <div className="stat"><div className="v">8453</div><div className="l">Base chain ID · gasless for you</div></div>
          </div>
          <div style={{ marginTop: 32 }}><LiveBadge /></div>
        </div>
      </div>
    </section>
  );
}
