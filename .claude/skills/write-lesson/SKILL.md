---
name: write-lesson
description: Write one lesson of the course (content/lessons/<id>.js) from its outline entry to a validated, screenshot-checked lesson. Use when asked to write, draft or finish a lesson.
---

# Write a lesson

Input: one lesson id from `content/topic.js`.

1. Read `docs/AUTHORING.md` fully, `content/lessons/why-cache.js`, and
   `examples/kafka-the-log.js`. Read the lessons just before and after this one (or their
   outline entries) to know what the reader already has and what comes next.
   Check `notes/plan.md` for the planned story.
2. `npm run new-lesson -- <id>` (skip if the file exists). It writes a skeleton that
   passes the format checks and removes `planned: true` from the outline.
3. Write the cast helpers at the top of the file, then the steps in order. One idea per
   step; the diagram changes in every step; metrics move because of it. Use the course's
   shared world. Define terms with `<span class="term">` at first use.
4. Check every fact as you write it (docs/GROUND-TRUTH.md): run the system or use
   `npm run facts -- <name>`. Recompute every number with `node -e`.
5. Write 3–5 quiz questions (AUTHORING.md, "Check yourself").
6. `npm run validate -- <id>` until 0 errors and 0 warnings (no TODOs left), and
   `npm run content -- <id>` until 0 likely mistakes; read each review item (·) and fix it
   unless it is deliberate (silence a deliberate one with `checks: { ignore: ['<rule>@<at>'] }`).
7. `npm run shot -- <id> all`, then read every PNG; fix anything cramped, overlapping
   or crossed by a link. Also check one busy step at `--size 390x844`. Delete your PNGs.
8. Report: what the lesson covers, facts you verified and how, any doubts left open.
