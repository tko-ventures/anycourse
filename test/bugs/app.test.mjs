// Bugs in the app shell: layout at every width, routing, planned lessons, counted nouns
// (B10, B11, B12, B13, B24, B25, B30, B53). One headless session over a temp copy of the
// site, so the generated-outline tests can rewrite content/ there. Skipped without
// Chromium. Passing tests were confirmed against the pre-fix code by mutating a temp copy
// of the repo (styles.css, engine/main.js) and running this file there.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { fc } from '../arb.mjs';
import { findBrowser, openBrowser } from '../../scripts/browser.mjs';
import { tempRepo, topicSource, lessonSource, outlineOf, lessonFor } from './harness.mjs';
import { outlineArb } from './gen.mjs';

const skip = findBrowser() ? false : 'no Chromium-based browser (set CHROME_BIN)';
const LESSON = Array.from({ length: 8 }, (_, i) => `#/why-cache/${i + 1}`);
const ROUTES = ['#/', '#/basics', '#/at-scale', '#/glossary', '#/glossary/c', '#/glossary/s', ...LESSON];
const OTHER = ['#/nope', '#/why-cache/99'];
const PLANNED = ['#/expiry-invalidation/1', '#/consistent-hashing/1'];

let b;
let repo;
let sampleTopic;
before(async () => {
  if (skip) return;
  repo = tempRepo();
  sampleTopic = repo.read('content/topic.js');
  b = await openBrowser({ root: repo.dir });
});
after(async () => {
  await b?.close();
  repo?.dispose();
});

async function viewport(width, height = 900) {
  await b.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
  await b.eval('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
}
const theme = (t) => b.eval(`document.documentElement.dataset.theme = '${t}'`);
const width = fc.integer({ min: 320, max: 1440 });

/** At this width, on these routes and themes, is the page wider than the screen? */
function noOverflow(widths) {
  return fc.asyncProperty(widths, fc.constantFrom(...ROUTES, ...OTHER), fc.constantFrom('light', 'dark'), async (w, r, t) => {
    await viewport(w);
    await b.goto(r);
    await theme(t);
    const sw = await b.eval('document.documentElement.scrollWidth');
    assert.ok(sw <= w, `${r} at ${w} px (${t}) lays out ${sw} px wide`);
  });
}

// Mutation: drop `.main > *, .rail > * { min-width: 0; }` from styles.css → fails: the
// timeline's minmax(58px, 1fr) columns push the page wider than the screen (the 420 px case).
test('B10 no page is wider than the screen (375 px and up)', { skip }, async () => {
  await fc.assert(noOverflow(fc.integer({ min: 375, max: 1440 })), { numRuns: 30 });
});

// Found while writing B10 over the ledger's full range: below 365 px the top bar (brand,
// two links, search, theme) cannot shrink, so every page overflows. Open.
test('B10b no page is wider than the screen on the narrowest phones (320–374 px)', { skip }, async () => {
  await fc.assert(noOverflow(fc.integer({ min: 320, max: 374 })), { numRuns: 10 });
});

// Was open: the 700 px pannable SVG was scaled to ~0.9, so 9 px offsets and 8.5 px packet
// keys fell below 9 px (shrunk: why-cache with its log offsets shown, step 4 at 320 px,
// smallest text 8.2 px). Fixed: a phone fits the frame when that keeps text at 9 px, else
// draws it at --legible and pans to what each step changed.
// Mutation: `--legible: 1.06` → `1` in styles.css → fails: 9 px offsets pass at 1, 8.5 px packet keys don't.
test('B11 the diagram stays legible on a phone', { skip }, async () => {
  // the sample hides its log's offsets and sends unkeyed packets; show offsets and key the
  // packets, as a partition log would. Reduced motion places one packet on each flow at once.
  const { readFileSync } = await import('node:fs');
  const { whyCache } = await import('./harness.mjs');
  const L = await whyCache();
  for (const st of L.steps) {
    for (const n of Object.values(st.scene.nodes)) if (n.type === 'log') delete n.offsets;
    for (const f of st.scene.flows ?? []) f.keys = ['A1'];
  }
  repo.write('content/lessons/why-cache.js', lessonSource(L));
  try {
    await b.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await b.goto('#/', { reload: true });
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 320, max: 600 }), fc.constantFrom(...LESSON), async (w, r) => {
        await viewport(w);
        await b.goto(r);
        const px = await b.eval(`(() => {
          const svg = document.querySelector('.stage-svg');
          const k = svg.getScreenCTM().a;
          return Math.min(...[...svg.querySelectorAll('text')].map((t) => parseFloat(getComputedStyle(t).fontSize) * k));
        })()`);
        assert.ok(await b.eval("!!document.querySelector('.stage-svg .pkt__key')"), `${r}: no keyed packet to measure`);
        assert.ok(px >= 9, `${r} at ${w} px: smallest diagram text is ${px.toFixed(1)} px`);
        const guide = await b.eval("(() => { const g = document.querySelector('#guide'); return g.scrollWidth <= g.clientWidth + 1; })()");
        assert.ok(guide, 'the step guide scrolls sideways');
      }),
      { numRuns: 20 },
    );
  } finally {
    repo.write('content/lessons/why-cache.js', readFileSync(new URL('../fixtures/content/lessons/why-cache.js', import.meta.url), 'utf8'));
    await b.send('Emulation.setEmulatedMedia', { features: [] });
    await b.goto('#/', { reload: true });
  }
});

