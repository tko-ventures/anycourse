// The scaffolds: scripts/new-lesson.mjs and scripts/new-subject.mjs, run for real in a
// throwaway copy of the site (never in the repo), then checked with the real validator.
// Method: fast-check over titles (evidence; few runs, each spawns node twice), and
// single real runs for the counterexamples.

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { fc } from '../arb.mjs';
import { tempRepo, tally } from '../support.mjs';

const repo = tempRepo();
after(() => repo.rm());
const original = { site: repo.read('content/site.js'), subject: repo.read('content/caching/subject.js'), lesson: repo.read('content/caching/lessons/why-cache.js'), index: repo.read('index.html') };
const lessonPath = (id) => join(repo.dir, 'content/caching/lessons', `${id}.js`);

/** A title as a JS string literal, in double quotes (JSON) or single quotes (the sample outline’s style). */
const literal = (t, single) => (single ? `'${JSON.stringify(t).slice(1, -1).replace(/'/g, "\\'")}'` : JSON.stringify(t));
/** The sample subject with its first module's lessons replaced by planned ones with these titles. */
function outlineWith(titles, single = false) {
  const lessons = titles.map((t, i) => `      { id: 'lesson-${i}', title: ${literal(t, single)}, planned: true },`).join('\n');
  return original.subject.replace(/lessons: \[\n[^\]]*?\],/, () => `lessons: [\n${lessons}\n    ],`); // a function: titles may hold $&
}
// new-lesson refuses to overwrite a file, so each case starts by removing its lessons
function run(titles, single = false) {
  const ids = titles.map((_, i) => `lesson-${i}`);
  for (const id of ids) rmSync(lessonPath(id), { force: true });
  repo.write('content/caching/subject.js', outlineWith(titles, single));
  const made = ids.map((id) => repo.node('scripts/new-lesson.mjs', [`caching/${id}`]));
  for (const m of made) assert.equal(m.code, 0, m.out);
  const v = repo.node(
    'scripts/validate.mjs',
    ids.map((id) => `caching/${id}`),
  );
  const outline = repo.read('content/caching/subject.js');
  return { ...tally(v.out), out: v.out, unplanned: ids.every((id) => !new RegExp(`id: '${id}'[^\\n]*planned: true`).test(outline)) };
}

const titleChars = ['a', 'Z', ' ', "'", '"', '’', '\\', '${', '`', '{', '}', '<b>', '<', '>', '&', '&amp;', '$&', 'é', '中', '😀', '#', '/', '\n', '–', ' '];
const titleArb = fc.array(fc.constantFrom(...titleChars), { minLength: 1, maxLength: 10 }).map((p) => p.join('')).filter((t) => t.trim().length > 0);

test('SC1 new-lesson: for any lesson titles (quotes, backslashes, ${, backticks, braces, HTML, entities, unicode, line breaks), written in either quote style, the skeletons validate with 0 errors, name the next lesson, and are un-planned', () => {
  // fixed: the next title is HTML-escaped in the recap callout; the un-planning regex takes any quoted title
  fc.assert(
    fc.property(fc.array(titleArb, { minLength: 2, maxLength: 3 }), fc.boolean(), (titles, single) => {
      const r = run(titles, single);
      assert.equal(r.errors, 0, r.out);
      assert.doesNotMatch(r.out, /does not name the next lesson/);
      assert.ok(r.unplanned, 'planned: true was removed');
    }),
    { numRuns: 15, seed: 20261201 },
  );
});

test('SC1b new-lesson: the validator agrees that the skeleton names the next lesson, whatever its title (runs of spaces, line breaks)', () => {
  // fixed: the validator compares the whitespace-normalised title
  const r = run(['a', 'Kafka  Basics']);
  assert.doesNotMatch(r.out, /does not name the next lesson/);
});

test('SC2/SC3 new-lesson: the old counterexamples ("<b>" as the next title, a title with braces) now validate and un-plan', () => {
  const r = run(['Templates {x}', '<b>']);
  assert.equal(r.errors, 0, r.out);
  assert.ok(r.unplanned, r.out);
});

// ── new-subject ──────────────────────────────────────────────────────────────

