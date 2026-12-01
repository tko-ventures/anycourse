// The diagram: draws a scene (nodes, links) as SVG, moves between scenes when
// the step changes, and keeps packets flowing along the links.

import { CANVAS, CELL, size, rectOf, bbox, cellX, markTiers, linkPoints, textW, tagsWidth, along, linkLabelRect, changedSpan } from './geometry.js';
import { glyphAt } from './icons.js';
import { KINDS } from './kinds.js';

export { KINDS };

const NS = 'http://www.w3.org/2000/svg';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const lines = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);

const KEY_TONES = { A: 'blue', B: 'amber', C: 'green', D: 'violet', E: 'pink', F: 'teal', G: 'orange', H: 'slate' };
export const keyTone = (k) => KEY_TONES[String(k)[0]?.toUpperCase()] ?? 'slate';

function shape(kind, key) {
  if (key != null) {
    return `<rect x="-7" y="-7" width="14" height="14" rx="3.5"/><text class="pkt__key" y="3">${esc(String(key).slice(0, 2))}</text>`;
  }
  switch (KINDS[kind]?.shape) {
    case 'big':
      return '<rect x="-8" y="-8" width="16" height="16" rx="3.5"/><path class="pkt__rule" d="M-4 -3H4M-4 0H4M-4 3H4"/>';
    case 'dot':
      return '<circle r="4.5"/>';
    case 'ring':
      return '<circle class="pkt__ring" r="4.5"/>';
    case 'diamond':
      return '<rect x="-4.5" y="-4.5" width="9" height="9" rx="1.5" transform="rotate(45)"/>';
    default:
      return '<rect x="-5" y="-5" width="10" height="10" rx="2.5"/>';
  }
}

/** A small swatch of a packet kind, for the legend. */
export function swatch(kind) {
  const k = KINDS[kind];
  return `<svg class="swatch tone-${k.tone}" width="20" height="20" viewBox="-10 -10 20 20" aria-hidden="true"><g class="pkt">${shape(kind)}</g></svg>`;
}

// ── nodes ───────────────────────────────────────────────────────────────────

function drawTags(tags, y) {
  if (!tags?.length) return '';
  let x = -tagsWidth(tags) / 2;
  let s = '';
  for (const t of tags) {
    const w = textW(t.text, 10.5) + 16;
    s += `<g class="pill tone-${t.tone ?? 'slate'}"><rect x="${x}" y="${y}" width="${w}" height="18" rx="9"/><text x="${x + w / 2}" y="${y + 12.6}">${esc(t.text)}</text></g>`;
    x += w + 5;
  }
  return s;
}

function drawBox(n) {
  const { w, h } = size(n);
  const tx = n.icon ? -w / 2 + 38 : 0;
  const anchor = n.icon ? 'start' : 'middle';
  const ly = n.sub ? -2.5 : 4.5;
  let s = `<rect class="box__bg" x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="10"/>`;
  if (n.icon) s += glyphAt(n.icon, -w / 2 + 21, 0, 20);
  s += `<text class="box__label" x="${tx}" y="${ly}" text-anchor="${anchor}">${esc(n.label)}</text>`;
  if (n.sub) s += `<text class="box__sub" x="${tx}" y="${ly + 14.5}" text-anchor="${anchor}">${esc(n.sub)}</text>`;
  if (n.load != null) {
    const full = w - 20;
    const level = n.load > 0.85 ? 'bad' : n.load > 0.6 ? 'warn' : 'good';
    s += `<rect class="meter" x="${-full / 2}" y="${h / 2 - 7}" width="${full}" height="3" rx="1.5"/>`;
    s += `<rect class="meter__fill meter__fill--${level}" x="${-full / 2}" y="${h / 2 - 7}" width="${Math.max(3, full * Math.min(1, n.load))}" height="3" rx="1.5"/>`;
  }
  if (n.state === 'down') {
    s += `<g class="downmark" transform="translate(${w / 2 - 2} ${-h / 2 + 2})"><circle r="9"/><path d="M-3.5 -3.5L3.5 3.5M3.5 -3.5L-3.5 3.5"/></g>`;
  }
  return s + drawTags(n.tags, h / 2 + 7);
}

/** The state of one cell, from the `cells` map: `{ 5: 'tomb', '0-3': 'dim' }`. */
function cellState(n, offset) {
  for (const [k, v] of Object.entries(n.cells ?? {})) {
    const [a, b = a] = k.split('-').map(Number);
    if (offset >= a && offset <= b) return v;
  }
  return null;
}