// Mutation: drop `:root[data-view='page'] .body` from the 859 px media query → fails: a page
// keeps the 248 px + 1fr desktop grid on a phone.
test('B12 every view uses the same narrow-screen grid as home', { skip }, async () => {
  const tracks = () => b.eval("getComputedStyle(document.querySelector('.body')).gridTemplateColumns.split(' ').length");
  await fc.assert(
    fc.asyncProperty(fc.integer({ min: 320, max: 900 }), fc.constantFrom('#/basics', '#/glossary', '#/glossary/c', '#/why-cache/3', '#/nope'), async (w, r) => {
      await viewport(w);
      await b.goto('#/');
      const home = await tracks();
      await b.goto(r);
      const view = await b.eval('document.documentElement.dataset.view');
      assert.equal(await tracks(), home, `${r} (data-view=${view}) at ${w} px`);
    }),
    { numRuns: 25 },
  );
});

// B13 lived in the Kafka cheatsheet's CSS, which stays with that course. The anycourse
// analogue: nothing on a page (home, course maps, the glossary) reaches outside the
// page's own column at any width.
// Mutation: `.gloss__row dd { white-space: nowrap }` added to styles.css → fails.
test('B13 page content stays inside its column at every width', { skip }, async () => {
  await fc.assert(
    fc.asyncProperty(width, fc.constantFrom('#/', '#/basics', '#/at-scale', '#/glossary', '#/glossary/c'), async (w, r) => {
      await viewport(w);
      await b.goto(r);
      const out = await b.eval(`(() => {
        const host = document.querySelector('#home-view').getBoundingClientRect();
        const clipped = (el) => { for (let p = el.parentElement; p && p.id !== 'home-view'; p = p.parentElement) if (getComputedStyle(p).overflowX !== 'visible') return true; return false; };
        return [...document.querySelectorAll('#home-view *')].filter((el) => { const r = el.getBoundingClientRect(); return r.width && (r.right > host.right + 1 || r.left < host.left - 1) && !clipped(el); }).slice(0, 3).map((el) => el.tagName + '.' + el.className);
      })()`);
      assert.deepEqual(out, [], `${r} at ${w} px`);
    }),
    { numRuns: 25 },
  );
});

/** Every route kind, for route sequences. */
const routeArb = fc.constantFrom(...ROUTES, ...OTHER);

// Mutation: `let treeFor;` and no `course ??= null` in renderTree() (the pre-fix code) →
// fails: a cold load of #/glossary throws "Cannot set properties of null".
// Planned lessons are left out here; with them the property finds B53.
test('B30 every route renders the menu from a cold load and after any other route', { skip }, async () => {
  await viewport(1440);
  await fc.assert(
    fc.asyncProperty(fc.array(routeArb, { minLength: 1, maxLength: 6 }), async (routes) => {
      b.errors.length = 0;
      for (const [i, r] of routes.entries()) {
        assert.equal(await b.goto(r, { reload: i === 0, timeout: 4000 }), true, `${r} did not render`);
        assert.ok(await b.eval("document.querySelector('#tree').children.length > 0"), `${r}: the menu is empty`);
      }
      assert.deepEqual(b.errors, [], `routes ${routes.join(' → ')}`);
    }),
    { numRuns: 15 },
  );
});

