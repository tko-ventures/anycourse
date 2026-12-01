// The scaffolds: scripts/new-lesson.mjs and scripts/new-topic.mjs, run for real in a
// throwaway copy of the site (never in the repo), then checked with the real validator.
// Method: fast-check over titles (evidence; few runs, each spawns node twice), and
// single real runs for the counterexamples.

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { fc } from '../arb.mjs';
import { tempRepo, tally } from '../support.mjs';

const repo = tempRepo();
after(() => repo.rm());
const original = { topic: repo.read('content/topic.js'), index: repo.read('index.html') };
const lessonPath = (id) => join(repo.dir, 'content/lessons', `${id}.js`);

/** A title as a JS string literal, in double quotes (JSON) or single quotes (the sample outline’s style). */
const literal = (t, single) => (single ? `'${JSON.stringify(t).slice(1, -1).replace(/'/g, "\\'")}'` : JSON.stringify(t));
/** An outline with one module of planned lessons. */
function outlineWith(titles, single = false) {
  const lessons = titles.map((t, i) => `          { id: 'lesson-${i}', title: ${literal(t, single)}, planned: true },`).join('\n');
  return original.topic.replace(/lessons: \[\n[^\]]*?\],/, () => `lessons: [\n${lessons}\n        ],`); // a function: titles may hold $&
}
// new-lesson refuses to overwrite a file, so each case starts by removing its lessons
function run(titles, single = false) {
  const ids = titles.map((_, i) => `lesson-${i}`);
  for (const id of ids) rmSync(lessonPath(id), { force: true });
  repo.write('content/topic.js', outlineWith(titles, single));
  const made = ids.map((id) => repo.node('scripts/new-lesson.mjs', [id]));
  for (const m of made) assert.equal(m.code, 0, m.out);
  const v = repo.node('scripts/validate.mjs', ids);
  const topic = repo.read('content/topic.js');
  return { ...tally(v.out), out: v.out, unplanned: ids.every((id) => !new RegExp(`id: '${id}'[^\\n]*planned: true`).test(topic)) };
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

// ── new-topic ────────────────────────────────────────────────────────────────

let n = 0;
function topic(title) {
  repo.write('content/topic.js', original.topic);
  repo.write('index.html', original.index);
  const r = repo.node('scripts/new-topic.mjs', ['my-topic', title, '--force']);
  return r;
}
async function loadTopic() {
  const copy = join(repo.dir, `content/topic-${n++}.mjs`);
  copyFileSync(join(repo.dir, 'content/topic.js'), copy);
  return import(pathToFileURL(copy).href);
}

const topicChars = ['a', 'Z', ' ', "'", '"', '’', '\\', '${', '`', '{', '}', 'é', '中', '😀', '&', '#', '/', '–', ' ', '</', '</title>', '>', '\n', '\r', '$&', "$'", '$`', '$1'];
const topicTitle = fc.array(fc.constantFrom(...topicChars), { minLength: 1, maxLength: 10 }).map((p) => p.join('')).filter((t) => t.trim().length > 0);
const decode = (s) => s.replace(/&(lt|gt|quot|amp);/g, (_, e) => ({ lt: '<', gt: '>', quot: '"', amp: '&' })[e]);

test('SC4 new-topic: for any title (quotes, backslashes, ${, line breaks, replacement patterns like $&, HTML) topic.js loads and says the title exactly, it validates with 0 errors, and index.html’s <title> and description say it too', async () => {
  // fixed: JSON.stringify for the JS strings; index.html through a replacer function, HTML-escaped
  await fc.assert(
    fc.asyncProperty(topicTitle, async (title) => {
      const r = topic(title);
      assert.equal(r.code, 0, r.out);
      const t = await loadTopic();
      assert.equal(t.meta.title, title);
      assert.equal(t.meta.hero.title, `${title}, one step at a time`);
      assert.equal(t.courses[0].title, `${title} Foundations`);
      const v = repo.node('scripts/validate.mjs');
      assert.equal(tally(v.out).errors, 0, v.out);
      const html = repo.read('index.html');
      assert.equal(decode(/<title>([^<]*)<\/title>/.exec(html)[1]), `${title}, step by step: an interactive course`);
      assert.equal(decode(/<meta name="description" content="([^"]*)"/.exec(html)[1]), `An interactive ${title} course: each idea is an animated diagram you step through.`);
      assert.equal((html.match(/<!-- course:head/g) ?? []).length, 1);
    }),
    { numRuns: 20, seed: 20261201 },
  );
});

test('SC5/SC6 new-topic: the old counterexamples (a line break, "$&") now work', async () => {
  for (const title of ['Caching\nBasics', 'Pay $& go']) {
    assert.equal(topic(title).code, 0);
    assert.equal((await loadTopic()).meta.title, title);
    assert.equal(decode(/<title>([^<]*)<\/title>/.exec(repo.read('index.html'))[1]), `${title}, step by step: an interactive course`);
  }
});
