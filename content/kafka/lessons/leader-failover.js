import { box, log, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Three brokers on top. The partition log sits in the middle. Clients along the bottom.
const broker = (n, x, o = {}) => box(x, 100, `Broker ${n}`, { icon: 'broker', tone: 'slate', w: 172, sub: 'in ISR', ...o });
const orders = (to, o = {}) => log(400, 246, 'orders-0', { slots: 6, labelAt: 'top', sub: 'HW = LEO', to, ...o });
const checkout = (o = {}) => box(96, 412, 'Checkout', { icon: 'cart', tone: 'orange', sub: 'producer', w: 140, ...o });
const billing = (o = {}) => box(694, 412, 'Billing', { icon: 'card', tone: 'green', sub: 'consumer', w: 140, ...o });
const info = (title, lines) => panel(400, 412, title, lines, { w: 300 });

const hw = (at) => mark(at, 'HW', 'green');

export default {
  id: 'leader-failover',
  title: 'Leader Election & Failover',
  summary: 'What the controller does when the leader’s broker dies, and when a failover is allowed to lose data.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'leader', label: 'Leader' },
    { key: 'offline', label: 'Offline', unit: 's', better: 'lower' },
    { key: 'hw', label: 'High watermark' },
    { key: 'lost', label: 'Acked lost', better: 'lower' },
  ],
  legend: ['record', 'ack', 'fetch', 'meta', 'fail'],
  goals: [
    { text: 'How long a partition is offline after its leader crashes, and why', step: 3 },
    { text: 'Who picks a new leader, and which replica is allowed to win', step: 4 },
    { text: 'Why preferred-leader balancing moves leadership a second time', step: 6 },
    { text: 'What happens when no in-sync replica is alive, and what unclean election costs', step: 8 },
    { text: 'How a controlled shutdown fails over without the crash timeout', step: 9 },
  ],
  quiz: [
    {
      q: 'Broker 1, the leader of <code>orders-0</code>, loses power. The ISR was {1, 2, 3}. About how long is the partition offline, and what decides that?',
      options: ['About 9 seconds: the controller waits for the broker’s session to time out', 'About 30 seconds: the followers wait <code>replica.lag.time.max.ms</code>, then vote', 'No time: a follower takes over as soon as its next fetch fails'],
      answer: 0,
      why: 'Followers never elect themselves. The controller fences a broker after <code>broker.session.timeout.ms</code> (9 s) without heartbeats, then picks a leader from the ISR. The 30 seconds are for dropping a slow follower from the ISR.',
    },
    {
      q: 'The ISR is {1, 2}. Broker 3 is alive but four acknowledged records behind. Brokers 1 and 2 die. What does setting <code>unclean.leader.election.enable=true</code> change?',
      options: ['Nothing is lost: Broker 3 leads and fetches the four records later', 'The partition stays offline, but Billing may read from Broker 3', 'The partition comes back at once, without the four records'],
      answer: 2,
      why: 'By default the controller elects nobody and the partition waits for a replica from the ISR or the ELR to return. Unclean election lets Broker 3 lead with the log it has. Records it never received are gone, although Checkout was told they were saved.',
    },
    {
      q: 'Broker 1 came back after the failover and caught up. A few minutes later Checkout sees one failed request and a metadata refresh. What happened?',
      options: ['Broker 1 truncated the log when it rejoined the ISR', 'The controller moved leadership back to the preferred leader', 'Broker 2’s session timed out and it was fenced'],
      answer: 1,
      why: 'Broker 1 is first in the replica list, the preferred leader. With <code>auto.leader.rebalance.enable=true</code> the controller hands leadership back once it is in the ISR again. That move is a second, short blip.',
    },
    {
      q: 'Broker 1 has to restart for an upgrade. Why stop it normally instead of with <code>kill -9</code>?',
      options: ['A normal stop keeps Broker 1 in the ISR while it is down', 'Only a normal stop writes the log to disk before the process exits', 'A normal stop hands its leaderships over first, so nobody waits 9 seconds'],
      answer: 2,
      why: 'In a controlled shutdown the broker asks the controller to move its leaderships and exits only when it leads nothing. A kill looks like a crash: the partition is offline until the session times out.',
    },
  ],
  steps: [
    {
      short: 'Preferred',
      chapter: 'setup',
      title: 'Clients talk only to the leader',
      body: [
        'Partition <code>orders-0</code> has replicas on brokers 1, 2 and 3, in that order. The first in the list is the <span class="term">preferred leader</span>: the broker that should lead when all is well. Broker 1 does. Checkout and Billing talk to it, not to the followers.',
        'All three are in the ISR. The high watermark equals the log end, offset 6. Every acknowledged record is on every replica.',
      ],
      callout: { kind: 'tip', text: 'The replica list is fixed when the partition is assigned. Leader election picks from that list. It does not invent a new replica.' },
      metrics: { leader: 'Broker 1', offline: 0, hw: 6, lost: 0 },
      scene: scene(
        {
          b1: broker(1, 160, { sub: 'preferred leader', tags: [tag('leader', 'green')] }),
          b2: broker(2, 400, { sub: 'follower · in ISR' }),
          b3: broker(3, 640, { sub: 'follower · in ISR' }),
          orders: orders(6, { keys: 'ABCDEF', marks: [hw(6)] }),
          checkout: checkout(),
          billing: billing(),
        },
        {
          prod: link('checkout', 'orders', { fromSide: 't', toSide: 'b', label: 'produce' }),
          read: link('orders', 'billing', { fromSide: 'b', toSide: 't', tone: 'green', label: 'fetch' }),
        },
        [
          { path: ['prod'], bounce: true, rate: 0.7 },
          { path: ['read'], kind: 'fetch', bounce: true, back: 'record', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'No leader',
      chapter: 'problem',
      title: 'The leader’s broker dies',
      body: [
        'In <em>Replication & the ISR</em> a follower stalled and the partition stayed available. This time Broker 1, the leader, loses power. There is no leader to append to and no leader to fetch from.',
        'Checkout’s produce fails. Billing’s fetch fails. The followers have every record below the high watermark, and neither may serve it until a leader is elected.',
      ],
      callout: { kind: 'warn', text: 'Followers do not elect themselves. They wait for the controller. Until then the partition is offline even though two copies are perfectly intact.' },
      changes: ['− Broker 1 dead', '− orders-0 has no leader', '~ Produce and fetch both fail'],
      metrics: { leader: { v: 'none', tone: 'bad' }, offline: { v: 2, tone: 'bad' }, hw: 6, lost: 0 },
      scene: scene(
        {
          b1: broker(1, 160, { sub: 'dead', state: 'down' }),
          b2: broker(2, 400, { sub: 'follower · in ISR', tags: [tag('has 0–5', 'amber')] }),
          b3: broker(3, 640, { sub: 'follower · in ISR', tags: [tag('has 0–5', 'amber')] }),
          orders: orders(6, { keys: 'ABCDEF', marks: [hw(6)], state: 'dim' }),
          checkout: checkout({ tags: [tag('produce failing', 'red')] }),
          billing: billing({ tags: [tag('fetch failing', 'red')] }),
        },
        {
          prod: link('checkout', 'orders', { fromSide: 't', toSide: 'b', style: 'fail' }),
          read: link('orders', 'billing', { fromSide: 'b', toSide: 't', tone: 'green', style: 'fail' }),
        },
        [
          { path: ['prod'], kind: 'fail', rate: 0.6 },
          { path: ['read'], kind: 'fail', rate: 0.6 },
        ],
      ),
    },
    {
      short: '9 seconds',
      chapter: 'technique',
      title: 'The controller waits out the session timeout',
      body: [
        'Each broker sends the KRaft controller a heartbeat every <code>broker.heartbeat.interval.ms</code>, 2 seconds. After <code>broker.session.timeout.ms</code>, 9 seconds, without one, the controller <span class="term">fences</span> the broker: it counts it as gone and takes away its leaderships.',
        'Those 9 seconds are the partition’s offline time after a hard crash. The controller waits that long so that a broker which only pauses for a moment keeps its partitions. Meanwhile clients fail and refresh metadata.',
      ],
      callout: { kind: 'tip', text: 'A lower session timeout shortens the outage. It also raises the chance that a slow but healthy broker is fenced by mistake.' },
      changes: ['~ Heartbeats from Broker 1 have stopped', '~ Controller waits the 9 s session timeout', '~ Clients retry and reload metadata'],
      metrics: { leader: { v: 'none', tone: 'bad' }, offline: { v: 9, tone: 'bad' }, hw: 6, lost: 0 },
      scene: scene(
        {
          b1: broker(1, 160, { sub: 'session expired', state: 'down' }),
          b2: broker(2, 400, { sub: 'follower · in ISR' }),
          b3: broker(3, 640, { sub: 'follower · in ISR' }),
          orders: orders(6, { keys: 'ABCDEF', marks: [hw(6)], state: 'dim' }),
          ctrl: info('KRaft controller', ['> heartbeat every 2 s', '! Broker 1 silent for 9 s', '# no election before the timeout']),
          checkout: checkout({ tags: [tag('retrying', 'amber')] }),
          billing: billing({ tags: [tag('retrying', 'amber')] }),
        },
        {
          prod: link('checkout', 'orders', { fromSide: 't', toSide: 'b', style: 'fail' }),
          read: link('orders', 'billing', { fromSide: 'b', toSide: 't', style: 'fail' }),
        },
        [{ path: ['prod'], kind: 'fail', rate: 0.5 }],
      ),
    },
    {
      short: 'New leader',
      chapter: 'solution',
      title: 'A replica from the ISR becomes leader',
      body: [
        'The controller elects from the ISR only. The preferred leader is dead, so the next replica in the list that is in the ISR wins: Broker 2. Its log reaches the high watermark, so nothing acknowledged is missing.',
        'Every broker learns the new leader from the controller, and Broker 3 now fetches from Broker 2. Checkout and Billing refresh their metadata, see Broker 2, and retry. The producer is idempotent, so a batch that was written but not yet acknowledged is not appended twice.',
      ],
      callout: { kind: 'insight', text: 'Failover keeps what the ISR had. A record that only the old leader had is gone. Under <code>acks=all</code> it was never acknowledged, so Checkout sends it again. Under <code>acks=1</code> it was acknowledged, and is lost.' },
      changes: ['+ Broker 2 elected leader from the ISR', '+ Broker 3 fetches from Broker 2', '~ High watermark still 6: no acked record dropped', '~ Clients refresh metadata and retry'],
      metrics: { leader: { v: 'Broker 2', tone: 'good' }, offline: { v: 9, tone: 'warn' }, hw: 6, lost: 0 },
      scene: scene(
        {
          b1: broker(1, 160, { sub: 'dead', state: 'down' }),
          b2: broker(2, 400, { sub: 'leader · from ISR', tags: [tag('leader', 'green')] }),
          b3: broker(3, 640, { sub: 'follower · in ISR' }),
          orders: orders(6, { keys: 'ABCDEF', marks: [hw(6)] }),
          checkout: checkout({ tags: [tag('metadata refreshed', 'green')] }),
          billing: billing(),
        },
        {
          prod: link('checkout', 'orders', { fromSide: 't', toSide: 'b', label: 'retry' }),
          read: link('orders', 'billing', { fromSide: 'b', toSide: 't', tone: 'green' }),
          follow: link('b3', 'b2', { tone: 'teal', label: 'fetch' }),
        },
        [
          { path: ['prod'], bounce: true, rate: 0.7 },
          { path: ['read'], kind: 'fetch', bounce: true, back: 'record', rate: 0.6 },
          { path: ['follow'], kind: 'fetch', bounce: true, back: 'record', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Imbalance',
      chapter: 'technique',
      title: 'Broker 1 returns as a follower',
      body: [
        'The machine comes back. Broker 1 is still the preferred leader on paper, but Broker 2 keeps the leadership it was given. Broker 1 fetches what it missed as a follower and rejoins the ISR.',
        'Every partition that preferred Broker 1 is now led elsewhere. Broker 1 leads nothing, and the other two carry its client traffic. The cluster is available, and uneven.',
      ],
      callout: { kind: 'tip', text: 'Check leader count per broker after a restart, not only “is the partition online”. A broker can be up and lead nothing.' },
      changes: ['+ Broker 1 back, as a follower', '+ Two more orders: high watermark 6 → 8', '~ Broker 2 still leader, though it is not preferred', '~ Leadership skewed onto the brokers that stayed up'],
      metrics: { leader: 'Broker 2', offline: 0, hw: 8, lost: 0 },
      scene: scene(
        {
          b1: broker(1, 160, { sub: 'follower · preferred', tags: [tag('leads nothing', 'amber')] }),
          b2: broker(2, 400, { sub: 'leader', tags: [tag('leader', 'green')] }),
          b3: broker(3, 640, { sub: 'follower · in ISR' }),
          orders: orders(8, { from: 2, keys: 'CDEFGH', marks: [hw(8)], sub: 'leader is Broker 2' }),
          checkout: checkout(),
          billing: billing(),
        },
        {
          prod: link('checkout', 'orders', { fromSide: 't', toSide: 'b' }),
          read: link('orders', 'billing', { fromSide: 'b', toSide: 't', tone: 'green' }),
        },
        [
          { path: ['prod'], bounce: true, rate: 0.7 },
          { path: ['read'], kind: 'fetch', bounce: true, back: 'record', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Move home',
      chapter: 'tradeoff',
      title: 'Preferred leader election moves it back',
      body: [
        '<code>auto.leader.rebalance.enable</code> defaults to true. Every <code>leader.imbalance.check.interval.seconds</code> (5 minutes) the controller looks for partitions whose preferred leader is alive, in the ISR, and not leading. It moves <code>orders-0</code> back to Broker 1.',
        'That move is another short offline window: clients fail one request, refresh metadata, and continue. Some teams turn the automatic move off and run <code>kafka-leader-election.sh</code> themselves at a quiet hour. Then a restarted broker does not pull leadership back in the middle of a sale.',
      ],
      callout: { kind: 'tip', text: 'The move is safe only because Broker 1 is in the ISR and has the log. It is the same election as the crash, without the 9 second wait.' },
      changes: ['~ Preferred leader Broker 1 is back in the ISR', '~ Controller moves leadership 2 → 1', '~ A short blip, then the original balance'],
      metrics: { leader: { v: 'Broker 1', tone: 'good' }, offline: 1, hw: 8, lost: 0 },
      scene: scene(
        {
          b1: broker(1, 160, { sub: 'preferred leader', tags: [tag('leader again', 'green')] }),
          b2: broker(2, 400, { sub: 'follower · in ISR' }),
          b3: broker(3, 640, { sub: 'follower · in ISR' }),
          orders: orders(8, { from: 2, keys: 'CDEFGH', marks: [hw(8)] }),
          checkout: checkout({ tags: [tag('one retry', 'amber')] }),
          billing: billing(),
        },
        {
          prod: link('checkout', 'orders', { fromSide: 't', toSide: 'b' }),
          read: link('orders', 'billing', { fromSide: 'b', toSide: 't', tone: 'green' }),
          meta: link('b1', 'b2', { tone: 'amber', label: 'prefer B1' }),
        },
        [
          { path: ['prod'], bounce: true, rate: 0.6 },
          { path: ['meta'], kind: 'meta', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'ISR gone',
      chapter: 'problem',
      title: 'No in-sync replica is alive',
      body: [
        'A worse day. <code>orders</code> has <code>min.insync.replicas=2</code>. Broker 3 falls behind and leaves the ISR with its log end at 8. Brokers 1 and 2 acknowledge four more orders, then both die.',
        'With <code>unclean.leader.election.enable=false</code>, the default, the controller elects nobody. Broker 3 is alive but lacks offsets 8 to 11, so <code>orders-0</code> stays offline.',
        '<code>kafka-topics.sh --describe</code> shows an empty <code>Isr</code> and <code>Elr: 1,2</code>, the <span class="term">eligible leader replicas</span>. They left the ISR after it fell below 2, so they still hold every acknowledged record. Whichever returns first leads.',
      ],
      callout: { kind: 'warn', text: 'Offline is the durable choice: nothing that was acknowledged is thrown away.' },
      changes: ['+ Four more orders: high watermark 8 → 12', '~ Broker 3 left the ISR at log end 8', '− Brokers 1 and 2 dead, and they were the whole ISR', '− No leader elected: unclean election is off', '+ Partition state: Isr empty, Elr 1, 2'],
      metrics: { leader: { v: 'none', tone: 'bad' }, offline: { v: 'until repair', tone: 'bad' }, hw: 12, lost: 0 },
      scene: scene(
        {
          b1: broker(1, 160, { sub: 'dead · in ELR', state: 'down' }),
          b2: broker(2, 400, { sub: 'dead · in ELR', state: 'down' }),
          b3: broker(3, 640, { sub: 'alive · not in ISR', tags: [tag('log ends at 8', 'red')] }),
          orders: orders(12, { from: 6, keys: 'GHABCD', cells: { '8-11': 'hot' }, marks: [hw(12)], sub: 'as on brokers 1 and 2' }),
          state: info('orders · partition 0', ['Leader:    none', 'Replicas:  1, 2, 3', '! Isr:       (empty)', '> Elr:       1, 2']),
          checkout: checkout({ tags: [tag('partition offline', 'red')] }),
          billing: billing({ state: 'dim' }),
        },
        {
          prod: link('checkout', 'orders', { fromSide: 't', toSide: 'b', style: 'fail' }),
          read: link('orders', 'billing', { fromSide: 'b', toSide: 't', style: 'off' }),
        },
        [{ path: ['prod'], kind: 'fail', rate: 0.5 }],
      ),
    },
    {
      short: 'Unclean',
      chapter: 'tradeoff',
      title: 'Unclean election trades those records away',
      body: [
        'Suppose the team had set <code>unclean.leader.election.enable=true</code> on the topic. Once brokers 1 and 2 are fenced, the controller elects Broker 3, although it is in neither the ISR nor the ELR. The log now ends at offset 8.',
        'Offsets 8 to 11, which Checkout was told were saved, are gone. When brokers 1 and 2 return, they cut their logs back to match the new leader. Billing may already have charged for those orders.',
        'Availability came back. The promise of <code>acks=all</code> did not.',
      ],
      callout: { kind: 'warn', text: 'Leave unclean election off unless this topic would rather lose records than stay offline.' },
      changes: ['~ What if: unclean.leader.election.enable = true', '+ Broker 3 elected from outside the ISR', '− Offsets 8–11 gone: four acknowledged orders', '~ High watermark 12 → 8', '~ Offline: the 9 s session timeout, not until repair'],
      metrics: { leader: { v: 'Broker 3', tone: 'warn' }, offline: { v: 9, tone: 'warn' }, hw: { v: 8, tone: 'bad' }, lost: { v: 4, tone: 'bad' } },
      scene: scene(
        {
          b1: broker(1, 160, { sub: 'dead', state: 'down' }),
          b2: broker(2, 400, { sub: 'dead', state: 'down' }),
          b3: broker(3, 640, { sub: 'unclean leader', tags: [tag('log ends at 8', 'red')] }),
          orders: orders(8, { from: 2, keys: 'CDEFGH', marks: [hw(8)], sub: 'offsets 8–11 lost' }),
          checkout: checkout({ tags: [tag('acked, now gone', 'red')] }),
          billing: billing({ tags: [tag('had read 8–11', 'red')] }),
        },
        {
          prod: link('checkout', 'orders', { fromSide: 't', toSide: 'b' }),
          read: link('orders', 'billing', { fromSide: 'b', toSide: 't', tone: 'green' }),
        },
        [{ path: ['prod'], rate: 0.5 }],
      ),
    },
    {
      short: 'Shutdown',
      chapter: 'technique',
      title: 'A controlled shutdown moves leadership first',
      body: [
        'Back on the safe path: unclean election stayed off and nothing was lost. Now Broker 1 restarts for an upgrade. <code>controlled.shutdown.enable</code> is true by default, so it first asks the controller to move its leaderships to other ISR replicas. It exits only when it leads nothing.',
        'There is no 9 second silence, only the short blip of a handoff. <code>kill -9</code> skips all of this and puts you back on the crash path.',
      ],
      callout: { kind: 'tip', text: 'In a rolling restart, wait until the restarted broker is back in every ISR before you stop the next one.' },
      changes: ['~ Unclean election stayed off: brokers 1 and 2 returned, nothing lost', '+ Broker 1 shuts down cleanly', '~ Leadership moves to Broker 2 before it exits', '~ No session-timeout wait'],
      metrics: { leader: 'Broker 2', offline: 1, hw: 12, lost: 0 },
      scene: scene(
        {
          b1: broker(1, 160, { sub: 'shutting down', state: 'dim' }),
          b2: broker(2, 400, { sub: 'leader', tags: [tag('moved first', 'green')] }),
          b3: broker(3, 640, { sub: 'follower · in ISR' }),
          orders: orders(12, { from: 6, keys: 'GHABCD', marks: [hw(12)] }),
          checkout: checkout(),
          billing: billing(),
        },
        {
          prod: link('checkout', 'orders', { fromSide: 't', toSide: 'b' }),
          read: link('orders', 'billing', { fromSide: 'b', toSide: 't', tone: 'green' }),
          meta: link('b1', 'b2', { tone: 'amber', label: 'hand off', style: 'dashed' }),
        },
        [
          { path: ['meta'], kind: 'meta', rate: 0.5 },
          { path: ['prod'], bounce: true, rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Only the <b>leader</b> serves clients. When its broker dies, the partition is offline until the KRaft controller elects another replica.</li>
          <li>A hard crash waits out <code>broker.session.timeout.ms</code> (9 seconds). The new leader is chosen from the <b>ISR</b>, so acknowledged records stay.</li>
          <li>The <b>preferred leader</b> is the first replica in the list. Automatic rebalancing moves leadership back once it has returned and caught up: a second short blip.</li>
          <li>With no in-sync replica alive, the partition waits offline for one of its <code>Elr</code> brokers. <code>unclean.leader.election.enable=true</code> elects a replica that is behind instead, and loses acknowledged records.</li>
          <li>A <b>controlled shutdown</b> moves leadership first. A kill does not.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Segments, Indexes & the Page Cache</b>. The leader’s log is not one file. Next, how that directory is laid out, and why a replay is slower than reading the tail.' },
      changes: ['+ Broker 1 restarted and back in the ISR', '~ Broker 2 leads, unclean election still off'],
      metrics: { leader: 'Broker 2', offline: 0, hw: 12, lost: 0 },
      scene: scene(
        {
          b1: broker(1, 160, { sub: 'follower · preferred' }),
          b2: broker(2, 400, { sub: 'leader', tags: [tag('leader', 'green')] }),
          b3: broker(3, 640, { sub: 'follower · in ISR' }),
          orders: orders(12, { from: 6, keys: 'GHABCD', marks: [hw(12)] }),
          checkout: checkout(),
          billing: billing(),
        },
        {
          prod: link('checkout', 'orders', { fromSide: 't', toSide: 'b' }),
          read: link('orders', 'billing', { fromSide: 'b', toSide: 't', tone: 'green' }),
        },
        [
          { path: ['prod'], bounce: true, rate: 0.6 },
          { path: ['read'], kind: 'fetch', bounce: true, back: 'record', rate: 0.6 },
        ],
      ),
    },
  ],
};
