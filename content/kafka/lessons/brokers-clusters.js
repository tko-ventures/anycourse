import { box, log, zone, panel, note, link, scene } from '../../../engine/kit.js';

// The cast: Checkout at top-left, Billing at top-right, brokers lined up below so
// writes travel along the upper bus and reads along the lower bus without crossing.
const checkout = (o = {}) => box(210, 52, 'Checkout', { icon: 'cart', tone: 'orange', sub: 'producer', ...o });
const billing = (o = {}) => box(590, 52, 'Billing', { icon: 'card', tone: 'green', sub: 'consumer', ...o });

const COL3 = [155, 400, 645];
const COL4 = [112, 304, 496, 688];
const ROW = [194, 260, 326];
const GRID = [196, 262, 328]; // from step 6: every broker holds P0, P1 and P2, always in these rows
const KEYS = ['AEAA', 'CDCD', 'BFBB'];

const broker = (n, x, y, w, h, sub, o = {}) => zone(x, y, w, h, `Broker ${n}`, { tone: 'slate', sub, ...o });
/** A broker of the replicated cluster (steps 6–10): same place and size in every step. */
const node = (n, x, sub, o = {}) => broker(n, x, 250, o.w ?? 198, 228, sub, o);
const part = (x, y, label, keys, o = {}) => log(x, y, label, { slots: 4, to: keys.length, keys, labelAt: 'top', ...o });

/** One replica of partition `p` in the broker column at `x`. Followers are faded, replicas on a dead broker are down. */
const replica = (x, p, role = 'follower', o = {}) =>
  part(x, GRID[p], `P${p} · ${role}`, KEYS[p], { ...(role === 'follower' ? { cells: { '0-3': 'dim' } } : role === 'down' ? { state: 'down' } : {}), ...o });
/**
 * Replication factor 3 on three brokers: all nine replicas. Ids: the replica that led at first is `p0`, `p1`, `p2`
 * (on brokers 1, 2, 3); the others are `p<partition>_<broker>`. `role` overrides the label of some: `{ p0_2: 'new leader' }`.
 */
const replicas = (cols, role = {}, over = {}) => {
  const out = {};
  for (let p = 0; p < 3; p++)
    for (let b = 0; b < 3; b++) {
      const id = p === b ? `p${p}` : `p${p}_${b + 1}`;
      out[id] = replica(cols[b], p, role[id] ?? (p === b ? 'leader' : 'follower'), over[id]);
    }
  return out;
};

// Links: writes drop from Checkout along y≈100, reads climb to Billing along y≈118.
const writeB = (id, shift = 0, o = {}) => link('checkout', id, { fromSide: 'b', toSide: 't', fromShift: shift, toShift: -18, mid: 0.36, ...o });
const readB = (id, shift = 0, o = {}) => link(id, 'billing', { fromSide: 't', toSide: 'b', fromShift: 18, toShift: shift, mid: 0.28, tone: 'green', ...o });
/** Checkout and Billing each talk to the leaders of P0, P1 and P2, on the brokers `ids`. */
const toLeaders = (ids = ['b1', 'b2', 'b3']) => ({
  w0: writeB(ids[0], -18),
  w1: writeB(ids[1], 0),
  w2: writeB(ids[2], 18),
  r0: readB(ids[0], -18),
  r1: readB(ids[1], 0),
  r2: readB(ids[2], 18),
});

const writes = (ids, rate = 1.6) => ({ paths: ids.map((id) => [id]), keys: ['A', 'B', 'C', 'D'], rate });
const reads = (ids, rate = 1.4) => ({ paths: ids.map((id) => [id]), keys: ['A', 'B', 'C', 'D'], rate });
const traffic = [writes(['w0', 'w1', 'w2'], 1.8), reads(['r0', 'r1', 'r2'], 1.8)];

