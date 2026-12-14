// Checks the site against the format in docs/AUTHORING.md: the outline (site, subjects,
// modules, lessons, pages), every lesson's fields, references between nodes, links and
// flows, the diagram's geometry (nothing off the canvas, nothing drawn on top of
// something else) and the quiz.
//   node scripts/validate.mjs                      every lesson of every subject
//   node scripts/validate.mjs caching              one subject's lessons
//   node scripts/validate.mjs caching/why-cache    just these (several may be given)

import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { meta, subjects, lessons, nextLesson, lessonUrl, lessonKey, subjectUrl, RESERVED } from '../engine/outline.js';
import { CHAPTERS, CALLOUTS, LEVELS, TONES } from '../engine/pedagogy.js';
import { CANVAS, bbox, rectOf, anchorRect, linkPoints, linkLabelRect, size, overlaps, contains, textW, zoneLabelW } from '../engine/geometry.js';
import { glyphs } from '../engine/icons.js';
import { text } from '../engine/digest.js';
import { KINDS as KIND_DEFS, SHAPES, mergeKinds } from '../engine/kinds.js';

let KINDS = Object.keys(KIND_DEFS); // the engine's kinds; each lesson is checked against its subject's
const NODE_TYPES = ['box', 'log', 'zone', 'panel', 'note'];
// the states each node type draws differently (styles.css); any other would look like no state
const STATES = { box: ['down', 'dim', 'hot'], log: ['down', 'dim'], zone: ['down', 'dim'], panel: ['dim'], note: ['dim'] };
const CELL_STATES = ['dim', 'gone', 'tomb', 'open', 'abort', 'marker', 'hot'];
const LINK_STYLES = ['solid', 'dashed', 'off', 'fail'];
const SIDES = ['l', 'r', 't', 'b'];
const PAIRED = ['b', 'em', 'i', 'code', 'span', 'ul', 'ol', 'li', 'table', 'tr', 'td', 'th', 'small', 'sup', 'pre', 'p', 'thead', 'tbody'];

const only = process.argv.slice(2);
const todo = lessons.filter((l) => !only.length || only.includes(l.subject.id) || only.includes(lessonKey(l)));
const unknown = only.filter((a) => !subjects.some((s) => s.id === a) && !lessons.some((l) => lessonKey(l) === a));
if (unknown.length) {
  const hint = (a) => lessons.filter((l) => l.id === a).map(lessonKey);
  console.error(`Not in the outline (content/site.js, content/<subject>/subject.js): ${unknown.map((a) => (hint(a).length ? `${a} (did you mean ${hint(a).join(' or ')}?)` : a)).join(', ')}. Name a subject, or a lesson as <subject>/<lesson>.`);
  process.exit(1);
}

let errors = 0;
let warnings = 0;
let missing = 0;
let stepsTotal = 0;

const isStr = (v) => typeof v === 'string' && v.trim().length > 0;
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/**
 * Whether a node inside a zone covers the zone's label strip. A down box's ✕ badge sits
 * on its top-right corner only, so test the box and the badge apart: their union would
 * reach across the strip above the whole box.
 */
function coversStrip(strip, { n, b }) {
  if (n.type !== 'box' || n.state !== 'down') return overlaps(strip, b);
  const { x0, y0, x1, y1 } = rectOf(n);
  const badge = { x0: x1 - 11, y0: y0 - 7, x1: x1 + 7, y1: y0 + 11 }; // circle r 9, centred 2 px inside the corner
  return overlaps(strip, { x0, y0, x1, y1 }) || overlaps(strip, badge);
}

function checkHtml(html, where, err) {
  for (const tag of PAIRED) {
    const open = (html.match(new RegExp(`<${tag}(\\s[^>]*)?>`, 'g')) ?? []).length;
    const close = (html.match(new RegExp(`</${tag}>`, 'g')) ?? []).length;
    if (open !== close) err(`${where}: <${tag}> opened ${open}×, closed ${close}×`);
  }
}

