import qrcode from 'qrcode-generator';
import { useMemo } from 'react';
import { links, portalHref } from '../../lib/links';
import type { FeaturePack } from '../../lib/gamify/engine';
import { Button } from '../ui/Primitives';

/** Dark on white whatever the theme, with the four-module quiet zone scanners need. */
function QrCode({ value, label }: { value: string; label: string }) {
  const { path, size } = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(value);
    qr.make();
    const n = qr.getModuleCount();
    let d = '';
    for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) if (qr.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
    return { path: d, size: n + 8 };
  }, [value]);
  return (
    <svg className="qr" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <rect width={size} height={size} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  );
}

const hasPlay = links.playStore.startsWith('http');
const iosUrl = links.appStore.startsWith('http') ? links.appStore : links.testFlight;

/** Where a set of quests goes next: the portal lists it, the extension shows it on the site, the wallet holds the XP. */
export function Doors({ site, pack }: { site?: string; pack?: FeaturePack }) {
  return (
    <div className="routes doors">
      <div className="cd">
        <small>01 · PARTNER PORTAL</small>
        <h3>Put it live</h3>
        <p>{site ? `List ${site} with these quests. We have filled in what we know.` : 'List your site, game or shop so players can find its quests.'}</p>
        <Button href={portalHref(site, pack)}>Open the portal</Button>
      </div>
      <div className="cd">
        <small>02 · CHROME EXTENSION</small>
        <h3>Play on the site</h3>
        <p>The side panel shows a listed site’s quests while people browse it, with their progress and XP.</p>
        <Button href={links.chromeStore}>Add to Chrome</Button>
      </div>
      <div className="cd">
        <small>03 · MOBILE WALLET</small>
        <h3>Keep the XP</h3>
        <p>The same account on a phone: XP, rewards and quest history.{hasPlay ? '' : ' iPhone beta now, Android to follow.'}</p>
        <div className="door-wallet">
          <div className="door-btns">
            <Button href={iosUrl}>{iosUrl === links.testFlight ? 'Get the iPhone beta' : 'Get it for iPhone'}</Button>
            {hasPlay && <Button variant="outline" href={links.playStore}>Get it for Android</Button>}
          </div>
          <QrCode value={iosUrl} label="QR code: open the iPhone wallet download on your phone" />
        </div>
      </div>
    </div>
  );
}
