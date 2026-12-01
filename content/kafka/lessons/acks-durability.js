import { box, log, panel, link, tag, scene } from '../../../engine/kit.js';

// Checkout on the left, three replica brokers across the top, the leader's log below.
const checkout = (o = {}) => box(88, 128, 'Checkout', { icon: 'cart', tone: 'orange', sub: 'producer', w: 140, ...o });
const broker = (n, x, o = {}) => box(x, 128, `Broker ${n}`, { icon: 'broker', tone: 'slate', w: 156, sub: 'in ISR', ...o });
const orders = (to, o = {}) => log(400, 328, 'orders-0', { slots: 6, labelAt: 'top', sub: 'leader log', to, ...o });
const info = (title, lines) => panel(400, 428, title, lines, { w: 460 });

const wire = (o = {}) => ({
  prod: link('checkout', 'b1', { label: 'produce', ...o.prod }),
  r2: link('b1', 'b2', { tone: 'teal', label: 'replicate', ...o.r2 }),
  r3: link('b1', 'b3', { tone: 'teal', ...o.r3 }),
});

const cast = (logTo, logOpts, brokers, extra = {}) => ({
  checkout: checkout(extra.checkout),
  b1: broker(1, 300, brokers[0]),
  b2: broker(2, 490, { y: 214, ...brokers[1] }),
  b3: broker(3, 680, brokers[2]),
  orders: orders(logTo, logOpts),
  info: info(extra.title, extra.lines),
});

const live = (rate = 0.8) => [
  { path: ['prod'], kind: 'batch', bounce: true, rate },
  { path: ['r2'], kind: 'repl', rate: 0.7 },
  { path: ['r3'], kind: 'repl', rate: 0.7 },
];

