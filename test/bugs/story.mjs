// A generator of clean lessons for the content-class tests (B34–B49): a consumer reading
// a growing log, where by construction every content property holds. Numbers in the text
// match the metrics, `changes` match the diff, the log only grows, terms are defined
// before use, goals point at their steps, the quiz has one right answer per item, the
// arithmetic computes, settings sit in the right scope with their real defaults, and so
// on. Each test injects one defect and expects the checker to flag it.
//
// storyArb → { lesson, ctx, meta } where ctx is what the checker gets besides the lessons:
//   ctx.subject  the subject from engine/outline.js over SITE: three lessons (prev, this, next)
//   ctx.truth    { name: { scope, default } } ground truth for settings
//   ctx.claims   [{ id, pattern, value }] canonical claims (B48)
// and meta says where things are (which step has the panel, the arithmetic…).

import { fc } from '../arb.mjs';
import { box, log, panel, link, mark, scene } from '../../engine/kit.js';
import { outlineOf } from './harness.mjs';

export const TRUTH = {
  'max.poll.records': { scope: 'consumer', default: 500 },
  'fetch.min.bytes': { scope: 'consumer', default: 1 },
  'linger.ms': { scope: 'producer', default: 5 },
  'retention.ms': { scope: 'topic', default: 604800000 },
  'segment.bytes': { scope: 'topic', default: 1073741824 },
  'metadata.log.max.record.bytes.between.snapshots': { scope: 'broker', default: 20971520 },
};

export const CLAIMS = [{ id: 'send-full-buffer', pattern: /send\(\)\s+(throws|fails|blocks)/, value: 'blocks' }];

/** A site with one subject, "k", of three lessons; this lesson is k/consumer-lag. */
export const SITE = {
  meta: { id: 'gen', title: 'Gen' },
  subjects: [
    {
      meta: { id: 'k', title: 'Subject' },
      modules: [
        { id: 'm1', title: 'Basics', lessons: [{ id: 'the-log', title: 'The Log', planned: true }, { id: 'consumer-lag', title: 'Consumer Lag' }] },
        { id: 'm2', title: 'Next', lessons: [{ id: 'offsets-commits', title: 'Offsets & Commits', planned: true }] },
      ],
      pages: [],
    },
  ],
};

const POOL = ['Checkout writes more', 'Billing catches up', 'Another burst', 'A quiet minute', 'More orders arrive', 'Billing polls again', 'Steady traffic'];
const CHAPTERS = ['technique', 'solution', 'tradeoff', 'insight'];
const RETENTION = ['604800000', '604800 s', '10080 min', '168 h'];
const SEGMENT = ['1 GiB', '1024 MiB', '1073741824'];

export const storyArb = fc
  .record({
    k: fc.integer({ min: 6, max: 9 }), // steps before the recap
    to0: fc.integer({ min: 2, max: 5 }),
    c0: fc.nat(5),
    deltas: fc.array(fc.tuple(fc.nat(3), fc.nat(3)), { minLength: 9, maxLength: 9 }),
    keys: fc.stringMatching(/^[ABCD]{48}$/),
    panelAt: fc.nat(),
    titles: fc.shuffledSubarray(POOL, { minLength: POOL.length, maxLength: POOL.length }),
    batches: fc.integer({ min: 2, max: 9 }),
    batchSize: fc.integer({ min: 2, max: 50 }),
    retention: fc.constantFrom(...RETENTION),
    segment: fc.constantFrom(...SEGMENT),
  })
  .map(build);

