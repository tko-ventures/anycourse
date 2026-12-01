// Invariants of engine/geometry.js that the stage and the validator rely on.
// Methods: fast-check (evidence), exhaustive enumeration (proof for a finite domain).
// The SMT proofs about the same functions are in geometry-smt.test.mjs.
// docs/INVARIANTS.md has the table; ids (G1…) match it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fc, nodeArb, linkCase, linkOpts, boxArb, logArb, panelArb, zoneArb } from '../arb.mjs';
import { validator } from '../support.mjs';
import { CELL, bbox, rectOf, anchorRect, linkPoints, markTiers, cellX, textW, contains } from '../../engine/geometry.js';
import { box, log, zone, panel, link, mark, scene } from '../../engine/kit.js';

const RUNS = 20000;
const run = (prop, numRuns = RUNS) => fc.assert(prop, { numRuns, seed: 20261201 });

/** The point linkPoints starts or ends at for a side (the code's own sidePoint, restated). */
function sideLine(n, s) {
  const r = anchorRect(n);
  return s === 'l' ? { x: r.x0 } : s === 'r' ? { x: r.x1 } : s === 't' ? { y: r.y0 } : { y: r.y1 };
}
/** Which sides linkPoints picked: the explicit ones, else from the first and last segments. */
const onLine = (p, line, tol) => (line.x != null ? Math.abs(p.x - line.x) <= tol : Math.abs(p.y - line.y) <= tol);

test('G1 bbox(n) contains rectOf(n) for every node', () => {
  run(fc.property(nodeArb, (n) => contains(bbox(n), rectOf(n))));
});

test('G2 anchorRect(n) lies inside bbox(n), to within 1e-9 px: links attach to something the validator measured', () => {
  // Not exact in floating point: a trimmed log with a left label computes the same
  // x0 as (x0 − 14) − (w + 12) in bbox and x0 − (w + 12 + 14) in anchorRect, which can
  // differ in the last bit (log(19,0,"aaaaaa",{from:1,to:1,slots:1}) is 1.4e-14 px out).
  const grow = (r, e) => ({ x0: r.x0 - e, y0: r.y0 - e, x1: r.x1 + e, y1: r.y1 + e });
  run(fc.property(nodeArb, (n) => contains(grow(bbox(n), 1e-9), anchorRect(n))));
});

test('G3a linkPoints starts exactly on the from-node’s anchor side it chose (given sides)', () => {
  run(
    fc.property(linkCase, ({ a, b, l }) => {
      if (!l.fromSide) return true;
      return onLine(linkPoints(l, a, b)[0], sideLine(a, l.fromSide), 0);
    }),
  );
});

test('G3b linkPoints ends on the to-node’s anchor side within 0.5 px (given sides)', () => {
  run(
    fc.property(linkCase, ({ a, b, l }) => {
      if (!l.toSide) return true;
      return onLine(linkPoints(l, a, b).at(-1), sideLine(b, l.toSide), 0.5);
    }),
  );
});

test(
  'G3c linkPoints ends exactly on the to-node’s side',
  { todo: 'counterexample: box(0,0,"a") → log(0,0,"",{slots:1}) with fromSide b, toSide t, mid 0.987 ends at y −14.5, not the side y −15: the last corner is within 0.5 px, so the real end point is filtered out' },
  () => {
    const a = box(0, 0, 'a');
    const b = log(0, 0, '', { slots: 1 });
    const l = link('a', 'b', { fromSide: 'b', toSide: 't', mid: 0.9868421052631579 });
    assert.equal(linkPoints(l, a, b).at(-1).y, anchorRect(b).y0);
  },
);

/** Every two-node scene with one link (any options) that the validator accepts. */
const acceptedLink = (validateScene, nodes = fc.oneof(boxArb, logArb, panelArb, zoneArb)) =>
  fc.tuple(nodes, nodes, linkOpts).map(([a, b, o]) => scene({ a, b }, { l: link('a', 'b', o) })).filter((sc) => validateScene(sc).errors.length === 0);
const onAnchor = (p, n) => {
  const r = anchorRect(n);
  return p.x >= r.x0 - 1e-9 && p.x <= r.x1 + 1e-9 && p.y >= r.y0 - 1e-9 && p.y <= r.y1 + 1e-9;
};

