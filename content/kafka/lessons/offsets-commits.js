import { box, log, zone, panel, note, link, tag, mark, scene } from '../../../engine/kit.js';

// The cast: one partition of `orders` and the internal offsets topic, both inside
// the cluster. On the right a consumer spot ("main") and, below it, the spot where
// a replacement starts ("next"). A replacement slides up into the main spot in
// the step after it took over, so each Billing instance keeps its id.
const checkout = box(66, 135, 'Checkout', { icon: 'cart', tone: 'orange', sub: 'producer' });
const kafka = zone(371, 200, 402, 280, 'Kafka cluster', { tone: 'slate' });

/** orders-0. Processed records are dimmed; `hot` marks the ones a step is about. */
const orders = (from, to, cells, marks) => log(400, 135, 'orders-0', { slots: 9, from, to, cells, marks });
const position = (at, label = 'position') => mark(at, label, 'green');
const committed = (at) => mark(at, 'committed', 'violet', 'bottom');

const store = (...lines) => panel(345, 285, '__consumer_offsets', ['# group · topic-partition → offset', ...lines], { w: 252 });

const MAIN = [715, 135];
const NEXT = [715, 285];
const billing = (n, [x, y], sub, o = {}) => box(x, y, `Billing ${n}`, { icon: 'card', tone: 'green', sub, w: 140, ...o });
const info = (title, lines) => panel(345, 425, title, lines, { w: 252 });

const write = link('checkout', 'orders');
const read = (to) => link('orders', to, { tone: 'green' });
const commit = (from) => link(from, 'store', { tone: 'violet', fromSide: 'l', toSide: 'r', fromShift: 16, toShift: -14, mid: 0.31, label: 'commit', labelAt: 0.8 });
// the replacement: asks for the committed offset, then reads from there
const resume = (to, label, o = {}) => link('store', to, { tone: 'violet', label, fromShift: 14, toShift: 14, ...o });
const readNext = (to, o = {}) => link('orders', to, { tone: 'green', toShift: -16, mid: 0.82, ...o });

const writes = (rate = 0.7) => ({ path: ['write'], rate });
const poll = (id, rate = 0.8) => ({ path: [`-${id}`], kind: 'fetch', bounce: true, back: 'record', rate });
const commits = (id = 'commit', rate = 0.45) => ({ path: [id], kind: 'commit', rate });

