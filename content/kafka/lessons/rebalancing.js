import { box, log, zone, panel, note, link, tag, mark, scene } from '../../../engine/kit.js';

// The cast: `orders` with four partitions; the Billing group with up to three
// members; the group coordinator below it. A partition that nobody is reading
// has no link and carries a badge.
const PY = [84, 155, 226, 297]; // partition rows
const MY = [104, 209, 294]; // member rows: each lines up with a partition it usually owns

const checkout = box(66, 174, 'Checkout', { icon: 'cart', tone: 'orange', sub: 'producer' });
const topic = zone(357, 179, 336, 310, 'orders', { tone: 'slate', sub: '4 partitions' });
const group = zone(690, 199, 190, 310, 'group.id = billing', { tone: 'green' });
const coord = box(690, 440, 'Broker 2', { icon: 'broker', tone: 'slate', sub: 'group coordinator', w: 160 });
const hbNote = note(738, 383, 'heartbeats', { tone: 'teal' });

const NO_READER = { text: 'no reader', tone: 'red' };
const MOVING = { text: 'moving', tone: 'amber' };

/** The four partitions: one [from, log end, billing's offset, extra options] per row. */
const parts = (rows) =>
  Object.fromEntries(
    rows.map(([from, to, pos, o = {}], i) => [
      `p${i}`,
      log(340, PY[i], `P${i}`, { slots: 6, from, to, ...o, marks: [mark(pos, 'billing', 'green'), ...(o.marks ?? [])] }),
    ]),
  );

const member = (n, sub, o = {}) => box(690, MY[n - 1], `Billing ${n}`, { icon: 'card', tone: 'green', sub, w: 150, ...o });
const info = (title, lines) => panel(357, 425, title, lines, { w: 262 });

const append = link('checkout', 'topic', { label: 'append' });
const hb = link('group', 'coord', { tone: 'teal' });
const rd = (p, n, o = {}) => link(`p${p}`, `b${n}`, { tone: 'green', ...o });

// Who reads what. The shifts and elbows keep the links from crossing.
const B1_HAS_01 = { r0: rd(0, 1, { toShift: -18 }), r1: rd(1, 1, { toShift: 18, mid: 0.35 }) };
const B2_HAS_2 = { r2: rd(2, 2, { toShift: 11 }) };
const B2_HAS_3 = { r3: rd(3, 2, { toShift: 22, mid: 0.65 }) };
const B3_HAS_3 = { r3: rd(3, 3, { toShift: -7 }) };
const B1_HAS_ALL = {
  r0: rd(0, 1, { toShift: -18 }),
  r1: rd(1, 1, { toShift: -6, mid: 0.3 }),
  r2: rd(2, 1, { toShift: 6, mid: 0.5 }),
  r3: rd(3, 1, { toShift: 18, mid: 0.7 }),
};

const writes = { path: ['append'], rate: 2 };
const beats = { path: ['hb'], kind: 'beat', rate: 0.9 };
const poll = (id, rate = 0.8) => ({ path: [`-${id}`], kind: 'fetch', bounce: true, back: 'record', rate });
const polls = (links, rate) => Object.keys(links).filter((id) => /^r\d$/.test(id) && links[id].style !== 'off').map((id) => poll(id, rate));

/** A step's scene: the fixed cast plus what differs. */
const view = (rows, members, reads, extra = {}, flows = []) => {
  const links = { append, hb, ...reads };
  return scene({ checkout, topic, ...parts(rows), group, ...members, coord, hbNote, ...extra }, links, [writes, beats, ...polls(links), ...flows]);
};

