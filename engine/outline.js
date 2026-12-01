// The site's outline, flattened: every course, module and lesson with its place.
// Read by the app and by every script, so all of them agree on the order.

import * as topic from '../content/topic.js';

export const { meta } = topic;

const pad = (n) => String(n).padStart(2, '0');

/** Courses with their modules numbered (01, 02…) and their lessons in order. */
export const courses = topic.courses.map((c) => {
  const course = { ...c, modules: [] };
  course.modules = c.modules.map((m, i) => ({ ...m, num: pad(i + 1), course }));
  course.lessons = course.modules.flatMap((m) => m.lessons.map((l, i) => ({ ...l, course, module: m, index: i + 1, of: m.lessons.length })));
  return course;
});

export const lessons = courses.flatMap((c) => c.lessons);
export const findLesson = (id) => lessons.find((l) => l.id === id);
export const findCourse = (id) => courses.find((c) => c.id === id);

/** The lesson after this one in the same course; null at the course's end. */
export const nextLesson = (id) => {
  const l = findLesson(id);
  return l ? (l.course.lessons[l.course.lessons.indexOf(l) + 1] ?? null) : null;
};

/** Pages the engine provides. The topic lists the ones it wants in `pages`. */
const BUILTIN = {
  glossary: { id: 'glossary', title: 'Glossary', icon: 'list', blurb: 'Every term the courses define, with the sentence that defines it and a link to the step.', load: () => import('./pages/glossary.js') },
};

/** Extra pages beside the courses: `{ builtin: 'glossary' }` or `{ id, title, icon, blurb, load }`. */
export const pages = (topic.pages ?? []).map((p) => (p.builtin ? { ...BUILTIN[p.builtin], ...p } : p));
export const findPage = (id) => pages.find((p) => p.id === id);

/** Lessons are loaded on demand, relative to this file. */
export const lessonUrl = (id) => new URL(`../content/lessons/${id}.js`, import.meta.url).href;

/** Every route of the site, in order: home, courses, pages, then every step of every lesson. */
export async function routes() {
  const out = ['#/', ...courses.map((c) => `#/${c.id}`), ...pages.map((p) => `#/${p.id}`)];
  for (const l of lessons) {
    const n = l.planned ? 1 : (await import(lessonUrl(l.id))).default.steps.length;
    for (let s = 1; s <= n; s++) out.push(`#/${l.id}/${s}`);
  }
  return out;
}
