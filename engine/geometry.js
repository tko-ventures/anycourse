// Sizes and bounding boxes for diagram nodes. No DOM here: the stage (browser)
// and the validator (node) both use it, so what is checked is what is drawn.

export const CANVAS = { w: 800, h: 500 };
export const CELL = 30;

// The diagram is set in a monospace face, so text width is predictable: 0.6022 em a
// character as measured, and about 1.02 em for East Asian wide characters.
const WIDE = /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]/u;
const EMOJI = /\p{Extended_Pictographic}/u;
export const textW = (s, px = 12) => [...String(s ?? '')].reduce((w, c) => w + (EMOJI.test(c) ? 1.3 : WIDE.test(c) ? 1.02 : 0.6022), 0) * px;

/** A zone's label is drawn upper-case at 10.5 px with 0.06 em letter spacing (styles.css .zone__label). */
export const zoneLabelW = (label) => {
  const u = String(label ?? '').toUpperCase();
  return textW(u, 10.5) + [...u].length * 0.06 * 10.5 + 1; // +1: the browser rounds the spacing up
};

const lines = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);

export function tagsWidth(tags = []) {
  return tags.reduce((w, t) => w + textW(t.text, 10.5) + 16, 0) + Math.max(0, tags.length - 1) * 5;
}

/** The core rectangle of a node (what links attach to), as width and height. */
export function size(n) {
  switch (n.type) {
    case 'box': {
      const text = Math.max(textW(n.label, 13), textW(n.sub, 10.5));
      const w = n.w ?? Math.max(112, Math.ceil(text + (n.icon ? 50 : 28)));
      return { w, h: n.h ?? (n.sub ? 56 : 46) };
    }
    case 'log':
      return { w: (n.slots ?? 8) * CELL, h: CELL };
    case 'zone':
      return { w: n.w, h: n.h };
    case 'panel': {
      const body = lines(n.lines);
      const longest = Math.max(textW(n.title, 11.5), ...body.map((l) => textW(l, 11)));
      return { w: n.w ?? Math.max(180, Math.ceil(longest + 28)), h: 36 + body.length * 17 + 8 };
    }
    case 'note': {
      const body = lines(n.text);
      return { w: Math.max(...body.map((l) => textW(l, 11.5)), 10), h: body.length * 16 };
    }
    default:
      return { w: 0, h: 0 };
  }
}

/** Core rectangle in canvas coordinates. */
export function rectOf(n) {
  const { w, h } = size(n);
  return { x0: n.x - w / 2, y0: n.y - h / 2, x1: n.x + w / 2, y1: n.y + h / 2 };
}

/** x of the left edge of the cell holding `offset` in a log. */
export function cellX(n, offset) {
  const { w } = size(n);
  return n.x - w / 2 + (offset - (n.from ?? 0)) * CELL;
}

/** Which tier each mark sits on (0 nearest the log), so labels on one side never collide. */
export function markTiers(n) {
  const tiers = [];
  const placed = { top: [], bottom: [] };
  for (const m of n.marks ?? []) {
    const side = m.side === 'bottom' ? 'bottom' : 'top';
    const x = cellX(n, m.at);
    const half = textW(m.label, 10) / 2 + 5;
    let tier = 0;
    while (placed[side].some((p) => p.tier === tier && Math.abs(p.x - x) < p.half + half)) tier++;
    placed[side].push({ x, half, tier });
    tiers.push(tier);
  }
  return tiers;
}

