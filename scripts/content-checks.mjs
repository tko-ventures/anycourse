// Content checks: mistakes in what a lesson says, as opposed to how it is drawn
// (scripts/validate.mjs) or which names it uses (scripts/facts.mjs). Each rule is one
// bug class the Kafka course actually shipped; test/bugs/content.test.mjs (B34–B49)
// specifies them and test/bugs/LEDGER.md lists them.
//
//   node scripts/content-checks.mjs                       likely mistakes in every subject, grouped by lesson
//   node scripts/content-checks.mjs caching               one subject
//   node scripts/content-checks.mjs caching/why-cache     one lesson, every finding
//   node scripts/content-checks.mjs [...] --all           review items too
//
// As a library: checkContent(lessons, ctx) → [{ rule, lesson, at, message }]
//   lessons: lesson objects of one subject, in its order
//   ctx: { subject, truth, claims }, one subject's (subjectContext() builds it)
//     subject: the subject from engine/outline.js (its lessons and modules, in order)
//     truth:   { name: { scope, default } } or { name: { <scope>: { default } } } (optional)
//     claims:  [{ id, pattern, value }] canonical claims every lesson must agree with (optional)
//
// Findings are warnings: they point at likely mistakes for a person to judge. A false
// alarm is silenced in the lesson with `checks: { ignore: ['<rule>@<at>'] }`.

import { pathToFileURL } from 'node:url';
import { text } from '../engine/digest.js';
const val = (v) => (v && typeof v === 'object' ? v.v : v);
const norm = (s) => text(s).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').toLowerCase().trim();
const stepText = (s) => text([s.title, ...s.body, s.callout?.text ?? ''].join(' . '));
const labelOf = (n) => n.label ?? n.title ?? (Array.isArray(n.text) ? n.text.join(' ') : n.text) ?? '';
const NUM = '(-?\\d[\\d,]*(?:\\.\\d+)?)';
const num = (s) => +String(s).replace(/,/g, '');
const STOPWORDS = new Set('a an the is are was what how why when while of in on at to and or it its does do every gets from with into for by this that than then'.split(' '));
/** Significant words: four letters or more, not a stop word, singular. */
const sig = (s) => new Set(norm(s).split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !STOPWORDS.has(w)).map((w) => w.replace(/(?<=[^s])s$/, '')));

/** A ground-truth entry as { scope: default }: accepts { scope, default } and { <scope>: { default } }. */
export function scopesOf(entry) {
  if (!entry || typeof entry !== 'object') return {};
  if ('scope' in entry) return { [entry.scope]: entry.default };
  return Object.fromEntries(Object.entries(entry).filter(([, v]) => v && typeof v === 'object' && 'default' in v).map(([k, v]) => [k, v.default]));
}

// Two levels. "likely": the text, numbers or settings are probably wrong; on the Kafka
// course nearly every finding at this level was a real mistake. "review": style and
// storytelling (what a step lists as changed, whether a log stays the same log, goal and
// term placement, long sentences); worth a look, often deliberate.
const REVIEW = new Set(['changes-match-diff', 'continuity', 'term-before-definition', 'goal-step', 'long-text', 'diagram-matches-text']);
const levelOf = (x) => (REVIEW.has(x.rule) || (x.rule === 'step-changes-something' && x.at === 'recap') || (x.rule === 'metric-shape' && /unit/.test(x.message)) ? 'review' : 'likely');

