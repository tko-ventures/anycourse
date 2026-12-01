// The course: who it is for, its modules and lessons, and anything it adds to the
// engine. This file and course/lessons/*.js are the only places a course lives.
// The engine (engine/) reads everything from here; nothing course-specific goes there.

export const meta = {
  id: 'caching', // storage namespace for progress: keep it stable once published
  title: 'Caching',
  tagline: 'step by step', // shown after the title in the top bar: "Caching, step by step"
  hero: {
    eyebrow: 'An interactive course',
    title: 'Caching, one step at a time',
    // HTML allowed. The engine appends "N modules, M lessons."
    text: 'Every idea is a diagram you step through: a problem shows up, something changes, and you watch the requests and numbers respond.',
  },
  // logo: '<svg class="logo" width="28" height="28" viewBox="0 0 32 32">…</svg>',  // optional
};

export const modules = [
  {
    id: 'basics',
    num: '01',
    title: 'Caching Basics',
    tone: 'teal', // slate blue green amber red violet teal orange pink
    blurb: 'Why a cache helps, and the trouble it brings with it.',
    lessons: [
      { id: 'why-cache', title: 'Why Cache' },
      { id: 'expiry-invalidation', title: 'Expiry & Invalidation', planned: true }, // in the outline, not written yet
    ],
  },
];

/** Extra pages beside the lessons, in the top bar and on the course map. */
export const pages = [
  { builtin: 'glossary' },
  // { id: 'cheatsheet', title: 'Cheatsheet', icon: 'table', blurb: '…', load: () => import('./pages/cheatsheet.js') },
];

/** Packet kinds this course adds to (or relabels in) engine/kinds.js. */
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
