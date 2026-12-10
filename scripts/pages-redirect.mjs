// The site moved from GitHub Pages (https://tko-ventures.github.io/anycourse/) to
// meta.url in content/site.js. GitHub Pages cannot send a real 301, so the `pages`
// workflow publishes this instead: for every page the build has (home, each subject,
// lesson and page), a stub at the same path that points search engines at the new
// address (rel=canonical) and sends readers there at once, keeping the path, query and
// #/route (so #/kafka/the-log/3 lands on the same step). 404.html does the same for any
// other path. sw.js replaces the old service worker: it deletes the old caches,
// unregisters itself and reloads open tabs, so returning readers get the redirect too.
//   node scripts/build.mjs && node scripts/pages-redirect.mjs [--from dist] [--out pages]

import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { meta } from '../content/site.js';

const arg = (name, def) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : def);
const root = new URL('..', import.meta.url).pathname;
const from = resolve(root, arg('--from', 'dist'));
const out = resolve(root, arg('--out', 'pages'));
const to = meta.url.replace(/\/?$/, '/');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** Every page of the built site, as a path relative to the site root ('' for home, 'kafka/' …). */
function pages(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? pages(join(dir, e.name)) : e.name === 'index.html' ? [relative(from, dir).split('\\').join('/').replace(/(.)$/, '$1/')] : [],
  );
}

// The script maps whatever path it was served at (the repo's sub-path, or any other) onto
// the new site, so one stub works for every page and for 404.html.
const stub = (path) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(meta.title)} has moved</title>
<meta name="robots" content="noindex">
<link rel="canonical" href="${esc(to + path)}">
<meta http-equiv="refresh" content="0; url=${esc(to + path)}">
<script>
  var base = '/' + (location.pathname.split('/')[1] || '') + '/';
  var path = location.hostname.endsWith('.github.io') && location.pathname.indexOf(base) === 0 ? location.pathname.slice(base.length) : location.pathname.replace(/^\\//, '');
  location.replace(${JSON.stringify(to)} + path + location.search + location.hash);
</script>
</head>
<body>
<p>${esc(meta.title)} has moved to <a href="${esc(to + path)}">${esc(to + path)}</a>.</p>
</body>
</html>
`;

const killSwitch = `// The site moved to ${to}: retire the old service worker and its caches, and reload
// every tab it controlled so the redirect page takes over.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (k.startsWith('anycourse:')) await caches.delete(k);
      await self.registration.unregister();
      for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url);
    })(),
  ),
);
`;

rmSync(out, { recursive: true, force: true });
const list = pages(from);
for (const p of list) {
  mkdirSync(join(out, p), { recursive: true });
  writeFileSync(join(out, p, 'index.html'), stub(p));
}
writeFileSync(join(out, '404.html'), stub(''));
writeFileSync(join(out, 'sw.js'), killSwitch);
writeFileSync(join(out, '.nojekyll'), '');
console.log(`${relative(root, out)}/: ${list.length} redirect pages to ${to}, 404.html, sw.js`);
