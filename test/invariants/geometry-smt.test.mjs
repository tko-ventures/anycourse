// SMT proofs (Z3) about engine/geometry.js. Each proof is about a MODEL of the code,
// written once below over an arithmetic interface and run two ways:
//   - with Z3 terms over the reals, to prove a claim for every input (unsat of its negation);
//   - with plain JS numbers, checked by fast-check against the real function, so the
//     model is known to compute what the code computes (up to floating point).
// The reals are not IEEE doubles: a proof here says nothing about rounding in the last bit.

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { init } from 'z3-solver';
import { fc, boxArb, logArb, panelArb, zoneArb } from '../arb.mjs';
import { size, anchorRect, logLabelPad, linkPoints, overlaps, contains } from '../../engine/geometry.js';
import { link } from '../../engine/kit.js';

const { Context, em } = await init();
const Z = Context('main');
after(() => em.PThread.terminateAllThreads());

// ── the arithmetic interface ─────────────────────────────────────────────────

const JS = {
  num: (k) => k,
  add: (a, b) => a + b,
  sub: (a, b) => a - b,
  mul: (a, b) => a * b,
  half: (a) => a / 2,
  abs: (a) => Math.abs(a),
  ge: (a, b) => a >= b,
  gt: (a, b) => a > b,
  lt: (a, b) => a < b,
  le: (a, b) => a <= b,
  eq: (a, b) => a === b,
  and: (...x) => x.every(Boolean),
  or: (...x) => x.some(Boolean),
  not: (a) => !a,
  ite: (c, a, b) => (c ? a : b),
};
const lift = (k) => (typeof k === 'number' ? Z.Real.val(k) : k);
const SMT = {
  num: (k) => Z.Real.val(k),
  add: (a, b) => lift(a).add(lift(b)),
  sub: (a, b) => lift(a).sub(lift(b)),
  mul: (a, b) => lift(a).mul(lift(b)),
  half: (a) => lift(a).div(2),
  abs: (a) => Z.If(lift(a).ge(0), lift(a), lift(a).neg()),
  ge: (a, b) => lift(a).ge(lift(b)),
  gt: (a, b) => lift(a).gt(lift(b)),
  lt: (a, b) => lift(a).lt(lift(b)),
  le: (a, b) => lift(a).le(lift(b)),
  eq: (a, b) => lift(a).eq(lift(b)),
  and: (...x) => Z.And(...x),
  or: (...x) => Z.Or(...x),
  not: (a) => Z.Not(a),
  ite: (c, a, b) => Z.If(c, lift(a), lift(b)),
};

// ── the models ───────────────────────────────────────────────────────────────

/** overlaps(a, b, gap) and contains(outer, inner), as in geometry.js. */
const mOverlaps = (O, a, b, g) => O.and(O.lt(a.x0, O.add(b.x1, g)), O.lt(b.x0, O.add(a.x1, g)), O.lt(a.y0, O.add(b.y1, g)), O.lt(b.y0, O.add(a.y1, g)));
const mContains = (O, o, i) => O.and(O.le(o.x0, i.x0), O.le(o.y0, i.y0), O.ge(o.x1, i.x1), O.ge(o.y1, i.y1));

/**
 * linkPoints for a link with no sides, cells or `straight` given (auto-routing), before
 * its last line drops near-duplicate corners. A node is { x, y, w, h, pad }: the core
 * rectangle w × h centred on (x, y), and the anchor rectangle that extends it `pad`
 * to the left (logLabelPad). s0, s1 are fromShift, toShift; mid is `mid`.
 */
