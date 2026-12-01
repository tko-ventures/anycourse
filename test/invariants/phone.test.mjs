// The lesson on a phone: the diagram pans to what each step changed, and a sideways
// swipe steps like ← and →. One headless session, touch events sent through the
// DevTools protocol (Input.dispatchTouchEvent), so the browser's own scrolling and
// panning react to them as to a finger. Skipped when no Chromium-based browser is found.
// Method: fast-check over gestures, widths and step pairs (evidence).

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { findBrowser, openBrowser } from '../../scripts/browser.mjs';
import { fc } from '../arb.mjs';
import { bbox, linkPoints } from '../../engine/geometry.js';
import { tempRepo } from '../support.mjs';
import { whyCache as sample } from '../bugs/harness.mjs';

const whyCache = await sample(); // the frozen sample (test/fixtures), served from a temp copy below

const skip = findBrowser() ? false : 'no Chromium-based browser found';
const STEPS = whyCache.steps.length;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let b, repo;
before(async () => {
  if (skip) return;
  repo = tempRepo();
  b = await openBrowser({ width: 375, height: 812, root: repo.dir });
  await b.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
});
after(async () => {
  await b?.close();
  repo?.rm();
});

async function viewport(width, height = 812) {
  await b.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
  await frames();
}
const frames = () => b.eval('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
const rect = async (sel) => JSON.parse(await b.eval(`JSON.stringify(document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect())`));
const step = async () => Number(/\/(\d+)$/.exec(await b.eval('location.hash'))?.[1]);

/** One finger from (x, y) by (dx, dy), in `moves` even moves; or two fingers side by side. */
async function touch(x, y, dx, dy, { moves = 5, fingers = 1 } = {}) {
  const at = (f) => Array.from({ length: fingers }, (_, i) => ({ x: x + dx * f + i * 40, y: y + dy * f, id: i }));
  await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
  for (let i = 1; i <= moves; i++) await b.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(i / moves) });
  await b.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

/** Wait until the hash is this step's and the app has rendered it, or `ms` have passed. */
const settle = (n, ms = 400) =>
  b.eval(`new Promise((done) => { const want = '#/caching/why-cache/${n}'; const t0 = performance.now();
    (function poll() { if ((location.hash === want && document.documentElement.dataset.ready === want) || performance.now() - t0 > ${ms}) done(); else setTimeout(poll, 10); })(); })`);

/** Open a step with the step text in the middle of the screen. */
async function openAt(n) {
  await b.goto(`#/caching/why-cache/${n}`);
  // the step text in the lower part of the screen, clear of the diagram a tall phone pins at the top
  await b.eval("scrollBy(0, document.querySelector('#guide h2').getBoundingClientRect().top - innerHeight * 0.62)");
  await frames();
}

// Gestures that are clearly a swipe or clearly not one: lengths and slopes away from the thresholds.
const gestureArb = fc.record({
  // 20 px or more: a shorter move is a tap, which the browser may snap to a link nearby (the crumb above the title)
  len: fc.oneof(fc.integer({ min: 20, max: 40 }), fc.integer({ min: 80, max: 220 })),
  // angle from the horizontal, degrees: under 25° is sideways (slope > 1.5 needs < 33.7°), over 45° is not
  angle: fc.oneof(fc.integer({ min: 0, max: 25 }), fc.integer({ min: 45, max: 90 })),
  left: fc.boolean(),
  up: fc.boolean(),
  from: fc.constantFrom('#guide h2', '.guide__body', '#head h1'),
  at: fc.double({ min: 0.15, max: 0.85, noNaN: true }),
});

