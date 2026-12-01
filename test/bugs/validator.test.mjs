// Bugs in scripts/validate.mjs: false negatives and false positives (B21, B22, B24,
// B27, B29, B32, B33). The validator runs in-process (test/bugs/harness.mjs) on
// generated outlines and lessons: the script's own source with the outline and the
// file system swapped for generated ones. The first test checks that this harness
// prints exactly what the CLI prints in a temp copy of the repo.
//
// Passing tests were confirmed against the pre-fix code by mutating validate.mjs in a
// temp copy and running this file there (mutation noted on each test). Open bugs are
// `todo` tests; their messages hold the minimal failing input fast-check found.

import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { fc, boxArb, linkOpts } from '../arb.mjs';
import { box, link, scene } from '../../engine/kit.js';
import { CANVAS, bbox, rectOf, linkPoints, textW } from '../../engine/geometry.js';
import { validate, outlineOf, whyCache, lessonFor, load, evalModule, tempRepo, topicSource, lessonSource, internals, VIRTUAL, OPEN } from './harness.mjs';
import { outlineArb, richTitleArb, encodingArb, readerText, optionOf, givesAway } from './gen.mjs';
import { polyHitsRect, along, rectsOverlap } from './geo.mjs';

const { drawLink } = await internals('engine/stage.js', ['drawLink']);

/** Written lessons for every spec with a file; the recap names the next lesson unless nextCallout is false. */
async function lessonsFor(topic, specs) {
  const outline = await outlineOf(topic);
  const out = {};
  for (const s of specs) if (s.file) out[s.id] = await lessonFor(s, outline.nextLesson(s.id), { nextCallout: s.nextCallout });
  return { outline, lessons: out };
}

const single = (lessons) => ({ meta: { id: 'gen', title: 'G' }, courses: [{ id: 'c', title: 'C', modules: [{ id: 'm', title: 'M', lessons }] }], pages: [] });

test('harness: in-process validate.mjs prints what the CLI prints', async () => {
  const [{ topic, specs }] = fc.sample(outlineArb(), { numRuns: 1, seed: 42 });
  const { lessons } = await lessonsFor(topic, specs);
  const inproc = await validate(topic, lessons);
  const repo = tempRepo();
  try {
    repo.rm('content/lessons');
    repo.write('content/topic.js', topicSource(topic));
    for (const [id, L] of Object.entries(lessons)) repo.write(`content/lessons/${id}.js`, lessonSource(L));
    const cli = repo.node('scripts/validate.mjs');
    assert.equal(inproc.text.trim(), cli.out.trim());
    assert.equal(inproc.code, cli.code);
  } finally {
    repo.dispose();
  }
});

// ── B21 ──────────────────────────────────────────────────────────────────────

/** Does the validator say the recap's "next" callout fails to name the next lesson, `title`? */
async function nextWarning(title, calloutHtml) {
  const L = await whyCache();
  L.steps[L.steps.length - 1].callout = { kind: 'next', text: calloutHtml };
  const r = await validate(single([{ id: 'why-cache', title: 'Why Cache' }, { id: 'nxt', title, planned: true }]), { 'why-cache': L });
  return (r.byLesson['why-cache'] ?? []).some((m) => /does not name the next lesson/.test(m));
}

test('B21 the "next lesson" check reads titles as a reader sees them', { todo: 'open: entities are decoded now, but typographic and straight quotes are not matched; shrunk: title "\\"a" written "Next up: “a." is reported as not naming it' }, async () => {
  await fc.assert(
    fc.asyncProperty(richTitleArb.chain((t) => fc.tuple(fc.constant(t), encodingArb(t))), async ([t, enc]) => {
      assert.equal(readerText(enc), readerText(t), 'generator: the encoding reads as the title');
      assert.equal(await nextWarning(t, `Next up: ${enc}. One line of why.`), false, `"${enc}" names "${t}"`);
    }),
    OPEN,
  );
  // and it still rejects a callout naming another title
  await fc.assert(
    fc.asyncProperty(richTitleArb, richTitleArb, async (t, other) => {
      fc.pre(!readerText(other).toLowerCase().includes(readerText(t).toLowerCase()));
      assert.equal(await nextWarning(t, `Next up: <b>${other.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</b>.`), true);
    }),
    { numRuns: 50 },
  );
});

