# DNS and hosting for gamiprotocol.io

## Records

At the DNS provider for `gamiprotocol.io`:

| Host | Type | Value | Purpose |
|---|---|---|---|
| `@` | A | `76.76.21.21` | Apex → Vercel |
| `www` | CNAME | `cname.vercel-dns.com` | www → Vercel (redirect to apex in Vercel) |
| `raise` | CNAME | `cname.vercel-dns.com` | Withdrawn raise page: redirects to `/raise`, which answers 410 Gone |
| `privy` | CNAME | value shown in the Privy dashboard → Settings → Custom domain | Privy custom auth domain (used by the wallet and extension) |

Vercel may show a different target for a specific team; use whatever the Domains tab prints after adding the domain.

## Withdrawn raise page

`/raise` and `raise.gamiprotocol.io` were withdrawn (`vercel.json`, `api/gone.ts`). Keep the `raise` record and the domain in
Vercel, so old links reach the 410 page. Do not restore the page without written legal clearance: see `docs/legal-hold/`
in `Gami-Protocol/gami`.

## Vercel

`vercel.json` rewrites every other path to `index.html`, so `/partners` and `/docs` resolve. Set `www` to redirect to the apex
in Project → Domains.
