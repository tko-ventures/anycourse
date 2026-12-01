// Starts a lesson: writes content/<subject>/lessons/<id>.js as a skeleton that already
// passes the format checks, so the work left is content, not structure. Every TODO in
// it is a validator warning until replaced.
//   node scripts/new-lesson.mjs <subject>/<id>    the lesson must be in content/<subject>/subject.js (usually with planned: true)
// It also drops `planned: true` from that outline entry, so the app loads the lesson.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { findSubject, findLesson, nextLesson, lessonUrl, subjectUrl } from '../engine/outline.js';

const arg = process.argv[2] ?? '';
const [sid, id] = arg.includes('/') ? arg.split('/') : [null, arg];
const subject = sid && findSubject(sid);
const entry = subject && id && findLesson(subject, id);
if (!entry) {
  console.error(
    !arg
      ? 'Usage: node scripts/new-lesson.mjs <subject>/<lesson-id>'
      : !sid
        ? `Name the lesson with its subject: <subject>/${arg}.`
        : !subject
          ? `There is no subject "${sid}" in content/site.js (npm run new-subject -- ${sid} "<Title>" adds one).`
          : `"${id}" is not in the outline of ${sid}. Add { id: '${id}', title: '…', planned: true } to a module in content/${sid}/subject.js first.`,
  );
  process.exit(1);
}
const file = fileURLToPath(lessonUrl(subject, id));
if (existsSync(file)) {
  console.error(`${file} already exists.`);
  process.exit(1);
}
const next = nextLesson(subject, id);
const q = (s) => JSON.stringify(s).replace(/^"|"$/g, '').replace(/'/g, "\\'"); // inside '…' in JS
const html = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); // as HTML text

const step = (short, chapter, title, extra = '') => `    {
      short: '${short}',
      chapter: '${chapter}',
      title: 'TODO ${title}',
      body: ['TODO One idea, 50–100 words. Define a <span class="term">term</span> where it first appears.'],${extra}
      metrics: { a: 'TODO', b: 'TODO' },
      scene: scene({ src: src(), dst: dst() }, { flow: flow() }, [{ path: ['flow'], rate: 1 }]),
    },`;

const src = `import { box, log, zone, panel, note, link, tag, mark, scene } from '../../../engine/kit.js';

// The cast: helpers for the recurring nodes, so each step states only what differs.
// Replace these with the lesson's own scenario (see docs/AUTHORING.md, "The diagram").
const src = (o = {}) => box(120, 250, 'TODO source', { icon: 'service', tone: 'blue', ...o });
const dst = (o = {}) => box(680, 250, 'TODO target', { icon: 'db', tone: 'violet', ...o });
const flow = (o = {}) => link('src', 'dst', { label: 'TODO', ...o });


export default {
  id: '${id}',
  title: '${q(entry.title)}',
  summary: 'TODO One line, ≤ 110 characters: what the reader will understand.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'a', label: 'TODO metric', unit: '', better: 'lower' },
    { key: 'b', label: 'TODO metric', unit: '', better: 'higher' },
  ],
  legend: ['record'],
  goals: [
    { text: 'TODO goal covered by step 2', step: 2 },
    { text: 'TODO goal covered by step 4', step: 4 },
    { text: 'TODO goal covered by step 6', step: 6 },
  ],
  quiz: [
    { q: 'TODO A question about the scenario', options: ['TODO right', 'TODO tempting wrong', 'TODO wrong'], answer: 0, why: 'TODO Why the right one is right.' },
    { q: 'TODO A question about the scenario', options: ['TODO wrong', 'TODO right', 'TODO tempting wrong'], answer: 1, why: 'TODO Why the right one is right.' },
    { q: 'TODO A question about the scenario', options: ['TODO wrong', 'TODO tempting wrong', 'TODO right'], answer: 2, why: 'TODO Why the right one is right.' },
  ],
  steps: [
${step('Setup', 'setup', 'The scenario, nothing wrong yet')}
${step('Problem', 'problem', 'Something breaks, slows or loses data', "\n      changes: ['~ TODO what changed in the diagram'],")}
${step('Fix', 'solution', 'The change that fixes it', "\n      changes: ['+ TODO'],")}
${step('How', 'technique', 'How the mechanism works', "\n      changes: ['~ TODO'],")}
${step('Cost', 'tradeoff', 'What the fix costs', "\n      changes: ['~ TODO'],")}
${step('Problem 2', 'problem', 'A new failure the fix allows', "\n      changes: ['~ TODO'],")}
${step('Fix 2', 'solution', 'The fix for that', "\n      changes: ['+ TODO'],")}
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'TODO What to remember',
      body: ['<ul class="takeaways"><li>TODO takeaway</li><li>TODO takeaway</li><li>TODO takeaway</li><li>TODO takeaway</li><li>TODO takeaway</li></ul>'],${
        next ? `\n      callout: { kind: 'next', text: 'Next up: <b>${q(html(next.title))}</b>. TODO one line of why.' },` : ''
      }
      metrics: { a: 'TODO', b: 'TODO' },
      scene: scene({ src: src(), dst: dst() }, { flow: flow() }, [{ path: ['flow'], rate: 1 }]),
    },
  ],
};
`;
writeFileSync(file, src);

const outlinePath = fileURLToPath(new URL('subject.js', subjectUrl(subject)));
const outline = readFileSync(outlinePath, 'utf8');
// { id: '<id>', title: '…' or "…" (any characters, escaped quotes too), planned: true }, then an optional comment
const quoted = `'(?:[^'\\\\\\n]|\\\\.)*'|"(?:[^"\\\\\\n]|\\\\.)*"`;
const line = new RegExp(`(\\{\\s*id: '${id}',\\s*title: (?:${quoted}))\\s*,\\s*planned: true\\s*\\}(,?)[^\\S\\n]*(//[^\\n]*)?`);
if (line.test(outline)) writeFileSync(outlinePath, outline.replace(line, '$1 }$2'));

console.log(`Wrote content/${sid}/lessons/${id}.js. Next: replace every TODO (npm run validate -- ${sid}/${id} lists them), then npm run shot -- ${sid}/${id} all.`);
