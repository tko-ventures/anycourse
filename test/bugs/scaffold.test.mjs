// Bugs in scaffolding and refactors: the outline module, the scripts' imports,
// new-lesson's outline rewrite, and counted nouns (B23, B25, B26, B31).
// Passing tests were confirmed against the pre-fix code by mutating a temp copy of the
// repo and running this file there (mutation noted on each test).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readdirSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { fc } from '../arb.mjs';
import { ROOT, read, load, outlineOf, evalModule, parseImports, statement, lessonModules, lessonPath, whyCache, VIRTUAL } from './harness.mjs';
import { outlineArb } from './gen.mjs';

// ── B23 ──────────────────────────────────────────────────────────────────────

const optional = fc.record({
  pages: fc.constantFrom('absent', '[]', "[{ builtin: 'glossary' }]"),
  facts: fc.constantFrom('absent', 'null'),
  kinds: fc.constantFrom('absent', '{}', "{ miss: { shape: 'ring', tone: 'amber', label: 'cache miss' } }"),
  claims: fc.constantFrom('absent', '[]'),
});

/** A subject.js source with or without its optional exports. */
const subjectJs = (subject, o) =>
  [
    `export const meta = ${JSON.stringify(subject.meta)};`,
    `export const modules = ${JSON.stringify(subject.modules)};`,
    ...['pages', 'facts', 'kinds', 'claims'].map((k) => (o[k] === 'absent' ? '' : `export const ${k} = ${o[k]};`)),
  ].join('\n');

// Mutation: outline.js imports `{ meta, modules, pages as coursePages = [] }` (the original
// SyntaxError), or reads `s.pages.map(…)` without `?? []` → fails at once.
test('B23 engine/outline.js loads for every site, each subject with or without its optional exports', async () => {
  const dirs = [];
  try {
    await fc.assert(
      fc.asyncProperty(outlineArb(), fc.array(optional, { minLength: 3, maxLength: 3 }), async ({ site }, opts) => {
        // a fresh copy per site, so the real modules load (and link) from scratch
        const dir = mkdtempSync(join(tmpdir(), 'anycourse-bugs-b23-'));
        dirs.push(dir);
        cpSync(join(ROOT, 'engine'), join(dir, 'engine'), { recursive: true });
        site.subjects.forEach((x, i) => {
          mkdirSync(join(dir, 'content', x.meta.id), { recursive: true });
          writeFileSync(join(dir, 'content', x.meta.id, 'subject.js'), subjectJs(x, opts[i]));
        });
        writeFileSync(join(dir, 'content/site.js'), `${site.subjects.map((x, i) => `import * as s${i} from './${x.meta.id}/subject.js';`).join('\n')}\nexport const meta = { id: 'gen', title: 'Gen' };\nexport const subjects = [${site.subjects.map((_, i) => `s${i}`).join(', ')}];\n`);
        const m = await import(pathToFileURL(join(dir, 'engine/outline.js')).href);
        const k = await import(pathToFileURL(join(dir, 'engine/kinds.js')).href);
        assert.ok(Array.isArray(m.pages), 'pages is an array');
        assert.equal(m.lessons.length, site.subjects.flatMap((x) => x.modules.flatMap((y) => y.lessons)).length);
        m.subjects.forEach((x, i) => {
          assert.ok(Array.isArray(x.pages) && Array.isArray(x.claims), `${x.id}: pages and claims are arrays`);
          assert.equal(x.pages.length, opts[i].pages.includes('glossary') ? 1 : 0);
          assert.equal('miss' in k.mergeKinds(x.kinds), opts[i].kinds.includes('miss'));
        });
      }),
      { numRuns: 25 },
    );
  } finally {
    for (const d of dirs) rmSync(d, { recursive: true, force: true });
  }
  // and every engine module and script is valid syntax
  const files = [...readdirSync(join(ROOT, 'engine')).filter((f) => f.endsWith('.js')).map((f) => `engine/${f}`), ...readdirSync(join(ROOT, 'scripts')).filter((f) => f.endsWith('.mjs')).map((f) => `scripts/${f}`)];
  for (const f of files) {
    const r = spawnSync(process.execPath, ['--check', join(ROOT, f)], { encoding: 'utf8' });
    assert.equal(r.status, 0, `${f}: ${r.stderr}`);
  }
});

