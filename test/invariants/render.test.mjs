// What the stage really draws, measured in a headless browser, against what
// geometry.bbox() says it draws. The validator's canvas and overlap checks use bbox()
// only, so they are sound exactly when every drawn node fits in its bbox().
// One browser session for the whole file. Skipped when no Chromium-based browser is found.
// Method: fast-check over generated nodes and scenes (evidence), and exhaustive checks
// over the sample outline's routes (test/fixtures, served from a temp copy of the repo).

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { findBrowser, openBrowser } from '../../scripts/browser.mjs';
import { fc, boxArb, logArb, zoneArb, panelArb, noteArb, linkOpts } from '../arb.mjs';
import { validator, tempRepo } from '../support.mjs';
import { CANVAS, bbox, textW, zoneLabelW, overlaps, contains } from '../../engine/geometry.js';
import { box, log, zone, panel, note, link, mark, scene } from '../../engine/kit.js';

// the sample site (test/fixtures), not the repo's content/ (B54)
const site = tempRepo();
const { subjects, lessons, pages } = await import(`${site.url}engine/outline.js`);

const browser = findBrowser();
const skip = browser ? false : 'no Chromium-based browser found';
const TOL = 1; // px: getBBox rounds glyph boxes; textW matches the face to 0.05 % (R2g)
const RUNS = 400;

let b;
let validateScene;
before(async () => {
  ({ validateScene } = await validator());
  if (skip) return;
  b = await openBrowser({ width: 1440, height: 900, root: site.dir });
  await b.goto('#/');
  // Draw a scene with the real Stage (and the real styles), off to the side, and
  // return each node's drawn box in canvas coordinates (getBBox: fill geometry, no stroke).
  await b.eval(`window.__draw = async (sc) => {
    const { Stage } = await import('/engine/stage.js');
    if (!window.__st) {
      const host = document.createElement('div');
      host.style.cssText = 'position:fixed;left:0;top:0;width:800px;height:500px;z-index:99;background:var(--stage)';
      document.body.append(host);
      window.__st = new Stage(host);
    }
    const st = window.__st;
    st.clear();
    try { st.goTo(sc); } catch (e) { return { error: String(e) }; }
    const out = {};
    for (const [id, n] of Object.entries(sc.nodes)) {
      const r = st.nodes.get(id).inner.getBBox();
      out[id] = { x0: n.x + r.x, y0: n.y + r.y, x1: n.x + r.x + r.width, y1: n.y + r.y + r.height };
    }
    return out;
  }; 1`);
});
after(async () => {
  await b?.close();
  site.rm();
});

const draw = (sc) => b.eval(`__draw(${JSON.stringify({ links: {}, flows: [], ...sc })})`);
const drawOne = async (n) => (await draw({ nodes: { n } })).n;
const grow = (r, e) => ({ x0: r.x0 - e, y0: r.y0 - e, x1: r.x1 + e, y1: r.y1 + e });
const fmt = (r) => `x ${r.x0.toFixed(1)}…${r.x1.toFixed(1)}, y ${r.y0.toFixed(1)}…${r.y1.toFixed(1)}`;
const fits = async (n) => {
  const d = await drawOne(n);
  return contains(grow(bbox(n), TOL), d) || `drawn ${fmt(d)} is outside bbox ${fmt(bbox(n))}`;
};
const property = (arb) => fc.asyncProperty(arb, async (n) => {
  const r = await fits(n);
  if (r !== true) throw new Error(r);
});
const check = (arb, numRuns = RUNS) => fc.assert(property(arb), { numRuns, seed: 20261201 });
/** Accepted by the validator: no errors for this scene. */
const accepted = (sc) => validateScene(sc).errors;

// ── R1: drawn ⊆ bbox, per node type, for every node the validator accepts ────

/** The validator accepts the node on its own, wherever it is (canvas errors aside). */
const POSITION = /reaches outside the/;
const alone = (n) => validateScene(scene({ n })).errors.filter((e) => !POSITION.test(e)).length === 0;
const sized = (arb) => fc.tuple(arb, fc.option(fc.integer({ min: 30, max: 320 }), { nil: undefined }), fc.option(fc.integer({ min: 20, max: 90 }), { nil: undefined })).map(([n, w, h]) => ({ ...n, ...(w ? { w } : {}), ...(h && n.type === 'box' ? { h } : {}) }));
/** Text with East Asian wide characters mixed in (emoji are R2d). */
const wide = fc.array(fc.constantFrom(...'ab 01-数据库한글カナ'), { minLength: 1, maxLength: 12 }).map((c) => c.join('')).filter((t) => t.trim());

