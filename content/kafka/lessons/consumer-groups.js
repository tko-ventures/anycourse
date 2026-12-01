import { box, log, zone, panel, note, link, mark, scene } from '../../../engine/kit.js';

// The cast: Checkout writes `orders` (three partitions, stacked). On the right, the
// Billing group: up to four members in fixed rows. Analytics appears below the topic.
const PY = [100, 192, 284]; // partition rows
const BY = [82, 150, 218, 284]; // member rows inside the group (the last lines up with P2)

const checkout = box(66, 187, 'Checkout', { icon: 'cart', tone: 'orange', sub: 'producer' });
const topic = zone(335, 187, 280, 302, 'orders', { tone: 'slate', sub: '3 partitions' });

/** The three partitions. `rows` is one [log end, billing position, analytics position?] per partition. */
const parts = (from, rows, cells = {}) =>
  Object.fromEntries(
    rows.map(([to, pos, apos], i) => [
      `p${i}`,
      log(355, PY[i], `P${i}`, {
        slots: 6,
        from,
        to,
        cells: cells[i],
        marks: [mark(pos, 'billing', 'green'), ...(apos == null ? [] : [mark(apos, 'analytics', 'violet', 'bottom')])],
      }),
    ]),
  );

const solo = (o = {}) => box(690, 192, 'Billing', { icon: 'card', tone: 'green', sub: 'consumer', w: 136, ...o });
const member = (n, sub, o = {}) => box(690, BY[n - 1], `Billing ${n}`, { icon: 'card', tone: 'green', sub, w: 136, ...o });
const group = zone(690, 176, 190, 296, 'group.id = billing', { tone: 'green' });
const coord = box(690, 425, 'Broker 2', { icon: 'broker', tone: 'slate', sub: 'group coordinator', w: 160 });
const assignment = (lines) => panel(335, 425, 'Coordinator: group billing', lines, { w: 230 });

const analyticsGroup = zone(335, 431, 210, 110, 'group.id = analytics', { tone: 'violet' });
const analytics = box(335, 446, 'Analytics', { icon: 'chart', tone: 'violet', sub: 'P0 · P1 · P2', w: 130 });

const append = link('checkout', 'topic', { label: 'append' });
const hb = link('group', 'coord', { tone: 'teal' });
// The caption is shown while heartbeats are being introduced (steps 4 to 6), then dropped to keep the scene light.
const hbNote = note(738, 361, 'heartbeats', { tone: 'teal' });
const toAnalytics = link('topic', 'analyticsGroup', { tone: 'violet' });
/** Partition `p` is read by node `to`. `mid` keeps the three elbows apart. */
const read = (p, to, o = {}) => link(`p${p}`, to, { tone: 'green', mid: 0.3 + p * 0.2, ...o });

const writes = (rate) => ({ path: ['append'], rate });
// A poll: the request travels from the consumer to the partition, records come back.
const poll = (id, rate = 0.7) => ({ path: [`-${id}`], kind: 'fetch', bounce: true, back: 'record', rate });
const beats = { path: ['hb'], kind: 'beat', rate: 0.9 };