// ── B31 ──────────────────────────────────────────────────────────────────────

// Exhaustive over the repo: every import statement in engine/, scripts/ and the sample
// content (test/fixtures/content, read as if it sat in content/: a site's own lessons are
// not the framework's to test, B54).
// Mutation: validate.mjs imports `courses` from ../engine/outline.js (the name the
// subject outline dropped) → fails.
test('B31 every name a script imports from engine/ or content/ is exported there', async () => {
  const files = [];
  const walk = (rel) => {
    for (const e of readdirSync(join(ROOT, rel), { withFileTypes: true })) {
      if (e.isDirectory()) walk(`${rel}/${e.name}`);
      else if (/\.m?js$/.test(e.name)) files.push(`${rel}/${e.name}`);
    }
  };
  for (const d of ['engine', 'test/fixtures/content', 'scripts']) walk(d);
  const root = pathToFileURL(ROOT).href;
  let checked = 0;
  for (const f of files) {
    for (const im of parseImports(read(f))) {
      if (!im.spec.startsWith('.')) continue;
      const target = new URL(im.spec, pathToFileURL(join(ROOT, f.replace(/^test\/fixtures\//, '')))).href;
      if (!/\/(engine|content)\//.test(target) || /\/engine\/main\.js$/.test(target)) continue;
      const mod = await import(target.replace(`${root}content/`, `${root}test/fixtures/content/`));
      for (const b of im.binds) {
        if (b.imported === '*') continue;
        assert.ok(b.imported in mod, `${f}: '${im.spec}' does not export '${b.imported}'`);
        checked++;
      }
    }
  }
  assert.ok(checked > 30, `only ${checked} imported names found; is the import parser still right?`);
});

// ── B26 ──────────────────────────────────────────────────────────────────────

const COMMENTS = ['// in the outline, not written yet', '// planned', '// TODO: write next', '// the key lesson'];
const entryArb = fc.record({
  planned: fc.boolean(),
  plannedFirst: fc.boolean(),
  comma: fc.boolean(),
  comment: fc.option(fc.constantFrom(...COMMENTS), { nil: null }),
  pad: fc.constantFrom('', ' ', '  '),
});

/** One outline entry line. Other entries may put `planned: true` anywhere; the target keeps it last (see below). */
function entryLine(id, e, isTarget) {
  const keys = [`id: '${id}'`, `title: 'Title ${id}'`];
  if (e.planned || isTarget) {
    if (e.plannedFirst && !isTarget) keys.unshift('planned: true');
    else keys.push('planned: true');
  }
  return `          { ${keys.join(', ')} }${e.comma ? ',' : ''}${e.comment ? `${e.pad} ${e.comment}` : ''}`;
}

/** A subject.js source (subject "s") with one module of these entries. */
function outlineSource(entries, target) {
  const lines = entries.map((e, i) => {
    const line = entryLine(`l${i}`, { ...e, comma: e.comma || i < entries.length - 1 }, i === target);
    return line;
  });
  return [
    '// generated outline',
    "export const meta = { id: 's', title: 'S' };",
    'export const modules = [',
    '  {',
    "    id: 'm', title: 'M', // a module comment",
    '    lessons: [',
    ...lines,
    '    ],',
    '  },',
    '];',
    'export const pages = [];',
    '',
  ].join('\n');
}

/** The site of one subject given as subject.js source. */
const siteFrom = async (src) => ({ meta: { id: 'gen', title: 'Gen' }, subjects: [await evalModule(src)] });

/** new-lesson.mjs in-process over this subject.js source; returns the rewritten source. */
async function newLesson(src, id) {
  const outline = await outlineOf(await siteFrom(src));
  const written = {};
  const fs = { existsSync: () => false, readFileSync: () => src, writeFileSync: (p, s) => (written[String(p)] = s) };
  await load('scripts/new-lesson.mjs', { inject: { 'node:fs': fs, '../engine/outline.js': outline }, argv: [`s/${id}`], url: `${VIRTUAL}scripts/new-lesson.mjs`, exports: false });
  return written['/virtual/content/s/subject.js'] ?? src;
}

// Limitation the property documents: the regex only drops `planned: true` when it is the
// entry's last key, so the target entry is generated that way (other entries vary).
// Mutation: the original regex, without `,?[^\S\n]*(//[^\n]*)?` → fails: the stale
// "// in the outline, not written yet" stays on the scaffolded entry.
test('B26 new-lesson unplans its entry and leaves the rest of the outline byte-identical', async () => {
  await fc.assert(
    fc.asyncProperty(fc.array(entryArb, { minLength: 1, maxLength: 5 }), fc.nat(), async (entries, t) => {
      const target = t % entries.length;
      const id = `l${target}`;
      const before = outlineSource(entries, target);
      const after = await newLesson(before, id);
      // (i) still a module, (ii) the entry is no longer planned
      const outline = await outlineOf(await siteFrom(after));
      assert.ok(!outline.findLesson('s', id).planned, `${id} is still planned:\n${after}`);
      assert.equal(outline.lessons.length, entries.length);
      // (iii) every other line is byte-identical
      const [b, a] = [before.split('\n'), after.split('\n')];
      assert.equal(a.length, b.length);
      const at = b.findIndex((l) => l.includes(`id: '${id}'`));
      b.forEach((l, i) => i !== at && assert.equal(a[i], l, `line ${i + 1} changed`));
      // (iv) the entry keeps no stale comment
      assert.ok(!/\/\/.*(not written|planned)/.test(a[at]), `stale comment: ${a[at]}`);
      for (const other of outline.lessons) if (other.id !== id) assert.equal(!!other.planned, !!entries[+other.id.slice(1)].planned);
    }),
    { numRuns: 150 },
  );
});

// ── B25 ──────────────────────────────────────────────────────────────────────

const NOUNS = /\b1 (subject|module|lesson|step|question|term|minute)s\b/;

// Mutation: `const count = (n, word) => \`${n} ${word}s\`;` → fails (n = 1).
// The rendered pages are checked in the browser (app.test.mjs).
test('B25 counts are pluralised by their number (count() and the outline tool)', async () => {
  // eslint-disable-next-line no-new-func
  const count = new Function(`${statement(read('engine/main.js'), 'count')}\nreturn count;`)();
  fc.assert(
    fc.property(fc.oneof(fc.nat(3), fc.nat(10000)), fc.stringMatching(/^[a-z]{2,9}$/), (n, w) => {
      assert.equal(count(n, w), `${n} ${w}${n === 1 ? '' : 's'}`);
    }),
  );
  // scripts/outline.mjs over generated outlines, small ones included
  const written = fc.record({ planned: fc.boolean(), file: fc.constant(true), nextCallout: fc.constant(true) });
  await fc.assert(
    fc.asyncProperty(outlineArb(written), async ({ site, specs }) => {
      const outline = await outlineOf(site);
      const lessons = {};
      for (const s of specs) if (!s.planned) lessons[s.key] = { ...(await whyCache()), id: s.id, title: s.title };
      const files = new Set(Object.keys(lessons).map(lessonPath));
      const r = await load('scripts/outline.mjs', { inject: { '../engine/outline.js': outline, 'node:fs': { existsSync: (p) => files.has(String(p)) } }, modules: lessonModules(lessons) });
      assert.ok(!NOUNS.test(r.text), r.text.match(NOUNS)?.[0]);
    }),
    { numRuns: 40 },
  );
});
