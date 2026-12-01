<img src="assets/icon.svg" width="64" height="64" alt="">

# anycourse

A framework for interactive, step-through courses on any technical topic. Each lesson
is one animated diagram that you step through: a problem shows up, something changes,
and the requests, records and numbers respond. Every lesson ends with a short quiz.

It was extracted from [Kafka, step by step](https://intro2kafka.vercel.app) (35 lessons),
and is built to be driven by AI agents as much as by people: every rule a lesson must
follow is checked by a script, and the docs, skills and subagents walk an agent from
"a course on X" to a reviewed, deployed course.

The repo ships with a small sample course, **Caching, step by step**: one finished
lesson and one planned one. Run `npm run new-course` to start your own.

## Quick start

No build step and no dependencies: plain ES modules and SVG. Node 18+ for the scripts.

```sh
npm run dev                       # the course at http://127.0.0.1:5173/
npm run outline                   # every lesson, written or planned
npm run check                     # all checks, including a headless run of every step
```

## Make a course

```sh
npm run new-course -- rust-async "Async Rust"   # replaces the sample with an empty outline
# plan modules and lessons in content/topic.js (docs/COURSE-DESIGN.md), every lesson planned: true
npm run new-lesson -- futures-and-polling        # a skeleton that passes the format checks
npm run validate -- futures-and-polling          # until 0 errors, 0 warnings (no TODOs left)
npm run shot -- futures-and-polling all          # look at every step
```

With Claude Code, the same flow is `/plan-course`, `/write-lesson <id>`,
`/review-lesson <id>`, `/ground-truth` and `/ship-course`, and the `lesson-writer` and
`lesson-reviewer` subagents. Other agents read [AGENTS.md](AGENTS.md).

## What you get

- **Lesson view**: the diagram morphs between steps and packets flow along links; a
  step guide with chapter tags (setup, problem, solution, technique, trade-off,
  insight, recap), callouts and a "what changed" list; live metrics that turn green or
  red as they move; a timeline; "you'll learn" goals that tick off.
- **Check yourself**: 3 to 5 questions on each recap, with explanations.
- **Course map, menu, progress, search (⌘K), glossary** built from every defined term,
  light and dark themes, keyboard navigation, reduced-motion support, phone layout.
- **Pages**: add a cheatsheet or reference page as a module (docs/ENGINE.md).
- **Checks**: `validate` (format, references, diagram geometry, quiz quality, TODOs),
  `facts` (names in lessons against data dumped from the real system), `shot`
  (headless screenshots, fails on script errors), `check` (all of them; runs in CI).

## Layout

```
course/              the course: course.js (meta, outline, pages, kinds, facts), lessons/, pages/, facts/
engine/              the framework: app, diagram stage, geometry, kit, icons, glossary page
docs/                COURSE-DESIGN · AUTHORING · GROUND-TRUTH · REVIEW · ENGINE
scripts/             outline, new-course, new-lesson, validate, facts, shot, check, serve
.claude/             skills and subagents for Claude Code;  AGENTS.md for any agent
examples/            reference lessons (not deployed)
notes/               plans and review notes (not deployed)
```

## Deploying

The site is static: deploy the repo root. `.vercelignore` leaves out docs, scripts,
notes and agent files.

```sh
npm run check && vercel deploy --prod
```
