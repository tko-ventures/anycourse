// Bugs in the ground-truth check and in turning HTML into text (B15–B18). facts.mjs runs
// in-process (test/bugs/harness.mjs) with a generated site, truth file and lesson.
// Passing tests were confirmed against the pre-fix code by mutating a temp copy of the
// repo and running this file there (mutation noted on each test).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fc } from '../arb.mjs';
import { facts, whyCache, siteOf, read, statement, OPEN } from './harness.mjs';
import { collect } from '../../engine/pages/glossary.js';
import { digest, text } from '../../engine/digest.js';

const PATTERN = '[a-z][a-z0-9]*(?:\\.[a-z0-9]+)+';
/** A site of one subject, "s", whose one lesson is why-cache, with this ground-truth config. */
const siteWith = (cfg = {}) => siteOf([{ id: 'm', title: 'M', lessons: [{ id: 'why-cache', title: 'Why Cache' }] }], { facts: { source: 'facts/truth.json', pattern: PATTERN, allow: [], ...cfg } });

const dotted = fc.stringMatching(/^[a-z]{1,5}(\.[a-z]{1,5}){1,3}$/);
const plainWord = fc.stringMatching(/^[a-z]{1,6}$/);

/** The names facts.mjs reports as unknown for a lesson whose step 1 body is `html`. */
async function unknownIn(html, truth, cfg) {
  const L = await whyCache();
  L.steps[0].body = [html];
  return facts(siteWith(cfg), { names: Object.fromEntries(truth.map((n) => [n, {}])) }, { 's/why-cache': L });
}

const BLOCK = ['</td><td>', '</th><th>', '</li><li>', '<br>', '</p><p>'];
const INLINE = [
  ['<span class="term">', '</span>'],
  ['<code>', '</code>'],
  ['<b>', '</b>'],
  ['<em>', '</em>'],
];

/** The single htmlToText the ledger asks for: block tags are word boundaries, inline tags are not. */
const htmlToText = (h) =>
  h
    .replace(/<\/?(td|th|li|p|br|tr|ul|ol|div|table|thead|tbody|pre|h\d)\b[^>]*>/g, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** Generated HTML: tokens joined by spaces or block tags, some wrapped in inline tags, punctuation right after a closing tag. */
const htmlArb = fc
  .array(
    fc.record({
      w: fc.oneof(dotted, plainWord),
      wrap: fc.option(fc.constantFrom(...INLINE), { nil: null }),
      punct: fc.option(fc.constantFrom(',', ';', ':', '!', '?', ')'), { nil: null }),
      sep: fc.oneof(fc.constant(' '), fc.constantFrom(...BLOCK)),
    }),
    { minLength: 1, maxLength: 8 },
  )
  .map((ts) => ts.map(({ w, wrap, punct, sep }, i) => `${wrap ? wrap[0] + w + wrap[1] : w}${punct ?? ''}${i < ts.length - 1 ? sep : ''}`).join(''));

// Confirmed: failed while facts.mjs stripped tags with "" (shrunk: "a.a</td><td>a.a" reported
// "a.aa.a"); facts.mjs now scans engine/digest.js text().
test('B15 facts finds the same names whatever tags sit between words', async () => {
  await fc.assert(
    fc.asyncProperty(fc.array(fc.oneof(dotted, plainWord), { minLength: 2, maxLength: 6 }), fc.array(fc.constantFrom(...BLOCK), { minLength: 5, maxLength: 5 }), fc.array(fc.boolean(), { minLength: 6, maxLength: 6 }), async (ws, tags, known) => {
        const truth = ws.filter((w, i) => w.includes('.') && known[i]);
        const html = ws.map((w, i) => w + (i < ws.length - 1 ? tags[i % tags.length] : '')).join('');
        const a = await unknownIn(html, truth);
        const b = await unknownIn(ws.join(' '), truth);
        assert.deepEqual([...a.unknown].sort(), [...b.unknown].sort(), `${html}`);
      }),
    OPEN,
  );
});

/** The glossary's entry for the term "zq" defined just before `h`, through the real digest → collect pipeline. */
async function glossarySentence(h) {
  const lesson = { id: 'x', summary: '', steps: [{ title: 'T', short: 'T', body: [`<span class="term">zq</span> ${h}`] }] };
  const [item] = await collect({ lessons: [{ id: 'x', title: 'X' }], loadDigests: async () => [digest(lesson)] });
  return item.sentence;
}

// Mutation: engine/digest.js text() replaces inline tags with ' ' (as the old plain() did) →
// fails: "zq a ,". (Before digest.js, the glossary stripped tags itself; same property.)
test('B16 glossary sentences keep punctuation tight after inline tags', async () => {
  const inlineOnly = fc
    .array(fc.record({ w: plainWord, wrap: fc.option(fc.constantFrom(...INLINE), { nil: null }), punct: fc.option(fc.constantFrom(',', ';', ':', '!', '?', ')'), { nil: null }) }), { minLength: 1, maxLength: 8 })
    .map((ts) => ts.map(({ w, wrap, punct }) => `${wrap ? wrap[0] + w + wrap[1] : w}${punct ?? ''}`).join(' '));
  await fc.assert(
    fc.asyncProperty(inlineOnly, async (h) => {
      const sentence = await glossarySentence(h);
      assert.equal(sentence, `zq ${htmlToText(h)}`, `glossary sentence for ${h}`);
      assert.ok(!/\s[,;:!?)]/.test(sentence), `space before punctuation: "${sentence}"`);
    }),
    { numRuns: 200 },
  );
});

