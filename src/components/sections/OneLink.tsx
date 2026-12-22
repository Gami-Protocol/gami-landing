import { SectionHead } from '../ui/Primitives';
import { Doors } from './Doors';

export function OneLink() {
  return (
    <section className="sec band" id="one-link">
      <div className="wrap">
        <SectionHead
          eyebrow="ONE LINK · THREE PLACES TO PLAY"
          title="Draft it here. Run it everywhere."
          intro="Paste a link and Gami finds what is worth rewarding. Then list it in the portal, play it in Chrome and keep the XP in the wallet."
        />
        <Doors />
      </div>
    </section>
  );
}