const CELL_TONE = { tomb: 'slate', abort: 'red', marker: 'violet', gone: 'slate' };
const CELL_TEXT = { tomb: '∅', gone: '', marker: 'C' };

function drawLog(n, prev) {
  const { w } = size(n);
  const x0 = -w / 2;
  const y0 = -CELL / 2;
  const from = n.from ?? 0;
  const to = n.to ?? 0;
  const slots = n.slots ?? 8;
  const top = n.labelAt === 'top';
  const trimmed = from > 0;
  let s = '';

  if (top) {
    s += `<text class="log__label" x="${x0}" y="${y0 - (n.sub ? 19 : 7)}">${esc(n.label)}</text>`;
    if (n.sub) s += `<text class="log__sub" x="${x0}" y="${y0 - 6}">${esc(n.sub)}</text>`;
  } else {
    const lx = x0 - 10 - (trimmed ? 14 : 0);
    s += `<text class="log__label" x="${lx}" y="${n.sub ? -1.5 : 4}" text-anchor="end">${esc(n.label)}</text>`;
    if (n.sub) s += `<text class="log__sub" x="${lx}" y="11" text-anchor="end">${esc(n.sub)}</text>`;
  }
  if (trimmed) s += `<text class="log__more" x="${x0 - 8}" y="4" text-anchor="middle">…</text>`;

  const freshFrom = prev?.type === 'log' && (prev.from ?? 0) <= to ? (prev.to ?? 0) : Infinity;
  for (let i = 0; i < slots; i++) {
    const off = from + i;
    const x = x0 + i * CELL;
    if (off >= to) {
      s += `<rect class="cell__slot" x="${x + 2}" y="${y0 + 2}" width="${CELL - 4}" height="${CELL - 4}" rx="5"/>`;
      continue;
    }
    const key = n.keys?.[i];
    const st = cellState(n, off);
    const tone = CELL_TONE[st] ?? (key ? keyTone(key) : (n.tone ?? 'blue'));
    const text = CELL_TEXT[st] ?? (key ?? '');
    const fresh = off >= freshFrom ? ' is-new' : '';
    s += `<g class="cell tone-${tone}${st ? ` cell--${st}` : ''}${fresh}" style="--i:${Math.max(0, off - freshFrom)}">`;
    s += `<rect x="${x + 1}" y="${y0 + 1}" width="${CELL - 2}" height="${CELL - 2}" rx="5"/>`;
    if (text) s += `<text class="cell__key" x="${x + CELL / 2}" y="4">${esc(String(text).slice(0, 2))}</text>`;
    if (st === 'abort') s += `<path class="cell__strike" d="M${x + 6} ${y0 + CELL - 6}L${x + CELL - 6} ${y0 + 6}"/>`;
    s += '</g>';
    if (n.offsets !== false) s += `<text class="log__off" x="${x + CELL / 2}" y="${-y0 + 11}">${off}</text>`;
  }

  const tiers = markTiers(n);
  const topPad = top ? (n.sub ? 30 : 18) : 0;
  const botPad = n.offsets !== false ? 14 : 0;
  (n.marks ?? []).forEach((m, i) => {
    const x = x0 + (m.at - from) * CELL;
    const t = tiers[i] * 13;
    s += `<g class="mark tone-${m.tone ?? 'slate'}">`;
    s += `<path class="mark__tick" d="M${x} ${y0 - 3}V${-y0 + 3}"/>`;
    if (m.side === 'bottom') {
      const y = -y0 + botPad;
      s += `<path class="mark__stem" d="M${x} ${-y0 + 3}V${y + 5 + t}"/><text x="${x}" y="${y + 15 + t}">${esc(m.label)}</text>`;
    } else {
      const y = y0 - topPad;
      s += `<path class="mark__stem" d="M${x} ${y0 - 3}V${y - 5 - t}"/><text x="${x}" y="${y - 8 - t}">${esc(m.label)}</text>`;
    }
    s += '</g>';
  });

  if (n.badge) {
    const bw = textW(n.badge.text, 10.5) + 16;
    s += `<g class="pill tone-${n.badge.tone ?? 'slate'}"><rect x="${w / 2 + 8}" y="-9" width="${bw}" height="18" rx="9"/><text x="${w / 2 + 8 + bw / 2}" y="3.6">${esc(n.badge.text)}</text></g>`;
  }
  return s;
}

