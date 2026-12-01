import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Three brokers in a triangle: the leader's broker on top, the two followers below.
// Every replica of orders-0 is a log inside its broker's zone; followers fetch upwards.
const AT = { 1: [400, 96], 2: [200, 296], 3: [600, 296] };
const broker = (n, sub, o = {}) => zone(AT[n][0], AT[n][1], 300, 112, `Broker ${n}`, { tone: 'slate', sub, ...o });
const replica = (n, to, o = {}) => log(AT[n][0], AT[n][1] + 18, '', { slots: 8, to, ...o });

const LEO = (at) => mark(at, 'LEO', 'slate');
const HW = (at) => mark(at, 'HW', 'green');

const checkout = (o = {}) => box(90, 114, 'Checkout', { icon: 'cart', tone: 'orange', sub: 'producer', ...o });
const billing = (o = {}) => box(710, 114, 'Billing', { icon: 'card', tone: 'green', sub: 'consumer', ...o });

const produce = (o = {}) => link('checkout', 'r1', { label: 'produce', ...o });
const consume = (o = {}) => link('r1', 'billing', { label: 'fetch', tone: 'green', ...o });
const f2 = (o = {}) => link('r2', 'r1', { fromSide: 'r', toSide: 'b', toShift: -30, tone: 'teal', label: 'fetch', labelAt: 0.72, ...o });
const f3 = (o = {}) => link('r3', 'r1', { fromSide: 'l', toSide: 'b', toShift: 30, tone: 'teal', label: 'fetch', labelAt: 0.72, ...o });

const state = (...lines) => panel(400, 418, 'orders · partition 0', lines, { w: 200 });

const writes = (rate = 0.8) => ({ path: ['produce'], rate, bounce: true });
const unacked = (rate = 0.8) => ({ path: ['produce'], rate });
const reads = (rate = 0.8) => ({ path: ['consume'], rate });
const copies = (id, rate = 1) => ({ path: [id], kind: 'fetch', bounce: true, back: 'repl', rate });