test('P1 a sideways swipe on the lesson steps like ← and →; a short, steep or two-finger move does not (fast-check over gestures, 320–600 px)', { skip }, async () => {
  await fc.assert(
    fc.asyncProperty(fc.integer({ min: 320, max: 600 }), fc.integer({ min: 2, max: STEPS - 1 }), gestureArb, fc.boolean(), async (w, n, g, two) => {
      await viewport(w);
      await openAt(n);
      // its top in the lower part of the screen, clear of the diagram a tall phone pins at the top
      await b.eval(`scrollBy(0, document.querySelector(${JSON.stringify(g.from)}).getBoundingClientRect().top - innerHeight * 0.6)`);
      await frames();
      const r = await rect(g.from);
      const a = (g.angle * Math.PI) / 180;
      const dx = Math.round(g.len * Math.cos(a)) * (g.left ? -1 : 1);
      const dy = Math.round(g.len * Math.sin(a)) * (g.up ? -1 : 1);
      // start where the whole move stays on screen and off the 20 px edges
      const x = Math.min(w - 24 - Math.max(0, dx), Math.max(24 - Math.min(0, dx), r.left + r.width * g.at));
      const y = Math.min(780 - Math.max(0, dy), Math.max(30 - Math.min(0, dy), r.top + Math.min(r.height, 40) / 2));
      await touch(x, y, dx, dy, { fingers: two ? 2 : 1 });
      const swipe = !two && g.len >= 80 && g.angle <= 25;
      const want = swipe ? n + (g.left ? 1 : -1) : n;
      await settle(want, 60);
      assert.equal(await b.eval('location.hash'), `#/caching/why-cache/${want}`, `${w} px, step ${n}: ${two ? 'two fingers ' : ''}${dx},${dy} from ${g.from} at ${x.toFixed(0)},${y.toFixed(0)}`);
    }),
    { numRuns: 30 },
  );
});

test('P1b swipes stop at the first and the last step', { skip }, async () => {
  await viewport(375);
  for (const [n, dx] of [[1, 140], [STEPS, -140]]) {
    await openAt(n);
    const r = await rect('#guide h2');
    await touch(r.left + r.width / 2 + (dx > 0 ? -60 : 60), r.top + 10, dx, 0);
    await settle(n);
    assert.equal(await step(), n);
  }
});

test('P2 a swipe on the diagram pans it while it can pan that way, and steps once it is at that edge', { skip }, async () => {
  await viewport(375);
  for (const left of [true, false]) {
    await openAt(4);
    await b.eval("document.querySelector('#canvas').scrollIntoView({ block: 'center' })");
    // start at the edge the swipe pans away from, so it has room to pan
    await b.eval(`(() => { const c = document.querySelector('#canvas'); c.scrollTo({ left: ${left} ? 0 : c.scrollWidth, behavior: 'instant' }); })()`);
    await frames();
    const r = await rect('#canvas');
    const dx = left ? -120 : 120;
    const x = r.left + r.width / 2 - dx / 2;
    const s0 = await b.eval("document.querySelector('#canvas').scrollLeft");
    await touch(x, r.top + 120, dx, 0);
    await settle(4, 250);
    const s1 = await b.eval("document.querySelector('#canvas').scrollLeft");
    assert.equal(await step(), 4, 'panning the diagram changed the step');
    assert.ok(left ? s1 > s0 : s1 < s0, `the diagram did not pan (${s0} → ${s1})`);
    // pan it to the edge in that direction, then the same swipe steps
    await b.eval(`(() => { const c = document.querySelector('#canvas'); c.scrollTo({ left: ${left} ? c.scrollWidth : 0, behavior: 'instant' }); })()`);
    await frames();
    await touch(x, r.top + 120, dx, 0);
    await settle(left ? 5 : 3);
    assert.equal(await step(), left ? 5 : 3, 'a swipe at the diagram’s edge did not step');
  }
});

test('P3 a mouse drag never steps (desktop and phone widths)', { skip }, async () => {
  for (const w of [1280, 375]) {
    await viewport(w);
    await openAt(4);
    const r = await rect('#guide h2');
    const y = r.top + 10;
    for (const [x0, x1] of [[r.left + r.width - 10, r.left + 10], [r.left + 10, r.left + r.width - 10]]) {
      await b.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: x0, y, button: 'left', clickCount: 1 });
      for (let i = 1; i <= 8; i++) await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x0 + ((x1 - x0) * i) / 8, y, button: 'left', buttons: 1 });
      await b.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x1, y, button: 'left', clickCount: 1 });
      await settle(4, 150);
      assert.equal(await step(), 4, `${w} px: a mouse drag stepped`);
    }
  }
  await b.eval('getSelection().removeAllRanges()');
});

