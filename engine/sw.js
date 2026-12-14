// The service worker of a built site. `npm run build` writes it to dist/sw.js with
// BUILD, PRECACHE and LATER defined above this code; dev mode never registers it
// (engine/offline.js). Paths are relative to the worker's scope, so the site works
// at / and under a sub-path like /anycourse/.
//
// One cache per build, holding that build's files and nothing else: a page is served
// by the build it was loaded with, as a whole, until engine/offline.js moves it to a
// newer one. Every file is checked against the sha-256 the build recorded, so a cache
// never mixes two deploys, even for files whose names carry no hash (index.html,
// lessons, digest.json). Freshness comes from the browser's update check of sw.js on
// every visit: sw.js names the build, so any change to any file changes sw.js.
/* global BUILD, PRECACHE, LATER */

const SCOPE = self.registration.scope;
const PREFIX = `anycourse:${SCOPE}:`; // other sites on the same origin keep their own caches
const NAME = PREFIX + BUILD;
const FILES = { ...PRECACHE, ...LATER }; // path → first 16 hex digits of the sha-256 of its bytes
const url = (path) => new URL(path, SCOPE).href;

async function sha(buf) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', buf));
  return [...d.slice(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const keep = (res, buf) => new Response(buf, { headers: { 'content-type': res.headers.get('content-type') ?? '' } });

/** This build's copy of a file: from an older cache when the bytes are the same (an update downloads only what changed), else from the network. */
async function fetchFile(path) {
  const old = await caches.match(url(path));
  if (old) {
    const buf = await old.arrayBuffer();
    if ((await sha(buf)) === FILES[path]) return keep(old, buf);
  }
  const res = await fetch(url(path), { cache: 'no-cache', priority: 'low' });
  const buf = await res.arrayBuffer();
  if (!res.ok || (await sha(buf)) !== FILES[path]) throw new Error(`${path}: the server does not have this build's copy (${res.status})`);
  return keep(res, buf);
}

// All or nothing: a failed install leaves no cache, and the browser tries again on the next visit.
self.addEventListener('install', (e) =>
  e.waitUntil(
    caches.open(NAME).then((cache) =>
      Promise.all(Object.keys(PRECACHE).map(async (path) => cache.put(url(path), await fetchFile(path)))).catch(async (err) => {
        await caches.delete(NAME);
        throw err;
      }),
    ),
  ),
);

// A new build waits until a page asks for it (engine/offline.js), so no open page ever
// loses the files it was built with; then it takes every page in its scope.
self.addEventListener('message', (e) => e.data === 'skip-waiting' && e.waitUntil(self.skipWaiting()));

self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (k.startsWith(PREFIX) && k !== NAME) await caches.delete(k);
      await self.clients.claim();
    })(),
  ),
);

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(SCOPE)) return;
  let path = decodeURIComponent(new URL(req.url).pathname.slice(new URL(SCOPE).pathname.length));
  if (req.mode === 'navigate') {
    if (path === '' || path === 'index.html') return e.respondWith(serve('index.html'));
    if (!path.includes('.')) return e.respondWith(serveShell());
    return;
  }
  if (Object.hasOwn(FILES, path)) e.respondWith(serve(path));
  // anything else (sw.js itself, files of other builds) goes to the network as usual
});

/** Serve the cached root shell with root-relative asset paths adjusted to SCOPE so clean-URL navigation works offline. */
async function serveShell() {
  const res = await serve('index.html');
  if (!res.ok) return res;
  const base = new URL(SCOPE).pathname;
  const html = (await res.text())
    .replace('<meta name="anycourse:root" content="." />', `<meta name="anycourse:root" content="${base}" />`)
    .replace(/(<(?:link|script)\b[^>]*?\s(?:href|src)=")(?!https?:|\/\/|data:|#)([^"]+")/g, `$1${base}$2`)
    .replace(/(<meta name="anycourse:(?:digest|sw)" content=")([^"]+")/g, `$1${base}$2`);
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } });
}

/** Cache first: the cache holds exactly this build. A file not precached is cached on first use, if it is this build's. */
async function serve(path) {
  const cache = await caches.open(NAME);
  const hit = await cache.match(url(path));
  if (hit) return hit;
  const res = await fetch(url(path), { cache: 'no-cache' }); // offline: a network error, as without a worker
  const buf = await res.clone().arrayBuffer();
  if (res.ok && (await sha(buf)) === FILES[path]) await cache.put(url(path), keep(res, buf));
  else if (res.ok) self.registration.update().catch(() => {}); // the server has a newer build: fetch it, and keep this copy out of this build's cache
  return res;
}
