// Bugs in diagram geometry: bounding boxes, link routing and link labels (B01–B06).
// Each property was checked against the pre-fix code by applying the ledger's mutation
// to a temp copy of the repo (engine/ + test/) and running this file there: the
// property failed on the mutant and passes on the current engine. The mutation is
// noted on each test.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fc, logArb, linkableArb, nodeArb, sceneArb, linkOpts } from '../arb.mjs';
import { link, log } from '../../engine/kit.js';
import { CANVAS, CELL, bbox, rectOf, anchorRect, logLabelPad, linkPoints, cellX, textW } from '../../engine/geometry.js';
import { Stage } from '../../engine/stage.js';
import { internals } from './harness.mjs';
import { segHitsRect, polyHitsRect, textExtents, along, rectsOverlap } from './geo.mjs';

const { drawLog, drawLink } = await internals('engine/stage.js', ['drawLog', 'drawLink']);
const RUNS = { numRuns: 400 };

const leftLabelled = logArb.filter((n) => n.labelAt !== 'top' && logLabelPad(n) > 0);

// Mutation: `if ((n.from ?? 0) > 0 && n.labelAt === 'top') r.x0 -= 14;` in bbox() → fails
// at once (shrunk: a log with from 1 and an empty label, whose "…" sits left of the bbox).
test('B01 a log’s bbox covers its "…" trim marker and left label', () => {
  fc.assert(
    fc.property(logArb, (n) => {
      const b = bbox(n);
      for (const e of textExtents(drawLog(n))) {
        if (!['log__label', 'log__sub', 'log__more'].includes(e.cls)) continue;
        if (n.labelAt === 'top' && e.cls !== 'log__more') continue; // the top label is B01b
        if (!e.text) continue; // an empty label draws nothing
        assert.ok(n.x + e.x0 >= b.x0 - 0.5, `${e.cls} "${e.text}" starts at ${n.x + e.x0}, left of bbox x0 ${b.x0}`);
      }
    }),
    RUNS,
  );
});

// Found while writing B01's property ("every element drawLog emits lies within bbox"):
// a top label wider than the cells ran past bbox().x1, so the validator's overlap and
// canvas checks missed it. Not in the ledger. Confirmed: failed on bbox() before it
// widened for top labels (shrunk: log(0,0,"aaaaa",{slots:1,labelAt:"top"})), and on the
// first fix, which measured from x0 after the 14 px "…" shift (shrunk: from 1, sub "aaaaaa").
test('B01b a top-labelled log’s label stays within its bbox', () => {
  fc.assert(
    fc.property(logArb, (n) => {
      const b = bbox(n);
      for (const e of textExtents(drawLog(n))) {
        if (!['log__label', 'log__sub'].includes(e.cls)) continue;
        assert.ok(n.x + e.x1 <= b.x1 + 0.5, `${e.cls} "${e.text}" ends at ${n.x + e.x1}, right of bbox x1 ${b.x1}`);
      }
    }),
    { numRuns: 400 },
  );
});

const b02 = fc.record({ mid: fc.double({ min: 0, max: 1, noNaN: true }), straight: fc.boolean(), fromShift: fc.integer({ min: -30, max: 30 }), toShift: fc.integer({ min: -30, max: 30 }) }, { requiredKeys: [] });

/** Does a→b, into a left-labelled log b, cross b's label? `room`: which pairs to consider. */
function b02Property(room) {
  return fc.property(linkableArb, leftLabelled, b02, (a, b, o) => {
    fc.pre(!rectsOverlap(bbox(a), bbox(b), 4) && !rectsOverlap(anchorRect(a), bbox(b), 4));
    const [ra, rb] = [anchorRect(a), anchorRect(b)];
    const gapX = Math.max(rb.x0 - ra.x1, ra.x0 - rb.x1); // the real gaps between the anchor rectangles
    const gapY = Math.max(rb.y0 - ra.y1, ra.y0 - rb.y1);
    fc.pre(room({ gapX, gapY, dx: b.x - a.x, dy: b.y - a.y }));
    const pts = linkPoints(link('a', 'b', o), a, b);
    const r = rectOf(b);
    const label = { x0: r.x0 - logLabelPad(b), y0: b.y - CELL / 2, x1: r.x0, y1: b.y + CELL / 2 };
    assert.ok(!polyHitsRect(pts, label), `link ${JSON.stringify(pts)} crosses the label ${JSON.stringify(label)}`);
  });
}

