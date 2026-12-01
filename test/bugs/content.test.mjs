// Lesson-content bug classes (B34–B49): checks over lesson data. Each is a property of a
// checker: for all clean generated lessons (story.mjs) the checker reports nothing for
// its rule, and for every injected defect it reports at least one finding.
//
// The checker does not exist yet for most classes. These tests are written against the
// function the validator should export:
//
//   scripts/content-checks.mjs
//   export function checkContent(lessons, ctx) → [{ rule, lesson, at, message }]
//     lessons: lesson objects in course order; ctx: { outline, truth, claims } (story.mjs)
//
// with one `rule` per class, specified in test/bugs/LEDGER.md. Set BUGS_CONTENT_CHECKS
// to another module path to run these tests against a candidate implementation; they
// were checked that way against a reference implementation (both directions hold).
// Classes that an existing script already checks run against that script and pass.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { fc } from '../arb.mjs';
import { box, link } from '../../engine/kit.js';
import { validate, facts } from './harness.mjs';
import { storyArb, storyCtx, TOPIC, TRUTH } from './story.mjs';

const CHECKS = process.env.BUGS_CONTENT_CHECKS ? pathToFileURL(process.env.BUGS_CONTENT_CHECKS).href : new URL('../../scripts/content-checks.mjs', import.meta.url).href;
const checker = async () => (await import(CHECKS)).checkContent;
const needs = (rule) => (process.env.BUGS_CONTENT_CHECKS ? {} : { todo: `needs checker: scripts/content-checks.mjs checkContent(), rule "${rule}" (test/bugs/LEDGER.md)` });

/** Deep copy that keeps functions (quiz items' solve()). */
const clone = (v) => (typeof v === 'function' ? v : Array.isArray(v) ? v.map(clone) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clone(x)])) : v);
const pick = (r, lo, hi) => lo + (r % (hi - lo + 1)); // an integer in [lo, hi]
const bodyWith = (step, re) => step.body.findIndex((b) => re.test(b));

/**
 * The property every content class shares: clean lessons pass the rule, and each
 * mutation (L, meta, r) → lesson | null is flagged by it.
 */
function contentTest(name, rule, mutations, numRuns = 40) {
  test(name, needs(rule), async () => {
    const check = await checker();
    const ctx = await storyCtx();
    const names = Object.keys(mutations);
    await fc.assert(
      fc.asyncProperty(storyArb, fc.constantFrom(...names), fc.nat(), async ({ lesson, meta }, m, r) => {
        const clean = check([lesson], ctx).filter((f) => f.rule === rule);
        assert.deepEqual(clean, [], `a clean lesson is flagged: ${clean.map((f) => f.message)}`);
        const bad = mutations[m](clone(lesson), meta, r);
        fc.pre(!!bad);
        assert.ok(check([bad], ctx).some((f) => f.rule === rule), `mutation "${m}" is not flagged`);
      }),
      { numRuns },
    );
  });
}

const TOPIC_FACTS = { ...TOPIC, facts: { source: 'facts/truth.json', pattern: '[a-z][a-z0-9]*(?:\\.[a-z0-9]+)+', allow: [] } };

test('story lessons are valid lessons (the generator)', async () => {
  await fc.assert(
    fc.asyncProperty(storyArb, async ({ lesson }) => {
      const r = await validate(TOPIC, { 'consumer-lag': lesson });
      assert.deepEqual(r.byLesson['consumer-lag'], [], 'validator messages');
      const f = await facts(TOPIC_FACTS, { names: TRUTH }, { 'consumer-lag': lesson });
      assert.equal(f.code, 0, f.text);
    }),
    { numRuns: 30 },
  );
});