export function checkContent(lessons, ctx = {}) {
  const out = [];
  const truth = ctx.truth ?? {};
  for (const L of lessons) {
    const ignore = new Set(L.checks?.ignore ?? []);
    const f = (rule, at, message) => ignore.has(`${rule}@${at}`) || ignore.has(rule) || out.push({ rule, lesson: L.id, at, message, level: levelOf({ rule, at, message }) });
    const steps = L.steps;
    const last = steps.length - 1;

    // numbers-match-metrics
    steps.forEach((s, i) => {
      const t = text([...s.body, s.callout?.text ?? ''].join(' ')).toLowerCase();
      for (const m of L.metrics) {
        const v = val(s.metrics?.[m.key]);
        if (typeof v !== 'number') continue;
        const others = L.metrics.filter((o) => o !== m).map((o) => o.label.toLowerCase());
        for (const hit of t.matchAll(new RegExp(m.label.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'))) {
          // only "<label> 42", "<label>: 42", "<label> is now 42": a number further away is about something else
          if (/[\w.-]/.test(t[hit.index - 1] ?? '')) continue;
          const after = t.slice(hit.index + hit[0].length);
          const cut = others.reduce((a, o) => (a.includes(o) ? a.slice(0, a.indexOf(o)) : a), after);
          const n = new RegExp(`^(?:\\s*[:=]|\\s+(?:is|are|was|were|stays|stands|reaches|hits|now)\\b){0,3}\\s*${NUM}(?![\\w.,]\\d|[\\w])`).exec(cut);
          if (n && num(n[1].replace(/\.$/, '')) !== v) f('numbers-match-metrics', `step ${i + 1}`, `${m.label} ${n[1]} ≠ ${v}`);
        }
      }
    });

    // arithmetic
    steps.forEach((s, i) => {
      const t = stepText(s);
      const re = new RegExp(`${NUM}(?:\\s+[a-zA-Z]+)?\\s*([×x*÷/+−-])\\s*${NUM}(?:\\s+[a-zA-Z]+)?\\s*(=|≈|→)\\s*${NUM}`, 'g');
      for (const m of t.matchAll(re)) {
        const [a, op, b, , c] = [num(m[1]), m[2], num(m[3]), m[4], num(m[5])];
        const r = { '×': a * b, x: a * b, '*': a * b, '÷': a / b, '/': a / b, '+': a + b, '−': a - b, '-': a - b }[op];
        if (Math.abs(r - c) > Math.max(0.5, Math.abs(r) * 0.01)) f('arithmetic', `step ${i + 1}`, `${m[0]}: ${r}`);
      }
    });

    // changes-match-diff
    for (let i = 1; i < steps.length; i++) {
      const [p, s] = [steps[i - 1], steps[i]];
      const lines = (s.changes ?? []).map((c) => ({ sign: c[0], t: norm(c.slice(1)) }));
      // a line names a thing when one contains the other, or they share a significant word
      // (for a metric, a shared word counts only on a "~" line: "+ Consumer config" is not about "Consumer lag")
      const says = (label, signs, loose = signs) => lines.some((l) => signs.includes(l.sign) && (l.t.includes(norm(label)) || norm(label).includes(l.t) || (loose.includes(l.sign) && [...sig(label)].some((w) => sig(l.t).has(w)))));
      // or a line that quotes the metric's new value ("+ Billing’s position: 3")
      const others = (m) => L.metrics.filter((o) => o !== m).flatMap((o) => [...sig(o.label)]);
      const names = (v, m) => v != null && v !== '' && lines.some((l) => !others(m).some((w) => sig(l.t).has(w)) && new RegExp(`(?<![\\w.])${String(v).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w])`).test(l.t.replace(/(?<=\d),(?=\d{3})/g, '')));
      // a node drawn inside a zone that appears in the same step comes with it
      const added = Object.entries(s.scene.nodes).filter(([id]) => !p.scene.nodes[id]);
      const inNewZone = (n) => added.some(([, z]) => z !== n && z.type === 'zone' && n.x >= z.x - z.w / 2 && n.x <= z.x + z.w / 2 && n.y >= z.y - z.h / 2 && n.y <= z.y + z.h / 2);
      const before = new Set(Object.values(p.scene.nodes).map((n) => norm(labelOf(n))));
      for (const [id, n] of Object.entries(s.scene.nodes)) if (!p.scene.nodes[id] && !says(labelOf(n), ['+', '~']) && !inNewZone(n)) f('changes-match-diff', `step ${i + 1}`, `${id} added without a + line`);
      for (const [id, n] of Object.entries(p.scene.nodes)) if (!s.scene.nodes[id] && !says(labelOf(n), ['−', '-'])) f('changes-match-diff', `step ${i + 1}`, `${id} removed without a − line`);
      for (const m of L.metrics) if (val(p.metrics[m.key]) != null && JSON.stringify(val(p.metrics[m.key])) !== JSON.stringify(val(s.metrics[m.key])) && !says(m.label, ['~', '+', '−', '-'], ['~']) && !names(val(s.metrics[m.key]), m)) f('changes-match-diff', `step ${i + 1}`, `${m.label} changed unlisted`);
      for (const l of lines) if (l.sign === '+' && [...before].some((b) => b && (l.t === b || l.t.startsWith(`${b},`) || l.t.startsWith(`${b}:`)))) f('changes-match-diff', `step ${i + 1}`, `+ names an existing node`);
    }

    // continuity
    for (let i = 1; i < steps.length; i++) {
      const [p, s] = [steps[i - 1].scene.nodes, steps[i].scene.nodes];
      for (const [id, n] of Object.entries(s)) {
        const o = p[id];
        if (n.type !== 'log' || o?.type !== 'log') continue;
        // the same log only if the records both steps show mostly agree; otherwise the story moved to a new scene
        const lo = Math.max(n.from ?? 0, o.from ?? 0);
        const hi = Math.min(n.to ?? 0, o.to ?? 0);
        if (n.keys && o.keys) {
          let agree = 0;
          for (let off = lo; off < hi; off++) agree += n.keys[off - (n.from ?? 0)] === o.keys[off - (o.from ?? 0)] ? 1 : -1;
          if (hi <= lo || agree < 0) continue;
        }
        if ((n.to ?? 0) < (o.to ?? 0) || (n.from ?? 0) < (o.from ?? 0)) f('continuity', `step ${i + 1}`, `${id} shrank`);
        for (let off = Math.max(n.from ?? 0, o.from ?? 0); off < Math.min(n.to ?? 0, o.to ?? 0); off++) {
          const st = Object.entries(n.cells ?? {}).find(([k]) => { const [a, b = a] = k.split('-').map(Number); return off >= a && off <= b; })?.[1];
          if (st === 'gone' || st === 'tomb') continue;
          if (n.keys && o.keys && n.keys[off - (n.from ?? 0)] !== o.keys[off - (o.from ?? 0)]) f('continuity', `step ${i + 1}`, `${id} offset ${off} changed key`);
        }
      }
      if (i + 1 < steps.length) for (const id of Object.keys(p)) if (['box', 'log', 'zone'].includes(p[id].type) && !s[id] && steps[i + 1].scene.nodes[id] && !(steps[i].changes ?? []).some((c) => norm(c).includes(norm(labelOf(p[id]))))) f('continuity', `step ${i + 1}`, `${id} flickers`);
    }

    // cross-refs
    const me = ctx.subject?.lessons.find((l) => l.id === L.id);
    const order = me ? ctx.subject.lessons : [];
    const EARLIER = /\b(earlier|already|previous|saw|met)\b/i;
    const LATER = /\b(later|next|coming|upcoming|will)\b/i;
    steps.forEach((s, i) => {
      for (const str of [...s.body, s.callout?.text ?? '']) {
        const t = text(str);
        for (const M of order) {
          if (M.id === L.id) continue;
          for (const hit of t.matchAll(new RegExp(M.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'))) {
            const before = t.slice(0, hit.index).split(/(?<=[.!?:;”"])\s+/).at(-1).split(/\s+/).slice(-5).join(' '); // same sentence, close by
            const later = order.indexOf(M) > order.indexOf(me);
            if (EARLIER.test(before) && later) f('cross-refs', `step ${i + 1}`, `${M.title} is later`);
            if (LATER.test(before) && !later) f('cross-refs', `step ${i + 1}`, `${M.title} is earlier`);
            if (/next module/i.test(before) && +M.module.num !== +me.module.num + 1) f('cross-refs', `step ${i + 1}`, `${M.title} is not in the next module`);
          }
        }
      }
    });

    // term-before-definition
    const defined = new Map();
    steps.forEach((s, i) => { for (const m of s.body.join(' ').matchAll(/<span class="term">(.*?)<\/span>/g)) if (!defined.has(text(m[1]).toLowerCase())) defined.set(text(m[1]).toLowerCase(), i); });
    const titled = sig(L.title);
    for (const [t, at] of defined) if (![...sig(t)].every((w) => titled.has(w))) for (let i = 0; i < at; i++) if (new RegExp(`\\b${t}\\b`, 'i').test(stepText(steps[i]))) f('term-before-definition', `step ${i + 1}`, `${t} before step ${at + 1}`);

    // quiz-answerable
    const quiz = L.quiz ?? [];
    if (quiz.some((q) => q.goal != null)) L.goals.forEach((g, gi) => quiz.some((q) => q.goal === gi) || f('quiz-answerable', 'quiz', `goal ${gi + 1} has no question`));
    quiz.forEach((q, qi) => {
      const o = q.options.map((x) => norm(x));
      if (new Set(o).size !== o.length) f('quiz-answerable', `quiz ${qi + 1}`, 'duplicate options');
      if (q.solve) {
        const right = q.solve();
        const eq = q.options.map((x) => Number(text(x)) === right);
        if (eq.filter(Boolean).length !== 1 || !eq[q.answer]) f('quiz-answerable', `quiz ${qi + 1}`, 'not exactly one right option');
      }
    });

    // split-name, setting-scope, quoted-default (panels and sentences)
    const toBase = (name, v, unit) => {
      const u = (unit ?? '').toLowerCase();
      if (/\.ms$/.test(name)) return v * ({ '': 1, ms: 1, s: 1e3, min: 6e4, h: 3.6e6, d: 8.64e7, day: 8.64e7, days: 8.64e7 }[u] ?? NaN);
      if (/bytes$/.test(name)) {
        const k = L.units === 'decimal' ? 1000 : 1024;
        return v * ({ '': 1, b: 1, kb: k, mb: k ** 2, gb: k ** 3, kib: 1024, mib: 1024 ** 2, gib: 1024 ** 3 }[u] ?? NaN);
      }
      return u ? NaN : v;
    };
    const checkDefault = (name, value, at, scope) => {
      const all = scopesOf(truth[name]);
      const defaults = (scope && scope in all ? [all[scope]] : Object.values(all)).filter((d) => /^-?\d+(\.\d+)?$/.test(String(d ?? '')));
      if (!defaults.length) return; // no numeric default to compare against
      const m = /^(\d[\d,]*(?:\.\d+)?)\s*([a-zA-Z]+)?$/.exec(value.trim());
      if (!m || !defaults.some((d) => toBase(name, num(m[1]), m[2]) === Number(d))) f('quoted-default', at, `${name} default ${value} ≠ ${defaults.join(' or ')}`);
    };
    const inScope = (name, sc) => !truth[name] || sc in scopesOf(truth[name]);
    steps.forEach((s, i) => {
      const at = `step ${i + 1}`;
      for (const n of Object.values(s.scene.nodes)) {
        if (n.type !== 'panel') continue;
        n.lines.forEach((l, k) => { if (k > 0 && /^\s*\.[a-z][a-z0-9.]*(\s|=|$)/.test(l) && /[a-z0-9]\s*$/.test(n.lines[k - 1])) f('split-name', at, `split: ${n.lines[k - 1]} / ${l}`); });
        const sc = /(producer|consumer|topic|broker|streams|connect)\b.*config/i.exec(n.title)?.[1]?.toLowerCase();
        for (const l of n.lines) for (const [name] of l.matchAll(/[a-z][a-z0-9]*(?:\.[a-z0-9]+)+/g)) {
          const aside = /^\s*#.*\b(producer|consumer|topic|broker|streams|connect)\b/i.exec(l); // "# consumer: …" in a producer panel
          if (sc && !aside && !inScope(name, sc)) f('setting-scope', at, `${name} is not a ${sc} setting`);
          if (/\(defaults\)/.test(n.title)) { const v = /=\s*(.+)$/.exec(l); if (v) checkDefault(name, v[1], at, sc); }
        }
      }
      const t = text(s.body.join(' '));
      for (const m of t.matchAll(/([a-z][a-z0-9]*(?:\.[a-z0-9]+)+) is an? (producer|consumer|topic|broker) setting/g)) if (!inScope(m[1], m[2])) f('setting-scope', at, `${m[1]} is not a ${m[2]} setting`);
      for (const m of t.matchAll(/([a-z][a-z0-9]*(?:\.[a-z0-9]+)+) defaults to (\d[\d,]*(?:\.\d+)?(?: ?[a-zA-Z]+)?)/g)) checkDefault(m[1], m[2], at);
    });

    // metric-shape
    for (const m of L.metrics) {
      const vs = steps.map((s) => val(s.metrics[m.key]));
      if (!m.constant && new Set(vs.map((v) => JSON.stringify(v))).size < 2) f('metric-shape', 'metrics', `${m.label} never changes`);
      if (m.unit && vs.some((v) => v != null && typeof v !== 'number')) f('metric-shape', 'metrics', `${m.label} has a unit but a non-number value`);
    }

    // diagram-matches-text
    steps.forEach((s, i) => {
      for (const [id, l] of Object.entries(s.scene.links ?? {})) {
        const a = s.scene.nodes[l.from];
        const b = s.scene.nodes[l.to];
        if (!a || !b || l.heads === 'both') continue;
        if (/\b(read|fetch|consume|poll)/i.test(l.label ?? '') && b.type === 'log' && a.type !== 'log') f('diagram-matches-text', `step ${i + 1}`, `${id} reads into a log`);
        if (/\b(write|produce|append|send)/i.test(l.label ?? '') && a.type === 'log' && b.type !== 'log') f('diagram-matches-text', `step ${i + 1}`, `${id} writes out of a log`);
      }
    });

    // goal-step
    const STOP = new Set('a an the is are what how why when while of in to and or it its does do every gets'.split(' '));
    const words = (s) => new Set(norm(s).split(/[^a-z0-9]+/).filter((w) => w && !STOP.has(w)).map((w) => w.replace(/s$/, '')));
    const stepWords = steps.map((s) => new Set([...words(s.title), ...[...s.body.join(' ').matchAll(/<span class="term">(.*?)<\/span>/g)].flatMap((m) => [...words(m[1])])]));
    L.goals.forEach((g, gi) => {
      const gw = words(g.text);
      const ov = stepWords.map((w) => [...gw].filter((x) => w.has(x)).length);
      const best = ov.indexOf(Math.max(...ov));
      if (!ov[g.step - 1] || ov[g.step - 1] * 2 < ov[best]) f('goal-step', `goal ${gi + 1}`, `goal points at step ${g.step}, best ${best + 1}`);
    });

    // step-changes-something
    const same = (a, b) => JSON.stringify({ n: a.scene.nodes, l: a.scene.links, m: a.metrics }) === JSON.stringify({ n: b.scene.nodes, l: b.scene.links, m: b.metrics });
    for (let i = 1; i < last; i++) if (same(steps[i], steps[i - 1])) f('step-changes-something', `step ${i + 1}`, 'nothing changed');
    if (last >= 1 && !same(steps[last], steps[last - 1]) && !steps[last].changes?.length) f('step-changes-something', 'recap', 'recap differs from the last step without changes');

    // claims
    steps.forEach((s, i) => {
      const t = stepText(s);
      for (const c of ctx.claims ?? []) for (const m of t.matchAll(new RegExp(c.pattern, 'g'))) if (m[1] !== c.value) f('claims', `step ${i + 1}`, `${c.id}: ${m[1]}`);
    });

    // long-text
    steps.forEach((s, i) => {
      const t = text([...s.body, s.callout?.text ?? ''].join(' '));
      for (const tok of t.split(/\s+/)) if (tok.length > 36) f('long-text', `step ${i + 1}`, `token ${tok}`);
      for (const sen of t.split(/(?<=[.!?])\s+/)) if (sen.split(/\s+/).filter(Boolean).length > 25) f('long-text', `step ${i + 1}`, 'sentence over 25 words');
    });
  }
  return out;
}

/** A subject's checking context: its outline, ground truth (`facts`) and claims, from its subject.js. */
export async function subjectContext(subject) {
  const { readFileSync } = await import('node:fs');
  const { subjectUrl } = await import('../engine/outline.js');
  let truth = {};
  if (subject.facts?.source) {
    const raw = JSON.parse(readFileSync(new URL(subject.facts.source, subjectUrl(subject))));
    truth = raw.names ?? raw.configs ?? raw;
  }
  const claims = (subject.claims ?? []).map((c) => ({ ...c, pattern: new RegExp(c.pattern) }));
  return { subject, truth, claims };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { subjects, lessonUrl } = await import('../engine/outline.js');
  const args = process.argv.slice(2);
  const listAll = args.includes('--all');
  const only = args.filter((a) => !a.startsWith('--'));
  const picked = (s, l) => !only.length || only.includes(s.id) || only.includes(`${s.id}/${l.id}`);
  const one = only.some((a) => a.includes('/'));
  const unknown = only.filter((a) => !subjects.some((s) => s.id === a || s.lessons.some((l) => `${s.id}/${l.id}` === a)));
  if (unknown.length) {
    console.error(`Not in the outline: ${unknown.join(', ')}. Name a subject, or a lesson as <subject>/<lesson>.`);
    process.exit(1);
  }
  let checked = 0;
  const likely = [];
  const review = [];
  const shown = [];
  for (const subject of subjects) {
    const lessons = [];
    for (const entry of subject.lessons) if (!entry.planned && picked(subject, entry)) lessons.push((await import(lessonUrl(subject, entry.id))).default);
    if (!lessons.length) continue;
    checked += lessons.length;
    const all = checkContent(lessons, await subjectContext(subject)).map((x) => ({ ...x, lesson: `${subject.id}/${x.lesson}` }));
    likely.push(...all.filter((x) => x.level === 'likely'));
    review.push(...all.filter((x) => x.level === 'review'));
    shown.push(...all.filter((x) => listAll || one || x.level === 'likely'));
  }
  const by = new Map();
  for (const x of shown) (by.get(x.lesson) ?? by.set(x.lesson, []).get(x.lesson)).push(x);
  for (const [id, list] of by) {
    console.log(`\n${id}`);
    for (const x of list) console.log(`  ${x.level === 'likely' ? '!' : '·'} ${x.rule.padEnd(22)} ${x.at.padEnd(8)} ${x.message}`);
  }
  if (review.length && !listAll && !one) {
    const per = new Map();
    for (const x of review) per.set(x.rule, (per.get(x.rule) ?? 0) + 1);
    console.log(`\nto review (--all lists them): ${[...per].map(([r, n]) => `${r} ${n}`).join(' · ')}`);
  }
  const s = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  console.log(`\n${s(checked, 'lesson')} · ${s(likely.length, 'likely mistake')} (!) · ${review.length} to review (·)`);
  process.exitCode = likely.length ? 1 : 0;
}
