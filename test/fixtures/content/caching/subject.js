// Test fixture: a frozen copy of the sample site's content/caching/subject.js (see test/fixtures/sample.mjs).
// The framework's tests depend on it; change it only together with them.

// One subject the site teaches: its modules and lessons, its pages, and its ground
// truth. This folder (content/caching/) holds everything about it: lessons/<id>.js,
// pages/*.js and facts/*. content/site.js lists it. The engine (engine/) reads it all
// through engine/outline.js.

export const meta = {
  id: 'caching', // the folder's name and the URL (#/caching); keep it stable once published (it keys saved progress)
  title: 'Caching',
  level: 'beginner', // where the subject starts: beginner, intermediate or advanced
  tone: 'teal', // slate blue green amber red violet teal orange pink
  blurb: 'Why a cache helps, the trouble it brings, and caches spread over many servers.',
  // logo: '<svg class="logo" width="28" height="28" viewBox="0 0 32 32">…</svg>',  // optional, on the subject's card
};

// Modules, in the order a learner should take them. Lesson, module and page ids are
// unique within this subject (they are URLs: #/caching/<lesson>/<step>, #/caching/<page>).
export const modules = [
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
];

/** Extra pages of this subject, in the top bar and on its map: #/caching/<id>. */
export const pages = [
  { builtin: 'glossary' },
  // { id: 'cheatsheet', title: 'Cheatsheet', icon: 'table', blurb: '…', load: () => import('./pages/cheatsheet.js') },
];

/** Packet kinds this subject adds to (or relabels in) engine/kinds.js. */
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
//   source: 'facts/settings.json',            // in this folder: { "names": { "<name>": { "default": "…" } } }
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