function checkScene(scene, at, err, warn) {
  if (!scene || typeof scene.nodes !== 'object') return err(`${at}: scene.nodes is missing`);
  const nodes = Object.entries(scene.nodes);
  if (!nodes.length) err(`${at}: the scene has no nodes`);

  for (const [id, n] of nodes) {
    const w = `${at} node "${id}"`;
    if (!NODE_TYPES.includes(n.type)) {
      err(`${w}: unknown type "${n.type}"`);
      continue;
    }
    if (!isNum(n.x) || !isNum(n.y)) err(`${w}: x and y must be numbers`);
    if (n.tone && !TONES.includes(n.tone)) err(`${w}: unknown tone "${n.tone}"`);
    if (n.state && !STATES[n.type].includes(n.state)) err(`${w}: state "${n.state}" is not drawn for a ${n.type} (use ${STATES[n.type].join(', ')})`);
    for (const k of ['w', 'h']) if (n[k] != null && !(isNum(n[k]) && n[k] > 0)) err(`${w}: ${k} must be a positive number`);
    if (n.type === 'box' && isNum(n.h) && n.h < (n.sub ? 40 : 24)) err(`${w}: h ${n.h} is too short for its text (needs ≥ ${n.sub ? 40 : 24})`);
    if ((n.type === 'box' || n.type === 'panel') && isNum(n.w)) {
      // the text must fit inside the drawn rectangle with a few px to spare (see drawBox, drawPanel)
      const text =
        n.type === 'box'
          ? Math.max(textW(n.label, 13), textW(n.sub, 10.5)) + (n.icon ? 44 : 12)
          : Math.max(textW(n.title, 11.5), ...(Array.isArray(n.lines) ? n.lines : [n.lines]).map((l) => textW(l, 11))) + 20;
      if (n.w < text) err(`${w}: w ${n.w} is narrower than its text (needs ≥ ${Math.ceil(text)})`);
    }
    if (n.type === 'zone' && isNum(n.w)) {
      const need = Math.ceil(zoneLabelW(n.label) + 24 + (n.sub ? textW(n.sub, 10.5) + 12 : 0));
      if (n.w < need) err(`${w}: the label${n.sub ? ' and sub' : ''} need w ≥ ${need}`);
    }
    if (n.type === 'box') {
      if (!isStr(n.label)) err(`${w}: a box needs a label`);
      if (n.icon && !glyphs[n.icon]) err(`${w}: unknown icon "${n.icon}"`);
      for (const t of n.tags ?? []) if (!isStr(t?.text) || (t.tone && !TONES.includes(t.tone))) err(`${w}: bad tag ${JSON.stringify(t)}`);
      if (n.load != null && !(n.load >= 0 && n.load <= 1)) err(`${w}: load must be between 0 and 1`);
    }
    if (n.type === 'log') {
      const { from = 0, to = 0, slots = 8 } = n;
      for (const [k, v] of Object.entries({ from, to, slots })) if (!Number.isInteger(v) || v < 0) err(`${w}: ${k} must be a whole number ≥ 0`);
      if (slots < 1) err(`${w}: slots must be at least 1`);
      if (to < from) err(`${w}: to (${to}) is before from (${from})`);
      if (to - from > slots) err(`${w}: ${to - from} records do not fit in ${slots} slots`);
      if (n.keys && n.keys.length !== to - from) err(`${w}: keys has ${n.keys.length} entries for ${to - from} records`);
      for (const k of n.keys ?? []) if (String(k).length > 2) err(`${w}: key "${k}" is longer than 2 characters`);
      for (const m of n.marks ?? []) {
        if (!isNum(m.at) || m.at < from || m.at > from + slots) err(`${w}: mark "${m.label}" at ${m.at} is outside ${from}–${from + slots}`);
        if (!isStr(m.label)) err(`${w}: a mark needs a label`);
        if (m.tone && !TONES.includes(m.tone)) err(`${w}: mark "${m.label}" has unknown tone "${m.tone}"`);
        if (m.side && !['top', 'bottom'].includes(m.side)) err(`${w}: mark side must be top or bottom`);
      }
      for (const [k, v] of Object.entries(n.cells ?? {})) {
        if (!/^\d+(-\d+)?$/.test(k)) err(`${w}: cells key "${k}" must be an offset or a range like "0-3"`);
        if (!CELL_STATES.includes(v)) err(`${w}: unknown cell state "${v}"`);
      }
      if (n.badge && !isStr(n.badge.text)) err(`${w}: badge needs text`);
    }
    if (n.type === 'zone' && (!isNum(n.w) || !isNum(n.h))) err(`${w}: a zone needs w and h`);
    if (n.type === 'panel') {
      if (!isStr(n.title)) err(`${w}: a panel needs a title`);
      if (!Array.isArray(n.lines) || n.lines.some((l) => typeof l !== 'string')) err(`${w}: lines must be an array of strings`);
    }
    if (n.type === 'note' && !isStr(Array.isArray(n.text) ? n.text.join('') : n.text)) err(`${w}: a note needs text`);
  }

  // geometry: on the canvas, and not on top of each other
  const boxes = nodes.filter(([, n]) => NODE_TYPES.includes(n.type) && isNum(n.x) && isNum(n.y)).map(([id, n]) => ({ id, n, b: bbox(n) }));
  for (const { id, b } of boxes) {
    if (b.x0 < 0 || b.y0 < 0 || b.x1 > CANVAS.w || b.y1 > CANVAS.h) {
      err(`${at} node "${id}": reaches outside the ${CANVAS.w}×${CANVAS.h} canvas (x ${Math.round(b.x0)}…${Math.round(b.x1)}, y ${Math.round(b.y0)}…${Math.round(b.y1)})`);
    }
  }
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i];
      const b = boxes[j];
      const za = a.n.type === 'zone';
      const zb = b.n.type === 'zone';
      if (!overlaps(a.b, b.b, za || zb ? 0 : 4)) continue;
      if (za && zb) {
        if (!contains(a.b, b.b) && !contains(b.b, a.b)) err(`${at}: zones "${a.id}" and "${b.id}" partly overlap`);
      } else if (za || zb) {
        const [zone, node] = za ? [a, b] : [b, a];
        if (!contains(zone.b, node.b)) err(`${at}: "${node.id}" sticks out of zone "${zone.id}" (move it fully inside or outside)`);
        else {
          const strip = { x0: zone.b.x0, y0: zone.b.y0, x1: zone.b.x0 + zoneLabelW(zone.n.label) + 24, y1: zone.b.y0 + 26 };
          if (coversStrip(strip, node)) err(`${at}: "${node.id}" covers the label of zone "${zone.id}" (keep the top 26px clear)`);
        }
      } else {
        err(`${at}: "${a.id}" and "${b.id}" overlap (x ${Math.round(a.b.x0)}…${Math.round(a.b.x1)}, y ${Math.round(a.b.y0)}…${Math.round(a.b.y1)}  vs  x ${Math.round(b.b.x0)}…${Math.round(b.b.x1)}, y ${Math.round(b.b.y0)}…${Math.round(b.b.y1)})`);
      }
    }
  }

  const links = Object.entries(scene.links ?? {});
  const labels = []; // link label pills, checked against nodes and each other below
  for (const [id, l] of links) {
    const w = `${at} link "${id}"`;
    const a = scene.nodes[l.from];
    const b = scene.nodes[l.to];
    if (!a) err(`${w}: from "${l.from}" is not a node in this scene`);
    if (!b) err(`${w}: to "${l.to}" is not a node in this scene`);
    if (l.style && !LINK_STYLES.includes(l.style)) err(`${w}: unknown style "${l.style}"`);
    if (l.tone && !TONES.includes(l.tone)) err(`${w}: unknown tone "${l.tone}"`);
    if (l.heads && !['end', 'both', 'none'].includes(l.heads)) err(`${w}: heads must be end, both or none`);
    for (const k of ['fromSide', 'toSide']) if (l[k] && !SIDES.includes(l[k])) err(`${w}: ${k} must be one of l r t b`);
    for (const [k, n] of [['fromCell', a], ['toCell', b]]) {
      if (l[k] == null || !n) continue;
      if (n.type !== 'log') err(`${w}: ${k} needs a log on that end`);
      else if (l[k] < (n.from ?? 0) || l[k] >= (n.from ?? 0) + (n.slots ?? 8)) err(`${w}: ${k} ${l[k]} is outside the log's visible slots`);
    }
    if (!a || !b) continue;
    if (l.from === l.to) {
      err(`${w}: goes from "${l.from}" to itself`);
      continue;
    }
    for (const k of ['fromShift', 'toShift']) if (l[k] != null && !isNum(l[k])) err(`${w}: ${k} must be a number`);
    const pts = linkPoints(l, a, b);
    if (pts.length < 2) {
      err(`${w}: its ends meet, so it has no length`);
      continue;
    }
    // a shift must keep each end on its node's side, not slide past the corner
    for (const [k, p, n] of [['fromShift', pts[0], a], ['toShift', pts[pts.length - 1], b]]) {
      const r = anchorRect(n);
      if (p.x < r.x0 - 0.5 || p.x > r.x1 + 0.5 || p.y < r.y0 - 0.5 || p.y > r.y1 + 0.5) err(`${w}: ${k} ${l[k] ?? 0} slides off the side of its node`);
    }
    // no segment may run through a node: neither a third one, nor back through its own ends
    for (const o of boxes) {
      if (o.n.type === 'zone' || o.n.type === 'note') continue;
      const r = anchorRect(o.n);
      const inside = (p) => p.x > r.x0 + 1 && p.x < r.x1 - 1 && p.y > r.y0 + 1 && p.y < r.y1 - 1;
      let hit = false;
      for (let i = 1; i < pts.length && !hit; i++) {
        const [p, q] = [pts[i - 1], pts[i]];
        for (let t = 0.02; t < 1 && !hit; t += 0.02) hit = inside({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
      }
      if (hit) warn(`${w}: runs through "${o.id}"${o.n === a || o.n === b ? ' (one of its own ends: set fromSide/toSide)' : ''}`);
    }
    if (l.label) {
      const r = linkLabelRect(l, pts);
      labels.push({ id, r });
      // a pill that reaches an end of the link hides the arrowhead or where the link starts
      const covers = (p) => p.x > r.x0 - 2 && p.x < r.x1 + 2 && p.y > r.y0 - 2 && p.y < r.y1 + 2;
      if (covers(pts[0]) || covers(pts[pts.length - 1])) warn(`${w}: label "${l.label}" is too long for the link: it covers an end (shorten it or move the nodes apart)`);
      for (const o of boxes) if (o.n.type !== 'zone' && overlaps(r, anchorRect(o.n), -1)) warn(`${w}: label "${l.label}" is drawn over "${o.id}" (move labelAt or the nodes)`);
    }
  }
  for (let i = 0; i < labels.length; i++)
    for (let j = i + 1; j < labels.length; j++)
      if (overlaps(labels[i].r, labels[j].r, -1)) warn(`${at}: the labels of links "${labels[i].id}" and "${labels[j].id}" overlap`);

  const linkMap = scene.links ?? {};
  (scene.flows ?? []).forEach((f, i) => {
    const w = `${at} flow ${i + 1}`;
    if (!f.path && !f.paths) return err(`${w}: needs path or paths`);
    if (f.rate != null && !(f.rate > 0 && f.rate <= 8)) err(`${w}: rate must be between 0 and 8 per second`);
    const kinds = [f.kind, f.back, ...(f.pattern ?? [])].filter(Boolean);
    const paths = f.paths ? f.paths.map((p) => (Array.isArray(p) ? { path: p } : p)) : [{ path: f.path }];
    for (const p of paths) {
      if (p.kind) kinds.push(p.kind);
      if (!Array.isArray(p.path) || !p.path.length) {
        err(`${w}: a path must be a non-empty array of link ids`);
        continue;
      }
      let at2 = null;
      for (const ref of p.path) {
        const rev = ref.startsWith('-');
        const l = linkMap[rev ? ref.slice(1) : ref];
        if (!l) {
          err(`${w}: "${ref}" is not a link in this scene`);
          at2 = null;
          continue;
        }
        const [start, end] = rev ? [l.to, l.from] : [l.from, l.to];
        if (at2 && at2 !== start) warn(`${w}: path jumps from "${at2}" to "${start}" (links should join end to start; prefix a link id with "-" to travel it backwards)`);
        at2 = end;
      }
    }
    for (const k of kinds) if (!KINDS.includes(k)) err(`${w}: unknown kind "${k}"`);
  });
}

for (const entry of todo) {
  const key = lessonKey(entry);
  const file = new URL(lessonUrl(entry.subject, entry.id));
  KINDS = Object.keys(mergeKinds(entry.subject.kinds));
  if (!existsSync(fileURLToPath(file))) {
    if (entry.planned) {
      missing++;
      console.log(`·  ${key}: planned, not written yet`);
    } else {
      errors++;
      console.log(`✗  ${key}: content/${entry.subject.id}/lessons/${entry.id}.js is missing (write it, or mark the outline entry planned: true)`);
    }
    continue;
  }
  if (entry.planned) {
    warnings++;
    console.log(`!  ${key}: the file exists but the outline still says planned: true (the app will not load it)`);
  }
  const found = [];
  const err = (m) => found.push(`  ✗ ${m}`) && errors++;
  const warn = (m) => found.push(`  ! ${m}`) && warnings++;
  let L;
  try {
    L = (await import(file.href)).default;
  } catch (e) {
    errors++;
    console.log(`✗  ${key}: does not load — ${e.message}`);
    continue;
  }
  if (!L || typeof L !== 'object') {
    errors++;
    console.log(`✗  ${key}: no default export`);
    continue;
  }

  // anything still marked TODO (scripts/new-lesson.mjs writes a skeleton full of them)
  const todos = JSON.stringify(L).match(/TODO/g)?.length ?? 0;
  if (todos) warn(`${todos} TODO markers left`);
  if (L.id !== entry.id) err(`id is "${L.id}", the file and outline say "${entry.id}"`);
  if (L.title !== entry.title) err(`title "${L.title}" differs from the outline's "${entry.title}"`);
  if (!isStr(L.summary)) err('summary is missing');
  else if (plainLen(L.summary) > 110) warn(`summary is ${plainLen(L.summary)} characters; keep it to one line (≤ 110)`);
  if (!isNum(L.minutes) || L.minutes < 5 || L.minutes > 25) err('minutes should be a number between 5 and 25');
  if (!LEVELS[L.level]) err(`level must be one of ${Object.keys(LEVELS).join(', ')}`);
  const metricKeys = new Set();
  if (!Array.isArray(L.metrics) || L.metrics.length < 2 || L.metrics.length > 5) err('metrics must list 2 to 5 entries');
  for (const m of L.metrics ?? []) {
    if (!isStr(m.key) || !isStr(m.label)) err(`metric ${JSON.stringify(m)} needs key and label`);
    if (m.better && !['lower', 'higher'].includes(m.better)) err(`metric "${m.key}": better must be lower or higher`);
    if (isStr(m.label) && m.label.length > 18) warn(`metric label "${m.label}" is long (≤ 18 characters reads best)`);
    metricKeys.add(m.key);
  }
  for (const item of L.legend ?? []) {
    const kind = Array.isArray(item) ? item[0] : item;
    if (!KINDS.includes(kind)) err(`legend: unknown kind "${kind}"`);
  }
  const steps = Array.isArray(L.steps) ? L.steps : [];
  if (steps.length < 7 || steps.length > 14) err(`${steps.length} steps; a lesson has 7 to 14`);
  if (!Array.isArray(L.goals) || L.goals.length < 3 || L.goals.length > 6) err('goals must list 3 to 6 entries');
  for (const g of L.goals ?? []) {
    if (!isStr(g.text)) err('a goal needs text');
    if (!Number.isInteger(g.step) || g.step < 1 || g.step > steps.length) err(`goal "${g.text}": step ${g.step} is not a step number (1…${steps.length})`);
  }

  const used = new Set();
  steps.forEach((s, i) => {
    const at = `step ${i + 1}`;
    if (!isStr(s.short)) err(`${at}: short label is missing`);
    else if (s.short.length > 13) err(`${at}: short label "${s.short}" is over 13 characters`);
    if (!CHAPTERS[s.chapter]) err(`${at}: unknown chapter "${s.chapter}"`);
    if (!isStr(s.title)) err(`${at}: title is missing`);
    if (!Array.isArray(s.body) || !s.body.length || s.body.some((b) => !isStr(b))) err(`${at}: body must be a non-empty array of strings`);
    else {
      checkHtml(s.body.join('\n'), `${at} body`, err);
      const words = s.body.join(' ').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
      if (words > 130) warn(`${at}: body is ${words} words; the guide reads best under ~110`);
    }
    if (s.callout) {
      if (!CALLOUTS[s.callout.kind]) err(`${at}: unknown callout kind "${s.callout.kind}"`);
      if (!isStr(s.callout.text)) err(`${at}: callout text is missing`);
      else checkHtml(s.callout.text, `${at} callout`, err);
    }
    for (const c of s.changes ?? []) if (!/^[+~−-] \S/.test(c)) err(`${at}: change "${c}" must start with "+ ", "~ " or "− "`);
    if (i === 0 && s.changes?.length) warn(`${at}: the first step has nothing before it; drop "changes"`);
    for (const k of Object.keys(s.metrics ?? {})) {
      if (!metricKeys.has(k)) err(`${at}: metric "${k}" is not declared in lesson.metrics`);
      used.add(k);
    }
    for (const k of metricKeys) if (!(k in (s.metrics ?? {}))) err(`${at}: metric "${k}" has no value (use null to show a dash)`);
    checkScene(s.scene, at, err, warn);
  });

  const last = steps[steps.length - 1];
  if (last) {
    if (last.chapter !== 'recap') err('the last step must be the recap (chapter: "recap")');
    if (!last.body?.join('').includes('class="takeaways"')) err('the recap needs <ul class="takeaways">…</ul>');
    const next = nextLesson(entry.subject, entry.id); // null for the last lesson of its subject
    if (next && last.callout?.kind !== 'next') err('the recap needs a callout of kind "next" pointing at the following lesson');
    const said = text(last.callout?.text ?? '');
    const quotes = (s) => s.replace(/[“”„″]/g, '"').replace(/[‘’‚′]/g, "'").replace(/\s+/g, ' ').trim(); // B21: “a” names "a"
    if (next && last.callout?.kind === 'next' && !quotes(said).includes(quotes(next.title))) warn(`the recap's "next" callout does not name the next lesson, "${next.title}"`);
  }
  // check yourself: a few questions shown on the recap
  if (!Array.isArray(L.quiz) || L.quiz.length < 3 || L.quiz.length > 5) err('quiz must list 3 to 5 questions');
  else {
    L.quiz.forEach((item, n) => {
      const at = `quiz ${n + 1}`;
      if (!isStr(item.q)) err(`${at}: q is missing`);
      if (!Array.isArray(item.options) || item.options.length < 3 || item.options.length > 4 || item.options.some((o) => !isStr(o))) err(`${at}: options must be 3 or 4 strings`);
      else if (!Number.isInteger(item.answer) || item.answer < 0 || item.answer >= item.options.length) err(`${at}: answer must be the index of the right option`);
      else {
        const lens = item.options.map((o) => plainLen(o));
        const others = lens.filter((_, k) => k !== item.answer);
        if (lens[item.answer] > 1.6 * Math.max(...others)) warn(`${at}: the right option is much longer than the others, which gives it away`);
        else if (lens[item.answer] < 0.5 * Math.min(...others)) warn(`${at}: the right option is much shorter than the others, which gives it away`);
      }
      if (!isStr(item.why)) err(`${at}: why (the explanation) is missing`);
      for (const text of [item.q, item.why, ...(item.options ?? [])]) if (isStr(text)) checkHtml(text, at, err);
    });
    const most = Math.max(...[0, 1, 2, 3].map((k) => L.quiz.filter((item) => item.answer === k).length));
    if (most === L.quiz.length) warn('quiz: every right answer is in the same position; vary it');
    else if (L.quiz.length >= 4 && most / L.quiz.length >= 0.75) warn(`quiz: ${most} of ${L.quiz.length} right answers are in one position; vary it`);
  }

  if (steps[0] && !['setup', 'problem'].includes(steps[0].chapter)) warn('lessons usually open with a "setup" or "problem" step');
  if (!steps.some((s) => s.chapter === 'problem')) warn('no "problem" step: lessons work best when something goes wrong first');

  stepsTotal += steps.length;
  console.log(`${found.some((f) => f.startsWith('  ✗')) ? '✗' : found.length ? '!' : '✓'}  ${key} (${steps.length} steps)`);
  if (found.length) console.log(found.join('\n'));
}

function plainLen(html) {
  return text(html).length;
}

// outline sanity: the site, then each subject. Every id is part of a route (#/<subject>,
// #/<subject>/<lesson>/<step>, #/<subject>/<page>), and the router only matches kebab-case.
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const bad = (m) => (console.log(`✗  ${m}`), errors++);
const twice = (list) => [...new Set(list.filter((x, i) => list.indexOf(x) !== i))];
if (!isStr(meta?.id) || !/^[a-z0-9-]+$/.test(meta.id)) bad('site: meta.id in content/site.js must be a short kebab-case name (it namespaces saved progress)');
if (!isStr(meta?.title)) bad('site: meta.title in content/site.js is missing');
if (!subjects.length) bad('site: content/site.js lists no subjects');
for (const id of twice(subjects.map((s) => s.id))) bad(`outline: subject id "${id}" is used twice (subject ids are unique site-wide)`);
for (const s of subjects) {
  const where = `subject "${s.id}"`;
  if (!isStr(s.id) || !isStr(s.title)) bad(`outline: subject ${JSON.stringify(s.id)} needs meta.id and meta.title`);
  if (!KEBAB.test(String(s.id))) bad(`outline: subject id "${s.id}" must be kebab-case`);
  else if (RESERVED.includes(s.id)) bad(`outline: subject id "${s.id}" is reserved for the site's own routes (${RESERVED.join(', ')})`);
  else if (!existsSync(fileURLToPath(new URL('subject.js', subjectUrl(s))))) bad(`outline: ${where} must live in content/${s.id}/subject.js (meta.id is its folder's name)`);
  if (s.tone && !TONES.includes(s.tone)) bad(`outline: ${where} has unknown tone "${s.tone}"`);
  if (s.level && !LEVELS[s.level]) bad(`outline: ${where} level must be one of ${Object.keys(LEVELS).join(', ')}`);
  if (s.sources != null && !Array.isArray(s.sources)) bad(`outline: ${where} sources must be an array`);
  for (const src of Array.isArray(s.sources) ? s.sources : []) {
    if (!isStr(src?.title)) bad(`outline: ${where} source entry needs a title`);
    if (src?.url != null && !/^https?:\/\//.test(src.url)) bad(`outline: ${where} source "${src.title}" url must start with http:// or https://`);
  }
  if (!s.modules.length) bad(`outline: ${where} has no modules`);
  // unique within the subject; lessons and pages share the URL segment after the subject
  for (const id of twice(s.modules.map((m) => m.id))) bad(`outline: module id "${id}" is used twice in ${where} (ids are unique within a subject)`);
  for (const id of twice([...s.lessons.map((l) => l.id), ...s.pages.map((p) => p.id)])) bad(`outline: lesson/page id "${id}" is used twice in ${where} (ids are unique within a subject)`);
  for (const m of s.modules) {
    if (!m.lessons?.length) console.log(`!  outline: module "${m.id}" of ${where} has no lessons`);
    if (m.tone && !TONES.includes(m.tone)) bad(`outline: module "${m.id}" of ${where} has unknown tone "${m.tone}"`);
    if (!KEBAB.test(String(m.id))) bad(`outline: module id "${m.id}" must be kebab-case (${where})`);
  }
  for (const l of s.lessons) if (!KEBAB.test(String(l.id))) bad(`outline: lesson id "${l.id}" must be kebab-case (${where})`);
  for (const p of s.pages) {
    if (!isStr(p.id) || !isStr(p.title) || typeof p.load !== 'function') bad(`pages: ${JSON.stringify({ ...p, subject: undefined })} of ${where} needs id, title and load()`);
    else if (!KEBAB.test(p.id)) bad(`outline: page id "${p.id}" must be kebab-case (${where})`);
    if (p.icon && !glyphs[p.icon] && !['table', 'list', 'file'].includes(p.icon)) console.log(`!  pages: "${p.id}" of ${where} icon "${p.icon}" is not in engine/icons.js`), warnings++;
  }
  for (const [k, v] of Object.entries(mergeKinds(s.kinds))) {
    if (!SHAPES.includes(v.shape) || !TONES.includes(v.tone) || !isStr(v.label)) bad(`kinds: "${k}" of ${where} needs shape (${SHAPES.join(' ')}), tone and label`);
  }
}

console.log(`\n${todo.length - missing} lessons checked, ${stepsTotal} steps · ${errors} errors · ${warnings} warnings${missing ? ` · ${missing} not written yet` : ''}`);
process.exitCode = errors ? 1 : 0; // not process.exit(): it can cut off piped output that is still being written
