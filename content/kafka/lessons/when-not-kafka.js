import { box, log, panel, link, scene } from '../../../engine/kit.js';

// Five jobs the shop is tempted to put on the log, and the one test that says yes.
const ask = (label, icon, tone, o = {}) => box(140, 148, label, { icon, tone, w: 156, ...o });
const kafka = (o = {}) => log(450, 148, 'orders', { slots: 5, labelAt: 'top', sub: 'the log', to: 4, keys: 'ABCD', ...o });
const other = (label, icon, tone, o = {}) => box(670, 310, label, { icon, tone, w: 168, ...o });
const info = (title, lines) => panel(390, 432, title, lines, { w: 480 });

const down = { fromSide: 'b', toSide: 't' };

export default {
  id: 'when-not-kafka',
  title: 'When Not to Use Kafka',
  summary: 'A request, a job, a lookup, a file, or a trickle does not need Kafka. Many readers and replay do.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'readers', label: 'Log readers' },
    { key: 'waits', label: 'User waits' },
    { key: 'home', label: 'Belongs in' },
  ],
  legend: ['record', 'ack', 'fail', 'query'],
  goals: [
    { text: 'Why a call the user is waiting on is an RPC, not a produce', step: 2 },
    { text: 'Why a job that should disappear belongs on a queue', step: 3 },
    { text: 'What share groups add, and what a real queue still does better', step: 4 },
    { text: 'Why a status check and a large file do not go in the log', step: 6 },
    { text: 'The test for a new cluster: a second reader, or a replay', step: 8 },
  ],
  quiz: [
    {
      q: 'Checkout must show “payment approved” while the customer waits. Why is producing a request to a topic the wrong tool?',
      options: ['A produce returns an offset, not an answer', 'Kafka cannot carry records that small', 'Consumers are too slow to read payments'],
      answer: 0,
      why: 'The customer needs a response, and a produce only tells you the record was stored. That is a request/response call. The log can record the outcome afterwards.',
    },
    {
      q: 'Three mail workers should share one <code>receipts</code> partition, and a failed email should come back on its own. What does a share group give that a consumer group does not?',
      options: ['Strict order of receipts across all three workers', 'A priority and a retry delay for each email', 'Several readers on one partition, acked one by one'],
      answer: 2,
      why: 'In a consumer group one partition has one reader and progress is a single offset. A share group lends records one by one and redelivers the ones released or left unacknowledged. Order, priorities and delays are not part of it.',
    },
    {
      q: 'An internal tool emits 30 events a day for one reader and never replays them. The company runs no Kafka today. Where do the events belong?',
      options: ['A new three-broker cluster, ready for growth', 'A table in the database the tool already uses', 'A compacted topic with a single partition'],
      answer: 1,
      why: 'There is no second reader and no replay, so nothing here needs a log. A cluster would cost brokers, upgrades and on-call time for thirty rows a day.',
    },
    {
      q: 'Which is the strongest sign that some data belongs in Kafka?',
      options: ['It is produced at very high volume', 'It must arrive within a few milliseconds', 'Several services need it, or a replay'],
      answer: 2,
      why: 'Volume and speed can be handled by other tools. Many independent readers of the same events, and reading them again later, are what a log is for.',
    },
  ],
  steps: [
    {
      short: 'Five jobs',
      chapter: 'setup',
      title: 'Five things the team wants to put on Kafka',
      body: [
        'The shop already knows the log can carry orders. The same week, five more ideas show up. Approve the card. Send the receipt. Answer “where is order 1042?”. Store the invoice PDF. Publish thirty internal events a day.',
        'They are all “messages” in conversation. They are not the same shape. Walk each one before adding a topic.',
      ],
      callout: { kind: 'insight', text: 'A topic is cheap to name and expensive to justify. The cost shows up as a reader who did not need a log, or as a cluster built for one trickle.' },
      metrics: { readers: 0, waits: null, home: null },
      scene: scene(
        {
          ask: ask('The shop', 'cart', 'orange', { sub: 'five requests' }),
          kafka: kafka({ state: 'dim', to: 0, keys: undefined }),
          other: other('Other tools', 'search', 'slate', { state: 'dim', sub: 'not chosen' }),
          info: info('The list', ['# 1  approve the card, user waiting', '# 2  email the receipt', '# 3  where is order 1042?', '# 4  the invoice PDF', '# 5  30 events on a quiet tool']),
        },
        {},
        [],
      ),
    },
    {
      short: 'User waits',
      chapter: 'problem',
      title: 'Card approval has to answer now',
      body: [
        'The customer is on the payment page. Checkout needs a yes or a no in a couple of hundred milliseconds. A produce returns an offset, or an error, or a timeout. It does not return an authorization.',
        'That call is an <span class="term">RPC</span>: a request to the payment service, and a response. HTTP already does this. If you also want a durable record of the attempt, write that after you have the answer. The person staring at the button cannot wait for a consumer.',
      ],
      callout: { kind: 'warn', text: 'Anything with a user still on the clock is a request/response path. The log can hear about the result. It cannot be the result.' },
      changes: ['~ Produce does not return an approval', '+ HTTP to the payment service answers the page', '~ A record of the attempt is optional, and later'],
      metrics: { readers: 0, waits: 'yes', home: 'RPC' },
      scene: scene(
        {
          ask: ask('Checkout', 'cart', 'orange', { sub: 'user waiting' }),
          kafka: kafka({ state: 'dim' }),
          other: other('Payments', 'card', 'green', { sub: 'HTTP' }),
          info: info('While they wait', ['! the log returns an offset', '> the payment API returns yes/no', '# a few hundred milliseconds', '# record the attempt after, if at all']),
        },
        {
          wrong: link('ask', 'kafka', { style: 'fail', label: 'produce' }),
          right: link('ask', 'other', { tone: 'green', label: 'RPC', ...down }),
        },
        [
          { path: ['wrong'], kind: 'fail', rate: 0.3 },
          { path: ['right'], kind: 'query', rate: 0.45 },
        ],
      ),
    },
    {
      short: 'One receipt',
      chapter: 'problem',
      title: 'The receipt is a job that should disappear',
      body: [
        'After a charge, send one email. One worker does it. On success the work is finished and should be gone. On failure it should come back, then go to a dead letter if it keeps failing.',
        'That is a <span class="term">queue</span>. Kafka will keep the record until retention, and it will ask you for a group, offsets, and a story about replay. You do not have a second reader, and you do not want yesterday’s receipt sent again because someone rewound the group.',
      ],
      callout: { kind: 'tip', text: 'If the success case is “delete it”, a queue matches the job. A log matches “someone else may still need it”.' },
      changes: ['+ One mail worker, then the message is done', '− No second reader, no replay', '~ A queue, with retry and a dead letter'],
      metrics: { readers: 1, waits: 'no', home: 'queue' },
      scene: scene(
        {
          ask: ask('Mailer', 'mail', 'pink', { sub: 'one worker' }),
          kafka: kafka({ state: 'dim', label: 'receipts', sub: 'kept for days' }),
          other: other('Mail queue', 'mail', 'pink', { sub: 'then delete' }),
          info: info('Done means gone', ['> one worker sends the receipt', '> success deletes the job', '! the log would keep it for retention', '# retry, then a dead letter']),
        },
        {
          wrong: link('ask', 'kafka', { style: 'off' }),
          right: link('ask', 'other', { tone: 'pink', ...down }),
        },
        [{ path: ['right'], rate: 0.4 }],
      ),
    },
    {
      short: 'Share groups',
      chapter: 'tradeoff',
      title: 'Kafka 4 can hand out records like a queue',
      body: [
        'Kafka 4 added <span class="term">share groups</span>, also called queues for Kafka. Members of a share group are not tied to partitions. Several can read the same partition, each record is lent to one of them, and each record is acknowledged on its own.',
        'A record that a worker releases, or does not acknowledge within 30 seconds, is delivered again, up to five deliveries in all. So three mailers can share one <code>receipts</code> partition, and a failed email comes back alone.',
        'What you do not get: order (a redelivered record comes back behind newer ones), priorities, or a delay per message. And the record stays in the log until retention.',
      ],
      callout: { kind: 'tip', text: 'If you already run Kafka, a share group may be all the queue this job needs. If the job needs priorities, delays or routing rules, it still wants a real queue.' },
      changes: ['+ Three mailers in one share group, on one partition', '~ Each receipt is acknowledged on its own', '~ A released receipt is delivered again; order is not kept'],
      metrics: { readers: 1, waits: 'no', home: 'log or queue' },
      scene: scene(
        {
          ask: ask('Mailers × 3', 'mail', 'pink', { sub: 'one share group' }),
          kafka: kafka({ label: 'receipts', sub: 'one partition', cells: { 1: 'hot' } }),
          other: other('Mail queue', 'mail', 'pink', { state: 'dim', sub: 'priorities, delays' }),
          info: info('Seen on a Kafka 4.3 cluster', ['> 2 members, both assigned partition 0', '> released record came back: delivery 2', '# lock 30 s, at most 5 deliveries (defaults)', '! redeliveries came back out of order']),
        },
        {
          lend: link('kafka', 'ask', { tone: 'pink', label: 'lend, then ack' }),
          right: link('ask', 'other', { style: 'off', ...down }),
        },
        [{ path: ['lend'], rate: 0.9, bounce: true, back: 'ack' }],
      ),
    },
    {
      short: 'Order status',
      chapter: 'problem',
      title: '“Where is 1042?” is a query',
      body: [
        'Support and the order page ask for the current status of order 1042. The log can answer only if something reads it from the start, or if a table has already done that reading.',
        'The page wants a row: status, total, last update. That row lives in the order service’s database. Kafka can feed the table. The request path reads the table. Scanning <code>orders</code> on each page view is how you turn a lookup into an outage.',
      ],
      callout: { kind: 'insight', text: 'The log stores what happened. The table stores what is true right now. The page is asking for the second one.' },
      changes: ['~ The page needs one row, not a scan', '+ Orders table answers the lookup', '~ The log may feed that table. It is not the table'],
      metrics: { readers: 0, waits: 'yes', home: 'table' },
      scene: scene(
        {
          ask: ask('Order page', 'search', 'violet', { sub: 'order 1042' }),
          kafka: kafka({ state: 'dim' }),
          other: other('Orders table', 'db', 'violet', { sub: 'one row' }),
          info: info('A lookup', ['! do not scan the log per page', '> read the orders table', '# Kafka can feed the table', '# the request path never does']),
        },
        {
          wrong: link('ask', 'kafka', { style: 'fail', label: 'scan' }),
          right: link('ask', 'other', { tone: 'violet', label: 'query', ...down }),
        },
        [
          { path: ['wrong'], kind: 'fail', rate: 0.25 },
          { path: ['right'], kind: 'query', rate: 0.45 },
        ],
      ),
    },
    {
      short: 'The invoice',
      chapter: 'problem',
      title: 'A 20 MB PDF is not a record',
      body: [
        'The invoice is a 20 MB PDF. The broker’s <code>message.max.bytes</code> and the producer’s <code>max.request.size</code> both default to about 1 MB. Raising them lets the file through. Then every 20 MB record is copied to each replica and pushes useful data out of the page cache.',
        'Store the file in object storage. Put the bucket and the key in the Kafka record. That is a <span class="term">claim check</span>: the log carries the pointer, the store carries the bytes. Consumers that need the PDF fetch it. Everyone else does not drag 20 MB through the cluster.',
      ],
      callout: { kind: 'warn', text: 'If you have to raise the max message size for one producer, the payload is in the wrong system.' },
      changes: ['~ A 20 MB PDF blows the ~1 MB default', '+ PDF goes to object storage', '+ The record keeps the bucket and the key'],
      metrics: { readers: 1, waits: 'no', home: 'store' },
      scene: scene(
        {
          ask: ask('Invoices', 'file', 'amber', { sub: '20 MB PDF' }),
          kafka: kafka({ label: 'invoices', sub: 'pointer only', to: 3, keys: 'ABC' }),
          other: other('Object store', 'cloud', 'amber', { sub: 'the PDF' }),
          info: info('Claim check', ['! message.max.bytes ≈ 1 MB', '> file lives in object storage', '> record holds bucket + key', '# readers fetch the PDF only if needed']),
        },
        {
          file: link('ask', 'other', { tone: 'amber', label: 'PDF', ...down }),
          ptr: link('ask', 'kafka', { label: 'pointer' }),
        },
        [
          { path: ['file'], rate: 0.3 },
          { path: ['ptr'], rate: 0.35 },
        ],
      ),
    },
    {
      short: '30 a day',
      chapter: 'problem',
      title: 'Thirty messages a day does not earn a cluster',
      body: [
        'An internal tool emits about thirty events a day, read by one job, never replayed. The events are real. The cluster is the expensive part: brokers, disks, a KRaft quorum, TLS, upgrades, and someone on call.',
        'A table in the database that tool already uses is the whole design. Volume is not the test by itself. A few payment events a day can still deserve a log if several services must see them and you must replay them. This tool has neither. It has a trickle and one reader.',
      ],
      callout: { kind: 'tip', text: 'Count the operators, not just the messages. Three brokers for thirty events a day is a hobby you will have to patch.' },
      changes: ['~ One reader, no replay, ~30 events a day', '+ A table in the database they already run', '− Do not stand up a cluster for this'],
      metrics: { readers: 1, waits: 'no', home: 'table' },
      scene: scene(
        {
          ask: ask('Tools', 'gear', 'slate', { sub: '30 a day' }),
          kafka: kafka({ state: 'dim', label: 'tools.events', sub: 'a new cluster', to: 1, keys: 'A' }),
          other: other('Their DB', 'db', 'slate', { sub: 'already running' }),
          info: info('The expensive part', ['! 30 events/day, one reader', '! brokers, KRaft, TLS, on-call', '> one table in the current DB', '# low volume can still deserve a log']),
        },
        {
          wrong: link('ask', 'kafka', { style: 'fail' }),
          right: link('ask', 'other', { tone: 'slate', ...down }),
        },
        [
          { path: ['wrong'], kind: 'fail', rate: 0.2 },
          { path: ['right'], rate: 0.3 },
        ],
      ),
    },
    {
      short: 'The test',
      chapter: 'insight',
      title: 'A second reader, or a replay',
      body: [
        'Orders earned the log. Billing charges from it, Shipping packs from it, Analytics counts it, and any of them can rewind after a bug. The clickstream earned it too: a live dashboard and a warehouse, plus three days you can replay.',
        'That is the test. You want Kafka when more than one reader needs the same events, or when you need to read them again later. The five jobs fail it: a waited-on call, a job that should vanish, a row lookup, a large file, a trickle with one reader.',
      ],
      callout: { kind: 'insight', text: 'If you cannot name the second reader or the replay, a database or a queue already does this job.' },
      changes: ['+ Billing and Analytics both read orders', '+ Either one can replay after a bad deploy', '~ The five earlier jobs still fail this test'],
      metrics: { readers: 2, waits: 'no', home: 'log' },
      scene: scene(
        {
          ask: ask('Checkout', 'cart', 'orange', { sub: 'producer' }),
          kafka: kafka({ sub: 'orders' }),
          billing: box(670, 100, 'Billing', { icon: 'card', tone: 'green', sub: 'reader', w: 150 }),
          analytics: box(670, 230, 'Analytics', { icon: 'chart', tone: 'violet', sub: 'reader', w: 150 }),
          info: info('The test', ['> more than one reader, or', '> a replay you will actually run', '# orders passes. The five jobs do not', '# clicks passed for the same reason']),
        },
        {
          in: link('ask', 'kafka', { label: 'append' }),
          bill: link('kafka', 'billing', { tone: 'green' }),
          dash: link('kafka', 'analytics', { tone: 'violet' }),
        },
        [
          { path: ['in'], rate: 0.5 },
          { path: ['bill'], kind: 'fetch', bounce: true, back: 'record', rate: 0.4 },
          { path: ['dash'], kind: 'fetch', bounce: true, back: 'record', rate: 0.35 },
        ],
      ),
    },
    {
      short: 'Cluster cost',
      chapter: 'technique',
      title: 'A new topic is cheap. A new cluster is not.',
      body: [
        'Once the order cluster exists, a small topic is a small decision. <code>email.requested</code> for the receipt, read by the mailers as a share group, is a reasonable use of a log you already run. You pay retention and one group, not a second quorum.',
        'The mistake is a new cluster whose only topic is that email. Same for the internal tool. Park a low-volume stream on the cluster the test already justified. Do not let the low-volume stream be the justification.',
      ],
      callout: { kind: 'tip', text: 'Ask “a new topic on the cluster we have?” and “a new cluster?” as two questions. They have very different answers.' },
      changes: ['+ email.requested on the existing cluster', '− A second cluster for the mailer alone', '~ Log readers 2 → 1: the mailers'],
      metrics: { readers: 1, waits: 'no', home: 'log' },
      scene: scene(
        {
          ask: ask('Mailers', 'mail', 'pink', { sub: 'one share group' }),
          kafka: kafka({ label: 'email.requested', sub: 'existing cluster', to: 2, keys: 'AB' }),
          other: other('New cluster', 'broker', 'red', { state: 'down', sub: 'do not add' }),
          info: info('Where the cost sits', ['> topic on the cluster you run', '! a new quorum for the mailers', '# RPC, lookup, and PDF stay put', '# queue is still right if you prefer it']),
        },
        {
          in: link('kafka', 'ask', { tone: 'pink', label: 'read' }),
          no: link('ask', 'other', { style: 'fail', ...down }),
        },
        [
          { path: ['in'], rate: 0.35, bounce: true, back: 'ack' },
          { path: ['no'], kind: 'fail', rate: 0.2 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>A call the user is <b>waiting</b> on is an RPC. The log can record the outcome. It cannot be the response.</li>
          <li>Work that should <b>disappear</b> is a queue. A <b>share group</b> adds per-record acks and redelivery, not order, priorities or delays.</li>
          <li>Status is a <b>table</b>. A large file is a <b>claim check</b>: bytes in object storage, a pointer in the record.</li>
          <li>A <b>trickle</b> with one reader and no replay does not earn a cluster. It can still be a topic on a cluster you already run.</li>
          <li>Stand up Kafka for a <b>second reader</b> or a <b>replay</b>. Orders and clicks passed. The other five jobs did not.</li>
        </ul>`,
      ],
      callout: { kind: 'insight', text: 'If you cannot name the second reader or the replay, use the database or the queue. The log is for the work that has both.' },
      changes: ['~ RPC, queue, table, object storage, or a topic on a cluster you already run'],
      metrics: { readers: 2, waits: 'no', home: 'log' },
      scene: scene(
        {
          ask: ask('Checkout', 'cart', 'orange', { sub: 'orders' }),
          kafka: kafka({ sub: 'many readers' }),
          billing: box(670, 100, 'Billing', { icon: 'card', tone: 'green', w: 150 }),
          analytics: box(670, 230, 'Analytics', { icon: 'chart', tone: 'violet', w: 150 }),
          info: info('Use the log when', ['> a second service must see it, or', '> you will replay it after a bug', '# otherwise: RPC, queue, table, store', '# a topic is not a new cluster']),
        },
        {
          in: link('ask', 'kafka'),
          bill: link('kafka', 'billing', { tone: 'green' }),
          dash: link('kafka', 'analytics', { tone: 'violet' }),
        },
        [
          { path: ['in'], rate: 0.45 },
          { path: ['bill'], kind: 'fetch', bounce: true, back: 'record', rate: 0.4 },
          { path: ['dash'], kind: 'fetch', bounce: true, back: 'record', rate: 0.35 },
        ],
      ),
    },
  ],
};
