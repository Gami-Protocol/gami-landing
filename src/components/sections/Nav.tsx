import { GamiMark } from '../ui/Icons';
import { Button } from '../ui/Primitives';
import { links } from '../../lib/links';

const items: Array<[string, string]> = [
  ['/gamify', 'Gamify'],
  ['/#how', 'How it works'],
  ['/#wallet', 'Wallet'],
  ['/#extension', 'Extension'],
  ['/#quests', 'Quests'],
  ['/#ramp', 'XP economics'],
  ['/#companies', 'For companies'],
  [links.docs, 'Docs'],
];

export function Nav() {
  return (
    <header className="nav">
      <div className="wrap">
        <a className="brand" href="/"><GamiMark className="mark" />GAMI</a>
        <nav className="navlinks" aria-label="Sections">
          {items.map(([href, label]) => <a key={href} href={href}>{label}</a>)}
        </nav>
        {/* Narrow screens: the inline links are hidden, so the same links live in a menu. */}
        <details className="menu">
          <summary>Menu</summary>
          <nav aria-label="Menu" onClick={(e) => { (e.currentTarget.closest('details') as HTMLDetailsElement).open = false; }}>
            {items.map(([href, label]) => <a key={href} href={href}>{label}</a>)}
          </nav>
        </details>
        <div className="navcta">
          <a className="quiet" href={links.chromeStore} {...(links.chromeStore.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>Add to Chrome</a>
          <Button size="sm" href="/#cta">Get the wallet</Button>
        </div>
      </div>
    </header>
  );
}
