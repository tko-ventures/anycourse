# AGENTS.md

Instructions for AI coding agents working in this repo. Humans: start with README.md.

## What this is

**anycourse**: one website of interactive, step-through courses on many technical
**subjects**. Each subject is split into **modules**, each module into **lessons**; each
lesson is one animated SVG diagram that changes step by step, with text, live metrics
and a quiz. Zero-build static ES modules; Node 18+ for the scripts.

- `engine/`: the framework. Subject-agnostic. Do not put course content here.
- `content/`: what the site teaches. `content/site.js` (site meta and the ordered list of
  subjects, as static imports), `content/theme.css`, and one folder per subject:
  `content/<subject>/subject.js` (meta, modules → lessons, pages, kinds, facts, claims),
  `content/<subject>/lessons/<id>.js` (one lesson each), `pages/`, `facts/`.
  Routes: `#/`, `#/<subject>`, `#/<subject>/<lesson>/<step>`, `#/<subject>/<page>`.
  Subject ids are unique site-wide; lesson, module and page ids are unique within their
  subject (two subjects may both have an `intro`). A lesson is named `<subject>/<lesson>`
  everywhere: scripts, URLs, saved progress.
- `docs/`: how to design, write, check and review a course. Read before writing.
- `scripts/`: every check and tool (below).

## Commands

```sh
npm run outline [-- <subject>]               # where each subject stands: every lesson, written or planned, size
npm run new-subject -- <id> "<Title>"        # add a subject: content/<id>/ and a line in content/site.js (deletes nothing)
npm run new-lesson -- <subject>/<id>         # skeleton for an outline entry; passes format checks, full of TODOs
npm run validate [-- <subject>|<subject>/<id>]   # format, geometry, quiz, TODOs left, outline ids. Must end with 0 errors, 0 warnings
npm run facts [-- <subject>] [<name>]        # names in lessons vs the subject's ground truth (if configured in its subject.js)
npm run content [-- <subject>|<subject>/<id>] [--all]   # what lessons say: numbers vs metrics, arithmetic, quiz, settings, changes lists
npm run shot -- <subject>/<id> all           # PNG of every step into shots/ (needs Chrome/Chromium/Brave/Edge)
npm run shot -- <subject>/<id> 3 --dark --size 390x844   # one step, dark, phone size
npm run shot -- home | <subject> | <subject>/glossary     # the home page, a subject's map, a page
npm run banners [-- <subject>|site] [--check]   # the pictures shared links show (content/**/banner.png); redraw after a title, blurb or lesson count changes
npm test                                     # property tests and invariants (test/)
npm run check                                # validate + facts + content + banners up to date + tests + every route of every subject headless + the production build
npm run build                                # dist/: the production site (GitHub Pages publishes it from main)
npm run bench [-- --slow]                    # cold load, step change, animation, search, all routes
npm run dev                                  # http://127.0.0.1:5173/
```

## Building a subject, in order

1. **Plan** (docs/COURSE-DESIGN.md): `npm run new-subject -- <id> "<Title>"`, then scope,
   version, audience, modules, lessons, one shared world. Write the outline in
   `content/<subject>/subject.js` with `planned: true` on every lesson. Get the outline
   approved by the user before writing lessons.
2. **Ground truth** (docs/GROUND-TRUTH.md): decide how facts will be checked; dump
   names and defaults into `content/<subject>/facts/` and configure the subject's `facts`
   if it has them.
3. **Write** each lesson (docs/AUTHORING.md): `npm run new-lesson -- <subject>/<id>`, then
   replace every TODO. Read `content/caching/lessons/why-cache.js` and
   `content/kafka/lessons/the-log.js` first.
4. **Look**: `npm run shot -- <subject>/<id> all` and read every PNG. The validator catches
   overlaps, not ugliness.
5. **Review** (docs/REVIEW.md) by a different agent than the writer, against evidence.
6. **Ship**: `npm run banners` if a subject's title, blurb or lesson count changed (or it is new),
   then `npm run check`, then deploy (README, "Publishing").

## Rules that matter

- **Be empirical.** Check every default, name, number and behaviour against the system
  or data dumped from it, not memory. If unsure, test it or leave the number out.
  Mark illustrative numbers as illustrative.
- **Keep files valid after every edit.** Make small exact edits; run
  `npm run validate -- <subject>/<id>` often. A cut-off agent should leave usable work.
- **One lesson at a time**: finish one completely (content, validator, screenshots,
  notes) before starting the next.
- **Fan out in small batches.** If you spawn subagents for lessons, run 2–3 at a time,
  not one per lesson. Each reads ~100 KB of docs and code plus screenshots; nine at once
  exhausted a usage limit twice in the course this was extracted from.
- **Engine changes** (engine/, styles.css, scripts/) must stay subject-agnostic, keep
  `npm run check` green for the sample site, and be described in docs/ENGINE.md.
- **Subjects stay independent.** A subject's lessons, pages, kinds, facts and claims live
  in its folder; never make one subject's lesson depend on another's.
- Do not delete screenshots you did not create; do delete your own from `shots/`.
- Subject and lesson ids are kebab-case and permanent once published (they are URLs and
  progress keys).

## Definition of done for a lesson

`npm run validate -- <subject>/<id>` → 0 errors, 0 warnings · `npm run content -- <subject>/<id>` → 0 likely
mistakes, and every review item read and either fixed or deliberate · screenshots read well at desktop
and phone size · every claim checked (notes say how) · reviewed per docs/REVIEW.md ·
`npm run check` passes.