/** Everything a node draws, labels and tags included. Used for framing and overlap checks. */
export function bbox(n) {
  const r = rectOf(n);
  const cells = rectOf(n); // a log's cells, before labels widen r
  if (n.type === 'box') {
    if (n.state === 'down') {
      // the ✕ badge: a circle of radius 9 centred 2 px inside the top-right corner
      r.x1 += 7;
      r.y0 -= 7;
    }
    const tw = tagsWidth(n.tags);
    if (tw) {
      r.y1 += 26;
      r.x0 = Math.min(r.x0, n.x - tw / 2);
      r.x1 = Math.max(r.x1, n.x + tw / 2);
    }
  } else if (n.type === 'log') {
    const labelW = Math.max(textW(n.label, 11.5), textW(n.sub, 10));
    if ((n.from ?? 0) > 0) r.x0 -= 14; // the "…" that stands for trimmed records
    if (n.labelAt === 'top') {
      r.y0 -= n.sub ? 30 : 18;
      r.x1 = Math.max(r.x1, cells.x0 + labelW); // the top label starts at the first cell
    } else if (labelW) r.x0 -= labelW + 12;
    if (n.marks?.length) {
      // mark ticks reach 3 px past the cells
      r.y0 = Math.min(r.y0, n.y - CELL / 2 - 3);
      r.y1 = Math.max(r.y1, n.y + CELL / 2 + 3);
    }
    if (n.offsets !== false) r.y1 += 14;
    if (n.badge) r.x1 += textW(n.badge.text, 10.5) + 24;
    const tiers = markTiers(n);
    (n.marks ?? []).forEach((m, i) => {
      const half = textW(m.label, 10) / 2;
      const x = cellX(n, m.at);
      r.x0 = Math.min(r.x0, x - half);
      r.x1 = Math.max(r.x1, x + half);
      const reach = 18 + tiers[i] * 13;
      if (m.side === 'bottom') r.y1 = Math.max(r.y1, n.y + CELL / 2 + (n.offsets !== false ? 14 : 0) + reach);
      else r.y0 = Math.min(r.y0, n.y - CELL / 2 - reach - (n.labelAt === 'top' ? (n.sub ? 30 : 18) : 0));
    });
  }
  return r;
}

export const overlaps = (a, b, gap = 0) => a.x0 < b.x1 + gap && b.x0 < a.x1 + gap && a.y0 < b.y1 + gap && b.y0 < a.y1 + gap;
export const contains = (outer, inner) => outer.x0 <= inner.x0 && outer.y0 <= inner.y0 && outer.x1 >= inner.x1 && outer.y1 >= inner.y1;

/** Width a log's label takes up to the left of its cells (0 when the label sits on top). */
export function logLabelPad(n) {
  if (n.type !== 'log' || n.labelAt === 'top') return 0;
  const labelW = Math.max(textW(n.label, 11.5), textW(n.sub, 10));
  return (labelW ? labelW + 12 : 0) + ((n.from ?? 0) > 0 ? 14 : 0);
}

/** The rectangle links attach to: the core, plus a log's label so arrows stop in front of its name. */
export function anchorRect(n) {
  const r = rectOf(n);
  r.x0 -= logLabelPad(n);
  return r;
}

/** Point on one side of a node's anchor rectangle; `shift` slides it along that side. */
function sidePoint(n, side, shift = 0) {
  const r = anchorRect(n);
  if (side === 'l') return { x: r.x0, y: n.y + shift };
  if (side === 'r') return { x: r.x1, y: n.y + shift };
  if (side === 't') return { x: n.x + shift, y: r.y0 };
  return { x: n.x + shift, y: r.y1 };
}

/**
 * The corner points of a link between two nodes: straight when the ends line up,
 * otherwise an elbow. Sides are picked from where the nodes sit unless given.
 */
export function linkPoints(link, a, b) {
  const ra = anchorRect(a);
  const rb = anchorRect(b);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const gapX = Math.abs(dx) - (ra.x1 - ra.x0 + rb.x1 - rb.x0) / 2;
  const gapY = Math.abs(dy) - (ra.y1 - ra.y0 + rb.y1 - rb.y0) / 2;
  // Leave sideways when the nodes are further apart across than down, unless there is no room to.
  let horizontal = Math.abs(dx) >= Math.abs(dy) ? gapX >= 16 || gapY < 16 : !(gapY >= 16 || gapX < 16);
  if (link.fromCell != null || link.toCell != null) horizontal = false;
  const fromSide = link.fromSide ?? (horizontal ? (dx >= 0 ? 'r' : 'l') : dy >= 0 ? 'b' : 't');
  const toSide = link.toSide ?? (horizontal ? (dx >= 0 ? 'l' : 'r') : dy >= 0 ? 't' : 'b');

  let fromShift = link.fromShift ?? 0;
  let toShift = link.toShift ?? 0;
  if (link.fromCell != null) fromShift = cellX(a, link.fromCell) + CELL / 2 - a.x;
  if (link.toCell != null) toShift = cellX(b, link.toCell) + CELL / 2 - b.x;

  const p0 = sidePoint(a, fromSide, fromShift);
  const p1 = sidePoint(b, toSide, toShift);
  if (link.straight) return p0.x === p1.x && p0.y === p1.y ? [p0] : [p0, p1];

  const fh = fromSide === 'l' || fromSide === 'r';
  const th = toSide === 'l' || toSide === 'r';
  const mid = link.mid ?? 0.5;
  let pts;
  if (fh && th) {
    const mx = p0.x + (p1.x - p0.x) * mid;
    pts = [p0, { x: mx, y: p0.y }, { x: mx, y: p1.y }, p1];
  } else if (!fh && !th) {
    const my = p0.y + (p1.y - p0.y) * mid;
    pts = [p0, { x: p0.x, y: my }, { x: p1.x, y: my }, p1];
  } else if (fh) {
    pts = [p0, { x: p1.x, y: p0.y }, p1];
  } else {
    pts = [p0, { x: p0.x, y: p1.y }, p1];
  }
  // drop corners that turned out to be no corner at all (an end can land up to 0.5 px short: INVARIANTS.md G3c)
  return pts.filter((p, i) => i === 0 || Math.abs(p.x - pts[i - 1].x) > 0.5 || Math.abs(p.y - pts[i - 1].y) > 0.5);
}

