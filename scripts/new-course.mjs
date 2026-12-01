// Turns this repo into a new course: rewrites course/course.js with your title and
// an empty outline, sets the page title, and removes the sample lessons.
//   node scripts/new-course.mjs <id> "<Title>" [--tagline "step by step"] [--force]
// <id> is a short kebab-case name; it namespaces readers' saved progress, so keep
// it stable once the course is published. --force replaces lessons that are not
// the sample's.

import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i < 0 ? fallback : args.splice(i, 2)[1];
};
const force = args.includes('--force');
const tagline = opt('--tagline', 'step by step');
const [id, title] = args.filter((a) => !a.startsWith('--'));
if (!id || !title || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) {
  console.error('Usage: node scripts/new-course.mjs <kebab-id> "<Title>" [--tagline "step by step"] [--force]');
  process.exit(1);
}

const root = new URL('..', import.meta.url);
const lessonsDir = fileURLToPath(new URL('course/lessons/', root));
const SAMPLE = ['why-cache.js'];
const own = readdirSync(lessonsDir).filter((f) => f.endsWith('.js') && !SAMPLE.includes(f));
if (own.length && !force) {
  console.error(`course/lessons/ already has lessons of its own (${own.join(', ')}). Pass --force to delete them.`);
  process.exit(1);
}
for (const f of readdirSync(lessonsDir)) if (f.endsWith('.js')) rmSync(new URL(f, new URL('course/lessons/', root)));

const js = (s) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
const coursePath = new URL('course/course.js', root);
const old = readFileSync(coursePath, 'utf8');
const tail = old.slice(old.indexOf('/** Extra pages beside the lessons'));
writeFileSync(
  coursePath,
  `// The course: who it is for, its modules and lessons, and anything it adds to the
// engine. This file and course/lessons/*.js are the only places a course lives.
// Plan the outline with docs/COURSE-DESIGN.md before writing lessons.

export const meta = {
  id: '${id}', // storage namespace for progress: keep it stable once published
  title: '${js(title)}',
  tagline: '${js(tagline)}',
  hero: {
    eyebrow: 'An interactive course',
    title: '${js(title)}, one step at a time',
    text: 'Every idea is a diagram you step through: a problem shows up, something changes, and you watch the system respond.',
  },
};

export const modules = [
  {
    id: 'foundations',
    num: '01',
    title: 'Foundations',
    tone: 'slate',
    blurb: 'TODO one line: what this module covers.',
    lessons: [{ id: 'first-lesson', title: 'TODO First Lesson', planned: true }],
  },
];

${tail}`,
);

const indexPath = new URL('index.html', root);
const html = readFileSync(indexPath, 'utf8').replace(
  /<!-- course:head[^]*?<!-- \/course:head -->/,
  `<!-- course:head (npm run new-course rewrites title and description) -->
    <title>${title}, ${tagline}: an interactive course</title>
    <meta name="description" content="An interactive ${title} course: each idea is an animated diagram you step through." />
    <!-- /course:head -->`,
);
writeFileSync(indexPath, html);

console.log(`Course "${title}" (${id}) is ready for an outline. Next: plan modules and lessons in course/course.js (docs/COURSE-DESIGN.md), then npm run new-lesson -- <id>.`);