export default {
  id: 'consumer-groups',
  title: 'Consumer Groups',
  summary: 'Run several copies of a consumer and Kafka divides the partitions among them.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'in', label: 'Orders in', unit: 'msg/s' },
    { key: 'cap', label: 'Billing can do', unit: 'msg/s', better: 'higher' },
    { key: 'lag', label: 'Billing lag', unit: 'msgs', better: 'lower' },
    { key: 'members', label: 'Billing members' },
  ],
  legend: [['fetch', 'poll'], 'record', ['beat', 'heartbeat'], ['meta', 'assignment']],
  goals: [
    { text: 'What the poll loop is', step: 1 },
    { text: 'How a shared group.id divides partitions among consumers', step: 3 },
    { text: 'What the group coordinator does', step: 4 },
    { text: 'Why the partition count caps how far a group can scale', step: 6 },
    { text: 'How groups give you a queue and publish/subscribe at once', step: 8 },
    { text: 'What happens to a dead member’s partitions', step: 9 },
  ],
  quiz: [
    {
      q: 'A new Billing instance starts with <code>group.id = billing</code>. How does it get partitions to read?',
      options: [
        'It subscribes to the topic, and the group assigns it some',
        'It picks the partitions that have the most lag',
        'Checkout sends it a share of the new orders',
      ],
      answer: 0,
      why: 'A member never chooses. It calls <code>subscribe()</code>, joins through the group coordinator and is told which partitions are its own.',
    },
    {
      q: '<code>orders</code> has 3 partitions and the Billing group has 3 members. Lag still grows. What raises the group’s capacity?',
      options: [
        'A fourth and a fifth instance with group.id = billing',
        'New instances that use a different group.id',
        'More partitions on the topic, then more members',
      ],
      answer: 2,
      why: 'A partition is never shared by two members, so a fourth member gets nothing. A different <code>group.id</code> would be a second group that charges every order again.',
    },
    {
      q: 'The Email team wants to send a receipt for every order. Billing must still charge every order. How does Email set up its consumer?',
      options: [
        'With group.id = billing, so it shares the partitions',
        'With a group.id of its own, such as email',
        'With group.id = billing and one more partition for Email',
      ],
      answer: 1,
      why: 'Each group gets every record. Inside one group a record goes to a single member, so in group <code>billing</code> Email and Billing would each see only part of the orders.',
    },
    {
      q: 'Billing 2 crashes while it owns P1. No standby is running. What happens to P1?',
      options: [
        'It stays unread until Billing 2 is started again',
        'After a timeout the coordinator removes Billing 2, and another member gets P1',
        'Analytics takes it over, because it reads P1 already',
      ],
      answer: 1,
      why: 'The coordinator notices the missing heartbeats and the partition is assigned to a member that is left, which then owns two. Analytics is a different group and is not involved.',
    },
  ],
  steps: [
    {
      short: 'One reader',
      chapter: 'setup',
      title: 'One consumer, three partitions',
      body: [
        'Billing charges the card for every order. It reads the <code>orders</code> topic, which has three partitions, and a single instance of the service reads all three.',
        'Its code is a loop: call <code>poll()</code>, get back a batch of records, process them, call <code>poll()</code> again. This is the <span class="term">poll loop</span>. Kafka never pushes records at a consumer. The consumer asks.',
      ],
      callout: { kind: 'tip', text: 'The <code>billing</code> mark on each partition is the offset Billing will read next there: one position per partition.' },
      metrics: { in: 1, cap: 2, lag: 0, members: 1 },
      scene: scene(
        {
          checkout,
          topic,
          ...parts(0, [[3, 3], [3, 3], [2, 2]]),
          b1: solo(),
          loop: panel(335, 425, 'Billing: the poll loop', ['while (running) {', '  records = consumer.poll(…)', '  for (r : records) charge(r)', '}'], { w: 230 }),
        },
        { append, r0: read(0, 'b1', { toShift: -14, mid: 0.3 }), r1: read(1, 'b1'), r2: read(2, 'b1', { toShift: 14, mid: 0.3 }) },
        [writes(0.6), poll('r0', 0.4), poll('r1', 0.4), poll('r2', 0.4)],
      ),
    },
    {
      short: 'Too slow',
      chapter: 'problem',
      title: 'One instance cannot keep up',
      body: [
        'A sale starts and Checkout now writes 5 orders a second. Charging a card means a call to the payment provider, and one Billing instance manages about 2 a second.',
        'Records pile up in all three partitions faster than Billing reads them. The gap between a partition’s log end and Billing’s position is its <span class="term">lag</span>. Over the three partitions it adds up to 8 records, and it grows every second.',
      ],
      callout: { kind: 'warn', text: 'Lag here means customers waiting for a payment confirmation. A bigger machine buys a little; the sale will outgrow it.' },
      changes: ['~ Orders in 1 → 5 per second', '~ Billing is at its limit: 2 per second', '~ Lag 0 → 8, and growing'],
      metrics: { in: 5, cap: { v: 2, tone: 'bad' }, lag: 8, members: 1 },
      scene: scene(
        {
          checkout,
          topic,
          ...parts(0, [[6, 3], [6, 4], [6, 3]]),
          b1: solo({ state: 'hot', load: 1 }),
          loop: panel(335, 425, 'Billing: the poll loop', ['while (running) {', '  records = consumer.poll(…)', '  for (r : records) charge(r)', '! }   // 2 orders per second'], { w: 230 }),
        },
        { append, r0: read(0, 'b1', { toShift: -14, mid: 0.3 }), r1: read(1, 'b1'), r2: read(2, 'b1', { toShift: 14, mid: 0.3 }) },
        [writes(2.5), poll('r0', 0.4), poll('r1', 0.4), poll('r2', 0.4)],
      ),
    },
    {
      short: 'Same group',
      chapter: 'solution',
      title: 'Same group.id: the work is split',
      body: [
        'Start a second instance of Billing with the same <code>group.id</code>. Consumers that share a <code>group.id</code> form a <span class="term">consumer group</span>, and Kafka divides the topic’s partitions among the members.',
        'Billing 1 keeps P0 and P1. Billing 2 takes P2. Each partition is read by <b>exactly one</b> member of the group, so the two instances never get the same order.',
      ],
      callout: { kind: 'tip', text: 'An instance does not choose partitions. It calls <code>subscribe()</code> with the topic name and is told which ones are its own. Billing alone was already a group, of one.' },
      changes: ['+ Billing 2, with group.id = billing', '~ P2 moves from Billing 1 to Billing 2', '~ Capacity 2 → 4 per second'],
      metrics: { in: 5, cap: 4, lag: { v: 8, tone: 'warn' }, members: 2 },
      scene: scene(
        {
          checkout,
          topic,
          ...parts(0, [[6, 3], [6, 4], [6, 3]]),
          group,
          b1: member(1, 'P0 · P1', { state: 'hot', load: 1 }),
          b2: member(2, 'P2'),
        },
        { append, r0: read(0, 'b1', { toShift: -10 }), r1: read(1, 'b1', { toShift: 10 }), r2: read(2, 'b2') },
        [writes(2.5), poll('r0', 0.5), poll('r1', 0.5), poll('r2', 1)],
      ),
    },
    {
      short: 'Coordinator',
      chapter: 'technique',
      title: 'A broker keeps the member list',
      body: [
        'Someone has to know who is in the group. For each group, one broker acts as the <span class="term">group coordinator</span>.',
        'A consumer starting up finds its coordinator and asks to join. The coordinator records it, makes sure every member receives its assignment, and then expects a regular <span class="term">heartbeat</span> from each. A member that goes quiet is removed.',
        'Meanwhile Billing 2, with one partition, has caught up on P2. Billing 1 has two and is still behind.',
      ],
      callout: { kind: 'tip', text: 'The coordinator is an ordinary broker with one more job. Different groups can have different coordinators.' },
      changes: ['+ Broker 2 is the coordinator of group billing', '+ Heartbeats from every member', '~ P2 caught up; P0 and P1 still behind', '~ Lag 8 → 7'],
      metrics: { in: 5, cap: 4, lag: 7, members: 2 },
      scene: scene(
        {
          checkout,
          topic,
          ...parts(3, [[9, 5], [9, 6], [9, 9]]),
          group,
          b1: member(1, 'P0 · P1', { state: 'hot', load: 1 }),
          b2: member(2, 'P2'),
          coord,
          hbNote,
          assign: assignment(['P0 → Billing 1', 'P1 → Billing 1', 'P2 → Billing 2']),
        },
        { append, r0: read(0, 'b1', { toShift: -10 }), r1: read(1, 'b1', { toShift: 10 }), r2: read(2, 'b2'), hb },
        [writes(2.5), poll('r0', 0.5), poll('r1', 0.5), poll('r2', 1), beats, { path: ['-hb'], kind: 'meta', rate: 0.35 }],
      ),
    },
    {
      short: 'Three',
      chapter: 'solution',
      title: 'Three members, one partition each',
      body: [
        'Start a third instance. Each member now owns one partition, and the group handles 6 orders a second against 5 coming in. The backlog drains and lag returns to 0.',
        'One reader per partition has a second benefit. A partition’s records are read in offset order by a single member, so the per-key order you set up in <em>Keys & Partitioning</em> survives parallel consumption.',
      ],
      callout: { kind: 'insight', text: 'Partitions are the unit of parallelism. A group scales by spreading partitions over members, never by sharing one partition between two.' },
      changes: ['+ Billing 3', '~ P1 moves from Billing 1 to Billing 2, P2 to Billing 3', '~ Capacity 4 → 6 per second', '~ Lag 7 → 0'],
      metrics: { in: 5, cap: 6, lag: 0, members: 3 },
      scene: scene(
        {
          checkout,
          topic,
          ...parts(6, [[12, 12], [12, 12], [12, 12]]),
          group,
          b1: member(1, 'P0'),
          b2: member(2, 'P1'),
          b3: member(3, 'P2'),
          coord,
          hbNote,
          assign: assignment(['P0 → Billing 1', 'P1 → Billing 2', 'P2 → Billing 3']),
        },
        { append, r0: read(0, 'b1'), r1: read(1, 'b2'), r2: read(2, 'b3'), hb },
        [writes(2.5), poll('r0', 0.9), poll('r1', 0.9), poll('r2', 0.9), beats],
      ),
    },
    {
      short: 'A fourth',
      chapter: 'tradeoff',
      title: 'A fourth member gets nothing',
      body: [
        'The sale keeps growing, so someone starts a fourth instance. It joins the group and is assigned nothing: all three partitions have an owner, and a partition is never split between two members.',
        'Capacity stays at 6 a second. A group can put at most as many members to work as the topic has partitions. Beyond that, the fix is more partitions, not more consumers.',
      ],
      callout: { kind: 'tip', text: 'The idle member is not wasted. It is a standby, ready to take over a partition when another member fails.' },
      changes: ['+ Billing 4: in the group, no partitions', '~ Capacity unchanged at 6 per second'],
      metrics: { in: 5, cap: { v: 6, tone: 'warn' }, lag: 0, members: 4 },
      scene: scene(
        {
          checkout,
          topic,
          ...parts(8, [[14, 14], [14, 14], [14, 14]]),
          group,
          b1: member(1, 'P0'),
          b2: member(2, 'P1'),
          b3: member(3, 'P2'),
          b4: member(4, 'no partitions', { state: 'dim' }),
          coord,
          hbNote,
          assign: assignment(['P0 → Billing 1', 'P1 → Billing 2', 'P2 → Billing 3', '# Billing 4: nothing left']),
        },
        { append, r0: read(0, 'b1'), r1: read(1, 'b2'), r2: read(2, 'b3'), hb },
        [writes(2.5), poll('r0', 0.9), poll('r1', 0.9), poll('r2', 0.9), beats],
      ),
    },
    {
      short: 'Second group',
      chapter: 'technique',
      title: 'A different group gets every record too',
      body: [
        'The Analytics team wants every order too, for the sales dashboard. It deploys its consumer with a different <code>group.id</code>: <code>analytics</code>.',
        'A new group is a new, independent reader of the whole topic. Analytics is assigned all three partitions and keeps its own position on each. It runs a few records behind Billing, and neither group knows the other exists.',
      ],
      callout: { kind: 'tip', text: 'Nothing was copied and Checkout did not change. To the cluster, a group is little more than a set of positions.' },
      changes: ['+ Group analytics, one member, all 3 partitions', '+ Its own position on every partition', '~ Billing is unaffected'],
      metrics: { in: 5, cap: 6, lag: 0, members: 4 },
      scene: scene(
        {
          checkout,
          topic,
          ...parts(10, [[16, 16, 13], [16, 16, 14], [16, 16, 13]]),
          group,
          b1: member(1, 'P0'),
          b2: member(2, 'P1'),
          b3: member(3, 'P2'),
          b4: member(4, 'no partitions', { state: 'dim' }),
          coord,
          analyticsGroup,
          analytics,
        },
        { append, r0: read(0, 'b1'), r1: read(1, 'b2'), r2: read(2, 'b3'), hb, ra: toAnalytics },
        [writes(2.5), poll('r0', 0.9), poll('r1', 0.9), poll('r2', 0.9), beats, { path: ['ra'], rate: 2 }],
      ),
    },
    {
      short: 'Two models',
      chapter: 'insight',
      title: 'Queue inside, pub/sub across',
      body: [
        'Follow one record: offset 15 in P1.',
        'Inside the Billing group it goes to exactly one member, Billing 2. That is how a <b>queue</b> behaves: workers share the load, and each job is done once.',
        'Across groups it goes to every group: Billing and Analytics both read it. That is <b>publish/subscribe</b>: every subscriber sees the whole stream.',
      ],
      callout: { kind: 'insight', text: 'You do not pick one model per topic. The <code>group.id</code> decides: same id, share the work; different id, get every record yourself.' },
      changes: ['+ One record highlighted: P1, offset 15', '~ In group billing: read once, by Billing 2', '~ In group analytics: read once more'],
      metrics: { in: 5, cap: 6, lag: 0, members: 4 },
      scene: scene(
        {
          checkout,
          topic,
          ...parts(11, [[17, 17, 15], [17, 17, 16], [17, 17, 15]], { 1: { 15: 'hot' } }),
          group,
          b1: member(1, 'P0'),
          b2: member(2, 'P1 · read 15'),
          b3: member(3, 'P2'),
          b4: member(4, 'no partitions', { state: 'dim' }),
          coord,
          analyticsGroup,
          analytics: { ...analytics, sub: 'read 15 too' },
        },
        { append, r0: read(0, 'b1'), r1: read(1, 'b2'), r2: read(2, 'b3'), hb, ra: toAnalytics },
        [writes(2.5), poll('r0', 0.9), poll('r1', 0.9), poll('r2', 0.9), beats, { path: ['ra'], rate: 2 }],
      ),
    },
    {
      short: 'Member dies',
      chapter: 'problem',
      title: 'A member dies, its partition moves',
      body: [
        'Billing 3 crashes. Its heartbeats stop, and after a timeout the coordinator removes it from the group.',
        'P2 is assigned to another member: here Billing 4, the standby. Without a spare, Billing 1 or 2 would take it and own two partitions.',
        'Billing 4 continues where Billing 3 stopped. Analytics is a different group and notices nothing.',
      ],
      callout: { kind: 'warn', text: 'Until P2 has a new owner, nobody in the group reads it. The handover is called a <em>rebalance</em> and has a lesson of its own.' },
      changes: ['− Billing 3 crashed', '~ P2 moves to Billing 4', '~ Lag 0 → 2 on P2 while it had no reader'],
      metrics: { in: 5, cap: 6, lag: 2, members: 3 },
      scene: scene(
        {
          checkout,
          topic,
          ...parts(13, [[19, 19, 18], [19, 19, 18], [19, 17, 18]]),
          group,
          b1: member(1, 'P0'),
          b2: member(2, 'P1'),
          b3: member(3, 'crashed', { state: 'down' }),
          b4: member(4, 'P2 · took over'),
          coord,
          analyticsGroup,
          analytics,
        },
        { append, r0: read(0, 'b1'), r1: read(1, 'b2'), r2: read(2, 'b4'), hb, ra: toAnalytics },
        [writes(2.5), poll('r0', 0.9), poll('r1', 0.9), poll('r2', 1.3), beats, { path: ['ra'], rate: 2 }],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>A consumer runs a <b>poll loop</b>: it asks for records. Kafka never pushes.</li>
          <li>Consumers with the same <code>group.id</code> form a <b>group</b>. Each partition is read by exactly one member.</li>
          <li>Add members to go faster, up to the <b>number of partitions</b>. Extra members stand by.</li>
          <li>A broker acting as <b>group coordinator</b> tracks members by heartbeat. A dead member’s partitions go to the others.</li>
          <li>Groups are <b>independent</b>: each one gets every record. A queue inside a group, publish/subscribe across groups.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Offsets & Commits</b>. Billing 4 carried on where Billing 3 stopped. Where was that position kept?' },
      metrics: { in: 5, cap: 6, lag: 0, members: 4 },
      scene: scene(
        {
          checkout,
          topic,
          ...parts(14, [[20, 20, 20], [20, 20, 20], [20, 20, 20]]),
          group,
          b1: member(1, 'P0'),
          b2: member(2, 'P1'),
          b3: member(3, 'back · standby', { state: 'dim' }),
          b4: member(4, 'P2'),
          coord,
          analyticsGroup,
          analytics,
        },
        { append, r0: read(0, 'b1'), r1: read(1, 'b2'), r2: read(2, 'b4'), hb, ra: toAnalytics },
        [writes(2.5), poll('r0', 0.9), poll('r1', 0.9), poll('r2', 0.9), beats, { path: ['ra'], rate: 2 }],
      ),
    },
  ],
};