test('R1a box (any state, any explicit w and h the validator accepts): drawn ⊆ bbox ± 1 px', { skip }, () => check(sized(boxArb).filter(alone)));

test('R1b log (left or top label, trimmed or not, marks, offsets on/off): drawn ⊆ bbox ± 1 px', { skip }, () => check(logArb.filter(alone)));

test('R1c zone (any w the validator accepts; ASCII labels up to 18 characters): drawn ⊆ bbox ± 1 px', { skip }, () => check(zoneArb.filter(alone)));

test('R1d panel (default or accepted explicit width): drawn ⊆ bbox ± 1 px', { skip }, () => check(panelArb.filter(alone)));

test('R1e note (ASCII and East Asian wide text): drawn ⊆ bbox ± 1 px', { skip }, () => check(fc.oneof(noteArb, fc.tuple(noteArb, wide).map(([n, t]) => ({ ...n, text: t })))));

// ── R2: the cases that used to escape bbox, and what is left ─────────────────

test('R2a a box with state "down" fits its bbox', { skip }, async () => {
  // fixed: bbox() adds the ✕ badge (+7 px right and up); the old repro now fails the overlap check
  assert.equal(await fits(box(400, 250, 'Broker', { state: 'down' })), true);
  assert.notDeepEqual(accepted(scene({ a: box(200, 200, 'Broker', { state: 'down' }), c: box(316, 200, 'Other') })), []);
});

test('R2b a log with a top label fits its bbox, trimmed start included', { skip }, async () => {
  // fixed: bbox takes a top label from the cells' left edge, not from the "…"
  assert.equal(await fits(log(400, 250, 'leader', { labelAt: 'top', slots: 1, from: 2, to: 2 })), true);
  assert.notDeepEqual(accepted(scene({ n: log(785, 250, 'leader', { labelAt: 'top', slots: 1, from: 2, to: 2 }) })), [], 'the old repro now reaches off the canvas in bbox too');
});

const zoneLabel = fc.oneof(fc.constantFrom('ßßßßßß', 'ﬁﬂﬃ', 'Straße', 'x'.repeat(45), 'Ärger', '数据库', '😀 zone'), fc.string({ minLength: 1, maxLength: 50, unit: fc.constantFrom(...'abcxyzAB 019-_.ßﬁé中😀') }).filter((t) => t.trim()));

test('R2c a zone at the narrowest w the validator accepts still holds its label (any label: ß, ligatures, 40+ characters, CJK, emoji)', { skip }, async () => {
  // fixed: the width check uses zoneLabelW (upper-case, 10.5 px, 0.06 em spacing)
  assert.notDeepEqual(accepted(scene({ n: zone(400, 250, 64, 120, 'ßßßßßß') })), [], 'the old repro is rejected');
  await fc.assert(
    fc.asyncProperty(zoneLabel, fc.boolean(), async (label, withSub) => {
      const sub = withSub ? 'in memory' : undefined;
      let w = 40;
      for (; w < 2000 && accepted(scene({ n: zone(400, 250, w, 120, label, sub ? { sub } : {}) })).length; w++);
      const r = await fits(zone(400, 250, w, 120, label, sub ? { sub } : {}));
      if (r !== true) throw new Error(`w ${w}: ${r}`);
    }),
    { numRuns: 120, seed: 20261201 },
  );
});

test('R2d text with emoji or CJK fits its bbox', { skip }, async () => {
  // fixed: emoji count 1.3 em, East Asian wide 1.02 em
  for (const t of ['数据库数据库', '😀😀😀😀', 'a😀b数c']) assert.equal(await fits(note(400, 250, t)), true, t);
});

test('R2i a box with an explicit h the validator accepts fits its bbox', { skip }, async () => {
  // fixed: h ≥ 40 with a sub, ≥ 24 without (R1a draws every accepted h)
  assert.notDeepEqual(accepted(scene({ n: box(400, 250, 'a', { sub: 'a', h: 20 }) })), []);
  for (const [sub, h] of [['a', 40], [undefined, 24]]) assert.equal(await fits(box(400, 250, 'a', { h, ...(sub ? { sub } : {}), icon: 'db' })), true);
});

