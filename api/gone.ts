/**
 * 410 Gone for the withdrawn token raise page, so crawlers drop it quickly.
 * Do not restore it without written legal clearance: see docs/legal-hold/ in Gami-Protocol/gami.
 */
const BODY = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Page removed · Gami Protocol</title>
<style>
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0e0e12;color:#fff;font:16px/1.6 system-ui,sans-serif;padding:24px;box-sizing:border-box}
h1{font-size:24px;margin:0 0 12px}p{color:#c3bfd2;margin:0 0 12px}a{color:#b794ff}
</style>
</head>
<body><main><h1>This page has been removed</h1><p>It is no longer published.</p><p><a href="https://gamiprotocol.io/">Go to the Gami homepage</a></p></main></body>
</html>
`;

const headers = {
  'content-type': 'text/html; charset=utf-8',
  'cache-control': 'public, max-age=0, s-maxage=3600, must-revalidate',
  'x-robots-tag': 'noindex, nofollow',
};

export const GET = (): Response => new Response(BODY, { status: 410, headers });
export const HEAD = (): Response => new Response(null, { status: 410, headers });