// Confirmed: failed while main.js plain() turned inline tags into spaces (shrunk: plain("<b>a</b>,")
// = "a ,") and facts.mjs clean() glued block tags ("a.a</td><td>a" → "a.aa"). Now all of them
// use engine/digest.js text().
test('B16 every HTML-to-text conversion agrees with one htmlToText', async () => {
  const factsClean = /const clean = (\(s\) => [^;]*);/.exec(read('scripts/facts.mjs'));
  // eslint-disable-next-line no-new-func
  const clean = factsClean ? new Function('text', `return ${factsClean[1]};`)(text) : null;
  // eslint-disable-next-line no-new-func
  const plainLen = new Function('text', `${statement(read('scripts/validate.mjs'), 'plainLen')}\nreturn plainLen;`)(text);
  for (const f of ['scripts/facts.mjs', 'scripts/validate.mjs', 'engine/main.js']) {
    assert.ok(/import \{[^}]*\btext\b[^}]*\} from '\.\.?\/(engine\/)?digest\.js'/.test(read(f)) || /from '\.\/digest\.js'/.test(read(f)), `${f} does not use engine/digest.js text()`);
  }
  await fc.assert(
    fc.asyncProperty(htmlArb, async (h) => {
      const want = htmlToText(h);
      assert.equal(text(h), want, `engine/digest.js text(${JSON.stringify(h)})`);
      assert.equal((await glossarySentence(h)).replace(/^zq /, ''), want, `glossary sentence for ${JSON.stringify(h)}`);
      if (clean) assert.equal(clean(h).trim(), want, `facts.mjs clean(${JSON.stringify(h)})`);
      assert.equal(plainLen(h), want.length, `validate.mjs plainLen(${JSON.stringify(h)})`);
    }),
    { numRuns: 300 },
  );
});

// Mutation: drop `!allow.has(name) &&` in scan() → fails: an allowed name is reported.
test('B17 names on the allowlist are never reported; facts fails iff a name is unknown', async () => {
  const sets = fc.uniqueArray(dotted, { minLength: 1, maxLength: 9 }).chain((names) => fc.tuple(fc.constant(names), fc.array(fc.constantFrom('truth', 'allow', 'unknown'), { minLength: names.length, maxLength: names.length })));
  await fc.assert(
    fc.asyncProperty(sets, async ([names, kinds]) => {
      const of = (k) => names.filter((_, i) => kinds[i] === k);
      const r = await unknownIn(`Set ${names.map((n) => `<code>${n}</code>`).join(' and ')}.`, of('truth'), { allow: of('allow') });
      assert.deepEqual([...r.unknown].sort(), of('unknown').sort());
      assert.equal(r.code, of('unknown').length ? 1 : 0);
    }),
    { numRuns: 100 },
  );
});

/** Every string leaf under `root` (with its path), for injecting a name. */
function stringPaths(v, path = [], out = []) {
  if (typeof v === 'string') out.push(path);
  else if (Array.isArray(v)) v.forEach((x, i) => stringPaths(x, [...path, i], out));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) stringPaths(x, [...path, k], out);
  return out;
}
const setAt = (obj, path, f) => {
  const last = path[path.length - 1];
  const parent = path.slice(0, -1).reduce((o, k) => o[k], obj);
  parent[last] = f(parent[last]);
};

async function injectFails(paths, pick, name) {
  const L = await whyCache();
  const p = paths[pick % paths.length];
  setAt(L, p, (s) => `${s} ${name}`);
  const r = await facts(siteWith(), { names: {} }, { 's/why-cache': L });
  return { r, where: p.join('.') };
}

// Mutation: drop the line that scans lesson.quiz (the Kafka checker scanned steps only) →
// fails: a name injected into a quiz option is not reported.
test('B18 facts scans quiz text as well as steps', async () => {
  const L = await whyCache();
  const paths = [...stringPaths(L.steps, ['steps']), ...stringPaths(L.quiz, ['quiz'])];
  await fc.assert(
    fc.asyncProperty(fc.nat(), dotted, async (pick, name) => {
      const { r, where } = await injectFails(paths, pick, name);
      assert.equal(r.code, 1, `"${name}" injected at ${where} was not reported`);
      assert.ok(r.unknown.has(name));
    }),
    { numRuns: 150 },
  );
});

// Confirmed: failed while facts.mjs scanned only steps and quiz (shrunk: a name added to the
// lesson title passed). It now scans the rest of the lesson too.
test('B18 facts scans every string a lesson shows', async () => {
  const L = await whyCache();
  const shown = [['title'], ['summary'], ...stringPaths(L.goals, ['goals']).filter((p) => p.at(-1) === 'text'), ...stringPaths(L.metrics, ['metrics']).filter((p) => ['label', 'unit'].includes(p.at(-1))), ...stringPaths(L.legend, ['legend']).filter((p) => p.at(-1) === 1)];
  const paths = [...shown, ...stringPaths(L.steps, ['steps']), ...stringPaths(L.quiz, ['quiz'])];
  await fc.assert(
    fc.asyncProperty(fc.nat(), dotted, async (pick, name) => {
      const { r, where } = await injectFails(paths, pick, name);
      assert.equal(r.code, 1, `"${name}" injected at ${where} was not reported`);
    }),
    OPEN,
  );
});
