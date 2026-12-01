// Measures what readers and authors wait for, so speed work is judged by numbers.
//   node scripts/bench.mjs [--root <site dir>] [--runs 5]
// --root points at another copy of the site (e.g. one with a large course) to bench it;
// --dist benches its production build (run npm run build there first); --slow emulates
// a slow 4G connection (150 ms latency, 1.6 Mbit/s down, 750 kbit/s up) like Chrome's preset.
// Prints the median of each measurement over --runs fresh browser sessions.

import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { openBrowser } from './browser.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const root = resolve(opt('--root', new URL('..', import.meta.url).pathname));
const runs = Number(opt('--runs', 5));
const site = args.includes('--dist') ? `${root}/dist` : root;
const { courses, lessons, pages, lessonUrl } = await import(pathToFileURL(`${root}/engine/outline.js`).href);
const written = lessons.filter((l) => !l.planned);
const steps = {};
for (const l of written) steps[l.id] = (await import(lessonUrl(l.id))).default.steps.length;
const busiest = written.reduce((a, l) => (steps[l.id] > steps[a.id] ? l : a));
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
  b.on((m) => {
    if (m.method === 'Network.loadingFinished') {
      bytes += m.params.encodedDataLength;
      requests++;
    }
  });
  // cold load of a lesson step, from navigation start to the app's ready mark
  const first = `#/${busiest.id}/2`;
  await b.goto(first, { reload: true });
  put('cold load to ready (ms)', await b.eval(`performance.getEntriesByName(${JSON.stringify(`ready ${first}`)})[0].startTime`));
  put('cold load transfer (KB)', bytes / 1024);
  put('cold load requests', requests);

  // stepping: hash change to ready, averaged over every step of the busiest lesson
  const per = [];
  for (let s = 1; s <= steps[busiest.id]; s++) {
    const t = await b.eval(`(async () => { const t = performance.now(); location.hash = '#/${busiest.id}/${s}';
      await new Promise((ok) => { const is = () => document.documentElement.dataset.ready === '#/${busiest.id}/${s}'; if (is()) ok(); addEventListener('anycourse:ready', () => is() && ok()); });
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
  const word = (await import(lessonUrl(busiest.id))).default.steps[1].short.split(' ')[0];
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
  const routes = ['#/', ...courses.map((c) => `#/${c.id}`), ...pages.map((p) => `#/${p.id}`)];
  for (const l of written) for (let s = 1; s <= steps[l.id]; s++) routes.push(`#/${l.id}/${s}`);
  const t1 = performance.now();
  for (const x of routes) await b.goto(x);
  put(`all ${routes.length} routes (ms)`, performance.now() - t1);
  await b.close();
}

console.log(`${site}\n${written.length} lessons, ${Object.values(steps).reduce((a, b) => a + b, 0)} steps; busiest: ${busiest.id} (${steps[busiest.id]} steps); median of ${runs} runs\n`);
for (const [k, v] of Object.entries(results)) console.log(`${k.padEnd(40)} ${median(v).toFixed(k.includes('requests') ? 0 : 1).padStart(10)}`);
