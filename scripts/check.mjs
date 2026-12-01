// Everything a change must pass before it ships, in one command: the format and
// geometry checks, the ground-truth check, the tests, and (when a Chromium browser
// is installed) every route of the site (home, each course, each page, every step
// of every lesson) in one headless session, failing on any script error.
//   node scripts/check.mjs            all of it
//   node scripts/check.mjs --fast     skip the browser

import { spawnSync } from 'node:child_process';
import { courses, lessons, pages, lessonUrl } from '../engine/outline.js';
import { findBrowser, openBrowser } from './browser.mjs';

const run = (label, cmd, args) => {
  console.log(`\n── ${label} ──`);
  return spawnSync(cmd, args, { stdio: 'inherit' }).status === 0;
};

let ok = run('validate', process.execPath, ['scripts/validate.mjs']);
ok = run('facts', process.execPath, ['scripts/facts.mjs']) && ok;
ok = run('tests', process.execPath, ['--test', '--test-reporter=dot', 'test/**/*.test.mjs']) && ok;

if (!process.argv.includes('--fast')) {
  console.log('\n── every route in a headless browser ──');
  if (!findBrowser()) console.log('(skipped: no Chromium-based browser; set CHROME_BIN)');
  else {
    const routes = ['#/', ...courses.map((c) => `#/${c.id}`), ...pages.map((p) => `#/${p.id}`)];
    for (const l of lessons) {
      const n = l.planned ? 1 : (await import(lessonUrl(l.id))).default.steps.length;
      for (let s = 1; s <= n; s++) routes.push(`#/${l.id}/${s}`);
    }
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
  }
}

console.log(ok ? '\nAll checks passed.' : '\nSome checks failed.');
process.exit(ok ? 0 : 1);