/** What changed from scene a to scene b, in diagram units (x only): what the stage should pan to. */
function changedX(a, b) {
  const xs = [];
  const same = (p, q) => JSON.stringify(p) === JSON.stringify(q);
  for (const [id, n] of Object.entries(b.nodes)) if (!a || !same(a.nodes[id], n)) xs.push(bbox(n).x0, bbox(n).x1);
  for (const [id, l] of Object.entries(b.links ?? {})) {
    const [p, q] = [b.nodes[l.from], b.nodes[l.to]];
    if (!p || !q) continue;
    const pts = linkPoints(l, p, q);
    const was = a?.links?.[id];
    const wasPts = was && a.nodes[was.from] && a.nodes[was.to] ? linkPoints(was, a.nodes[was.from], a.nodes[was.to]) : null;
    if (!same(was, l) || !same(wasPts, pts)) xs.push(...pts.map((t) => t.x));
  }
  if (!xs.length && a) {
    const old = new Set((a.flows ?? []).map((f) => JSON.stringify(f)));
    for (const f of b.flows ?? []) {
      if (old.has(JSON.stringify(f))) continue;
      for (const ref of [f.path ?? [], ...(f.paths ?? []).map((q) => (Array.isArray(q) ? q : (q.path ?? [])))].flat()) {
        const l = b.links[ref.replace(/^-/, '')];
        if (l) xs.push(...linkPoints(l, b.nodes[l.from], b.nodes[l.to]).map((t) => t.x));
      }
    }
  }
  return xs.length ? { x0: Math.min(...xs), x1: Math.max(...xs) } : null;
}

// i = 0: the lesson is opened at step j (a link, or "Continue"); what changed is then from step j − 1.
test('P4 on entering a step the part it changed is in the diagram’s view; the diagram keeps its height; the page never scrolls sideways (320–600 px, any step to any step, or opened at it)', { skip }, async () => {
  const pair = fc.tuple(fc.integer({ min: 0, max: STEPS }), fc.integer({ min: 1, max: STEPS })).filter(([i, j]) => i !== j);
  await fc.assert(
    fc.asyncProperty(fc.integer({ min: 320, max: 600 }), pair, async (w, [i, j]) => {
      await viewport(w);
      await b.goto('#/');
      if (i) await b.goto(`#/caching/why-cache/${i}`);
      const h0 = i ? await b.eval("document.querySelector('#canvas').clientHeight") : null;
      await b.goto(`#/caching/why-cache/${j}`);
      // the pan runs on the next frame and may glide: wait until it stops
      const s = JSON.parse(
        await b.eval(`new Promise((done) => {
          const c = document.querySelector('#canvas');
          const svg = c.firstElementChild;
          const [vx, , vw] = svg.getAttribute('viewBox').split(' ').map(Number);
          let last = -1, still = 0;
          (function f() {
            if (c.scrollLeft === last && ++still > 3) return done(JSON.stringify({ left: c.scrollLeft, width: c.clientWidth, h: c.clientHeight, k: svg.getBoundingClientRect().width / vw, vx, sw: document.documentElement.scrollWidth }));
            if (c.scrollLeft !== last) still = 0;
            last = c.scrollLeft;
            requestAnimationFrame(f);
          })();
        })`),
      );
      assert.ok(s.sw <= w, `the page is ${s.sw} px wide at ${w} px`);
      if (i) assert.equal(s.h, h0, `step ${i} → ${j}: the diagram changed height`);
      const c = changedX(i ? whyCache.steps[i - 1].scene : (whyCache.steps[j - 2]?.scene ?? null), whyCache.steps[j - 1].scene);
      if (!c) return;
      const x0 = (c.x0 - s.vx) * s.k;
      const x1 = (c.x1 - s.vx) * s.k;
      const tol = 2;
      if (x1 - x0 <= s.width - 32) assert.ok(x0 >= s.left - tol && x1 <= s.left + s.width + tol, `step ${i} → ${j} at ${w} px: changed ${x0.toFixed(0)}…${x1.toFixed(0)} px, view ${s.left}…${s.left + s.width}`);
      else assert.ok(x0 >= s.left - tol && x0 <= s.left + s.width / 2, `step ${i} → ${j} at ${w} px: the changed part starts at ${x0.toFixed(0)} px, view ${s.left}…${s.left + s.width}`);
    }),
    { numRuns: 25 },
  );
});