// ── B22 ──────────────────────────────────────────────────────────────────────

async function quizWarnings(quiz) {
  const L = await whyCache();
  L.quiz = quiz;
  const r = await validate(single([{ id: 'why-cache', title: 'Why Cache' }, { id: 'nxt', title: 'Expiry & Invalidation', planned: true }]), { 'why-cache': L });
  return (r.byLesson['why-cache'] ?? []).filter((m) => m.startsWith('! quiz'));
}

test('B22 the quiz give-away check catches a right option that stands out either way', { todo: 'open: the 1.6× longer / 0.5× shorter thresholds miss a right option that is visibly the longest (the when-not-kafka Q2 case); shrunk: lengths [29, 5, 19], answer 0 → no warning' }, async () => {
  const item = fc.record({ lens: fc.array(fc.integer({ min: 5, max: 120 }), { minLength: 3, maxLength: 4 }), pick: fc.nat() });
  await fc.assert(
    fc.asyncProperty(item, async ({ lens, pick }) => {
      const answer = pick % lens.length;
      const q = { q: 'Which one?', options: lens.map(optionOf), answer, why: 'Because.' };
      const filler = (a) => ({ q: 'Filler?', options: [optionOf(20, 0), optionOf(20, 1), optionOf(20, 2)], answer: a, why: 'Because.' });
      const warned = (await quizWarnings([q, filler(1), filler(2)])).some((m) => m.startsWith('! quiz 1:'));
      assert.equal(warned, givesAway(lens, answer), `lengths ${JSON.stringify(lens)}, answer ${answer}`);
    }),
    OPEN,
  );
});

// Confirmed: failed while only "every answer in the same position" was checked (shrunk:
// answers [1, 1, 0, 1] passed); validate.mjs now warns at ≥ 75% in one position (n ≥ 4).
test('B22 the quiz check warns when one position holds most right answers', async () => {
  await fc.assert(
    fc.asyncProperty(fc.array(fc.nat(2), { minLength: 3, maxLength: 5 }), async (answers) => {
      const quiz = answers.map((a) => ({ q: 'Which one?', options: [optionOf(20, 0), optionOf(20, 1), optionOf(20, 2)], answer: a, why: 'Because.' }));
      const most = Math.max(...[0, 1, 2].map((p) => answers.filter((a) => a === p).length));
      const warned = (await quizWarnings(quiz)).some((m) => m.startsWith('! quiz:'));
      assert.equal(warned, most > Math.ceil(answers.length / 2), `answers ${JSON.stringify(answers)}`);
    }),
    OPEN,
  );
});

// ── B24 (validator half; the browser half is in app.test.mjs) ─────────────────

// Mutation: drop the `if (entry.planned)` branches (every missing file is an error, a
// planned lesson with a file is silently skipped) → fails at once.
test('B24 the validator reports exactly the lessons whose file disagrees with planned', async () => {
  await fc.assert(
    fc.asyncProperty(outlineArb(), async ({ topic, specs }) => {
      const { lessons } = await lessonsFor(topic, specs);
      const r = await validate(topic, lessons);
      for (const s of specs) {
        const msgs = r.byLesson[s.id] ?? [];
        assert.equal(msgs.some((m) => /^✗ .*is missing/.test(m)), !s.planned && !s.file, `${s.id} planned=${s.planned} file=${s.file}: ${msgs}`);
        assert.equal(msgs.some((m) => /^! .*still says planned/.test(m)), s.planned && s.file, `${s.id} planned=${s.planned} file=${s.file}: ${msgs}`);
      }
      assert.equal(r.code, specs.some((s) => !s.planned && !s.file) ? 1 : r.code);
    }),
    { numRuns: 60 },
  );
});

// ── B27 ──────────────────────────────────────────────────────────────────────

/** scripts/new-lesson.mjs in-process: the lesson source it writes for `id` in `topic`. */
async function scaffold(topic, id) {
  const written = {};
  const fs = {
    existsSync: () => false,
    readFileSync: (p) => (String(p) === '/virtual/content/topic.js' ? topicSource(topic) : ''),
    writeFileSync: (p, s) => (written[String(p)] = s),
  };
  const outline = await outlineOf(topic);
  await load('scripts/new-lesson.mjs', { inject: { 'node:fs': fs, '../engine/outline.js': outline }, argv: [id], url: `${VIRTUAL}scripts/new-lesson.mjs`, exports: false });
  return { lesson: written[`/virtual/content/lessons/${id}.js`], outline: written['/virtual/content/topic.js'] };
}