test('R2e a box or panel with a `w` narrower than its text is rejected', () => {
  // fixed: validate.mjs requires an explicit w to fit the text (R1a and R1d draw the accepted ones)
  assert.match(accepted(scene({ n: box(400, 250, 'Payment service', { w: 80 }) })).join('\n'), /narrower than its text/);
  assert.match(accepted(scene({ n: panel(400, 250, 'Retention settings', ['a'], { w: 60 }) })).join('\n'), /narrower than its text/);
});

test('R2f a log with fractional slots is rejected', () => {
  // fixed: from, to, slots must be whole numbers
  assert.match(accepted(scene({ n: log(400, 250, 'p', { slots: 2.5, to: 2 }) })).join('\n'), /slots must be a whole number/);
});

test('R2g textW(s, px) is the drawn advance width of s at px, to 0.05 %', { skip }, async () => {
  // fixed: 0.6022 em a character (was 0.6). Measured on this machine’s monospace face.
  for (const [cls, px] of [['box__label', 13], ['log__label', 11.5], ['panel__line', 11], ['note__text', 11.5]]) {
    const w = await b.eval(`(() => { const s = window.__st.svg; const t = document.createElementNS('http://www.w3.org/2000/svg', 'text'); t.setAttribute('class', '${cls}'); t.textContent = 'abcdefghij0123456789'; s.append(t); const w = t.getComputedTextLength(); t.remove(); return w; })()`);
    assert.ok(Math.abs(w - textW('abcdefghij0123456789', px)) / w < 5e-4, `${cls}: drawn ${w}, textW ${textW('abcdefghij0123456789', px)}`);
  }
});

test('R2h a log with marks fits its bbox', { skip }, async () => {
  // fixed: bbox() covers the ticks, 3 px past the cells on both sides
  assert.equal(await fits(log(0, 0, '', { slots: 1, marks: [mark(0, 'a', 'slate', 'bottom')] })), true);
  assert.equal(await fits(log(400, 485, 'p', { to: 2, offsets: false, marks: [mark(1, 'a')] })), true);
  assert.notDeepEqual(accepted(scene({ n: log(400, 485, 'p', { to: 2, offsets: false, marks: [mark(1, 'a')] }) })), []);
});

// ── the zone label strip the validator keeps clear ───────────────────────────

/** Right edge of a zone's drawn label, and of the strip validate.mjs keeps clear for it (x0 + zoneLabelW + 24). */
async function labelVsStrip(label) {
  const n = zone(400, 250, 760, 200, label);
  await draw({ nodes: { n } });
  const r = await b.eval(`(() => { const t = window.__st.nodes.get('n').inner.querySelector('.zone__label').getBBox(); return t.x + t.width; })()`);
  return { drawn: n.x + r, strip: bbox(n).x0 + zoneLabelW(label) + 24 };
}

test('R10 a zone label stays inside the strip the validator keeps clear (exhaustive over ASCII lengths 1–80, and ß, ligatures, accents, CJK, emoji)', { skip }, async () => {
  // fixed: the strip uses zoneLabelW (it was 6.62 px a character against 6.95 drawn)
  const labels = [...Array.from({ length: 80 }, (_, k) => 'x'.repeat(k + 1)), 'ßßßßßß', 'ﬁﬂﬃﬄ', 'Straße', 'Ärger écrit', '数据库', '😀😀 zone'];
  for (const label of labels) {
    const { drawn, strip } = await labelVsStrip(label);
    assert.ok(drawn <= strip, `"${label}": label ends at ${drawn}, strip at ${strip}`);
  }
});

// ── R3: the validator's promise on whole scenes ──────────────────────────────

const anyNode = fc.oneof(
  sized(boxArb),
  logArb,
  panelArb,
  noteArb,
  zoneArb,
);
const pairArb = fc.array(anyNode, { minLength: 2, maxLength: 3 }).map((ns) => scene(Object.fromEntries(ns.map((n, i) => [`n${i}`, n]))));