test('G3d an explicit-side shift the validator accepts keeps the end point on its node (box, panel, zone, top-labelled log)', async () => {
  // fixed: validate.mjs bounds |fromShift|, |toShift| by half the side
  const { validateScene } = await validator();
  const old = scene({ a: box(100, 100, 'a'), b: box(400, 100, 'b') }, { l: link('a', 'b', { fromShift: 30 }) });
  assert.match(validateScene(old).errors.join('\n'), /fromShift 30 slides off the side/);
  const sym = fc.oneof(boxArb, panelArb, zoneArb, logArb.map((n) => ({ ...n, labelAt: 'top' })));
  const withSides = fc.record({ fromSide: fc.constantFrom('l', 'r', 't', 'b'), toSide: fc.constantFrom('l', 'r', 't', 'b'), fromShift: fc.integer({ min: -60, max: 60 }), toShift: fc.integer({ min: -60, max: 60 }) });
  run(
    fc.property(sym, sym, withSides, (a, b, o) => {
      const sc = scene({ a, b }, { l: link('a', 'b', o) });
      if (validateScene(sc).errors.length) return true;
      const p = linkPoints(sc.links.l, a, b);
      return onAnchor(p[0], a) && onAnchor(p.at(-1), b);
    }),
    5000,
  );
});

test('G3e any link the validator accepts starts and ends on its nodes’ anchor rectangles (± 0.5 px), whatever the sides and shifts', async () => {
  // fixed: validate.mjs now checks the real first and last points, not a bound on the shift
  const { validateScene } = await validator();
  const pad = scene({ a: panel(90, 56, 'a', []), b: log(34, 15, '', { slots: 1, sub: 'a', offsets: false }) }, { l: link('a', 'b', { toSide: 'b', toShift: 16 }) });
  const tall = scene({ a: box(200, 150, 'a', { h: 200 }), b: box(200, 400, 'b') }, { l: link('a', 'b', { fromShift: 90 }) });
  for (const sc of [pad, tall]) assert.match(validateScene(sc).errors.join('\n'), /slides off the side/);
  const near = (p, n) => {
    const r = anchorRect(n);
    return p.x >= r.x0 - 0.5 && p.x <= r.x1 + 0.5 && p.y >= r.y0 - 0.5 && p.y <= r.y1 + 0.5;
  };
  const wide = fc.record({ fromShift: fc.integer({ min: -120, max: 120 }), toShift: fc.integer({ min: -120, max: 120 }) }, { requiredKeys: [] });
  run(
    fc.property(fc.oneof(boxArb, logArb, panelArb, zoneArb), fc.oneof(boxArb, logArb, panelArb, zoneArb), linkOpts, wide, (a, b, o, w) => {
      const sc = scene({ a, b }, { l: link('a', 'b', { ...o, ...w }) });
      if (validateScene(sc).errors.length) return true;
      const p = linkPoints(sc.links.l, a, b);
      return near(p[0], a) && near(p.at(-1), b);
    }),
    5000,
  );
});

test('G4 consecutive points of an elbow link are axis-aligned to within 0.5 px', () => {
  run(
    fc.property(linkCase, ({ a, b, l }) => {
      if (l.straight) return true;
      const p = linkPoints(l, a, b);
      return p.every((q, i) => i === 0 || Math.min(Math.abs(q.x - p[i - 1].x), Math.abs(q.y - p[i - 1].y)) <= 0.5);
    }),
    50000,
  );
});

test('G5a an elbow link never has a zero-length segment', () => {
  run(
    fc.property(linkCase, ({ a, b, l }) => {
      if (l.straight) return true;
      const p = linkPoints(l, a, b);
      return p.every((q, i) => i === 0 || Math.hypot(q.x - p[i - 1].x, q.y - p[i - 1].y) > 0.5);
    }),
    50000,
  );
});

test('G5b every link the validator accepts has at least two points (stage.drawLink reads pts[length − 2])', async () => {
  // fixed: validate.mjs rejects links to themselves and links whose ends meet; the stage also skips them
  const { validateScene } = await validator();
  const meet = scene({ z: zone(400, 250, 400, 300, 'Z'), b: box(544, 250, 'B') }, { l: link('b', 'z', { fromSide: 'r', toSide: 'r' }) });
  assert.match(validateScene(meet).errors.join('\n'), /its ends meet/);
  const self = scene({ a: box(400, 250, 'A') }, { l: link('a', 'a', { fromSide: 'l' }) });
  assert.match(validateScene(self).errors.join('\n'), /to itself/);
  run(fc.property(acceptedLink(validateScene), (sc) => linkPoints(sc.links.l, sc.nodes.a, sc.nodes.b).length >= 2), 1000);
});

