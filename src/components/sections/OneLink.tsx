import { GamifyBox } from '../GamifyBox';
import { SectionHead } from '../ui/Primitives';
import { Doors } from './Doors';

export function OneLink() {
  return (
    <section className="sec band" id="one-link">
      <div className="wrap">
        <SectionHead
          eyebrow="ONE LINK · GAMIFY ANYTHING"
          title="One link. Gamify anything."
          intro="Paste a site, a shop, a class or a habit. Gami drafts the quests, XP, streaks and badges. Then list it in the portal, play it in Chrome and keep the XP in the wallet."
        />
        <GamifyBox />
        <Doors />
      </div>
    </section>
  );
}
