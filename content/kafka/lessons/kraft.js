import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Left: KRaft quorum (3 controllers + replicated __cluster_metadata log).
// Right: 3 brokers pulling metadata as observers and sending heartbeats.
// Cell letters in the log: R register broker, T topic, P partition, I ISR change,
// L leader change (new controller epoch), F fence broker, U unfence broker.
const CY = [104, 200, 296];
const ctrl = (n, sub, o = {}) => box(112, CY[n - 1], `Controller ${n}`, { icon: 'controller', tone: 'amber', sub, w: 152, ...o });
const broker = (n, sub, o = {}) => box(672, CY[n - 1], `Broker ${n}`, { icon: 'broker', tone: 'slate', sub, w: 166, ...o });
const quorum = (sub = '3 voters', o = {}) => zone(238, 196, 424, 320, 'KRaft quorum', { tone: 'amber', sub, ...o });
const mlog = (from, to, sub, o = {}) =>
  log(340, 200, '__cluster_metadata', { slots: 5, labelAt: 'top', from, to, sub, ...o });
const info = (title, lines, o = {}) => panel(400, 428, title, lines, o);

// Standard KRaft wiring: active controller (a) appends to mlog, standbys replicate, brokers fetch.
const replLinks = (active, down = []) => {
  const links = {};
  for (const n of [1, 2, 3]) {
    if (down.includes(n)) continue;
    links[`m${n}`] =
      n === active
        ? link(`c${n}`, 'mlog', { label: 'append', tone: 'amber', labelAt: 0.45 })
        : link('mlog', `c${n}`, { fromSide: 'l', toSide: 'r', tone: 'teal', label: 'replicate', labelAt: 0.55 });
  }
  return links;
};

const fetchLinks = (opts = {}) => ({
  fb1: link('mlog', 'b1', { fromSide: 'r', toSide: 'l', mid: 0.35, tone: 'blue', ...opts.b1 }),
  fb2: link('mlog', 'b2', { fromSide: 'r', toSide: 'l', mid: 0.5, tone: 'blue', label: 'fetch metadata', labelAt: 0.55, ...opts.b2 }),
  fb3: link('mlog', 'b3', { fromSide: 'r', toSide: 'l', mid: 0.35, tone: 'blue', ...opts.b3 }),
});

const fetchFlows = (active, standbys = [2, 3], brokers = [1, 2, 3]) => [
  { path: [`m${active}`], kind: 'meta', rate: 0.6 },
  ...standbys.map((n) => ({ path: [`m${n}`], kind: 'repl', rate: 0.7 })),
  ...brokers.map((n) => ({ path: [`-fb${n}`], kind: 'fetch', bounce: true, back: 'meta', rate: 0.55 })),
];

