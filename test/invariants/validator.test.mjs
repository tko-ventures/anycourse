// The validator itself: that the checkScene() the other tests call is the one the CLI
// runs, and where its geometry checks accept scenes they should not.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fc, sceneArb, nodeArb } from '../arb.mjs';
import { validator, tempRepo } from '../support.mjs';
import { bbox } from '../../engine/geometry.js';
import { box, scene } from '../../engine/kit.js';

const { validateScene } = await validator();

test('V1 the extracted checkScene() reports exactly what `node scripts/validate.mjs` reports, step by step (200 generated scenes in one lesson)', () => {
  const scenes = fc.sample(sceneArb, { numRuns: 200, seed: 20261201 });
  const repo = tempRepo();
  try {
    const steps = scenes.map((sc) => ({ short: 'S', chapter: 'setup', title: 'T', body: ['b'], scene: sc }));
    repo.write('content/caching/lessons/why-cache.js', `export default ${JSON.stringify({ id: 'why-cache', title: 'Why Cache', steps })};\n`);
    const { out } = repo.node('scripts/validate.mjs', ['caching/why-cache']);
    const cli = out.split('\n').filter((l) => /^ {2}[✗!] step \d+/.test(l)).map((l) => l.slice(4));
    const ours = scenes.flatMap((sc, i) => {
      const r = validateScene(sc, `step ${i + 1}`);
      return [...r.errors.map((m) => ['✗', m]), ...r.warnings.map((m) => ['!', m])];
    });
    // the CLI prints a step's errors and warnings interleaved in the order found; compare as multisets per kind
    const key = (list) => list.slice().sort();
    assert.deepEqual(key(cli.filter((l) => /step/.test(l)).map((l) => l)), key(ours.map(([, m]) => m)));
    assert.ok(cli.length > 100, `${cli.length} findings compared`);
  } finally {
    repo.rm();
  }
});

test('V2 every node the validator accepts has a finite bbox, whatever is put in its size fields', () => {
  // fixed: w and h must be positive numbers; from, to, slots whole numbers, slots ≥ 1
  const sc = scene({ a: box(400, 250, 'A', { w: 'wide' }), b: box(400, 250, 'B') });
  assert.match(validateScene(sc).errors.join('\n'), /w must be a positive number/);
  const junk = fc.constantFrom(undefined, null, 0, -5, 0.5, 2.5, 7, 120, NaN, Infinity, '80', 'wide', [], {});
  const corrupt = fc.tuple(nodeArb, fc.record({ w: junk, h: junk, slots: junk, from: junk, to: junk }, { requiredKeys: [] })).map(([n, o]) => ({ ...n, ...o }));
  let accepted = 0;
  fc.assert(
    fc.property(corrupt, (n) => {
      if (validateScene(scene({ n })).errors.filter((e) => !/reaches outside the/.test(e)).length) return true;
      accepted++;
      const r = bbox(n);
      return [r.x0, r.y0, r.x1, r.y1].every(Number.isFinite);
    }),
    { numRuns: 20000, seed: 20261201 },
  );
  assert.ok(accepted > 1000, `${accepted} accepted`);
});

test('V3 each lesson is checked against its own subject’s packet kinds: a kind one subject adds is accepted in its lessons and unknown in another’s (one real validator run per case)', () => {
  // the sample lesson, with every flow sending "miss", in the sample subject and in a second one that defines "miss"
  const repo = tempRepo();
  try {
    const src = repo.read('content/caching/lessons/why-cache.js').replace(/kind: 'query'/g, "kind: 'miss'");
    assert.notEqual(src, repo.read('content/caching/lessons/why-cache.js'), 'the sample sends query packets');
    repo.write('content/caching/lessons/why-cache.js', src);
    repo.write('content/twin/lessons/why-cache.js', src);
    repo.write('content/twin/subject.js', "export const meta = { id: 'twin', title: 'Twin', level: 'beginner' };\nexport const modules = [{ id: 'm', title: 'M', lessons: [{ id: 'why-cache', title: 'Why Cache' }, { id: 'expiry-invalidation', title: 'Expiry & Invalidation', planned: true }] }];\nexport const kinds = { miss: { shape: 'ring', tone: 'amber', label: 'cache miss' } };\n");
    repo.write('content/site.js', `${repo.read('content/site.js').replace('export const subjects = [caching];', 'export const subjects = [caching, twin];')}\nimport * as twin from './twin/subject.js';\n`);
    const unknown = (out, key) => out.split(/\n(?=[✓✗!·] )/).find((b) => b.includes(`  ${key} (`))?.match(/unknown kind "miss"/g)?.length ?? 0;
    const { out } = repo.node('scripts/validate.mjs');
    assert.ok(unknown(out, 'caching/why-cache') > 0, out);
    assert.equal(unknown(out, 'twin/why-cache'), 0, out);
    // and a subject's kind must itself be drawable
    repo.write('content/twin/subject.js', repo.read('content/twin/subject.js').replace("shape: 'ring'", "shape: 'blob'"));
    assert.match(repo.node('scripts/validate.mjs', ['twin']).out, /kinds: "miss" of subject "twin" needs shape/);
  } finally {
    repo.rm();
  }
});