test('R3 on validator-accepted scenes every drawn node stays on the canvas and clear of the others (± 1 px)', { skip }, async () => {
  let seen = 0;
  await fc.assert(
    fc.asyncProperty(pairArb, async (sc) => {
      if (accepted(sc).length) return true;
      seen++;
      const d = await draw(sc);
      const ids = Object.keys(sc.nodes);
      for (const id of ids) assert.ok(contains(grow({ x0: 0, y0: 0, x1: CANVAS.w, y1: CANVAS.h }, TOL), d[id]), `${id} drawn ${fmt(d[id])}`);
      for (const i of ids)
        for (const j of ids) {
          if (i >= j) continue;
          if (sc.nodes[i].type === 'zone' || sc.nodes[j].type === 'zone') continue; // nesting is allowed; R1c covers what a zone draws
          assert.ok(!overlaps(grow(d[i], -TOL / 2), grow(d[j], -TOL / 2)), `${i} ${fmt(d[i])} and ${j} ${fmt(d[j])}`);
        }
      return true;
    }),
    { numRuns: 1500, seed: 20261201 },
  );
  assert.ok(seen > 200, `only ${seen} accepted scenes`);
});

// ── R4, R5: the stage draws every scene ──────────────────────────────────────

const linked = fc
  .tuple(fc.array(anyNode, { minLength: 2, maxLength: 3 }), fc.array(fc.tuple(fc.nat(2), fc.nat(2), linkOpts), { minLength: 1, maxLength: 3 }))
  .map(([ns, ls]) =>
    scene(
      Object.fromEntries(ns.map((n, i) => [`n${i}`, n])),
      Object.fromEntries(ls.map(([f, t, o], i) => [`l${i}`, link(`n${f % ns.length}`, `n${t % ns.length}`, o)])),
    ),
  );

test('R4 Stage.goTo does not throw on any generated scene with links, accepted or not (self-links and links whose ends meet included)', { skip }, async () => {
  // fixed: goTo skips links with fewer than two points; the validator rejects them
  let seen = 0;
  await fc.assert(
    fc.asyncProperty(linked, async (sc) => {
      if (!accepted(sc).length) seen++;
      const d = await draw(sc);
      assert.ok(!d.error, d.error);
      return true;
    }),
    { numRuns: 2500, seed: 20261201 },
  );
  assert.ok(seen > 40, `only ${seen} accepted scenes`); // the stricter validator (no self-links, text fits) accepts fewer
});

test('R5 a link whose ends meet is rejected by the validator and skipped by the stage', { skip }, async () => {
  for (const sc of [
    scene({ z: zone(400, 250, 400, 300, 'Z'), b: box(544, 250, 'B') }, { l: link('b', 'z', { fromSide: 'r', toSide: 'r' }) }),
    scene({ n1: panel(90, 82, 'a', []) }, { l0: link('n1', 'n1', { fromSide: 'l' }) }),
  ]) {
    assert.notDeepEqual(accepted(sc), []);
    const d = await draw(sc);
    assert.ok(!d.error, d.error);
  }
});

// ── R6, R7: routes in the real app ───────────────────────────────────────────

test('R6 every route the outline produces renders its own target (exhaustive over the sample site)', { skip }, async () => {
  for (const l of lessons) {
    const at = `#/${l.subject.id}/${l.id}`;
    if (l.planned) {
      assert.ok(await b.goto(`${at}/1`));
      assert.match(await b.eval(`document.querySelector('#head').textContent`), /isn’t written yet/);
      continue;
    }
    const lesson = (await import(`${site.url}content/${l.subject.id}/lessons/${l.id}.js`)).default;
    for (let k = 1; k <= lesson.steps.length; k++) {
      assert.ok(await b.goto(`${at}/${k}`));
      assert.equal(await b.eval(`document.querySelector('.guide__meta .eyebrow').textContent`), `Step ${k} / ${lesson.steps.length}`);
      assert.equal(await b.eval(`document.querySelector('#head h1').textContent`), lesson.title);
      assert.equal(await b.eval(`document.querySelector('#head .crumb a').getAttribute('href')`), `#/${l.subject.id}`);
    }
  }
  for (const x of subjects) {
    assert.ok(await b.goto(`#/${x.id}`));
    assert.equal(await b.eval(`document.querySelector('#home-view .hero h1').textContent`), x.title);
    assert.equal(await b.eval(`document.querySelector('#tree-title').textContent`), x.title);
  }
  for (const p of pages) {
    assert.ok(await b.goto(`#/${p.subject.id}/${p.id}`));
    assert.equal(await b.eval(`document.documentElement.dataset.view`), 'page');
    assert.equal(await b.eval(`document.querySelector('#home-view').dataset.page`), `${p.subject.id}/${p.id}`);
  }
  assert.ok(await b.goto('#/'));
  assert.equal(await b.eval(`document.documentElement.dataset.view`), 'home');
  assert.equal(await b.eval(`document.querySelectorAll('#home-view .subject-card').length`), subjects.length);
});

