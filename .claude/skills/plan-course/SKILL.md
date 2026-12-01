---
name: plan-course
description: Plan a new subject for the site (a course on one system or idea), from scope to an approved outline in content/<subject>/subject.js. Use when the user asks for a course on a new subject, or to restructure an existing subject's outline.
---

# Plan a subject

The site teaches many subjects; this skill plans one. Goal: an outline in
`content/<subject>/subject.js` that the user approves before any lesson is written.

1. Read `docs/COURSE-DESIGN.md` and `AGENTS.md`. Run `npm run outline` to see the site:
   every subject, module and lesson.
2. For a new subject, run `npm run new-subject -- <kebab-id> "<Title>"`. It adds
   `content/<id>/` (subject.js, lessons/, pages/, facts/) and lists it in `content/site.js`;
   it changes nothing else. The id is the folder, the URL and the progress key: pick it
   once (not one of `home subjects search glossary about settings`). To restructure an
   existing subject, edit its `subject.js` and never rename a published lesson id.
3. Pin down with the user only what you cannot decide sensibly yourself: audience
   (what they already know), the version of the system, and the depth. Default to
   practitioners new to the subject and the current stable version.
4. Research the subject from primary sources (official docs and design documents for that
   version). List the questions a practitioner must answer; group them into 5–10
   modules of 3–5 lessons, ordered by dependency (foundations first, operating it at
   scale last). End with whole-system designs and a "when not to use it" lesson.
5. Choose one shared world (scenario and cast) for the subject and record it in
   `notes/<subject>/plan.md` (docs/AUTHORING.md, "One world per subject").
6. For each lesson, draft the story as one line per step (setup → problem → solution →
   technique → trade-off …) and its 2–5 metrics. Keep this in `notes/<subject>/plan.md`.
7. Write the outline into `content/<subject>/subject.js`: `meta` (`id` = the folder,
   `title`, `level`, `tone`, `blurb` with the scope and version), `modules` (`id`, `title`,
   `tone`, `blurb`; numbers are automatic), each with lessons `{ id, title, planned: true }`.
   Lesson, module and page ids are unique within the subject (they may repeat in other
   subjects). Add `pages` (`{ builtin: 'glossary' }`), and `kinds`, `facts`, `claims` if needed.
8. `npm run validate -- <subject>` (0 errors) and `npm run outline -- <subject>`. Show the
   user the outline and the per-lesson stories, and ask for approval before writing lessons.
