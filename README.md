<img src="assets/icon.svg" width="64" height="64" alt="">

# anycourse

A framework for interactive, step-through courses on one technical topic. Each lesson
is an animated diagram you step through: a problem shows up, something changes, and
the requests, records and numbers respond. Every lesson ends with a short quiz.

**One site = one topic**, so learning stays focused. The site offers several courses on
that topic (say, foundations → in depth → in production), each with modules and lessons.

- Example site: **https://tko-ventures.github.io/anycourse/** (a small "Caching" topic:
  two courses, one finished lesson, three planned)
- Extracted from [Kafka, step by step](https://intro2kafka.vercel.app) (35 lessons)
- Built to be driven by AI agents as much as by people: every rule a lesson must follow
  is checked by a script, and the docs, skills and subagents walk an agent from
  "courses on X" to a reviewed, published site. Start with [AGENTS.md](AGENTS.md).

## Quick start

No build step for authoring: plain ES modules and SVG. Node 18+ for the scripts.

```sh
npm install                       # dev tools only: tests, the production build
npm run dev                       # the site at http://127.0.0.1:5173/
npm run outline                   # every course and lesson, written or planned
npm run check                     # everything below, in about 5 s
```

## Make a site

```sh
npm run new-topic -- rust-async "Async Rust"    # replaces the sample with an empty outline
# plan courses, modules and lessons in content/topic.js (docs/COURSE-DESIGN.md)
npm run new-lesson -- futures-and-polling        # a skeleton that passes the format checks
npm run validate -- futures-and-polling          # until 0 errors, 0 warnings (no TODOs left)
npm run shot -- futures-and-polling all          # look at every step
```

With Claude Code: `/plan-course`, `/write-lesson <id>`, `/review-lesson <id>`,
`/ground-truth`, `/ship-course`, and the `lesson-writer` and `lesson-reviewer` subagents.

## Checks

| command | what it does |
| --- | --- |
| `npm run validate` | format, references, diagram geometry (nothing off the canvas, overlapping, running through a node, or overflowing its box), link labels, quiz quality, TODOs left, outline ids |
| `npm run facts` | names in lessons (settings, flags…) against data dumped from the real system |
| `npm run content` | what lessons say: numbers in the text against the metrics, arithmetic, quiz answers, setting scopes and defaults, canonical claims (these fail the check); `--all` adds storytelling items to review: `changes` lists against the diagram, logs that shrink, goals and terms out of place, long sentences |
| `npm test` | 161 property tests: one per bug ever fixed ([test/bugs/LEDGER.md](test/bugs/LEDGER.md)) and every invariant the code relies on ([docs/INVARIANTS.md](docs/INVARIANTS.md), 21 proved with Z3 or exhaustively) |
| `npm run check` | all of the above, every route of the site in one headless browser, and the production build |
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
content/      the topic: topic.js (meta, courses → modules → lessons, pages, kinds, facts), lessons/, pages/, facts/
engine/       the framework: app, diagram stage, geometry, kit, digest, icons, glossary page
scripts/      outline, new-topic, new-lesson, validate, facts, content-checks, shot, check, build, bench, browser driver
test/         property tests (bugs/, invariants/) with fast-check and Z3
docs/         COURSE-DESIGN · AUTHORING · GROUND-TRUTH · REVIEW · ENGINE · INVARIANTS
.claude/      skills and subagents for Claude Code;  AGENTS.md for any agent
examples/     reference lessons (not deployed)
```

## Publishing

`npm run build` writes the production site to `dist/`: a hashed, minified app bundle,
one file per lesson, one stylesheet, `digest.json` for search and the glossary, and
`sw.js`, a service worker that makes the site work offline and repeat visits instant
(new deploys are picked up on the next route change; docs/ENGINE.md). The `pages`
workflow publishes it to GitHub Pages on every push to `main`. Any static host works,
at `/` or under a sub-path: upload `dist/`. `npm run dev` never runs the worker.
