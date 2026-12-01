// Everything a change must pass before it ships, in one command:
// the format and geometry checks, the ground-truth check, and (when a Chromium
// browser is installed) a headless run of every page and lesson step that fails on
// any script error or failed request.
//   node scripts/check.mjs            all of it
//   node scripts/check.mjs --fast     skip the browser run

import { spawnSync } from 'node:child_process';
import { lessons, pages, lessonUrl } from '../engine/outline.js';

const run = (label, args) => {
  console.log(`\n── ${label} ──`);
  const r = spawnSync(process.execPath, args, { stdio: 'inherit' });
  return r.status === 0;
};

let ok = run('validate', ['scripts/validate.mjs']);
ok = run('facts', ['scripts/facts.mjs']) && ok;

if (!process.argv.includes('--fast')) {
  console.log('\n── browser: every step and page, looking for script errors ──');
  const targets = [['home'], ...pages.map((p) => [p.id])];
  for (const l of lessons.filter((x) => !x.planned)) {
    const n = (await import(lessonUrl(l.id))).default.steps.length;
    targets.push([l.id, Array.from({ length: n }, (_, i) => i + 1).join(',')]);
  }
  for (const t of targets) {
    const r = spawnSync(process.execPath, ['scripts/shot.mjs', ...t, '--no-shot'], { encoding: 'utf8' });
    if (r.status !== 0 && /No Chromium-based browser/.test(r.stderr)) {
      console.log('(skipped: no Chromium-based browser; set CHROME_BIN)');
      break;
    }
    const bad = r.stdout.split('\n').filter((x) => x.startsWith('✗'));
    if (r.status !== 0) ok = false;
    console.log(r.status === 0 ? `✓ ${t[0]}` : bad.join('\n') || r.stderr);
  }
}

console.log(ok ? '\nAll checks passed.' : '\nSome checks failed.');
process.exit(ok ? 0 : 1);