test('G5c every straight link the validator accepts has two distinct points', async () => {
  // fixed: a straight link whose ends coincide is now one point, which the validator rejects
  const { validateScene } = await validator();
  const meet = scene({ z: zone(400, 250, 400, 300, 'Z'), b: box(544, 250, 'B') }, { l: link('b', 'z', { fromSide: 'r', toSide: 'r', straight: true }) });
  assert.equal(linkPoints(meet.links.l, meet.nodes.b, meet.nodes.z).length, 1);
  assert.notDeepEqual(validateScene(meet).errors, []);
  run(
    fc.property(acceptedLink(validateScene), (sc) => {
      const p = linkPoints({ ...sc.links.l, straight: true }, sc.nodes.a, sc.nodes.b);
      return !sc.links.l.straight || (p.length === 2 && (p[0].x !== p[1].x || p[0].y !== p[1].y));
    }),
    1000,
  );
});

// ── auto-routing (no sides, shifts or cells given) ───────────────────────────

/** Does an axis-aligned segment pass through the open interior of r? */
function crosses(p, q, r) {
  if (p.y === q.y) return r.y0 < p.y && p.y < r.y1 && Math.max(p.x, q.x) > r.x0 && Math.min(p.x, q.x) < r.x1;
  if (p.x === q.x) return r.x0 < p.x && p.x < r.x1 && Math.max(p.y, q.y) > r.y0 && Math.min(p.y, q.y) < r.y1;
  return false;
}
const throughEnds = (l, a, b) => {
  const p = linkPoints(l, a, b);
  return p.some((q, i) => i > 0 && (crosses(p[i - 1], q, anchorRect(a)) || crosses(p[i - 1], q, anchorRect(b))));
};
/** The real empty space between two anchor rectangles along x and along y. */
const room = (a, b) => {
  const A = anchorRect(a);
  const B = anchorRect(b);
  return { x: Math.max(B.x0 - A.x1, A.x0 - B.x1), y: Math.max(B.y0 - A.y1, A.y0 - B.y1) };
};
const linkable = fc.oneof(boxArb, logArb, panelArb);

test('G6a auto-routed links between boxes and panels with ≥ 16 px room on some axis never cross either end node', async () => {
  // the SMT proof (geometry-smt.test.mjs, S3/S4) covers the same claim for every real-valued input
  const sym = fc.oneof(boxArb, panelArb, logArb.map((n) => ({ ...n, labelAt: 'top' })));
  run(
    fc.property(sym, sym, (a, b) => {
      const r = room(a, b);
      if (r.x < 16 && r.y < 16) return true;
      return !throughEnds(link('a', 'b'), a, b);
    }),
  );
});

/** Does the segment pass through r shrunk by 1 px (the validator’s "runs through" test, exactly)? */
function crossesInset(p, q, r) {
  const R = { x0: r.x0 + 1, x1: r.x1 - 1, y0: r.y0 + 1, y1: r.y1 - 1 };
  if (Math.abs(p.y - q.y) < 1e-9) return R.y0 < p.y && p.y < R.y1 && Math.max(p.x, q.x) > R.x0 && Math.min(p.x, q.x) < R.x1;
  if (Math.abs(p.x - q.x) < 1e-9) return R.x0 < p.x && p.x < R.x1 && Math.max(p.y, q.y) > R.y0 && Math.min(p.y, q.y) < R.y1;
  return false;
}

