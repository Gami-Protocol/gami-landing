# Gami Landing

Marketing landing page for Gami Protocol: the wallet, the Chrome extension, card rewards, quests and game missions, the MCP server for companies, and the XP → GAMI / USDC ramp.

Built with Vite, React 18, TypeScript and Tailwind, styled with the locked **ARCADE Cyber-Brutalist** design system (dark ground, Space Grotesk uppercase, 3px frames, 8px offset shadows, square corners, one purple).

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm run verify     # typecheck + tests + production build
```

`npm run dev` also serves `/api/gamify`, which Vercel runs as a function in production.

Copy `.env.example` to `.env` to wire the store and docs links. Empty values fall back to in-page anchors.

## Layout

```
src/
  App.tsx                     section order = the explainer
  styles/tokens.css           ARCADE tokens, dark + light (Foundation) themes
  styles/globals.css          component styles, stable class names
  lib/gamify/                 one-link engine: read a page, pick actions, price quests (pure, tested)
  lib/economics.ts            ramp maths (pure, tested)
  lib/links.ts                env-driven outbound links
  components/ui/              Button, Eyebrow, TrustBadge, icons, Gami mark
  components/mocks/           wallet, side panel and mission card mocks
  lib/story/                  scroll animations and the 3D stage (three.js, loaded on demand)
  components/sections/        Nav, Story, HowItWorks, Wallet, Extension, Quests,
                              Companies, RampChart, Settlement, Cta, Footer
```

## One link

`/gamify?site=example.com` reads that page and drafts quests for it. `/gamify?for=running club` does the same from a few words. Both addresses can be shared.

- `api/gamify.ts` fetches the page on the server and returns only what people can do there, never the page. `api/_fetchPage.ts` refuses private addresses at connect time.
- `src/lib/gamify/engine.ts` follows the generator in the Gami NOVA app. Change the numbers there first.
- `?site=` is the same parameter the Chrome extension's "Add Gami to this site" button sends, so it can point here.
- The limit of 10 checks a minute is per server instance. Add a Vercel Firewall rule on `/api/gamify` for a hard limit.

## Page order

1. **Story** — scroll-driven opening: 3D card, wallet screens, XP hub, XP to GAMI slider, journey line.
   **One link** — the one-link box; partner portal, Chrome extension and mobile wallet.
2. **How it works** — Pay → Verify → Mint → Ramp, then the distribution of one £100 payment.
3. **Wallet** — ledger, convert flow (1,000 XP minimum), USDC on Base, card provisioning.
4. **Extension** — side panel: quests on the current site, NOVA, rewards, passkey.
5. **Quests · Games · Yield tasks** — three XP sources, a sponsored mission, studio mission pools, trust-level table.
6. **For companies** — MCP server tools, quest council, agentic web tool, automated rewarding pipeline.
7. **XP economics** — interactive twelve-month ramp of XP, GAMI and USDC.
8. **Settlement** — we route, we do not issue.
9. **CTA + footer.**

## Scroll story

`Story.tsx` opens the homepage. `lib/story/scroll.ts` holds two reusable animations: `scrollHub` (one shape moves to the centre, grows and connects to the others) and `journeyLine` (a line that draws itself with the scroll position). `lib/story/stage.ts` moves the 3D card, phone and coin between poses.

- three.js loads only on the homepage, after the page renders. Without WebGL the story shows still images from `public/story/`.
- With reduced motion on, the hub and line show their finished state.
- The slider uses `R0_GAMI_PER_XP` and `CONVERT_FLOOR_XP` from `lib/economics.ts`. The "not live yet" copy changes when `VITE_GAMI_TOKEN_ADDRESS` is set.
- The card is a concept design and is labelled as one.

## Waitlist quests

`supabase/migrations/20261222150000_waitlist_xp.sql` adds XP for joining the waitlist (50) and for each friend who joins (150). A member is paid for at most 5 friends every 7 days. Change any of these without a deploy:

```sql
update public.waitlist_xp_settings set friend_cap = 10;
```

The site reads these numbers from the database. The sign-up box needs the two public Supabase values in `.env.production`; a variable set in Vercel wins over that file. Emails are not confirmed, so the cap is what limits fake sign-ups.

## Rules the copy keeps

- No card-network or issuer brand names anywhere in `src/` (CI greps for them). Naming one is a claim about a commercial relationship.
- The GAMI token is described as launch-gated. No contract address, no pool link, until the address is published through Gami's own channels.
- The ramp chart is labelled illustrative. `src/lib/economics.ts` mirrors the shapes in the wallet's `lib/conversion.ts`; swap its constants for the ledger's `conversionRate()` and `xpForLevel()` when the API is live.
- Studio and merchant names in the mocks are placeholders.

## Deploy

Vite static output in `dist/`. `vercel.json` is included; `vercel --prod` from the repo root works with no further config.