export default {
  id: 'offsets-commits',
  title: 'Offsets & Commits',
  summary: 'Where a consumer group keeps its place, and how a badly timed commit skips or repeats records.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'pos', label: 'Position' },
    { key: 'committed', label: 'Committed' },
    { key: 'twice', label: 'Processed twice', better: 'lower' },
    { key: 'never', label: 'Never processed', better: 'lower' },
  ],
  legend: [['fetch', 'poll'], 'record', 'commit', 'dup'],
  goals: [
    { text: 'The difference between a position and a committed offset', step: 3 },
    { text: 'How a replacement consumer knows where to resume', step: 4 },
    { text: 'How auto-commit works, and the two ways it goes wrong', step: 6 },
    { text: 'When to commit by hand, and which offset to commit', step: 8 },
    { text: 'Why processing should be idempotent', step: 9 },
    { text: 'What auto.offset.reset decides', step: 10 },
  ],
  quiz: [
    {
      q: 'Billing has processed offsets 0 to 41 of <code>orders-0</code> and wants to commit exactly that. Which offset does it commit?',
      options: ['41: the last record it processed', '42: the next record it should read', '43: one spare, in case the commit is late'],
      answer: 1,
      why: 'A committed offset means “the next record this group should read”. Committing 41 would make a replacement process offset 41 a second time.',
    },
    {
      q: 'Auto-commit is on. The last commit said 10, Billing has since charged orders 10, 11 and 12, and then it crashes. What does its replacement do?',
      options: [
        'It resumes at 10 and charges orders 10 to 12 again',
        'It resumes at 13, because the broker knows what was fetched',
        'It starts at the log end, as auto.offset.reset says',
      ],
      answer: 0,
      why: 'After a crash only the committed offset is left. <code>auto.offset.reset</code> is not consulted: it applies only when the group has no valid committed offset.',
    },
    {
      q: 'Billing hands each batch to worker threads and polls again at once, with auto-commit on. Why can a crash now lose orders?',
      options: [
        'Worker threads cannot commit, so no offset is ever saved',
        'The partition drops records once they have been fetched',
        'Auto-commit saves what poll() returned, finished or not',
      ],
      answer: 2,
      why: 'Auto-commit only knows what <code>poll()</code> handed out. If the committed offset is past records that are still queued, a replacement resumes after them and they are never processed.',
    },
    {
      q: 'Billing commits by hand after each batch. A crash between the work and the commit still replays the batch. What makes that harmless?',
      options: [
        'A shorter auto.commit.interval.ms',
        'Idempotent processing: a payments table keyed by order id',
        'commitAsync() in place of commitSync()',
      ],
      answer: 1,
      why: 'The gap between doing the work and committing it cannot be closed from the consumer. If charging an order twice has the same effect as charging it once, the replay does no damage.',
    },
  ],
  steps: [
    {
      short: 'Position',
      chapter: 'setup',
      title: 'A position lives in memory',
      body: [
        'Billing reads partition 0 of <code>orders</code> and charges a card for each record. Its <span class="term">position</span> is the offset it will read next: 4. Offsets 0 to 3 are done.',
        'The position is a variable inside the consumer process. Nothing on the brokers knows it.',
      ],
      callout: { kind: 'tip', text: 'Faded records are the ones Billing has finished processing. Watch them in this lesson.' },
      metrics: { pos: 4, committed: null, twice: 0, never: 0 },
      scene: scene(
        {
          checkout,
          kafka,
          orders: orders(0, 7, { '0-3': 'dim' }, [position(4)]),
          b1: billing(1, MAIN, 'position 4', { tags: [tag('in memory only', 'slate')] }),
        },
        { write, read: read('b1') },
        [writes(), poll('read')],
      ),
    },
    {
      short: 'Crash',
      chapter: 'problem',
      title: 'The position dies with the process',
      body: [
        'Billing 1 crashes at position 6. A replacement starts within seconds, with an empty memory.',
        'It has two bad options. Start at offset 0, and charge six customers a second time. Or start at the end of the log, and never charge orders 6 and 7.',
      ],
      callout: { kind: 'warn', text: 'A consumer that cannot say where it stopped must choose between repeating work and skipping it.' },
      changes: ['− Billing 1 crashed; its position, 6, is gone', '+ Billing 2 starts with no position', '+ Two more orders: offsets 6 and 7'],
      metrics: { pos: { v: '?', tone: 'bad' }, committed: null, twice: 0, never: 0 },
      scene: scene(
        {
          checkout,
          kafka,
          orders: orders(0, 8, { '0-5': 'dim' }, [mark(6, 'was here', 'red')]),
          b1: billing(1, MAIN, 'crashed', { state: 'down' }),
          b2: billing(2, NEXT, 'position ?', { tags: [tag('start where?', 'amber')] }),
        },
        { write, readNext: readNext('b2', { style: 'dashed' }) },
        [writes()],
      ),
    },
    {
      short: 'Commit',
      chapter: 'solution',
      title: 'Commit: save the position in Kafka',
      body: [
        'A consumer <span class="term">commits</span> its offset: it sends “group <code>billing</code>, <code>orders-0</code>, offset 6” to the group coordinator, which writes it to an internal topic, <code>__consumer_offsets</code>.',
        'There is one <span class="term">committed offset</span> per group and partition. It means “the next record this group should read”: 6 says that 0 to 5 are done.',
        'The position moves with every record. The committed offset moves only when someone commits.',
      ],
      callout: { kind: 'tip', text: '<code>__consumer_offsets</code> is a topic like any other, keyed by group, topic and partition. The latest value per key is the one that counts.' },
      changes: ['+ __consumer_offsets: billing · orders-0 → 6', '+ Mark on the log: committed, at 6', '~ Billing 2 runs; its position is 7'],
      metrics: { pos: 7, committed: 6, twice: 0, never: 0 },
      scene: scene(
        {
          checkout,
          kafka,
          orders: orders(0, 8, { '0-6': 'dim' }, [position(7), committed(6)]),
          store: store('> billing · orders-0 → 6'),
          b2: billing(2, MAIN, 'position 7'),
        },
        { write, read: read('b2'), commit: commit('b2') },
        [writes(), poll('read'), commits()],
      ),
    },
    {
      short: 'Resume',
      chapter: 'technique',
      title: 'Resume from the committed offset',
      body: [
        'Billing 2 commits 8, then crashes. Billing 3 takes over the partition. Before it reads anything it asks the coordinator for the group’s committed offset on <code>orders-0</code>, gets 8, and sets its position to 8.',
        'Nothing is repeated and nothing is skipped, because this commit matched exactly what had been processed.',
      ],
      callout: { kind: 'insight', text: 'After a crash the committed offset is all that is left. Everything depends on how well it matches the work actually done.' },
      changes: ['~ Committed 6 → 8', '− Billing 2 crashed', '+ Billing 3 fetches the committed offset and starts at 8'],
      metrics: { pos: 8, committed: 8, twice: 0, never: 0 },
      scene: scene(
        {
          checkout,
          kafka,
          orders: orders(0, 9, { '0-7': 'dim' }, [position(8), committed(8)]),
          store: store('> billing · orders-0 → 8'),
          b2: billing(2, MAIN, 'crashed', { state: 'down' }),
          b3: billing(3, NEXT, 'position 8', { tags: [tag('resumes at 8', 'green')] }),
        },
        { write, resume: resume('b3', 'committed: 8'), readNext: readNext('b3') },
        [writes(), commits('resume', 0.6), poll('readNext')],
      ),
    },
    {
      short: 'Auto-commit',
      chapter: 'technique',
      title: 'Auto-commit: every five seconds',
      body: [
        'By default you never call commit: <code>enable.auto.commit</code> is <code>true</code> and the consumer commits for you. Each <code>poll()</code> checks whether <code>auto.commit.interval.ms</code> (5 seconds) has passed. If it has, the consumer commits its position, which covers everything earlier polls returned.',
        'So the committed offset trails the position by up to five seconds of records. Right now: position 12, committed 10.',
      ],
      callout: { kind: 'tip', text: 'Auto-commit knows which records <code>poll()</code> handed out. It does not know whether your code has finished with them.' },
      changes: ['+ Auto-commit on a 5 second timer', '~ Position 12, committed 10', '~ Billing 3 moved up: it is the consumer now'],
      metrics: { pos: 12, committed: 10, twice: 0, never: 0 },
      scene: scene(
        {
          checkout,
          kafka,
          orders: orders(6, 14, { '6-11': 'dim' }, [position(12), committed(10)]),
          store: store('> billing · orders-0 → 10'),
          b3: billing(3, MAIN, 'position 12'),
          cfg: info('Consumer config: billing', ['> enable.auto.commit = true', '> auto.commit.interval.ms = 5000', '# both are the defaults', '# last commit: 3 s ago']),
        },
        { write, read: read('b3'), commit: commit('b3') },
        [writes(), poll('read'), commits('commit', 0.3)],
      ),
    },
    {
      short: 'Twice',
      chapter: 'problem',
      title: 'Commit behind the work: duplicates',
      body: [
        'Billing 3 has processed everything up to offset 12 when it crashes. The last auto-commit, four seconds earlier, said 10.',
        'Billing 4 resumes at 10 and processes 10, 11 and 12 again. Three customers are charged twice.',
        'Nothing skipped, some repeated: this is <span class="term">at-least-once</span> delivery.',
      ],
      callout: { kind: 'warn', text: 'Any crash can replay up to <code>auto.commit.interval.ms</code> of records. A shorter interval narrows the window without closing it.' },
      changes: ['− Billing 3 crashed at position 13', '~ Billing 4 resumes at the committed offset: 10', '~ Offsets 10–12 processed a second time'],
      metrics: { pos: 10, committed: 10, twice: 3, never: 0 },
      scene: scene(
        {
          checkout,
          kafka,
          orders: orders(6, 14, { '6-9': 'dim', '10-12': 'hot' }, [mark(13, 'crashed here', 'red'), position(10), committed(10)]),
          store: store('> billing · orders-0 → 10'),
          b3: billing(3, MAIN, 'crashed', { state: 'down' }),
          b4: billing(4, NEXT, 'position 10', { tags: [tag('repeats 10–12', 'amber')] }),
          cfg: info('Consumer config: billing', ['> enable.auto.commit = true', '> auto.commit.interval.ms = 5000', '! last commit: 4 s before the crash', '! committed 10, work done up to 12']),
        },
        { write, resume: resume('b4', 'committed: 10'), readNext: readNext('b4') },
        [writes(), commits('resume', 0.6), { path: ['-readNext'], kind: 'fetch', bounce: true, back: 'dup', rate: 0.9 }],
      ),
    },
    {
      short: 'Skipped',
      chapter: 'problem',
      title: 'Commit ahead of the work: skipped',
      body: [
        'To go faster, Billing 4 hands each batch to a pool of worker threads and polls again at once. <code>poll()</code> has returned offsets up to 16. The workers have finished up to 13.',
        'Auto-commit saves 17, because that is the position. Then the process crashes with 14, 15 and 16 still queued. Billing 5 resumes at 17, and three orders are never charged.',
        'Each record at most once, some never: <span class="term">at-most-once</span>.',
      ],
      callout: { kind: 'warn', text: 'Nothing fails and nothing is logged. The records are still in the partition; the group’s committed offset is simply past them.' },
      changes: ['~ Billing 4 processes on worker threads', '− Billing 4 crashed: processed up to 13, committed 17', '~ Billing 5 resumes at 17; offsets 14–16 skipped'],
      metrics: { pos: 17, committed: 17, twice: 3, never: 3 },
      scene: scene(
        {
          checkout,
          kafka,
          orders: orders(10, 18, { '10-13': 'dim', '14-16': 'hot' }, [mark(14, 'work done', 'red'), position(17), committed(17)]),
          store: store('> billing · orders-0 → 17'),
          b4: billing(4, MAIN, 'crashed', { state: 'down' }),
          b5: billing(5, NEXT, 'position 17', { tags: [tag('skips 14–16', 'red')] }),
          cfg: info('What Billing 4 did', ['poll() returned 10–16', 'workers finished 10–13', '! auto-commit saved 17', '! crash: 14–16 still queued']),
        },
        { write, resume: resume('b5', 'committed: 17'), readNext: readNext('b5') },
        [writes(), commits('resume', 0.6), poll('readNext')],
      ),
    },
    {
      short: 'Commit after',
      chapter: 'solution',
      title: 'Commit after the work is done',
      body: [
        'Set <code>enable.auto.commit=false</code> and commit once a batch is processed. The committed offset can then never run ahead of the work, so nothing is skipped.',
        '<code>commitSync()</code> commits the current position, so everything the last <code>poll()</code> returned. It blocks until the broker confirms and retries if it must. <code>commitAsync()</code> does not wait and does not retry: quicker, and fine when another commit follows soon.',
        'To commit one specific record, pass its offset <b>plus one</b>: the next record to read.',
      ],
      callout: { kind: 'tip', text: 'A common pattern: <code>commitAsync()</code> inside the loop, one <code>commitSync()</code> on shutdown.' },
      changes: ['~ Auto-commit off', '+ commitSync() after each processed batch', '~ Position 19, committed 19'],
      metrics: { pos: 19, committed: 19, twice: 3, never: 3 },
      scene: scene(
        {
          checkout,
          kafka,
          orders: orders(12, 20, { '12-18': 'dim' }, [position(19), committed(19)]),
          store: store('> billing · orders-0 → 19'),
          b5: billing(5, MAIN, 'position 19'),
          cfg: info('Billing: the poll loop', ['# enable.auto.commit = false', 'records = consumer.poll(…)', 'for (r : records) charge(r)', '> consumer.commitSync()']),
        },
        { write, read: read('b5'), commit: commit('b5') },
        [writes(), poll('read'), commits('commit', 0.7)],
      ),
    },
    {
      short: 'Idempotent',
      chapter: 'tradeoff',
      title: 'Make replays harmless',
      body: [
        'Committing after the work leaves one gap. Offsets 19 and 20 are processed, and the commit that says 21 has not happened yet. A crash now replays both: still at-least-once.',
        'The consumer cannot close that gap, so make the replay harmless. Processing is <span class="term">idempotent</span> when doing it twice has the same effect as doing it once. Here the payments table is keyed by order id: a second insert of order 1042 is rejected.',
      ],
      callout: { kind: 'insight', text: 'At-least-once delivery plus idempotent processing: every order charged, and charged once. Exactly-once and transactions are in <em>Delivery Guarantees</em>.' },
      changes: ['~ Offsets 19–20: processed, not yet committed', '+ Payments DB, keyed by order id', '+ A repeated charge is rejected'],
      metrics: { pos: 21, committed: 19, twice: 3, never: 3 },
      scene: scene(
        {
          checkout,
          kafka,
          orders: orders(12, 21, { '12-18': 'dim', '19-20': 'hot' }, [position(21), committed(19)]),
          store: store('> billing · orders-0 → 19'),
          b5: billing(5, MAIN, 'position 21'),
          db: box(715, 425, 'Payments DB', { icon: 'db', tone: 'violet', sub: 'key: order id', w: 140 }),
          chargeNote: note(752, 285, 'charge', { tone: 'slate' }),
          cfg: info('Table payments', ['# primary key: order_id', '+ insert order 1042 → stored', '! insert order 1042 → rejected', '# charged once, whatever replays']),
        },
        { write, read: read('b5'), commit: commit('b5'), charge: link('b5', 'db', { tone: 'slate' }) },
        [writes(), poll('read'), commits('commit', 0.4), { path: ['charge'], pattern: ['record', 'record', 'dup'], rate: 1 }],
      ),
    },
    {
      short: 'No offset',
      chapter: 'technique',
      title: 'No offset yet: auto.offset.reset',
      body: [
        'Analytics starts a new group. <code>__consumer_offsets</code> has no entry for <code>analytics</code>, so there is nothing to resume from.',
        '<code>auto.offset.reset</code> decides. The default, <code>latest</code>, starts at the log end: Analytics sees only new orders. <code>earliest</code> starts at the oldest record still in the log. <code>none</code> raises an error instead of guessing.',
      ],
      callout: { kind: 'warn', text: 'The setting matters only when there is no valid committed offset. That includes expiry: a group with no members for 7 days (<code>offsets.retention.minutes</code>) loses its offsets.' },
      changes: ['+ Group analytics: no committed offset', '+ auto.offset.reset = latest → it starts at 22', '~ Billing: position 22, committed 22'],
      metrics: { pos: 22, committed: 22, twice: 3, never: 3 },
      scene: scene(
        {
          checkout,
          kafka,
          orders: orders(14, 22, { '14-21': 'dim' }, [position(22, 'billing'), mark(14, '← earliest', 'violet', 'bottom'), mark(22, 'latest', 'violet', 'bottom')]),
          store: store('billing · orders-0 → 22', '! analytics · orders-0 → no entry'),
          b5: billing(5, MAIN, 'position 22'),
          an: box(NEXT[0], NEXT[1], 'Analytics', { icon: 'chart', tone: 'violet', sub: 'new group', w: 140, tags: [tag('starts at 22', 'violet')] }),
          cfg: info('Consumer config: analytics', ['> auto.offset.reset = latest', '# default: new records only', '# earliest: oldest record kept', '# none: error, you decide']),
        },
        { write, read: read('b5'), resume: resume('an', 'no offset', { style: 'dashed' }), readNext: readNext('an', { tone: 'violet' }) },
        [writes(), poll('read'), poll('readNext', 0.6)],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>The <b>position</b> is in the consumer’s memory. The <b>committed offset</b> is saved in <code>__consumer_offsets</code>, per group and partition.</li>
          <li>A new or restarted consumer <b>resumes from the committed offset</b>.</li>
          <li>Committed behind the work: records processed twice. Committed ahead of it: records skipped.</li>
          <li><b>Auto-commit</b> saves what <code>poll()</code> returned, every 5 seconds. Commit by hand, after processing, when it matters.</li>
          <li>Commit the offset of the <b>next</b> record to read, and make processing <b>idempotent</b>: replays will happen.</li>
          <li><code>auto.offset.reset</code> applies only when there is no committed offset.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Rebalancing</b>. Each crash here moved the partition to another consumer. That handover has a cost of its own.' },
      metrics: { pos: 24, committed: 24, twice: 3, never: 3 },
      scene: scene(
        {
          checkout,
          kafka,
          orders: orders(16, 24, { '16-23': 'dim' }, [position(24), committed(24)]),
          store: store('> billing · orders-0 → 24', '> analytics · orders-0 → 24'),
          b5: billing(5, MAIN, 'position 24'),
        },
        { write, read: read('b5'), commit: commit('b5') },
        [writes(), poll('read'), commits('commit', 0.5)],
      ),
    },
  ],
};
