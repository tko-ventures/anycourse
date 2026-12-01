// Shared fast-check arbitraries for the engine's data: nodes, links, scenes.
// Built with the same kit.js builders lessons use, so generated data is the
// data the engine really sees. Keep generators honest: they should cover the
// whole documented input space (docs/AUTHORING.md), edge cases included.

import fc from 'fast-check';
import { box, log, zone, panel, note, link, tag, mark, scene } from '../engine/kit.js';
import { TONES } from '../engine/pedagogy.js';
import { glyphs } from '../engine/icons.js';

export { fc };

export const tone = fc.constantFrom(...TONES);
export const coord = fc.integer({ min: 0, max: 800 });
export const ycoord = fc.integer({ min: 0, max: 500 });
/** Short label-ish text, including empty strings, unicode and HTML-special characters. */
export const text = (max = 24) => fc.string({ minLength: 0, maxLength: max, unit: fc.constantFrom(...'abcxyzAB 019-_.<>&"’→∅') });
export const label = (max = 18) => text(max).filter((s) => s.trim().length > 0);

export const tagArb = fc.record({ text: label(14), tone }).map((t) => tag(t.text, t.tone));

export const boxArb = fc
  .record({
    x: coord,
    y: ycoord,
    label: label(),
    icon: fc.option(fc.constantFrom(...Object.keys(glyphs)), { nil: undefined }),
    sub: fc.option(label(20), { nil: undefined }),
    tags: fc.option(fc.array(tagArb, { maxLength: 3 }), { nil: undefined }),
    load: fc.option(fc.double({ min: 0, max: 1, noNaN: true }), { nil: undefined }),
    state: fc.option(fc.constantFrom('down', 'dim', 'hot'), { nil: undefined }),
    tone: fc.option(tone, { nil: undefined }),
  })
  .map(({ x, y, label: l, ...o }) => box(x, y, l, strip(o)));

export const logArb = fc
  .record({
    x: coord,
    y: ycoord,
    label: text(12),
    from: fc.integer({ min: 0, max: 40 }),
    slots: fc.integer({ min: 1, max: 12 }),
    fill: fc.double({ min: 0, max: 1, noNaN: true }),
    sub: fc.option(label(16), { nil: undefined }),
    labelAt: fc.option(fc.constantFrom('left', 'top'), { nil: undefined }),
    offsets: fc.option(fc.constant(false), { nil: undefined }),
    badge: fc.option(fc.record({ text: label(14), tone }), { nil: undefined }),
    nMarks: fc.integer({ min: 0, max: 4 }),
    markSeed: fc.array(fc.record({ at: fc.double({ min: 0, max: 1, noNaN: true }), label: label(10), side: fc.constantFrom('top', 'bottom') }), { maxLength: 4 }),
  })
  .map(({ x, y, label: l, from, slots, fill, markSeed, nMarks, ...o }) => {
    const to = from + Math.round(fill * slots);
    const marks = markSeed.slice(0, nMarks).map((m) => mark(from + Math.round(m.at * slots), m.label, 'slate', m.side));
    return log(x, y, l, strip({ from, to, slots, marks, ...o }));
  });

export const zoneArb = fc
  .record({ x: coord, y: ycoord, w: fc.integer({ min: 40, max: 600 }), h: fc.integer({ min: 40, max: 400 }), label: label(), sub: fc.option(label(12), { nil: undefined }) })
  .map(({ x, y, w, h, label: l, ...o }) => zone(x, y, w, h, l, strip(o)));

export const panelArb = fc
  .record({ x: coord, y: ycoord, title: label(30), lines: fc.array(text(34), { maxLength: 6 }), w: fc.option(fc.integer({ min: 60, max: 400 }), { nil: undefined }) })
  .map(({ x, y, title, lines, ...o }) => panel(x, y, title, lines, strip(o)));

export const noteArb = fc
  .record({ x: coord, y: ycoord, text: fc.oneof(label(30), fc.array(label(30), { minLength: 1, maxLength: 4 })) })
  .map(({ x, y, text: t }) => note(x, y, t));

export const nodeArb = fc.oneof(boxArb, logArb, zoneArb, panelArb, noteArb);
/** Nodes links can attach to (zones too, which the engine allows). */
export const linkableArb = fc.oneof(boxArb, logArb, zoneArb, panelArb);

export const linkOpts = fc.record(
  {
    fromSide: fc.constantFrom('l', 'r', 't', 'b'),
    toSide: fc.constantFrom('l', 'r', 't', 'b'),
    fromShift: fc.integer({ min: -30, max: 30 }),
    toShift: fc.integer({ min: -30, max: 30 }),
    mid: fc.double({ min: 0, max: 1, noNaN: true }),
    straight: fc.boolean(),
    label: label(14),
    labelAt: fc.double({ min: 0, max: 1, noNaN: true }),
    heads: fc.constantFrom('end', 'both', 'none'),
    style: fc.constantFrom('solid', 'dashed', 'off', 'fail'),
  },
  { requiredKeys: [] },
);

/** Two nodes and a link between them, as { a, b, l } with ids 'a' and 'b'. */
export const linkCase = fc.record({ a: linkableArb, b: linkableArb, opts: linkOpts }).map(({ a, b, opts }) => ({ a, b, l: link('a', 'b', opts) }));

export const sceneArb = fc
  .array(nodeArb, { minLength: 1, maxLength: 8 })
  .chain((nodes) => {
    const ids = nodes.map((_, i) => `n${i}`);
    const pair = fc.tuple(fc.constantFrom(...ids), fc.constantFrom(...ids), linkOpts);
    return fc.array(pair, { maxLength: 6 }).map((links) =>
      scene(
        Object.fromEntries(nodes.map((n, i) => [ids[i], n])),
        Object.fromEntries(links.map(([f, t, o], i) => [`l${i}`, link(f, t, o)])),
      ),
    );
  });

function strip(o) {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
}
