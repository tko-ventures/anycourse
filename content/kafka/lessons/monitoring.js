import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Four-layer layout: Producer (left), Cluster zone with KRaft controller + 3 brokers
// (center), Consumer (right), and diagnostic metric panels underneath.
const checkout = (o = {}) => box(80, 160, 'Checkout', { icon: 'cart', tone: 'orange', sub: 'producer', ...o });
const billing = (o = {}) => box(720, 160, 'Billing', { icon: 'card', tone: 'green', sub: 'consumer', ...o });

const cluster = (o = {}) => zone(400, 185, 380, 250, 'Cluster', { tone: 'slate', ...o });
const ctrl = (o = {}) => box(400, 118, 'Controller', { icon: 'controller', tone: 'amber', w: 148, sub: 'KRaft active', ...o });

const BROKER_X = [276, 400, 524];
const broker = (n, sub, pct, o = {}) =>
  box(BROKER_X[n - 1], 232, `Broker ${n}`, {
    icon: 'broker',
    w: 108,
    sub,
    load: pct / 100,
    ...o,
  });

const info = (title, lines, o = {}) => panel(400, 408, title, lines, { w: 320, ...o });

const canaryTx = (o = {}) => box(80, 255, 'Canary writer', { icon: 'zap', tone: 'teal', sub: '1 record/s', ...o });
const canaryRx = (o = {}) => box(720, 255, 'Canary reader', { icon: 'zap', tone: 'teal', sub: 'times each one', ...o });

const baseLinks = (o = {}) => ({
  in: link('checkout', 'cluster', { label: 'produce', ...o.in }),
  out: link('cluster', 'billing', { tone: 'green', label: 'fetch', ...o.out }),
  c2: link('ctrl', 'b2', { fromSide: 'b', toSide: 't', tone: 'amber', style: 'dashed', ...o.c2 }),
});

