// Invariants of the outline (engine/outline.js) and of the router built on it
// (parseRoute and go, cut verbatim out of engine/main.js). Methods: exhaustive over the
// sample site (test/fixtures), fast-check over generated ids and generated sites
// (evidence), real validator runs for the counterexamples.

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { fc } from '../arb.mjs';
import { mainFns, tempRepo, tally, ROOT } from '../support.mjs';

// the sample site (test/fixtures), loaded from a temp copy: never the repo's content/ (B54)
const sample = tempRepo();
const outline = await import(`${sample.url}engine/outline.js`);
sample.rm();

const { hashOf, parse } = await mainFns();
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/; // the validator's rule for every id
const kebab = fc.array(fc.stringMatching(/^[a-z0-9]{1,6}$/), { minLength: 1, maxLength: 4 }).map((p) => p.join('-'));
/** The router's view of an outline: { <subject>: { lessons, pages } }. */
const worldOf = (subjects) => Object.fromEntries(subjects.map((x) => [x.id, { lessons: x.lessons.map((l) => l.id), pages: x.pages.map((p) => p.id) }]));

test('O1 the sample site: subject ids are unique site-wide, lesson and page ids within their subject, and every route parses back to its target (exhaustive: every lesson × steps 1–14, every subject and page)', () => {
  const { subjects } = outline;
  assert.equal(new Set(subjects.map((x) => x.id)).size, subjects.length);
  const world = worldOf(subjects);
  for (const x of subjects) {
    const ids = [...x.lessons.map((l) => l.id), ...x.pages.map((p) => p.id)];
    assert.equal(new Set(ids).size, ids.length, `${x.id}: lesson and page ids`);
    assert.equal(new Set(x.modules.map((m) => m.id)).size, x.modules.length, `${x.id}: module ids`);
    assert.deepEqual(parse(`#/${x.id}`, world), { view: 'subject', subject: x.id });
    for (const l of x.lessons) for (let k = 0; k < 14; k++) assert.deepEqual(parse(hashOf(x.id, l.id, k), world), { view: 'lesson', subject: x.id, lessonId: l.id, step: k });
    for (const p of x.pages) {
      assert.deepEqual(parse(`#/${x.id}/${p.id}`, world), { view: 'page', subject: x.id, page: p.id, anchor: null });
      assert.deepEqual(parse(`#/${x.id}/${p.id}/c`, world), { view: 'page', subject: x.id, page: p.id, anchor: 'c' });
    }
  }
  assert.deepEqual(parse('#/', world), { view: 'home' });
});

test('O2 for any kebab-case subject and lesson ids and step ≥ 0, parseRoute(go(subject, id, step)) = (subject, id, step)', () => {
  fc.assert(
    fc.property(kebab, kebab, fc.integer({ min: 0, max: 1_000_000 }), fc.array(kebab, { maxLength: 5 }), (sid, id, step, others) => {
      assert.match(id, KEBAB);
      const world = { [sid]: { lessons: [...others, id], pages: [] }, ...Object.fromEntries(others.map((o) => [o, { lessons: [id], pages: [] }])) };
      assert.deepEqual(parse(hashOf(sid, id, step), world), { view: 'lesson', subject: sid, lessonId: id, step });
    }),
    { numRuns: 20000, seed: 20261201 },
  );
});