// Confirmed: this failed against the skeleton that wrote `metrics: { a: TODO_NUMBER, b:
// TODO_NUMBER }` with TODO_NUMBER = 0 (shrunk: every text TODO replaced, one metric left
// at TODO_NUMBER → no warning). new-lesson now writes the string 'TODO' as a metric value.
test('B27 a draft counts as a draft while any placeholder is left, numeric ones included', async () => {
  const topic = single([{ id: 'draft', title: 'Draft', planned: true }]);
  const { lesson: src } = await scaffold(topic, 'draft');
  // placeholders: TODO_NUMBER (old skeleton), a quoted 'TODO' metric value, and TODO in text
  const decl = /const TODO_NUMBER = [^;]*;[^\n]*/.exec(src)?.[0];
  const body = decl ? src.replace(decl, '@DECL@') : src;
  const tokens = [...body.matchAll(/TODO_NUMBER|(?<=metrics: \{[^}\n]*)'TODO'|TODO/g)].map((m) => ({ at: m.index, text: m[0], num: m[0] !== 'TODO' }));
  const textIdx = tokens.flatMap((t, i) => (t.num ? [] : [i]));
  const numIdx = tokens.flatMap((t, i) => (t.num ? [i] : []));
  assert.ok(numIdx.length > 0, 'the skeleton has metric placeholders');
  const written = single([{ id: 'draft', title: 'Draft' }]);
  await fc.assert(
    fc.asyncProperty(fc.oneof(fc.constant([]), fc.subarray(textIdx)), fc.subarray(numIdx), async (keepText, keepNum) => {
      const keep = new Set([...keepText, ...keepNum]);
      let out = '';
      let last = 0;
      tokens.forEach((t, i) => {
        out += body.slice(last, t.at) + (keep.has(i) ? t.text : t.num ? '7' : 'Done');
        last = t.at + t.text.length;
      });
      out = out + body.slice(last);
      if (decl) out = out.replace('@DECL@', decl);
      const L = (await evalModule(out)).default;
      const r = await validate(written, { draft: L });
      const draft = (r.byLesson.draft ?? []).some((m) => /TODO/.test(m));
      assert.equal(draft, keep.size > 0, `kept ${keep.size} placeholders (${keepNum.length} metric values)`);
    }),
    { numRuns: 60 },
  );
});

// ── B29 ──────────────────────────────────────────────────────────────────────

// Mutation: `const isFinal = entry.id === lessons[lessons.length - 1].id;` (last of the
// whole site, not of its course) → fails: the last lesson of course 1 is told to name a next lesson.
test('B29 a recap needs a "next" callout iff its course has a following lesson', async () => {
  const written = fc.record({ planned: fc.constant(false), file: fc.constant(true), nextCallout: fc.boolean() });
  await fc.assert(
    fc.asyncProperty(outlineArb(written), async ({ topic, specs }) => {
      const { outline, lessons } = await lessonsFor(topic, specs);
      const r = await validate(topic, lessons);
      for (const s of specs) {
        const next = outline.nextLesson(s.id);
        const course = outline.findCourse(s.course);
        assert.equal(next == null, course.lessons[course.lessons.length - 1].id === s.id, 'nextLesson is null exactly at the course end');
        if (next) assert.equal(next.course.id, s.course, 'nextLesson stays in the course');
        const asked = (r.byLesson[s.id] ?? []).some((m) => /needs a callout of kind "next"/.test(m));
        assert.equal(asked, !!next && !s.nextCallout, `${s.id}: next=${next?.id} callout=${s.nextCallout}`);
      }
    }),
    { numRuns: 60 },
  );
});

// ── B32, B33: diagram defects the validator does not see ─────────────────────