/** The point a fraction `t` of the way along a polyline. */
export function along(pts, t) {
  const segs = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y));
  let left = segs.reduce((a, b) => a + b, 0) * t;
  for (let i = 0; i < segs.length; i++) {
    if (left <= segs[i] || i === segs.length - 1) {
      const k = segs[i] ? left / segs[i] : 0;
      return { x: pts[i].x + (pts[i + 1].x - pts[i].x) * k, y: pts[i].y + (pts[i + 1].y - pts[i].y) * k };
    }
    left -= segs[i];
  }
  return pts[0];
}

/** Where a link's label pill is drawn (see drawLink): above a level stretch, on the line otherwise. */
export function linkLabelRect(l, pts) {
  const t = l.labelAt ?? 0.5;
  const mid = along(pts, t);
  const near = along(pts, Math.min(1, t + 0.02));
  const level = Math.abs(near.y - mid.y) < 0.5;
  const w = textW(l.label, 10.5) + 12;
  const y = mid.y + (level ? -12 : 0);
  return { x0: mid.x - w / 2, y0: y - 9, x1: mid.x + w / 2, y1: y + 9, level, mid };
}

/**
 * The sideways span, in diagram units, of what changed from scene `a` to scene `b`
 * (`a` null: everything in `b`): nodes that are new or differ, and links that are new,
 * differ or are routed differently; if none, the links of flows that move differently.
 * Null when nothing changed. A narrow screen pans the diagram to it.
 */
export function changedSpan(a, b) {
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  const take = (lo, hi, top = Infinity, bottom = -Infinity) => ((x0 = Math.min(x0, lo)), (x1 = Math.max(x1, hi)), (y0 = Math.min(y0, top)), (y1 = Math.max(y1, bottom)));
  const same = (p, q) => p === q || (p != null && q != null && JSON.stringify(p) === JSON.stringify(q));
  const route = (sc, l) => (sc && l && sc.nodes?.[l.from] && sc.nodes?.[l.to] ? linkPoints(l, sc.nodes[l.from], sc.nodes[l.to]) : null);
  const span = (pts) => pts?.length && take(Math.min(...pts.map((p) => p.x)), Math.max(...pts.map((p) => p.x)), Math.min(...pts.map((p) => p.y)), Math.max(...pts.map((p) => p.y)));
  for (const [id, n] of Object.entries(b.nodes ?? {})) {
    if (same(a?.nodes?.[id], n)) continue;
    const r = bbox(n);
    take(r.x0, r.x1, r.y0, r.y1);
  }
  for (const [id, l] of Object.entries(b.links ?? {})) {
    const pts = route(b, l);
    const was = a?.links?.[id];
    if (!same(was, l) || !same(route(a, was), pts)) span(pts);
  }
  if (x0 > x1 && a) {
    const before = new Set((a.flows ?? []).map((f) => JSON.stringify(f)));
    for (const f of b.flows ?? []) {
      if (before.has(JSON.stringify(f))) continue;
      for (const ref of [f.path ?? [], ...(f.paths ?? []).map((p) => (Array.isArray(p) ? p : (p.path ?? [])))].flat()) span(route(b, b.links?.[ref.replace(/^-/, '')]));
    }
  }
  return x0 <= x1 ? { x0, x1, y0, y1 } : null;
}