export default {
  id: 'acks-durability',
  title: 'Acks & Durability',
  summary: 'What acks=0, 1 and all promise, and when an acknowledged record can still be lost.',
  minutes: 11,
  level: 'beginner',
  metrics: [
    { key: 'acks', label: 'acks' },
    { key: 'copies', label: 'Copies on ack', better: 'higher' },
    { key: 'lost', label: 'Orders lost', better: 'lower' },
    { key: 'wait', label: 'Ack wait', unit: 'ms', better: 'lower' },
  ],
  legend: ['batch', 'ack', 'repl', 'fail'],
  goals: [
    { text: 'What acks=0, acks=1 and acks=all each wait for', step: 5 },
    { text: 'Why an ack from the leader alone can still lose a record', step: 4 },
    { text: 'Why acks=all follows the ISR, not the replica list', step: 6 },
    { text: 'How min.insync.replicas=2 refuses a single-copy write', step: 7 },
    { text: 'What replication does not save you from: every copy losing power', step: 9 },
  ],
  quiz: [
    {
      q: 'Checkout produces with <code>acks=1</code>. The leader acks order 1042, then loses power before any follower has fetched it. What happens to the order?',
      options: ['The producer notices the crash and sends 1042 again', 'A follower takes over a log that never held 1042: it is gone', 'The partition waits for the old leader, so nothing is lost'],
      answer: 1,
      why: 'The ack promised one copy, on the leader. Checkout already has a successful future, so nothing retries, and the new leader never had the record.',
    },
    {
      q: '<code>orders</code> has replication factor 3 and the default <code>min.insync.replicas=1</code>. Both followers drop out of the ISR. What does an <code>acks=all</code> write do?',
      options: ['It succeeds with a single copy, on the leader', 'It fails with NotEnoughReplicas, and the producer retries', 'It waits until a follower is back in sync, then succeeds'],
      answer: 0,
      why: '“All” means all in-sync replicas, and right now that is only the leader. <code>min.insync.replicas=2</code> is what turns this into a refused write.',
    },
    {
      q: 'Replication factor 3, <code>min.insync.replicas=2</code>, <code>acks=all</code>. When do new orders stop being accepted?',
      options: ['As soon as one broker is down and the ISR shrinks', 'Never: the last broker standing keeps taking writes', 'When two are down: produces fail, old records stay readable'],
      answer: 2,
      why: 'One failure leaves two in-sync replicas, which meets the minimum. A second leaves one, so the leader refuses writes with NotEnoughReplicas rather than accept a record one disk could erase.',
    },
    {
      q: 'To cut latency, a teammate sets <code>acks=1</code> on the clickstream producer and changes nothing else. What else just changed?',
      options: ['Nothing: only how long the producer waits', 'Idempotence is off, so a retry can write a duplicate', 'Followers stop copying that producer’s records'],
      answer: 1,
      why: 'The idempotent producer needs <code>acks=all</code>. With <code>acks=1</code> it is switched off without an error (ask for both explicitly and the producer refuses to start).',
    },
  ],
  steps: [
    {
      short: 'acks=all',
      chapter: 'setup',
      title: 'By default, the leader waits for its followers',
      body: [
        'Checkout calls <code>send()</code> and gets a future back. The future completes when the leader replies. The producer setting <span class="term">acks</span> decides how many copies must exist before that reply.',
        'Since Kafka 3.0 the default is <code>acks=all</code>. Broker 1 leads <code>orders-0</code>, partition 0 of <code>orders</code>. It waits until Broker 2 and Broker 3 have the record too, then answers. Order 1041 is on three brokers before Checkout hears “saved”.',
      ],
      callout: { kind: 'tip', text: '<code>acks=-1</code> is the same setting as <code>acks=all</code>. The idempotent producer, on by default and the subject of <em>Retries & Idempotence</em>, requires it.' },
      metrics: { acks: 'all', copies: 3, lost: 0, wait: 12 },
      scene: scene(
        cast(4, { keys: 'ABCA', cells: { 3: 'hot' } }, [{ sub: 'leader' }, { sub: 'follower' }, { sub: 'follower' }], {
          title: 'Producer default since Kafka 3.0',
          lines: ['> acks = all', '# leader waits for both followers', '+ order 1041 on brokers 1, 2, 3'],
        }),
        wire(),
        live(),
      ),
    },
    {
      short: 'acks=0',
      chapter: 'problem',
      title: 'acks=0 does not wait, and cannot notice a loss',
      body: [
        'A benchmark shows <code>acks=all</code> adding milliseconds, so someone sets <code>acks=0</code>. Checkout treats the batch as done the moment it is handed to the network. There is no reply to fail.',
        'Broker 1 crashes in the middle of a restart. Forty orders were already written to its connection, and none of them is appended. Nobody tells Checkout, because Checkout is not listening for a reply. The metric for ack wait drops to nothing, which looks like a win. The orders are simply gone.',
      ],
      callout: { kind: 'warn', text: 'With <code>acks=0</code> the producer also skips retries: there is no error to retry. The offset it reports is −1.' },
      changes: ['~ acks all → 0', '− Broker 1 restarting: batches reach nobody', '~ 40 orders accepted by Checkout and lost'],
      metrics: { acks: { v: '0', tone: 'bad' }, copies: { v: 0, tone: 'bad' }, lost: { v: 40, tone: 'bad' }, wait: { v: 0, tone: 'good' } },
      scene: scene(
        cast(4, { keys: 'ABCA', state: 'dim' }, [
          { sub: 'restarting', state: 'down' },
          { sub: 'follower', state: 'dim' },
          { sub: 'follower', state: 'dim' },
        ], {
          checkout: { tags: [tag('no reply expected', 'red')] },
          title: 'acks = 0',
          lines: ['! future completes on send', '! broker down → records vanish', '# retries have nothing to retry'],
        }),
        wire({ prod: { style: 'fail' }, r2: { style: 'off' }, r3: { style: 'off' } }),
        [{ path: ['prod'], kind: 'fail', rate: 1.4 }],
      ),
    },
    {
      short: 'acks=1',
      chapter: 'technique',
      title: 'acks=1 returns when the leader has written it',
      body: [
        '<code>acks=1</code> is the middle setting. The leader appends the record to its own log and replies. Followers copy it afterwards, when they can.',
        'Ack wait falls to a couple of milliseconds, and Checkout does hear about a leader that is down. As long as Broker 1 stays up, every acked order is still on at least one disk.',
      ],
      callout: { kind: 'tip', text: 'The leader replies after the record is in its log. It does not fsync that log before replying. The next steps are about copies, not about flush.' },
      changes: ['~ acks 0 → 1', '+ Leader writes, then replies', '~ Followers copy after the ack, not before'],
      metrics: { acks: '1', copies: 1, lost: 40, wait: 3 },
      scene: scene(
        cast(5, { keys: 'ABCAD', cells: { 4: 'hot' } }, [
          { sub: 'leader · has 1042', tags: [tag('acked', 'green')] },
          { sub: 'not copied yet', tags: [tag('behind', 'amber')] },
          { sub: 'not copied yet', tags: [tag('behind', 'amber')] },
        ], {
          title: 'acks = 1',
          lines: ['> leader log has order 1042', '! followers still missing it', '# reply already sent'],
        }),
        wire(),
        [
          { path: ['prod'], kind: 'batch', bounce: true, rate: 1.2 },
          { path: ['r2'], kind: 'repl', rate: 0.35 },
          { path: ['r3'], kind: 'repl', rate: 0.35 },
        ],
      ),
    },
    {
      short: 'Leader dies',
      chapter: 'problem',
      title: 'The leader dies before the copy lands',
      body: [
        'Broker 1 loses power after it acked order 1042 and before Broker 2 fetched it. The only copy was on the machine that just died.',
        'A follower will be elected leader (that election has its own lesson). It becomes leader of a log that never contained 1042. Checkout has a successful future. Billing will never see the order.',
      ],
      callout: { kind: 'warn', text: 'An ack is a promise about copies that existed at that moment. <code>acks=1</code> promises one copy: the leader.' },
      changes: ['− Broker 1 dead, and it was the only copy', '− Order 1042 was acked and is now gone', '~ Lost orders 40 → 41'],
      metrics: { acks: '1', copies: { v: 1, tone: 'bad' }, lost: { v: 41, tone: 'bad' }, wait: 3 },
      scene: scene(
        cast(5, { keys: 'ABCAD', cells: { 4: 'gone' }, sub: 'Broker 2’s log' }, [
          { sub: 'dead', state: 'down' },
          { sub: 'will lead', tags: [tag('no 1042', 'red')] },
          { sub: 'follower', state: 'dim' },
        ], {
          checkout: { tags: [tag('future succeeded', 'red')] },
          title: 'After the leader loses power',
          lines: ['! ack was sent at acks=1', '! only copy died with Broker 1', '# followers cannot invent the record'],
        }),
        wire({ prod: { style: 'fail' }, r2: { style: 'off' }, r3: { style: 'off' } }),
        [{ path: ['prod'], kind: 'fail', rate: 0.6 }],
      ),
    },
    {
      short: 'Wait for ISR',
      chapter: 'solution',
      title: 'acks=all waits until every in-sync replica has it',
      body: [
        'Put <code>acks=all</code> back, with Broker 1 restarted and leading again. For the next order, 1043, the leader writes the record, the followers fetch it, and only then does the ack go out. One broker can die and the order is still on the other two.',
        'Ack wait is about 12 ms here instead of 3. That is the cost of the promise Checkout actually wanted when it told the customer the order was placed.',
      ],
      callout: { kind: 'insight', text: '“All” means every replica that is currently <span class="term">in sync</span>: caught up with the leader. That set is the <b>ISR</b>, the in-sync replicas. It is not every replica assigned to the partition: one that has fallen behind is dropped from the set. (<em>Replication & the ISR</em>, later, shows how.)' },
      changes: ['~ acks 1 → all', '+ Order 1043 at offset 4: ack sent only after brokers 2 and 3 have it', '~ One broker can die and 1043 remains'],
      metrics: { acks: { v: 'all', tone: 'good' }, copies: { v: 3, tone: 'good' }, lost: 41, wait: 12 },
      scene: scene(
        cast(5, { keys: 'ABCAD', cells: { 4: 'hot' } }, [
          { sub: 'leader' },
          { sub: 'in ISR', tags: [tag('has 1043', 'green')] },
          { sub: 'in ISR', tags: [tag('has 1043', 'green')] },
        ], {
          title: 'acks = all',
          lines: ['> reply once followers have 1043', '+ copies on brokers 1, 2 and 3', '# one death does not lose it'],
        }),
        wire(),
        live(0.9),
      ),
    },
    {
      short: 'ISR of one',
      chapter: 'problem',
      title: 'If the ISR shrinks to one, “all” is one',
      body: [
        'Brokers 2 and 3 fall behind and drop out of the ISR. The leader is alone in it. <code>acks=all</code> still succeeds: the leader waited for every in-sync replica, and there was only itself.',
        'The broker setting that allows this is <code>min.insync.replicas</code>, and the default is 1. The shop is back to the hole from <code>acks=1</code>, with a setting that looks strict.',
      ],
      callout: { kind: 'warn', text: 'A topic created with replication factor 3 does not by itself refuse a write that only one replica stored.' },
      changes: ['− Brokers 2 and 3 leave the ISR', '~ acks=all completes with a single copy', '~ min.insync.replicas is still the default, 1'],
      metrics: { acks: 'all', copies: { v: 1, tone: 'bad' }, lost: 41, wait: 4 },
      scene: scene(
        cast(6, { keys: 'ABCADA', cells: { 5: 'hot' } }, [
          { sub: 'only ISR member', tags: [tag('acked alone', 'red')] },
          { sub: 'out of ISR', state: 'dim' },
          { sub: 'out of ISR', state: 'dim' },
        ], {
          title: 'min.insync.replicas = 1 (default)',
          lines: ['! ISR = {1}', '! acks=all satisfied by Broker 1', '# RF=3 did not prevent this'],
        }),
        wire({ r2: { style: 'off' }, r3: { style: 'off' } }),
        [{ path: ['prod'], kind: 'batch', bounce: true, rate: 0.8 }],
      ),
    },
    {
      short: 'Min ISR 2',
      chapter: 'solution',
      title: 'min.insync.replicas=2 refuses the single copy',
      body: [
        'Set <code>min.insync.replicas=2</code> on <code>orders</code>. The leader now rejects the produce while fewer than two replicas are in sync. Checkout’s producer gets a <code>NotEnoughReplicas</code> error and keeps retrying, for up to <code>delivery.timeout.ms</code> (2 minutes by default).',
        'When Broker 2 catches up and rejoins, the write succeeds and the ack means two copies. The shop would rather pause new orders than accept one that a single disk can erase.',
      ],
      callout: { kind: 'insight', text: 'The usual production pair is replication factor 3, <code>min.insync.replicas=2</code>, <code>acks=all</code>. You can lose one broker and still accept writes. You cannot lose two and pretend otherwise.' },
      changes: ['+ min.insync.replicas 1 → 2', '− Produce refused while ISR = {1}', '+ Broker 2 rejoins: ack means two copies'],
      metrics: { acks: { v: 'all', tone: 'good' }, copies: { v: 2, tone: 'good' }, lost: 41, wait: 14 },
      scene: scene(
        cast(7, { from: 1, keys: 'BCADAB', cells: { 6: 'hot' } }, [
          { sub: 'leader' },
          { sub: 'back in ISR', tags: [tag('has it', 'green')] },
          { sub: 'still out', state: 'dim' },
        ], {
          checkout: { tags: [tag('retried, then ok', 'green')] },
          title: 'min.insync.replicas = 2',
          lines: ['> ISR must hold at least 2', '+ NotEnoughReplicas until Broker 2 joins', '# Broker 3 may stay out and writes continue'],
        }),
        wire({ r3: { style: 'off' } }),
        [
          { path: ['prod'], kind: 'batch', bounce: true, rate: 0.8 },
          { path: ['r2'], kind: 'repl', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Closed shop',
      chapter: 'tradeoff',
      title: 'Two brokers down, and new orders stop',
      body: [
        'Brokers 2 and 3 are both down. The ISR is {1}, which is below the minimum, so every produce fails. Checkout cannot place an order.',
        'Billing can still read what was already acknowledged. The failure mode flipped: from “we lost an order and did not know” to “we refused an order and the caller can retry”. For payments, that is the failure you want.',
      ],
      callout: { kind: 'tip', text: 'Size the cluster so one dead broker still leaves the ISR at 2. The pause should be the day you lose two, not the day you lose one.' },
      changes: ['− Brokers 2 and 3 down', '− ISR {1} is under min.insync.replicas', '~ Produces fail; old records stay readable'],
      metrics: { acks: 'all', copies: { v: 0, tone: 'warn' }, lost: 41, wait: { v: 0, tone: 'bad' } },
      scene: scene(
        cast(7, { from: 1, keys: 'BCADAB' }, [
          { sub: 'leader · alone', tags: [tag('refusing writes', 'amber')] },
          { sub: 'down', state: 'down' },
          { sub: 'down', state: 'down' },
        ], {
          checkout: { tags: [tag('produce failing', 'red')], state: 'hot' },
          title: 'Availability, spent on purpose',
          lines: ['! ISR {1} < min.insync.replicas 2', '! Checkout gets NotEnoughReplicas', '+ records already acked are still there'],
        }),
        wire({ prod: { style: 'fail' }, r2: { style: 'off' }, r3: { style: 'off' } }),
        [{ path: ['prod'], kind: 'fail', rate: 0.8 }],
      ),
    },
    {
      short: 'Not a flush',
      chapter: 'tradeoff',
      title: 'Three replicas in memory are not three fsyncs',
      body: [
        '<code>acks=all</code> means each in-sync replica has the record in its log. It does not mean each one called fsync before the ack. Kafka’s default is not to flush on every message; the OS writes pages back when it chooses.',
        'Lose one machine and another replica still has the bytes. Cut power to every broker in the ISR at the same instant and the unflushed tail can vanish together. Replication is the durability Kafka is built on. Flushing every record buys that last case and spends the throughput appends are good at.',
      ],
      callout: { kind: 'insight', text: 'If the business truly cannot lose the last second even when the whole rack loses power, that is a flush interval, a data-center decision, or both. It is not what <code>acks=all</code> means by itself.' },
      changes: ['~ Ack means “in the log on each ISR broker”', '~ It does not mean fsync on each of them', '~ Whole-ISR power loss can still drop the tail'],
      metrics: { acks: 'all', copies: 3, lost: 41, wait: 12 },
      scene: scene(
        cast(7, { from: 1, keys: 'BCADAB', cells: { 6: 'hot' } }, [
          { sub: 'log, not flushed' },
          { sub: 'log, not flushed' },
          { sub: 'log, not flushed' },
        ], {
          title: 'What the ack is not',
          lines: ['# no flush per message, on purpose', '+ one broker’s death is covered', '! power loss of the whole ISR is not'],
        }),
        wire(),
        live(),
      ),
    },
    {
      short: 'Choose it',
      chapter: 'insight',
      title: 'Pick acks from the cost of a lost record',
      body: [
        'Orders and payments stay on <code>acks=all</code> with <code>min.insync.replicas=2</code>. A lost charge costs more than 10 ms.',
        'A clickstream can be a place where <code>acks=1</code> is an honest choice: you would rather keep the rate and lose a sample than stall the page. Make that choice on purpose, in that producer’s config. Know what comes with it: <code>acks=1</code> also switches the idempotent producer off, so a retry can write a duplicate (next lesson). <code>acks=0</code> is rarely that choice. It hides the loss so completely that you cannot even count it.',
      ],
      callout: { kind: 'tip', text: 'The ack comes per batch, not per record: one answer covers every record in a batch from <em>The Producer Path</em>.' },
      changes: ['~ orders: acks=all, min.insync.replicas=2', '~ clicks, if loss is acceptable: acks=1, on purpose', '~ acks=0 left unused'],
      metrics: { acks: { v: 'all', tone: 'good' }, copies: 3, lost: 41, wait: 12 },
      scene: scene(
        cast(7, { from: 1, keys: 'BCADAB' }, [{ sub: 'leader' }, { sub: 'in ISR' }, { sub: 'in ISR' }], {
          title: 'Two topics, two promises',
          lines: ['> orders   acks=all, 2 in sync', '# clicks   acks=1    a lost click is ok', '! acks=0   almost never'],
        }),
        wire(),
        live(0.7),
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li><code>acks=0</code> does not wait and does not retry. A lost record looks like success.</li>
          <li><code>acks=1</code> returns when the <b>leader</b> has the record. If that leader dies before a follower copies it, the ack outlives the data.</li>
          <li><code>acks=all</code> waits for every replica in the <b>ISR</b>. The default since Kafka 3.0, and what the idempotent producer requires.</li>
          <li><code>min.insync.replicas=2</code> with replication factor 3 stops “all” from meaning a single broker. Below that minimum, produces fail.</li>
          <li>The ack means copies in the replicas’ logs, not an fsync of every disk. Durability here is replication.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Retries & Idempotence</b>. The ack can also vanish on the way back. Checkout will send the same record again, and the broker has to notice.' },
      changes: ['~ orders stays on acks=all, with at least two copies required'],
      metrics: { acks: 'all', copies: 3, lost: 41, wait: 12 },
      scene: scene(
        cast(7, { from: 1, keys: 'BCADAB' }, [
          { sub: 'leader' },
          { sub: 'in ISR' },
          { sub: 'in ISR' },
        ], {
          title: 'orders',
          lines: ['> acks = all', '> min.insync.replicas = 2', '# replication.factor = 3'],
        }),
        wire(),
        live(0.7),
      ),
    },
  ],
};
