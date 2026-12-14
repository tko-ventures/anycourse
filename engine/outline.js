// The site's outline, flattened: every subject, its modules and lessons, each with its
// place. Read by the app and by every script, so all of them agree on the order.
// One site teaches many subjects (content/site.js lists them); a subject is split into
// modules, a module into lessons. Subject ids are unique site-wide; lesson, module and
// page ids are unique within their subject (they are URLs: #/<subject>/<lesson>/<step>,
// #/<subject>/<page>), so two subjects may both have a lesson called "intro".

import * as site from '../content/site.js';

export const meta = site.meta ?? {};

/** Words a subject id may not be: kept for the site's own routes, now or later, and the built site's folders (a subject's share page is <id>/index.html). */
export const RESERVED = ['home', 'subjects', 'search', 'glossary', 'about', 'settings', 'assets', 'content', 'digest', 'engine', 'scripts'];

const pad = (n) => String(n).padStart(2, '0');
const idOf = (s) => (typeof s === 'string' ? s : s?.id);

/** Pages the engine provides. A subject lists the ones it wants in its `pages`. */
const BUILTIN = {
  glossary: { id: 'glossary', title: 'Glossary', icon: 'list', blurb: 'Every term the lessons define, with the sentence that defines it and a link to the step.', load: () => import('./pages/glossary.js') },
};

/**
 * Subjects in site order: { ...meta, modules (numbered 01, 02… per subject, each with
 * its lessons), lessons (all of them in order, each knowing its subject, module, index
 * and of), pages, kinds, facts, claims }.
 */
export const subjects = (site.subjects ?? []).map((s) => {
  const subject = { ...(s.meta ?? {}), sources: s.meta?.sources ?? s.sources ?? [], kinds: s.kinds ?? {}, facts: s.facts ?? null, claims: s.claims ?? [] };
  subject.modules = (s.modules ?? []).map((m, i) => ({ ...m, num: pad(i + 1), subject }));
  for (const m of subject.modules) m.lessons = (m.lessons ?? []).map((l, i, all) => ({ ...l, subject, module: m, index: i + 1, of: all.length }));
  subject.lessons = subject.modules.flatMap((m) => m.lessons);
  // pages: `{ builtin: 'glossary' }`, or `{ id, title, icon, blurb, load }`
  subject.pages = (s.pages ?? []).map((p) => ({ ...(p.builtin ? { ...BUILTIN[p.builtin], ...p } : p), subject }));
  return subject;
});

/** Every lesson and page of every subject, in site order. */
export const lessons = subjects.flatMap((s) => s.lessons);
export const pages = subjects.flatMap((s) => s.pages);

/** Lookups take a subject or its id. */
export const findSubject = (id) => subjects.find((s) => s.id === idOf(id)) ?? null;
export const findLesson = (subject, id) => findSubject(subject)?.lessons.find((l) => l.id === id) ?? null;
export const findPage = (subject, id) => findSubject(subject)?.pages.find((p) => p.id === id) ?? null;

/** The lesson after this one in the same subject; null at the subject's end. */
export const nextLesson = (subject, id) => {
  const s = findSubject(subject);
  const l = findLesson(s, id);
  return l ? (s.lessons[s.lessons.indexOf(l) + 1] ?? null) : null;
};

/** "<subject>/<lesson>": a lesson's name site-wide (progress, digests, script output). */
export const lessonKey = (l) => `${l.subject.id}/${l.id}`;

/** Lessons are loaded on demand, relative to this file. */
export const lessonUrl = (subject, id) => new URL(`../content/${idOf(subject)}/lessons/${id}.js`, import.meta.url).href;

/** A subject's folder (its facts source and pages are relative to it). */
export const subjectUrl = (subject) => new URL(`../content/${idOf(subject)}/`, import.meta.url).href;

/** Every route of the site, in order: home, each subject and its pages, then every step of every lesson. */
export async function routes() {
  const out = ['#/'];
  for (const s of subjects) out.push(`#/${s.id}`, ...s.pages.map((p) => `#/${s.id}/${p.id}`));
  for (const l of lessons) {
    const n = l.planned ? 1 : (await import(lessonUrl(l.subject, l.id))).default.steps.length;
    for (let k = 1; k <= n; k++) out.push(`#/${l.subject.id}/${l.id}/${k}`);
  }
  return out;
}