function drawZone(n) {
  const { w, h } = size(n);
  return (
    `<rect class="zone__bg" x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="14"/>` +
    `<text class="zone__label" x="${-w / 2 + 12}" y="${-h / 2 + 18}">${esc(n.label)}</text>` +
    (n.sub ? `<text class="zone__sub" x="${w / 2 - 12}" y="${-h / 2 + 18}" text-anchor="end">${esc(n.sub)}</text>` : '')
  );
}

const PANEL_LINE = { '#': 'dim', '>': 'hi', '!': 'bad', '+': 'good' };

function drawPanel(n) {
  const { w, h } = size(n);
  const x = -w / 2;
  const y = -h / 2;
  let s = `<rect class="panel__bg" x="${x}" y="${y}" width="${w}" height="${h}" rx="10"/>`;
  s += `<text class="panel__title" x="${x + 14}" y="${y + 19}">${esc(n.title)}</text>`;
  s += `<path class="panel__rule" d="M${x + 1} ${y + 29}H${x + w - 1}"/>`;
  lines(n.lines).forEach((l, i) => {
    const kind = l[1] === ' ' ? PANEL_LINE[l[0]] : null;
    const text = kind ? l.slice(2) : l;
    s += `<text class="panel__line${kind ? ` panel__line--${kind}` : ''}" x="${x + 14}" y="${y + 47 + i * 17}" xml:space="preserve">${esc(text)}</text>`;
  });
  return s;
}

function drawNote(n) {
  const body = lines(n.text);
  const y = -(body.length * 16) / 2 + 12;
  return body.map((l, i) => `<text class="note__text" y="${y + i * 16}">${esc(l)}</text>`).join('');
}

const DRAW = { box: drawBox, log: drawLog, zone: drawZone, panel: drawPanel, note: drawNote };

const nodeClass = (n) =>
  `node node--${n.type} tone-${n.tone ?? (n.type === 'note' ? 'ink' : 'slate')}${n.state ? ` is-${n.state}` : ''}${n.dashed ? ' is-dashed' : ''}`;

// ── links ───────────────────────────────────────────────────────────────────

