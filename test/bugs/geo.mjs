// Small geometry helpers for test/bugs: segment–rectangle tests and an SVG text model.

import { textW } from '../../engine/geometry.js';

/** True when the segment p→q passes through the open interior of r (shrunk by `inset`). */
export function segHitsRect(p, q, r, inset = 0.5) {
  const x0 = r.x0 + inset;
  const x1 = r.x1 - inset;
  const y0 = r.y0 + inset;
  const y1 = r.y1 - inset;
  if (x0 >= x1 || y0 >= y1) return false;
  // Liang–Barsky clipping
  let t0 = 0;
  let t1 = 1;
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  for (const [pp, qq] of [
    [-dx, p.x - x0],
    [dx, x1 - p.x],
    [-dy, p.y - y0],
    [dy, y1 - p.y],
  ]) {
    if (pp === 0) {
      if (qq <= 0) return false;
    } else {
      const t = qq / pp;
      if (pp < 0) t0 = Math.max(t0, t);
      else t1 = Math.min(t1, t);
    }
  }
  return t0 < t1 || (t0 === t1 && dx === 0 && dy === 0);
}

export const polyHitsRect = (pts, r, inset) => pts.slice(1).some((q, i) => segHitsRect(pts[i], q, r, inset));

const unesc = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');

/** Font sizes from styles.css for the diagram's text classes (the monospace model textW uses). */
export const FONT = { log__label: 11.5, log__sub: 10, log__more: 14, log__off: 9, cell__key: 11, box__label: 13, box__sub: 10.5 };

/** Horizontal extents of the <text> elements in a node's SVG, in the node's own coordinates. */
export function textExtents(svg) {
  const out = [];
  for (const m of svg.matchAll(/<text class="([\w-]+)" x="([-\d.e]+)" y="([-\d.e]+)"(?: text-anchor="(\w+)")?[^>]*>([^<]*)<\/text>/g)) {
    const [, cls, x, , anchor = 'start', content] = m;
    const w = textW(unesc(content), FONT[cls] ?? 12);
    const xx = +x;
    const [a, b] = anchor === 'end' ? [xx - w, xx] : anchor === 'middle' ? [xx - w / 2, xx + w / 2] : [xx, xx + w];
    out.push({ cls, x0: a, x1: b, text: unesc(content) });
  }
  return out;
}

/** The point a fraction t along a polyline, and the index of the segment it is on. */
export function along(pts, t) {
  const segs = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y));
  let left = segs.reduce((a, b) => a + b, 0) * t;
  for (let i = 0; i < segs.length; i++) {
    if (left <= segs[i] || i === segs.length - 1) {
      const k = segs[i] ? left / segs[i] : 0;
      return { x: pts[i].x + (pts[i + 1].x - pts[i].x) * k, y: pts[i].y + (pts[i + 1].y - pts[i].y) * k, seg: i };
    }
    left -= segs[i];
  }
  return { ...pts[0], seg: 0 };
}

export const rectsOverlap = (a, b, gap = 0) => a.x0 < b.x1 + gap && b.x0 < a.x1 + gap && a.y0 < b.y1 + gap && b.y0 < a.y1 + gap;