contentTest('B34 numbers in the text agree with the step’s metrics', 'numbers-match-metrics', {
  textNumber: (L, { k }, r) => {
    const s = L.steps[pick(r, 0, k - 1)];
    const i = bodyWith(s, /Records written: \d+/);
    s.body[i] = s.body[i].replace(/Records written: (\d+)/, (_, n) => `Records written: ${+n + 1 + (r % 5)}`);
    return L;
  },
  metricValue: (L, { k }, r) => {
    L.steps[pick(r, 0, k - 1)].metrics.lag += 1 + (r % 3);
    return L;
  },
});

contentTest('B35 arithmetic in the text computes', 'arithmetic', {
  result: (L, m, r) => {
    const s = L.steps[1];
    const i = bodyWith(s, /×/);
    s.body[i] = s.body[i].replace(/= (\d+) records/, (_, n) => `= ${+n + Math.max(1, Math.ceil(+n * 0.05)) + (r % 5)} records`);
    return L;
  },
  operand: (L, m, r) => {
    const s = L.steps[1];
    const i = bodyWith(s, /×/);
    s.body[i] = s.body[i].replace(/× (\d+) records/, (_, n) => `× ${+n + 1 + (r % 3)} records`);
    return L;
  },
});

contentTest('B36 the changes list matches the diff between steps', 'changes-match-diff', {
  metricUnlisted: (L, { k }, r) => {
    const i = pick(r, 1, k - 1);
    const s = L.steps[i];
    const j = (s.changes ?? []).findIndex((c) => c.startsWith('~ '));
    if (j < 0) return null;
    s.changes.splice(j, 1);
    if (!s.changes.length) delete s.changes;
    return L;
  },
  nodeAddedUnlisted: (L, { k }, r) => {
    const i = pick(r, 1, k - 1);
    for (let j = i; j < L.steps.length; j++) L.steps[j].scene.nodes.an = box(700, 420, 'Analytics');
    return L;
  },
  nodeRemovedUnlisted: (L, { k, panelStep }) => {
    if (panelStep >= k - 1) return null;
    for (let j = panelStep + 1; j < L.steps.length; j++) delete L.steps[j].scene.nodes.cfg;
    return L;
  },
  addsExisting: (L, { k }, r) => {
    const s = L.steps[pick(r, 1, k - 1)];
    (s.changes ??= []).push('+ Billing');
    return L;
  },
});

contentTest('B37 state is continuous across steps', 'continuity', {
  logShrinks: (L, { k, states }, r) => {
    const i = pick(r, 1, k - 1);
    const n = L.steps[i].scene.nodes.log;
    const to = states[i - 1].to - 1; // shorter than the step before
    if (to < n.from || to < n.marks[0].at) return null;
    n.to = to;
    n.keys = n.keys.slice(0, to - n.from);
    return L;
  },
  keyRewritten: (L, { k, states }, r) => {
    const i = pick(r, 1, k - 1);
    const n = L.steps[i].scene.nodes.log;
    const lo = Math.max(states[i - 1].from, n.from);
    const hi = Math.min(states[i - 1].to, n.to) - 1;
    if (hi < lo) return null;
    const o = pick(r >> 3, lo, hi);
    n.keys[o - n.from] = n.keys[o - n.from] === 'A' ? 'B' : 'A';
    return L;
  },
  logFlickers: (L, { k }, r) => {
    const sc = L.steps[pick(r, 1, k - 2)].scene;
    delete sc.nodes.log;
    sc.links = {};
    sc.flows = [];
    return L;
  },
});

contentTest('B38 cross-references point the right way, at the right lesson', 'cross-refs', {
  earlierCalledLater: (L) => ((L.steps[1].callout.text = 'You will meet appends later, in <em>The Log</em>.'), L),
  laterCalledEarlier: (L) => ((L.steps[1].callout.text = 'You met commits already in <em>Offsets &amp; Commits</em>.'), L),
  wrongNextModule: (L) => (L.steps[2].body.push('The next module, <em>The Log</em>, covers appends.'), L),
});

