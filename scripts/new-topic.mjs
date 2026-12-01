// Turns this repo into a site for a new topic: rewrites content/topic.js with your
// title and an empty outline (one course, one module, one planned lesson), sets the
// page title, and removes the sample lessons.
//   node scripts/new-topic.mjs <id> "<Title>" [--tagline "step by step"] [--force]
// <id> is a short kebab-case name; it namespaces readers' saved progress, so keep
// it stable once the site is published. --force replaces lessons that are not
// the sample's. Add more courses by editing content/topic.js.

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
  console.error('Usage: node scripts/new-topic.mjs <kebab-id> "<Title>" [--tagline "step by step"] [--force]');
  process.exit(1);
}

const root = new URL('..', import.meta.url);
const lessonsDir = fileURLToPath(new URL('content/lessons/', root));
const SAMPLE = ['why-cache.js'];
const own = readdirSync(lessonsDir).filter((f) => f.endsWith('.js') && !SAMPLE.includes(f));
if (own.length && !force) {
  console.error(`content/lessons/ already has lessons of its own (${own.join(', ')}). Pass --force to delete them.`);
  process.exit(1);
}
for (const f of readdirSync(lessonsDir)) if (f.endsWith('.js')) rmSync(new URL(f, new URL('content/lessons/', root)));

const js = (s) => JSON.stringify(s); // a JS string literal for any text: quotes, backslashes, line breaks
const htmlText = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const topicPath = new URL('content/topic.js', root);
const old = readFileSync(topicPath, 'utf8');
const tail = old.slice(old.indexOf('/** Extra pages beside the courses'));
writeFileSync(
  topicPath,
  `// The topic this site teaches, and the courses on it. One site = one topic; each
// course is a path through it. Plan the courses with docs/COURSE-DESIGN.md before
// writing lessons. Ids are unique site-wide (they are URLs).

export const meta = {
  id: '${id}', // storage namespace for progress: keep it stable once published
  title: ${js(title)},
  tagline: ${js(tagline)},
  hero: {
    eyebrow: 'Interactive courses',
    title: ${js(`${title}, one step at a time`)},
    text: 'Every idea is a diagram you step through: a problem shows up, something changes, and you watch the system respond.',
  },
};

export const courses = [
  {
    id: 'foundations',
    title: ${js(`${title} Foundations`)},
    level: 'beginner',
    tone: 'blue',
    blurb: 'TODO one line: who this course is for and what it covers.',
    modules: [
      {
        id: 'first-module',
        title: 'TODO First Module',
        tone: 'slate',
        blurb: 'TODO one line: what this module covers.',
        lessons: [{ id: 'first-lesson', title: 'TODO First Lesson', planned: true }],
      },
    ],
  },
];

${tail}`,
);

const indexPath = new URL('index.html', root);
const html = readFileSync(indexPath, 'utf8').replace(
  /<!-- course:head[^]*?<!-- \/course:head -->/,
  // a function, so "$&" and friends in the title are not replacement patterns
  () => `<!-- course:head (npm run new-topic rewrites title and description) -->
    <title>${htmlText(`${title}, ${tagline}`)}: an interactive course</title>
    <meta name="description" content="An interactive ${htmlText(title)} course: each idea is an animated diagram you step through." />
    <!-- /course:head -->`,
);
writeFileSync(indexPath, html);

console.log(`Topic "${title}" (${id}) is ready for an outline. Next: plan courses, modules and lessons in content/topic.js (docs/COURSE-DESIGN.md), then npm run new-lesson -- <id>.`);
