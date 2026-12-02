// Adds a subject to the site: writes content/<id>/subject.js with your title and a
// starting outline (one module, one planned lesson), makes its lessons/, pages/ and
// facts/ folders, and lists it in content/site.js. Nothing else changes: the other
// subjects, their lessons and index.html stay as they are.
//   node scripts/new-subject.mjs <id> "<Title>" [--level beginner] [--tone blue]
// <id> is a short kebab-case name: the folder, the URL (#/<id>) and the key of readers'
// saved progress, so keep it stable once the subject is published. Plan the modules and
// lessons in content/<id>/subject.js next (docs/COURSE-DESIGN.md).

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { subjects, RESERVED } from '../engine/outline.js';
import { LEVELS, TONES } from '../engine/pedagogy.js';

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i < 0 ? fallback : args.splice(i, 2)[1];
};
const level = opt('--level', 'beginner');
const tone = opt('--tone', 'blue');
const [id, title] = args.filter((a) => !a.startsWith('--'));
const fail = (m) => {
  console.error(m);
  process.exit(1);
};
if (!id || !title || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) fail('Usage: node scripts/new-subject.mjs <kebab-id> "<Title>" [--level beginner] [--tone blue]');
if (RESERVED.includes(id)) fail(`"${id}" is reserved for the site's own routes (${RESERVED.join(', ')}); pick another id.`);
if (!LEVELS[level]) fail(`--level must be one of ${Object.keys(LEVELS).join(', ')}`);
if (!TONES.includes(tone)) fail(`--tone must be one of ${TONES.join(' ')}`);

const root = new URL('..', import.meta.url);
const dir = new URL(`content/${id}/`, root);
if (subjects.some((s) => s.id === id) || existsSync(fileURLToPath(dir))) fail(`content/${id}/ or a subject "${id}" already exists.`);

const sitePath = new URL('content/site.js', root);
const site = readFileSync(sitePath, 'utf8');
const list = /export const subjects = \[([^\]]*)\];/.exec(site);
if (!list) fail('content/site.js has no `export const subjects = [ … ];` to add the subject to.');

// a JS identifier for the import: not a reserved word, and unlike any name already in site.js
const RESERVED_JS = 'await break case catch class const continue debugger default delete do else enum export extends false finally for function if implements import in instanceof interface let new null package private protected public return static super switch this throw true try typeof var void while with yield arguments eval meta subjects'.split(' ');
let name = id.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase()).replace(/^(?=\d)/, '_');
while (new RegExp(`\\b${name}\\b`).test(site) || RESERVED_JS.includes(name)) name = `${name}Subject`;

const js = (s) => JSON.stringify(s); // a JS string literal for any text: quotes, backslashes, line breaks
for (const sub of ['lessons', 'pages', 'facts']) {
  mkdirSync(new URL(sub, dir), { recursive: true });
  if (sub !== 'lessons') writeFileSync(new URL(`${sub}/.gitkeep`, dir), '');
}
writeFileSync(
  new URL('subject.js', dir),
  `// One subject the site teaches: its modules and lessons, its pages, and its ground
// truth. Everything about it lives in this folder: lessons/<id>.js, pages/*.js and
// facts/*. Plan the modules with docs/COURSE-DESIGN.md before writing lessons.

export const meta = {
  id: '${id}', // the folder's name and the URL (#/${id}); keep it stable once published (it keys saved progress)
  title: ${js(title)},
  level: '${level}', // where the subject starts: beginner, intermediate or advanced
  tone: '${tone}', // slate blue green amber red violet teal orange pink
  blurb: 'TODO one line: who this subject is for and what it covers.',
};

// Modules, in the order a learner should take them. Lesson, module and page ids are
// unique within this subject (they are URLs: #/${id}/<lesson>/<step>, #/${id}/<page>).
export const modules = [
  {
    id: 'first-module',
    title: 'TODO First Module',
    tone: '${tone}',
    blurb: 'TODO one line: what this module covers.',
    lessons: [{ id: 'first-lesson', title: 'TODO First Lesson', planned: true }],
  },
];

/** Extra pages of this subject, in the top bar and on its map: #/${id}/<id>. */
export const pages = [
  { builtin: 'glossary' },
  // { id: 'cheatsheet', title: 'Cheatsheet', icon: 'table', blurb: '…', load: () => import('./pages/cheatsheet.js') },
];

/** Packet kinds this subject adds to (or relabels in) engine/kinds.js. */
export const kinds = {};

/** Optional ground truth for \`npm run facts\` (docs/GROUND-TRUTH.md); source is relative to this folder. */
export const facts = null;
// export const facts = { source: 'facts/settings.json', pattern: '[a-z][a-z0-9]*(?:\\\\.[a-z0-9]+)+', allow: [] };

/** Optional canonical claims for \`npm run content\`: facts several lessons state, written once. */
export const claims = [];
`,
);

const items = list[1].trim().replace(/,\s*$/, '');
const after = site
  .replace(list[0], () => `export const subjects = [${items ? `${items}, ` : ''}${name}];`)
  // the import goes after the last subject import (or before the subjects list, if there is none)
  .replace(/^(?:import \* as \w+ from '\.\/[\w-]+\/subject\.js';\n)+|(?=^export const meta\b)/m, (m) => `${m}import * as ${name} from './${id}/subject.js';\n${m ? '' : '\n'}`);
writeFileSync(sitePath, after);

console.log(`Subject "${title}" (${id}) is in content/${id}/ and listed in content/site.js. Next: plan its modules and lessons in content/${id}/subject.js (docs/COURSE-DESIGN.md), then npm run new-lesson -- ${id}/<lesson-id>. Draw its banner for shared links with npm run banners -- ${id} (npm run check asks for it).`);