function mRoute(O, a, b, s0, s1, mid) {
  const anchor = (n) => ({ x0: O.sub(O.sub(n.x, O.half(n.w)), n.pad), x1: O.add(n.x, O.half(n.w)), y0: O.sub(n.y, O.half(n.h)), y1: O.add(n.y, O.half(n.h)) });
  const A = anchor(a);
  const B = anchor(b);
  const dx = O.sub(b.x, a.x);
  const dy = O.sub(b.y, a.y);
  const gapX = O.sub(O.abs(dx), O.half(O.add(O.sub(A.x1, A.x0), O.sub(B.x1, B.x0))));
  const gapY = O.sub(O.abs(dy), O.half(O.add(O.sub(A.y1, A.y0), O.sub(B.y1, B.y0))));
  const h = O.ite(O.ge(O.abs(dx), O.abs(dy)), O.or(O.ge(gapX, 16), O.lt(gapY, 16)), O.not(O.or(O.ge(gapY, 16), O.lt(gapX, 16))));
  const right = O.ge(dx, 0);
  const down = O.ge(dy, 0);
  const p0 = { x: O.ite(h, O.ite(right, A.x1, A.x0), O.add(a.x, s0)), y: O.ite(h, O.add(a.y, s0), O.ite(down, A.y1, A.y0)) };
  const p1 = { x: O.ite(h, O.ite(right, B.x0, B.x1), O.add(b.x, s1)), y: O.ite(h, O.add(b.y, s1), O.ite(down, B.y0, B.y1)) };
  const mx = O.add(p0.x, O.mul(O.sub(p1.x, p0.x), mid));
  const my = O.add(p0.y, O.mul(O.sub(p1.y, p0.y), mid));
  const c1 = { x: O.ite(h, mx, p0.x), y: O.ite(h, p0.y, my) };
  const c2 = { x: O.ite(h, mx, p1.x), y: O.ite(h, p1.y, my) };
  // the empty space the chosen direction runs through, from the source's side to the target's
  const facing = O.ite(h, O.ite(right, O.sub(B.x0, A.x1), O.sub(A.x0, B.x1)), O.ite(down, O.sub(B.y0, A.y1), O.sub(A.y0, B.y1)));
  return { A, B, h, facing, gapX, gapY, pts: [p0, c1, c2, p1] };
}

/** Does the axis-aligned segment p→q pass through the open interior of r? */
function mCrosses(O, p, q, r) {
  const max = (u, v) => O.ite(O.ge(u, v), u, v);
  const min = (u, v) => O.ite(O.le(u, v), u, v);
  return O.or(
    O.and(O.eq(p.y, q.y), O.lt(r.y0, p.y), O.lt(p.y, r.y1), O.gt(max(p.x, q.x), r.x0), O.lt(min(p.x, q.x), r.x1)),
    O.and(O.eq(p.x, q.x), O.lt(r.x0, p.x), O.lt(p.x, r.x1), O.gt(max(p.y, q.y), r.y0), O.lt(min(p.y, q.y), r.y1)),
  );
}
const mThroughEnds = (O, m) => O.or(...[1, 2, 3].flatMap((i) => [mCrosses(O, m.pts[i - 1], m.pts[i], m.A), mCrosses(O, m.pts[i - 1], m.pts[i], m.B)]));

// ── Z3 helpers ───────────────────────────────────────────────────────────────

const R = (name) => Z.Real.const(name);
const zRect = (p) => ({ x0: R(`${p}x0`), y0: R(`${p}y0`), x1: R(`${p}x1`), y1: R(`${p}y1`) });
const zNode = (p) => ({ x: R(`${p}x`), y: R(`${p}y`), w: R(`${p}w`), h: R(`${p}h`), pad: R(`${p}pad`) });
const sane = (n) => Z.And(n.w.ge(0), n.h.ge(0), n.pad.ge(0));

/** Not vacuous: the premises of a proof have a model. */
async function satisfiable(given) {
  const s = new Z.Solver();
  s.add(...given);
  return (await s.check()) === 'sat';
}

/** Prove `claim` under `given`: the negation must be unsatisfiable. Returns 'proved' or the model. */
async function prove(given, claim) {
  const s = new Z.Solver();
  s.set('timeout', 20000);
  s.add(...given, Z.Not(claim));
  const r = await s.check();
  if (r === 'unsat') return 'proved';
  if (r === 'sat') return `counterexample: ${s.model().sexpr()}`;
  return r;
}

// ── S1, S2: the rectangle algebra the validator's overlap checks rest on ────

test('S1 overlaps(a, b, g) ⇔ overlaps(b, a, g) for all real rectangles and gaps (Z3)', async () => {
  const a = zRect('a');
  const b = zRect('b');
  const g = R('g');
  assert.equal(await prove([], mOverlaps(SMT, a, b, g).eq(mOverlaps(SMT, b, a, g))), 'proved');
});

test('S2 contains(a, b) and b has area ⇒ overlaps(a, b, 0); contains is transitive (Z3)', async () => {
  const [a, b, c] = ['a', 'b', 'c'].map(zRect);
  assert.equal(await prove([b.x0.lt(b.x1), b.y0.lt(b.y1)], Z.Implies(mContains(SMT, a, b), mOverlaps(SMT, a, b, 0))), 'proved');
  assert.equal(await prove([], Z.Implies(Z.And(mContains(SMT, a, b), mContains(SMT, b, c)), mContains(SMT, a, c))), 'proved');
});

