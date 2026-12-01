# Designing a subject

How to go from "a course on X" to a subject outline worth writing. Do this before any
lesson exists: a weak outline cannot be rescued by good lessons.

## The shape that works

The format comes from studying interactive system-design courses that teach by
stepping through a diagram, and from building a 35-lesson Kafka course with it.

- **One site, many subjects.** The site (content/site.js) teaches several **subjects**
  (Kafka, caching, Postgres…), each a focused course on one system or idea, listed on
  the home page with the reader's progress. A subject lives in its own folder,
  `content/<subject>/`, and nothing in it depends on another subject: its lessons,
  pages, glossary, packet kinds and ground truth are its own.
- **Modules** (3 to 8 per subject) group lessons by the question they answer, in the order a
  learner meets those questions: what it is → how data gets in → how it gets out →
  how it survives failure → guarantees → ecosystem → operating it → whole systems.
  A subject that runs from basics to production simply orders its modules that way
  (foundations first, operating it at scale last); the subject's `level` says where it starts.
- **Lessons** (3 to 5 per module, 7 to 14 steps each, 8 to 15 minutes) each follow
  **one scenario** over **one diagram that keeps changing**.
- **Steps** each change one thing. The step's `chapter` says what part it plays:
  setup → problem → solution → technique → trade-off → insight → recap. Problems
  come before the technique that solves them.
- **Numbers on top** (2 to 5 metrics) move because of what the step changed.
- **A quiz** (3 to 5 questions) on the recap tests understanding in the lesson's scenario.
- **The last module of a subject** puts everything together: two or three whole-system designs, and
  one lesson on when *not* to use the thing.
- **Ids** are kebab-case and permanent once published (they are URLs). The subject id is
  unique site-wide and is its folder's name; lesson, module and page ids are unique
  within the subject (`#/kafka/intro/1` and `#/postgres/intro/1` are two lessons).

## Step by step

0. **Add the subject**: `npm run new-subject -- <id> "<Title>"` makes
   `content/<id>/subject.js` (one module, one planned lesson to replace) and lists it in
   `content/site.js`. It changes nothing else.
1. **Pin the scope and the version.** Which system, which version, which audience
   (what do they already know?). Write it in the subject's `meta.blurb` and `level`.
2. **List the questions a practitioner must answer** on the job. Each becomes a lesson
   or part of one. Drop what no one asks.
3. **Order by dependency.** A lesson may only rely on lessons before it. Write each
   lesson's one-line "why it comes here".
4. **Pick one world** shared by every lesson of the subject (an online shop, a
   hospital, a game server…) and its cast: who is drawn how, with which icon and tone.
   Record it in `notes/<subject>/plan.md` (docs/AUTHORING.md, "One world per subject").
5. **For each lesson, write the story in one line per step** before any code: what
   the reader sees, what goes wrong, what changes. If a step has nothing to show in
   the diagram, it is not a step.
6. **Decide the metrics** for each lesson: numbers that the story moves.
7. **Decide the ground truth** (docs/GROUND-TRUTH.md): where defaults, names and
   behaviour will be checked. A lab you can break beats a doc you can misread.
8. **Write the outline** in `content/<subject>/subject.js` (modules → lessons) with every
   lesson `planned: true`, then `npm run outline -- <subject>` to see it. Ship lessons one
   at a time; planned ones show as "soon".

## What makes a lesson good

- The reader could predict the next step's problem from the current one.
- Every number in the text matches the metrics and the diagram.
- Terms are defined at first use, relative to lesson order, never "as we will see".
- The diagram alone, with the step title, tells most of the story.
- The quiz could not be passed by someone who skimmed.

## Working with agents

Lessons are independent files, so they parallelise well, but in small batches: a
writer or reviewer agent reads the docs, the reference lessons and its lesson plus
screenshots, which is a lot of context each. Two or three at a time is the limit that
held up; nine at once exhausted a usage limit twice. Each agent finishes one lesson
completely (edits, validator, screenshots, notes) before the next, so a cut-off loses
little. See AGENTS.md.
