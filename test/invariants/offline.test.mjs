// The built site's service worker (engine/sw.js, engine/offline.js, scripts/build.mjs):
// what it caches, that the site keeps working offline, that a new deploy replaces the old
// one as a whole, and that dev mode never runs a worker. One browser session for the
// browser tests, in order (each starts from the state the one before left), serving the
// site under a sub-path, /anycourse/, as GitHub Pages does. The server's directory is a
// symlink, so a "deploy" (or switching the same origin to the source tree) is a swap.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT } from '../support.mjs';
import { installSample } from '../fixtures/sample.mjs';
import { findBrowser, openBrowser } from '../../scripts/browser.mjs';

const skip = findBrowser() ? false : 'no Chromium-based browser (set CHROME_BIN)';
const tmp = mkdtempSync(join(tmpdir(), 'anycourse-offline-'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Build a copy of the site into tmp/<name>, after edit(dir) changes its source. */
function buildCopy(name, edit) {
  const src = join(tmp, `${name}-src`);
  for (const p of ['engine', 'scripts', 'styles.css', 'index.html', 'package.json', 'assets']) cpSync(join(ROOT, p), join(src, p), { recursive: true });
  installSample(src); // the sample site (test/fixtures), not the repo's content/ (B54)
  symlinkSync(join(ROOT, 'node_modules'), join(src, 'node_modules'), 'dir');
  edit?.(src);
  const r = spawnSync(process.execPath, [join(src, 'scripts/build.mjs'), '--out', join(tmp, name)], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return { dir: join(tmp, name), build: /BUILD="(\w+)"/.exec(readFileSync(join(tmp, name, 'sw.js'), 'utf8'))[1] };
}
const edit = (file, from, to) => (dir) => {
  const p = join(dir, file);
  const s = readFileSync(p, 'utf8');
  assert.ok(s.includes(from), `${file}: ${from}`);
  writeFileSync(p, s.replace(from, to));
};

let v1, v2, b;
/** Point the site at /anycourse/ to another directory: a deploy. */
const deploy = (dir) => {
  try {
    unlinkSync(join(tmp, 'www/anycourse'));
  } catch {}
  symlinkSync(dir, join(tmp, 'www/anycourse'), 'dir');
};
/** Evaluate until truthy; page reloads in between are expected. */
async function until(expr, ms = 20000) {
  for (const t = Date.now(); Date.now() - t < ms; await sleep(100)) {
    try {
      const v = await b.eval(expr);
      if (v) return v;
    } catch {} // the page is reloading
  }
  assert.fail(`timed out waiting for ${expr}`);
}
const ours = () => b.eval(`caches.keys().then((k) => k.filter((n) => n.startsWith('anycourse:')))`);
const fetched = (path) => b.eval(`fetch(${JSON.stringify(path)}).then((r) => r.text())`);
const hero = () => b.eval(`document.querySelector('.hero h1')?.textContent`);
const stage = () => b.eval(`document.querySelector('#canvas svg')?.textContent ?? ''`);

before(() => {
  v1 = buildCopy('v1');
  // a deploy that changes both the app bundle (the site's hero) and a lesson file, whose name stays the same
  v2 = buildCopy('v2', (dir) => {
    edit('content/site.js', "title: 'Technical ideas, one step at a time'", "title: 'Technical ideas, second edition'")(dir);
    edit('content/caching/lessons/why-cache.js', "'Shoppers'", "'Buyers'")(dir);
  });
  mkdirSync(join(tmp, 'www')); // holds only the symlink anycourse/
  deploy(v1.dir);
});
after(async () => {
  await b?.close();
  rmSync(tmp, { recursive: true, force: true });
});

// Mutation: drop a file from PRECACHE in build.mjs (say, the glossary chunk) or record a
// wrong hash → fails here, and SW1 fails offline.
test('SW0 sw.js lists every file of the build (but the share pages) with the sha-256 of its bytes; index.html names it; the source index.html does not', () => {
  const sw = readFileSync(join(v1.dir, 'sw.js'), 'utf8');
  const [, pre, later] = /PRECACHE=(\{.*?\}),LATER=(\{.*?\});/.exec(sw);
  const listed = { ...JSON.parse(pre), ...JSON.parse(later) };
  const files = readdirSync(v1.dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && !e.name.startsWith('.') && e.name !== 'sw.js')
    .map((e) => relative(v1.dir, join(e.parentPath, e.name)))
    .filter((f) => !/^([^/]+\/){1,2}index\.html$|^([^/]+\/)?banner\.png$|^(?:sitemap\.xml|robots\.txt)$/.test(f)); // pre-rendered pages, banners and crawler files, which the app never asks for (SH3)
  assert.deepEqual(Object.keys(listed).sort(), files.sort());
  for (const f of files) assert.equal(listed[f], createHash('sha256').update(readFileSync(join(v1.dir, f))).digest('hex').slice(0, 16), f);
  const html = readFileSync(join(v1.dir, 'index.html'), 'utf8');
  const head = html.slice(0, html.indexOf('</head>'));
  for (const f of ['index.html', 'digest/caching.json', ...[...head.matchAll(/(?:src|href)="([^"?#:]+)"/g)].map((m) => m[1])]) assert.ok(f in JSON.parse(pre), `${f} is precached`);
  assert.match(html, /<meta name="anycourse:sw" content="sw.js" \/>/);
  assert.doesNotMatch(readFileSync(join(ROOT, 'index.html'), 'utf8'), /anycourse:sw/);
  assert.notEqual(v1.build, v2.build);
});

// Mutation: skip clients.claim() → the page is not controlled; drop a file from PRECACHE,
// or serve index.html only for '' (not for '?theme=…') → fails offline.
test('SW1 once the worker controls the page, home, a visited lesson and the glossary render offline with no script errors', { skip }, async () => {
  b = await openBrowser({ root: join(tmp, 'www'), path: '/anycourse/' });
  await b.goto('#/');
  await until('!!navigator.serviceWorker.controller');
  await b.goto('#/caching/why-cache/2');
  assert.deepEqual(await ours(), [`anycourse:${b.base.replace(/\?.*/, '')}:${v1.build}`], 'one cache, named by scope and build');

  await b.send('Network.enable');
  await b.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  try {
    assert.equal(await b.goto('#/', { reload: true, cache: true }), true);
    assert.equal(await hero(), 'Technical ideas, one step at a time');
    assert.equal(await b.goto('#/caching/why-cache/3', { reload: true, cache: true }), true);
    assert.equal(await b.eval(`document.querySelector('#head h1')?.textContent`), 'Why Cache');
    assert.match(await stage(), /Shoppers/);
    assert.equal(await b.goto('#/caching/glossary', { reload: true, cache: true }), true);
    assert.ok((await b.eval('document.querySelectorAll(".gloss__row").length')) > 0, 'glossary rows');
    // clean path navigation also works offline via sw.js shell fallback
    const cleanUrl = new URL('/anycourse/caching/why-cache/#3', b.base).href;
    await b.send('Page.navigate', { url: cleanUrl });
    await until(`document.querySelector('#head h1')?.textContent === 'Why Cache'`);
    assert.match(await stage(), /Shoppers/);
    assert.equal(await b.eval('navigator.onLine'), false, 'really offline');
  } finally {
    await b.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  }
  assert.deepEqual(b.errors, []);
});

// Mutation: skipWaiting() on install (the old page is switched under the reader), or a
// cache-first fetch that falls through to the network → the old page sees the new lesson
// (the fetches below) before it moves; no reload on controllerchange → the page keeps
// the old bundle while the worker serves the new lesson.
test('SW2 a deploy is served whole: the old build until the page moves, at the next route change, then the new one, and the old cache is gone', { skip }, async () => {
  // A fresh session: after DevTools' offline emulation is lifted, Chrome sometimes stops
  // counting a reloaded page as the worker's client and activates the next build at once
  // (about 1 run in 10). The page then reloads into it (index.html's controllerchange
  // guard), so nothing mixes, but this test is about the ordinary path.
  await b.close();
  b = await openBrowser({ root: join(tmp, 'www'), path: '/anycourse/' });
  await b.goto('#/');
  await until('!!navigator.serviceWorker.controller');
  deploy(v2.dir);
  // the server has v2 now; this page and every file it asks for stay v1
  assert.match(await fetched('content/caching/lessons/why-cache.js'), /Shoppers/);
  assert.match(await fetched('index.html'), new RegExp(readFileSync(join(v1.dir, 'index.html'), 'utf8').match(/engine\/main-\w+\.js/)[0]));
  await b.eval('navigator.serviceWorker.getRegistration().then((r) => r.update())');
  await until('navigator.serviceWorker.getRegistration().then((r) => !!r.waiting)');
  assert.match(await fetched('content/caching/lessons/why-cache.js'), /Shoppers/, 'a waiting build serves nothing');
  assert.equal((await ours()).length, 2, 'both builds cached while v1 is still in use');

  await b.goto('#/caching/why-cache/2'); // the next route change moves the page to v2
  await until(`document.querySelector('#canvas svg')?.textContent.includes('Buyers')`);
  await b.goto('#/');
  assert.equal(await hero(), 'Technical ideas, second edition', 'the new bundle with the new lesson');
  assert.deepEqual(await ours(), [`anycourse:${b.base.replace(/\?.*/, '')}:${v2.build}`], 'the old cache is deleted');
  assert.deepEqual(b.errors, []);
});

// Mutation: drop the `if (reg.waiting) return apply()` in offline.js → the reload keeps v2.
test('SW3 an update downloaded earlier is picked up by the next reload', { skip }, async () => {
  deploy(v1.dir); // roll back: to the worker, just another new build
  await b.eval('navigator.serviceWorker.getRegistration().then((r) => r.update())');
  await until('navigator.serviceWorker.getRegistration().then((r) => !!r.waiting)');
  await b.goto('#/', { reload: true, cache: true });
  await until(`document.querySelector('.hero h1')?.textContent === 'Technical ideas, one step at a time'`);
  await b.goto('#/caching/why-cache/1');
  assert.match(await stage(), /Shoppers/);
  assert.deepEqual(await ours(), [`anycourse:${b.base.replace(/\?.*/, '')}:${v1.build}`]);
  assert.deepEqual(b.errors, []);
});

// Mutation: drop gone() in offline.js → the cached build keeps being served over the
// source tree; register in dev → a registration remains.
test('SW4 when the same origin serves the source tree, the leftover worker and its caches go, and dev mode registers none', { skip }, async () => {
  deploy(ROOT);
  await b.goto('#/', { reload: true, cache: true }); // served by the old worker, one last time
  await until(`!!document.querySelector('script[src="engine/main.js"]') && document.documentElement.dataset.ready === '#/'`);
  await sleep(1500); // dev mode had its idle moment to (not) register
  assert.equal(await b.eval('navigator.serviceWorker.getRegistrations().then((r) => r.length)'), 0);
  assert.equal(await b.eval('!!navigator.serviceWorker.controller'), false);
  assert.deepEqual(await ours(), []);
  // the only error is the 404 that told the old build its worker is gone
  assert.deepEqual(
    b.errors.filter((e) => !/404 .*\/anycourse\/sw\.js$/.test(e)),
    [],
  );
});
