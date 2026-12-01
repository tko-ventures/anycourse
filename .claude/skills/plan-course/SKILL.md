---
name: plan-course
description: Plan a new interactive course on a topic, from scope to an approved outline in content/topic.js. Use when the user asks for a course on a new subject, or to restructure an existing outline.
---

# Plan a course

Goal: an outline in `content/topic.js` that the user approves before any lesson is written.

1. Read `docs/COURSE-DESIGN.md` and `AGENTS.md`. Run `npm run outline` to see the current state.
2. If the repo still holds the sample topic (caching), run
   `npm run new-topic -- <kebab-id> "<Title>"`. Never pass `--force` without asking:
   it deletes existing lessons. The site teaches ONE topic; plan its courses as paths
   through it (e.g. foundations → in depth → in production).
3. Pin down with the user only what you cannot decide sensibly yourself: audience
   (what they already know), the version of the system, and the depth. Default to
   practitioners new to the topic and the current stable version.
4. Research the topic from primary sources (official docs and design documents for that
   version). List the questions a practitioner must answer; group them into 5–10
   modules of 3–5 lessons, ordered by dependency. End with whole-system designs and a
   "when not to use it" lesson.
5. Choose one shared world (scenario and cast) and record it in `docs/AUTHORING.md`
   under "One world per course", replacing the Kafka example.
6. For each lesson, draft the story as one line per step (setup → problem → solution →
   technique → trade-off …) and its 2–5 metrics. Keep this in `notes/plan.md`.
7. Write the outline into `content/topic.js`: courses (`id`, `title`, `level`, `tone`,
   `blurb`), each with modules (`id`, `title`, `tone`, `blurb`; numbers are automatic),
   each with lessons `{ id, title, planned: true }`. Ids are unique site-wide.
   Update `meta.hero.text`.
8. `npm run validate` (0 errors) and `npm run outline`. Show the user the outline and
   the per-lesson stories, and ask for approval before writing lessons.
