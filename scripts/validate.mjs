// Checks the course against the format in docs/AUTHORING.md: the outline, every
// lesson's fields, references between nodes, links and flows, the diagram's
// geometry (nothing off the canvas, nothing drawn on top of something else) and
// the quiz.
//   node scripts/validate.mjs              all lessons in the outline
//   node scripts/validate.mjs why-cache    just these

import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { meta, courses, lessons, pages, nextLesson, lessonUrl } from '../engine/outline.js';
import { CHAPTERS, CALLOUTS, LEVELS, TONES } from '../engine/pedagogy.js';
import { CANVAS, bbox, rectOf, overlaps, contains, textW } from '../engine/geometry.js';
import { glyphs } from '../engine/icons.js';
import { KINDS as KIND_DEFS, SHAPES } from '../engine/kinds.js';

const KINDS = Object.keys(KIND_DEFS);
const NODE_TYPES = ['box', 'log', 'zone', 'panel', 'note'];
const STATES = ['down', 'dim', 'hot'];
const CELL_STATES = ['dim', 'gone', 'tomb', 'open', 'abort', 'marker', 'hot'];
const LINK_STYLES = ['solid', 'dashed', 'off', 'fail'];
const SIDES = ['l', 'r', 't', 'b'];
const PAIRED = ['b', 'em', 'i', 'code', 'span', 'ul', 'ol', 'li', 'table', 'tr', 'td', 'th', 'small', 'sup', 'pre', 'p', 'thead', 'tbody'];

const only = process.argv.slice(2);
const todo = lessons.filter((l) => !only.length || only.includes(l.id));
const unknown = only.filter((id) => !lessons.some((l) => l.id === id));
if (unknown.length) {
  console.error(`Not in the outline (content/topic.js): ${unknown.join(', ')}`);
  process.exit(1);
}

let errors = 0;
let warnings = 0;
let missing = 0;
let stepsTotal = 0;

const isStr = (v) => typeof v === 'string' && v.trim().length > 0;
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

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
    if (n.state && !STATES.includes(n.state)) err(`${w}: unknown state "${n.state}"`);
    if (n.type === 'box') {
      if (!isStr(n.label)) err(`${w}: a box needs a label`);
      if (n.icon && !glyphs[n.icon]) err(`${w}: unknown icon "${n.icon}"`);
      for (const t of n.tags ?? []) if (!isStr(t?.text) || (t.tone && !TONES.includes(t.tone))) err(`${w}: bad tag ${JSON.stringify(t)}`);
      if (n.load != null && !(n.load >= 0 && n.load <= 1)) err(`${w}: load must be between 0 and 1`);
    }
    if (n.type === 'log') {
      const { from = 0, to = 0, slots = 8 } = n;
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
          const strip = { x0: zone.b.x0, y0: zone.b.y0, x1: zone.b.x0 + textW(zone.n.label, 11) + 24, y1: zone.b.y0 + 26 };
          if (overlaps(strip, node.b)) err(`${at}: "${node.id}" covers the label of zone "${zone.id}" (keep the top 26px clear)`);
        }
      } else {
        err(`${at}: "${a.id}" and "${b.id}" overlap (x ${Math.round(a.b.x0)}…${Math.round(a.b.x1)}, y ${Math.round(a.b.y0)}…${Math.round(a.b.y1)}  vs  x ${Math.round(b.b.x0)}…${Math.round(b.b.x1)}, y ${Math.round(b.b.y0)}…${Math.round(b.b.y1)})`);
      }
    }
  }

  const links = Object.entries(scene.links ?? {});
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
    if (a && b && a.type !== 'zone' && b.type !== 'zone') {
      // a link should not run through a third node's core
      // (cheap check: straight, axis-aligned links only)
      const ra = rectOf(a);
      const rb = rectOf(b);
      if (Math.abs(a.y - b.y) < 1 && !l.fromSide && !l.toSide && l.fromCell == null && l.toCell == null) {
        const lo = Math.min(ra.x1, rb.x1);
        const hi = Math.max(ra.x0, rb.x0);
        for (const o of boxes) {
          if (o.n === a || o.n === b || o.n.type === 'zone') continue;
          if (o.b.x0 < hi && o.b.x1 > lo && o.b.y0 < a.y && o.b.y1 > a.y) warn(`${w}: runs straight through "${o.id}"`);
        }
      }
    }
  }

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
  const file = new URL(lessonUrl(entry.id));
  if (!existsSync(fileURLToPath(file))) {
    if (entry.planned) {
      missing++;
      console.log(`·  ${entry.id}: planned, not written yet`);
    } else {
      errors++;
      console.log(`✗  ${entry.id}: content/lessons/${entry.id}.js is missing (write it, or mark the outline entry planned: true)`);
    }
    continue;
  }
  if (entry.planned) {
    warnings++;
    console.log(`!  ${entry.id}: the file exists but the outline still says planned: true (the app will not load it)`);
  }
  const found = [];
  const err = (m) => found.push(`  ✗ ${m}`) && errors++;
  const warn = (m) => found.push(`  ! ${m}`) && warnings++;
  let L;
  try {
    L = (await import(file.href)).default;
  } catch (e) {
    errors++;
    console.log(`✗  ${entry.id}: does not load — ${e.message}`);
    continue;
  }
  if (!L || typeof L !== 'object') {
    errors++;
    console.log(`✗  ${entry.id}: no default export`);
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
    const isFinal = !nextLesson(entry.id); // the last lesson of its course
    if (!isFinal && last.callout?.kind !== 'next') err('the recap needs a callout of kind "next" pointing at the following lesson');
    const next = nextLesson(entry.id);
    const said = (last.callout?.text ?? '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&');
    if (next && last.callout?.kind === 'next' && !said.includes(next.title)) warn(`the recap's "next" callout does not name the next lesson, "${next.title}"`);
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
      }
      if (!isStr(item.why)) err(`${at}: why (the explanation) is missing`);
      for (const text of [item.q, item.why, ...(item.options ?? [])]) if (isStr(text)) checkHtml(text, at, err);
    });
    if (new Set(L.quiz.map((item) => item.answer)).size === 1) warn('quiz: every right answer is in the same position; vary it');
  }

  if (steps[0] && !['setup', 'problem'].includes(steps[0].chapter)) warn('lessons usually open with a "setup" or "problem" step');
  if (!steps.some((s) => s.chapter === 'problem')) warn('no "problem" step: lessons work best when something goes wrong first');

  stepsTotal += steps.length;
  console.log(`${found.some((f) => f.startsWith('  ✗')) ? '✗' : found.length ? '!' : '✓'}  ${entry.id} (${steps.length} steps)`);
  if (found.length) console.log(found.join('\n'));
}

