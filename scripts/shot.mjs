// Screenshots of lesson steps, the home page, a course map or a page, to check a
// diagram by eye. Fails on any script error.
//   node scripts/shot.mjs <id> [steps] [--dark] [--size 1440x900] [--out dir]
//   node scripts/shot.mjs why-cache 6 | 1,4,7 | all     lesson steps
//   node scripts/shot.mjs home | basics | glossary       the home page, a course map, a page (glossary/c: an anchor)
//   node scripts/shot.mjs why-cache all --size 390x844   a phone
// Screenshots land in shots/ (git-ignored): <lesson>-<step>.png, home.png, page-<id>.png, page-<id>--<anchor>.png.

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
const [id = 'home', which = '1'] = args.filter((a) => !a.startsWith('--'));

const targets = [];
if (findLesson(id)) {
  const n = (await import(lessonUrl(id))).default.steps.length;
  const steps = which === 'all' ? Array.from({ length: n }, (_, i) => i + 1) : which.split(',').map(Number);
  for (const s of steps) targets.push([`#/${id}/${s}`, `${id}-${s}`]);
} else targets.push([id === 'home' ? '#/' : `#/${id}`, id === 'home' ? 'home' : `page-${id.replace('/', '--')}`]); // page- prefix: a page "b-2" must not overwrite lesson b, step 2 (B14b); -- before an anchor: ids are kebab-case, so page b#c never meets course b-c

const b = await openBrowser({ width, height, dark });
let failed = false;
try {
  for (const [hash, name] of targets) {
    b.errors.length = 0;
    await b.goto(hash);
    console.log(await b.shot(join(outDir, `${name}${dark ? '-dark' : ''}.png`)));
    if (b.errors.length) {
      failed = true;
      console.log(`✗ ${name}: ${[...new Set(b.errors)].join('\n  ')}`);
    }
  }
} finally {
  await b.close();
}
process.exit(failed ? 1 : 0);