let n = 0;
/** Back to the sample site, then new-subject with these arguments. */
function subject(args) {
  repo.write('content/site.js', original.site);
  for (const id of ['my-subject', ...extra]) rmSync(join(repo.dir, 'content', id), { recursive: true, force: true });
  extra.length = 0;
  return repo.node('scripts/new-subject.mjs', args);
}
const extra = [];
async function loadSubject(id = 'my-subject') {
  const copy = join(repo.dir, `content/${id}/subject-${n++}.mjs`);
  copyFileSync(join(repo.dir, `content/${id}/subject.js`), copy);
  return import(pathToFileURL(copy).href);
}
/** The sample is as it was: its subject, lesson and index.html untouched. */
function sampleKept() {
  assert.equal(repo.read('content/caching/subject.js'), original.subject);
  assert.equal(repo.read('content/caching/lessons/why-cache.js'), original.lesson);
  assert.equal(repo.read('index.html'), original.index, 'new-subject leaves index.html alone: the site title is anycourse');
}

const subjectChars = ['a', 'Z', ' ', "'", '"', '’', '\\', '${', '`', '{', '}', 'é', '中', '😀', '&', '#', '/', '–', ' ', '</', '</title>', '>', '\n', '\r', '$&', "$'", '$`', '$1'];
const subjectTitle = fc.array(fc.constantFrom(...subjectChars), { minLength: 1, maxLength: 10 }).map((p) => p.join('')).filter((t) => t.trim().length > 0);

test('SC4 new-subject: for any title (quotes, backslashes, ${, line breaks, replacement patterns like $&, HTML) subject.js loads and says the title exactly, the site lists the subject next to the sample, it validates with 0 errors, and nothing else changes', async () => {
  // fixed (as new-topic): JSON.stringify for the JS strings, a replacer function for site.js
  repo.write('content/caching/subject.js', original.subject);
  await fc.assert(
    fc.asyncProperty(subjectTitle, async (title) => {
      const r = subject(['my-subject', title]);
      assert.equal(r.code, 0, r.out);
      const t = await loadSubject();
      assert.equal(t.meta.title, title);
      assert.equal(t.meta.id, 'my-subject');
      assert.equal(t.modules.length, 1);
      assert.deepEqual(t.modules[0].lessons.map((l) => !!l.planned), [true]);
      const v = repo.node('scripts/validate.mjs');
      assert.equal(tally(v.out).errors, 0, v.out);
      assert.match(v.out, /my-subject\/first-lesson: planned/);
      assert.match(v.out, /caching\/why-cache \(/);
      sampleKept();
    }),
    { numRuns: 20, seed: 20261201 },
  );
});

test('SC5/SC6 new-subject: the old new-topic counterexamples (a line break, "$&") work', async () => {
  for (const title of ['Caching\nBasics', 'Pay $& go']) {
    assert.equal(subject(['my-subject', title]).code, 0);
    assert.equal((await loadSubject()).meta.title, title);
    sampleKept();
  }
});

// new-subject edits content/site.js: one import and one entry per subject. Ids that are
// not JS names (2pc), JS keywords (class, new, default) or names site.js already uses
// (meta, subjects, caching) all need an import name of their own.
const idArb = fc.oneof(fc.constantFrom('2pc', 'class', 'new', 'default', 'meta', 'subjects', 'caching-2', 'a-b', 'ab', 'import'), fc.stringMatching(/^[a-z0-9]{1,5}(-[a-z0-9]{1,4}){0,2}$/));
test('SC7 new-subject: any run of new kebab ids adds each subject once, in order, after the sample; the site validates with 0 errors; a taken, reserved or non-kebab id is refused and changes nothing', () => {
  fc.assert(
    fc.property(fc.uniqueArray(idArb, { minLength: 1, maxLength: 4 }), (ids) => {
      fc.pre(ids.every((id) => !['home', 'subjects', 'search', 'glossary', 'about', 'settings', 'caching'].includes(id)));
      subject(['--help-not-an-id']); // resets to the sample (and is refused)
      for (const id of ids) {
        extra.push(id);
        const r = repo.node('scripts/new-subject.mjs', [id, `Title ${id}`]);
        assert.equal(r.code, 0, `${id}: ${r.out}`);
      }
      const v = repo.node('scripts/outline.mjs', ['--json']);
      assert.equal(v.code, 0, v.out);
      assert.deepEqual(JSON.parse(v.out).subjects.map((x) => x.id), ['caching', ...ids]);
      const val = repo.node('scripts/validate.mjs');
      assert.equal(tally(val.out).errors, 0, val.out);
      // refused: an id that exists, a reserved one, one that is not kebab-case; site.js unchanged
      const before = repo.read('content/site.js');
      for (const bad of [ids[0], 'caching', 'glossary', 'Not-Kebab', 'a--b']) assert.equal(repo.node('scripts/new-subject.mjs', [bad, 'X']).code, 1, bad);
      assert.equal(repo.read('content/site.js'), before);
      sampleKept();
    }),
    { numRuns: 12, seed: 20261201 },
  );
  subject(['--help-not-an-id']);
});
