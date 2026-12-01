# Reviewing a lesson

A lesson is reviewed by someone (or an agent) other than its writer, against evidence
rather than memory. Work through every step and every quiz question. Fix what is wrong;
do not rewrite what already works.

## 1. Facts

- Is every statement true for the version the subject describes? Check defaults, names
  and behaviour against the ground truth (docs/GROUND-TRUTH.md). Test what you are not
  sure of; do not trust the writer, and do not trust your own memory.
- Do the numbers in the text agree with the step's `metrics`, with the diagram
  (cells, marks, panels, who owns what) and with the previous step? Recompute every
  number (`node -e`).
- Does `changes` list exactly what changed since the previous step?
- Are pointers to other lessons of the subject right in title and direction (earlier vs later)?

## 2. Learnability

- Is every term defined where it first appears, relative to lesson order?
- Does each step's first sentence say what is happening?
- One idea per step? Plain sentences, mostly under 25 words; body under about 110 words.
- Does the diagram show what the text says? Would the step make sense with the text hidden?
- Rewrite what is cryptic, compressed or vague.

## 3. Quiz

- Each question tests understanding in the lesson's scenario, not recall of a number.
- Exactly one defensible right answer; wrong options a half-informed reader would
  pick; options of similar length; the right answer's position varies.
- The `why` is correct and explains the tempting wrong answer when that helps.

## 4. Verify

- `npm run validate -- <subject>/<id>`: 0 errors, 0 warnings.
- `npm run content -- <subject>/<id>`: 0 likely mistakes (!). Judge each review item (·): fix it, or
  keep it on purpose with `checks: { ignore: ['<rule>@<at>'] }` and say why in the notes.
- `npm run shot -- <subject>/<id> <steps>` for every step whose scene changed plus the two
  busiest steps; look at the PNGs; fix anything cramped, overlapping, crossed by a
  link, or misleading. Also one phone-size shot: `--size 390x844`.
- Delete your PNGs from `shots/` when done.

## 5. Notes

Write what you changed so the next reviewer does not redo it: factual errors fixed
(`#step: before → after (evidence)`), learnability edits, quiz changes, doubts left
open, and any experiment worth keeping (command + output). Keep notes outside the
deployed site (e.g. `notes/<subject>/reviews/<id>.md`, which is not deployed).