// Found while writing B50 (browser.test.mjs): opening a planned lesson empties the guide but
// keeps state.lessonId, so going back to that lesson is not "fresh" and renderGuide()
// writes into #tl-count, which is gone. Not in the ledger; open.
test('B53 leaving a planned lesson for any route renders without errors', { skip }, async () => {
  await viewport(1440);
  await fc.assert(
    fc.asyncProperty(fc.array(fc.oneof({ arbitrary: routeArb, weight: 1 }, { arbitrary: fc.constantFrom(...LESSON.slice(0, 3)), weight: 2 }, { arbitrary: fc.constantFrom(...PLANNED), weight: 2 }), { minLength: 1, maxLength: 6 }), async (routes) => {
      b.errors.length = 0;
      for (const [i, r] of routes.entries()) assert.equal(await b.goto(r, { reload: i === 0, timeout: 800 }), true, `${routes.slice(0, i + 1).join(' → ')} did not render: ${b.errors[0]}`);
      assert.deepEqual(b.errors, [], `routes ${routes.join(' → ')}`);
    }),
    { numRuns: 40, interruptAfterTimeLimit: 8000 },
  );
});

// ── generated outlines (rewrites content/ in the temp copy) ──────────────────

/** Serve this outline from the temp copy; returns the routes into it. */
async function serveOutline(topic, specs, { glossary = true } = {}) {
  const outline = await outlineOf(topic);
  repo.rm('content/lessons');
  for (const s of specs) if (s.file) repo.write(`content/lessons/${s.id}.js`, lessonSource(await lessonFor(s, outline.nextLesson(s.id))));
  repo.write('content/topic.js', topicSource({ ...topic, pages: glossary ? [{ builtin: 'glossary' }] : [] }));
  return ['#/', ...topic.courses.map((c) => `#/${c.id}`), ...(glossary ? ['#/glossary'] : []), ...specs.map((s) => `#/${s.id}/1`)];
}

const settle = () => b.eval('new Promise((r) => (window.requestIdleCallback ?? setTimeout)(() => setTimeout(r, 50)))');

// Mutation: loadLesson() without `if (findLesson(id)?.planned) return null` → fails: the idle
// prefetch of a planned next lesson logs a 404 (the why-cache → expiry-invalidation bug).
test('B24 planned lessons are never fetched: no 404 and no error on any route', { skip }, async () => {
  await viewport(1440);
  const consistent = fc.boolean().map((planned) => ({ planned, file: !planned, nextCallout: true }));
  try {
    await fc.assert(
      fc.asyncProperty(outlineArb(consistent), async ({ topic, specs }) => {
        const routes = await serveOutline(topic, specs);
        b.errors.length = 0;
        for (const [i, r] of routes.entries()) {
          await b.goto(r, { reload: i === 0, timeout: 4000 });
          await settle();
        }
        assert.deepEqual(b.errors, [], `outline ${JSON.stringify(specs.map((s) => [s.id, s.planned]))}`);
      }),
      { numRuns: 6 },
    );
  } finally {
    repo.rm('content/lessons');
    repo.write('content/lessons/why-cache.js', (await import('node:fs')).readFileSync(new URL('../fixtures/content/lessons/why-cache.js', import.meta.url), 'utf8'));
    repo.write('content/topic.js', sampleTopic);
  }
});

const NOUNS = /\b1 (course|module|lesson|step|question|term|minute)s\b/;

test('B25 rendered pages never say "1 <noun>s"', { skip }, async () => {
  await viewport(1440);
  const small = fc.record({ planned: fc.boolean(), file: fc.constant(true), nextCallout: fc.constant(true) }).map((s) => ({ ...s, file: !s.planned }));
  try {
    await fc.assert(
      fc.asyncProperty(outlineArb(small), async ({ topic, specs }) => {
        const routes = await serveOutline(topic, specs);
        for (const [i, r] of routes.entries()) {
          await b.goto(r, { reload: i === 0, timeout: 4000 });
          const text = await b.eval("document.querySelector('#home-view').hidden ? document.querySelector('#tree-meta').textContent + ' ' + document.querySelector('#head').innerText : document.querySelector('#home-view').innerText + ' ' + document.querySelector('#tree-meta').textContent");
          assert.ok(!NOUNS.test(text), `${r}: "${text.match(NOUNS)?.[0]}"`);
        }
      }),
      { numRuns: 10 },
    );
  } finally {
    repo.rm('content/lessons');
    repo.write('content/lessons/why-cache.js', (await import('node:fs')).readFileSync(new URL('../fixtures/content/lessons/why-cache.js', import.meta.url), 'utf8'));
    repo.write('content/topic.js', sampleTopic);
  }
});