test('O3 every subject and page id the validator accepts can be routed to (exhaustive over a list of awkward ids, one real validator run)', () => {
  // fixed: validate.mjs requires subject, module and page ids to be kebab-case
  const ids = ['intro', 'intro-2', 'intro.v2', 'c++', 'über', 'a b', 'A', 'a_b', 'a--b', '-a', 'a-', '2pc', 'x/y', '', 'ü'];
  const site = `export const meta = { id: 'x', title: 'X' };
export const subjects = ${JSON.stringify(ids.map((id, k) => ({ meta: { id, title: `S${k}` }, modules: [{ id: `m${k}`, title: 'M', lessons: [{ id: `l${k}`, title: 'L', planned: true }] }] })))};
subjects.push({ meta: { id: 'pages', title: 'P' }, modules: [{ id: 'm', title: 'M', lessons: [{ id: 'l', title: 'L', planned: true }] }], pages: ${JSON.stringify(ids.map((id) => `p${id}`))}.map((id) => ({ id, title: 'P', load: () => null })) });
`;
  const repo = tempRepo();
  try {
    repo.write('content/site.js', site);
    const { out } = repo.node('scripts/validate.mjs');
    let accepted = 0;
    for (const [kind, list] of [['subject', ids], ['page', ids.map((id) => `p${id}`)]])
      for (const id of list) {
        const rejected = out.includes(`${kind} id "${id}" must be kebab-case`);
        if (!rejected) accepted++;
        const world = { pages: { lessons: ['l'], pages: ids.map((x) => `p${x}`) }, ...Object.fromEntries(ids.map((x) => [x, { lessons: [], pages: [] }])) };
        const want = kind === 'subject' ? { view: 'subject', subject: id } : { view: 'page', subject: 'pages', page: id, anchor: null };
        assert.ok(rejected || JSON.stringify(parse(kind === 'subject' ? `#/${id}` : `#/pages/${id}`, world)) === JSON.stringify(want), `${kind} id "${id}" passes the validator but is not a route`);
      }
    assert.ok(accepted >= 4, `${accepted} ids accepted`);
  } finally {
    repo.rm();
  }
});

// ── generated sites ──────────────────────────────────────────────────────────

const work = mkdtempSync(join(tmpdir(), 'anycourse-outline-'));
after(() => rmSync(work, { recursive: true, force: true }));
let runs = 0;

/** Load engine/outline.js (the real file) against a generated site.js whose subjects are inline. */
async function loadOutline(subjects) {
  const dir = join(work, `r${runs++}`);
  mkdirSync(join(dir, 'content'), { recursive: true });
  cpSync(join(ROOT, 'engine'), join(dir, 'engine'), { recursive: true });
  writeFileSync(join(dir, 'content/site.js'), `export const meta = { id: 'x', title: 'X' };\nexport const subjects = ${JSON.stringify(subjects)};\n`);
  return import(pathToFileURL(join(dir, 'engine/outline.js')).href);
}

/** Subjects of modules of lessons; lesson and module ids restart in every subject, so they repeat across subjects. */
const siteArb = fc
  .array(fc.array(fc.integer({ min: 0, max: 4 }), { minLength: 1, maxLength: 6 }), { minLength: 1, maxLength: 3 })
  .map((shape) =>
    shape.map((mods, si) => {
      let l = 0;
      return { meta: { id: `s${si}`, title: `Subject ${si}` }, modules: mods.map((n, mi) => ({ id: `m${mi}`, title: 'M', lessons: Array.from({ length: n }, () => ({ id: `l${l++}`, title: 'L' })) })) };
    }),
  );

test('O4 on any site: lessons flatten in order, each knows its subject, module and place, modules are numbered 01, 02… per subject, and nextLesson never leaves the subject', async () => {
  await fc.assert(
    fc.asyncProperty(siteArb, async (site) => {
      const o = await loadOutline(site);
      const flat = site.flatMap((x) => x.modules.flatMap((m) => m.lessons.map((l) => ({ x, m, l }))));
      assert.deepEqual(o.lessons.map((e) => `${e.subject.id}/${e.id}`), flat.map((e) => `${e.x.meta.id}/${e.l.id}`));
      o.subjects.forEach((x, si) => {
        assert.equal(x.id, site[si].meta.id);
        x.modules.forEach((m, mi) => assert.equal(m.num, String(mi + 1).padStart(2, '0')));
        assert.deepEqual(x.lessons.map((e) => e.id), site[si].modules.flatMap((m) => m.lessons.map((l) => l.id)));
      });
      for (const [k, e] of flat.entries()) {
        const got = o.findLesson(e.x.meta.id, e.l.id);
        assert.equal(got.subject.id, e.x.meta.id);
        assert.equal(got.module.id, e.m.id);
        assert.equal(got.index, e.m.lessons.indexOf(e.l) + 1);
        assert.equal(got.of, e.m.lessons.length);
        const next = o.nextLesson(e.x.meta.id, e.l.id);
        const want = flat[k + 1]?.x === e.x ? flat[k + 1].l.id : null;
        assert.equal(next?.id ?? null, want);
        if (next) assert.equal(next.subject.id, e.x.meta.id);
      }
      assert.equal(o.nextLesson(site[0].meta.id, 'nope'), null);
      assert.equal(o.nextLesson('nope', 'l0'), null);
    }),
    { numRuns: 150, seed: 20261201 },
  );
});

