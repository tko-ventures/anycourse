# AGENTS.md

Instructions for AI coding agents working in this repo. Humans: start with README.md.

## What this is

**anycourse**: a framework for interactive, step-through courses on any technical
topic. Each lesson is one animated SVG diagram that changes step by step, with text,
live metrics and a quiz. Zero-build static ES modules; Node 18+ for the scripts.

- `engine/`: the framework. Topic-agnostic. Do not put course content here.
- `content/`: the one topic this site teaches. `content/topic.js` (meta, courses →
  modules → lessons, pages, kinds, facts) and `content/lessons/<id>.js` (one lesson
  each). One site = one topic, so learning stays focused; each course is a path
  through it (e.g. basics, then at scale). Ids are unique site-wide: they are URLs.
- `docs/`: how to design, write, check and review a course. Read before writing.
- `scripts/`: every check and tool (below).
- `examples/`: reference material, not deployed.

## Commands

```sh
npm run outline                  # where the course stands: every lesson, written or planned, size
npm run new-topic -- <id> "<Title>"    # turn the repo into a site for a new topic (removes the sample)
npm run new-lesson -- <id>       # skeleton for an outline entry; passes format checks, full of TODOs
npm run validate [-- <id>]       # format, geometry, quiz, TODOs left. Must end with 0 errors, 0 warnings
npm run facts [-- <name>]        # names in lessons vs ground truth (if configured in topic.js)
npm run content [-- <id>] [--all]   # what lessons say: numbers vs metrics, arithmetic, quiz, settings, changes lists
npm run shot -- <id> all         # PNG of every step into shots/ (needs Chrome/Chromium/Brave/Edge)
npm run shot -- <id> 3 --dark --size 390x844   # one step, dark, phone size
npm test                         # property tests and invariants (test/)
npm run check                    # validate + facts + content + tests + every route headless + the production build
npm run build                    # dist/: the production site (GitHub Pages publishes it from main)
npm run bench [-- --slow]        # cold load, step change, animation, search, all routes
npm run dev                      # http://127.0.0.1:5173/
```

## Building a course, in order

1. **Plan** (docs/COURSE-DESIGN.md): scope, version, audience, modules, lessons, one
   shared world. Write the outline in `content/topic.js` with `planned: true` on every
   lesson. Get the outline approved by the user before writing lessons.
2. **Ground truth** (docs/GROUND-TRUTH.md): decide how facts will be checked; dump
   names and defaults into `content/facts/` and configure `facts` if the topic has them.
3. **Write** each lesson (docs/AUTHORING.md): `npm run new-lesson -- <id>`, then replace
   every TODO. Read `content/lessons/why-cache.js` and `examples/kafka-the-log.js` first.
4. **Look**: `npm run shot -- <id> all` and read every PNG. The validator catches
   overlaps, not ugliness.
5. **Review** (docs/REVIEW.md) by a different agent than the writer, against evidence.
6. **Ship**: `npm run check`, then deploy (README, "Deploying").

## Rules that matter

- **Be empirical.** Check every default, name, number and behaviour against the system
  or data dumped from it, not memory. If unsure, test it or leave the number out.
  Mark illustrative numbers as illustrative.
- **Keep files valid after every edit.** Make small exact edits; run
  `npm run validate -- <id>` often. A cut-off agent should leave usable work.
- **One lesson at a time**: finish one completely (content, validator, screenshots,
  notes) before starting the next.
- **Fan out in small batches.** If you spawn subagents for lessons, run 2–3 at a time,
  not one per lesson. Each reads ~100 KB of docs and code plus screenshots; nine at once
  exhausted a usage limit twice in the course this was extracted from.
- **Engine changes** (engine/, styles.css, scripts/) must stay topic-agnostic, keep
  `npm run check` green for the sample course, and be described in docs/ENGINE.md.
- Do not delete screenshots you did not create; do delete your own from `shots/`.
- Lesson ids are kebab-case and permanent once published (they are URLs).

## Definition of done for a lesson

`npm run validate -- <id>` → 0 errors, 0 warnings · `npm run content -- <id>` → 0 likely
mistakes, and every review item read and either fixed or deliberate · screenshots read well at desktop
and phone size · every claim checked (notes say how) · reviewed per docs/REVIEW.md ·
`npm run check` passes.
