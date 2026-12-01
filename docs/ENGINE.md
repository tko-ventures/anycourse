# The engine

Zero-build static ES modules and SVG. No framework, no dependencies, no bundler:
`index.html` loads `engine/main.js`, which imports the course and draws everything.
Node 18+ runs the scripts.

## Files

| file                     | what it does                                                                 |
| ------------------------ | ---------------------------------------------------------------------------- |
| `engine/main.js`         | the app: top bar, menu, home (courses), course maps, lesson view, quiz, pages, search, routing, theme, keyboard, swipe |
| `engine/outline.js`      | reads `content/topic.js`; numbers modules; flattens lessons; `findLesson`, `findCourse`, `nextLesson` (within a course), `pages` |
| `engine/digest.js`       | lesson → titles and defined terms, for search and the glossary; `text()` is the one HTML-to-text function |
| `engine/stage.js`        | the diagram: draws a scene as SVG, morphs between scenes, animates packets along links |
| `engine/geometry.js`     | sizes, bounding boxes, link routing and what a step changed. No DOM: the validator uses the same maths as the drawing |
| `engine/kit.js`          | builders lessons use: `box log zone panel note link tag mark scene`           |
| `engine/kinds.js`        | packet kinds (shape, tone, label), merged with the course's `kinds`            |
| `engine/pedagogy.js`     | the fixed vocabulary: chapters, callouts, levels, tones                        |
| `engine/icons.js`        | line icons for boxes (`glyphs`) and the UI (`ui`)                              |
| `engine/pages/glossary.js` | built-in page: every defined term, with its sentence and step               |
| `engine/offline.js`      | a built site's service worker: registers it after the first render, moves the page to a new deploy; in dev, removes a leftover one |
| `engine/sw.js`           | the service worker itself, written into `dist/sw.js` by the build with the build's file list and hashes |
| `styles.css`             | all engine styles; light and dark tokens on `:root`                           |

**Rule:** nothing course-specific goes in `engine/` or `styles.css`. A course lives in
`course/` only. That keeps the engine upgradeable across every course built on it.

## Routes

- `#/`: the topic's home: its courses, with progress
- `#/<course>`: a course map
- `#/<lesson>/<step>`: a lesson at a step (1-based)
- `#/<page>[/<anchor>]`: a page; the anchor scrolls to the element `#<page>-<anchor>`

Progress (finished lessons, last position) is kept in `localStorage` under
`<meta.id>:…`; the theme under `anycourse:theme`. Everything works when storage is blocked.

## Extension points (all in `course/`)

- **`meta`**: `id`, `title`, `tagline`, `hero { eyebrow, title, text }`, optional `logo` (inline SVG).
- **`courses`**: `{ id, title, level, tone, blurb, modules: [{ id, title, tone, blurb, lessons: [{ id, title, planned? }] }] }`.
  Module numbers are assigned per course. Course, module, lesson and page ids are unique site-wide.
- **`pages`**: extra pages in the top bar and on the map.
  `{ builtin: 'glossary' }`, or your own:
  ```js
  { id: 'cheatsheet', title: 'Cheatsheet', icon: 'table', blurb: 'One line for the map card.',
    nav: true, card: true, load: () => import('./pages/cheatsheet.js') }
  ```
  The module exports `render(host, ctx)` (ctx: `meta courses lessons loadLesson loadDigests esc plain icon`),
  and optionally `search()` → `[{ title, text, anchor }]` for the search box and
  `factNames({ truth, lessons })` → `[[name, where]]` for `npm run facts` (pages run in the browser too: no `node:` imports). Give anchored sections
  `id="<page>-<anchor>"`. Use the `.page__*` and `.ref-table` classes, or add styles to `content/theme.css`.
- **`kinds`**: new packet kinds or relabelled ones: `{ miss: { shape: 'ring', tone: 'amber', label: 'cache miss' } }`.
  Shapes: `sq big dot ring diamond`.
- **`facts`**: ground truth for `npm run facts` (docs/GROUND-TRUTH.md).
- **`content/theme.css`**: token overrides (`--accent`…) and page styles.
- **Icons**: add a glyph to `engine/icons.js` only if it is generic enough for any course;
  otherwise draw with what exists.

