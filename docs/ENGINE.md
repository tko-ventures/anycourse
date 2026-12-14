# The engine

Zero-build static ES modules and SVG. No framework, no dependencies, no bundler:
`index.html` loads `engine/main.js`, which imports the site's outline (every subject)
and draws everything.
Node 18+ runs the scripts.

## Files

| file                     | what it does                                                                 |
| ------------------------ | ---------------------------------------------------------------------------- |
| `engine/main.js`         | the app: top bar, menu, home (subjects), subject maps, lesson view, quiz, pages, search, routing, theme, keyboard, swipe |
| `engine/outline.js`      | reads `content/site.js` and every subject it lists; numbers modules per subject; flattens lessons; `subjects`, `findSubject`, `findLesson(subject, id)`, `findPage(subject, id)`, `nextLesson(subject, id)` (within the subject), `lessonKey`, `lessonUrl(subject, id)`, `subjectUrl`, `routes()`, `RESERVED` |
| `engine/digest.js`       | lesson → titles and defined terms, for search and the glossary; `text()` is the one HTML-to-text function |
| `engine/stage.js`        | the diagram: draws a scene as SVG, morphs between scenes, animates packets along links |
| `engine/geometry.js`     | sizes, bounding boxes, link routing and what a step changed. No DOM: the validator uses the same maths as the drawing |
| `engine/kit.js`          | builders lessons use: `box log zone panel note link tag mark scene`           |
| `engine/kinds.js`        | packet kinds (shape, tone, label): `BASE_KINDS`, `mergeKinds(subject.kinds)`, and `KINDS`, which `useKinds()` switches to the current subject's |
| `engine/pedagogy.js`     | the fixed vocabulary: chapters, callouts, levels, tones                        |
| `engine/icons.js`        | line icons for boxes (`glyphs`) and the UI (`ui`); `SITE_LOGO`, the logo when the site sets none |
| `engine/pages/glossary.js` | built-in page: every defined term, with its sentence and step               |
| `engine/offline.js`      | a built site's service worker: registers it after the first render, moves the page to a new deploy; in dev, removes a leftover one |
| `engine/sw.js`           | the service worker itself, written into `dist/sw.js` by the build with the build's file list and hashes |
| `styles.css`             | all engine styles; light and dark tokens on `:root`                           |

**Rule:** nothing subject-specific goes in `engine/` or `styles.css`. Content lives in
`content/` only. That keeps the engine upgradeable across every site built on it.

## The site and its subjects

One anycourse website teaches many **subjects**; each subject is split into **modules**,
each module into **lessons**.

```
content/site.js                       site meta and the ordered list of subjects (static imports)
content/theme.css                     site-wide styles
content/<subject>/subject.js          meta, modules → lessons, pages, kinds, facts, claims
content/<subject>/lessons/<id>.js     one lesson each (imports ../../../engine/kit.js)
content/<subject>/pages/*.js          the subject's own pages
content/<subject>/facts/*             its ground truth, for npm run facts
```

`content/site.js` imports each `subject.js` statically
(`import * as kafka from './kafka/subject.js'; export const subjects = [kafka, caching];`),
so the production build bundles every outline into the app and nothing waits on a
fetch. `npm run new-subject -- <id> "<Title>"` adds a folder and the two lines.

## Routes

- `#/` (or `/` in a built site): home: the site's hero, every subject with its progress, site-wide search
- `#/<subject>` (or `/<subject>/`): a subject's map: its modules, lessons, pages, and `sources`
- `#/<subject>/<lesson>/<step>` (or `/<subject>/<lesson>/[#<step>]`): a lesson at a step (1-based)
- `#/<subject>/<page>[/<anchor>]` (or `/<subject>/<page>/[#<anchor>]`): a subject's page; the anchor scrolls to `#<page>-<anchor>`. Each subject has its own glossary: `#/<subject>/glossary` (`/<subject>/glossary/`).

Dev mode (`npm run dev`) uses `#/...` hash routes with no build step. Built sites (`npm run build`) include `<meta name="anycourse:root">` and `<meta name="anycourse:route">`, so `engine/main.js` uses History API clean-path routing (`history.pushState` / `popstate`) while continuing to accept `#/...` hash links and legacy bookmarks.

