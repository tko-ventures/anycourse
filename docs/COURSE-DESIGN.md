# Designing a course

How to go from "courses on X" to an outline worth writing. Do this before any
lesson exists: a weak outline cannot be rescued by good lessons.

## The shape that works

The format comes from studying interactive system-design courses that teach by
stepping through a diagram, and from building a 35-lesson Kafka course with it.

- **One topic per site**, so learning stays focused. The site offers **courses** (1 to
  4) on that topic, each a path for a different stage: foundations, in depth, in
  production. A learner should know which course to take from its title and level.
- **Modules** (3 to 8 per course) group lessons by the question they answer, in the order a
  learner meets those questions: what it is → how data gets in → how it gets out →
  how it survives failure → guarantees → ecosystem → operating it → whole systems.
- **Lessons** (3 to 5 per module, 7 to 14 steps each, 8 to 15 minutes) each follow
  **one scenario** over **one diagram that keeps changing**.
- **Steps** each change one thing. The step's `chapter` says what part it plays:
  setup → problem → solution → technique → trade-off → insight → recap. Problems
  come before the technique that solves them.
- **Numbers on top** (2 to 5 metrics) move because of what the step changed.
- **A quiz** (3 to 5 questions) on the recap tests understanding in the lesson's scenario.
- **The last module of a course** puts everything together: two or three whole-system designs, and
  one lesson on when *not* to use the thing.

## Step by step

1. **Pin the scope and the version.** Which system, which version, which audience
   (what do they already know?). Write it in `meta.hero.text`.
2. **List the questions a practitioner must answer** on the job. Each becomes a lesson
   or part of one. Drop what no one asks.
3. **Order by dependency.** A lesson may only rely on lessons before it. Write each
   lesson's one-line "why it comes here".
4. **Pick one world** shared by every lesson (an online shop, a hospital, a game
   server…) and its cast: who is drawn how, with which icon and tone. Record it in
   docs/AUTHORING.md, "One world per course".
5. **For each lesson, write the story in one line per step** before any code: what
   the reader sees, what goes wrong, what changes. If a step has nothing to show in
   the diagram, it is not a step.
6. **Decide the metrics** for each lesson: numbers that the story moves.
7. **Decide the ground truth** (docs/GROUND-TRUTH.md): where defaults, names and
   behaviour will be checked. A lab you can break beats a doc you can misread.
8. **Write the outline** in `content/topic.js` (courses → modules → lessons) with every
   lesson `planned: true`, then
   `npm run outline` to see it. Ship lessons one at a time; planned ones show as "soon".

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