// Mutation: anchorRect() returns rectOf(n) (links attach to the cells, not the label) →
// fails: a box left of a labelled log, whose link runs into the cells through the label.
// Considered: pairs with 16 px of real room across, or further apart down than across
// with room down (where the router's choice has room; B02b is the rest).
test('B02 links into a log stop in front of its label', () => {
  fc.assert(b02Property(({ gapX, gapY, dx, dy }) => gapX >= 16 || (Math.abs(dy) > Math.abs(dx) && gapY >= 16)), RUNS);
});

// Found while writing B02: the router measures room as |dx| − (wa + wb) / 2, as if anchor
// rectangles were centred on their nodes, but a labelled log's anchor reaches left by
// its label. With room only downwards, it can pick a sideways elbow that backtracks
// through the label. Not in the ledger; open.
test('B02b links into a log avoid its label whenever there is room on either axis', { todo: 'open (new): linkPoints() gap estimate ignores the off-centre anchorRect; shrunk: box(0,54,"a") → log(246,0,"aaa",{from:1,to:1,slots:10,offsets:false}) runs through "aaa"' }, () => {
  fc.assert(b02Property(({ gapX, gapY }) => gapX >= 16 || gapY >= 16), { numRuns: 4000 });
});

// Mutation: sidePoint() uses the anchor rectangle's centre, (r.x0 + r.x1) / 2, for t/b →
// fails: toCell on a labelled log lands half a label to the left of its cell.
test('B03 link attachment points are centred on the node, not the widened rectangle', () => {
  fc.assert(
    fc.property(linkableArb, logArb, fc.double({ min: 0, max: 0.999, noNaN: true }), (a, b, f) => {
      const k = (b.from ?? 0) + Math.floor(f * (b.slots ?? 8));
      const pts = linkPoints(link('a', 'b', { toCell: k }), a, b);
      assert.ok(Math.abs(pts[pts.length - 1].x - (cellX(b, k) + CELL / 2)) <= 0.5, `toCell ${k} lands at x ${pts[pts.length - 1].x}`);
    }),
    RUNS,
  );
  fc.assert(
    fc.property(linkableArb, linkableArb, fc.constantFrom('t', 'b'), fc.integer({ min: -30, max: 30 }), (a, b, side, shift) => {
      const [p0] = linkPoints(link('a', 'b', { fromSide: side, fromShift: shift, straight: true }), a, b);
      assert.ok(Math.abs(p0.x - (a.x + shift)) <= 0.5, `side ${side} attaches at x ${p0.x}, not ${a.x + shift}`);
    }),
    RUNS,
  );
});

// Mutation: `horizontal = gapX >= gapY` (edge gaps instead of centre deltas) → fails:
// a wide log beside a box, further apart across than down, left from the top.
test('B04 the router leaves sideways when nodes are further apart across than down', () => {
  const mid = fc.option(fc.double({ min: 0, max: 1, noNaN: true }), { nil: undefined });
  fc.assert(
    fc.property(linkableArb, linkableArb, mid, (a, b, m) => {
      const ra = anchorRect(a);
      const rb = anchorRect(b);
      fc.pre(!rectsOverlap(ra, rb, 4));
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const gapX = Math.abs(dx) - (ra.x1 - ra.x0 + rb.x1 - rb.x0) / 2;
      const gapY = Math.abs(dy) - (ra.y1 - ra.y0 + rb.y1 - rb.y0) / 2;
      const pts = linkPoints(link('a', 'b', m == null ? {} : { mid: m }), a, b);
      if (Math.abs(dx) >= Math.abs(dy) && gapX >= 16 && dx !== 0) {
        // it leaves from the middle of the right (or left) side
        assert.deepEqual(pts[0], { x: dx > 0 ? ra.x1 : ra.x0, y: a.y }, `should leave from ${dx > 0 ? 'r' : 'l'}`);
      } else if (Math.abs(dy) > Math.abs(dx) && gapY >= 16) {
        assert.deepEqual(pts[0], { x: a.x, y: dy > 0 ? ra.y1 : ra.y0 }, `should leave from ${dy > 0 ? 'b' : 't'}`);
      }
    }),
    { numRuns: 1000 },
  );
});

/** What Stage.frame() sets as the viewBox, without a DOM. */
function frameOf(scenes) {
  let vb;
  Stage.prototype.frame.call({ svg: { setAttribute: (k, v) => (vb = v.split(' ').map(Number)), style: { setProperty() {} } } }, scenes);
  const [x, y, w, h] = vb;
  return { x0: x, y0: y, x1: x + w, y1: y + h, w, h };
}

