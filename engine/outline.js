// The course outline, flattened: every lesson with its module and position.
// Read by the app and by every script, so all of them agree on the order.

import * as course from '../course/course.js';

export const { meta, modules } = course;
const coursePages = course.pages ?? [];

/** Pages the engine provides. A course lists the ones it wants in `pages`. */
const BUILTIN = {
  glossary: { id: 'glossary', title: 'Glossary', icon: 'list', blurb: 'Every term the course defines, with the sentence that defines it and a link to the step.', load: () => import('./pages/glossary.js') },
};

/** Extra pages beside the lessons: `{ builtin: 'glossary' }` or `{ id, title, icon, blurb, load }`. */
export const pages = coursePages.map((p) => (p.builtin ? { ...BUILTIN[p.builtin], ...p } : p));

export const lessons = modules.flatMap((m) => m.lessons.map((l, i) => ({ ...l, module: m, index: i + 1, of: m.lessons.length })));
export const findLesson = (id) => lessons.find((l) => l.id === id);
export const nextLesson = (id) => lessons[lessons.findIndex((l) => l.id === id) + 1] ?? null;
export const findPage = (id) => pages.find((p) => p.id === id);

/** Lessons are loaded on demand, relative to this file. */
export const lessonUrl = (id) => new URL(`../course/lessons/${id}.js`, import.meta.url).href;