export default {
  id: 'replication-isr',
  title: 'Replication & the ISR',
  summary: 'Three copies of every partition, and the rule that decides which of them count.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'copies', label: 'Live copies', better: 'higher' },
    { key: 'isr', label: 'In-sync replicas', better: 'higher' },
    { key: 'end', label: 'Leader log end' },
    { key: 'hw', label: 'High watermark' },
  ],
  legend: ['record', 'ack', ['fetch', 'fetch request'], 'repl'],
  goals: [
    { text: 'Leader and followers: who takes writes and who copies', step: 3 },
    { text: 'Log end offset and high watermark, and why consumers stop at the HW', step: 5 },
    { text: 'What puts a replica in the ISR, and what takes it out', step: 6 },
    { text: 'Why an under-replicated partition stays available', step: 8 },
    { text: 'How acks=all and min.insync.replicas lean on the ISR', step: 10 },
  ],
  quiz: [
    {
      q: 'The leader of <code>orders-0</code> is at log end offset 8 and so is Broker 2. Broker 3 is stalled at 6 and still in the ISR. Which offsets can Billing read?',
      options: ['0 to 7: everything the leader has written', '0 to 5: everything below the lowest LEO in the ISR', '0 to 6: up to the record Broker 3 is waiting for'],
      answer: 1,
      why: 'Consumers read only below the high watermark, and the high watermark is the lowest log end offset in the ISR: 6. Offsets 6 and 7 are written but not committed.',
    },
    {
      q: 'During that stall, Checkout’s <code>acks=all</code> writes got no answer. Why?',
      options: ['The high watermark could not move past Broker 3’s log end', 'The leader stops appending until every follower has fetched', 'Broker 3 held a lock on the partition while it was stalled'],
      answer: 0,
      why: 'The leader kept appending. But <code>acks=all</code> is answered only once the high watermark passes the record, and a stalled replica that still counts as in sync holds the high watermark back.',
    },
    {
      q: 'After 30 seconds the leader drops Broker 3 from the ISR. What state is <code>orders-0</code> in?',
      options: ['Offline until Broker 3 has caught up again', 'Moved: Broker 3’s replica is rebuilt on another broker', 'Under-replicated, and still fully readable and writable'],
      answer: 2,
      why: 'Leaving the ISR only means “does not count for now”. The ISR is {1, 2}, the high watermark moves again, and Broker 3 stays in the replica list and rejoins once it has caught up.',
    },
    {
      q: '<code>orders</code> has replication factor 3 and <code>min.insync.replicas=2</code>. Brokers 2 and 3 are down. What do Checkout (<code>acks=all</code>) and Billing see?',
      options: ['Both carry on, because the leader is still up', 'Checkout’s writes are refused; Billing keeps reading', 'Both fail, because the partition is offline'],
      answer: 1,
      why: 'The ISR is the leader alone, smaller than <code>min.insync.replicas</code>, so the leader refuses <code>acks=all</code> writes rather than keep a single copy. Committed records stay readable.',
    },
  ],
  steps: [
    {
      short: 'One copy',
      chapter: 'setup',
      title: 'One partition, one broker, one copy',
      body: [
        'The shop’s <code>orders</code> topic was created with a replication factor of 1. Partition 0 lives on Broker 1 and nowhere else: one directory on one disk.',
        'Checkout appends to it and Billing reads from it. The other two brokers in the cluster hold other partitions and have never seen these orders.',
      ],
      callout: { kind: 'tip', text: 'A partition is not spread thinly over the cluster. Each copy of it is a complete log on one broker.' },
      metrics: { copies: 1, isr: null, end: 4, hw: null },
      scene: scene(
        {
          b1: broker(1, 'orders-0 · the only copy'),
          b2: broker(2, 'no copy of orders-0'),
          b3: broker(3, 'no copy of orders-0'),
          r1: replica(1, 4),
          checkout: checkout(),
          billing: billing(),
        },
        { produce: produce(), consume: consume() },
        [writes(), reads()],
      ),
    },
    {
      short: 'Broker dies',
      chapter: 'problem',
      title: 'The broker dies and takes the orders with it',
      body: [
        'At 02:10 Broker 1’s disk fails. Every order in <code>orders-0</code> was on that disk.',
        'Checkout cannot write and Billing cannot read, because no other broker has the partition. If the machine comes back with its disk intact, the shop was closed for the length of the repair. If it does not, the orders are gone.',
      ],
      callout: { kind: 'warn', text: 'Acks, retries and idempotence protect a record on its way <em>to</em> the broker. They cannot protect it from losing the only disk it was written to.' },
      changes: ['− Broker 1 is down', '− The only copy of orders-0 is unreachable', '~ Checkout and Billing both fail'],
      metrics: { copies: { v: 0, tone: 'bad' }, isr: null, end: null, hw: null },
      scene: scene(
        {
          b1: broker(1, 'orders-0 · the only copy', { state: 'down' }),
          b2: broker(2, 'no copy of orders-0'),
          b3: broker(3, 'no copy of orders-0'),
          r1: replica(1, 4, { state: 'down' }),
          checkout: checkout({ tags: [tag('cannot write', 'red')] }),
          billing: billing({ tags: [tag('cannot read', 'red')] }),
        },
        { produce: produce({ style: 'fail' }), consume: link('billing', 'r1', { label: 'fetch', style: 'fail' }) },
        [unacked(), { path: ['consume'], kind: 'fetch', rate: 0.7 }],
      ),
    },
    {
      short: 'Three copies',
      chapter: 'solution',
      title: 'Replication factor 3',
      body: [
        'Create the topic with <code>--replication-factor 3</code> and each partition gets three <span class="term">replicas</span>, each on a different broker.',
        'One replica is the <span class="term">leader</span>: every write goes to it. The other two are <span class="term">followers</span>. Their only job is to copy the leader’s log, record for record, with the same offsets.',
        'Checkout and Billing still talk to Broker 1. For them nothing has changed.',
      ],
      callout: { kind: 'tip', text: 'Leadership is per partition. Broker 1 leads <code>orders-0</code> and at the same time follows other partitions that brokers 2 and 3 lead.' },
      changes: ['+ A replica of orders-0 on Broker 2 and on Broker 3', '~ Broker 1’s replica is the leader', '~ Live copies 1 → 3'],
      metrics: { copies: { v: 3, tone: 'good' }, isr: null, end: 4, hw: null },
      scene: scene(
        {
          b1: broker(1, 'orders-0 · leader', { tone: 'blue' }),
          b2: broker(2, 'orders-0 · follower'),
          b3: broker(3, 'orders-0 · follower'),
          r1: replica(1, 4),
          r2: replica(2, 4),
          r3: replica(3, 4),
          checkout: checkout(),
          billing: billing(),
          state: state('Leader:    1', 'Replicas:  1, 2, 3'),
        },
        { produce: produce(), consume: consume() },
        [writes(0.5), reads(0.5)],
      ),
    },
    {
      short: 'Fetch & LEO',
      chapter: 'technique',
      title: 'Followers pull, the way consumers do',
      body: [
        'The leader does not push. Each follower sends it <b>fetch requests</b>, the same request a consumer uses: “give me what you have from offset 5 on”.',
        'So every replica has its own <span class="term">log end offset</span> (LEO), the next offset it will write. Two orders have just arrived. The leader is at 6, Broker 2 has copied one of them and is at 5, Broker 3 is still at 4.',
      ],
      callout: { kind: 'insight', text: 'The fetch offset doubles as a progress report. A follower that asks for offset 5 has everything below 5, so the leader always knows how far each follower is.' },
      changes: ['+ Followers fetch from the leader', '+ Two new orders on the leader: offsets 4 and 5', '~ LEO: leader 6, Broker 2 at 5, Broker 3 at 4'],
      metrics: { copies: 3, isr: null, end: 6, hw: null },
      scene: scene(
        {
          b1: broker(1, 'orders-0 · leader', { tone: 'blue' }),
          b2: broker(2, 'orders-0 · follower'),
          b3: broker(3, 'orders-0 · follower'),
          r1: replica(1, 6, { marks: [LEO(6)] }),
          r2: replica(2, 5, { marks: [LEO(5)] }),
          r3: replica(3, 4, { marks: [LEO(4)] }),
          checkout: checkout(),
          billing: billing(),
          state: state('Leader:    1', 'Replicas:  1, 2, 3'),
        },
        { produce: produce(), consume: consume(), f2: f2(), f3: f3() },
        [unacked(), copies('f2'), copies('f3', 0.7)],
      ),
    },
    {
      short: 'Watermark',
      chapter: 'technique',
      title: 'The high watermark: what is safe to show',
      body: [
        'Offsets 4 and 5 are on the leader but not yet on both followers. If Broker 1 died this second, a follower that lacks one or both of them would take over.',
        'So the leader keeps a <span class="term">high watermark</span> (HW): the offset up to which every replica that is keeping up has the data. Here it is 4. Consumers are only given records below it, so Billing sees offsets 0 to 3 and nothing more yet.',
      ],
      callout: { kind: 'insight', text: 'A record below the high watermark is <b>committed</b>. Kafka’s durability promise is about committed records: they survive as long as one in-sync replica does.' },
      changes: ['+ High watermark on the leader: 4', '~ Billing may read offsets 0–3 only', '~ Offsets 4 and 5 are written but not committed'],
      metrics: { copies: 3, isr: null, end: 6, hw: 4 },
      scene: scene(
        {
          b1: broker(1, 'orders-0 · leader', { tone: 'blue' }),
          b2: broker(2, 'orders-0 · follower'),
          b3: broker(3, 'orders-0 · follower'),
          r1: replica(1, 6, { marks: [HW(4), LEO(6)] }),
          r2: replica(2, 5, { marks: [LEO(5)] }),
          r3: replica(3, 4, { marks: [LEO(4)] }),
          checkout: checkout(),
          billing: billing({ tags: [tag('reads below 4', 'green')] }),
          state: state('Leader:    1', 'Replicas:  1, 2, 3'),
        },
        { produce: produce(), consume: consume(), f2: f2(), f3: f3() },
        [unacked(), reads(0.5), copies('f2'), copies('f3', 0.7)],
      ),
    },
    {
      short: 'The ISR',
      chapter: 'technique',
      title: 'The in-sync replica set',
      body: [
        '“Keeping up” has a precise meaning. The leader tracks the <span class="term">in-sync replicas</span> (ISR): itself, plus every follower that reached the end of its log recently. “Recently” means within <code>replica.lag.time.max.ms</code>, 30 seconds by default.',
        'Both followers have now fetched up to offset 6, so the ISR is {1, 2, 3} and the high watermark moves to 6. The rule is short: <b>HW = the lowest LEO in the ISR</b>.',
      ],
      callout: { kind: 'tip', text: 'This is what <code>acks=all</code> waits for (see <em>Acks & Durability</em>): the leader answers Checkout once the high watermark has passed its record, which means every in-sync replica has it.' },
      changes: ['~ Both followers caught up: LEO 6 everywhere', '+ ISR: 1, 2, 3', '~ High watermark 4 → 6'],
      metrics: { copies: 3, isr: 3, end: 6, hw: 6 },
      scene: scene(
        {
          b1: broker(1, 'orders-0 · leader', { tone: 'blue' }),
          b2: broker(2, 'follower · in sync'),
          b3: broker(3, 'follower · in sync'),
          r1: replica(1, 6, { marks: [HW(6), LEO(6)] }),
          r2: replica(2, 6, { marks: [LEO(6)] }),
          r3: replica(3, 6, { marks: [LEO(6)] }),
          checkout: checkout(),
          billing: billing({ tags: [tag('reads below 6', 'green')] }),
          state: state('Leader:    1', 'Replicas:  1, 2, 3', '> Isr:       1, 2, 3'),
        },
        { produce: produce(), consume: consume(), f2: f2(), f3: f3() },
        [writes(), reads(), copies('f2'), copies('f3')],
      ),
    },
    {
      short: 'Slow follower',
      chapter: 'problem',
      title: 'One follower stops keeping up',
      body: [
        'Another workload saturates Broker 3’s disk and its fetches stall. Two more orders arrive. The leader and Broker 2 reach 8; Broker 3 is stuck at 6.',
        'Broker 3 is still in the ISR, so the high watermark cannot move past 6. Offsets 6 and 7 sit on two brokers, uncommitted. Billing is not shown them, and Checkout’s <code>acks=all</code> requests wait for an answer.',
      ],
      callout: { kind: 'warn', text: 'While a stalled follower still counts as in sync, the whole partition moves at its pace.' },
      changes: ['~ Broker 3 stalls at LEO 6', '~ Leader and Broker 2 at LEO 8', '~ High watermark stuck at 6', '~ Checkout waits for acks'],
      metrics: { copies: 3, isr: 3, end: 8, hw: { v: 6, tone: 'warn' } },
      scene: scene(
        {
          b1: broker(1, 'orders-0 · leader', { tone: 'blue' }),
          b2: broker(2, 'follower · in sync'),
          b3: broker(3, 'follower · stalled', { tone: 'amber' }),
          r1: replica(1, 8, { marks: [HW(6), LEO(8)] }),
          r2: replica(2, 8, { marks: [LEO(8)] }),
          r3: replica(3, 6, { marks: [LEO(6)] }),
          checkout: checkout({ tags: [tag('waiting for acks', 'amber')] }),
          billing: billing({ tags: [tag('reads below 6', 'amber')] }),
          state: state('Leader:    1', 'Replicas:  1, 2, 3', '> Isr:       1, 2, 3'),
        },
        { produce: produce(), consume: consume({ style: 'dashed' }), f2: f2(), f3: f3({ style: 'off' }) },
        [unacked(), copies('f2')],
      ),
    },
    {
      short: 'ISR shrinks',
      chapter: 'solution',
      title: 'The leader drops it from the ISR',
      body: [
        'After 30 seconds without catching up, the leader removes Broker 3 from the ISR and has the controller record the new set: {1, 2}.',
        'The high watermark is now the lowest LEO of two replicas, so it jumps to 8. Checkout’s writes are acknowledged again and Billing gets its orders.',
        'The partition is <span class="term">under-replicated</span>: fewer in-sync replicas than replicas. It stays fully writable and readable.',
      ],
      callout: { kind: 'tip', text: 'Under-replicated partitions are the first thing to alert on. In a healthy cluster the count is zero.' },
      changes: ['− Broker 3 out of the ISR', '~ ISR: 1, 2', '~ High watermark 6 → 8', '~ orders-0 is under-replicated, and available'],
      metrics: { copies: 3, isr: { v: 2, tone: 'warn' }, end: 8, hw: { v: 8, tone: 'good' } },
      scene: scene(
        {
          b1: broker(1, 'orders-0 · leader', { tone: 'blue' }),
          b2: broker(2, 'follower · in sync'),
          b3: broker(3, 'follower · out of sync', { tone: 'amber' }),
          r1: replica(1, 8, { marks: [HW(8), LEO(8)] }),
          r2: replica(2, 8, { marks: [LEO(8)] }),
          r3: replica(3, 6, { marks: [LEO(6)] }),
          checkout: checkout(),
          billing: billing({ tags: [tag('reads below 8', 'green')] }),
          state: state('Leader:    1', 'Replicas:  1, 2, 3', '! Isr:       1, 2'),
        },
        { produce: produce(), consume: consume(), f2: f2(), f3: f3({ style: 'off' }) },
        [writes(), reads(), copies('f2')],
      ),
    },
    {
      short: 'Rejoin',
      chapter: 'technique',
      title: 'Catch up, then rejoin',
      body: [
        'The noisy workload ends. Broker 3 was dropped from the ISR, not from the replica list, so it simply resumes fetching from its own log end, offset 6.',
        'Once its log end reaches the high watermark, 8, the leader adds it back and the ISR is {1, 2, 3} again. Nobody had to step in and no data was moved by hand.',
      ],
      callout: { kind: 'insight', text: 'The ISR is not configuration. It is a live list that shrinks and grows as followers fall behind and catch up.' },
      changes: ['~ Broker 3 fetches again: LEO 6 → 8', '+ Broker 3 back in the ISR', '~ ISR: 1, 2, 3'],
      metrics: { copies: 3, isr: { v: 3, tone: 'good' }, end: 8, hw: 8 },
      scene: scene(
        {
          b1: broker(1, 'orders-0 · leader', { tone: 'blue' }),
          b2: broker(2, 'follower · in sync'),
          b3: broker(3, 'follower · in sync'),
          r1: replica(1, 8, { marks: [HW(8), LEO(8)] }),
          r2: replica(2, 8, { marks: [LEO(8)] }),
          r3: replica(3, 8, { marks: [LEO(8)] }),
          checkout: checkout(),
          billing: billing({ tags: [tag('reads below 8', 'green')] }),
          state: state('Leader:    1', 'Replicas:  1, 2, 3', '> Isr:       1, 2, 3'),
        },
        { produce: produce(), consume: consume(), f2: f2(), f3: f3() },
        [writes(), reads(), copies('f2'), copies('f3', 1.6)],
      ),
    },
    {
      short: 'Min ISR',
      chapter: 'tradeoff',
      title: 'How small may the ISR get?',
      body: [
        'Now brokers 2 and 3 are both down and the ISR shrinks to the leader alone. With the default <code>min.insync.replicas=1</code>, <code>acks=all</code> is still satisfied: “all” in-sync replicas is one broker. The shop is back to a single copy and nothing told it so.',
        'Set <code>min.insync.replicas=2</code> on the topic and the leader refuses <code>acks=all</code> writes with <code>NotEnoughReplicasException</code> while the ISR is smaller than 2. Reads carry on.',
      ],
      callout: { kind: 'tip', text: 'The usual pairing is replication factor 3 with <code>min.insync.replicas=2</code>: one broker can fail with no data loss and no downtime. A second failure stops writes rather than risk them.' },
      changes: ['− Brokers 2 and 3 are down', '~ ISR: 1', '+ min.insync.replicas = 2', '~ Checkout’s writes are refused; Billing still reads'],
      metrics: { copies: { v: 1, tone: 'bad' }, isr: { v: 1, tone: 'bad' }, end: 8, hw: 8 },
      scene: scene(
        {
          b1: broker(1, 'orders-0 · leader', { tone: 'blue' }),
          b2: broker(2, 'follower', { state: 'down' }),
          b3: broker(3, 'follower', { state: 'down' }),
          r1: replica(1, 8, { marks: [HW(8), LEO(8)] }),
          r2: replica(2, 8, { state: 'down' }),
          r3: replica(3, 8, { state: 'down' }),
          checkout: checkout({ tags: [tag('NotEnoughReplicas', 'red')] }),
          billing: billing({ tags: [tag('reads below 8', 'green')] }),
          state: panel(280, 418, 'orders · partition 0', ['Leader:    1', 'Replicas:  1, 2, 3', '! Isr:       1'], { w: 200 }),
          cfg: panel(530, 418, 'Topic config: orders', ['> min.insync.replicas = 2', '# default: 1', '# acks=all needs 2 in sync']),
        },
        { produce: produce({ style: 'fail' }), consume: consume() },
        [unacked(), reads(0.5)],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>A partition has <b>replicas</b> on different brokers. The <b>leader</b> takes the writes; <b>followers</b> copy it by fetching.</li>
          <li>Each replica has a <b>log end offset</b>. The <b>high watermark</b> is the lowest LEO in the ISR, and consumers read only below it.</li>
          <li>The <b>ISR</b> is the leader plus the followers that caught up within <code>replica.lag.time.max.ms</code> (30 s).</li>
          <li>A follower that falls behind is dropped from the ISR. The partition is <b>under-replicated</b> but stays available. The follower rejoins once it has caught up.</li>
          <li><code>acks=all</code> waits for the ISR; <code>min.insync.replicas</code> says how small the ISR may get before writes are refused.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Leader Election & Failover</b>. So far only followers failed. Next the leader’s broker dies.' },
      changes: ['+ Brokers 2 and 3 are back and in sync', '~ ISR: 1, 2, 3'],
      metrics: { copies: 3, isr: 3, end: 8, hw: 8 },
      scene: scene(
        {
          b1: broker(1, 'orders-0 · leader', { tone: 'blue' }),
          b2: broker(2, 'follower · in sync'),
          b3: broker(3, 'follower · in sync'),
          r1: replica(1, 8, { marks: [HW(8), LEO(8)] }),
          r2: replica(2, 8, { marks: [LEO(8)] }),
          r3: replica(3, 8, { marks: [LEO(8)] }),
          checkout: checkout(),
          billing: billing(),
          state: state('Leader:    1', 'Replicas:  1, 2, 3', '> Isr:       1, 2, 3'),
        },
        { produce: produce(), consume: consume(), f2: f2(), f3: f3() },
        [writes(), reads(), copies('f2'), copies('f3')],
      ),
    },
  ],
};
