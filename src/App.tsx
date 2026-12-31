import { useEffect } from 'react';
import { SvgDefs } from './components/ui/Icons';
import { Nav } from './components/sections/Nav';
import { Story } from './components/sections/Story';
import { OneLink } from './components/sections/OneLink';
import { HowItWorks } from './components/sections/HowItWorks';
import { Wallet } from './components/sections/Wallet';
import { Extension } from './components/sections/Extension';
import { Quests } from './components/sections/Quests';
import { Companies } from './components/sections/Companies';
import { RampChart } from './components/sections/RampChart';
import { Settlement } from './components/sections/Settlement';
import { Cta } from './components/sections/Cta';
import { Footer } from './components/sections/Footer';
import { Gamify } from './pages/Gamify';
import { Raise } from './pages/Raise';
import { Partners } from './pages/Partners';
import { Docs } from './pages/Docs';
import { useLinkInterceptor, usePath } from './lib/router';
import { isRaiseHost } from './lib/site';

function Home() {
  return (
    <main id="top">
      <Story />
      <OneLink />
      <HowItWorks />
      <Wallet />
      <Extension />
      <Quests />
      <RampChart />
      <Settlement />
      <Companies />
      <Cta />
    </main>
  );
}

const pages: Record<string, { title: string; el: () => JSX.Element }> = {
  '/': { title: 'Gami Protocol', el: Home },
  '/gamify': { title: 'Gamify anything · Gami Protocol', el: Gamify },
  '/raise': { title: 'Raise · Gami Protocol', el: Raise },
  '/partners': { title: 'Partners · Gami Protocol', el: Partners },
  '/docs': { title: 'Docs · Gami Protocol', el: Docs },
};

/**
 * Home page order is the explainer: the scroll story (card, wallet, XP, token, journey) → paste a link and where it runs → pay → wallet → extension → play and quest → the ramp → settlement → plug in → CTA.
 * The consumer story runs first and the company story (MCP server, partners) follows it.
 * Section bands alternate (plain / band) so each pair reads as a step down the page. /gamify, /raise, /partners and /docs are separate pages.
 */
export default function App() {
  useLinkInterceptor();
  const path = usePath();
  // On the raise subdomain the root is the raise page; anything else there falls back to it too.
  const page = isRaiseHost() ? pages['/raise'] : pages[path] ?? pages['/'];
  useEffect(() => {
    document.title = page.title;
  }, [page.title]);
  const Page = page.el;
  return (
    <>
      <SvgDefs />
      <Nav />
      <Page />
      <Footer />
    </>
  );
}