test('P5 "Whole" fits the diagram at the same height, and a tap on it zooms back in around the spot tapped (320–600 px)', { skip }, async () => {
  await fc.assert(
    fc.asyncProperty(fc.integer({ min: 320, max: 600 }), fc.integer({ min: 1, max: STEPS }), fc.double({ min: 0.1, max: 0.9, noNaN: true }), async (w, n, f) => {
      await viewport(w);
      await openAt(n);
      await b.eval("document.querySelector('.stage').scrollIntoView({ block: 'start' })");
      const box = () => b.eval("JSON.stringify((() => { const c = document.querySelector('#canvas'); const s = c.firstElementChild.getBoundingClientRect(); return { cw: c.clientWidth, ch: c.clientHeight, sw: s.width, left: c.scrollLeft, scroll: c.scrollWidth, pressed: document.querySelector('#whole').getAttribute('aria-pressed'), shown: getComputedStyle(document.querySelector('#whole')).display !== 'none' }; })())").then(JSON.parse);
      const legible = await box();
      assert.ok(legible.shown, 'no "Whole" button while the diagram pans');
      await b.eval("document.querySelector('#whole').click()");
      await frames();
      const whole = await box();
      assert.equal(whole.pressed, 'true');
      assert.ok(whole.sw <= whole.cw + 1, `the whole diagram is ${whole.sw} px in a ${whole.cw} px frame`);
      assert.equal(whole.ch, legible.ch, 'the diagram changed height');
      const r = await rect('.stage-svg');
      await touch(r.left + r.width * f, r.top + r.height / 2, 0, 0, { moves: 1 });
      await frames();
      const back = await box();
      assert.equal(back.pressed, 'false');
      assert.equal(back.ch, legible.ch, 'the diagram changed height');
      const centre = (back.left + back.cw / 2) / back.scroll;
      const clamped = back.left <= 1 || back.left >= back.scroll - back.cw - 1;
      assert.ok(clamped || Math.abs(centre - f) < 0.02, `tapped at ${f.toFixed(2)} of the diagram, now centred on ${centre.toFixed(2)}`);
    }),
    { numRuns: 12 },
  );
});

test('P6 held upright, the diagram stays pinned at the top in at most half the screen, and after Next the new step starts just under it; on its side the layout is plain', { skip }, async () => {
  await fc.assert(
    fc.asyncProperty(fc.integer({ min: 320, max: 600 }), fc.integer({ min: 640, max: 932 }), fc.integer({ min: 1, max: STEPS - 2 }), async (w, h, n) => {
      await viewport(w, h);
      await b.goto(`#/caching/why-cache/${n}`);
      // read to the end of the step, where the Next button is
      await b.eval("[...document.querySelectorAll('#guide a, #guide button')].find((e) => /Next/.test(e.textContent)).scrollIntoView({ block: 'end' })");
      await frames();
      await b.eval("[...document.querySelectorAll('#guide a, #guide button')].find((e) => /Next/.test(e.textContent)).click()");
      await settle(n + 1, 1500);
      await frames();
      const m = JSON.parse(await b.eval(`JSON.stringify({ stage: document.querySelector('#lesson-view .stage').getBoundingClientRect(), h2: document.querySelector('#guide h2').getBoundingClientRect(), vh: innerHeight, sw: document.documentElement.scrollWidth, vw: innerWidth })`));
      const at = `${w}×${h}, step ${n} → ${n + 1}`;
      assert.equal(await step(), n + 1, at);
      // the whole card in view (pinned at the top, or not yet reaching it near the page top), in at most half the screen
      assert.ok(m.stage.top >= -1, `${at}: diagram top at ${m.stage.top}`);
      assert.ok(m.stage.height <= m.vh * 0.5 + 1, `${at}: diagram ${m.stage.height} tall of ${m.vh}`);
      assert.ok(m.h2.top >= m.stage.bottom - 1 && m.h2.bottom <= m.vh, `${at}: step title at ${m.h2.top}…${m.h2.bottom}, diagram ends at ${m.stage.bottom}`);
      assert.ok(m.sw <= m.vw, `${at}: page ${m.sw} wide`);
    }),
    { numRuns: 12 },
  );
  // a phone on its side: too short to pin anything
  await viewport(844, 390);
  await b.goto('#/caching/why-cache/2');
  assert.notEqual(await b.eval("getComputedStyle(document.querySelector('#lesson-view .stage')).position"), 'sticky');
  await viewport(375);
});