test('S1/S2 model check: the rectangle models compute what overlaps() and contains() compute', () => {
  const rect = fc.record({ x0: fc.integer({ min: -50, max: 50 }), y0: fc.integer({ min: -50, max: 50 }), x1: fc.integer({ min: -50, max: 50 }), y1: fc.integer({ min: -50, max: 50 }) });
  fc.assert(
    fc.property(rect, rect, fc.integer({ min: 0, max: 8 }), (a, b, g) => mOverlaps(JS, a, b, g) === overlaps(a, b, g) && mContains(JS, a, b) === contains(a, b)),
    { numRuns: 20000 },
  );
});

// ── S3, S4: auto-routed links ────────────────────────────────────────────────

const routeInputs = () => {
  const a = zNode('a');
  const b = zNode('b');
  const [s0, s1, mid] = [R('s0'), R('s1'), R('mid')];
  return { a, b, s0, s1, mid, given: [sane(a), sane(b), mid.ge(0), mid.le(1)] };
};

test('S3 an auto-routed elbow whose chosen direction has room (facing gap ≥ 0) never enters the interior of either end node’s anchor rectangle, for any shifts and mid ∈ [0, 1] (Z3)', async () => {
  const { a, b, s0, s1, mid, given } = routeInputs();
  const m = mRoute(SMT, a, b, s0, s1, mid);
  assert.equal(await prove([...given, m.facing.ge(0)], Z.Not(mThroughEnds(SMT, m))), 'proved');
  assert.ok(await satisfiable([...given, m.facing.ge(0)]));
  assert.ok(await satisfiable([...given, mThroughEnds(SMT, m)]), 'without the premise a crossing route exists');
});

test('S4a when neither anchor extends to one side (pad = 0: boxes, panels, zones, top-labelled logs) and there are ≥ 16 px of room on some axis, auto-routing picks a direction with ≥ 16 px of room (Z3)', async () => {
  const { a, b, s0, s1, mid, given } = routeInputs();
  const m = mRoute(SMT, a, b, s0, s1, mid);
  const roomX = SMT.ite(m.B.x0.ge(m.A.x1), m.B.x0.sub(m.A.x1), m.A.x0.sub(m.B.x1));
  const roomY = SMT.ite(m.B.y0.ge(m.A.y1), m.B.y0.sub(m.A.y1), m.A.y0.sub(m.B.y1));
  const premise = [...given, a.pad.eq(0), b.pad.eq(0), Z.Or(roomX.ge(16), roomY.ge(16))];
  assert.equal(await prove(premise, m.facing.ge(16)), 'proved');
  assert.ok(await satisfiable(premise));
});

test('S4b with a log’s left label pad the same claim is false: Z3 finds a model (the concrete one is in G6b; the validator now warns about it)', async () => {
  const { a, b, s0, s1, mid, given } = routeInputs();
  const m = mRoute(SMT, a, b, s0, s1, mid);
  const roomX = SMT.ite(m.B.x0.ge(m.A.x1), m.B.x0.sub(m.A.x1), m.A.x0.sub(m.B.x1));
  const roomY = SMT.ite(m.B.y0.ge(m.A.y1), m.B.y0.sub(m.A.y1), m.A.y0.sub(m.B.y1));
  const r = await prove([...given, Z.Or(roomX.ge(16), roomY.ge(16))], m.facing.ge(0));
  assert.match(r, /^counterexample/);
});

test('S3/S4 model check: mRoute, after linkPoints’ near-duplicate filter, equals linkPoints for auto-routed links', () => {
  const node = fc.oneof(boxArb, logArb, panelArb, zoneArb);
  const opts = fc.record({ fromShift: fc.integer({ min: -30, max: 30 }), toShift: fc.integer({ min: -30, max: 30 }), mid: fc.double({ min: 0, max: 1, noNaN: true }) }, { requiredKeys: [] });
  const asModel = (n) => ({ x: n.x, y: n.y, w: size(n).w, h: size(n).h, pad: logLabelPad(n) });
  fc.assert(
    fc.property(node, node, opts, (a, b, o) => {
      const m = mRoute(JS, asModel(a), asModel(b), o.fromShift ?? 0, o.toShift ?? 0, o.mid ?? 0.5);
      const want = m.pts.filter((p, i) => i === 0 || Math.abs(p.x - m.pts[i - 1].x) > 0.5 || Math.abs(p.y - m.pts[i - 1].y) > 0.5);
      const A = anchorRect(a);
      assert.deepEqual(m.A, A);
      assert.deepEqual(linkPoints(link('a', 'b', o), a, b), want);
    }),
    { numRuns: 20000 },
  );
});