export default {
  id: 'rebalancing',
  title: 'Rebalancing',
  summary: 'What happens to partitions when a group’s members change, and how to keep the pause small.',
  minutes: 12,
  level: 'intermediate',
  metrics: [
    { key: 'members', label: 'Members' },
    { key: 'paused', label: 'Partitions unread', unit: '/ 4', better: 'lower' },
    { key: 'lag', label: 'Billing lag', unit: 'msgs', better: 'lower' },
    { key: 'rebalances', label: 'Rebalances' },
  ],
  legend: [['fetch', 'poll'], 'record', ['beat', 'heartbeat'], ['meta', 'join / assignment']],
  goals: [
    { text: 'How a group notices a dead member', step: 2 },
    { text: 'Why an eager rebalance stops the whole group', step: 4 },
    { text: 'How cooperative rebalancing pauses only what moves', step: 6 },
    { text: 'What static membership does for restarts', step: 8 },
    { text: 'How a slow consumer gets thrown out: max.poll.interval.ms', step: 9 },
    { text: 'What the newer, broker-driven protocol changes', step: 11 },
  ],
  quiz: [
    {
      q: 'Billing 2 loses power at 12:00:00 and cannot say goodbye. With default settings, when do P2 and P3 get a new owner?',
      options: [
        'At once: the coordinator sees the connection drop',
        'About 45 seconds later, when session.timeout.ms runs out',
        'After 5 minutes, when max.poll.interval.ms runs out',
      ],
      answer: 1,
      why: 'The coordinator only sees heartbeats stop, and waits <code>session.timeout.ms</code> before it removes the member. <code>max.poll.interval.ms</code> is for a member that is alive but stuck.',
    },
    {
      q: 'A group of 50 members uses the default, eager assignor. One instance restarts. Which partitions go unread during each rebalance?',
      options: ['All partitions of the group', 'Only the partitions of that instance', 'None: the other 49 keep reading'],
      answer: 0,
      why: 'In an eager rebalance every member gives up everything and rejoins before anything is assigned. With the <code>CooperativeStickyAssignor</code> only the partitions that move would pause.',
    },
    {
      q: 'Every Billing instance has a <code>group.instance.id</code>. A rolling deploy restarts each one in 20 seconds; <code>session.timeout.ms</code> is 45 seconds. How many rebalances does the deploy cause?',
      options: [
        'Two per instance: one to leave, one to return',
        'None: each instance is back before its seat expires',
        'One per instance: leaving is free, returning is not',
      ],
      answer: 1,
      why: 'A static member keeps its seat and its partitions while it is away. Back within the session timeout, it gets the same partitions and the group never rebalances.',
    },
    {
      q: 'Billing 3 is thrown out of the group although its heartbeats arrived on time. Which change goes at the cause?',
      options: [
        'A higher session.timeout.ms, so it is given more time',
        'A lower heartbeat.interval.ms, so it reports more often',
        'A lower max.poll.records, so a batch is done sooner',
      ],
      answer: 2,
      why: 'Heartbeats come from a background thread, so they prove little. The member took longer than <code>max.poll.interval.ms</code> between two <code>poll()</code> calls. Smaller batches shorten that time.',
    },
  ],
  steps: [
    {
      short: 'Stable',
      chapter: 'setup',
      title: 'A stable group',
      body: [
        'Two Billing instances share the four partitions of <code>orders</code>: Billing 1 owns P0 and P1, Billing 2 owns P2 and P3. Each sends a <span class="term">heartbeat</span> to the group coordinator every 3 seconds (<code>heartbeat.interval.ms</code>).',
        'This assignment holds until the membership changes. Then some partitions need a new owner, and the group goes through a <span class="term">rebalance</span>.',
      ],
      callout: { kind: 'tip', text: 'The <code>billing</code> mark is how far the group has got on each partition. A partition that nobody reads shows a growing gap after it.' },
      metrics: { members: 2, paused: 0, lag: 0, rebalances: 0 },
      scene: view(
        [[0, 3, 3], [0, 3, 3], [0, 2, 2], [0, 2, 2]],
        { b1: member(1, 'P0 P1'), b2: member(2, 'P2 P3') },
        { ...B1_HAS_01, ...B2_HAS_2, ...B2_HAS_3 },
        { info: info('Consumer config: billing', ['> heartbeat.interval.ms = 3000', '# every member, every 3 seconds']) },
      ),
    },
    {
      short: 'Silence',
      chapter: 'problem',
      title: 'A member goes silent',
      body: [
        'Billing 2 crashes. It cannot say goodbye: all the coordinator sees is that its heartbeats have stopped.',
        'A missed heartbeat could be a network blip, so the coordinator waits <code>session.timeout.ms</code>, 45 seconds by default, before it declares the member dead.',
        'Until then P2 and P3 still belong to Billing 2. Nobody reads them, and their lag grows.',
      ],
      callout: { kind: 'tip', text: 'A consumer that shuts down cleanly with <code>close()</code> tells the coordinator it is leaving. No timeout, no waiting.' },
      changes: ['− Billing 2 crashed: no more heartbeats', '~ P2 and P3 have no reader', '~ Lag 0 → 8 while the coordinator waits'],
      metrics: { members: 2, paused: 2, lag: 8, rebalances: 0 },
      scene: view(
        [[0, 5, 5], [0, 5, 5], [0, 6, 2, { badge: NO_READER }], [0, 6, 2, { badge: NO_READER }]],
        { b1: member(1, 'P0 P1'), b2: member(2, 'crashed', { state: 'down', tags: [tag('no heartbeat', 'red')] }) },
        B1_HAS_01,
        { info: info('Coordinator: member Billing 2', ['> session.timeout.ms = 45000', '! last heartbeat: 31 s ago', '# removed after 45 s of silence']) },
      ),
    },
    {
      short: 'Rebalance',
      chapter: 'technique',
      title: 'Rebalance: orphans get a new owner',
      body: [
        'The timeout expires. The coordinator removes Billing 2 and the group rebalances: P2 and P3 are assigned to the member that is left.',
        'Billing 1 starts each at the group’s committed offset: nothing is skipped, and whatever Billing 2 processed without committing is done again.',
        'Members joining or leaving trigger a rebalance too, and so does adding partitions to the topic.',
      ],
      callout: { kind: 'insight', text: 'A rebalance is how a group repairs itself. It is also a moment when partitions go unread: keep rebalances rare and small.' },
      changes: ['− Billing 2 removed from the group', '~ P2 and P3 move to Billing 1', '~ Lag 8 → 6 and draining'],
      metrics: { members: 1, paused: 0, lag: 6, rebalances: 1 },
      scene: view(
        [[2, 7, 7], [2, 7, 7], [2, 8, 5], [2, 8, 5]],
        { b1: member(1, 'P0 P1 P2 P3', { load: 0.8 }) },
        B1_HAS_ALL,
        { info: info('What starts a rebalance', ['a member joins', 'a member leaves: close()', '> a member times out', '# also: the topic gains partitions']) },
      ),
    },
    {
      short: 'Eager',
      chapter: 'problem',
      title: 'Eager rebalance: everyone stops',
      body: [
        'A replacement Billing 2 starts and asks to join. Who gets which partition is decided by the group’s <span class="term">assignor</span>. With the default one a rebalance is <span class="term">eager</span>: every member gives up <b>all</b> its partitions and rejoins. Only then is a new assignment handed out.',
        'Billing 1 stops reading P0 and P1, although it will get both straight back. Until the assignment arrives, no partition of <code>orders</code> is read.',
      ],
      callout: { kind: 'warn', text: 'This is a stop-the-world pause. It lasts until every member has rejoined: often a few seconds, longer in a big or slow group.' },
      changes: ['+ Billing 2 (new) asks to join', '− Billing 1 gives up all four partitions', '~ Partitions unread 0 → 4', '~ Lag 6 → 10'],
      metrics: { members: 2, paused: 4, lag: 10, rebalances: 2 },
      scene: view(
        [[4, 9, 7, { badge: NO_READER }], [4, 9, 7, { badge: NO_READER }], [4, 10, 7, { badge: NO_READER }], [4, 10, 7, { badge: NO_READER }]],
        { b1: member(1, 'gave up all four'), b2: member(2, 'joining') },
        {},
        { info: info('Eager rebalance', ['1 every member revokes everything', '2 every member rejoins', '3 the assignment is handed out', '! during 1–3 nothing is read']) },
        [{ path: ['hb'], kind: 'meta', bounce: true, back: 'meta', rate: 1.2 }],
      ),
    },
    {
      short: 'Backlog',
      chapter: 'tradeoff',
      title: 'Back to work, with a backlog',
      body: [
        'The assignment arrives: P0 and P1 go back to Billing 1, P2 and P3 to Billing 2. Reading resumes with lag on all four partitions.',
        'Eager rebalancing is simple and safe. Everything is revoked before anything is assigned, so a partition can never have two owners. The price: a change that concerned two partitions stopped four.',
      ],
      callout: { kind: 'tip', text: 'It scales badly. In a group of fifty, one restarting instance makes all fifty stop and rejoin.' },
      changes: ['~ Billing 1: P0 P1 again', '~ Billing 2: P2 P3', '~ Partitions unread 4 → 0', '~ Lag 10 → 6'],
      metrics: { members: 2, paused: 0, lag: 6, rebalances: 2 },
      scene: view(
        [[6, 11, 10], [6, 11, 10], [6, 12, 10], [6, 12, 10]],
        { b1: member(1, 'P0 P1'), b2: member(2, 'P2 P3') },
        { ...B1_HAS_01, ...B2_HAS_2, ...B2_HAS_3 },
        { info: info('Eager: what you get', ['+ simple: revoke, then assign', '+ never two owners of a partition', '! every change stops everyone', '! bigger group, longer stop']) },
      ),
    },
    {
      short: 'Cooperative',
      chapter: 'solution',
      title: 'Cooperative: only what moves pauses',
      body: [
        'Billing 3 joins. This time the group uses the <code>CooperativeStickyAssignor</code>, which rebalances <span class="term">incrementally</span>: members keep their partitions, and keep reading them, while the rebalance runs.',
        'The assignor moves as little as it can. Only P3 changes hands: Billing 2 gives it up in a first round, Billing 3 receives it in a second. P0, P1 and P2 never stop.',
      ],
      callout: { kind: 'tip', text: 'A consumer can register a callback, <code>onPartitionsRevoked</code>, that runs just before it loses partitions. Billing 2 commits there, so Billing 3 starts exactly where Billing 2 stopped.' },
      changes: ['+ Billing 3 joins', '~ Assignor: CooperativeStickyAssignor', '~ Only P3 is unread, while it changes owner', '~ Lag 6 → 2'],
      metrics: { members: 3, paused: 1, lag: 2, rebalances: 3 },
      scene: view(
        [[8, 13, 13], [8, 13, 13], [8, 14, 14], [8, 14, 12, { badge: MOVING }]],
        { b1: member(1, 'P0 P1'), b2: member(2, 'P2 · frees P3'), b3: member(3, 'joining') },
        { ...B1_HAS_01, ...B2_HAS_2 },
        { info: info('Consumer config: billing', ['> partition.assignment.strategy =', '>   CooperativeStickyAssignor', '# round 1: Billing 2 gives up P3', '# round 2: Billing 3 receives P3']) },
        [{ path: ['hb'], kind: 'meta', bounce: true, back: 'meta', rate: 0.5 }],
      ),
    },
    {
      short: 'Deploy',
      chapter: 'problem',
      title: 'A deploy sets off rebalance after rebalance',
      body: [
        'You roll out a new version, one instance at a time. Billing 3 shuts down and leaves the group: a rebalance moves P3 to Billing 2. Twenty seconds later it is back: another rebalance moves P3 home.',
        'Two rebalances per instance, six for the deploy, and afterwards the group looks exactly as before. Each one paused P3 and gained nothing.',
      ],
      callout: { kind: 'warn', text: 'Cooperative rebalancing makes each of these cheaper. It does not make them necessary.' },
      changes: ['~ Billing 3 restarting: it left the group', '~ P3 moved to Billing 2, and will move back', '~ Rebalances 3 → 5: one to leave, one to return'],
      metrics: { members: 2, paused: 0, lag: 1, rebalances: 5 },
      scene: view(
        [[10, 15, 15], [10, 15, 15], [10, 16, 16], [10, 16, 15]],
        { b1: member(1, 'P0 P1'), b2: member(2, 'P2 P3'), b3: member(3, 'restarting', { state: 'dim' }) },
        { ...B1_HAS_01, ...B2_HAS_2, ...B2_HAS_3 },
        { info: info('Rolling deploy, 3 instances', ['Billing 3 stops   → rebalance', 'Billing 3 is back → rebalance', '! × 3 instances = 6 rebalances', '# and the group ends up unchanged']) },
      ),
    },
    {
      short: 'Static',
      chapter: 'solution',
      title: 'Static membership: keep the seat',
      body: [
        'Give every instance a fixed <code>group.instance.id</code>. It is now a <span class="term">static member</span>: when it shuts down, the coordinator keeps its seat and its partitions.',
        'If the instance returns before <code>session.timeout.ms</code> runs out, it gets the same partitions back and no rebalance happens. If it does not, the group rebalances as usual.',
      ],
      callout: { kind: 'tip', text: 'Set <code>session.timeout.ms</code> longer than a normal restart. The cost: a real crash takes just as long to notice.' },
      changes: ['+ group.instance.id on every instance', '~ Billing 3 restarting, still a member', '~ P3 waits for it; no rebalance'],
      metrics: { members: 3, paused: 1, lag: 2, rebalances: 5 },
      scene: view(
        [[12, 17, 17], [12, 17, 17], [12, 18, 18], [12, 18, 16, { badge: { text: 'waiting', tone: 'amber' } }]],
        { b1: member(1, 'P0 P1'), b2: member(2, 'P2'), b3: member(3, 'restarting', { state: 'dim', tags: [tag('seat kept: P3', 'green')] }) },
        { ...B1_HAS_01, ...B2_HAS_2, r3: rd(3, 3, { toShift: -7, style: 'off' }) },
        { info: info('Consumer config: Billing 3', ['> group.instance.id = billing-3', '+ back within session.timeout.ms:', '+   same partitions, no rebalance', '# gone longer: rebalance as usual']) },
      ),
    },
    {
      short: 'Stuck',
      chapter: 'problem',
      title: 'Alive but stuck: max.poll.interval.ms',
      body: [
        'The payment provider slows to a second per charge. Billing 3 holds a batch of 500 records: over eight minutes of work before its next <code>poll()</code>.',
        'Heartbeats come from a background thread and never stop, so the session timeout stays quiet. A second timer does not: <code>max.poll.interval.ms</code>, 5 minutes by default. Without a <code>poll()</code> in that time, the consumer counts as failed and leaves the group.',
        'P3 goes to Billing 2, which starts at the last commit and repeats offsets 17 to 19. Billing 3’s own commit, when it comes, is refused.',
      ],
      changes: ['~ Billing 3: no poll() for 5 minutes, out of the group', '~ P3 moves to Billing 2', '~ Offsets 17–19 processed twice'],
      metrics: { members: 2, paused: 0, lag: 4, rebalances: 6 },
      scene: view(
        [[14, 19, 19], [14, 19, 19], [14, 20, 20], [15, 21, 17, { cells: { '17-19': 'hot' }, marks: [mark(20, 'Billing 3 got to', 'red')] }]],
        { b1: member(1, 'P0 P1'), b2: member(2, 'P2 P3'), b3: member(3, 'stuck in a batch', { state: 'hot', load: 1, tags: [tag('out of the group', 'red')] }) },
        { ...B1_HAS_01, ...B2_HAS_2, ...B2_HAS_3 },
        { info: info('Billing 3', ['> max.poll.interval.ms = 300000', '! last poll(): 5 min ago', '! → leaves the group, P3 reassigned', '# heartbeats: on time all along']) },
      ),
    },
    {
      short: 'Short polls',
      chapter: 'solution',
      title: 'Keep the time between polls short',
      body: [
        'The rule: the work returned by one <code>poll()</code> must finish well inside <code>max.poll.interval.ms</code>. 500 records at a second each is 500 seconds, against a limit of 300.',
        'Lower <code>max.poll.records</code> (default 500) to make batches smaller, or raise <code>max.poll.interval.ms</code> if the work really is that slow. Billing is redeployed to take 100 records at a time: 100 seconds at worst.',
      ],
      callout: { kind: 'tip', text: 'A longer interval has a cost of its own: a consumer that really is stuck keeps its partitions for that long.' },
      changes: ['~ max.poll.records 500 → 100', '~ Billing 3 is being redeployed with it', '~ Lag 4 → 1'],
      metrics: { members: 2, paused: 0, lag: 1, rebalances: 6 },
      scene: view(
        [[16, 21, 21], [16, 21, 21], [16, 22, 22], [17, 23, 22]],
        { b1: member(1, 'P0 P1'), b2: member(2, 'P2 P3'), b3: member(3, 'redeploying', { state: 'dim' }) },
        { ...B1_HAS_01, ...B2_HAS_2, ...B2_HAS_3 },
        { info: info('Consumer config: billing', ['> max.poll.records = 100', '# 100 × 1 s = 100 s per batch', '+ well inside max.poll.interval.ms', '# (300 s)']) },
      ),
    },
    {
      short: 'New protocol',
      chapter: 'technique',
      title: 'The new protocol: the broker decides',
      body: [
        'So far this was the <span class="term">classic</span> protocol: one of the consumers runs the assignor, and the coordinator passes the result on. Kafka 4.0 made a newer protocol generally available (KIP-848). A consumer opts in with <code>group.protocol=consumer</code>.',
        'Now the coordinator computes the assignment itself and sends each member its own part in a heartbeat response. Billing 3 rejoins: Billing 2 is asked to give up P3, confirms, and P3 goes to Billing 3.',
        'Billing 1 is never involved, and at no point does the whole group stop or rejoin.',
      ],
      callout: { kind: 'tip', text: 'The assignor and the heartbeat and session timings now live on the broker. A consumer that also sets <code>partition.assignment.strategy</code>, <code>session.timeout.ms</code> or <code>heartbeat.interval.ms</code> refuses to start. <code>max.poll.interval.ms</code> still applies.' },
      changes: ['~ group.protocol = consumer', '+ Billing 3 rejoins', '~ Coordinator: Billing 2 frees P3, then Billing 3 gets it', '~ Billing 1 is not touched'],
      metrics: { members: 3, paused: 1, lag: 2, rebalances: 7 },
      scene: view(
        [[18, 23, 23], [18, 23, 23], [18, 24, 24], [19, 25, 23, { badge: MOVING }]],
        { b1: member(1, 'P0 P1'), b2: member(2, 'P2 · frees P3'), b3: member(3, 'waiting for P3') },
        { ...B1_HAS_01, ...B2_HAS_2 },
        { info: info('Coordinator: target assignment', ['Billing 1  P0 P1   unchanged', '> Billing 2  P2      give up P3', '> Billing 3  P3      once it is free', '# sent in heartbeat responses']) },
        [{ path: ['-hb'], kind: 'meta', rate: 0.6 }],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>A <b>rebalance</b> reassigns partitions when a member joins, leaves or dies. The new owner starts at the committed offset.</li>
          <li>A dead member is noticed by missing heartbeats after <code>session.timeout.ms</code> (45 s). A stuck one by <code>max.poll.interval.ms</code> (5 min).</li>
          <li>An <b>eager</b> rebalance stops the whole group. A <b>cooperative</b> one pauses only the partitions that move.</li>
          <li><b>Static membership</b> (<code>group.instance.id</code>) lets an instance restart without a rebalance.</li>
          <li>In the newer protocol (<code>group.protocol=consumer</code>) the coordinator computes the assignment and moves one partition at a time.</li>
          <li>Keep each batch well inside <code>max.poll.interval.ms</code>, and commit when partitions are revoked.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Lag & Backpressure</b>. Every pause in this lesson showed up as lag. Time to measure it and bring it down.' },
      metrics: { members: 3, paused: 0, lag: 0, rebalances: 7 },
      scene: view(
        [[20, 25, 25], [20, 25, 25], [20, 26, 26], [21, 27, 27]],
        { b1: member(1, 'P0 P1'), b2: member(2, 'P2'), b3: member(3, 'P3') },
        { ...B1_HAS_01, ...B2_HAS_2, ...B3_HAS_3 },
      ),
    },
  ],
};