function build(p) {
  const { k } = p;
  const panelStep = 2 + (p.panelAt % (k - 2)); // 2 … k-1
  // the log's story: `to` and `committed` only grow, and every step moves at least one
  const states = [];
  let to = p.to0;
  let c = Math.min(p.c0, to);
  for (let i = 0; i < k; i++) {
    if (i > 0) {
      let [dt, dc] = p.deltas[i - 1];
      if (i === 1) [dt, dc] = [Math.max(1, dt), 0];
      let t2 = to + dt;
      let c2 = Math.min(t2, c + dc);
      if (t2 === to && c2 === c) t2 += 1;
      [to, c] = [t2, c2];
    }
    const from = Math.max(0, to - 8);
    c = Math.max(c, from);
    states.push({ to, from, c });
  }
  const titles = Array.from({ length: k }, (_, i) => p.titles[i % p.titles.length]);
  titles[0] = 'Every record gets an offset';
  titles[2] = 'A rebalance pauses reading';
  titles[k - 1] = 'Lag grows while reading slows';

  const cfg = panel(450, 400, 'Consumer config (defaults)', ['max.poll.records = 500', 'fetch.min.bytes = 1']);
  const sceneAt = (s, i) =>
    scene(
      {
        src: box(100, 250, 'Checkout', { icon: 'cart', tone: 'orange' }),
        log: log(450, 250, 'orders', { from: s.from, to: s.to, slots: 8, keys: p.keys.slice(s.from, s.to).split(''), marks: [mark(s.c, 'committed', 'violet', 'bottom')] }),
        dst: box(700, 250, 'Billing', { icon: 'card', tone: 'green' }),
        ...(i >= panelStep ? { cfg: structuredClone(cfg) } : {}),
      },
      { write: link('src', 'log', { label: 'produce' }), read: link('log', 'dst', { label: 'reads' }) },
      [{ path: ['write'] }, { path: ['read'] }],
    );

  const steps = states.map((s, i) => {
    const body = [];
    if (i === 0) body.push('Each record gets an <span class="term">offset</span>, its position in the log.');
    if (i === 2) body.push('A <span class="term">rebalance</span> moves partitions between consumers.');
    body.push(`Records written: ${s.to}. Consumer lag: ${s.to - s.c}.`);
    if (i === 1) body.push(`Checkout sends ${p.batches} batches × ${p.batchSize} records = ${p.batches * p.batchSize} records.`);
    if (i === 3) body.push('When the buffer is full, <code>send()</code> blocks.');
    if (i === panelStep) {
      body.push(`<code>max.poll.records</code> is a consumer setting. <code>retention.ms</code> defaults to ${p.retention}.`);
      body.push(`<code>segment.bytes</code> defaults to ${p.segment}.`);
    }
    const prev = states[i - 1];
    const changes = [];
    if (prev) {
      if (prev.to !== s.to) changes.push(`~ Records written ${prev.to} → ${s.to}`);
      if (prev.to - prev.c !== s.to - s.c) changes.push(`~ Consumer lag ${prev.to - prev.c} → ${s.to - s.c}`);
      if (i === panelStep) changes.push('+ Consumer config');
    }
    return {
      short: `Step ${i + 1}`,
      chapter: i === 0 ? 'setup' : i === 1 ? 'problem' : CHAPTERS[i % CHAPTERS.length],
      title: titles[i],
      body,
      ...(i === 1 ? { callout: { kind: 'tip', text: 'You met appends in <em>The Log</em>.' } } : {}),
      ...(changes.length ? { changes } : {}),
      metrics: { written: s.to, lag: s.to - s.c },
      scene: sceneAt(s, i),
    };
  });
  const last = steps[k - 1];
  steps.push({
    short: 'Recap',
    chapter: 'recap',
    title: 'What to remember',
    body: ['<ul class="takeaways"><li>The log only grows.</li><li>Each consumer keeps its own position.</li><li>Lag is how far behind a reader is.</li><li>Commits record progress.</li><li>Slow readers fall behind.</li></ul>'],
    callout: { kind: 'next', text: 'Next up: <b>Offsets &amp; Commits</b>. Where committed positions live.' },
    metrics: { ...last.metrics },
    scene: structuredClone(last.scene),
  });

  const lesson = {
    id: 'consumer-lag',
    title: 'Consumer Lag',
    summary: 'How far behind a reader is, and why it grows.',
    minutes: 10,
    level: 'beginner',
    units: 'binary',
    metrics: [
      { key: 'written', label: 'Records written', unit: 'msgs' },
      { key: 'lag', label: 'Consumer lag', unit: 'msgs', better: 'lower' },
    ],
    legend: ['record'],
    goals: [
      { text: 'What an offset is', step: 1 },
      { text: 'How a rebalance moves partitions', step: 3 },
      { text: 'Why lag grows when reading slows', step: k },
    ],
    quiz: [
      { q: 'Billing has read up to offset 9 and the log end is 12. What is the lag?', options: ['3', '9', '12'], answer: 0, goal: 0, solve: () => 3, why: 'Lag is the log end minus the position: 12 − 9 = 3.' },
      { q: 'What does a rebalance do?', options: ['Deletes the oldest log segments', 'Moves partitions between consumers', 'Copies records to a new broker'], answer: 1, goal: 1, why: 'It reassigns partitions.' },
      { q: 'Why does lag grow?', options: ['Checkout writes slower than before', 'The log end offset moves backwards', 'Billing reads slower than Checkout writes'], answer: 2, goal: 2, why: 'Reading falls behind writing.' },
    ],
    steps,
  };
  return { lesson, meta: { k, panelStep, states } };
}

let outline;
/** The checker's context: the subject (prev, this, next lesson), ground truth, claims. */
export async function storyCtx() {
  outline ??= await outlineOf(SITE);
  return { subject: outline.findSubject('k'), truth: TRUTH, claims: CLAIMS };
}
