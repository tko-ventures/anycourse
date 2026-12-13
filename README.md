<img src="assets/icon.svg" width="64" height="64" alt="">

# anycourse

One website of interactive, step-through courses on many technical subjects. Each
lesson is an animated diagram you step through: a problem shows up, something changes,
and the requests, records and numbers respond. Every lesson ends with a short quiz.

**One site, many subjects.** The home page lists every subject (Kafka, caching,
Postgres…) with your progress; each subject is split into modules, each module into
lessons, and has its own glossary and pages. Search covers them all.

- The site: **https://anycourse.tko.ventures/**, with seven subjects:
  **Apache Kafka** (9 modules, 35 lessons, checked against Kafka 4.3.1 and a Docker
  lab), **Google Cloud Platform** (9 modules, 35 lessons), **Kubernetes** (9 modules,
  35 lessons, checked against a k3s v1.35 lab), **Caching** (9 modules, 31 lessons,
  checked against Valkey 9.2.2, Redis 8.12.2, Dragonfly v2.2.0, Memcached 1.6.46
  and a Docker/simulation lab), **Databases** (9 modules, 35 lessons, checked against
  PostgreSQL 17.12, SQLite 3.51.0 and a Docker lab), **The Art of Unix Programming**
  (8 modules, 32 lessons, grounded in TAOUP and a Debian Linux lab) and
  **Universal Commerce Protocol** (9 modules, 33 lessons, checked against UCP
  v2026-08-25, draft main@6ebfda2 and a local verification lab)
- Built to be driven by AI agents as much as by people: every rule a lesson must follow
  is checked by a script, and the docs, skills and subagents walk an agent from
  "a course on X" to a reviewed, published subject. Start with [AGENTS.md](AGENTS.md).

## Quick start

No build step for authoring: plain ES modules and SVG. Node 18+ for the scripts.

```sh
npm install                       # dev tools only: tests, the production build
npm run dev                       # the site at http://127.0.0.1:5173/
npm run outline                   # every subject, module and lesson, written or planned
npm run check                     # everything below, in about 5 s
```

## Add a subject

```sh
npm run new-subject -- rust-async "Async Rust"              # content/rust-async/, listed in content/site.js
# plan its modules and lessons in content/rust-async/subject.js (docs/COURSE-DESIGN.md)
npm run new-lesson -- rust-async/futures-and-polling        # a skeleton that passes the format checks
npm run validate -- rust-async/futures-and-polling          # until 0 errors, 0 warnings (no TODOs left)
npm run shot -- rust-async/futures-and-polling all          # look at every step
```

Every script takes a subject (`npm run validate -- rust-async`) or one lesson as
`<subject>/<lesson>`, and with no argument covers the whole site. Lesson ids are unique
within a subject, not site-wide: two subjects can each have an `intro`. To start a site
of your own, delete `content/caching/` and its line in `content/site.js`, and set the
site's `meta` there.

With Claude Code: `/plan-course` (plans a subject), `/write-lesson <subject>/<id>`,
`/review-lesson <subject>/<id>`, `/ground-truth`, `/ship-course`, and the `lesson-writer`
and `lesson-reviewer` subagents.

## Checks

| command | what it does |
| --- | --- |
| `npm run validate` | format, references, diagram geometry (nothing off the canvas, overlapping, running through a node, or overflowing its box), link labels, quiz quality, TODOs left, outline ids |
| `npm run facts` | names in lessons (settings, flags…) against data dumped from the real system, per subject |
| `npm run content` | what lessons say: numbers in the text against the metrics, arithmetic, quiz answers, setting scopes and defaults, canonical claims (these fail the check); `--all` adds storytelling items to review: `changes` lists against the diagram, logs that shrink, goals and terms out of place, long sentences |
| `npm test` | 171 property tests: one per bug ever fixed ([test/bugs/LEDGER.md](test/bugs/LEDGER.md)) and every invariant the code relies on ([docs/INVARIANTS.md](docs/INVARIANTS.md), 21 proved with Z3 or exhaustively) |
| `npm run banners -- --check` | the banners shared links show still say what is true (title, blurb, level, module and lesson counts); `npm run banners` redraws them |
| `npm run check` | all of the above, every route of every subject in one headless browser, and the production build |
| `npm run bench` | cold load, repeat visit, step change, animation cost, search, all routes (`--root`, `--dist`, `--slow`, `--no-sw`) |

## Performance

Measured on the 35-lesson, 380-step Kafka course (`npm run bench`, Chrome's slow-4G
profile, gzip on):

| | before | now |
| --- | --- | --- |
| `npm run check` (all 385 routes + validation) | 607 s | 4.2 s (and it now also builds and checks the production site) |
| opening search | 1,949 ms · 236 KB · 34 requests | 404 ms · 17 KB · 2 requests |
| first lesson, cold | 1,174 ms · 15 requests | 874 ms · 6 requests |
| first lesson, repeat visit (built site) | 689 ms · 5 requests (all 304s) | 18 ms · 0 requests, from the service worker; works offline |
| step change | 4 ms | 4 ms |
| animation | ~1.5 ms of script per second | same |

A step change and the animation are already well under a frame. A cold load on slow 4G
is near its floor of about three round trips; a repeat visit skips the network entirely.

## Layout

```
content/      site.js (site meta, the list of subjects), theme.css, and one folder per subject:
              <subject>/subject.js (meta, modules → lessons, pages, kinds, facts, claims), lessons/, pages/, facts/
engine/       the framework: app, diagram stage, geometry, kit, digest, icons, glossary page
scripts/      outline, new-subject, new-lesson, validate, facts, content-checks, shot, check, build, bench, browser driver
test/         property tests (bugs/, invariants/) with fast-check and Z3
docs/         COURSE-DESIGN · AUTHORING · GROUND-TRUTH · REVIEW · ENGINE · INVARIANTS
.claude/      skills and subagents for Claude Code;  AGENTS.md for any agent
```

## Publishing

`npm run build` writes the production site to `dist/`: a hashed, minified app bundle
(every subject's outline included), one file per lesson, one stylesheet,
`digest/<subject>.json` for search and each subject's glossary, and
`sw.js`, a service worker that makes the site work offline and repeat visits instant
(new deploys are picked up on the next route change; docs/ENGINE.md). Vercel builds and
deploys it (`vercel.json`): production from every push to `main`, a preview for every
other branch. Any static host works, at `/` or under a sub-path: upload `dist/`.
Builds Vercel runs include Vercel Web Analytics (enabled on the project): a page view
per subject, lesson or page, with no cookies; local builds leave it out.

The site used to live on GitHub Pages; the `pages` workflow now publishes only
redirects there (`scripts/pages-redirect.mjs`): every old link, `#/route` included,
lands on the same page at `meta.url`, and the old service worker retires itself. `npm run dev` never runs the worker.

### Sharing

Links in the app live after `#` (`#/kafka/the-log/3`), which social sites never see, so
the build also writes a small page at a real path for every subject, written lesson and
page (`<site>/kafka/`, `<site>/kafka/the-log/`) with its own title, description and
banner in Open Graph and X card tags; it sends readers on to the app, keeping the step
(`<site>/kafka/the-log/#3`). The Share button on home, each subject and each lesson gives
that link (the share sheet on phones; elsewhere it copies it). Banners are 1200×630
PNGs drawn from a real lesson step by `npm run banners` (needs Chrome) into
`content/banner.png` and `content/<subject>/banner.png`, and committed; set the site's
address in `content/site.js` (`meta.url`) so cards can link to them. A subject can pick
the step its banner shows: `meta.banner = { lesson: 'the-log', step: 6 }`.