// The recap's "next" callout is the one cross-reference validate.mjs checks today.
// Mutation: drop the `!said.includes(next.title)` warning → fails.
test('B38 the recap names the lesson that really comes next (validate.mjs)', async () => {
  const titles = ['The Log', 'Consumer Lag', 'Expiry & Invalidation'];
  await fc.assert(
    fc.asyncProperty(storyArb, fc.constantFrom(...titles), async ({ lesson }, wrong) => {
      const warned = async (L) => (await validate(TOPIC, { 'consumer-lag': L })).byLesson['consumer-lag'].some((m) => /does not name the next lesson/.test(m));
      assert.equal(await warned(lesson), false);
      const bad = clone(lesson);
      bad.steps.at(-1).callout.text = `Next up: <b>${wrong.replace('&', '&amp;')}</b>. Where it goes next.`;
      assert.equal(await warned(bad), true, `"${wrong}" is not the next lesson`);
    }),
    { numRuns: 30 },
  );
});

contentTest('B39 no term is used before the lesson defines it', 'term-before-definition', {
  usedEarly: (L, m, r) => (L.steps[r % 2].body.push('A rebalance may follow.'), L),
  inTitleEarly: (L, m, r) => ((L.steps[1].title = 'Before the rebalance'), L),
});

contentTest('B40 every quiz item has exactly one defensible answer, and every goal a question', 'quiz-answerable', {
  duplicateOption: (L, m, r) => {
    const q = L.quiz[r % 3];
    q.options[(q.answer + 1) % 3] = q.options[(q.answer + 2) % 3];
    return L;
  },
  goalUncovered: (L) => ((L.quiz[2].goal = 0), L),
  twoRight: (L) => ((L.quiz[0].options[2] = '3.0'), L),
  noneRight: (L) => ((L.quiz[0].answer = 1), L),
});

contentTest('B41 a setting name is never split across panel lines', 'split-name', {
  split: (L, { panelStep }, r) => {
    const at = ['max.poll', 'max'][r % 2];
    for (let j = panelStep; j < L.steps.length; j++) {
      const n = L.steps[j].scene.nodes.cfg;
      n.lines = [at, `${'max.poll.records = 500'.slice(at.length)}`, ...n.lines.slice(1)];
    }
    return L;
  },
});

// Invented and abbreviated names are what facts.mjs exists for.
// Mutation: drop flag(name, where) in facts.mjs scan() → fails.
test('B41 an invented or abbreviated setting name fails facts.mjs', async () => {
  const abbrev = (n, r) => {
    const parts = n.split('.');
    return [parts.slice(0, -1).join('.'), [parts[0], parts.at(-1)].join('.'), `${n}s`, `${parts[0]}.${parts[1]?.slice(0, 3)}`][r % 4];
  };
  await fc.assert(
    fc.asyncProperty(storyArb, fc.constantFrom('max.poll.records', 'fetch.min.bytes', 'retention.ms', 'segment.bytes'), fc.nat(), async ({ lesson, meta }, name, r) => {
      const short = abbrev(name, r);
      fc.pre(short.includes('.') && !TRUTH[short]);
      assert.equal((await facts(TOPIC_FACTS, { names: TRUTH }, { 'consumer-lag': lesson })).code, 0);
      const bad = clone(lesson);
      const s = bad.steps[meta.panelStep];
      s.body = s.body.map((b) => b.replaceAll(`<code>${name}</code>`, `<code>${short}</code>`));
      for (const st of bad.steps) if (st.scene.nodes.cfg) st.scene.nodes.cfg.lines = st.scene.nodes.cfg.lines.map((l) => l.replace(name, short));
      const f = await facts(TOPIC_FACTS, { names: TRUTH }, { 'consumer-lag': bad });
      assert.equal(f.code, 1, `"${short}" passed`);
      assert.ok(f.unknown.has(short));
    }),
    { numRuns: 40 },
  );
});