test('G6b an elbow link the validator accepts that runs through any box, panel or log, its own ends included, gets a "runs through" warning', async () => {
  // fixed: validate.mjs now warns for every segment through a node's anchor rectangle (sampled every 2 %)
  const { validateScene } = await validator();
  const g6b = scene({ a: panel(30, 68, 'a', [], { w: 60 }), b: log(160, 15, 'aaa', { from: 1, to: 1, slots: 4, offsets: false }) }, { l: link('a', 'b') });
  const g6c = scene({ a: box(79, 141, 'a'), b: panel(30, 190, 'a', [], { w: 60 }) }, { l: link('a', 'b') });
  for (const sc of [g6b, g6c]) {
    const r = validateScene(sc);
    assert.deepEqual(r.errors, []);
    assert.match(r.warnings.join('\n'), /runs through "a" \(one of its own ends/);
  }
  let warned = 0;
  run(
    fc.property(fc.array(linkable, { minLength: 2, maxLength: 3 }), linkOpts, (ns, o) => {
      const nodes = Object.fromEntries(ns.map((n, i) => [`n${i}`, n]));
      const sc = scene(nodes, { l: link('n0', 'n1', { ...o, straight: false }) });
      const r = validateScene(sc);
      if (r.errors.length) return true;
      const p = linkPoints(sc.links.l, nodes.n0, nodes.n1);
      const hit = Object.keys(nodes).filter((id) => p.some((q, i) => i > 0 && crossesInset(p[i - 1], q, anchorRect(nodes[id]))));
      if (hit.length) warned++;
      return hit.every((id) => r.warnings.some((w) => w.includes(`runs through "${id}"`)));
    }),
    10000,
  );
  assert.ok(warned > 200, `${warned} crossing links checked`);
});

// ── mark tiers ───────────────────────────────────────────────────────────────

/** Every list of up to `k` marks on one log (offsets 0…slots, label lengths 1…maxLen, sides). */
function* markLists(k, slots, maxLen, sides) {
  const one = [];
  for (let at = 0; at <= slots; at++) for (let len = 1; len <= maxLen; len++) for (const side of sides) one.push({ at, len, side });
  function* rec(prefix) {
    yield prefix;
    if (prefix.length === k) return;
    for (const m of one) yield* rec([...prefix, m]);
  }
  yield* rec([]);
}
const logWith = (list, slots) => log(400, 250, 'p', { slots, to: slots, marks: list.map((m) => mark(m.at, 'x'.repeat(m.len), 'slate', m.side)) });
/** Label extents [x − w/2, x + w/2] of the marks in tier t on side s. */
function labelsOn(n, tiers, t, s) {
  return n.marks
    .map((m, i) => ({ m, i }))
    .filter(({ m, i }) => tiers[i] === t && (m.side === 'bottom' ? 'bottom' : 'top') === s)
    .map(({ m }) => ({ x: cellX(n, m.at), half: textW(m.label, 10) / 2 }));
}
const clash = (list) => list.some((p, i) => list.some((q, j) => j > i && Math.abs(p.x - q.x) < p.half + q.half));

test('G7a markTiers: tier-0 mark labels on one side never overlap (exhaustive: ≤ 3 marks, 5 slots, labels 1–8 chars, both sides)', () => {
  let cases = 0;
  for (const list of markLists(3, 5, 8, ['top', 'bottom'])) {
    const n = logWith(list, 5);
    const tiers = markTiers(n);
    for (const s of ['top', 'bottom']) assert.ok(!clash(labelsOn(n, tiers, 0, s)), JSON.stringify(list));
    cases++;
  }
  assert.equal(cases, 1 + 96 + 96 ** 2 + 96 ** 3);
});

test('G7b markTiers: mark labels on the same tier and side never overlap, whatever the tier (exhaustive: ≤ 3 marks, 6 slots, labels 1–8 chars, top)', () => {
  // fixed: markTiers now gives each mark the lowest tier that is free (it had only tiers 0 and 1)
  for (const list of markLists(3, 6, 8, ['top'])) {
    const n = logWith(list, 6);
    const tiers = markTiers(n);
    for (let t = 0; t <= Math.max(0, ...tiers); t++) assert.ok(!clash(labelsOn(n, tiers, t, 'top')), JSON.stringify(list));
  }
  const n = log(400, 250, 'p', { to: 3, marks: [mark(0, 'x'), mark(0, 'x'), mark(0, 'x')] });
  assert.deepEqual(markTiers(n), [0, 1, 2]);
});

test('G7c markTiers returns one tier per mark: a whole number, and only as high as the marks crowding it', () => {
  // was "0 or 1": with two tiers a third mark at the same offset overlapped (G7b); tiers are now unbounded
  run(fc.property(logArb, (n) => {
    const t = markTiers(n);
    return t.length === (n.marks ?? []).length && t.every((x) => Number.isInteger(x) && x >= 0 && x < t.length);
  }));
});

test('G8 cellX: cell `from + i` starts i cells right of the log’s left edge (offset arithmetic is exact for integers)', () => {
  run(fc.property(logArb, fc.nat(12), (n, i) => cellX(n, (n.from ?? 0) + i) === rectOf(n).x0 + i * CELL));
});