// The subject model: ids are unique within a subject, not site-wide. The same lesson id in
// two subjects is two lessons: each routes to its own subject, loads its own file and
// carries its own progress key, and the validator accepts it; twice in one subject it rejects.
test('O5 a lesson id used in several subjects is a different lesson in each: its own entry, route, file and key, and the validator accepts it (twice in one subject it does not)', async () => {
  const shared = fc.record({ ids: fc.uniqueArray(kebab, { minLength: 2, maxLength: 3 }), lesson: kebab, other: kebab, step: fc.nat(13) });
  const seen = { validated: 0 };
  await fc.assert(
    fc.asyncProperty(shared, async ({ ids, lesson, other, step }) => {
      fc.pre(lesson !== other);
      const site = ids.map((id, i) => ({ meta: { id, title: id }, modules: [{ id: 'm', title: 'M', lessons: i % 2 ? [{ id: other, title: 'O' }, { id: lesson, title: `L${i}` }] : [{ id: lesson, title: `L${i}` }] }] }));
      const o = await loadOutline(site);
      fc.pre(ids.every((id) => !o.RESERVED.includes(id)));
      const entries = ids.map((id) => o.findLesson(id, lesson));
      entries.forEach((e, i) => {
        assert.equal(e.subject.id, ids[i]);
        assert.equal(e.title, `L${i}`, 'each subject finds its own lesson');
        assert.equal(o.lessonKey(e), `${ids[i]}/${lesson}`);
        assert.ok(o.lessonUrl(ids[i], lesson).endsWith(`/content/${ids[i]}/lessons/${lesson}.js`));
        assert.equal(o.nextLesson(ids[i], lesson), null, 'the last lesson of its subject');
      });
      assert.equal(new Set(entries.map(o.lessonKey)).size, ids.length, 'distinct progress keys');
      assert.equal(new Set(ids.map((id) => o.lessonUrl(id, lesson))).size, ids.length, 'distinct files');
      const world = worldOf(o.subjects);
      for (const id of ids) assert.deepEqual(parse(hashOf(id, lesson, step), world), { view: 'lesson', subject: id, lessonId: lesson, step });
      // the real validator, on the first run of each shape (it is a process): repeated across subjects is fine, within one is not
      if (seen.validated++ < 4) {
        const repo = tempRepo();
        try {
          const subjects = ids.map((id) => ({ meta: { id, title: id }, modules: [{ id: 'm', title: 'M', lessons: [{ id: lesson, title: 'L', planned: true }] }] }));
          repo.write('content/site.js', `export const meta = { id: 'x', title: 'X' };\nexport const subjects = ${JSON.stringify(subjects)};\n`);
          for (const id of ids) {
            mkdirSync(join(repo.dir, 'content', id), { recursive: true });
            writeFileSync(join(repo.dir, 'content', id, 'subject.js'), '');
          }
          const ok = repo.node('scripts/validate.mjs');
          assert.equal(tally(ok.out).errors, 0, ok.out);
          subjects[0].modules.push({ id: 'm2', title: 'M2', lessons: [{ id: lesson, title: 'Again', planned: true }] });
          repo.write('content/site.js', `export const meta = { id: 'x', title: 'X' };\nexport const subjects = ${JSON.stringify(subjects)};\n`);
          const twice = repo.node('scripts/validate.mjs');
          assert.match(twice.out, new RegExp(`lesson/page id "${lesson}" is used twice in subject "${ids[0]}"`));
          assert.equal(twice.code, 1);
        } finally {
          repo.rm();
        }
      }
    }),
    { numRuns: 100, seed: 20261201 },
  );
});
