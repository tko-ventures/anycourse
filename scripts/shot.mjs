// Screenshots of lesson steps, the home page, a subject's map or a page, to check a
// diagram by eye. Fails on any script error.
//   node scripts/shot.mjs <target> [steps] [--dark] [--size 1440x900] [--out dir]
//   node scripts/shot.mjs caching/why-cache 6 | 1,4,7 | all   lesson steps
//   node scripts/shot.mjs home | caching                       the home page, a subject's map
//   node scripts/shot.mjs caching/glossary | caching/glossary/c   a page (and an anchor)
//   node scripts/shot.mjs caching/why-cache all --size 390x844  a phone
// Screenshots land in shots/ (git-ignored), named by the route with "--" between its
// parts: home.png, caching.png, caching--why-cache--3.png, caching--glossary--c.png;
// --dark adds ".dark". Ids are kebab-case, so they never hold "--" or "." and no two
// targets share a file name.

import { join, resolve } from 'node:path';
import { openBrowser } from './browser.mjs';
import { findLesson, lessonUrl } from '../engine/outline.js';

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i < 0 ? null : args.splice(i, 2)[1];
};
const outDir = resolve(flag('--out') ?? 'shots');
const [width, height] = (flag('--size') ?? '1440x900').split('x').map(Number);
const dark = args.includes('--dark');
const [target = 'home', which = '1'] = args.filter((a) => !a.startsWith('--'));

const parts = target.split('/');
const entry = parts.length === 2 ? findLesson(parts[0], parts[1]) : null;
const name = parts.join('--');
const targets = [];
if (entry && !entry.planned) {
  const n = (await import(lessonUrl(entry.subject, entry.id))).default.steps.length;
  const steps = which === 'all' ? Array.from({ length: n }, (_, i) => i + 1) : which.split(',').map(Number);
  for (const s of steps) targets.push([`#/${target}/${s}`, `${name}--${s}`]);
} else if (entry) targets.push([`#/${target}/1`, `${name}--1`]); // planned: the "not written yet" view
else targets.push([target === 'home' ? '#/' : `#/${target}`, name]); // home, a subject, a page (and anchor); anything else shows what the app shows for it

const b = await openBrowser({ width, height, dark });
let failed = false;
try {
  for (const [hash, file] of targets) {
    b.errors.length = 0;
    await b.goto(hash);
    console.log(await b.shot(join(outDir, `${file}${dark ? '.dark' : ''}.png`)));
    if (b.errors.length) {
      failed = true;
      console.log(`✗ ${file}: ${[...new Set(b.errors)].join('\n  ')}`);
    }
  }
} finally {
  await b.close();
}
process.exit(failed ? 1 : 0);
