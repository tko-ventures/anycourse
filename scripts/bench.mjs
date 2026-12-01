// Measures what readers and authors wait for, so speed work is judged by numbers.
//   node scripts/bench.mjs [--root <site dir>] [--runs 5]
// --root points at another copy of the site (e.g. one with a large subject) to bench it;
// --dist benches its production build (run npm run build there first); --slow emulates
// a slow 4G connection (150 ms latency, 1.6 Mbit/s down, 750 kbit/s up) like Chrome's preset.
// Prints the median of each measurement over --runs fresh browser sessions.
// "repeat visit" reloads the page in the same session, as a returning reader does: in a
// build, once its service worker has installed and taken the page; without one, the
// browser revalidates every file (the server answers 304, as Vercel does).
// --no-sw benches a build with its service worker left unregistered (the "before").
//
// Measured on the 35-lesson Kafka course, --dist --slow, median of 5:
//   repeat visit to ready   --no-sw: 689 ms, 5 requests (304s) · with the worker: 18 ms, 0 requests

import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { openBrowser } from './browser.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const root = resolve(opt('--root', new URL('..', import.meta.url).pathname));
const runs = Number(opt('--runs', 5));
const site = args.includes('--dist') ? `${root}/dist` : root;
const { lessons, lessonUrl, lessonKey, routes: allRoutes } = await import(pathToFileURL(`${root}/engine/outline.js`).href);
const written = lessons.filter((l) => !l.planned);
const steps = {};
for (const l of written) steps[lessonKey(l)] = (await import(lessonUrl(l.subject, l.id))).default.steps.length;
const busiest = lessonKey(written.reduce((a, l) => (steps[lessonKey(l)] > steps[lessonKey(a)] ? l : a))); // "<subject>/<lesson>": its route is #/<subject>/<lesson>/<step>
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const results = {};
const put = (k, v) => (results[k] ??= []).push(v);

const t0 = performance.now();
spawnSync(process.execPath, [`${root}/scripts/validate.mjs`], { cwd: root });
put('validate, whole site (ms)', performance.now() - t0);

for (let r = 0; r < runs; r++) {
  const b = await openBrowser({ root: site });
  let bytes = 0;
  let requests = 0;
  await b.send('Network.enable');
  if (args.includes('--slow')) await b.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6e6 / 8) * 0.9, uploadThroughput: (750e3 / 8) * 0.9 });
  const fromWorker = new Set(); // answered by the service worker: no network
  b.on((m) => {
    if (m.method === 'Network.responseReceived' && m.params.response.fromServiceWorker) fromWorker.add(m.params.requestId);
    if (m.method === 'Network.loadingFinished' && !fromWorker.has(m.params.requestId)) {
      bytes += m.params.encodedDataLength;
      requests++;
    }
  });
  if (args.includes('--no-sw')) await b.send('Page.addScriptToEvaluateOnNewDocument', { source: "document.addEventListener('readystatechange', () => document.querySelector('meta[name=\"anycourse:sw\"]')?.remove(), { once: true })" });
  // cold load of a lesson step, from navigation start to the app's ready mark
  const first = `#/${busiest}/2`;
  await b.goto(first, { reload: true });
  put('cold load to ready (ms)', await b.eval(`performance.getEntriesByName(${JSON.stringify(`ready ${first}`)})[0].startTime`));
  put('cold load transfer (KB)', bytes / 1024);
  put('cold load requests', requests);

  // repeat visit: the same page again, as a returning reader opens it
  if (await b.eval(`!!navigator.serviceWorker && !!document.querySelector('meta[name="anycourse:sw"]')`)) {
    // the worker installs in the background, precaching the build, then takes the page
    const at = await b.eval(`new Promise((ok) => {
      const t = setTimeout(() => ok(0), 60000);
      const done = () => navigator.serviceWorker.controller && (clearTimeout(t), ok(performance.now()));
      done() || navigator.serviceWorker.addEventListener('controllerchange', done);
    })`);
    if (!at) throw new Error('the service worker did not take control within 60 s');
    put('worker in control after (ms)', at);
  }
  bytes = 0;
  requests = 0;
  await b.goto(first, { reload: true, cache: true });
  put('repeat visit to ready (ms)', await b.eval(`performance.getEntriesByName(${JSON.stringify(`ready ${first}`)})[0].startTime`));
  put('repeat visit transfer (KB)', bytes / 1024);
  put('repeat visit requests', requests);

  // stepping: hash change to ready, averaged over every step of the busiest lesson
  const per = [];
  for (let s = 1; s <= steps[busiest]; s++) {
    const t = await b.eval(`(async () => { const t = performance.now(); location.hash = '#/${busiest}/${s}';
      await new Promise((ok) => { const is = () => document.documentElement.dataset.ready === '#/${busiest}/${s}'; if (is()) ok(); addEventListener('anycourse:ready', () => is() && ok()); });
      return performance.now() - t; })()`);
    per.push(t);
  }
  put('step change (ms, mean)', per.reduce((a, x) => a + x, 0) / per.length);

  // animation: main-thread script time per second of a busy step
  await b.send('Performance.enable');
  const metric = async () => Object.fromEntries((await b.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
  const m0 = await metric();
  await new Promise((ok) => setTimeout(ok, 3000));
  const m1 = await metric();
  put('animation: script ms per second', ((m1.ScriptDuration - m0.ScriptDuration) * 1000) / 3);
  put('animation: style+layout ms per second', ((m1.RecalcStyleDuration - m0.RecalcStyleDuration + m1.LayoutDuration - m0.LayoutDuration) * 1000) / 3);

  // search: open it and wait for a step result (the index needs every lesson)
  bytes = 0;
  requests = 0;
  const [bs, bl] = busiest.split('/');
  const word = (await import(lessonUrl(bs, bl))).default.steps[1].short.split(' ')[0];
  put(
    'search ready (ms)',
    await b.eval(`(async () => { const t = performance.now();
      dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, ctrlKey: true }));
      const input = document.getElementById('search-input'); input.value = ${JSON.stringify(word)}; input.dispatchEvent(new Event('input'));
      while (![...document.querySelectorAll('.search__kind')].some((e) => e.textContent === 'Step')) { await new Promise((r) => setTimeout(r, 5)); input.dispatchEvent(new Event('input')); }
      return performance.now() - t; })()`),
  );
  put('search transfer (KB)', bytes / 1024);
  put('search requests', requests);

  // every route, as npm run check visits them
  const routes = await allRoutes();
  const t1 = performance.now();
  for (const x of routes) await b.goto(x);
  put(`all ${routes.length} routes (ms)`, performance.now() - t1);
  await b.close();
}

console.log(`${site}\n${written.length} lessons, ${Object.values(steps).reduce((a, b) => a + b, 0)} steps; busiest: ${busiest} (${steps[busiest]} steps); median of ${runs} runs\n`);
for (const [k, v] of Object.entries(results)) console.log(`${k.padEnd(40)} ${median(v).toFixed(k.includes('requests') ? 0 : 1).padStart(10)}`);