contentTest('B42 a setting is attributed to its own scope', 'setting-scope', {
  panelScope: (L, { panelStep }) => {
    for (let j = panelStep; j < L.steps.length; j++) L.steps[j].scene.nodes.cfg.lines[1] = 'linger.ms = 5';
    return L;
  },
  sentenceScope: (L, { panelStep }, r) => {
    const s = L.steps[panelStep];
    s.body = s.body.map((b) => b.replace('is a consumer setting', `is a ${['producer', 'topic', 'broker'][r % 3]} setting`));
    return L;
  },
});

contentTest('B43 a quoted default matches the ground truth', 'quoted-default', {
  retention: (L, { panelStep }, r) => {
    const s = L.steps[panelStep];
    s.body = s.body.map((b) => b.replace(/(retention\.ms<\/code> defaults to )[^.]*\./, `$1${['86400000', '7 h', '604800 min', '6 days'][r % 4]}.`));
    return L;
  },
  decimalVsBinary: (L, { panelStep }) => {
    L.units = 'decimal'; // the sizing #2 case: "1 GB" in a lesson that counts in powers of 1000
    const s = L.steps[panelStep];
    s.body = s.body.map((b) => b.replace(/(segment\.bytes<\/code> defaults to )[^.]*\./, '$11 GB.'));
    return L;
  },
  panelDefault: (L, { panelStep }) => {
    for (let j = panelStep; j < L.steps.length; j++) L.steps[j].scene.nodes.cfg.lines[0] = 'max.poll.records = 1000';
    return L;
  },
});

contentTest('B44 metrics move, and a metric with a unit holds numbers', 'metric-shape', {
  flat: (L) => {
    for (const s of L.steps) s.metrics.written = L.steps[0].metrics.written;
    return L;
  },
  stringWithUnit: (L, { k }, r) => ((L.steps[pick(r, 0, k - 1)].metrics.lag = '3 msgs'), L),
});

contentTest('B45 the diagram agrees with the text: reads come out of a log, writes go in', 'diagram-matches-text', {
  reverseRead: (L, { k }, r) => ((L.steps[pick(r, 0, k - 1)].scene.links.read = link('dst', 'log', { label: 'reads' })), L),
  reverseWrite: (L, { k }, r) => ((L.steps[pick(r, 0, k - 1)].scene.links.write = link('log', 'src', { label: 'produce' })), L),
});

contentTest('B46 each goal points at the step that covers it', 'goal-step', {
  shift: (L, m, r) => {
    const g = L.goals[r % 3];
    const to = g.step + [-2, -1, 1, 2][(r >> 2) % 4];
    if (to < 1 || to > L.steps.length) return null;
    g.step = to;
    return L;
  },
});

contentTest('B47 every step changes something, and the recap repeats the last state', 'step-changes-something', {
  copyPrevious: (L, { k }, r) => {
    const i = pick(r, 1, k - 1);
    L.steps[i].scene = clone(L.steps[i - 1].scene);
    L.steps[i].metrics = clone(L.steps[i - 1].metrics);
    return L;
  },
  recapDiffers: (L) => ((L.steps.at(-1).metrics.written += 1), L),
});

contentTest('B48 lessons agree with the course’s canonical claims', 'claims', {
  contradicts: (L, m, r) => {
    const s = L.steps[3];
    s.body = s.body.map((b) => b.replace('</code> blocks', `</code> ${['throws', 'fails'][r % 2]}`));
    return L;
  },
});

contentTest('B49 no unbreakable token or sentence is too long', 'long-text', {
  longToken: (L, { k }, r) => (L.steps[pick(r, 0, k - 1)].body.push('Set metadata.log.max.record.bytes.between.snapshots high.'), L),
  longSentence: (L, { k }, r) => (L.steps[pick(r, 0, k - 1)].body.push(`${'Billing reads one more record from the log and then'.repeat(3)} stops.`), L),
});
