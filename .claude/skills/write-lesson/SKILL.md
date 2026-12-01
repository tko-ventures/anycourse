---
name: write-lesson
description: Write one lesson of a subject (content/<subject>/lessons/<id>.js) from its outline entry to a validated, screenshot-checked lesson. Use when asked to write, draft or finish a lesson.
---

# Write a lesson

Input: one lesson, named `<subject>/<id>`, from `content/<subject>/subject.js`.

1. Read `docs/AUTHORING.md` fully, `content/caching/lessons/why-cache.js`, and
   `content/kafka/lessons/the-log.js`. Read the lessons just before and after this one in its
   subject (or their outline entries) to know what the reader already has and what
   comes next. Check `notes/<subject>/plan.md` for the planned story and shared world.
2. `npm run new-lesson -- <subject>/<id>` (skip if the file exists). It writes a skeleton
   that passes the format checks and removes `planned: true` from the outline.
3. Write the cast helpers at the top of the file, then the steps in order. One idea per
   step; the diagram changes in every step; metrics move because of it. Use the subject's
   shared world. Define terms with `<span class="term">` at first use.
4. Check every fact as you write it (docs/GROUND-TRUTH.md): run the system or use
   `npm run facts -- <subject> <name>`. Recompute every number with `node -e`.
5. Write 3–5 quiz questions (AUTHORING.md, "Check yourself").
6. `npm run validate -- <subject>/<id>` until 0 errors and 0 warnings (no TODOs left), and
   `npm run content -- <subject>/<id>` until 0 likely mistakes; read each review item (·) and
   fix it unless it is deliberate (silence a deliberate one with `checks: { ignore: ['<rule>@<at>'] }`).
7. `npm run shot -- <subject>/<id> all`, then read every PNG; fix anything cramped,
   overlapping or crossed by a link. Also check one busy step at `--size 390x844`.
   Delete your PNGs.
8. Report: what the lesson covers, facts you verified and how, any doubts left open.