An unknown subject shows home; a known subject with an unknown rest shows its map.
Subject ids are unique site-wide and are not one of `RESERVED` (`home subjects search
glossary about settings`, kept for the site's own routes, and `assets content digest
engine scripts`, the built site's folders: a subject's page is `<id>/index.html`). Lesson, module and page ids
are unique within their subject (lessons and pages share the URL segment, so they may
not share an id either); the same lesson id in two subjects is two lessons, with two
files, two routes and two progress entries. `npm run validate` checks all of this.

Progress is kept in `localStorage`, one entry per lesson: `<meta.id>:<subject>/<lesson>`
→ `{ step, done, at }` (`anycourse:caching/why-cache`), plus quiz state and scores at
`<meta.id>:quiz:<subject>/<lesson>`. "Continue" picks the most recently
opened lesson (of the site on home, of the subject on its map). The sidebar includes JSON
Export/Import for backing up or transferring progress across devices. The theme is
`anycourse:theme` (synced to `<meta name="theme-color">`). Everything works when storage is blocked.

The menu lists the subjects on home; inside a subject (its map, a lesson, a page) it
shows that subject's modules and lessons under an "All subjects" link back. The top
bar's page links are the current subject's pages. "Next lesson" stays within the subject;
the subject's last lesson finishes back on its map. Search indexes every subject (including
its sources), ranks matches by relevance with query highlighting, and lets learners filter
to the current subject or search site-wide.

## Analytics

When Vercel runs the build (`VERCEL=1`), `scripts/build.mjs` adds Vercel Web Analytics
to every built HTML entry page: its script from `/_vercel/insights/script.js` with auto-tracking off,
and an inline script that sends a page view per route (`/` or `/<subject>/<lesson-or-page>`),
handling both clean paths and `#/` hash routes. A lesson's steps are one view.
Nothing else is tracked. Other builds, `npm run dev` and `npm run check` include none of it.

## Moving the site

`scripts/pages-redirect.mjs` turns a build into redirects for a site's old home (the
`pages` workflow publishes them to GitHub Pages, where anycourse used to live): for every
`index.html` in `dist/`, a page at the same path with `rel=canonical` and a refresh to
`meta.url` plus that path, and a script that keeps the query and `#/route`; `404.html`
does the same for any other path, and `sw.js` deletes the old worker's caches,
unregisters it and reloads the tabs it controlled. It reads the old sub-path from the
address it is served at, so it works for any repo name.

## Search engines & sharing on social media

Social crawlers and search engines read real paths directly: `scripts/share.mjs` gives
every subject, written lesson and page its own pre-rendered HTML page at a real path in
the build (`dist/<subject>/index.html`, `dist/<subject>/<lesson-or-page>/index.html`, plus
`dist/index.html` for home). Each holds:

- Full semantic HTML inside `#app` (hero, modules/lessons, steps, goals, quiz, glossary
  or cheatsheet content, and `sources`) so crawlers index real content without redirecting away,
  which `engine/main.js` then replaces with the interactive app at that same URL.
- Open Graph and X card tags (`og:title`, `og:description`, `og:url`, `og:image` from `meta.url`)
  and `<link rel="canonical">`.
- JSON-LD structured data (`WebSite`, `Course`, `LearningResource`, `DefinedTermSet`,
  `TechArticle`, `BreadcrumbList`, and `isBasedOn` for `subject.sources`).

`scripts/build.mjs` also writes `dist/sitemap.xml` (when `meta.url` is set),
`dist/robots.txt`, `dist/manifest.webmanifest`, and `dist/404.html` (an SPA fallback with
root-mounted asset paths so Vercel rewrites for direct step/anchor URLs like
`/<subject>/<lesson>/<step>/` and `/<subject>/glossary/<anchor>/` load cleanly). Pre-rendered
sub-pages, banners, `sitemap.xml`, and `robots.txt` are excluded from the service worker's cache; when offline,
navigating to a clean URL falls back in `engine/sw.js` to the cached root shell with
asset paths adjusted to `SCOPE`. `npm run dev` serves pre-rendered pages, `sitemap.xml`,
`robots.txt`, and banners on request (`scripts/serve.mjs`).

Banners: `scripts/banner.html` lays out a 1200×630 card (site name, the subject's logo,
title, blurb, level and counts, its address) beside a real lesson step drawn by
`Stage`, paused with requests in flight: `meta.banner = { lesson, step }`, else the
step of the subject's first written lesson with the most nodes and links. The site's
card shows its hero and the first subject's diagram. `scripts/banners.mjs` screenshots
them (dark theme; `--light`) into `content/banner.png` and `content/<subject>/banner.png`,
which are committed, so neither the build nor CI needs a browser. Each PNG carries the
facts it shows in a `tEXt` chunk; `banners --check` (part of `npm run check`) fails when
those facts changed, not when only the look did. A subject without a banner falls back
to the site's; without `meta.url`, pages have no picture.