function plainLen(html) {
  return html.replace(/<[^>]+>/g, '').length;
}

// outline sanity
const ids = lessons.map((l) => l.id);
for (const id of new Set(ids.filter((x, i) => ids.indexOf(x) !== i))) {
  console.log(`✗  outline: lesson id "${id}" appears twice`);
  errors++;
}
const modules = courses.flatMap((c) => c.modules);
const clash = (kind, list) => {
  for (const id of new Set(list.filter((x, i) => list.indexOf(x) !== i))) console.log(`✗  outline: ${kind} id "${id}" is used twice (ids are unique site-wide)`), errors++;
};
clash('module', modules.map((m) => m.id));
clash('course/lesson/page', [...courses.map((c) => c.id), ...ids, ...pages.map((p) => p.id)]);
for (const c of courses) {
  if (!isStr(c.id) || !isStr(c.title)) console.log(`✗  outline: course ${JSON.stringify(c.id)} needs id and title`), errors++;
  if (!c.modules.length) console.log(`✗  outline: course "${c.id}" has no modules`), errors++;
  if (c.tone && !TONES.includes(c.tone)) console.log(`✗  outline: course "${c.id}" has unknown tone "${c.tone}"`), errors++;
  if (c.level && !LEVELS[c.level]) console.log(`✗  outline: course "${c.id}" level must be one of ${Object.keys(LEVELS).join(', ')}`), errors++;
}
for (const m of modules) {
  if (!m.lessons.length) console.log(`!  outline: module "${m.id}" has no lessons`);
  if (m.tone && !TONES.includes(m.tone)) console.log(`✗  outline: module "${m.id}" has unknown tone "${m.tone}"`), errors++;
  for (const l of m.lessons) if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(l.id)) console.log(`✗  outline: lesson id "${l.id}" must be kebab-case`), errors++;
}
if (!isStr(meta?.id) || !/^[a-z0-9-]+$/.test(meta.id)) console.log('✗  outline: meta.id must be a short kebab-case name (it namespaces saved progress)'), errors++;
if (!isStr(meta?.title)) console.log('✗  outline: meta.title is missing'), errors++;
for (const p of pages) {
  if (!isStr(p.id) || !isStr(p.title) || typeof p.load !== 'function') console.log(`✗  pages: ${JSON.stringify(p)} needs id, title and load()`), errors++;
  if (p.icon && !glyphs[p.icon] && !['table', 'list', 'file'].includes(p.icon)) console.log(`!  pages: "${p.id}" icon "${p.icon}" is not in engine/icons.js`), warnings++;
}
for (const [k, v] of Object.entries(KIND_DEFS)) {
  if (!SHAPES.includes(v.shape) || !TONES.includes(v.tone) || !isStr(v.label)) console.log(`✗  kinds: "${k}" needs shape (${SHAPES.join(' ')}), tone and label`), errors++;
}

console.log(`\n${todo.length - missing} lessons checked, ${stepsTotal} steps · ${errors} errors · ${warnings} warnings${missing ? ` · ${missing} not written yet` : ''}`);
process.exit(errors ? 1 : 0);