/** A polyline with rounded corners, as path data. */
function roundedPath(pts, r = 9) {
  let d = `M${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i];
    const a = pts[i - 1];
    const b = pts[i + 1];
    const la = Math.hypot(p.x - a.x, p.y - a.y);
    const lb = Math.hypot(b.x - p.x, b.y - p.y);
    const k = Math.min(r, la / 2, lb / 2);
    const p1 = { x: p.x + ((a.x - p.x) / la) * k, y: p.y + ((a.y - p.y) / la) * k };
    const p2 = { x: p.x + ((b.x - p.x) / lb) * k, y: p.y + ((b.y - p.y) / lb) * k };
    d += `L${p1.x} ${p1.y}Q${p.x} ${p.y} ${p2.x} ${p2.y}`;
  }
  const last = pts[pts.length - 1];
  return `${d}L${last.x} ${last.y}`;
}

function arrowHead(tip, from) {
  const a = Math.atan2(tip.y - from.y, tip.x - from.x);
  const p = (da, len) => `${tip.x - Math.cos(a + da) * len} ${tip.y - Math.sin(a + da) * len}`;
  return `<path class="link__head" d="M${tip.x} ${tip.y}L${p(0.42, 9)}L${p(-0.42, 9)}Z"/>`;
}

function drawLink(l, pts) {
  const heads = l.heads ?? 'end';
  let s = `<path class="link__line" d="${roundedPath(pts)}"/>`;
  if (heads === 'end' || heads === 'both') s += arrowHead(pts[pts.length - 1], pts[pts.length - 2]);
  if (heads === 'both') s += arrowHead(pts[0], pts[1]);
  if (l.style === 'fail') {
    const c = along(pts, 0.55);
    s += `<g class="link__x" transform="translate(${c.x} ${c.y})"><circle r="8"/><path d="M-3 -3L3 3M3 -3L-3 3"/></g>`;
  }
  if (l.label) {
    // on a level stretch the label rides above the line, clear of the packets; otherwise it sits on it
    const r = linkLabelRect(l, pts);
    s += `<g class="link__label${r.level ? ' link__label--above' : ''}"><rect x="${r.x0}" y="${r.y0}" width="${r.x1 - r.x0}" height="18" rx="5"/><text x="${r.mid.x}" y="${r.y0 + 12.6}">${esc(l.label)}</text></g>`;
  }
  return s;
}

// ── the stage ───────────────────────────────────────────────────────────────

export class Stage {
  constructor(host) {
    this.host = host;
    host.innerHTML = `<svg class="stage-svg" xmlns="${NS}" preserveAspectRatio="xMidYMid meet" role="img"><g data-layer="zones"></g><g data-layer="links"></g><g data-layer="nodes"></g><g data-layer="packets"></g></svg>`;
    this.svg = host.firstElementChild;
    this.layer = Object.fromEntries([...this.svg.children].map((g) => [g.dataset.layer, g]));
    this.nodes = new Map(); // id → { el, inner, data }
    this.linkEls = new Map(); // id → { el, path, len, data, d }
    this.flows = [];
    this.packets = [];
    this.paused = false;
    this.scene = null;
    this.reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.last = 0;
    this.raf = 0;
    this.tick = this.tick.bind(this);
    this.whole = false;
    this.focusRaf = 0;
    // on a phone the diagram may be wider than its frame (styles.css): say so, for the tools
    new ResizeObserver(() => this.syncPan()).observe(host);
    host.addEventListener('click', (e) => this.whole && this.zoomAt(e));
  }

  /** Can the diagram be panned sideways (a phone, drawn at a legible size)? Sets data-pan on the host. */
  syncPan() {
    // wider than its frame, or taller (a phone pins a short frame at the top of the screen)
    const pan = this.host.scrollWidth > this.host.clientWidth + 1 || this.host.scrollHeight > this.host.clientHeight + 1;
    if (pan !== 'pan' in this.host.dataset) this.host.toggleAttribute('data-pan', pan);
    return pan;
  }

  /** Show the whole diagram (fitted, text small) or go back to the legible, pannable view. */
  setWhole(on) {
    this.whole = on;
    this.host.classList.toggle('is-whole', on);
    if (!on) this.syncPan();
  }

  /** In the whole view, a tap zooms back in on the spot tapped. */
  zoomAt(e) {
    const r = this.svg.getBoundingClientRect();
    const f = (e.clientX - r.left) / r.width;
    const g = (e.clientY - r.top) / r.height;
    this.setWhole(false);
    this.host.scrollLeft = f * this.host.scrollWidth - this.host.clientWidth / 2;
    this.host.scrollTop = g * this.host.scrollHeight - this.host.clientHeight / 2;
  }

  /**
   * Pan the diagram, when it is wider than its frame, so that the span `spanOf()` returns
   * (in diagram units) is in view: centred if it fits, else from its left edge. Runs on
   * the next frame, when layout is due anyway, so a step change never waits for it, and
   * works the span out only when there is something to pan.
   */
  focus(spanOf, smooth) {
    cancelAnimationFrame(this.focusRaf);
    if (!this.view) return;
    this.focusRaf = requestAnimationFrame(() => {
      if (this.whole || !this.syncPan()) return;
      const box = spanOf();
      if (!box) return;
      const host = this.host;
      const k = this.svg.getBoundingClientRect().width / this.view.w;
      const x0 = (box.x0 - this.view.x) * k;
      const x1 = (box.x1 - this.view.x) * k;
      const y0 = (box.y0 - this.view.y) * k;
      const y1 = (box.y1 - this.view.y) * k;
      const pad = 16;
      const w = host.clientWidth;
      const h = host.clientHeight;
      // per axis: keep the scroll if the span is in view, else centre it if it fits, else show its start
      const along = (lo, hi, at, size, max) => (lo >= at && hi <= at + size ? at : Math.max(0, Math.min(max, hi - lo <= size - 2 * pad ? (lo + hi) / 2 - size / 2 : lo - pad)));
      const left = along(x0, x1, host.scrollLeft, w, host.scrollWidth - w);
      const top = along(y0, y1, host.scrollTop, h, host.scrollHeight - h);
      if (left === host.scrollLeft && top === host.scrollTop) return; // already in view
      host.scrollTo({ left, top, behavior: smooth && !this.reduce ? 'smooth' : 'auto' });
    });
  }

  /** Fix the view on everything the lesson will ever show, so steps don't jump about. */
  frame(scenes) {
    const r = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    for (const sc of scenes) {
      for (const n of Object.values(sc.nodes ?? {})) {
        const b = bbox(n);
        r.x0 = Math.min(r.x0, b.x0);
        r.y0 = Math.min(r.y0, b.y0);
        r.x1 = Math.max(r.x1, b.x1);
        r.y1 = Math.max(r.y1, b.y1);
      }
    }
    if (!isFinite(r.x0)) Object.assign(r, { x0: 0, y0: 0, x1: CANVAS.w, y1: CANVAS.h });
    const pad = 26;
    let w = r.x1 - r.x0 + pad * 2;
    let h = r.y1 - r.y0 + pad * 2;
    const cx = (r.x0 + r.x1) / 2;
    const cy = (r.y0 + r.y1) / 2;
    w = Math.max(w, 600);
    h = Math.max(h, 360);
    this.view = { x: cx - w / 2, y: cy - h / 2, w, h };
    this.svg.setAttribute('viewBox', `${cx - w / 2} ${cy - h / 2} ${w} ${h}`);
    // the frame's size in diagram units: a phone draws the diagram at a legible scale from it (styles.css)
    this.svg.style.setProperty('--vb-w', w);
    this.svg.style.setProperty('--vb-h', h);
  }

  clear() {
    for (const g of Object.values(this.layer)) g.innerHTML = '';
    this.nodes.clear();
    this.linkEls.clear();
    this.packets = [];
    this.flows = [];
    this.scene = null;
  }

  /**
   * Draw this scene, moving from the one shown. `from` is the scene to measure what
   * changed against, for panning on a narrow screen: by default the one shown; on
   * opening a lesson mid-way, the step before.
   */
  goTo(scene, label = '', from = this.scene) {
    const first = !this.scene;
    this.scene = scene;
    if (label) this.svg.setAttribute('aria-label', label);

    // nodes: move the ones that stay, bring in the new, send off the gone
    const seen = new Set();
    for (const [id, n] of Object.entries(scene.nodes ?? {})) {
      seen.add(id);
      let cur = this.nodes.get(id);
      if (cur && cur.data.type !== n.type) {
        cur.el.remove();
        cur = null;
      }
      if (!cur) {
        const el = document.createElementNS(NS, 'g');
        const inner = document.createElementNS(NS, 'g');
        el.dataset.id = id;
        el.append(inner);
        el.style.transform = `translate(${n.x}px, ${n.y}px)`;
        inner.setAttribute('class', `node__in${first ? '' : ' is-enter'}`);
        this.layer[n.type === 'zone' ? 'zones' : 'nodes'].append(el);
        cur = { el, inner, data: null };
        this.nodes.set(id, cur);
      }
      cur.el.setAttribute('class', nodeClass(n));
      cur.el.style.transform = `translate(${n.x}px, ${n.y}px)`;
      cur.inner.innerHTML = DRAW[n.type](n, cur.data);
      cur.data = n;
    }
    for (const [id, cur] of this.nodes) {
      if (seen.has(id)) continue;
      this.nodes.delete(id);
      cur.el.classList.add('is-exit');
      setTimeout(() => cur.el.remove(), 260);
    }

    // links: redrawn each step; only those that are new or moved fade in
    const before = this.linkEls;
    this.linkEls = new Map();
    this.layer.links.innerHTML = '';
    for (const [id, l] of Object.entries(scene.links ?? {})) {
      const a = scene.nodes[l.from];
      const b = scene.nodes[l.to];
      if (!a || !b) continue;
      const pts = linkPoints(l, a, b);
      if (pts.length < 2) continue; // its ends meet: nothing to draw (the validator rejects these)
      const d = roundedPath(pts);
      const el = document.createElementNS(NS, 'g');
      const same = before.get(id)?.d === d;
      el.setAttribute('class', `link link--${l.style ?? 'solid'} tone-${l.tone ?? 'slate'}${same || first ? '' : ' is-enter'}`);
      el.innerHTML = drawLink(l, pts);
      this.layer.links.append(el);
      const path = el.querySelector('.link__line');
      this.linkEls.set(id, { el, path, len: path.getTotalLength(), data: l, d });
    }

    this.restartFlows();
    this.focus(() => changedSpan(from, scene), !first);
  }

  restartFlows() {
    this.layer.packets.innerHTML = '';
    this.packets = [];
    this.flows = (this.scene?.flows ?? []).map((def, i) => ({ def, acc: 0.55 + ((i * 0.37) % 0.4), count: 0 }));
    if (this.reduce) {
      for (const f of this.flows) {
        const p = this.spawn(f);
        if (p) this.place(p, p.total * 0.5);
      }
      return;
    }
    cancelAnimationFrame(this.raf);
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  replay() {
    for (const cur of this.nodes.values()) {
      cur.inner.classList.remove('is-enter');
      void cur.inner.getBBox();
      cur.inner.classList.add('is-enter');
    }
    this.restartFlows();
  }

  setPaused(on) {
    this.paused = on;
    this.host.classList.toggle('is-paused', on);
    if (!on) this.last = performance.now();
  }

  destroy() {
    cancelAnimationFrame(this.raf);
  }

  /** Start one packet on a flow. */
  spawn(f) {
    const def = f.def;
    const n = f.count++;
    let choice = { path: def.path };
    if (def.paths) {
      const list = def.paths.map((p) => (Array.isArray(p) ? { path: p } : p));
      if (def.pick === 'weights') {
        let roll = Math.random() * list.reduce((s, p) => s + (p.weight ?? 1), 0);
        choice = list.find((p) => (roll -= p.weight ?? 1) <= 0) ?? list[list.length - 1];
      } else choice = list[n % list.length];
    }
    const segs = [];
    let total = 0;
    let dies = false;
    for (const ref of choice.path ?? []) {
      const rev = ref.startsWith('-');
      const link = this.linkEls.get(rev ? ref.slice(1) : ref);
      if (!link) return null;
      const failing = link.data.style === 'fail';
      const len = failing ? link.len * 0.55 : link.len;
      segs.push({ path: link.path, len, full: link.len, rev });
      total += len;
      if (failing) {
        dies = true;
        break;
      }
    }
    if (!segs.length) return null;
    const key = def.keys ? def.keys[n % def.keys.length] : (choice.key ?? null);
    const kind = choice.kind ?? (def.pattern ? def.pattern[n % def.pattern.length] : (def.kind ?? 'record'));
    const el = document.createElementNS(NS, 'g');
    const tone = key != null ? keyTone(key) : (KINDS[kind]?.tone ?? 'blue');
    el.setAttribute('class', `pkt tone-${tone}`);
    el.innerHTML = shape(kind, key);
    this.layer.packets.append(el);
    const pkt = { el, segs, total, dist: 0, dir: 1, speed: def.speed ?? 170, bounce: !!def.bounce && !dies, back: def.back ?? 'ack', dies, key };
    this.packets.push(pkt);
    return pkt;
  }

  place(p, dist) {
    let d = Math.max(0, Math.min(p.total, dist));
    for (const s of p.segs) {
      if (d <= s.len || s === p.segs[p.segs.length - 1]) {
        const at = s.rev ? s.full - d : d;
        const pt = s.path.getPointAtLength(Math.max(0, Math.min(s.full, at)));
        p.el.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`);
        return;
      }
      d -= s.len;
    }
  }

  tick(now) {
    this.raf = requestAnimationFrame(this.tick);
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.paused || document.hidden) return;

    for (const f of this.flows) {
      f.acc += dt * (f.def.rate ?? 1);
      while (f.acc >= 1) {
        f.acc -= 1;
        this.spawn(f);
      }
    }
    for (const p of this.packets) {
      if (p.gone) continue;
      p.dist += p.dir * p.speed * dt;
      if (p.dir > 0 && p.dist >= p.total) {
        if (p.bounce) {
          p.dir = -1;
          p.dist = p.total;
          if (p.key == null) {
            p.el.setAttribute('class', `pkt tone-${KINDS[p.back]?.tone ?? 'green'}`);
            p.el.innerHTML = shape(p.back);
          }
        } else {
          p.gone = true;
          if (p.dies) {
            p.el.setAttribute('class', 'pkt tone-red is-burst');
            setTimeout(() => p.el.remove(), 380);
          } else p.el.remove();
          continue;
        }
      } else if (p.dir < 0 && p.dist <= 0) {
        p.gone = true;
        p.el.remove();
        continue;
      }
      this.place(p, p.dist);
    }
    if (this.packets.length > 60) this.packets = this.packets.filter((p) => !p.gone);
  }
}
