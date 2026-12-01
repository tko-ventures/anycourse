// Test fixture: a frozen copy of the sample site's content/topic.js (see test/fixtures/sample.mjs).
// The framework's tests depend on it; change it only together with them.

// The topic this site teaches, and the courses on it. One site = one topic, so
// learning stays focused; each course is a path through it (e.g. basics, then
// operating it at scale). This file and content/lessons/*.js are the only places
// content lives. The engine (engine/) reads everything from here.

export const meta = {
  id: 'caching', // storage namespace for progress: keep it stable once published
  title: 'Caching',
  tagline: 'step by step', // shown after the title in the top bar: "Caching, step by step"
  hero: {
    eyebrow: 'Interactive courses',
    title: 'Caching, one step at a time',
    // HTML allowed. The engine appends the number of courses and lessons.
    text: 'Every idea is a diagram you step through: a problem shows up, something changes, and you watch the requests and numbers respond.',
  },
  // logo: '<svg class="logo" width="28" height="28" viewBox="0 0 32 32">…</svg>',  // optional
};

// Courses, in the order a learner should take them. Lesson ids are unique across
// the whole site (they are the URLs), and so are course, module and page ids.
// Tones: slate blue green amber red violet teal orange pink.
export const courses = [
  {
    id: 'basics',
    title: 'Caching Basics',
    level: 'beginner',
    tone: 'teal',
    blurb: 'Why a cache helps, and the trouble it brings with it.',
    modules: [
      {
        id: 'first-cache',
        title: 'Your First Cache',
        tone: 'teal',
        blurb: 'Keeping answers close, and keeping them right.',
        lessons: [
          { id: 'why-cache', title: 'Why Cache' },
          { id: 'expiry-invalidation', title: 'Expiry & Invalidation', planned: true }, // in the outline, not written yet
        ],
      },
    ],
  },
  {
    id: 'at-scale',
    title: 'Caching at Scale',
    level: 'intermediate',
    tone: 'violet',
    blurb: 'Many cache servers, many app servers, and the failures in between.',
    modules: [
      {
        id: 'distributed',
        title: 'Distributed Caches',
        tone: 'violet',
        blurb: 'Spreading keys over servers and surviving when one goes.',
        lessons: [
          { id: 'consistent-hashing', title: 'Consistent Hashing', planned: true },
          { id: 'stampedes', title: 'Stampedes & Hot Keys', planned: true },
        ],
      },
    ],
  },
];

/** Extra pages beside the courses, in the top bar and on the home page. */
export const pages = [
  { builtin: 'glossary' },
  // { id: 'cheatsheet', title: 'Cheatsheet', icon: 'table', blurb: '…', load: () => import('./pages/cheatsheet.js') },
];

/** Packet kinds this topic adds to (or relabels in) engine/kinds.js. */
export const kinds = {
  // miss: { shape: 'ring', tone: 'amber', label: 'cache miss' },
};

/**
 * Optional ground truth for `npm run facts`: names the lessons may mention (settings,
 * commands, API calls…) dumped from the real system, so a misspelt or invented name
 * fails the check. See docs/GROUND-TRUTH.md.
 */
export const facts = null;
// export const facts = {
//   source: 'facts/settings.json',            // { "names": { "<name>": { "default": "…" } } }
//   pattern: '[a-z][a-z0-9]*(?:\\.[a-z0-9]+)+', // what a name looks like in lesson text
//   allow: [],                                  // right, but not in the source
//   ignore: '^(orders|billing)\\.',             // matches the pattern but is not a name
// };
// Truth entries may also carry scopes, { "<name>": { "producer": { "default": "5" } } }, and
// then `npm run content` checks that panels and sentences put each name in its own scope
// and quote its real default.

/**
 * Optional canonical claims for `npm run content`: facts several lessons state, written
 * once, so lessons cannot drift apart. `pattern` captures the varying word.
 */
export const claims = [];
// export const claims = [{ id: 'full-buffer', pattern: 'send\\(\\)\\s+(blocks|throws|fails)', value: 'blocks' }];