// Mutations: the fallback `{ x1: 1000, y1: 560 }` → (a) fails (centre 500,280 instead of
// the canvas's); CANVAS = { w: 1000, h: 560 } → (c) fails (a valid scene frames 1000+ wide).
test('B05 the frame follows CANVAS and keeps the diagram legible', () => {
  // (a) no nodes: the view is the canvas, centred
  fc.assert(
    fc.property(fc.array(fc.constant({ nodes: {}, links: {} }), { maxLength: 3 }), (scenes) => {
      const f = frameOf(scenes);
      assert.equal((f.x0 + f.x1) / 2, CANVAS.w / 2);
      assert.equal((f.y0 + f.y1) / 2, CANVAS.h / 2);
      assert.ok(f.w >= CANVAS.w && f.h >= CANVAS.h);
    }),
  );
  // (b) every node's bbox is in view, and the view is at least 600 × 360
  fc.assert(
    fc.property(fc.array(sceneArb, { minLength: 1, maxLength: 4 }), (scenes) => {
      const f = frameOf(scenes);
      assert.ok(f.w >= 600 && f.h >= 360);
      for (const s of scenes) for (const n of Object.values(s.nodes)) {
        const b = bbox(n);
        assert.ok(b.x0 >= f.x0 && b.x1 <= f.x1 && b.y0 >= f.y0 && b.y1 <= f.y1, `${n.type} at ${n.x},${n.y} is out of view`);
      }
    }),
    { numRuns: 200 },
  );
  // (c) a scene the validator accepts (every bbox on the canvas) frames at most 875 wide:
  // at a 700 px stage the text is drawn at 80% of its size or more
  const placed = fc.array(fc.tuple(nodeArb, fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true })), { minLength: 1, maxLength: 8 });
  fc.assert(
    fc.property(placed, (list) => {
      // place each node anywhere its whole bbox fits on the canvas (drop it if it never fits)
      const nodes = list.flatMap(([n, fx, fy]) => {
        const r = bbox({ ...n, x: 0, y: 0 });
        const [lx, hx, ly, hy] = [-r.x0, CANVAS.w - r.x1, -r.y0, CANVAS.h - r.y1];
        return lx > hx || ly > hy ? [] : [{ ...n, x: lx + fx * (hx - lx), y: ly + fy * (hy - ly) }];
      });
      fc.pre(nodes.length > 0);
      const f = frameOf([{ nodes: Object.fromEntries(nodes.map((n, i) => [`n${i}`, n])) }]);
      assert.ok(700 / f.w >= 0.8, `frame is ${f.w} wide: text at ${((700 / f.w) * 100).toFixed(0)}% on a 700 px stage`);
    }),
    { numRuns: 300 },
  );
});

// Mutation: `const y = mid.y;` (label always centred on the line) → fails at once.
test('B06 link labels ride above level stretches, clear of the line', () => {
  const labelled = fc.record({ a: linkableArb, b: linkableArb, opts: linkOpts }).filter(({ opts }) => !!opts.label && opts.label.trim().length > 0);
  fc.assert(
    fc.property(labelled, ({ a, b, opts }) => {
      const l = link('a', 'b', opts);
      const pts = linkPoints(l, a, b);
      const len = pts.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - pts[i].x, p.y - pts[i].y), 0);
      fc.pre(len > 1);
      const t = l.labelAt ?? 0.5;
      const mid = along(pts, t);
      const near = along(pts, Math.min(1, t + 0.02));
      const seg = [pts[mid.seg], pts[mid.seg + 1]];
      const m = /<g class="link__label[^"]*"><rect x="([-\d.e]+)" y="([-\d.e]+)" width="([-\d.e]+)" height="([-\d.e]+)"/.exec(drawLink(l, pts));
      assert.ok(m, 'a labelled link draws a label');
      const r = { x0: +m[1], y0: +m[2], x1: +m[1] + +m[3], y1: +m[2] + +m[4] };
      // a stretch: the label point and the point 2% further on lie on the same segment, 1 px apart or more
      const stretch = near.seg === mid.seg && Math.hypot(near.x - mid.x, near.y - mid.y) >= 1;
      const flat = stretch && Math.abs(seg[0].y - seg[1].y) < 0.5;
      const upright = stretch && Math.abs(seg[0].x - seg[1].x) < 0.5;
      if (flat) assert.ok(!segHitsRect(seg[0], seg[1], r, 0) && r.y1 <= mid.y, `label ${JSON.stringify(r)} sits on the level line at y ${mid.y}`);
      if (upright) assert.ok(Math.abs((r.y0 + r.y1) / 2 - mid.y) < 0.01, 'on a vertical stretch the label is centred on the line');
      assert.ok(Math.abs(r.x1 - r.x0 - (textW(l.label, 10.5) + 12)) < 0.01);
    }),
    RUNS,
  );
});
