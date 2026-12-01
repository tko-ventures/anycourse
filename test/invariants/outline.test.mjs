// Invariants of the outline (engine/outline.js) and of the router built on it
// (parseRoute, go and the page/course pattern, cut verbatim out of engine/main.js).
// Methods: exhaustive over the sample outline (test/fixtures), fast-check over
// generated ids and generated outlines (evidence), one real validator run for the
// counterexample.

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { fc } from '../arb.mjs';
import { mainFns, tempRepo, ROOT } from '../support.mjs';

// the sample outline (test/fixtures), loaded from a temp copy: never the repo's content/ (B54)
const sample = tempRepo();
const outline = await import(`${sample.url}engine/outline.js`);
sample.rm();

const { hashOf, parse, pagePattern } = await mainFns();
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/; // the validator's rule for lesson ids
const kebab = fc.array(fc.stringMatching(/^[a-z0-9]{1,6}$/), { minLength: 1, maxLength: 4 }).map((p) => p.join('-'));

test('O1 the sample outline: ids are unique site-wide and every route parses back to its target (exhaustive: every lesson × steps 1–14, every course and page)', () => {
  const { courses, lessons, pages } = outline;
  const ids = [...courses.map((c) => c.id), ...lessons.map((l) => l.id), ...pages.map((p) => p.id)];
  assert.equal(new Set(ids).size, ids.length);
  const lessonIds = lessons.map((l) => l.id);
  for (const id of lessonIds) for (let k = 0; k < 14; k++) assert.deepEqual(parse(hashOf(id, k), lessonIds), { lessonId: id, step: k });
  for (const id of [...courses.map((c) => c.id), ...pages.map((p) => p.id)]) {
    assert.equal(parse(`#/${id}`, lessonIds), null, `${id} is not taken for a lesson`);
    assert.equal(pagePattern.exec(`#/${id}`)?.[1], id);
  }
});

test('O2 for any kebab-case lesson id and step ≥ 0, parseRoute(go(id, step)) = (id, step)', () => {
  fc.assert(
    fc.property(kebab, fc.integer({ min: 0, max: 1_000_000 }), fc.array(kebab, { maxLength: 5 }), (id, step, others) => {
      assert.match(id, KEBAB);
      assert.deepEqual(parse(hashOf(id, step), [...others, id]), { lessonId: id, step });
    }),
    { numRuns: 20000, seed: 20261201 },
  );
});

test('O3 every course and page id the validator accepts can be routed to (exhaustive over a list of awkward ids, one real validator run)', () => {
  // fixed: validate.mjs requires course, module and page ids to be kebab-case
  const ids = ['intro', 'intro-2', 'intro.v2', 'c++', 'über', 'a b', 'A', 'a_b', 'a--b', '-a', 'a-', '2pc', 'x/y', '', 'ü'];
  const topic = `export const meta = { id: 'x', title: 'X' };
export const courses = ${JSON.stringify(ids.map((id, k) => ({ id, title: `C${k}`, modules: [{ id: `m${k}`, title: 'M', lessons: [{ id: `l${k}`, title: 'L', planned: true }] }] })))};
export const pages = ${JSON.stringify(ids.map((id) => `p${id}`))}.map((id) => ({ id, title: 'P', load: () => null }));
`;
  const repo = tempRepo();
  try {
    repo.write('content/topic.js', topic);
    const { out } = repo.node('scripts/validate.mjs');
    let accepted = 0;
    for (const [kind, list] of [['course', ids], ['page', ids.map((id) => `p${id}`)]])
      for (const id of list) {
        const rejected = out.includes(`${kind} id "${id}" must be kebab-case`);
        if (!rejected) accepted++;
        assert.ok(rejected || pagePattern.exec(`#/${id}`)?.[1] === id, `${kind} id "${id}" passes the validator but #/${id} is not a route`);
      }
    assert.ok(accepted >= 4, `${accepted} ids accepted`);
  } finally {
    repo.rm();
  }
});

// ── generated outlines ───────────────────────────────────────────────────────

const work = mkdtempSync(join(tmpdir(), 'anycourse-outline-'));
after(() => rmSync(work, { recursive: true, force: true }));
let runs = 0;

/** Load engine/outline.js (the real file) against a generated topic.js. */
async function loadOutline(topic) {
  const dir = join(work, `r${runs++}`);
  mkdirSync(join(dir, 'content'), { recursive: true });
  cpSync(join(ROOT, 'engine'), join(dir, 'engine'), { recursive: true });
  writeFileSync(join(dir, 'content/topic.js'), `export const meta = { id: 'x', title: 'X' };\nexport const courses = ${JSON.stringify(topic)};\n`);
  return import(pathToFileURL(join(dir, 'engine/outline.js')).href);
}

const outlineArb = fc
  .array(fc.array(fc.integer({ min: 0, max: 4 }), { minLength: 1, maxLength: 12 }), { minLength: 1, maxLength: 3 })
  .map((shape) => {
    let l = 0;
    let m = 0;
    return shape.map((mods, c) => ({
      id: `c${c}`,
      title: `Course ${c}`,
      modules: mods.map((n) => ({ id: `m${m++}`, title: 'M', lessons: Array.from({ length: n }, () => ({ id: `l${l++}`, title: 'L' })) })),
    }));
  });

test('O4 on any outline: lessons flatten in order, each knows its course, module and place, modules are numbered 01, 02…, and nextLesson never leaves the course', async () => {
  await fc.assert(
    fc.asyncProperty(outlineArb, async (topic) => {
      const o = await loadOutline(topic);
      const flat = topic.flatMap((c) => c.modules.flatMap((m) => m.lessons.map((l) => ({ c, m, l }))));
      assert.deepEqual(o.lessons.map((x) => x.id), flat.map((x) => x.l.id));
      o.courses.forEach((c, ci) => {
        c.modules.forEach((m, mi) => assert.equal(m.num, String(mi + 1).padStart(2, '0')));
        assert.deepEqual(c.lessons.map((x) => x.id), topic[ci].modules.flatMap((m) => m.lessons.map((l) => l.id)));
      });
      for (const [k, x] of flat.entries()) {
        const e = o.findLesson(x.l.id);
        assert.equal(e.course.id, x.c.id);
        assert.equal(e.module.id, x.m.id);
        assert.equal(e.index, x.m.lessons.indexOf(x.l) + 1);
        assert.equal(e.of, x.m.lessons.length);
        const next = o.nextLesson(x.l.id);
        const want = flat[k + 1]?.c === x.c ? flat[k + 1].l.id : null;
        assert.equal(next?.id ?? null, want);
      }
      assert.equal(o.nextLesson('nope'), null);
    }),
    { numRuns: 150, seed: 20261201 },
  );
});