test('R7 every glossary letter link opens the glossary at its section', { skip }, async () => {
  // fixed: letters are A–Z, 0–9 (accents folded) or "#" with the anchor "other" (app.test.mjs A7b)
  for (const a of ['a', 'z', '0', 'other']) {
    assert.ok(await b.goto(`#/caching/glossary/${a}`));
    assert.equal(await b.eval(`document.documentElement.dataset.view`), 'page');
    assert.equal(await b.eval(`document.querySelector('#home-view').dataset.page`), 'caching/glossary');
  }
});

// ── R9: the quiz, driven with real mouse clicks ──────────────────────────────

async function click(sel) {
  const r = await b.eval(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  if (!r) return false;
  for (const type of ['mousePressed', 'mouseReleased']) await b.send('Input.dispatchMouseEvent', { type, x: r.x, y: r.y, button: 'left', clickCount: 1 });
  return true;
}

test('R9 the quiz shows the state of a simple model (question k / n, the pick locked once made, the score) under any sequence of real clicks and step changes', { skip }, async () => {
  const lesson = (await import(`${site.url}content/caching/lessons/why-cache.js`)).default;
  const last = `#/caching/why-cache/${lesson.steps.length}`;
  const total = lesson.quiz.length;
  const action = fc.oneof(
    { arbitrary: fc.record({ pick: fc.nat(3) }), weight: 3 },
    { arbitrary: fc.constant({ next: true }), weight: 3 },
    { arbitrary: fc.constant({ again: true }), weight: 1 },
    { arbitrary: fc.constant({ revisit: true }), weight: 1 },
  );
  const seen = { picks: 0, results: 0, agains: 0 };
  await fc.assert(
    fc.asyncProperty(fc.array(action, { minLength: 6, maxLength: 24, size: 'max' }), async (acts) => {
      await b.eval('localStorage.clear()');
      await b.goto(last, { reload: true });
      const m = { at: 0, picks: [] };
      for (const a of acts) {
        if (a.pick != null) {
          const clicked = await click(`.quiz__opt[data-opt="${a.pick}"]`);
          if (clicked && m.at < total && m.picks[m.at] == null && a.pick < lesson.quiz[m.at].options.length) (m.picks[m.at] = a.pick), seen.picks++;
        } else if (a.next) {
          if ((await click('[data-quiz="next"]')) && m.picks[m.at] != null) m.at++;
        } else if (a.again) {
          if ((await click('[data-quiz="again"]')) && m.at >= total) Object.assign(m, { at: 0, picks: [] }), seen.agains++;
        } else {
          await b.goto('#/caching/why-cache/1');
          await b.goto(last);
        }
        const shown = await b.eval(`({ count: document.querySelector('.quiz__count')?.textContent, opts: [...document.querySelectorAll('.quiz__opt')].map((e) => ({ off: e.disabled, cls: e.className })) })`);
        if (m.at >= total) {
          const right = m.picks.filter((p, n) => p === lesson.quiz[n].answer).length;
          seen.results++;
          assert.equal(shown.count, `${right} of ${total} right`);
          assert.equal(shown.opts.length, 0);
        } else {
          assert.equal(shown.count, `${m.at + 1} / ${total}`);
          const pick = m.picks[m.at];
          assert.equal(shown.opts.length, lesson.quiz[m.at].options.length);
          shown.opts.forEach((o, n) => {
            assert.equal(o.off, pick != null, `option ${n} locked iff answered`);
            if (pick != null) assert.match(o.cls, n === lesson.quiz[m.at].answer ? /is-right/ : n === pick ? /is-wrong/ : /is-off/);
          });
        }
      }
    }),
    { numRuns: 30, seed: 20261201 },
  );
  assert.ok(seen.picks > 20 && seen.results > 3 && seen.agains > 0, `the runs must reach every state: ${JSON.stringify(seen)}`);
});

// ── R11: the same lesson id in two subjects ─────────────────────────────────

// Ids are unique within a subject, not site-wide: a second subject, "twin", gets a lesson
// "why-cache" of its own (another title) in a module "first-cache" of its own. Model: which
// subject's lesson is on screen, and which lessons are finished (reaching the last step).
// Mutations, each caught: progress found by lesson id alone (isDone matching any subject),
// and "fresh" decided by lesson id (`entry.id !== state.entry?.id`).
test('R11 a lesson id used in two subjects: each route shows its own subject’s lesson, menu and crumb, and progress is kept apart, under any sequence of routes', { skip }, async () => {
  const src = site.read('content/caching/lessons/why-cache.js');
  const n = (await import(`${site.url}content/caching/lessons/why-cache.js`)).default.steps.length;
  const siteJs = site.read('content/site.js');
  site.write('content/twin/lessons/why-cache.js', src.replace("title: 'Why Cache',", "title: 'Why Cache, Twice',"));
  site.write('content/twin/subject.js', "export const meta = { id: 'twin', title: 'Twin', level: 'beginner', tone: 'violet', blurb: 'The same ids.' };\nexport const modules = [{ id: 'first-cache', title: 'Also First', lessons: [{ id: 'why-cache', title: 'Why Cache, Twice' }, { id: 'expiry-invalidation', title: 'Later', planned: true }] }];\nexport const pages = [{ builtin: 'glossary' }];\n");
  site.write('content/site.js', siteJs.replace("import * as caching from './caching/subject.js';", "import * as caching from './caching/subject.js';\nimport * as twin from './twin/subject.js';").replace('export const subjects = [caching];', 'export const subjects = [caching, twin];'));
  const TITLE = { caching: 'Why Cache', twin: 'Why Cache, Twice' };
  const route = fc.oneof(
    { arbitrary: fc.record({ s: fc.constantFrom('caching', 'twin'), k: fc.integer({ min: 1, max: n }) }), weight: 4 },
    { arbitrary: fc.record({ s: fc.constantFrom('caching', 'twin'), map: fc.constant(true) }), weight: 1 },
  );
  try {
    await fc.assert(
      fc.asyncProperty(fc.array(route, { minLength: 2, maxLength: 10 }), async (seq) => {
        await b.goto('#/', { reload: true });
        await b.eval('localStorage.clear()');
        await b.goto('#/', { reload: true });
        const done = { caching: false, twin: false };
        for (const r of seq) {
          if (r.map) {
            assert.ok(await b.goto(`#/${r.s}`));
            assert.equal(await b.eval(`document.querySelector('#home-view .hero h1').textContent`), r.s === 'twin' ? 'Twin' : 'Caching');
            const finished = await b.eval(`document.querySelector('#home-view .hero__meta').textContent`);
            assert.ok(finished.startsWith(`${done[r.s] ? 1 : 0} of`), `${r.s}: "${finished}" with ${JSON.stringify(done)}`);
            continue;
          }
          assert.ok(await b.goto(`#/${r.s}/why-cache/${r.k}`));
          if (r.k === n) done[r.s] = true;
          const shown = await b.eval(`({ h1: document.querySelector('#head h1').textContent, crumb: document.querySelector('#head .crumb a').getAttribute('href'), tree: document.querySelector('#tree-title').textContent, step: document.querySelector('.guide__meta .eyebrow').textContent, current: document.querySelector('#tree li.is-current')?.textContent.trim() })`);
          assert.deepEqual(shown, { h1: TITLE[r.s], crumb: `#/${r.s}`, tree: r.s === 'twin' ? 'Twin' : 'Caching', step: `Step ${r.k} / ${n}`, current: TITLE[r.s] }, `${seq.map((x) => (x.map ? x.s : `${x.s}/${x.k}`)).join(' → ')}`);
          const saved = await b.eval(`({ caching: JSON.parse(localStorage.getItem('anycourse:caching/why-cache'))?.done ?? false, twin: JSON.parse(localStorage.getItem('anycourse:twin/why-cache'))?.done ?? false })`);
          assert.deepEqual(saved, done, 'each subject keeps its own progress');
        }
      }),
      { numRuns: 12, seed: 20261201 },
    );
  } finally {
    site.write('content/site.js', siteJs);
    rmSync(join(site.dir, 'content/twin'), { recursive: true, force: true });
    await b.eval('localStorage.clear()');
    await b.goto('#/', { reload: true });
  }
});

test('R8 the browser reported no script errors while rendering the cases above', { skip }, () => {
  assert.deepEqual(b.errors, []);
});