export default {
  id: 'brokers-clusters',
  title: 'Brokers & Clusters',
  summary: 'Where partitions live across servers, how clients find leaders, and why clusters survive dead machines.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'brokers', label: 'Live brokers', better: 'higher' },
    { key: 'rf', label: 'Replication' },
    { key: 'online', label: 'Partitions online', better: 'higher' },
    { key: 'load', label: 'Busiest broker', unit: '%', better: 'lower' },
  ],
  legend: ['record', ['meta', 'metadata'], ['repl', 'replication']],
  goals: [
    { text: 'What a Kafka broker is, and why one broker hits a wall', step: 2 },
    { text: 'How a cluster spreads partitions across several brokers', step: 3 },
    { text: 'How bootstrap servers and metadata route clients straight to leaders', step: 4 },
    { text: 'Why replication factor 3 and rack awareness survive crashes', step: 7 },
    { text: 'What KRaft controllers manage, and what adding a broker does', step: 9 },
  ],
  quiz: [
    {
      q: 'Checkout’s <code>bootstrap.servers</code> lists only Broker 1. It has a record for P1, whose leader is Broker 2. What happens?',
      options: ['Broker 1 takes the record and forwards it to Broker 2', 'Checkout gets the cluster map from Broker 1, then connects to Broker 2', 'The write fails until Broker 2 is added to the list'],
      answer: 1,
      why: 'The bootstrap list is only for the first contact. Any broker returns the whole map, and the client then talks straight to each partition’s leader. Brokers do not forward records for clients.',
    },
    {
      q: '<code>orders</code> has replication factor 1, with one partition on each of three brokers. Broker 1 dies. What does the shop see?',
      options: ['All of orders is offline until Broker 1 returns', 'Brokers 2 and 3 take over P0 between them', 'Only P0 is offline; P1 and P2 keep working'],
      answer: 2,
      why: 'P1 and P2 never depended on Broker 1. P0’s only copy is on the dead machine, and taking a partition over needs a replica: exactly what replication factor 1 does not have.',
    },
    {
      q: 'Replication factor 3, and all three brokers stand in one rack. What can still take every copy of a partition offline at once?',
      options: ['The rack losing its power or its network switch', 'One of the three brokers crashing', 'A follower falling behind its leader'],
      answer: 0,
      why: 'Three replicas survive a dead server, but not the loss of something all three share. With <code>broker.rack</code> set, Kafka spreads a partition’s replicas over racks or zones.',
    },
    {
      q: 'Broker 4 joined a busy cluster an hour ago and is still at 0% load. Why?',
      options: ['It is still copying the existing data, which takes hours', 'Existing replicas stay where they are until someone reassigns them', 'Clients only learn about a new broker when they restart'],
      answer: 1,
      why: 'Kafka does not move existing partitions by itself. A new broker gets replicas of new topics, or of old ones through an explicit reassignment. Until it holds a partition, no client has a reason to talk to it.',
    },
  ],
  steps: [
    {
      short: 'One broker',
      chapter: 'setup',
      title: 'Partitions live on a broker',
      body: [
        'The last lesson split <code>orders</code> into partitions. Here it has three: <code>P0</code>, <code>P1</code> and <code>P2</code>. Each is a directory of files on a machine that runs a Kafka server. That server is a <span class="term">broker</span>.',
        'The shop has one broker, <code>Broker 1</code>. It stores all three partitions on its disk, takes Checkout’s writes and serves Billing’s reads.',
      ],
      callout: { kind: 'tip', text: 'Every broker has a numeric id, here <code>1</code>. On its disk, partition 0 of <code>orders</code> is a directory named <code>orders-0</code>.' },
      metrics: { brokers: 1, rf: 1, online: '3 / 3', load: 34 },
      scene: scene(
        {
          checkout: checkout(),
          billing: billing(),
          b1: broker(1, 400, 250, 230, 236, '34% load'),
          p0: part(400, ROW[0], 'P0', 'AEAA'),
          p1: part(400, ROW[1], 'P1', 'CDCD'),
          p2: part(400, ROW[2], 'P2', 'BFBB'),
        },
        { w0: writeB('b1'), r0: readB('b1') },
        [writes(['w0'], 0.9), reads(['r0'], 0.9)],
      ),
    },
    {
      short: 'Overloaded',
      chapter: 'problem',
      title: 'One machine is both ceiling and risk',
      body: [
        'Sale day. Every write and every read of <code>orders</code> goes through <code>Broker 1</code>’s disk and network card, and the broker is at 95% load. There is no room left to grow.',
        'One broker is also a single point of failure. While this machine is down, all three partitions are unreachable. If its disk dies, every order is gone.',
      ],
      callout: { kind: 'warn', text: 'Partitions let consumers work in parallel. They do not spread load or risk while they all sit on one machine.' },
      changes: ['~ Sale traffic pushes Broker 1 to 95%', '+ One failure would take all of orders offline'],
      metrics: { brokers: 1, rf: 1, online: '3 / 3', load: { v: 95, tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout(),
          billing: billing(),
          b1: broker(1, 400, 245, 230, 234, '95% load', { tone: 'red' }),
          p0: part(400, ROW[0] - 5, 'P0', 'AEAA'),
          p1: part(400, ROW[1] - 5, 'P1', 'CDCD'),
          p2: part(400, ROW[2] - 5, 'P2', 'BFBB'),
          risk: panel(400, 428, 'Broker 1 limits', ['! disk and network  95% busy', '! one machine: no spare copy']),
        },
        { w0: writeB('b1'), r0: readB('b1') },
        [writes(['w0'], 2.4), reads(['r0'], 2.4)],
      ),
    },
    {
      short: 'Cluster',
      chapter: 'solution',
      title: 'Spread partitions across a cluster',
      body: [
        'The shop adds two machines. Brokers that work together form a <span class="term">cluster</span>, here of three. The partitions are then reassigned: <code>P0</code> stays on <code>Broker 1</code>, <code>P1</code> moves to <code>Broker 2</code> and <code>P2</code> to <code>Broker 3</code>.',
        'Each broker now handles a third of the disk, CPU and network traffic. The busiest one drops from 95% to 32%.',
      ],
      callout: { kind: 'insight', text: 'A cluster grows by adding brokers, because each partition is an independent log that can live on any of them.' },
      changes: ['+ Broker 2 and Broker 3 join the cluster', '~ P1 is moved to Broker 2, P2 to Broker 3', '~ Busiest broker 95% → 32%'],
      metrics: { brokers: { v: 3, tone: 'good' }, rf: 1, online: '3 / 3', load: { v: 32, tone: 'good' } },
      scene: scene(
        {
          checkout: checkout(),
          billing: billing(),
          b1: broker(1, COL3[0], 248, 198, 224, '32% load'),
          b2: broker(2, COL3[1], 248, 198, 224, '32% load'),
          b3: broker(3, COL3[2], 248, 198, 224, '32% load'),
          p0: part(COL3[0], 212, 'P0', 'AEAA'),
          p1: part(COL3[1], 212, 'P1', 'CDCD'),
          p2: part(COL3[2], 212, 'P2', 'BFBB'),
        },
        toLeaders(),
        [writes(['w0', 'w1', 'w2'], 2), reads(['r0', 'r1', 'r2'], 2)],
      ),
    },
    {
      short: 'Metadata',
      chapter: 'technique',
      title: 'Clients ask any broker for the map',
      body: [
        'Checkout must find out that <code>P1</code> is on <code>Broker 2</code>, and no proxy sits in front of the cluster. So it connects to any address in its <code>bootstrap.servers</code> list, here <code>Broker 1</code>, and asks for the cluster <span class="term">metadata</span>.',
        'Any broker can answer: the list of all brokers, and for each partition the broker that serves it, its <span class="term">leader</span>. From then on Checkout and Billing talk straight to the leaders.',
      ],
      callout: { kind: 'tip', text: 'List two or three brokers in <code>bootstrap.servers</code>, so a client can still start when one of them is down.' },
      changes: ['+ Checkout asks Broker 1 for the cluster metadata', '+ Each partition has a leader: the broker clients talk to'],
      metrics: { brokers: 3, rf: 1, online: '3 / 3', load: 32 },
      scene: scene(
        {
          checkout: checkout(),
          billing: billing(),
          b1: broker(1, COL3[0], 248, 198, 224, '32% load'),
          b2: broker(2, COL3[1], 248, 198, 224, '32% load'),
          b3: broker(3, COL3[2], 248, 198, 224, '32% load'),
          p0: part(COL3[0], 212, 'P0 · leader', 'AEAA'),
          p1: part(COL3[1], 212, 'P1 · leader', 'CDCD'),
          p2: part(COL3[2], 212, 'P2 · leader', 'BFBB'),
          meta: panel(400, 430, 'Metadata returned to clients', ['> orders-0 → Broker 1', '> orders-1 → Broker 2', '> orders-2 → Broker 3', '# refreshed periodically or on error']),
        },
        {
          boot: link('checkout', 'b1', { fromSide: 'l', toSide: 't', toShift: -60, label: 'metadata', labelAt: 0.3, tone: 'amber' }),
          ...toLeaders(),
        },
        [{ path: ['boot'], kind: 'meta', bounce: true, back: 'meta', rate: 0.7 }, writes(['w0', 'w1', 'w2'], 1.8), reads(['r0', 'r1', 'r2'], 1.8)],
      ),
    },
    {
      short: 'Broker crash',
      chapter: 'problem',
      title: 'A dead broker takes its partitions down',
      body: [
        '<code>Broker 1</code> crashes. <code>orders</code> keeps one copy of each partition: a <span class="term">replication factor</span> of 1. The only copy of <code>P0</code> was on that machine.',
        '<code>P1</code> and <code>P2</code> carry on with Brokers 2 and 3, so two thirds of the orders still go through. Every write and read for <code>P0</code> fails until <code>Broker 1</code> is back.',
      ],
      callout: { kind: 'warn', text: 'Spreading partitions over brokers limits the damage. Only a second copy on another broker keeps a partition online when its broker dies.' },
      changes: ['− Broker 1 crashes', '− P0 offline: its only copy was there', '~ Partitions online 3/3 → 2/3'],
      metrics: { brokers: { v: 2, tone: 'bad' }, rf: 1, online: { v: '2 / 3', tone: 'bad' }, load: 32 },
      scene: scene(
        {
          checkout: checkout(),
          billing: billing(),
          b1: broker(1, COL3[0], 248, 198, 224, 'offline', { state: 'down' }),
          b2: broker(2, COL3[1], 248, 198, 224, '32% load'),
          b3: broker(3, COL3[2], 248, 198, 224, '32% load'),
          p0: part(COL3[0], 212, 'P0 · offline', 'AEAA', { state: 'down' }),
          p1: part(COL3[1], 212, 'P1 · leader', 'CDCD'),
          p2: part(COL3[2], 212, 'P2 · leader', 'BFBB'),
          cap: note(400, 400, 'writes and reads for P0 fail · P1 and P2 carry on', { tone: 'red' }),
        },
        { ...toLeaders(), w0: writeB('b1', -18, { style: 'fail' }), r0: readB('b1', -18, { style: 'fail' }) },
        [writes(['w0', 'w1', 'w2'], 1.8), reads(['r1', 'r2'], 1.2)],
      ),
    },
    {
      short: 'Replication',
      chapter: 'solution',
      title: 'Replication factor 3: leaders and followers',
      body: [
        '<code>Broker 1</code> is back, and the shop raises <code>orders</code> to replication factor 3. Every partition now has three copies, called <span class="term">replicas</span>: one on each broker.',
        'One replica is the leader, as before. The other two are <span class="term">followers</span>. They copy every new record from the leader and otherwise stay in the background. Clients still talk only to leaders.',
      ],
      callout: { kind: 'tip', text: 'Every broker leads some partitions and follows others. How followers keep up, and what happens when they do not, is a later lesson: <em>Replication & the ISR</em>.' },
      changes: ['+ Each partition: 1 leader + 2 followers', '~ Replication factor 1 → 3', '+ Followers copy from the leader (drawn for P1)'],
      metrics: { brokers: { v: 3, tone: 'good' }, rf: { v: 3, tone: 'good' }, online: { v: '3 / 3', tone: 'good' }, load: 36 },
      scene: scene(
        {
          checkout: checkout(),
          billing: billing(),
          b1: node(1, COL3[0], '36% load'),
          b2: node(2, COL3[1], '36% load'),
          b3: node(3, COL3[2], '36% load'),
          ...replicas(COL3),
          cap: note(400, 400, 'replication is drawn for P1 only · P0 and P2 are copied the same way'),
        },
        {
          ...toLeaders(),
          rep1: link('p1', 'p1_1', { fromSide: 'l', toSide: 'r', tone: 'teal' }),
          rep3: link('p1', 'p1_3', { fromSide: 'r', toSide: 'l', tone: 'teal' }),
        },
        [...traffic, { path: ['rep1'], kind: 'repl', keys: ['C', 'D'], rate: 0.9 }, { path: ['rep3'], kind: 'repl', keys: ['C', 'D'], rate: 0.9 }],
      ),
    },
    {
      short: 'Rack aware',
      chapter: 'technique',
      title: 'Spread replicas across racks and zones',
      body: [
        'A whole zone of the data centre loses power: <code>az-a</code>, and <code>Broker 1</code> with it. This time nothing goes offline. <code>Broker 2</code> has a full copy of <code>P0</code> and takes over as its leader.',
        'It works because the brokers stand in different zones. <code>broker.rack</code> tells Kafka where each broker is, and Kafka spreads a partition’s replicas over as many racks as it can: <span class="term">rack awareness</span>.',
      ],
      callout: { kind: 'insight', text: 'Replicas protect against losing a server. Replicas in different racks or zones protect against losing a whole rack or zone.' },
      changes: ['+ broker.rack: B1 az-a, B2 az-b, B3 az-c', '− Zone az-a loses power: Broker 1 down', '~ Broker 2’s copy of P0 is the new leader: 3/3 online'],
      metrics: { brokers: { v: 2, tone: 'bad' }, rf: 3, online: { v: '3 / 3', tone: 'good' }, load: 54 },
      scene: scene(
        {
          checkout: checkout(),
          billing: billing(),
          b1: node(1, COL3[0], 'broker.rack=az-a', { state: 'down' }),
          b2: node(2, COL3[1], 'broker.rack=az-b'),
          b3: node(3, COL3[2], 'broker.rack=az-c'),
          ...replicas(COL3, { p0: 'down', p1_1: 'down', p2_1: 'down', p0_2: 'new leader' }, { p0_2: { cells: { '0-3': 'hot' } } }),
          cap: note(400, 400, 'az-a is dark · every partition still has two live replicas'),
        },
        {
          w0: writeB('b2', -14),
          w1: writeB('b2', 0, { fromShift: 4, toShift: 2 }),
          w2: writeB('b3', 18),
          r0: readB('b2', -14),
          r1: readB('b2', 0, { fromShift: -2, toShift: 4 }),
          r2: readB('b3', 18),
        },
        traffic,
      ),
    },
    {
      short: 'KRaft',
      chapter: 'technique',
      title: 'The controllers decide who leads',
      body: [
        'Something noticed that <code>Broker 1</code> was gone and chose <code>Broker 2</code> to lead <code>P0</code>. That is the job of the <span class="term">controllers</span>: a few Kafka servers that keep the cluster’s metadata. The design is called <span class="term">KRaft</span>. Older Kafka needed a separate system, ZooKeeper.',
        'One controller is active. Each broker reports to it every 2 seconds. After 9 seconds of silence it picks new leaders from the remaining replicas and tells the other brokers.',
      ],
      callout: { kind: 'tip', text: 'Production clusters run three controllers, sometimes five, so that losing one does not stop this work. A later lesson, <em>KRaft & the Controller</em>, looks inside.' },
      changes: ['~ az-a and Broker 1 are back; Broker 1 leads P0 again', '+ The controllers: they watch the brokers and pick leaders'],
      metrics: { brokers: 3, rf: 3, online: '3 / 3', load: 36 },
      scene: scene(
        {
          checkout: checkout(),
          billing: billing(),
          b1: node(1, COL3[0], '36% load'),
          b2: node(2, COL3[1], '36% load'),
          b3: node(3, COL3[2], '36% load'),
          ...replicas(COL3),
          ctrl: box(400, 442, 'Controllers', { icon: 'controller', tone: 'amber', sub: 'KRaft · 3 servers, 1 active', w: 230 }),
        },
        {
          ...toLeaders(),
          m1: link('ctrl', 'b1', { fromSide: 'l', toSide: 'b', tone: 'amber', label: 'metadata', labelAt: 0.4 }),
          m2: link('ctrl', 'b2', { fromSide: 't', toSide: 'b', tone: 'amber' }),
          m3: link('ctrl', 'b3', { fromSide: 'r', toSide: 'b', tone: 'amber', label: 'metadata', labelAt: 0.4 }),
        },
        [...traffic, { paths: [['m1'], ['m2'], ['m3']], kind: 'meta', rate: 1.4 }],
      ),
    },
    {
      short: 'Scale out',
      chapter: 'tradeoff',
      title: 'Adding Broker 4 does not move old data',
      body: [
        'Traffic keeps climbing, so the shop adds <code>Broker 4</code>. It joins the cluster and sits at 0% load: it holds no partition, so no client talks to it.',
        'Kafka never moves existing replicas by itself. New topics will use <code>Broker 4</code> too. To give it part of <code>orders</code> you run a <span class="term">partition reassignment</span>, which copies whole replicas over the network.',
      ],
      callout: { kind: 'warn', text: 'A reassignment competes with live traffic for disk and network. It can be throttled, and tools such as Cruise Control plan the moves for you.' },
      changes: ['+ Broker 4 joins the cluster, empty', '~ All replicas of orders stay on Brokers 1–3'],
      metrics: { brokers: 4, rf: 3, online: '3 / 3', load: 36 },
      scene: scene(
        {
          checkout: checkout(),
          billing: billing(),
          b1: node(1, COL4[0], '36% load', { w: 172 }),
          b2: node(2, COL4[1], '36% load', { w: 172 }),
          b3: node(3, COL4[2], '36% load', { w: 172 }),
          b4: node(4, COL4[3], '0% load', { w: 172, tone: 'amber' }),
          ...replicas(COL4),
        },
        toLeaders(),
        traffic,
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>A <b>broker</b> is a Kafka server that stores partitions on its disk. A <b>cluster</b> is several brokers sharing the partitions and the load.</li>
          <li>A client asks any broker in <code>bootstrap.servers</code> for <b>metadata</b>, then reads and writes at each partition’s <b>leader</b>.</li>
          <li><b>Replication factor 3</b>: one leader and two followers, on different brokers. <code>broker.rack</code> spreads them over racks or zones.</li>
          <li>The <b>controllers</b> (KRaft) watch which brokers are alive and choose the leaders.</li>
          <li>A new broker starts empty. Existing partitions move only through an explicit <b>reassignment</b>.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>The Producer Path</b>. Checkout knows which broker leads each partition. Now follow one record from <code>send()</code>, through batching, to that leader.' },
      changes: ['~ A reassignment moves P2’s follower from Broker 1 to Broker 4'],
      metrics: { brokers: 4, rf: 3, online: '3 / 3', load: 36 },
      scene: scene(
        {
          checkout: checkout(),
          billing: billing(),
          b1: node(1, COL4[0], 'rack az-a', { w: 172 }),
          b2: node(2, COL4[1], 'rack az-b', { w: 172 }),
          b3: node(3, COL4[2], 'rack az-c', { w: 172 }),
          b4: node(4, COL4[3], 'rack az-a', { w: 172 }),
          ...replicas(COL4),
          p2_1: replica(COL4[3], 2),
        },
        toLeaders(),
        traffic,
      ),
    },
  ],
};