## Performance notes

- `index.html` modulepreloads the whole startup graph in dev; `npm run build` bundles it
  into one hashed, minified file instead (15 → 6 requests for a cold lesson).
- Lessons load on demand (`import()`), and the next lesson is prefetched when the
  browser is idle, so "Next lesson" is instant.
- Search and the glossary read lesson digests (`engine/digest.js`): one `digest.json`
  in a built site, computed from the lessons in dev.
- The stage animates with one `requestAnimationFrame` loop, stops when the tab is
  hidden or paused, caps live packets, and honours `prefers-reduced-motion`.
- The app sets `data-ready` on `<html>` and fires `anycourse:ready` after each route
  renders; `scripts/browser.mjs` waits on it, which is what makes `npm run check` fast.
- A built site works offline and opens instantly on a repeat visit: `dist/sw.js` (from
  `engine/sw.js`) is a service worker with one cache per build, named by the scope and a
  hash of every file. It precaches the whole build at install (lessons too while they
  total under 2 MB; past that, each is cached when first read or prefetched) and checks
  every file against the sha-256 the build recorded, so a cache never mixes two deploys,
  even for unhashed names (`index.html`, lessons, `digest.json`). Everything in the
  build is served cache-first; freshness comes from the browser's check of `sw.js` on
  every visit (any change to any file changes it). A new build installs in the
  background and waits; `engine/offline.js` moves the page to it at the next route
  change, or at once if it was downloaded on an earlier visit; the new worker deletes
  the old caches, and every open tab of the old build reloads into the new one (a
  `controllerchange` guard inlined in `index.html`, so even a tab still loading the old
  bundle recovers). Registration waits for the first `anycourse:ready` and an idle
  moment. Dev mode (no `<meta name="anycourse:sw">`) never registers, and a cached build
  that finds no `sw.js` on the server (say, the same origin now serves the source tree)
  unregisters itself, deletes its caches and reloads, so authors never debug stale code.
- `npm run bench` measures all of this; numbers for the Kafka course are in the README.

## Phones

- **The diagram.** Below 860 px the stage draws the lesson's frame (`Stage.frame`, the
  same for every step, so the height never changes) at the width of the screen when
  that keeps the smallest diagram text (an 8.5 px packet key) at 9 px or more, and
  otherwise at `--legible` (1.06) and lets it pan sideways. `frame()` hands the frame's
  size to CSS as `--vb-w` and `--vb-h`; the sizing itself is CSS (`styles.css`, the
  859 px block). On each step the stage pans, on the next frame, to what changed
  (`changedSpan` in `geometry.js`: nodes and links that are new or differ, else the
  links of flows that move differently; from the step before when a lesson is opened
  mid-way): centred if it fits, from its left edge if not; smoothly unless reduced
  motion is on.
  "Whole" (shown only while the diagram pans) fits it anyway, at the same height; a
  tap on it zooms back in there. Wider screens are unchanged.
- **Pinned on a phone held upright** (≤ 859 px wide and ≥ 600 px tall). `#lesson-view`
  becomes `display: contents` so the diagram card can be `position: sticky` across the
  whole page (a sticky element only sticks inside its parent), and it stays at the top
  while the step text scrolls under it. Compact: metrics and legend each on one
  scrolling row, icon-only tools, the diagram at most `min(36dvh, 50dvh − 110px)` tall,
  so the card stays within half the screen. The diagram then pans both ways
  (`changedSpan` returns `y0 y1` too). After a step change `keepGuideInView()` in
  `main.js` scrolls the new step's start out from under the card. A phone on its side
  keeps the plain layout.
- **Swipe.** A sideways touch swipe on the lesson steps like ← and → (`stepBy` in
  `main.js`). Touch events only, so a mouse drag never steps. The gesture is decided
  after 12 px: more than 1.5 × as far sideways as up or down is a swipe (≥ 56 px to
  count), anything else is left to the browser as a scroll. A swipe that starts where
  something can still scroll that way (the diagram, the step strip, a wide table or
  code block) scrolls it instead; swipes from the outer 20 px (the browser's back and
  forward), with two fingers, or on a pinch-zoomed page are ignored.