The Share buttons (home, a subject's map, a lesson's header) link to those pages,
resolved against the current address, with `#<step>` past step 1. On a touch screen
they open the system share sheet; elsewhere they copy the link and say so (and announce
it through a live region).

## Extension points (all in `content/`)

- **Site `meta`** (`content/site.js`): `id` (the storage namespace, `anycourse`),
  `title`, `tagline`, `hero { eyebrow, title, text }`, optional `logo` (inline SVG).
- **Subject `meta`**: `{ id, title, tagline?, level, tone, blurb, logo?, sources? }`. `id` is the
  folder's name, kebab-case, permanent once published. Optional `sources` lists
  `[{ title, author?, detail?, url? }]` for primary books, specs, and labs shown on the
  subject map and in structured metadata.
- **`modules`**: `[{ id, title, tone, blurb, lessons: [{ id, title, planned? }] }]`.
  Module numbers (01, 02…) are assigned per subject.
- **`pages`**: extra pages of the subject, in the top bar and on its map.
  `{ builtin: 'glossary' }`, or your own:
  ```js
  { id: 'cheatsheet', title: 'Cheatsheet', icon: 'table', blurb: 'One line for the map card.',
    nav: true, card: true, load: () => import('./pages/cheatsheet.js') }
  ```
  The module exports `render(host, ctx)` (ctx: `meta subject modules lessons loadLesson(id) loadDigests() fetch esc plain icon`,
  all of them the subject's), and optionally `search(ctx)` → `[{ title, text, anchor }]` for the search box and
  `factNames({ truth, lessons, subject })` → `[[name, where]]` for `npm run facts` (pages run in the browser too: no `node:` imports).
  Link within the subject with `#/${ctx.subject.id}/…`. Give anchored sections
  `id="<page>-<anchor>"`. Use the `.page__*` and `.ref-table` classes, or add styles to `content/theme.css`.
- **`kinds`**: new packet kinds or relabelled ones for this subject: `{ miss: { shape: 'ring', tone: 'amber', label: 'cache miss' } }`.
  Shapes: `sq big dot ring diamond`. The app draws a subject's lessons with the engine's
  kinds merged with the subject's (`useKinds`), and the validator checks each lesson
  against its own subject's.
- **`facts`** and **`claims`**: ground truth for `npm run facts` and canonical claims for
  `npm run content`, per subject (docs/GROUND-TRUTH.md); `facts.source` is relative to the
  subject's folder.
- **`content/theme.css`**: token overrides (`--accent`…) and page styles, site-wide.
- **Icons**: add a glyph to `engine/icons.js` only if it is generic enough for any subject;
  otherwise draw with what exists.

## Performance notes

- `index.html` modulepreloads the whole startup graph in dev; `npm run build` bundles it
  into one hashed, minified file instead (15 → 6 requests for a cold lesson).
- Lessons load on demand (`import()`), and the next lesson is prefetched when the
  browser is idle, so "Next lesson" is instant.
- Search and each subject's glossary read lesson digests (`engine/digest.js`): one
  `digest/<subject>.json` per subject in a built site (`<meta name="anycourse:digest"
  content="digest/">`), computed from the lessons in dev. Search loads every subject's.
- The stage animates with one `requestAnimationFrame` loop, stops when the tab is
  hidden or paused, caps live packets, and honours `prefers-reduced-motion`.
- The app sets `data-ready` on `<html>` and fires `anycourse:ready` after each route
  renders; `scripts/browser.mjs` waits on it, which is what makes `npm run check` fast.
- A built site works offline and opens instantly on a repeat visit: `dist/sw.js` (from
  `engine/sw.js`) is a service worker with one cache per build, named by the scope and a
  hash of every file. It precaches the whole build at install (lessons too while they
  total under 2 MB; past that, each is cached when first read or prefetched) and checks
  every file against the sha-256 the build recorded, so a cache never mixes two deploys,
  even for unhashed names (`index.html`, lessons at `content/<subject>/lessons/`,
  `digest/<subject>.json`). Everything in the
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
  It benches the subject lesson with the most steps.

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
  forward), with two fingers, or on a pinch-zoomed page are ignored. In `styles.css`,
  `#lesson-view, #lesson-view > *, #rail` set `touch-action: pan-y pinch-zoom` so
  the browser never steals a sideways swipe even when `#lesson-view` is `display: contents`.
