// Offline and instant repeat visits for a built site: registers the service worker
// that `npm run build` writes (dist/sw.js, named by <meta name="anycourse:sw">) once
// the first route has rendered and the browser is idle, and moves the page to a new
// deploy at a moment the reader will not notice. Dev mode (no such meta) registers
// nothing and removes a worker left over from viewing a build on the same origin, so
// authors never debug stale code. main.js imports this for its side effects.

const sw = navigator.serviceWorker;
const file = document.querySelector('meta[name="anycourse:sw"]')?.content;
const idle = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 0));

if (sw) addEventListener('anycourse:ready', () => idle(() => (file ? register() : forget()).catch(() => {})), { once: true });

async function register() {
  // (a page reloads when a newer build takes over its tab: an inline script build.mjs puts in index.html)
  const controlled = () => !!sw.controller;
  const reg = await sw.register(file);
  const apply = () => reg.waiting?.postMessage('skip-waiting');
  // downloaded on an earlier visit: the reader has only just arrived, so switch now
  if (reg.waiting) return apply();
  // found during this visit: switch at the next route change. (Not when the tab is hidden:
  // that also happens while it unloads, and a page loading the old build would lose its files.)
  reg.addEventListener('updatefound', () => {
    const next = reg.installing;
    const onMove = () => {
      removeEventListener('hashchange', onMove);
      removeEventListener('anycourse:navigate', onMove);
      apply();
    };
    next?.addEventListener('statechange', () => {
      if (next.state === 'installed' && controlled()) {
        addEventListener('hashchange', onMove, { once: true });
        addEventListener('anycourse:navigate', onMove, { once: true });
      }
    });
  });
  let checked = Date.now();
  const check = () => navigator.onLine && controlled() && reg.update().catch(gone);
  // a tab left open for days still updates
  document.addEventListener('visibilitychange', () => !document.hidden && Date.now() - checked > 3600e3 && ((checked = Date.now()), check()));
  check();
}

/** The update check failed: if the server no longer has a worker at all (say, the same origin now serves the source tree), drop ours. */
async function gone() {
  const res = await fetch(file, { method: 'HEAD', cache: 'no-store' }).catch(() => null); // offline: keep it
  if (res?.status === 404) await forget();
}

/** Unregister any worker whose scope covers this page and delete its caches; reload if one was serving the page. */
async function forget() {
  let removed = false;
  for (const reg of await sw.getRegistrations()) {
    if (!location.href.startsWith(reg.scope)) continue;
    removed = (await reg.unregister()) || removed;
    for (const k of await caches.keys()) if (k.startsWith(`anycourse:${reg.scope}:`)) await caches.delete(k);
  }
  if (removed && sw.controller) location.reload();
}
