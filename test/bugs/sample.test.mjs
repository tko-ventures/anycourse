// B54: the framework's tests depended on the sample topic in content/ ("Caching", the
// why-cache lesson). A real site replaced content/ with its own (then `npm run new-topic`),
// and from then on about 16 tests failed. The tests now run on a frozen copy of the sample
// site (test/fixtures/content, installed by tempRepo() in both helpers) and never read
// the repo's content/: a site whose subjects are all its own still passes them.
//
// Confirmed against the pre-fix tests: the scan names harness.mjs (whyCache read
// content/lessons/why-cache.js), app.test.mjs (restored the lesson from content/),
// render.test.mjs and outline.test.mjs (the real outline), browser.test.mjs (served the
// repo); the new-topic run fails on whyCache() and on tempRepo()'s copy of content/.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, tempRepo } from './harness.mjs';

/** Ways a test file can reach the repo's own content/ (each with what to do instead). */
const LEAKS = [
  // a path from the test file into content/; an import specifier a script uses, given as an inject key ('…': mod), is fine
  [/['"`](?:\.\.\/)+content\/[^'"`]*['"`](?!\s*:)/, "use test/fixtures/sample.mjs, or a tempRepo()'s content/"],
  [/join\(\s*ROOT\s*,\s*['"`]content\b/, "use test/fixtures/sample.mjs, or a tempRepo()'s content/"],
  [/(?<![.\w])read\(\s*['"`]content\//, "harness read() is the repo's file: use sampleFile() or repo.read()"],
  // the real engine/outline.js imports the repo's content/site.js
  [/(?:from\s+|import\(\s*)['"`](?:\.\.\/)+engine\/outline\.js/, 'use outlineOf(topic), or import engine/outline.js from a tempRepo()'],
  // without a root the browser serves the repo itself
  [/(?<![.\w])openBrowser\((?![^)]*\broot\b)/, 'pass { root: tempRepo().dir }'],
];

function testFiles(rel = 'test') {
  const out = [];
  for (const e of readdirSync(join(ROOT, rel), { withFileTypes: true })) {
    const p = `${rel}/${e.name}`;
    if (e.isDirectory()) {
      if (p !== 'test/fixtures') out.push(...testFiles(p));
    } else if (e.name.endsWith('.mjs')) out.push(p);
  }
  return out;
}

test("B54 no test reads the repo's content/: tests use the sample in test/fixtures", () => {
  const files = testFiles();
  assert.ok(files.length > 15, `only ${files.length} test files found`);
  const found = [];
  for (const f of files) {
    if (f === 'test/bugs/sample.test.mjs') continue;
    readFileSync(join(ROOT, f), 'utf8')
      .split('\n')
      .forEach((line, i) => {
        if (/^\s*(\/\/|\/?\*)/.test(line)) return; // comments
        for (const [re, fix] of LEAKS) if (re.test(line)) found.push(`${f}:${i + 1}: ${line.trim().slice(0, 100)} (${fix})`);
      });
  }
  assert.deepEqual(found, []);
});

test('B54 in a site whose subjects are all its own, the test helpers still give the sample site and lesson', () => {
  const repo = tempRepo({ withTests: true });
  try {
    // the sample subject gone, and a new one made with new-subject in its place
    repo.rm('content/caching');
    repo.write('content/site.js', "export const meta = { id: 'mine', title: 'Mine' };\nexport const subjects = [];\n");
    const made = repo.node('scripts/new-subject.mjs', ['rust-async', 'Async Rust']);
    assert.equal(made.code, 0, made.out);
    assert.doesNotMatch(repo.read('content/site.js'), /caching/, 'the sample is gone');
    // the copy's own helpers, run from the copy: what they hand the tests
    repo.write(
      'test/b54-probe.mjs',
      `import { whyCache, tempRepo as bugsRepo } from './bugs/harness.mjs';
import { tempRepo as invRepo } from './support.mjs';
import { sampleFile } from './fixtures/sample.mjs';
const L = await whyCache();
const out = { lesson: L.id, steps: L.steps.length };
for (const [name, make] of [['bugs', bugsRepo], ['invariants', invRepo]]) {
  const r = make();
  const v = r.node('scripts/validate.mjs');
  out[name] = { sameSite: r.read('content/site.js') === sampleFile('site.js'), sameSubject: r.read('content/caching/subject.js') === sampleFile('caching/subject.js'), sameLesson: r.read('content/caching/lessons/why-cache.js') === sampleFile('caching/lessons/why-cache.js'), validates: v.code };
  (r.dispose ?? r.rm)();
}
console.log(JSON.stringify(out));
`,
    );
    const probe = repo.node('test/b54-probe.mjs');
    assert.equal(probe.code, 0, probe.out);
    const seen = JSON.parse(probe.out.trim().split('\n').pop());
    const site = { sameSite: true, sameSubject: true, sameLesson: true, validates: 0 };
    assert.deepEqual(seen, { lesson: 'why-cache', steps: seen.steps, bugs: site, invariants: site });
    assert.ok(seen.steps > 3, `${seen.steps} steps`);
  } finally {
    repo.dispose();
  }
});