/** Validator messages about step 1 when its scene is `sc` (the rest of why-cache unchanged). */
async function sceneMessages(sc) {
  const L = await whyCache();
  L.steps[0].scene = sc;
  const r = await validate(single([{ id: 'why-cache', title: 'Why Cache' }, { id: 'nxt', title: 'Expiry & Invalidation', planned: true }]), { 'why-cache': L });
  return (r.byLesson['why-cache'] ?? []).filter((m) => /^. step 1\b/.test(m));
}

const onCanvas = (n) => {
  const b = bbox(n);
  return b.x0 >= 0 && b.y0 >= 0 && b.x1 <= CANVAS.w && b.y1 <= CANVAS.h;
};
const apart = (nodes) => nodes.every((a, i) => nodes.every((b, j) => j <= i || !rectsOverlap(bbox(a), bbox(b), 4)));
const valid = (nodes) => nodes.every(onCanvas) && apart(nodes);
const shrink = (r, d) => ({ x0: r.x0 + d, y0: r.y0 + d, x1: r.x1 - d, y1: r.y1 - d });

/** The label pill a link draws, from drawLink's own SVG. */
function labelRect(l, pts) {
  const m = /<g class="link__label[^"]*"><rect x="([-\d.e]+)" y="([-\d.e]+)" width="([-\d.e]+)" height="([-\d.e]+)"/.exec(drawLink(l, pts));
  return m && { x0: +m[1], y0: +m[2], x1: +m[1] + +m[3], y1: +m[2] + +m[4] };
}

const routing = linkOpts.map(({ label, labelAt, ...o }) => o);
const placedBox = fc.record({ x: fc.integer({ min: 70, max: 730 }), y: fc.integer({ min: 40, max: 460 }), label: fc.constantFrom('a', 'Billing', 'Cache server') }).map(({ x, y, label }) => box(x, y, label));

// Confirmed: failed against the validator before this session's fix: only straight, level links were checked (shrunk: box a, box b, an elbow a→b, box c on its middle run → no message).
test('B32 (i) the validator flags a link that runs through a third node', async () => {
  await fc.assert(
    fc.asyncProperty(placedBox, placedBox, routing, fc.nat(), fc.double({ min: 0.2, max: 0.8, noNaN: true }), fc.constantFrom('c', 'Shipping'), async (a, b, o, seg, t, label) => {
      const pts = linkPoints(o, a, b);
      const i = seg % (pts.length - 1);
      const p = { x: pts[i].x + (pts[i + 1].x - pts[i].x) * t, y: pts[i].y + (pts[i + 1].y - pts[i].y) * t };
      const c = box(Math.round(p.x), Math.round(p.y), label);
      fc.pre(valid([a, b, c]) && polyHitsRect(pts, shrink(rectOf(c), 2)));
      const msgs = await sceneMessages(scene({ a, b, c }, { l: link('a', 'b', o) }));
      assert.ok(msgs.some((m) => m.includes('"l"') && m.includes('"c"')), `link a→b ${JSON.stringify(pts)} crosses c at ${c.x},${c.y}; messages: ${msgs}`);
    }),
    { ...OPEN, numRuns: 100 },
  );
});

// Confirmed: failed before validate.mjs checked link labels (shrunk: two "TLS" links merging into
// one box, pills at the same spot → no message).
test('B32 (ii) the validator flags link labels that overlap each other', async () => {
  await fc.assert(
    fc.asyncProperty(placedBox, placedBox, placedBox, fc.double({ min: 0.6, max: 1, noNaN: true }), fc.double({ min: 0.6, max: 1, noNaN: true }), async (a, b, c, t1, t2) => {
      fc.pre(valid([a, b, c]));
      const l1 = link('a', 'c', { label: 'TLS', labelAt: t1 });
      const l2 = link('b', 'c', { label: 'TLS', labelAt: t2 });
      const r1 = labelRect(l1, linkPoints(l1, a, c));
      const r2 = labelRect(l2, linkPoints(l2, b, c));
      fc.pre(rectsOverlap(r1, r2, -1)); // by more than 1 px: anti-aliasing slack
      const msgs = await sceneMessages(scene({ a, b, c }, { l1, l2 }));
      assert.ok(msgs.some((m) => m.includes('"l1"') && m.includes('"l2"')), `labels ${JSON.stringify(r1)} and ${JSON.stringify(r2)} overlap; messages: ${msgs}`);
    }),
    { ...OPEN, numRuns: 100 },
  );
});

