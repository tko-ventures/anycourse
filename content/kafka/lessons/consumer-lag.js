import { box, log, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Checkout fills the log from the left. Billing drains it from the right.
// Lag is the gap between the log end and Billing's position.
const checkout = (o = {}) => box(86, 150, 'Checkout', { icon: 'cart', tone: 'orange', sub: 'producer', w: 136, ...o });
const orders = (to, o = {}) => log(390, 168, 'orders-0', { slots: 8, labelAt: 'top', sub: 'one of 3 partitions', to, ...o });
const billing = (o = {}) => box(690, 150, 'Billing', { icon: 'card', tone: 'green', sub: 'group billing', w: 146, ...o });
const info = (title, lines) => panel(380, 400, title, lines, { w: 440 });

// From step 3 on the backlog is thousands of records, far too many to draw. The row
// then shows only the newest records, without offsets, and says how far back Billing is.
const SALE = 'AAABAAAA'; // one big customer, key A, makes up most of the sale
const tail = (n, back, o = {}) =>
  orders(n, {
    keys: SALE.slice(0, n),
    offsets: false,
    marks: [mark(n, 'log end', 'slate'), ...(back ? [mark(0, `← Billing: ${back} back`, 'green', 'bottom')] : [])],
    ...o,
  });

const wire = (o = {}) => ({
  in: link('checkout', 'orders', { label: 'produce', ...o.in }),
  out: link('orders', 'billing', { tone: 'green', label: 'fetch', ...o.out }),
});

export default {
  id: 'consumer-lag',
  title: 'Lag & Backpressure',
  summary: 'Lag is the gap between the log end and a consumer: what grows it, what drains it, and when to worry.',
  // step 4: "Billing 2 and Billing 3 sit at lag 0" is about the other members; the Lag metric is Billing 1's
  checks: { ignore: ['numbers-match-metrics@step 4'] },
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'lag', label: 'Lag', unit: 'msgs', better: 'lower' },
    { key: 'inRate', label: 'Produce', unit: '/s', better: 'higher' },
    { key: 'outRate', label: 'Consume', unit: '/s', better: 'higher' },
    { key: 'eta', label: 'Time to drain', unit: 's', better: 'lower' },
  ],
  legend: ['record', 'fetch', 'fail'],
  goals: [
    { text: 'How lag is measured: log end offset minus the consumer position', step: 1 },
    { text: 'Why a hot partition stays behind no matter how many consumers you add', step: 4 },
    { text: 'Why a slow poll loop loses the member at max.poll.interval.ms', step: 6 },
    { text: 'When to alert on lag growth instead of the raw count', step: 8 },
    { text: 'Why lag never slows the producer, and what does: a full disk', step: 9 },
  ],
  quiz: [
    {
      q: '<code>kafka-consumer-groups.sh --describe</code> shows LAG 5 on <code>orders-0</code>, yet Billing has processed every record in it. How can both be true?',
      options: [
        'The tool counts from the committed offset, and the last 5 records are not committed yet',
        'The tool is behind: brokers report the log end with a delay of a few records',
        'Billing skipped 5 records earlier, and they are still waiting to be read',
      ],
      answer: 0,
      why: 'Only the consumer knows its position. A tool outside it sees the committed offset, which trails the position between commits.',
    },
    {
      q: 'Three members, three partitions. <code>orders-0</code> has a lag of 15,000; the other two partitions have none. What helps?',
      options: ['A fourth member in the Billing group', 'A fourth partition on the topic', 'A faster handler in Billing, or a less skewed key'],
      answer: 2,
      why: 'A fourth member gets no partition, and a fourth partition leaves key A where it is. One lagging partition is a key problem or a handler problem.',
    },
    {
      q: 'Checkout produces 2,000 records a second, Billing consumes 2,200, and lag is 60,000. How long until Billing has caught up?',
      options: ['About 27 seconds: 60,000 / 2,200', '5 minutes: 60,000 / 200', '30 seconds: 60,000 / 2,000'],
      answer: 1,
      why: 'Only the surplus drains the backlog: 2,200 − 2,000 = 200 a second. The other 2,000 are spent keeping up with new records.',
    },
    {
      q: 'During a sale Billing falls an hour behind. What does Checkout notice?',
      options: [
        'Its <code>send()</code> calls slow down until Billing has caught up',
        'Nothing, as long as the brokers have disk space for the backlog',
        'Its records are refused once the lag passes a broker limit',
      ],
      answer: 1,
      why: 'Kafka has no backpressure from a consumer to a producer. The log holds the difference. Checkout is only affected if the brokers themselves stop accepting writes.',
    },
  ],
  steps: [
    {
      short: 'Caught up',
      chapter: 'setup',
      title: 'Lag is how far behind the log end you are',
      body: [
        'Look at one partition, <code>orders-0</code>. The log end is the next offset Checkout will write. Billing’s position is the next offset it will read. <span class="term">Lag</span> is log end minus position, in records. Here both are 40, so lag is 0.',
        'Lag is counted per partition and summed for the group. It is a count, not a time: a thousand records of lag can be one second of traffic or ten minutes, depending on the rate.',
      ],
      callout: { kind: 'tip', text: 'The consumer reports this number itself, as the metric <code>records-lag</code>. Tools outside the consumer cannot see its position. They measure from the committed offset: next step.' },
      metrics: { lag: 0, inRate: 400, outRate: 400, eta: 0 },
      scene: scene(
        {
          checkout: checkout(),
          orders: orders(40, { from: 34, keys: 'ABCDEF', marks: [mark(40, 'log end', 'slate'), mark(40, 'position', 'green', 'bottom')] }),
          billing: billing({ tags: [tag('position 40', 'green')] }),
          info: info('Partition orders-0', ['> log end     40', '> position    40', '+ lag          0']),
        },
        wire(),
        [
          { path: ['in'], rate: 0.8 },
          { path: ['out'], kind: 'fetch', bounce: true, back: 'record', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Commit gap',
      chapter: 'technique',
      title: 'Lag from the position, lag from the commit',
      body: [
        'Billing has read up to offset 49, so its position is 50. Its last commit said 45. Measured from the position, lag is 0. Measured from the committed offset, it is 5.',
        'Both numbers are useful. The first says whether Billing keeps up with the log. The second says how many records a replacement would process again after a crash.',
        '<code>kafka-consumer-groups.sh --describe</code> sees only commits, so its LAG column is the second number.',
      ],
      callout: { kind: 'insight', text: 'The two numbers drift apart between commits. That is normal and does not mean the consumer is stuck. Know which one your alert uses.' },
      changes: ['~ Position 40 → 50; the last commit said 45', '~ Lag is 0 from the position, 5 from the committed offset'],
      metrics: { lag: 0, inRate: 400, outRate: 400, eta: 0 },
      scene: scene(
        {
          checkout: checkout(),
          orders: orders(50, { from: 44, keys: 'ABCDEF', marks: [mark(50, 'log end', 'slate'), mark(50, 'position', 'green', 'bottom'), mark(45, 'committed', 'violet', 'bottom')] }),
          billing: billing({ tags: [tag('position 50', 'green')] }),
          info: info('Two lags on orders-0', ['> log end          50', '> position         50   lag 0', '> committed        45   lag 5', '# kafka-consumer-groups.sh reports the second']),
        },
        wire(),
        [
          { path: ['in'], rate: 0.7 },
          { path: ['out'], kind: 'fetch', bounce: true, back: 'record', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Rate gap',
      chapter: 'problem',
      title: 'Produce at 2,000, consume at 500',
      body: [
        'The sale starts. Checkout writes 2,000 records a second. Billing’s <span class="term">handler</span>, the code that processes one record, calls the payment provider and waits for the answer. It manages 500 a second at most.',
        'Lag grows by 1,500 records every second: 15,000 after ten seconds, and no end in sight.',
        'The brokers are fine: storing 2,000 records a second is easy for them. The log is doing its job from <em>Why Kafka Exists</em>, absorbing a rate the reader cannot match. The problem is the reader.',
      ],
      callout: { kind: 'warn', text: 'Adding brokers does not drain consumer lag. The records are already stored. Somebody still has to process each one.' },
      changes: ['~ Produce 400 → 2,000/s; Billing tops out at 500/s', '~ Lag 0 → 15,000 in ten seconds', '~ The row now shows only the newest records; Billing is far to the left'],
      metrics: { lag: { v: 15000, tone: 'bad' }, inRate: 2000, outRate: { v: 500, tone: 'bad' }, eta: { v: 'never', tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout({ tags: [tag('2,000/s', 'amber')] }),
          orders: tail(8, '15,000', { cells: { '0-7': 'hot' } }),
          billing: billing({ state: 'hot', load: 0.95, tags: [tag('500/s', 'red')] }),
          info: info('Why lag is 15,000', ['> in 2,000/s   out 500/s', '! gap +1,500/s × 10 s = 15,000', '# the brokers are not the bottleneck']),
        },
        wire(),
        [
          { path: ['in'], keys: ['A', 'A', 'A', 'B'], rate: 2.4 },
          { path: ['out'], kind: 'fetch', bounce: true, back: 'record', keys: ['A'], rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Hot part',
      chapter: 'problem',
      title: 'Two of three consumers are idle',
      body: [
        'Zoom out. <code>orders</code> has three partitions and the group has three members. Billing 2 and Billing 3 sit at lag 0. Billing 1, the one you have been watching, owns <code>orders-0</code>, where the key of one big customer, A, lands: nearly all of the sale.',
        'A fourth instance would get no partition. A fourth partition would not help either: every record with key A still goes to one partition, as <em>Keys & Partitioning</em> showed.',
        'Lag on a single partition is a key problem or a handler problem, not a headcount problem.',
      ],
      callout: { kind: 'warn', text: 'More members help only when several partitions lag and the group has fewer members than partitions.' },
      changes: ['+ The other two members come into view: both idle', '~ All of the 15,000 is on orders-0', '~ A fourth consumer would get no partition'],
      metrics: { lag: { v: 15000, tone: 'bad' }, inRate: 2000, outRate: { v: 500, tone: 'bad' }, eta: { v: 'never', tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout({ sub: 'mostly key A', tags: [tag('2,000/s', 'amber')] }),
          orders: tail(8, '15,000', { cells: { '0-7': 'hot' } }),
          billing: billing({ state: 'hot', load: 0.95, sub: 'owns orders-0', tags: [tag('500/s', 'red')] }),
          b2: box(690, 252, 'Billing 2', { icon: 'card', tone: 'green', sub: 'orders-1 · lag 0', w: 146, state: 'dim' }),
          b3: box(690, 316, 'Billing 3', { icon: 'card', tone: 'green', sub: 'orders-2 · lag 0', w: 146, state: 'dim' }),
          info: info('Lag by partition', ['! orders-0   15,000   Billing 1', '+ orders-1        0   Billing 2', '+ orders-2        0   Billing 3', '# a fourth member would get nothing']),
        },
        wire(),
        [
          { path: ['in'], keys: ['A', 'A', 'A', 'B'], rate: 2.2 },
          { path: ['out'], kind: 'fetch', bounce: true, back: 'record', keys: ['A'], rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Drain',
      chapter: 'solution',
      title: 'Make the handler faster than the producer',
      body: [
        'Billing stops calling the payment provider once per record and sends 100 charges in one call. It now handles 2,200 records a second, more than Checkout produces, and lag starts to fall.',
        'Time to drain is lag divided by the surplus: 15,000 / 200 = 75 seconds. After 35 seconds, 8,000 records are left.',
        'No Kafka setting changed. Billing had to spend less time per record than Checkout spends producing one.',
      ],
      callout: { kind: 'insight', text: 'A consumer faster than the producer drains any backlog. A slower one never does, however small the gap.' },
      changes: ['~ Billing charges in batches of 100', '~ Consume 500 → 2,200/s', '~ Lag 15,000 → 8,000, with 40 s left to drain'],
      metrics: { lag: { v: 8000, tone: 'warn' }, inRate: 2000, outRate: { v: 2200, tone: 'good' }, eta: { v: 40, tone: 'warn' } },
      scene: scene(
        {
          checkout: checkout({ sub: 'mostly key A', tags: [tag('2,000/s', 'amber')] }),
          orders: tail(6, '8,000'),
          billing: billing({ load: 0.6, tags: [tag('2,200/s', 'green')] }),
          info: info('Draining', ['> in 2,000/s   out 2,200/s', '+ surplus 200/s', '# 15,000 / 200 = 75 s to drain']),
        },
        wire(),
        [
          { path: ['in'], keys: ['A', 'A', 'A', 'B'], rate: 1.4 },
          { path: ['out'], kind: 'fetch', bounce: true, back: 'record', keys: ['A', 'A', 'A', 'B'], rate: 1.6 },
        ],
      ),
    },
    {
      short: 'Poll stall',
      chapter: 'problem',
      title: 'A stuck poll loop is removed from the group',
      body: [
        'Lag is back at 0 when one payment call hangs. Billing’s thread is stuck inside the handler and never returns to <code>poll()</code>. Heartbeats still flow from their own thread, so the coordinator sees a healthy member.',
        'Only when <code>max.poll.interval.ms</code> runs out, 5 minutes by default, does the consumer leave the group. A rebalance then gives <code>orders-0</code> to another member.',
        'In those five minutes nobody read the partition: 300 s × 2,000 = 600,000 records of lag.',
      ],
      callout: { kind: 'warn', text: '<code>max.poll.records</code> defaults to 500. A handler that slows to 0.6 seconds per record needs the whole five minutes for one batch.' },
      changes: ['− Billing stuck in one payment call: no poll() for 5 minutes', '− It leaves the group; orders-0 goes to another member', '~ Lag 0 → 600,000 while nobody read orders-0'],
      metrics: { lag: { v: 600000, tone: 'bad' }, inRate: 2000, outRate: { v: 0, tone: 'bad' }, eta: { v: 'never', tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout({ sub: 'mostly key A', tags: [tag('2,000/s', 'amber')] }),
          orders: tail(8, '600,000', { cells: { '0-7': 'hot' } }),
          billing: billing({ state: 'down', sub: 'not polling', tags: [tag('left the group', 'red')] }),
          info: info('max.poll.interval.ms = 300000', ['! no poll() for 5 min', '! the member leaves, orders-0 is reassigned', '! 300 s × 2,000/s = 600,000 unread']),
        },
        wire({ out: { style: 'fail' } }),
        [
          { path: ['in'], keys: ['A', 'A', 'A', 'B'], rate: 1.6 },
          { path: ['out'], kind: 'fail', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Stay polling',
      chapter: 'solution',
      title: 'Bound the work between two polls',
      body: [
        'Billing gets a rule: every pass through the loop ends within seconds, whatever the payment provider does. Each payment call has a timeout, and batches are smaller.',
        'When the provider cannot keep up, Billing calls <code>pause()</code> on the partition. <code>poll()</code> keeps running, which keeps the member in the group, but returns no records until <code>resume()</code>. The backlog waits in the log. Slowing your own intake like this is <span class="term">backpressure</span>.',
        'Billing is back at 2,200 a second. With a surplus of 200, the 600,000 take 50 minutes to drain.',
      ],
      callout: { kind: 'tip', text: 'Pausing says “not yet” and keeps the member in the group. Not returning to <code>poll()</code> says “I am dead”, and the group believes it.' },
      changes: ['+ A timeout on every payment call; poll() every few seconds', '+ pause() and resume() when payments are slow', '~ Consume 0 → 2,200/s: 50 minutes to drain 600,000'],
      metrics: { lag: { v: 600000, tone: 'bad' }, inRate: 2000, outRate: { v: 2200, tone: 'good' }, eta: { v: '50 min', tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout({ sub: 'mostly key A', tags: [tag('2,000/s', 'amber')] }),
          orders: tail(6, '600,000'),
          billing: billing({ load: 0.7, tags: [tag('polls on time', 'green')] }),
          info: info('Between two polls', ['> max.poll.interval.ms = 300000', '+ every loop pass: a few seconds', '# provider too slow: pause(), keep polling']),
        },
        wire(),
        [
          { path: ['in'], keys: ['A', 'A', 'A', 'B'], rate: 1.2 },
          { path: ['out'], kind: 'fetch', bounce: true, back: 'record', keys: ['A', 'A', 'A', 'B'], rate: 1.4 },
        ],
      ),
    },
    {
      short: 'What to page',
      chapter: 'technique',
      title: 'Alert on growth and time to catch up',
      body: [
        'Ten minutes later lag is 480,000. The count alone does not say whether that is an emergency. A lag of 100,000 that shrinks by 2,000 a second is a sale being absorbed. A lag of 1,000 that grows every minute is a consumer that has stopped.',
        'Alert on two things instead. One: lag that keeps rising for several minutes. Two: a time to drain, lag divided by the surplus, beyond what you promised, such as “orders are billed within five minutes”.',
        'Here it is 480,000 / 200: 40 minutes. This one pages.',
      ],
      callout: { kind: 'insight', text: 'The consumer metric <code>records-lag-max</code> gives the count. The trend you add yourself, or with a lag monitor such as Burrow, which checks whether the committed offset still moves.' },
      changes: ['~ Alert rule: “lag > 10,000” → “lag rising” or “drain time > 5 min”', '~ Lag 600,000 → 480,000 after ten minutes', '~ Time to drain: 40 minutes, far over the promise'],
      metrics: { lag: { v: 480000, tone: 'warn' }, inRate: 2000, outRate: { v: 2200, tone: 'good' }, eta: { v: '40 min', tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout({ sub: 'mostly key A', tags: [tag('2,000/s', 'amber')] }),
          orders: tail(6, '480,000'),
          billing: billing({ load: 0.7, tags: [tag('catching up', 'green')] }),
          info: info('Page, or do not', ['# lag 100,000, falling fast    → quiet', '! lag 1,000, rising for minutes → page', '! time to drain over 5 min     → page', '> now: 480,000 / 200 per s = 40 min']),
        },
        wire(),
        [
          { path: ['in'], keys: ['A', 'A', 'A', 'B'], rate: 1.2 },
          { path: ['out'], kind: 'fetch', bounce: true, back: 'record', keys: ['A', 'A', 'A', 'B'], rate: 1.4 },
        ],
      ),
    },
    {
      short: 'Disk full',
      chapter: 'tradeoff',
      title: 'Lag never slows Checkout. A full disk does',
      body: [
        'Through all of this Checkout never slowed down. Kafka has no backpressure from a consumer to a producer: the log takes the difference. Retention deletes records after 7 days, read or not, so a backlog of minutes is safe.',
        'What can run out is the disk. It has to hold everything written within the retention time, the sale included. If it fills, the brokers stop accepting writes.',
        'Checkout’s records then pile up in the producer’s <code>buffer.memory</code> (32 MB). <code>send()</code> blocks for up to <code>max.block.ms</code> (60 seconds), then the record fails with a timeout. Now the customer waits.',
      ],
      callout: { kind: 'warn', text: 'Billing’s lag is falling here, but only because nothing new arrives. Read lag next to the produce rate, and size the disk for the peak, not the average.' },
      changes: ['− 200 s later the broker disk is full: writes are refused', '~ Checkout: buffer.memory fills, send() blocks, then fails', '~ Produce 2,000 → 0/s; lag falls only because nothing arrives'],
      metrics: { lag: { v: 440000, tone: 'warn' }, inRate: { v: 0, tone: 'bad' }, outRate: 2200, eta: 200 },
      scene: scene(
        {
          checkout: checkout({ state: 'hot', load: 0.98, sub: 'producer', tags: [tag('send() blocked', 'red')] }),
          orders: tail(8, '440,000'),
          disk: box(390, 268, 'Disk 100% full', { icon: 'disk', tone: 'red', state: 'hot', load: 1 }),
          billing: billing({ load: 0.7, tags: [tag('2,200/s', 'green')] }),
          info: info('The disk filled, not the consumer', ['! disk full: the broker refuses writes', '! buffer.memory: 32 MB used up', '! send() blocks for max.block.ms, then fails', '# Billing still reads: 440,000 / 2,200 = 200 s']),
        },
        wire({ in: { style: 'fail', label: 'refused' } }),
        [
          { path: ['in'], kind: 'fail', rate: 0.4 },
          { path: ['out'], kind: 'fetch', bounce: true, back: 'record', keys: ['A', 'A', 'A', 'B'], rate: 1.4 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li><b>Lag</b> is the log end offset minus the consumer’s position, per partition. Tools that see only commits measure from the committed offset.</li>
          <li>Lag grows while produce is ahead of consume. More brokers or more members do not help a <b>hot partition</b> or a slow handler.</li>
          <li>Return to <code>poll()</code> well inside <code>max.poll.interval.ms</code> (5 minutes). <code>pause()</code> a partition instead of blocking the loop.</li>
          <li>Alert on lag <b>growth</b> and time to drain, not on a fixed record count.</li>
          <li>A lagging consumer never slows the producer: <b>the log is the buffer</b>. Its limits are retention and disk space.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Replication & the ISR</b>. A buffer you rely on has to survive a dead broker. Next: how a partition is copied.' },
      changes: ['~ The disk has room again and the sale is over', '~ Produce 800/s, consume 1,200/s', '~ Lag 2,000, gone in 5 seconds'],
      metrics: { lag: { v: 2000, tone: 'warn' }, inRate: 800, outRate: { v: 1200, tone: 'good' }, eta: { v: 5, tone: 'good' } },
      scene: scene(
        {
          checkout: checkout(),
          orders: orders(5, { keys: 'ABCDE', offsets: false, marks: [mark(5, 'log end', 'slate'), mark(0, '← Billing: 2,000 back', 'green', 'bottom')] }),
          billing: billing({ tags: [tag('1,200/s', 'green')] }),
          info: info('Steady', ['> in 800/s    out 1,200/s', '+ surplus 400/s: 2,000 / 400 = 5 s', '# the log is the buffer']),
        },
        wire(),
        [
          { path: ['in'], rate: 0.7 },
          { path: ['out'], kind: 'fetch', bounce: true, back: 'record', rate: 1 },
        ],
      ),
    },
  ],
};
