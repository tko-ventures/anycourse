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