export default {
  id: 'monitoring',
  title: 'Monitoring',
  summary: 'Which numbers to watch on the cluster, the brokers and the clients, and what each one is telling you.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'urp', label: 'Under-replicated', better: 'lower' },
    { key: 'idle', label: 'Handler idle', unit: '%', better: 'higher' },
    { key: 'lag', label: 'Consumer lag', unit: 'msgs', better: 'lower' },
    { key: 'latency', label: 'Produce latency', unit: 'ms', better: 'lower' },
  ],
  legend: [
    'record',
    'ack',
    'fetch',
    'repl',
    ['beat', 'heartbeat / canary'],
    ['fail', 'failed / stalled'],
  ],
  goals: [
    { text: 'Four cluster numbers with exactly one healthy value, and what each means', step: 2 },
    { text: 'How idle threads and the parts of request time show where a broker is slow', step: 5 },
    { text: 'What a full producer buffer looks like, and why the direction of lag matters', step: 7 },
    { text: 'Why a stuck consumer is invisible to the brokers, and how to see it anyway', step: 8 },
    { text: 'What a canary checks that no single metric can', step: 9 },
  ],
  quiz: [
    {
      q: '<code>UnderReplicatedPartitions</code> goes from 0 to 12 when Broker 3’s disk slows down. Checkout sees no errors. Why not, and can this wait until Monday?',
      options: [
        'Checkout retries quietly; the errors will reach it within a few seconds',
        'Writes need 2 in-sync replicas and still have 2; one more slow broker stops them',
        'URP only counts replicas that are catching up, so no partition is at risk yet',
      ],
      answer: 1,
      why: 'With <code>min.insync.replicas=2</code>, an ISR of two still accepts <code>acks=all</code> writes, so producers notice nothing. But the spare replica is gone: one more failure and those partitions refuse writes.',
    },
    {
      q: 'Produce requests take 210 ms on the broker, and 145 ms of that is <code>RequestQueueTimeMs</code>. Where is the problem?',
      options: ['On the leader’s disk: appending to the log is slow', 'On the followers: they replicate too slowly', 'In the broker’s handler threads: too few are free'],
      answer: 2,
      why: 'Request queue time is spent waiting for a free request handler thread. A slow disk would show in <code>LocalTimeMs</code>, slow followers in <code>RemoteTimeMs</code>.',
    },
    {
      q: 'After the sale, Billing’s lag is 1,200 and falling by 80 a second. A week later it is 300 and has been rising slowly all day. Which one needs action?',
      options: ['The 300: rising lag means Billing is slower than the writers', 'The 1,200: the bigger backlog always comes first', 'Neither: lag under a few thousand is normal'],
      answer: 0,
      why: 'One reading says little; the direction says a lot. Falling lag is a consumer catching up after a burst. Lag that keeps rising under normal traffic never recovers by itself.',
    },
    {
      q: 'Billing’s poll loop deadlocks while its process stays alive. Which alert notices?',
      options: [
        'Billing’s own <code>records-lag-max</code>, which grows with the backlog',
        'Group lag measured from outside: log end minus committed offset',
        '<code>UnderReplicatedPartitions</code>, as Billing’s partitions fall behind',
      ],
      answer: 1,
      why: 'A consumer only updates its own metrics while it polls, so a stuck one reports nothing new. Brokers do not count unread records either. Lag computed from outside the consumer keeps rising.',
    },
  ],
  steps: [
    {
      short: 'Four layers',
      chapter: 'setup',
      title: 'Four places to watch a running cluster',
      body: [
        'The cluster is sized and live. Waiting for Checkout to time out is too late: by then orders are already failing.',
        'Kafka reports numbers about itself from four places. The <b>cluster</b>: are all partitions healthy, is there a controller. Each <b>broker</b>: its threads, its disk, how long requests take. Each <b>producer</b>: its buffer and its errors. Each <b>consumer</b>: how far behind it is.',
        'Brokers publish theirs over <span class="term">JMX</span>, Java’s standard way to expose metrics. Clients publish their own the same way.',
      ],
      callout: { kind: 'insight', text: 'One layer can look fine while another is broken. Brokers can be almost idle while a stuck consumer has stopped reading.' },
      metrics: { urp: 0, idle: 72, lag: 0, latency: 18 },
      scene: scene(
        {
          checkout: checkout({ tags: [tag('3. producer', 'orange')] }),
          cluster: cluster({ sub: '1. cluster · 2. brokers' }),
          ctrl: ctrl(),
          b1: broker(1, '28% busy', 28),
          b2: broker(2, '28% busy', 28),
          b3: broker(3, '28% busy', 28),
          billing: billing({ tags: [tag('4. consumer', 'green')] }),
          layers: info('Four layers to watch', ['1. Cluster    partitions, controller', '2. Brokers    threads, disk, time', '3. Producers  buffer, errors', '4. Consumers  lag']),
        },
        baseLinks(),
        [
          { path: ['in'], rate: 1.2, bounce: true },
          { path: ['out'], kind: 'fetch', bounce: true, back: 'record', rate: 1.2 },
          { path: ['c2'], kind: 'beat', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Vital signs',
      chapter: 'technique',
      title: 'Four cluster numbers that must not move',
      body: [
        'Start with four numbers that have exactly one healthy value.',
        '<code>UnderReplicatedPartitions</code> (URP for short) counts partitions with a replica missing from the ISR. Healthy: 0. <code>OfflinePartitionsCount</code> counts partitions with no leader, which nobody can write or read. Healthy: 0.',
        '<code>ActiveControllerCount</code>, added up over all controllers, must be exactly 1. <code>UncleanLeaderElectionsPerSec</code> must stay 0. Above 0, an out-of-sync replica became leader, and acknowledged records may be gone.',
      ],
      callout: { kind: 'tip', text: 'A rolling restart makes URP blink for a minute or two, so wait a few minutes before paging on it. Page at once on an offline partition or an unclean election.' },
      changes: ['+ A panel with the four cluster numbers, all healthy', '+ Replication between brokers: every partition 3 of 3 in sync'],
      metrics: { urp: { v: 0, tone: 'good' }, idle: 72, lag: 0, latency: 18 },
      scene: scene(
        {
          checkout: checkout(),
          cluster: cluster({ sub: 'every partition 3 of 3 in sync' }),
          ctrl: ctrl({ tags: [tag('active = 1', 'green')] }),
          b1: broker(1, '28% busy', 28),
          b2: broker(2, '28% busy', 28),
          b3: broker(3, '28% busy', 28),
          billing: billing(),
          vitals: info('Cluster: four numbers, all healthy', ['+ UnderReplicatedPartitions    = 0', '+ OfflinePartitionsCount       = 0', '+ ActiveControllerCount        = 1', '+ UncleanLeaderElectionsPerSec = 0']),
        },
        { ...baseLinks(), r12: link('b1', 'b2', { tone: 'teal' }), r23: link('b2', 'b3', { tone: 'teal' }) },
        [
          { path: ['in'], rate: 1, bounce: true },
          { path: ['out'], kind: 'fetch', bounce: true, back: 'record', rate: 1 },
          { path: ['r12'], kind: 'repl', rate: 0.8 },
          { path: ['r23'], kind: 'repl', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Slow disk',
      chapter: 'problem',
      title: 'A failing disk shows up as under-replicated partitions',
      body: [
        'Broker 3’s disk starts to fail: every write takes ten times longer. Its follower replicas cannot keep up with their leaders. After <code>replica.lag.time.max.ms</code> (30 seconds) the leaders drop them from the ISR.',
        '<code>IsrShrinksPerSec</code> spikes, and URP jumps from 0 to 12.',
        'Checkout sees no errors. With <code>min.insync.replicas=2</code>, two in-sync replicas are enough to accept a write. But the spare is gone: one more slow broker and those 12 partitions stop taking writes.',
      ],
      callout: { kind: 'warn', text: 'URP above 0 means redundancy is going, often hours before a producer sees an error. Once <code>UnderMinIsrPartitionCount</code> is above 0, <code>acks=all</code> writes are already failing.' },
      changes: ['~ Broker 3’s disk is slow: 92% busy', '− Broker 3’s replicas drop out of the ISR', '~ UnderReplicatedPartitions 0 → 12'],
      metrics: { urp: { v: 12, tone: 'bad' }, idle: 68, lag: 0, latency: 24 },
      scene: scene(
        {
          checkout: checkout(),
          cluster: cluster({ sub: '12 partitions missing Broker 3' }),
          ctrl: ctrl(),
          b1: broker(1, '32% busy', 32),
          b2: broker(2, '32% busy', 32),
          b3: broker(3, 'slow disk', 92, { state: 'hot', tone: 'red', tags: [tag('out of ISR', 'red')] }),
          billing: billing(),
          alerts: info('Cluster alert', ['! UnderReplicatedPartitions = 12', '! IsrShrinksPerSec          > 0', '+ OfflinePartitionsCount    = 0', '+ UnderMinIsrPartitionCount = 0', '# ISR is 2 of 3: writes still pass']),
        },
        { ...baseLinks(), r12: link('b1', 'b2', { tone: 'teal' }), r23: link('b2', 'b3', { style: 'fail' }) },
        [
          { path: ['in'], rate: 1, bounce: true },
          { path: ['out'], kind: 'fetch', bounce: true, back: 'record', rate: 1 },
          { path: ['r12'], kind: 'repl', rate: 0.8 },
          { path: ['r23'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Saturation',
      chapter: 'technique',
      title: 'Idle threads: the early warning for an overloaded broker',
      body: [
        'Broker 3’s disk is replaced and URP is back to 0. Hours later a flash sale doubles the traffic.',
        'A broker handles requests with two pools of threads. <span class="term">Network threads</span> read requests from connections and send the responses. <span class="term">Request handler threads</span> do the work: append to the log, serve a fetch. Each pool reports how much of the time its threads are idle.',
        '<code>RequestHandlerAvgIdlePercent</code> has fallen from 68% to 12%. Kafka’s documentation wants it above 30%. Below that, requests start to wait in a queue for a free thread.',
      ],
      callout: { kind: 'tip', text: 'Idle time falls steadily as load rises, so it warns you well before requests time out. JMX reports it as a fraction: 0.12, not 12.' },
      changes: ['~ Broker 3 healthy again: URP 12 → 0', '~ Flash sale: twice the traffic, brokers 88% busy', '~ Handler idle 68% → 12%'],
      metrics: { urp: { v: 0, tone: 'good' }, idle: { v: 12, tone: 'bad' }, lag: 140, latency: { v: 210, tone: 'warn' } },
      scene: scene(
        {
          checkout: checkout(),
          cluster: cluster({ sub: 'request handlers 12% idle' }),
          ctrl: ctrl(),
          b1: broker(1, '88% busy', 88, { state: 'hot', tone: 'red', tags: [tag('12% idle', 'red')] }),
          b2: broker(2, '88% busy', 88, { state: 'hot', tone: 'red', tags: [tag('12% idle', 'red')] }),
          b3: broker(3, '86% busy', 86, { state: 'hot', tone: 'red', tags: [tag('14% idle', 'red')] }),
          billing: billing(),
          pools: info('Broker thread pools, idle', ['! RequestHandlerAvgIdlePercent    12%', '! NetworkProcessorAvgIdlePercent  14%', '# healthy: above 30% idle', '# alert:   below 20% idle']),
        },
        baseLinks({ in: { label: '2× traffic' } }),
        [
          { path: ['in'], rate: 2.6, bounce: true },
          { path: ['out'], kind: 'fetch', bounce: true, back: 'record', rate: 2 },
        ],
      ),
    },
    {
      short: 'Latency',
      chapter: 'technique',
      title: 'Where a slow request spends its time',
      body: [
        'Checkout’s produce requests now take 210 ms. The broker can say where that time goes. It times each stage of a request and reports the sum as <code>TotalTimeMs</code>. Four of the stages matter here:',
        '<table><tr><th>part</th><th>time spent</th></tr><tr><td><code>RequestQueueTimeMs</code></td><td>waiting for a handler thread</td></tr><tr><td><code>LocalTimeMs</code></td><td>appending to the leader’s log</td></tr><tr><td><code>RemoteTimeMs</code></td><td>waiting for the followers</td></tr><tr><td><code>ResponseQueueTimeMs</code></td><td>waiting to be sent back</td></tr></table>',
        '145 of the 210 ms are spent in the request queue.',
      ],
      callout: { kind: 'insight', text: 'Each part points somewhere else. Long local time: a slow disk. Long remote time: slow followers. Long queue time: too few free handler threads.' },
      changes: ['+ Produce request time, split into its parts', '~ 145 of 210 ms is waiting for a handler thread'],
      metrics: { urp: 0, idle: { v: 12, tone: 'bad' }, lag: 140, latency: { v: 210, tone: 'warn' } },
      scene: scene(
        {
          checkout: checkout(),
          cluster: cluster({ sub: 'produce requests: 210 ms' }),
          ctrl: ctrl(),
          b1: broker(1, '88% busy', 88, { state: 'hot', tone: 'red' }),
          b2: broker(2, '88% busy', 88, { state: 'hot', tone: 'red' }),
          b3: broker(3, '86% busy', 86, { state: 'hot', tone: 'red' }),
          billing: billing(),
          total: info('Produce TotalTimeMs = 210 ms', ['! RequestQueueTimeMs   145 ms', '  LocalTimeMs           18 ms', '  RemoteTimeMs          41 ms', '  ResponseQueueTimeMs    4 ms', '# sending, throttling    2 ms']),
        },
        baseLinks({ in: { label: '210 ms' } }),
        [
          { path: ['in'], rate: 2.2, bounce: true },
          { path: ['out'], kind: 'fetch', bounce: true, back: 'record', rate: 1.8 },
        ],
      ),
    },
    {
      short: 'Producer',
      chapter: 'problem',
      title: 'The producer’s buffer fills up',
      body: [
        'Slow brokers push the problem back to Checkout. Its producer keeps batches in a 32 MB buffer (<code>buffer.memory</code>) until the brokers take them. Now they leave more slowly than they arrive.',
        'Three producer metrics show it. <code>buffer-available-bytes</code> falls towards 0. <code>record-queue-time-avg</code>, the time a batch waits in the buffer, climbs to 480 ms. Then the buffer is full: <code>send()</code> blocks for up to <code>max.block.ms</code> (60 seconds), the record fails, and <code>record-error-rate</code> rises above 0.',
      ],
      callout: { kind: 'warn', text: 'A <code>record-error-rate</code> above 0 counts records the producer gave up on. Those orders are not in Kafka unless Checkout handles the error itself.' },
      changes: ['~ Checkout’s 32 MB buffer is 98% full', '~ Batches wait 480 ms in the buffer', '~ record-error-rate 0 → 1.8 per second', '~ Produce latency 210 → 650 ms'],
      metrics: { urp: 0, idle: { v: 15, tone: 'bad' }, lag: 420, latency: { v: 650, tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout({ load: 0.98, state: 'hot', tone: 'red', tags: [tag('buffer 98% full', 'red')] }),
          cluster: cluster({ sub: 'slow acks' }),
          ctrl: ctrl(),
          b1: broker(1, '85% busy', 85, { state: 'hot', tone: 'amber' }),
          b2: broker(2, '85% busy', 85, { state: 'hot', tone: 'amber' }),
          b3: broker(3, '85% busy', 85, { state: 'hot', tone: 'amber' }),
          billing: billing(),
          prod: info('Checkout producer metrics', ['! buffer-available-bytes  0.6 MB', '! record-queue-time-avg   480 ms', '! record-error-rate       1.8 /s', '# send() blocked for max.block.ms']),
        },
        baseLinks({ in: { style: 'fail', label: 'timeouts' } }),
        [
          { path: ['in'], kind: 'fail', rate: 1.6 },
          { path: ['out'], kind: 'fetch', bounce: true, back: 'record', rate: 1.2 },
        ],
      ),
    },
    {
      short: 'Lag slope',
      chapter: 'technique',
      title: 'Consumer lag: watch the direction, not one reading',
      body: [
        'The sale ends and the brokers are 65% idle again. Billing is still 1,200 records behind.',
        'That gap is <span class="term">consumer lag</span>: per partition, the log end offset minus the consumer’s position. The consumer reports the largest gap as <code>records-lag-max</code>.',
        'One reading says little. Lag that is falling after a burst is a consumer catching up. Lag that keeps rising under normal traffic is a consumer that is too slow.',
      ],
      callout: { kind: 'tip', text: 'Read lag together with <code>records-consumed-rate</code>. High lag with a healthy consumption rate is a backlog being cleared, not an outage.' },
      changes: ['~ Traffic back to normal: brokers 65% idle', '~ Producer errors back to 0', '~ Billing’s lag: 1,200 records and falling'],
      metrics: { urp: 0, idle: { v: 65, tone: 'good' }, lag: { v: 1200, tone: 'warn' }, latency: 42 },
      scene: scene(
        {
          checkout: checkout(),
          cluster: cluster({ sub: 'brokers healthy' }),
          ctrl: ctrl(),
          b1: broker(1, '65% idle', 35),
          b2: broker(2, '65% idle', 35),
          b3: broker(3, '65% idle', 35),
          billing: billing({ tags: [tag('lag 1,200 ↓', 'amber')] }),
          lagPanel: info('Billing consumer lag', ['  records-lag-max        1,200', '+ change                −80 /s', '+ records-consumed-rate 600 /s', '# falling: Billing is catching up']),
        },
        baseLinks(),
        [
          { path: ['in'], rate: 1.1, bounce: true },
          { path: ['out'], kind: 'fetch', bounce: true, back: 'record', rate: 1.8 },
        ],
      ),
    },
    {
      short: 'Silent stall',
      chapter: 'problem',
      title: 'Green brokers, stuck consumer',
      body: [
        'Later that day every broker dashboard is green: URP 0, handlers 78% idle, no producer errors. But Billing has stopped charging cards.',
        'A deadlock froze Billing’s poll loop. The process is still running, so nothing restarts it. After <code>max.poll.interval.ms</code> (5 minutes) it leaves the group, and no other Billing instance is there to take over. No broker metric counts records that nobody reads.',
        'Billing’s own <code>records-lag-max</code> does not help either: it is only updated while Billing polls. Measure lag from outside instead: log end offset minus the group’s committed offset, as <code>kafka-consumer-groups.sh --describe</code> shows it. That number has passed 52,000.',
      ],
      callout: { kind: 'warn', text: 'For every group that matters, alert on lag measured from outside the consumer. A stuck consumer cannot report that it is stuck.' },
      changes: ['~ Billing’s poll loop is stuck: it reads 0 records/s', '~ Brokers stay green: 78% idle, URP 0', '~ Group lag: 0 after the sale, now 52,000 and rising'],
      metrics: { urp: 0, idle: 78, lag: { v: 52000, tone: 'bad' }, latency: 22 },
      scene: scene(
        {
          checkout: checkout(),
          cluster: cluster({ sub: '0 URP · all green' }),
          ctrl: ctrl(),
          b1: broker(1, '78% idle', 22),
          b2: broker(2, '78% idle', 22),
          b3: broker(3, '78% idle', 22),
          billing: billing({ state: 'hot', tone: 'red', tags: [tag('stuck · 0/s', 'red')] }),
          stuckPanel: info('Stuck consumer', ['! group lag, from outside  52,000 ↑', '! records-consumed-rate       0 /s', '+ UnderReplicatedPartitions      0', '+ RequestHandlerAvgIdlePercent 78%']),
        },
        baseLinks({ out: { style: 'off' } }),
        [
          { path: ['in'], rate: 1.2, bounce: true },
        ],
      ),
    },
    {
      short: 'Canary',
      chapter: 'solution',
      title: 'A canary tests the whole path',
      body: [
        'Billing is restarted and clears its backlog: lag is back to 0. One gap is left. Every metric so far is the cluster describing itself. Nothing uses it the way a client does.',
        'A <span class="term">canary</span> is a tiny test client. It writes one timestamped record a second to a topic of its own, and reads it back. The time between the two is the latency a real client gets: 26 ms here.',
        'If that time grows, or records stop arriving, something on the path is broken, whatever the dashboards say.',
      ],
      callout: { kind: 'tip', text: 'One more alert worth having: broker disk 70–75% full. A full disk takes the broker offline, and that threshold leaves time to add space or shorten retention.' },
      changes: ['~ Billing restarted: lag 52,000 → 0', '+ Canary writer and reader: 26 ms end to end', '+ Disk alert at 70–75% full'],
      metrics: { urp: 0, idle: 75, lag: { v: 0, tone: 'good' }, latency: { v: 19, tone: 'good' } },
      scene: scene(
        {
          checkout: checkout({ y: 120 }),
          canaryTx: canaryTx(),
          cluster: cluster({ sub: 'disk under 70% · healthy' }),
          ctrl: ctrl(),
          b1: broker(1, '75% idle', 25),
          b2: broker(2, '75% idle', 25),
          b3: broker(3, '75% idle', 25),
          billing: billing({ y: 120, tags: [tag('lag 0', 'green')] }),
          canaryRx: canaryRx({ tags: [tag('26 ms', 'green')] }),
          rules: info('Alerts added', ['+ canary latency under 100 ms', '+ canary records keep arriving', '+ group lag, measured from outside', '+ broker disk under 70–75% full']),
        },
        {
          in: link('checkout', 'cluster', { toShift: -45, label: 'orders' }),
          out: link('cluster', 'billing', { fromShift: -45, tone: 'green', label: 'fetch' }),
          c2: link('ctrl', 'b2', { fromSide: 'b', toSide: 't', tone: 'amber', style: 'dashed' }),
          cIn: link('canaryTx', 'cluster', { toShift: 60, tone: 'teal', label: 'write' }),
          cOut: link('cluster', 'canaryRx', { fromShift: 60, tone: 'teal', label: 'read' }),
        },
        [
          { path: ['in'], rate: 1.1, bounce: true },
          { path: ['out'], kind: 'fetch', bounce: true, back: 'record', rate: 1.1 },
          { path: ['cIn', 'cOut'], kind: 'beat', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Triage map',
      chapter: 'insight',
      title: 'Each signal points to a place to look',
      body: [
        'During an incident, an alert helps when it says where to look. Each signal from this lesson points to one layer.',
        'URP above 0: a broker is down, or its disk is slow. Handler idle below 20%: the brokers are overloaded. Producer queue time rising: the producer cannot hand its batches over fast enough. Group lag rising while everything else is green: a consumer is stuck or too slow.',
      ],
      callout: { kind: 'insight', text: 'Check in that order: cluster, brokers, producers, consumers. A sick broker makes its clients look bad, rarely the other way round.' },
      changes: ['+ A table: each signal and the place it points to'],
      metrics: { urp: 0, idle: 75, lag: 0, latency: 19 },
      scene: scene(
        {
          checkout: checkout({ y: 120 }),
          canaryTx: canaryTx(),
          cluster: cluster({ sub: 'all four numbers healthy' }),
          ctrl: ctrl(),
          b1: broker(1, '75% idle', 25),
          b2: broker(2, '75% idle', 25),
          b3: broker(3, '75% idle', 25),
          billing: billing({ y: 120 }),
          canaryRx: canaryRx(),
          triage: info('Where to look', ['URP > 0             → broker, disk', 'handler idle < 20%  → broker overload', 'queue time rising   → producer buffer', 'lag ↑, rest green   → stuck consumer']),
        },
        {
          in: link('checkout', 'cluster', { toShift: -45 }),
          out: link('cluster', 'billing', { fromShift: -45, tone: 'green' }),
          c2: link('ctrl', 'b2', { fromSide: 'b', toSide: 't', tone: 'amber', style: 'dashed' }),
          cIn: link('canaryTx', 'cluster', { toShift: 60, tone: 'teal' }),
          cOut: link('cluster', 'canaryRx', { fromShift: 60, tone: 'teal' }),
        },
        [
          { path: ['in'], rate: 1.1, bounce: true },
          { path: ['out'], kind: 'fetch', bounce: true, back: 'record', rate: 1.1 },
          { path: ['cIn', 'cOut'], kind: 'beat', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Watch four layers: <b>cluster</b>, <b>brokers</b>, <b>producers</b> and <b>consumers</b>. One can be green while another is broken.</li>
          <li>Four cluster numbers have one healthy value: <code>UnderReplicatedPartitions</code> 0, <code>OfflinePartitionsCount</code> 0, <code>ActiveControllerCount</code> 1, unclean elections 0.</li>
          <li>On a broker, falling <code>RequestHandlerAvgIdlePercent</code> warns of overload, and the parts of <code>TotalTimeMs</code> show where a request waits.</li>
          <li>On a producer, watch <code>record-queue-time-avg</code> and <code>record-error-rate</code>. For a consumer group, watch which way <b>lag</b> is moving, measured from outside.</li>
          <li>A <b>canary</b> uses the cluster the way a client does. Alert on broker disk at <b>70–75%</b> full.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Security</b>. You can now tell when the cluster is in trouble. Next: who is allowed to connect to it, read from it and write to it.' },
      changes: ['~ All four layers watched, plus a canary'],
      metrics: { urp: 0, idle: 75, lag: 0, latency: 19 },
      scene: scene(
        {
          checkout: checkout({ y: 120 }),
          canaryTx: canaryTx(),
          cluster: cluster({ sub: 'all four layers watched' }),
          ctrl: ctrl({ tags: [tag('active = 1', 'green')] }),
          b1: broker(1, '75% idle', 25),
          b2: broker(2, '75% idle', 25),
          b3: broker(3, '75% idle', 25),
          billing: billing({ y: 120, tags: [tag('lag 0', 'green')] }),
          canaryRx: canaryRx({ tags: [tag('26 ms', 'green')] }),
          summary: info('Monitoring baseline', ['+ URP 0, offline 0, controller 1', '+ handlers 75% idle, disk under 70%', '+ producer errors 0, group lag 0', '+ canary 26 ms end to end']),
        },
        {
          in: link('checkout', 'cluster', { toShift: -45 }),
          out: link('cluster', 'billing', { fromShift: -45, tone: 'green' }),
          c2: link('ctrl', 'b2', { fromSide: 'b', toSide: 't', tone: 'amber', style: 'dashed' }),
          cIn: link('canaryTx', 'cluster', { toShift: 60, tone: 'teal' }),
          cOut: link('cluster', 'canaryRx', { fromSide: 'r', fromShift: 60, tone: 'teal' }),
        },
        [
          { path: ['in'], rate: 1, bounce: true },
          { path: ['out'], kind: 'fetch', bounce: true, back: 'record', rate: 1 },
          { path: ['cIn', 'cOut'], kind: 'beat', rate: 0.8 },
        ],
      ),
    },
  ],
};
