// Everything a change must pass before it ships, in one command: the format and
// geometry checks, the ground-truth check, the content checks (likely mistakes fail;
// review items are listed by `npm run content -- --all`), that the banners shown for
// shared links still say what is true (npm run banners redraws them), the tests, and (when a Chromium browser
// is installed) every route of the site (home, each subject's map and pages, every step
// of every lesson of every subject) in one headless session, failing on any script error.
//   node scripts/check.mjs            all of it
//   node scripts/check.mjs --fast     skip the browser

import { spawnSync } from 'node:child_process';
import { subjects, pages, routes as allRoutes } from '../engine/outline.js';
import { findBrowser, openBrowser } from './browser.mjs';

const WORKER_READY = `new Promise((ok) => {
  const t = setTimeout(() => ok(false), 10000);
  const done = () => navigator.serviceWorker.controller && (clearTimeout(t), ok(true));
  done() || navigator.serviceWorker.addEventListener('controllerchange', done);
})`;

const run = (label, cmd, args) => {
  console.log(`\n── ${label} ──`);
  return spawnSync(cmd, args, { stdio: 'inherit' }).status === 0;
};

let ok = run('validate', process.execPath, ['scripts/validate.mjs']);
ok = run('facts', process.execPath, ['scripts/facts.mjs']) && ok;
ok = run('content', process.execPath, ['scripts/content-checks.mjs']) && ok;
ok = run('banners (what a shared link shows)', process.execPath, ['scripts/banners.mjs', '--check']) && ok;
ok = run('tests', process.execPath, ['--test', '--test-reporter=dot', 'test/**/*.test.mjs']) && ok;

if (!process.argv.includes('--fast')) {
  console.log('\n── every route in a headless browser ──');
  if (!findBrowser()) console.log('(skipped: no Chromium-based browser; set CHROME_BIN)');
  else {
    const routes = await allRoutes();
    const t0 = performance.now();
    const b = await openBrowser();
    const bad = [];
    for (const r of routes) {
      b.errors.length = 0;
      await b.goto(r);
      if (b.errors.length) bad.push(`✗ ${r}: ${[...new Set(b.errors)].join(' | ')}`);
    }
    await b.close();
    console.log(bad.length ? bad.join('\n') : `✓ ${routes.length} routes, no script errors (${Math.round(performance.now() - t0)} ms)`);
    ok = !bad.length && ok;

    // the production build serves the same site: spot-check it
    console.log('\n── production build ──');
    const built = spawnSync(process.execPath, ['scripts/build.mjs', '--out', 'dist'], { stdio: 'inherit' }).status === 0;
    const d = built && (await openBrowser({ root: new URL('../dist', import.meta.url).pathname }));
    if (d) {
      const sample = [routes[0], ...subjects.map((s) => `#/${s.id}`), ...subjects.map((s) => routes.find((r) => r.startsWith(`#/${s.id}/`) && /\/\d+$/.test(r)))].filter(Boolean);
      for (const r of sample) await d.goto(r);
      // every page of every subject; a glossary of a subject with written lessons lists terms
      for (const p of pages) {
        await d.goto(`#/${p.subject.id}/${p.id}`);
        sample.push(`#/${p.subject.id}/${p.id}`);
        if (p.id === 'glossary' && p.subject.lessons.some((l) => !l.planned) && !(await d.eval('document.querySelectorAll(".gloss__row").length'))) d.errors.push(`the ${p.subject.id} glossary is empty in the build`);
      }
      // the service worker installs (every precached file matched its hash) and takes the page
      if (!(await d.eval(WORKER_READY))) d.errors.push('the service worker did not take control within 10 s');
      console.log(d.errors.length ? `✗ dist: ${d.errors.join(' | ')}` : `✓ dist: ${sample.join(' ')}, service worker in control`);
      ok = !d.errors.length && ok;
      await d.close();
    } else ok = false;
  }
}

console.log(ok ? '\nAll checks passed.' : '\nSome checks failed.');
process.exit(ok ? 0 : 1);