// Confirmed: failed against the validator before this session's fix: labels were not checked (shrunk: box a → box b, labelAt 0, the pill on a → no message).
test('B32 (iii) the validator flags a link label drawn over a node', async () => {
  await fc.assert(
    fc.asyncProperty(placedBox, placedBox, fc.option(placedBox, { nil: null }), routing, fc.double({ min: 0, max: 1, noNaN: true }), async (a, b, c, o, t) => {
      const nodes = c ? { a, b, c } : { a, b };
      fc.pre(valid(Object.values(nodes)));
      const l = link('a', 'b', { ...o, label: 'reads', labelAt: t });
      const r = labelRect(l, linkPoints(l, a, b));
      const hit = Object.entries(nodes).find(([, n]) => rectsOverlap(r, bbox(n), -1)); // by more than 1 px
      fc.pre(!!hit);
      const msgs = await sceneMessages(scene(nodes, { l }));
      assert.ok(msgs.some((m) => m.includes('"l"') && m.includes(`"${hit[0]}"`)), `label ${JSON.stringify(r)} covers ${hit[0]}; messages: ${msgs}`);
    }),
    { ...OPEN, numRuns: 100 },
  );
});

// Confirmed: failed against the validator before this session's fix: labels were not checked (shrunk: two boxes 8 px apart, link label "ep" → no message).
test('B32 (iv) the validator flags a link label longer than the stretch it sits on', async () => {
  await fc.assert(
    fc.asyncProperty(placedBox, fc.integer({ min: 8, max: 20 }), fc.constantFrom('Billing', 'Cache server'), fc.constantFrom('ep', 'agg', 'replicate'), async (a, gap, bl, text) => {
      const wa = rectOf(a).x1 - a.x;
      const b0 = box(0, a.y, bl);
      const b = box(Math.round(a.x + wa + gap + (rectOf(b0).x1 - b0.x)), a.y, bl);
      fc.pre(valid([a, b]));
      const l = link('a', 'b', { label: text });
      const pts = linkPoints(l, a, b);
      const r = labelRect(l, pts);
      const seg = pts[along(pts, 0.5).seg];
      const next = pts[along(pts, 0.5).seg + 1];
      fc.pre(r.x0 < Math.min(seg.x, next.x) || r.x1 > Math.max(seg.x, next.x));
      const msgs = await sceneMessages(scene({ a, b }, { l }));
      assert.ok(msgs.some((m) => m.includes('"l"')), `label "${text}" is ${r.x1 - r.x0} px on a ${gap} px link; messages: ${msgs}`);
    }),
    { ...OPEN, numRuns: 50 },
  );
});

// Confirmed: failed before validate.mjs compared text with w (shrunk: box(400,250,"a a  ",{w:60})
// → no message). The threshold is where drawBox's text leaves the rectangle: centred text
// needs 6 px a side; with an icon the text starts 38 px in. (The ledger's 28 / 50 is the
// auto-size margin, which is roomier than "does not overflow".)
test('B33 the validator flags box text wider than an explicit box width', async () => {
  const labels = fc.stringMatching(/^[a-z][a-z ]{0,17}$/);
  await fc.assert(
    fc.asyncProperty(labels, fc.option(labels, { nil: undefined }), fc.boolean(), fc.integer({ min: 60, max: 200 }), async (label, sub, icon, w) => {
      const n = box(400, 250, label, { w, ...(sub ? { sub } : {}), ...(icon ? { icon: 'db' } : {}) });
      const need = Math.max(textW(label, 13), textW(sub, 10.5)) + (icon ? 44 : 12);
      const msgs = await sceneMessages(scene({ x: n }));
      assert.equal(msgs.some((m) => m.startsWith('✗') && m.includes('"x"')), need > w, `text needs ${need} px in w ${w}; messages: ${msgs}`);
    }),
    OPEN,
  );
});

// ── B52 ──────────────────────────────────────────────────────────────────────

/** Run a script with stdout on a pipe whose reader starts 300 ms late, like `| less`. */
function slowPipe(cwd, script) {
  const r = spawnSync('bash', ['-c', `set -o pipefail; "${process.execPath}" ${script} | (sleep 0.3; cat)`], { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 60000 });
  return { code: r.status, out: r.stdout + r.stderr };
}

