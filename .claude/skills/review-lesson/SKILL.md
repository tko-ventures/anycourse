---
name: review-lesson
description: Review one written lesson for factual errors, learnability and quiz quality against evidence, fix what is wrong, and leave notes. Use when asked to review, check or fact-check lessons.
---

# Review a lesson

Input: one lesson, named `<subject>/<id>`. You did not write it; review it as a sceptic.

1. Read `docs/REVIEW.md` (the checklist), `docs/AUTHORING.md`, `docs/GROUND-TRUTH.md`,
   the subject's outline in `content/<subject>/subject.js` (to know what earlier lessons
   taught), and the lesson file `content/<subject>/lessons/<id>.js` in full. Check
   `notes/<subject>/reviews/<id>.md` for an earlier review.
2. Go through every step and quiz question per REVIEW.md: facts (test anything you are
   not certain of; recompute every number), learnability, quiz.
3. Fix with small exact edits; keep the file valid after each. Do not rewrite what works.
4. `npm run validate -- <subject>/<id>` → 0 errors, 0 warnings; `npm run content -- <subject>/<id>`
   → 0 likely mistakes, and judge every review item (·) it lists: a `checks.ignore` entry
   needs a reason. Screenshots (`npm run shot -- <subject>/<id> <steps>`) of every step whose
   scene changed plus the two busiest; read them; delete them after.
5. Write `notes/<subject>/reviews/<id>.md`: errors fixed (`#step: before → after (evidence)`),
   learnability edits, quiz changes, open doubts, experiments worth keeping.
6. Report in under 200 words: status, the most important fixes, open doubts.