export default {
  id: 'kraft',
  title: 'KRaft & the Controller',
  summary: 'Who keeps the cluster’s map of topics, leaders and ISRs, and how: a small quorum and one more log.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'controllers', label: 'Controllers up', better: 'higher' },
    { key: 'brokers', label: 'Brokers up', better: 'higher' },
    { key: 'offset', label: 'Metadata log end' },
    { key: 'writes', label: 'Metadata changes' },
  ],
  legend: ['meta', ['repl', 'quorum replicate'], ['fetch', 'metadata fetch'], ['beat', 'broker heartbeat'], ['fail', 'blocked / lost']],
  goals: [
    { text: 'What cluster metadata is, and why every broker must agree on it', step: 1 },
    { text: 'Why ZooKeeper was replaced', step: 2 },
    { text: 'How the controller quorum and __cluster_metadata work', step: 4 },
    { text: 'How brokers keep up, as observers of the same log', step: 5 },
    { text: 'Snapshots, fencing, and what stops when the quorum is lost', step: 9 },
  ],
  quiz: [
    {
      q: 'The quorum has three controllers and Controller 3 is restarting. Someone creates a new topic. What happens?',
      options: ['The request waits until all three controllers are up', 'The topic is created: 2 of 3 controllers can commit it', 'Brokers create it now and the controllers record it later'],
      answer: 1,
      why: 'A metadata record is committed once a majority of the controllers has it. Two of three is a majority, so one slow or restarting controller blocks nothing.',
    },
    {
      q: 'Checkout asks Broker 2 who leads <code>orders-0</code>. Where does the answer come from?',
      options: ['Broker 2’s own in-memory copy, built from the metadata log', 'The active controller, which Broker 2 asks each time', 'The other brokers, which agree on the leader by vote'],
      answer: 0,
      why: 'Every broker fetches <code>__cluster_metadata</code> as an observer and applies it to a copy in memory. Clients are answered from that copy; the controller is not in the request path.',
    },
    {
      q: 'Two of the three controllers are down. What still works?',
      options: ['Everything: the last controller decides alone', 'Nothing: brokers stop serving without a quorum', 'Produce and fetch on current leaders, but no changes'],
      answer: 2,
      why: 'One of three is not a majority, so no metadata record can be committed: no new topics, no leader elections, no ISR changes. Brokers keep serving from the metadata they already have.',
    },
    {
      q: 'Broker 3 freezes for 12 seconds in a long pause and then carries on. What does it find?',
      options: ['Nothing changed: it still leads its partitions', 'It was fenced: other brokers lead, and it follows', 'It was removed and must be added to the cluster again'],
      answer: 1,
      why: 'After <code>broker.session.timeout.ms</code> (9 s) without a heartbeat the controller fenced it and moved its leaderships. The broker reads that from the metadata log, catches up, and rejoins the ISRs as a follower.',
    },
  ],
  steps: [
    {
      short: 'One truth',
      chapter: 'setup',
      title: 'A cluster needs one shared map',
      body: [
        'Three brokers serve the shop’s topics. All of them need the same answers: which topics exist, who leads <code>orders-0</code>, which replicas are in its ISR. These answers are the <span class="term">cluster metadata</span>.',
        'If two brokers disagreed about the leader of <code>orders-0</code>, both might accept writes and the log would split in two. Keeping one agreed copy of the metadata is the job of the <span class="term">controller</span>.',
      ],
      callout: { kind: 'insight', text: 'Metadata is tiny next to the order traffic. But every produce and every fetch depends on all brokers agreeing on it.' },
      metrics: { controllers: 1, brokers: 3, offset: null, writes: 'ok' },
      scene: scene(
        {
          c1: box(130, 200, 'Controller', { icon: 'controller', tone: 'amber', sub: 'keeps the map', w: 152 }),
          b1: broker(1, 'orders-0 · leader'),
          b2: broker(2, 'orders-0 · follower'),
          b3: broker(3, 'orders-0 · follower'),
          info: info('Cluster metadata', ['topics     orders (3 parts), payments', 'leader     orders-0 → Broker 1', 'isr        orders-0 → [1, 2, 3]', 'brokers    1, 2, 3 registered']),
        },
        {
          cb1: link('c1', 'b1', { mid: 0.45, tone: 'amber' }),
          cb2: link('c1', 'b2', { tone: 'amber', label: 'cluster map' }),
          cb3: link('c1', 'b3', { mid: 0.45, tone: 'amber' }),
        },
        [{ paths: [['cb1'], ['cb2'], ['cb3']], kind: 'meta', rate: 0.9 }],
      ),
    },
    {
      short: 'ZooKeeper',
      chapter: 'problem',
      title: 'Before KRaft: the metadata lived in ZooKeeper',
      body: [
        'For most of Kafka’s history the metadata lived outside Kafka, in a separate system called ZooKeeper. One of the brokers acted as controller. Running Kafka meant running, securing and monitoring two distributed systems.',
        'It was slow, too. When the controller broker crashed, its replacement first had to read every topic and partition back from ZooKeeper. On a big cluster that took minutes, and no leader could be elected meanwhile.',
      ],
      callout: { kind: 'tip', text: 'KRaft has been production-ready since Kafka 3.3. Kafka 4.0 removed ZooKeeper completely, so every cluster now runs in KRaft mode.' },
      changes: ['+ ZooKeeper: a separate system that holds the metadata', '− The controller broker crashed', '~ Its replacement reloads everything from ZooKeeper'],
      metrics: { controllers: 1, brokers: 3, offset: null, writes: { v: 'reloading', tone: 'bad' } },
      scene: scene(
        {
          zk: box(130, 128, 'ZooKeeper', { icon: 'db', tone: 'violet', sub: 'holds the metadata', w: 168 }),
          c1: box(130, 268, 'Controller', { icon: 'controller', tone: 'amber', sub: 'new · reloading…', state: 'hot', w: 168, tags: [tag('takes minutes', 'red')] }),
          b1: broker(1, 'waiting for map'),
          b2: broker(2, 'waiting for map'),
          b3: broker(3, 'waiting for map'),
          info: info('Why ZooKeeper was removed', ['! two systems to run and secure', '! a new controller reloads everything', '! no leader elections meanwhile', '# removed in Apache Kafka 4.0']),
        },
        {
          zk_c: link('zk', 'c1', { label: 'slow reload', style: 'fail' }),
          cb1: link('c1', 'b1', { style: 'off' }),
          cb2: link('c1', 'b2', { style: 'off' }),
          cb3: link('c1', 'b3', { style: 'off' }),
        },
        [{ path: ['zk_c'], kind: 'fail', rate: 0.9 }],
      ),
    },
    {
      short: 'KRaft log',
      chapter: 'solution',
      title: 'KRaft puts the metadata in a Kafka log',
      body: [
        '<span class="term">KRaft</span> (Kafka Raft) needs no outside system. A small group of controller nodes, usually three, keeps the metadata inside Kafka. This group is the <span class="term">quorum</span>.',
        'Every change is a record in one internal log, <code>__cluster_metadata</code>: a broker registers, a topic is created, a leader changes. Replaying the log gives the cluster’s current state.',
      ],
      callout: { kind: 'insight', text: 'Kafka solved its own metadata problem with the idea it uses for orders: an append-only, replicated log.' },
      changes: ['− ZooKeeper is gone', '+ A quorum of 3 controllers', '+ The internal log __cluster_metadata'],
      metrics: { controllers: 3, brokers: 3, offset: 3, writes: { v: 'ok', tone: 'good' } },
      scene: scene(
        {
          quorum: quorum('3 controllers'),
          c1: ctrl(1, 'active'),
          c2: ctrl(2, 'standby', { tone: 'slate' }),
          c3: ctrl(3, 'standby', { tone: 'slate' }),
          mlog: mlog(0, 3, 'the metadata log', { keys: ['R', 'T', 'P'] }),
          b1: broker(1, 'metadata @ 3'),
          b2: broker(2, 'metadata @ 3'),
          b3: broker(3, 'metadata @ 3'),
          info: info('Inside __cluster_metadata', ['0  R  RegisterBrokerRecord', '1  T  TopicRecord (orders)', '2  P  PartitionRecord (orders-0)']),
        },
        { ...replLinks(1), ...fetchLinks() },
        fetchFlows(1),
      ),
    },
    {
      short: 'Majority',
      chapter: 'technique',
      title: 'One controller writes, a majority commits',
      body: [
        'The controllers elect one of themselves as the <span class="term">active controller</span>, using the Raft protocol. Only it appends to the metadata log. The other two are standbys that copy every record.',
        'A record is committed once a majority, 2 of 3, has stored it. From then on it survives the loss of any one controller. Offsets 3 and 4, a new topic and an ISR change, are now committed.',
      ],
      callout: { kind: 'tip', text: 'Because a majority is enough, one slow or restarting standby does not block metadata changes.' },
      changes: ['+ Offsets 3 and 4: a new topic and an ISR change', '~ 2 of 3 controllers have them: committed'],
      metrics: { controllers: 3, brokers: 3, offset: 5, writes: 'ok' },
      scene: scene(
        {
          quorum: quorum('3 controllers · majority = 2'),
          c1: ctrl(1, 'active', { tags: [tag('appends 3, 4', 'amber')] }),
          c2: ctrl(2, 'standby · at 5', { tone: 'slate', tags: [tag('has 3, 4', 'green')] }),
          c3: ctrl(3, 'standby · at 5', { tone: 'slate', tags: [tag('has 3, 4', 'green')] }),
          mlog: mlog(0, 5, 'committed up to offset 4', { keys: ['R', 'T', 'P', 'T', 'I'], cells: { '3-4': 'hot' }, marks: [mark(5, 'commit', 'green', 'bottom')] }),
          b1: broker(1, 'metadata @ 5'),
          b2: broker(2, 'metadata @ 5'),
          b3: broker(3, 'metadata @ 5'),
          info: info('Majority commit', ['+ Controller 1 appends offsets 3, 4', '+ Controllers 2 and 3 copy them', '> on 2 of 3 controllers → committed']),
        },
        { ...replLinks(1), ...fetchLinks() },
        fetchFlows(1),
      ),
    },
    {
      short: 'Observers',
      chapter: 'technique',
      title: 'Brokers read the metadata log too',
      body: [
        'Brokers follow the same log. Each one fetches new records from the active controller and applies them to a copy of the metadata in its memory. Brokers are <span class="term">observers</span>: they read the log but have no vote.',
        'When Checkout asks who leads <code>orders-0</code>, a broker answers from its copy. The controller is not involved.',
      ],
      callout: { kind: 'tip', text: 'Every broker applies the same records in the same order, so all the copies end up identical.' },
      changes: ['+ Each broker keeps the metadata in memory', '~ Brokers fetch the log as observers, without a vote'],
      metrics: { controllers: 3, brokers: 3, offset: 5, writes: 'ok' },
      scene: scene(
        {
          quorum: quorum('3 voters'),
          c1: ctrl(1, 'active'),
          c2: ctrl(2, 'standby · at 5', { tone: 'slate' }),
          c3: ctrl(3, 'standby · at 5', { tone: 'slate' }),
          mlog: mlog(0, 5, 'committed up to offset 4', { keys: ['R', 'T', 'P', 'T', 'I'] }),
          b1: broker(1, 'cache @ 5', { tags: [tag('observer', 'blue')] }),
          b2: broker(2, 'cache @ 5', { tags: [tag('observer', 'blue')] }),
          b3: broker(3, 'cache @ 5', { tags: [tag('observer', 'blue')] }),
          info: info('Broker 2: metadata in memory', ['orders-0    leader=1  isr=[1,2,3]', 'payments-0  leader=2  isr=[2,3,1]', '# answers clients without the controller']),
        },
        { ...replLinks(1), ...fetchLinks() },
        fetchFlows(1),
      ),
    },
    {
      short: 'Failover',
      chapter: 'solution',
      title: 'A standby takes over without a reload',
      body: [
        'Controller 1 loses power. Controllers 2 and 3 stop getting answers to their fetches. After 2 seconds (<code>controller.quorum.fetch.timeout.ms</code>) they hold an election, and Controller 2 wins.',
        'It already has the whole log and the state in memory, so it starts work at once. Each election begins a new <span class="term">epoch</span>, a number that marks older leaders as out of date. Brokers fetch from the new active controller.',
      ],
      callout: { kind: 'insight', text: 'A new controller used to mean minutes of reloading. Now it means one election among nodes that are already up to date.' },
      changes: ['− Controller 1 down', '~ Controller 2 elected active: epoch 2', '+ Offset 5: the leader change, written by Controller 2'],
      metrics: { controllers: { v: 2, tone: 'warn' }, brokers: 3, offset: 6, writes: { v: 'ok', tone: 'good' } },
      scene: scene(
        {
          quorum: quorum('2 of 3 up · still a majority'),
          c1: ctrl(1, 'crashed', { tone: 'slate', state: 'down' }),
          c2: ctrl(2, 'active', { tags: [tag('epoch 2', 'green')] }),
          c3: ctrl(3, 'standby · at 6', { tone: 'slate' }),
          mlog: mlog(1, 6, 'epoch 2 starts at 5', { keys: ['T', 'P', 'T', 'I', 'L'], cells: { 5: 'hot' } }),
          b1: broker(1, 'cache @ 6'),
          b2: broker(2, 'cache @ 6'),
          b3: broker(3, 'cache @ 6'),
          info: info('Controller failover', ['! Controller 1 lost', '+ 2 s without an answer → election', '+ Controller 2 active, epoch 2', '# its state was already in memory']),
        },
        { ...replLinks(2, [1]), ...fetchLinks() },
        fetchFlows(2, [3]),
      ),
    },
    {
      short: 'Snapshots',
      chapter: 'technique',
      title: 'Snapshots keep the log short',
      body: [
        'Over months the log collects millions of records, most of them long out of date. Replaying them all at every restart would take longer and longer.',
        'So each node regularly writes a <span class="term">snapshot</span>: the complete metadata as of one offset. By default that happens after 20 MiB of new records, or after an hour. Older records can then be deleted. A restart loads the latest snapshot and only the records after it.',
      ],
      callout: { kind: 'tip', text: 'A snapshot does for the metadata log what compaction does for <code>profiles</code>: it keeps the current state and drops the history.' },
      changes: ['+ Controller 1 is back, as a standby', '+ Snapshot of the state at offset 10', '− Records 0–9 deleted from the log'],
      metrics: { controllers: 3, brokers: 3, offset: 14, writes: 'ok' },
      scene: scene(
        {
          quorum: quorum('3 voters'),
          c1: ctrl(1, 'standby · at 14', { tone: 'slate' }),
          c2: ctrl(2, 'active', { tags: [tag('epoch 2', 'amber')] }),
          c3: ctrl(3, 'standby · at 14', { tone: 'slate' }),
          mlog: mlog(10, 14, 'snapshot, then the log', { keys: ['I', 'T', 'P', 'I'], marks: [mark(10, 'snapshot', 'violet', 'bottom')] }),
          b1: broker(1, 'cache @ 14'),
          b2: broker(2, 'cache @ 14'),
          b3: broker(3, 'cache @ 14'),
          info: info('Snapshots (defaults)', ['# after 20 MiB of new records', '# or after 1 hour', '> state at offset 10 + records 10–13', '− records 0–9 deleted']),
        },
        { ...replLinks(2), ...fetchLinks() },
        fetchFlows(2, [1, 3]),
      ),
    },
    {
      short: 'Fencing',
      chapter: 'technique',
      title: 'Broker heartbeats and fencing',
      body: [
        'The active controller also tracks which brokers are alive. Each broker sends it a heartbeat every 2 seconds (<code>broker.heartbeat.interval.ms</code>).',
        'Broker 3 freezes for 10 seconds, longer than <code>broker.session.timeout.ms</code>, 9 seconds. Controller 2 fences it: records in the metadata log take Broker 3 out of every ISR and move its leaderships. When it wakes up, it reads them and rejoins as a follower.',
      ],
      callout: { kind: 'warn', text: 'Fencing is what makes the failover in <em>Leader Election & Failover</em> safe. A frozen broker that wakes up late finds that it has been replaced.' },
      changes: ['+ Brokers send a heartbeat every 2 s', '− Broker 3 silent for more than 9 s: fenced', '+ Offset 14: Broker 3 fenced, ISRs and leaders updated'],
      metrics: { controllers: 3, brokers: { v: 2, tone: 'warn' }, offset: 15, writes: 'ok' },
      scene: scene(
        {
          quorum: quorum('3 voters'),
          c1: ctrl(1, 'standby · at 15', { tone: 'slate' }),
          c2: ctrl(2, 'active', { tags: [tag('epoch 2', 'amber')] }),
          c3: ctrl(3, 'standby · at 15', { tone: 'slate' }),
          mlog: mlog(10, 15, 'offset 14: fence Broker 3', { keys: ['I', 'T', 'P', 'I', 'F'], cells: { 14: 'hot' } }),
          b1: broker(1, 'heartbeat 2 s', { tags: [tag('in ISR', 'green')] }),
          b2: broker(2, 'heartbeat 2 s', { tags: [tag('in ISR', 'green')] }),
          b3: broker(3, 'silent > 9 s', { state: 'down', tags: [tag('fenced', 'red')] }),
          info: info('Broker liveness (defaults)', ['> broker.heartbeat.interval.ms = 2000', '> broker.session.timeout.ms   = 9000', '! Broker 3 silent > 9 s → fenced']),
        },
        {
          ...replLinks(2),
          hb1: link('b1', 'quorum', { fromSide: 'l', toSide: 'r', toShift: -92, tone: 'teal', label: 'heartbeat 2 s' }),
          hb2: link('b2', 'quorum', { fromSide: 'l', toSide: 'r', toShift: 4, tone: 'teal' }),
          hb3: link('b3', 'quorum', { fromSide: 'l', toSide: 'r', toShift: 100, style: 'fail' }),
        },
        [
          { path: ['m2'], kind: 'meta', rate: 0.6 },
          { path: ['m1'], kind: 'repl', rate: 0.6 },
          { path: ['m3'], kind: 'repl', rate: 0.6 },
          { path: ['hb1'], kind: 'beat', rate: 0.9 },
          { path: ['hb2'], kind: 'beat', rate: 0.9 },
          { path: ['hb3'], kind: 'fail', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Quorum loss',
      chapter: 'tradeoff',
      title: 'Without a majority, the metadata is frozen',
      body: [
        'Broker 3 is back. Then controllers 1 and 3 both go down. Controller 2 is alone, and 1 of 3 is not a majority: nothing new can be committed. Within seconds it steps down as active controller.',
        'All metadata changes stop: no new topics, no leader elections, no ISR changes. The brokers keep their copy of the metadata, so producing and consuming on current leaders carries on. But if a broker dies now, nobody moves its leaderships, and <code>acks=all</code> writes wait for it, because it cannot be dropped from the ISR.',
      ],
      callout: { kind: 'tip', text: 'Three controllers survive one failure, five survive two. Use an odd number: a fourth controller costs more and still survives only one.' },
      changes: ['+ Broker 3 is back: offset 15 unfences it', '− Controllers 1 and 3 down: 1 of 3 left', '~ Controller 2 steps down: no active controller', '− Metadata changes frozen until a majority returns'],
      metrics: { controllers: { v: 1, tone: 'bad' }, brokers: 3, offset: 16, writes: { v: 'frozen', tone: 'bad' } },
      scene: scene(
        {
          quorum: quorum('1 of 3 up · no majority', { state: 'down' }),
          c1: ctrl(1, 'down', { tone: 'slate', state: 'down' }),
          c2: ctrl(2, 'stepped down', { tone: 'slate', tags: [tag('1 of 3 · no majority', 'red')] }),
          c3: ctrl(3, 'down', { tone: 'slate', state: 'down' }),
          mlog: mlog(11, 16, 'frozen at 16', { keys: ['T', 'P', 'I', 'F', 'U'], state: 'dim' }),
          b1: broker(1, 'cache @ 16', { tags: [tag('still serving', 'green')] }),
          b2: broker(2, 'cache @ 16', { tags: [tag('still serving', 'green')] }),
          b3: broker(3, 'cache @ 16', { tags: [tag('still serving', 'green')] }),
          info: info('How many controllers', ['  3 controllers → survive 1 failure', '  5 controllers → survive 2 failures', '! 1 of 3 up → metadata frozen', '+ brokers keep serving current leaders']),
        },
        {
          m2: link('c2', 'mlog', { style: 'fail' }),
          ...fetchLinks({ b1: { style: 'off' }, b2: { style: 'off', label: 'nothing new' }, b3: { style: 'off' } }),
        },
        [{ path: ['m2'], kind: 'fail', rate: 0.7 }],
      ),
    },
    {
      short: 'Roles',
      chapter: 'insight',
      title: 'Dedicated controllers or combined nodes',
      body: [
        'Each node gets its role from <code>process.roles</code>. A small or test cluster can run three nodes with <code>broker,controller</code>. Each node is then both, which saves machines.',
        'Production clusters keep the roles apart: three or five small <code>controller</code> nodes, and separate <code>broker</code> nodes. Heavy client traffic or a full broker disk then cannot slow the quorum down.',
      ],
      callout: { kind: 'tip', text: 'Nodes find the controllers through <code>controller.quorum.bootstrap.servers</code>. A cluster with a fixed list of controllers sets <code>controller.quorum.voters</code> on every node instead.' },
      changes: ['+ Controllers 1 and 3 are back: a majority again', '+ Offset 16: a new election, epoch 3', '~ This cluster’s roles: dedicated controllers, separate brokers'],
      metrics: { controllers: 3, brokers: 3, offset: 17, writes: { v: 'ok', tone: 'good' } },
      scene: scene(
        {
          quorum: quorum('process.roles = controller'),
          c1: ctrl(1, 'standby · at 17', { tone: 'slate' }),
          c2: ctrl(2, 'active', { tags: [tag('epoch 3', 'green')] }),
          c3: ctrl(3, 'standby · at 17', { tone: 'slate' }),
          mlog: mlog(12, 17, 'committed up to offset 16', { keys: ['P', 'I', 'F', 'U', 'L'], cells: { 16: 'hot' } }),
          b1: broker(1, 'role: broker'),
          b2: broker(2, 'role: broker'),
          b3: broker(3, 'role: broker'),
          info: info('process.roles', ['> controller          3 or 5, in production', '> broker              serves the clients', '# broker,controller   small or test clusters']),
        },
        { ...replLinks(2), ...fetchLinks() },
        fetchFlows(2, [1, 3]),
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Kafka 4 keeps the cluster metadata in a log of its own, <code>__cluster_metadata</code>. There is no ZooKeeper.</li>
          <li>One <b>active controller</b> appends. A record is committed once a <b>majority</b> of the controller quorum has it.</li>
          <li><b>Brokers</b> fetch the same log as observers and answer clients from their own copy.</li>
          <li>A standby controller takes over after one election, with no reload. <b>Snapshots</b> keep restarts fast.</li>
          <li>Brokers heartbeat every 2 s and are <b>fenced</b> after <code>broker.session.timeout.ms</code> (9 s). Without a controller majority the metadata is frozen, but current leaders keep serving.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>At Most, At Least, Exactly Once</b>. Storage and leadership are covered. Next, follow one order end to end and see which delivery guarantees hold.' },
      changes: ['+ Offset 17: a new topic, so metadata changes work again', '~ 3 controllers, 3 brokers, all caught up'],
      metrics: { controllers: 3, brokers: 3, offset: 18, writes: 'ok' },
      scene: scene(
        {
          quorum: quorum('3 voters'),
          c1: ctrl(1, 'standby · at 18', { tone: 'slate' }),
          c2: ctrl(2, 'active', { tags: [tag('epoch 3', 'amber')] }),
          c3: ctrl(3, 'standby · at 18', { tone: 'slate' }),
          mlog: mlog(12, 18, 'committed up to offset 17', { slots: 6, keys: ['P', 'I', 'F', 'U', 'L', 'T'] }),
          b1: broker(1, 'cache @ 18'),
          b2: broker(2, 'cache @ 18'),
          b3: broker(3, 'cache @ 18'),
        },
        { ...replLinks(2), ...fetchLinks() },
        fetchFlows(2, [1, 3]),
      ),
    },
  ],
};