// Reported by the engine refactor: validate.mjs ended with process.exit(), which on a pipe
// exits before stdout drains, so a long report (over the 64 KB pipe buffer) was cut off.
// Mutation: `process.exit(errors ? 1 : 0)` in place of `process.exitCode = …` → fails:
// the piped CLI output stops partway through.
test('B52 validate output is complete when piped, however long', async () => {
  const world = fc.record({ n: fc.integer({ min: 8, max: 14 }), bad: fc.integer({ min: 4, max: 8 }), tone: fc.constantFrom('neon', 'mauve', 'chartreuse') });
  await fc.assert(
    fc.asyncProperty(world, async ({ n, bad, tone }) => {
      const specs = Array.from({ length: n }, (_, i) => ({ id: `l${i + 1}`, title: `Lesson ${i + 1}` }));
      const topic = single(specs);
      const outline = await outlineOf(topic);
      const lessons = {};
      for (const s of specs) {
        const L = await lessonFor(s, outline.nextLesson(s.id));
        // many errors: every step gets `bad` nodes with an unknown tone, and a bad metric
        for (const step of L.steps) {
          for (let k = 0; k < bad; k++) step.scene.nodes[`bad${k}`] = box(60 + k * 2, 480, 'x', { tone });
          step.metrics.nope = 1;
        }
        lessons[s.id] = L;
      }
      const inproc = await validate(topic, lessons);
      const repo = tempRepo();
      try {
        repo.rm('content/lessons');
        repo.write('content/topic.js', topicSource(topic));
        for (const [id, L] of Object.entries(lessons)) repo.write(`content/lessons/${id}.js`, lessonSource(L));
        const cli = slowPipe(repo.dir, 'scripts/validate.mjs'); // a pipe whose reader lags, like `| less`
        assert.ok(inproc.text.length > 65536, `the report should outgrow a pipe buffer (${inproc.text.length} bytes)`);
        assert.equal(cli.out.trim().length, inproc.text.trim().length, `piped output was cut off: ${cli.out.length} of ${inproc.text.length} bytes; tail ${JSON.stringify(cli.out.slice(-200))}`);
        assert.equal(cli.out.trim(), inproc.text.trim());
        assert.equal(cli.code, 1);
      } finally {
        repo.dispose();
      }
    }),
    { numRuns: 3 },
  );
});

// ── B55 ──────────────────────────────────────────────────────────────────────
// Found moving the Kafka course: a down box's ✕ badge sits on its top-right corner, but
// the zone-label check used the union of box and badge, a band across the whole box.
// Mutation: coversStrip() → overlaps(strip, b) → fails (the badge is right of the label).

async function stripErrors(nodes) {
  const L = await whyCache();
  const s = L.steps[0];
  s.scene = scene({ ...s.scene.nodes, ...nodes }, {});
  s.scene.flows = [];
  const r = await validate(single([{ id: 'why-cache', title: 'Why Cache' }, { id: 'nxt', title: 'Expiry & Invalidation', planned: true }]), { 'why-cache': L });
  return (r.byLesson['why-cache'] ?? []).filter((m) => /covers the label of zone/.test(m));
}

test('B55 the zone-label check tests a down box and its ✕ badge apart', async () => {
  const { zone } = await import('../../engine/kit.js');
  // a zone at the bottom of the canvas, clear of the sample's nodes; its label strip is
  // the top 26 px from its left edge to just past the label
  const z = zone(400, 452, 300, 120, 'Workers', { tone: 'slate' });
  const top = 452 - 60;
  // a wide box under the label, its body 4 px below the strip; the badge reaches 7 px
  // above the body, onto the strip's height, but at the right end, past the label
  assert.deepEqual(await stripErrors({ z, w: box(360, top + 26 + 4 + 20, 'Task', { w: 200, h: 40, state: 'down' }) }), []);
  // the same box, but the body itself on the strip
  assert.equal((await stripErrors({ z, w: box(330, top + 26 - 4 + 20, 'Task', { w: 120, h: 40 }) })).length, 1);
  // the badge itself on the strip: a narrow down box right under the label
  assert.equal((await stripErrors({ z, w: box(300, top + 26 + 2 + 20, 'T', { w: 60, h: 40, state: 'down' }) })).length, 1);
});
