import { box, log, panel, link, tag, scene } from '../../../engine/kit.js';

// 500,000 clicks/s. The edge writes, two groups read, and the loss budget is explicit.
const edge = (o = {}) => box(120, 72, 'Edge', { icon: 'globe', tone: 'orange', sub: 'collector', w: 152, ...o });
const bot = (o = {}) => box(120, 214, 'Bot', { icon: 'alert', tone: 'red', sub: 'one user id', w: 158, ...o });
const clicks = (to, o = {}) => log(480, 156, 'clicks', { slots: 6, labelAt: 'top', sub: 'key = user', to, ...o });
const sessions = (o = {}) => box(200, 318, 'Sessions', { icon: 'stream', tone: 'teal', sub: 'Streams', w: 156, ...o });
const warehouse = (o = {}) => box(600, 318, 'Warehouse', { icon: 'connector', tone: 'pink', sub: 'Connect', w: 156, ...o });
const info = (title, lines) => panel(420, 444, title, lines, { w: 460 });

export default {
  id: 'design-clickstream',
  title: 'Design Clickstream Analytics',
  summary: 'Half a million clicks a second. Size the disk, keep per-user order, and write down the loss you accept.',
  minutes: 12,
  level: 'advanced',
  metrics: [
    { key: 'rate', label: 'Clicks', unit: '/s' },
    { key: 'ingress', label: 'Ingress', unit: 'MB/s' },
    { key: 'disk', label: 'Disk, 3 days', unit: 'TB' },
    { key: 'copies', label: 'Min copies at ack' },
  ],
  legend: ['record', 'fetch', 'fail'],
  goals: [
    { text: 'How 500,000 events a second turns into a disk bill', step: 2 },
    { text: 'Why 120 partitions, not the 12 used for orders', step: 3 },
    { text: 'Why the key is the user id, and why a hot key is dropped rather than salted', step: 6 },
    { text: 'Why min.insync.replicas drops to 1 while acks stays all', step: 8 },
    { text: 'Why the dashboard and the warehouse do not share a consumer group', step: 9 },
  ],
  quiz: [
    {
      q: 'The brokers’ disks are 85% full and finance will not buy more this quarter. Which change frees the most space for the least harm?',
      options: [
        'Shorten retention.ms: the warehouse already holds the archive',
        'Lower the replication factor of clicks from 3 to 2',
        'Halve the partition count from 120 to 60',
      ],
      answer: 0,
      why: 'Disk is rate × retention × replicas. Retention is the only factor nobody depends on beyond a replay window. A replica less removes failure tolerance, and partitions do not change the bytes (their count cannot be lowered anyway).',
    },
    {
      q: 'A partner’s crawler sends 60,000 clicks a second under one user id, and one Sessions task falls behind. A colleague wants to append a random suffix to every user id. What would that do?',
      options: [
        'Spread the crawler, and keep every real session intact',
        'Spread the crawler, and split every real user’s session too',
        'Nothing: the partitioner ignores a suffix on the key',
      ],
      answer: 1,
      why: 'A salted key lands on several partitions, so one user’s clicks are no longer in order and the session windows are wrong for everyone. Drop or sample the crawler in the collector, before the record is keyed.',
    },
    {
      q: 'Someone proposes <code>acks=1</code> in place of <code>min.insync.replicas=1</code>: “the same risk, and faster”. What is wrong with that?',
      options: [
        'Nothing: either way one broker may acknowledge alone',
        'acks=1 is refused on a topic with three replicas',
        'acks=1 risks every leader failure, and turns idempotence off',
      ],
      answer: 2,
      why: 'With <code>acks=all</code>, a broker acknowledges alone only while both followers are out of sync. With <code>acks=1</code> it always does, and the producer disables idempotence, so a retry can duplicate or reorder a user’s clicks.',
    },
    {
      q: 'After a deploy the warehouse sink is 20 minutes behind. The sessions dashboard is current. What should happen?',
      options: [
        'Page someone: lag on clicks means clicks are being lost',
        'Nothing urgent: it has its own group and three days to catch up',
        'Add partitions to clicks so the sink can catch up',
      ],
      answer: 1,
      why: 'Lag is per group. The sink’s lag does not touch Sessions, and nothing is lost while the sink catches up inside the retention window. Adding partitions would move users to new partitions and break their order.',
    },
  ],
  steps: [
    {
      short: 'Half million',
      chapter: 'setup',
      title: 'The edge, not Checkout, is the producer',
      body: [
        'The product wants a live view of what people do on the site, plus a copy in the warehouse for later. The stream is about <b>500,000 clicks a second</b>. Checkout is not the writer. A collector at the edge is.',
        'A click is not an order. Nobody is charged for it, and it does not start in a database transaction. The order pipeline’s safeguards (the outbox, <code>min.insync.replicas=2</code>, the idempotent charge) protect money. Here each one is reconsidered.',
      ],
      callout: { kind: 'insight', text: 'Start from what losing one event costs, and from the two readers who need it. Kafka holds the recent days. The warehouse holds the archive.' },
      metrics: { rate: 500000, ingress: null, disk: null, copies: null },
      scene: scene(
        {
          edge: edge({ tags: [tag('500k/s', 'orange')] }),
          clicks: clicks(6, { keys: 'ABCDEF' }),
          sessions: sessions({ state: 'dim' }),
          warehouse: warehouse({ state: 'dim' }),
          info: info('The job', ['> live sessions for the dashboard', '> a warehouse copy for later', '# not a ledger, not an outbox']),
        },
        { in: link('edge', 'clicks', { label: 'produce' }) },
        [{ path: ['in'], rate: 0.9 }],
      ),
    },
    {
      short: 'The bytes',
      chapter: 'technique',
      title: 'Retention is the bill',
      body: [
        'Start with the bytes. A click is about 200 bytes before compression. 500,000 of those is <b>100 MB/s</b> into the cluster. Three days of that is about 26 TB, and replication factor 3 makes it 78 TB.',
        'The producer compresses whole batches with <code>zstd</code>. Plan for about 4:1, which brings the disks down to about 19 TB.',
        'Seven days, the default retention, would more than double that, to keep an archive the warehouse already holds. So <code>retention.ms</code> is three days: long enough to replay after a bad deploy, short enough to pay for.',
      ],
      callout: { kind: 'tip', text: 'The ratio is a measurement, not a promise. In the course’s lab, JSON shrank 5× with lz4 and 14× with zstd, but real clicks vary. Size the disks from a week of this topic’s real batches.' },
      changes: ['+ 200 bytes × 500,000/s = 100 MB/s', '~ 3 days × RF 3 ≈ 78 TB raw, ~19 TB with zstd', '~ retention.ms is 3 days, not the 7-day default'],
      metrics: { rate: 500000, ingress: 100, disk: 19, copies: null },
      scene: scene(
        {
          edge: edge(),
          clicks: clicks(6, { keys: 'ABCDEF', badge: { text: 'zstd', tone: 'teal' } }),
          sessions: sessions({ state: 'dim' }),
          warehouse: warehouse({ state: 'dim', sub: 'the long copy' }),
          info: info('Three days', ['> 100 MB/s × 86,400 × 3 ≈ 26 TB', '> × RF 3 ≈ 78 TB raw', '> ÷ ~4 zstd ≈ 19 TB on disk', '# warehouse keeps the archive']),
        },
        {
          in: link('edge', 'clicks'),
          sink: link('clicks', 'warehouse', { style: 'dashed', tone: 'pink' }),
        },
        [{ path: ['in'], rate: 0.8 }],
      ),
    },
    {
      short: '120 parts',
      chapter: 'technique',
      title: 'Twelve partitions was an order-pipeline number',
      body: [
        'The order pipeline had 12 partitions for 5,000 orders a second. Here, 12 would carry over 40,000 clicks a second each, and the sessions job could run only 12 tasks.',
        '<b>120 partitions</b> carry about 4,200 events a second each. Streams and the Connect sink can each run up to 120 tasks, and one hot key slows a 120th of the topic, not a 12th.',
        'Thousands of partitions cost more than they give: each is open files and index memory on every broker (<em>Sizing a Cluster</em>). 120 is a judgement, not a formula.',
      ],
      callout: { kind: 'tip', text: 'You can add partitions later. You cannot easily give a key back its old partition. Pick the count before the topic is a dependency.' },
      changes: ['~ 12 partitions → 120', '~ About 4,200 events/s on each partition', '~ More tasks for Streams and for Connect'],
      metrics: { rate: 500000, ingress: 100, disk: 19, copies: null },
      scene: scene(
        {
          edge: edge(),
          clicks: clicks(6, { keys: 'ABCDEF', sub: '120 partitions' }),
          sessions: sessions({ sub: '120 tasks' }),
          warehouse: warehouse({ state: 'dim' }),
          info: info('Partition budget', ['> 500,000 / 120 ≈ 4,200 /s', '# 12 was right for orders', '! thousands: files, index memory', '> 120 is the planned count']),
        },
        {
          in: link('edge', 'clicks'),
          out: link('clicks', 'sessions', { tone: 'teal' }),
        },
        [
          { path: ['in'], rate: 0.7 },
          { path: ['out'], kind: 'fetch', bounce: true, back: 'record', rate: 0.45 },
        ],
      ),
    },
    {
      short: 'User key',
      chapter: 'technique',
      title: 'One user stays on one partition',
      body: [
        'Key the record by <b>user id</b>. A keyed record is hashed (murmur2) to one partition and stays there, so one person’s clicks stay in order. Session windows need that order. A click with no key uses the sticky partitioner and spreads a single session across partitions.',
        'The key is not the page URL and not a random id. The page URL piles every visitor to <code>/</code> onto one partition. A random id spreads load and destroys the session.',
      ],
      callout: { kind: 'insight', text: 'The key is a promise to one reader: Sessions sees each user’s clicks in the order they were sent. A reader that does not need the order can still read the topic.' },
      changes: ['+ Key is the user id', '− Null keys would split one session', '− A page-URL key would pile up on /'],
      metrics: { rate: 500000, ingress: 100, disk: 19, copies: null },
      scene: scene(
        {
          edge: edge({ sub: 'key = user' }),
          clicks: clicks(6, { keys: 'ABACDE', sub: 'murmur2(user)' }),
          sessions: sessions({ tags: [tag('needs order', 'teal')] }),
          warehouse: warehouse({ state: 'dim', sub: 'order optional' }),
          info: info('The key', ['> user id → one partition', '# sticky partitioner is for null keys', '! key = path  piles up on /', '! random key splits the session']),
        },
        {
          in: link('edge', 'clicks', { label: 'user A' }),
          out: link('clicks', 'sessions', { tone: 'teal' }),
        },
        [
          { path: ['in'], keys: ['A'], rate: 0.55 },
          { path: ['out'], kind: 'fetch', bounce: true, back: 'record', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Hot bot',
      chapter: 'problem',
      title: 'One user id can own a partition',
      body: [
        'A scraper identifies as one user and sends about 80,000 clicks a second. The hash puts every one of them on a single partition: over twenty times what the others carry. That leader runs hot. The other 119 partitions look bored.',
        'Streams has one task per input partition, so one task falls behind and the dashboard stalls. Cluster CPU can still look almost idle. The average is hiding the only partition that matters.',
      ],
      callout: { kind: 'warn', text: 'Lag and load for this topic have to be visible per partition. A topic-level average will tell you the bot is fine.' },
      changes: ['~ One user id at ~80,000/s', '~ Its partition carries over 20× the others', '~ The sessions task on that partition stalls'],
      metrics: { rate: 500000, ingress: 100, disk: 19, copies: null },
      scene: scene(
        {
          edge: edge(),
          bot: bot({ tags: [tag('80k/s', 'red')] }),
          clicks: clicks(6, { keys: 'AABBBB', sub: 'partition 7', cells: { '2-5': 'hot' }, badge: { text: 'hot key', tone: 'red' } }),
          sessions: sessions({ state: 'hot', sub: 'one task stuck' }),
          warehouse: warehouse({ state: 'dim' }),
          info: info('Skew', ['! key B → one partition', '! over 20× the other partitions', '# cluster CPU can look idle', '> alert per partition, not the mean']),
        },
        {
          in: link('edge', 'clicks'),
          bad: link('bot', 'clicks', { tone: 'red', label: 'key B' }),
          out: link('clicks', 'sessions', { tone: 'red' }),
        },
        [
          { path: ['bad'], keys: ['B'], rate: 0.8 },
          { path: ['out'], kind: 'fetch', bounce: true, back: 'record', rate: 0.3 },
        ],
      ),
    },
    {
      short: 'Drop the bot',
      chapter: 'solution',
      title: 'Filter at the edge. Do not salt the key.',
      body: [
        'Drop or sample known bots in the collector, before <code>producer.send</code>. The partitioner never sees them. Real users keep one key and one ordered history, which is why the key exists.',
        'Salting (<code>user-0</code>, <code>user-1</code>) spreads the bot and also splits every real session across partitions. The hot partition goes away and the window becomes wrong for everyone. Salting only suits a key whose order you do not need. This one you do.',
      ],
      callout: { kind: 'insight', text: 'Remove the traffic you do not want before it is keyed. Do not weaken the key that real users depend on.' },
      changes: ['+ Bots filtered in the collector', '− Key B never reaches the partitioner', '~ 500,000 → 420,000 clicks/s: 84 MB/s, ~16 TB on disk'],
      metrics: { rate: 420000, ingress: 84, disk: 16, copies: null },
      scene: scene(
        {
          edge: edge({ icon: 'filter', sub: 'bots dropped' }),
          bot: bot({ state: 'down', sub: 'sampled or dropped' }),
          clicks: clicks(6, { keys: 'ACDEFA', sub: '120 partitions' }),
          sessions: sessions({ sub: 'caught up' }),
          warehouse: warehouse({ state: 'dim' }),
          info: info('Where to filter', ['> drop bots before produce', '# murmur2 never sees key B', '! salting splits real sessions', '> per-user order stays intact']),
        },
        {
          in: link('edge', 'clicks', { label: 'users' }),
          bad: link('bot', 'clicks', { style: 'fail' }),
          out: link('clicks', 'sessions', { tone: 'teal' }),
        },
        [
          { path: ['in'], rate: 0.6 },
          { path: ['bad'], kind: 'fail', rate: 0.25 },
          { path: ['out'], kind: 'fetch', bounce: true, back: 'record', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Buffer full',
      chapter: 'problem',
      title: 'Zero loss at this rate fails at the edge',
      body: [
        'Try the order pipeline’s <code>min.insync.replicas=2</code> here. One broker is down for an upgrade when a second one stalls. Some partitions are left with only their leader in sync, and <code>acks=all</code> writes to them are refused.',
        'Each collector’s producer holds unsent batches in <code>buffer.memory</code>, 32 MB by default. For a busy collector that is a few seconds of clicks. Then <code>send()</code> blocks for up to <code>max.block.ms</code>, 60 seconds, and fails. The clicks are lost anyway, at the edge, where no log holds them for a replay.',
      ],
      callout: { kind: 'warn', text: 'A full buffer is not durability. It is the loss, moved to the one place that does not have a log.' },
      changes: ['~ Two followers out: ISR 1, below min.insync.replicas 2', '~ Writes refused. 32 MB of buffer lasts seconds', '~ The edge blocks, then drops clicks nobody can replay'],
      metrics: { rate: { v: 420000, tone: 'bad' }, ingress: { v: 0, tone: 'bad' }, disk: 16, copies: 2 },
      scene: scene(
        {
          edge: edge({ state: 'hot', sub: 'max.block.ms', load: 0.95, tags: [tag('blocked', 'red')] }),
          bot: bot({ state: 'down' }),
          clicks: clicks(6, { keys: 'ACDEFA', sub: 'in sync: leader only', badge: { text: 'refused', tone: 'red' } }),
          sessions: sessions({ state: 'dim', sub: 'starved' }),
          warehouse: warehouse({ state: 'dim' }),
          info: info('Copied from orders', ['! min.insync.replicas = 2', '! ISR shrank to the leader alone', '! buffer.memory 32 MB: seconds', '# the loss moved to the collector']),
        },
        {
          in: link('edge', 'clicks', { style: 'fail', label: 'blocked' }),
        },
        [{ path: ['in'], kind: 'fail', rate: 0.35 }],
      ),
    },
    {
      short: 'Lone leader',
      chapter: 'solution',
      title: 'Keep acks=all. Let a lone leader ack.',
      body: [
        'Change one setting: <code>min.insync.replicas</code> goes from 2 back to 1, Kafka’s default. When both followers are out of sync, the leader now acknowledges alone and the edge keeps writing.',
        'The price: while the leader is alone, an acknowledged click is on one broker only. If that broker dies before a follower copies it, the click can be lost. That is the loss this design accepts. On a normal day nothing changes: <code>acks=all</code> waits for every in-sync replica.',
        'Keep <code>acks=all</code>. Speed comes from batching: in the lab, <code>linger.ms=20</code> and 128 KB batches doubled one producer’s rate. <code>acks=1</code> gained only half that.',
      ],
      callout: { kind: 'insight', text: '<code>acks=1</code> looks like the same trade and is worse: any leader failure can lose the newest clicks. Idempotence also needs <code>acks=all</code>, because its sequence numbers must survive a leader change. With <code>acks=1</code> the producer turns it off, and a retry can duplicate or reorder a user’s clicks.' },
      changes: ['~ min.insync.replicas 2 → 1: writes flow again', '~ acks=all and idempotence stay on', '~ Accepted loss: what a lone leader acked, if it dies first'],
      metrics: { rate: 420000, ingress: 84, disk: 16, copies: { v: 1, tone: 'warn' } },
      scene: scene(
        {
          edge: edge({ icon: 'globe', sub: 'acks=all', tags: [tag('idempotent', 'green')] }),
          bot: bot({ state: 'down' }),
          clicks: clicks(6, { keys: 'ACDEFA', sub: 'min.insync.replicas=1', badge: { text: 'acked by 1', tone: 'amber' } }),
          sessions: sessions(),
          warehouse: warehouse({ state: 'dim' }),
          info: info('The dial that moves', ['> min.insync.replicas = 1, acks = all', '> zstd, batch.size 128 KB, linger.ms 20', '> max.block.ms low: drop, never stall', '# unclean leader election stays off']),
        },
        {
          in: link('edge', 'clicks', { label: 'acks=all' }),
          out: link('clicks', 'sessions', { tone: 'teal' }),
        },
        [
          { path: ['in'], rate: 0.7 },
          { path: ['out'], kind: 'fetch', bounce: true, back: 'record', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Two groups',
      chapter: 'technique',
      title: 'The dashboard and the warehouse do not share a lag',
      body: [
        'Two readers get two consumer groups, each with its own offsets and its own lag. Sessions is a Streams app, and its <code>application.id</code> is its group. When it lags, the dashboard shows old numbers, so it must stay seconds behind the newest click.',
        'It keeps the default <code>processing.guarantee</code>, <code>at_least_once</code>. A session count is not worth a transaction every 100 ms.',
        'The warehouse sink is a Connect connector with its own group. Fifteen minutes behind is fine there, as long as it catches up within the three days of retention.',
      ],
      callout: { kind: 'tip', text: 'Replication factor 3 still protects the three days from a dead disk. It does not protect what a lone leader acknowledged: that is the loss accepted in the previous step.' },
      changes: ['+ Group sessions for the live dashboard', '+ Group warehouse for the Connect sink', '~ Warehouse lag does not stall Sessions', '~ Kafka keeps 3 days, the table keeps the rest'],
      metrics: { rate: 420000, ingress: 84, disk: 16, copies: 1 },
      scene: scene(
        {
          edge: edge({ sub: 'acks=all' }),
          bot: bot({ state: 'dim' }),
          clicks: clicks(6, { keys: 'ACDEFA', sub: '3 day retention' }),
          sessions: sessions({ sub: 'group: sessions', tags: [tag('lag 1s', 'green')] }),
          warehouse: warehouse({ sub: 'group: warehouse', tags: [tag('lag 15m', 'amber')] }),
          info: info('Two groups, one topic', ['> sessions    seconds behind', '> warehouse   may lag 15 min', '# 3 days is enough to catch up', '# alert on each group, and per partition']),
        },
        {
          in: link('edge', 'clicks'),
          live: link('clicks', 'sessions', { tone: 'teal' }),
          sink: link('clicks', 'warehouse', { tone: 'pink' }),
        },
        [
          { path: ['in'], rate: 0.65 },
          { path: ['live'], kind: 'fetch', bounce: true, back: 'record', rate: 0.5 },
          { path: ['sink'], kind: 'fetch', bounce: true, back: 'record', rate: 0.3 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li><b>500,000 clicks/s</b> at ~200 bytes is 100 MB/s. Three days at RF 3 is ~78 TB raw, nearer 19 TB if zstd holds around 4:1.</li>
          <li><b>120 partitions</b>, keyed by user id, keep per-user order. Filter bots at the edge. Do not salt the user id.</li>
          <li>Keep <b>acks=all</b> and idempotence. <code>min.insync.replicas=1</code> keeps the edge writing with two brokers out. Accepted loss: what a lone leader acknowledged, if it dies before a follower copies it.</li>
          <li>No outbox and no <code>exactly_once_v2</code>: a click is not a payment.</li>
          <li>Two groups: <b>sessions</b> stays caught up, <b>warehouse</b> may lag inside three days. The table is the archive.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>When Not to Use Kafka</b>. The clicks earned a log. The next lesson is the work that does not.' },
      changes: ['~ The whole design: 120 partitions, user key, lone-leader acks, two groups, 3 days'],
      metrics: { rate: 420000, ingress: 84, disk: 16, copies: 1 },
      scene: scene(
        {
          edge: edge({ sub: 'filter + acks=all' }),
          clicks: clicks(6, { keys: 'ACDEFA', sub: '120p · RF 3 · 3d' }),
          sessions: sessions({ tags: [tag('live', 'green')] }),
          warehouse: warehouse({ tags: [tag('archive', 'pink')] }),
          info: info('clicks', ['> key = user, bots dropped', '> acks=all, min.insync.replicas=1', '> zstd, 3 days, RF 3', '> two groups, two lag alerts']),
        },
        {
          in: link('edge', 'clicks'),
          live: link('clicks', 'sessions', { tone: 'teal' }),
          sink: link('clicks', 'warehouse', { tone: 'pink' }),
        },
        [
          { path: ['in'], rate: 0.6 },
          { path: ['live'], kind: 'fetch', bounce: true, back: 'record', rate: 0.45 },
          { path: ['sink'], kind: 'fetch', bounce: true, back: 'record', rate: 0.3 },
        ],
      ),
    },
  ],
};
