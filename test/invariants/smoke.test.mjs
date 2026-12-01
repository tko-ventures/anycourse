import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fc, sceneArb } from '../arb.mjs';

test('arbitraries produce scenes', () => {
  fc.assert(fc.property(sceneArb, (s) => assert.ok(Object.keys(s.nodes).length > 0)), { numRuns: 50 });
});
