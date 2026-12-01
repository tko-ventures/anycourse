import { box, log, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Two regions, side by side. The mirror sits between the logs. Never one quorum stretched across both.
const checkout = (o = {}) => box(108, 62, 'Checkout', { icon: 'cart', tone: 'orange', sub: 'eu-west', w: 148, ...o });
const eu = (o = {}) => box(300, 62, 'eu-west', { icon: 'broker', tone: 'slate', sub: 'cluster', w: 150, ...o });
const us = (o = {}) => box(545, 62, 'us-east', { icon: 'broker', tone: 'slate', sub: 'cluster', w: 150, ...o });
const orders = (to, o = {}) => log(215, 188, 'orders', { slots: 4, labelAt: 'top', sub: 'eu-west', to, ...o });
const copy = (to, o = {}) => log(590, 188, 'orders', { slots: 4, labelAt: 'top', sub: 'us-east', to, ...o });
const mm2 = (o = {}) => box(400, 305, 'MirrorMaker 2', { icon: 'connector', tone: 'pink', sub: 'Connect', w: 168, ...o });
const billing = (o = {}) => box(150, 305, 'Billing', { icon: 'card', tone: 'green', sub: 'consumer', w: 140, ...o });
const checkoutUs = (o = {}) => box(650, 305, 'Checkout', { icon: 'cart', tone: 'orange', sub: 'us-east', w: 140, ...o });
const info = (title, lines) => panel(400, 442, title, lines, { w: 460 });

const tail = { from: 36, to: 40, keys: 'ABCD' };
const mirrored = { from: 0, to: 4, keys: 'ABCD' };

export default {
  id: 'multi-cluster',
  title: 'Multi-Cluster & Disaster Recovery',
  summary: 'Two clusters, one per region. Mirror the log across. Never stretch one quorum over an ocean.',
  minutes: 11,
  level: 'advanced',
  metrics: [
    { key: 'clusters', label: 'Clusters', better: 'higher' },
    { key: 'ack', label: 'Ack wait', unit: 'ms', better: 'lower' },
    { key: 'lag', label: 'Mirror lag', unit: 's', better: 'lower' },
    { key: 'replay', label: 'Replay window', unit: 's', better: 'lower' },
  ],
  legend: ['record', 'repl', 'fail', 'beat', 'fetch', 'dup'],
  goals: [
    { text: 'Why a broker in another region is not a disaster-recovery site', step: 2 },
    { text: 'What the three MirrorMaker 2 connectors actually do', step: 4 },
    { text: 'How the copy of a topic gets its name, and why the same name loops', step: 5 },
    { text: 'Why a consumer group offset has to be translated on failover', step: 7 },
    { text: 'Why two regions must not write the same topic', step: 8 },
  ],
  quiz: [
    {
      q: 'As its disaster-recovery plan, the shop adds one us-east broker to the eu-west cluster. Then eu-west is lost. What is left in us-east?',
      options: ['A working cluster: the broker becomes controller and serves clients', 'Copies of the data, but no quorum to elect a controller with', 'Nothing: a follower in another region never joins the ISR'],
      answer: 1,
      why: 'One broker abroad is a member of the only cluster there is. The KRaft quorum had its majority in eu-west, so the survivor cannot elect a controller. A second <em>cluster</em> has a quorum of its own.',
    },
    {
      q: 'Mirror lag is 2 seconds when eu-west disappears. Checkout produced with <code>acks=all</code>. What happened to the orders acknowledged in those last 2 seconds?',
      options: ['They are not in us-east: the mirror copies after the ack', 'They are safe: <code>acks=all</code> also waits for the mirror', 'They are in us-east, only at different offsets'],
      answer: 0,
      why: '<code>acks=all</code> waits for the in-sync replicas of the eu-west cluster and nothing else. MirrorMaker copies asynchronously, so whatever it had not copied yet is lost with the region. Mirror lag is your recovery point.',
    },
    {
      q: 'After a failover, Billing resumes in <code>eu.orders</code> from the last checkpoint. Why must its processing be idempotent?',
      options: ['MirrorMaker writes every record twice, to be on the safe side', '<code>eu.orders</code> reuses the offsets of the source topic', 'The checkpoint is up to a minute old, so some orders come again'],
      answer: 2,
      why: 'Checkpoints are written every 60 seconds by default, and each one rounds down to the last offset MirrorMaker could match exactly. Whatever Billing processed after that point is read again in us-east. Failover is at least once.',
    },
    {
      q: 'eu-west is back. Checkout in us-east is still producing. How do you move writing back to eu-west?',
      options: ['Start Checkout in eu-west at once: MirrorMaker merges the two logs by key', 'Stop Checkout in us-east, let the mirror catch up, then start it in eu-west', 'Run both and let consumers drop whatever arrives twice'],
      answer: 1,
      why: 'One writer per topic. Two regions writing the same keys give two histories that nothing can put in order. MirrorMaker copies logs; it does not merge them.',
    },
  ],
  steps: [
    {
      short: 'One region',
      chapter: 'setup',
      title: 'Everything lives in eu-west',
      body: [
        'Checkout produces to <code>orders</code> and Billing consumes it. The brokers, the disks and the KRaft quorum all sit in eu-west, spread over three zones a millisecond or two apart. An <code>acks=all</code> produce comes back in a few milliseconds.',
        'Losing one zone is survivable. With replication factor 3, one replica per zone and <code>min.insync.replicas=2</code>, every acknowledged order is in a second zone. Two of the three KRaft voters remain. Losing the whole region is not. us-east has no cluster to fail over to.',
      ],
      callout: { kind: 'insight', text: 'A disaster-recovery site is a system that can take over. A folder of config for a cluster you have not built yet is not one.' },
      metrics: { clusters: 1, ack: 4, lag: null, replay: null },
      scene: scene(
        {
          checkout: checkout(),
          eu: eu({ tags: [tag('quorum here', 'green')] }),
          us: us({ state: 'dim', sub: 'no cluster' }),
          orders: orders(40, tail),
          billing: billing({ sub: 'reads orders' }),
          info: info('eu-west', ['> 3 zones: brokers, disks, KRaft voters', '+ RF 3, min.insync.replicas=2: a zone may go', '> acks=all stays in the region', '# us-east is not a cluster yet']),
        },
        {
          in: link('checkout', 'eu'),
          log: link('eu', 'orders', { fromSide: 'l', toSide: 't' }),
          read: link('orders', 'billing', { tone: 'green' }),
        },
        [
          { path: ['in', 'log'], rate: 0.55 },
          { path: ['read'], kind: 'fetch', bounce: true, back: 'record', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Stretched',
      chapter: 'problem',
      title: 'A remote replica is still the same cluster',
      body: [
        'To get a copy off site, a us-east broker is added to this same cluster. It joins the ISR, so every <code>acks=all</code> write waits for it. A round trip across the ocean takes 80 ms, so a produce now takes 80 ms.',
        'If the link is slow for <code>replica.lag.time.max.ms</code> (30 seconds), that broker drops out of the ISR. Writes are fast again, and the off-site copy is stale. And the KRaft quorum still has its majority in eu-west. If the region is lost, the us-east broker holds data but cannot elect a controller.',
      ],
      callout: { kind: 'warn', text: 'One replica abroad is not a second cluster. It is a slow member of the only cluster you have, and it cannot run without that cluster’s quorum.' },
      changes: ['+ A us-east broker joins the eu-west cluster', '~ Ack wait 4 ms → 80 ms', '~ Still one cluster and one KRaft quorum'],
      metrics: { clusters: 1, ack: { v: 80, tone: 'bad' }, lag: null, replay: null },
      scene: scene(
        {
          checkout: checkout(),
          eu: eu({ sub: 'leader', tags: [tag('quorum', 'amber')] }),
          us: us({ sub: 'follower in ISR', tone: 'amber', tags: [tag('80 ms', 'amber')] }),
          orders: orders(40, { ...tail, marks: [mark(40, 'acks', 'amber', 'bottom')] }),
          billing: billing(),
          info: info('One cluster, two coasts', ['! acks=all waits for us-east: 80 ms', '! slow link → out of the ISR after 30 s', '! quorum majority is still in eu-west']),
        },
        {
          in: link('checkout', 'eu'),
          stretch: link('eu', 'us', { tone: 'amber', label: 'ISR' }),
          log: link('eu', 'orders', { fromSide: 'l', toSide: 't' }),
          read: link('orders', 'billing', { tone: 'green' }),
        },
        [
          { path: ['in', 'log'], rate: 0.35 },
          { path: ['stretch'], kind: 'repl', rate: 0.25 },
        ],
      ),
    },
    {
      short: 'Two clusters',
      chapter: 'solution',
      title: 'Copy the log. Do not share the quorum.',
      body: [
        'us-east gets a cluster of its own: its own brokers and its own KRaft quorum. Checkout keeps producing in eu-west, and the ack is local again.',
        '<span class="term">MirrorMaker 2</span> reads <code>orders</code> in eu-west and writes a copy into us-east. The copy is asynchronous: it trails the original, here by 2 seconds. If eu-west disappears, us-east is missing those 2 seconds. How much recent data you may lose is your <span class="term">recovery point objective</span> (RPO).',
      ],
      callout: { kind: 'insight', text: 'Produce latency stays in the region. What you give up is the last seconds of records, and mirror lag tells you how many.' },
      changes: ['+ A separate us-east cluster and quorum', '+ MirrorMaker 2 copies orders asynchronously', '~ Ack wait back to 4 ms. Lag is 2 s'],
      metrics: { clusters: 2, ack: { v: 4, tone: 'good' }, lag: 2, replay: null },
      scene: scene(
        {
          checkout: checkout(),
          eu: eu({ tags: [tag('own quorum', 'green')] }),
          us: us({ tags: [tag('own quorum', 'green')] }),
          orders: orders(40, tail),
          copy: copy(4, { ...mirrored, state: 'dim' }),
          mm2: mm2({ tags: [tag('lag 2s', 'amber')] }),
          billing: billing(),
          info: info('Asynchronous copy', ['> produce ack stays in eu-west', '> mirror lag ≈ 2 s = what you would lose', '# the copy trails the original']),
        },
        {
          in: link('checkout', 'eu'),
          log: link('eu', 'orders', { fromSide: 'l', toSide: 't' }),
          toMm: link('orders', 'mm2', { tone: 'pink' }),
          toCopy: link('mm2', 'copy', { tone: 'pink' }),
          read: link('orders', 'billing', { tone: 'green' }),
        },
        [
          { path: ['in', 'log'], rate: 0.55 },
          { path: ['toMm', 'toCopy'], kind: 'repl', rate: 0.4 },
          { path: ['read'], kind: 'fetch', bounce: true, back: 'record', rate: 0.35 },
        ],
      ),
    },
    {
      short: 'Connectors',
      chapter: 'technique',
      title: 'Three connectors, not a new kind of cluster',
      body: [
        'MirrorMaker 2 is built on Kafka Connect: three connectors, running on ordinary Connect workers.',
        '<span class="term">MirrorSourceConnector</span> copies the records. <span class="term">MirrorCheckpointConnector</span> works out, for each consumer group, which offset in the copy matches its committed offset in the source. <span class="term">MirrorHeartbeatConnector</span> writes a small record every second, so you can tell the mirror is alive when a topic is quiet.',
      ],
      callout: { kind: 'tip', text: 'The copy is a new topic with its own replication factor in us-east. It is not an extra replica of the eu-west partitions.' },
      changes: ['+ MirrorSourceConnector copies records', '+ MirrorCheckpointConnector translates group offsets', '+ MirrorHeartbeatConnector shows the mirror is alive'],
      metrics: { clusters: 2, ack: 4, lag: 2, replay: null },
      scene: scene(
        {
          checkout: checkout(),
          eu: eu(),
          us: us(),
          orders: orders(40, tail),
          copy: copy(4, mirrored),
          mm2: mm2({ sub: '3 connectors', tags: [tag('Connect', 'pink')] }),
          billing: billing(),
          info: info('MirrorMaker 2', ['> Source       copies records', '> Checkpoint   translates group offsets', '> Heartbeat    shows the mirror is alive', '# workers are ordinary Connect']),
        },
        {
          in: link('checkout', 'orders', { label: 'produce' }),
          toMm: link('orders', 'mm2', { tone: 'pink' }),
          toCopy: link('mm2', 'copy', { tone: 'pink' }),
          read: link('orders', 'billing', { tone: 'green' }),
        },
        [
          { path: ['in'], rate: 0.5 },
          { path: ['toMm', 'toCopy'], kind: 'repl', rate: 0.45 },
        ],
      ),
    },
    {
      short: 'Topic names',
      chapter: 'technique',
      title: 'The copy gets a prefix',
      body: [
        'MirrorMaker’s config gives each cluster a short alias: here <code>eu</code> and <code>us</code>. By default (<code>DefaultReplicationPolicy</code>) the copy is named after the source alias: <code>orders</code> from <code>eu</code> becomes <code>eu.orders</code> in us-east. A reader can always tell a copy from an original.',
        'The other choice, <code>IdentityReplicationPolicy</code>, keeps the name <code>orders</code>. That suits a one-way move to a new cluster. Never use it in both directions: each side would copy the other’s <code>orders</code> back, without end.',
      ],
      callout: { kind: 'warn', text: 'The prefix is how MirrorMaker recognises its own copies. Without it, two-way mirroring copies the copy.' },
      changes: ['~ The copy is named eu.orders, not orders', '+ The other policy keeps the name: for one-way moves only'],
      metrics: { clusters: 2, ack: 4, lag: 2, replay: null },
      scene: scene(
        {
          checkout: checkout(),
          eu: eu(),
          us: us(),
          orders: orders(40, tail),
          copy: copy(4, { ...mirrored, label: 'eu.orders' }),
          mm2: mm2({ sub: 'source alias: eu' }),
          billing: billing(),
          info: info('Replication policy', ['> DefaultReplicationPolicy    eu.orders', '> IdentityReplicationPolicy   orders', '! identity in both directions: a loop', '# the prefix tells copy from original']),
        },
        {
          in: link('checkout', 'orders'),
          toMm: link('orders', 'mm2', { tone: 'pink', label: 'eu.' }),
          toCopy: link('mm2', 'copy', { tone: 'pink' }),
          read: link('orders', 'billing', { tone: 'green' }),
        },
        [
          { path: ['in'], rate: 0.5 },
          { path: ['toMm', 'toCopy'], kind: 'repl', rate: 0.45 },
        ],
      ),
    },
    {
      short: 'Bad offset',
      chapter: 'problem',
      title: 'The group offset does not survive the move',
      body: [
        'eu-west goes down, and Billing is started in us-east against <code>eu.orders</code>. Its committed offset, 40, is no use there. The copy has its own numbering. Mirroring began after offsets 0 to 35 had expired, so the records Billing knew as 36 to 39 are offsets 0 to 3 in <code>eu.orders</code>.',
        'With no offset to resume from, Billing falls back to <code>auto.offset.reset</code>. Set to <code>earliest</code>, it replays everything the topic still holds and charges every order again. At the default, <code>latest</code>, it skips whatever was copied but not yet processed. Neither is the place it left off.',
      ],
      callout: { kind: 'warn', text: 'Failover without a translated offset is a choice between reprocessing everything and silently skipping the tail.' },
      changes: ['− eu-west is down, and Checkout with it', '~ Billing starts in us-east, reading eu.orders', '~ Its offset 40 means nothing here: with earliest it starts at 0 and replays'],
      metrics: { clusters: 2, ack: null, lag: 2, replay: { v: 'all', tone: 'bad' } },
      scene: scene(
        {
          checkout: checkout({ state: 'down' }),
          eu: eu({ state: 'down', sub: 'region lost' }),
          us: us({ tags: [tag('promoted', 'amber')] }),
          orders: orders(40, { ...tail, state: 'down', marks: [mark(40, 'left off', 'slate', 'bottom')] }),
          copy: copy(4, { ...mirrored, label: 'eu.orders', marks: [mark(0, 'group', 'red', 'bottom')], cells: { '0-3': 'hot' } }),
          mm2: mm2({ state: 'dim' }),
          billing: billing({ x: 650, sub: 'failed over', tags: [tag('replayed', 'red')] }),
          info: info('Same records, other numbers', ['> in orders (eu-west)      36 … 39', '> in eu.orders (us-east)    0 … 3', '! earliest → from 0: everything again']),
        },
        {
          read: link('copy', 'billing', { tone: 'red', label: 'from 0' }),
        },
        [{ path: ['read'], kind: 'fetch', bounce: true, back: 'dup', rate: 0.45 }],
      ),
    },
    {
      short: 'Checkpoints',
      chapter: 'technique',
      title: 'Translate the offset, then expect one more delivery',
      body: [
        'MirrorMaker had prepared for this. Every 60 seconds its checkpoint connector took Billing’s committed offset in eu-west and recorded the matching offset in <code>eu.orders</code>. This <span class="term">checkpoint</span> is kept in <code>eu.checkpoints.internal</code> in us-east.',
        'Billing had committed 40. The last checkpoint was taken one record earlier: source 39 is target 3. With <code>sync.group.offsets.enabled=true</code> (off by default), MirrorMaker has written 3 into the us-east group, so Billing starts there and reads one record again. Failover is at least once: the same order must not become a second charge.',
      ],
      callout: { kind: 'warn', text: 'The translation never overshoots. MirrorMaker records an exact match of the two offsets only every so often, by default at least once every 100 records, and rounds down in between. Expect up to a minute or a hundred records per partition again, not one.' },
      changes: ['+ Checkpoint: source 39 → target 3, synced into the us-east group', '~ Billing starts at 3, not 0: one record again','~ Replay: everything → about 60 s'],
      metrics: { clusters: 2, ack: null, lag: 2, replay: 60 },
      scene: scene(
        {
          checkout: checkout({ state: 'down' }),
          eu: eu({ state: 'down', sub: 'region lost' }),
          us: us({ tags: [tag('promoted', 'amber')] }),
          orders: orders(40, { ...tail, state: 'down', marks: [mark(40, 'committed 40', 'slate', 'bottom')] }),
          copy: copy(4, { ...mirrored, label: 'eu.orders', marks: [mark(3, 'checkpoint', 'amber', 'bottom')], cells: { 3: 'hot' } }),
          mm2: mm2({ sub: 'checkpoints', tags: [tag('every 60s', 'amber')] }),
          billing: billing({ x: 650, sub: 'starts at 3', tags: [tag('at least once', 'amber')] }),
          info: info('Offset translation', ['> checkpoint: source 39 → target 3', '> Billing had committed source 40', '! offset 3 is delivered a second time', '+ sync.group.offsets.enabled = true']),
        },
        {
          toCopy: link('mm2', 'copy', { tone: 'pink', style: 'dashed', label: 'checkpoint' }),
          read: link('copy', 'billing', { tone: 'green', label: 'from 3' }),
        },
        [{ path: ['read'], kind: 'fetch', bounce: true, back: 'record', rate: 0.35 }],
      ),
    },
    {
      short: 'One writer',
      chapter: 'tradeoff',
      title: 'Active-active on one topic does not merge',
      body: [
        'eu-west comes back and its Checkout starts producing again. The Checkout started in us-east during the outage, writing to a local <code>orders</code>, has not stopped. Both regions now write <code>orders</code> and mirror to each other: an <span class="term">active-active</span> setup.',
        'With the default prefix nothing loops: each cluster holds its own <code>orders</code> and a copy of the other’s, and MirrorMaker never copies a copy back. But customer A’s orders are split over two logs, with no order between them. With identical names it is worse: each side copies the other’s copy, without end.',
      ],
      callout: { kind: 'warn', text: 'MirrorMaker copies logs; it does not merge them. Active-active suits data whose order across regions does not matter, such as clicks. For orders, keep one writer: stop Checkout in one region, let the mirror catch up, then start it in the other.' },
      changes: ['+ eu-west is back, and Checkout writes there again', '~ Checkout in us-east is still writing, to us-east’s own orders','~ Two writers on orders: mirroring cannot merge them'],
      metrics: { clusters: 2, ack: 4, lag: { v: 2, tone: 'warn' }, replay: 60 },
      scene: scene(
        {
          checkout: checkout({ tags: [tag('writer', 'red')] }),
          eu: eu(),
          us: us(),
          orders: orders(40, { ...tail, cells: { '38-39': 'hot' } }),
          copy: copy(4, { ...mirrored, cells: { '2-3': 'hot' } }),
          mm2: mm2({ state: 'hot', sub: 'both ways' }),
          billing: billing({ sub: 'which history?' }),
          checkoutUs: checkoutUs({ tags: [tag('writer', 'red')] }),
          info: info('Two writers', ['! eu-west and us-east both write orders', '! with prefixes: two histories per key', '! with the same name: an endless loop', '> one writer per topic']),
        },
        {
          in: link('checkout', 'orders', { fromSide: 'r', toSide: 't' }),
          inUs: link('checkoutUs', 'copy', { fromSide: 't', toSide: 'b', tone: 'red' }),
          cycle: link('copy', 'orders', { style: 'fail', label: 'no merge' }),
        },
        [
          { path: ['in'], rate: 0.45 },
          { path: ['inUs'], rate: 0.45 },
          { path: ['cycle'], kind: 'fail', rate: 0.3 },
        ],
      ),
    },
    {
      short: 'Heartbeat',
      chapter: 'insight',
      title: 'A quiet topic looks like a dead mirror',
      body: [
        'Back to one writer in eu-west, with us-east as standby. At 03:00 nobody orders anything. The mirror has nothing to copy, and its lag in records is 0. A mirror that has crashed looks exactly the same.',
        'This is what the heartbeat connector is for. A record lands every second in a <code>heartbeats</code> topic in eu-west, and the mirror copies it to <code>eu.heartbeats</code> in us-east like any other topic. Alert on the age of the newest record there. Do not alert on consumer lag there: no group is supposed to be reading yet.',
      ],
      callout: { kind: 'insight', text: 'The standby region is healthy when the copy is fresh, not when a consumer group there is caught up. Nobody is consuming.' },
      changes: ['~ One writer again: eu-west. us-east is standby', '~ orders is quiet: mirror lag 2 s → 0', '+ Heartbeats still cross: their age is the signal'],
      metrics: { clusters: 2, ack: 4, lag: { v: 0, tone: 'warn' }, replay: 60 },
      scene: scene(
        {
          checkout: checkout({ state: 'dim', sub: 'night' }),
          eu: eu(),
          us: us({ sub: 'standby' }),
          orders: orders(40, { from: 40, sub: 'quiet' }),
          copy: copy(4, { from: 4, label: 'eu.orders', sub: 'quiet' }),
          mm2: mm2({ tags: [tag('beat 1s', 'green')] }),
          billing: billing({ state: 'dim', sub: 'not failed over' }),
          info: info('Is the mirror alive?', ['> age of the newest eu.heartbeats record', '> source connector: distance to log end', '# 0 records of lag proves nothing', '! lag of a standby group is expected']),
        },
        {
          beat: link('eu', 'mm2', { tone: 'pink', label: 'heartbeat', fromSide: 'b', toSide: 't', fromShift: 40, toShift: -60 }),
          toCopy: link('mm2', 'us', { tone: 'pink', fromSide: 't', toSide: 'b', fromShift: 60, toShift: -60 }),
        },
        [{ path: ['beat', 'toCopy'], kind: 'beat', rate: 0.35 }],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Spread a cluster over the zones of one region, and keep each <b>KRaft quorum in one region</b>. A broker in another region is still part of the same cluster: <code>acks=all</code> waits for it, and it cannot take over alone.</li>
          <li><b>MirrorMaker 2</b> runs on Connect and copies topics asynchronously. What it has not copied yet is what you lose.</li>
          <li>The copy is a new log, named <code>eu.orders</code> by default. The same name in both directions loops.</li>
          <li>Offsets differ between clusters. <b>Checkpoints</b> translate a group’s position, rounding down, and failover is <b>at least once</b>.</li>
          <li><b>One writer</b> per topic. Watch heartbeat age to know the mirror is alive.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Design an Order Pipeline</b>. Everything so far, put together: the shop’s order pipeline, designed end to end.' },
      changes: ['~ Orders flow again: two clusters, a prefixed copy, one writer'],
      metrics: { clusters: 2, ack: 4, lag: 2, replay: 60 },
      scene: scene(
        {
          checkout: checkout(),
          eu: eu({ tags: [tag('writer', 'green')] }),
          us: us({ sub: 'standby' }),
          orders: orders(40, tail),
          copy: copy(4, { ...mirrored, label: 'eu.orders' }),
          mm2: mm2({ tags: [tag('lag 2s', 'green')] }),
          billing: billing({ sub: 'eu-west' }),
          info: info('The shape', ['> one quorum per region', '> eu.orders is the copy', '> checkpoints, at least once', '> one writer, then promote']),
        },
        {
          in: link('checkout', 'orders'),
          toMm: link('orders', 'mm2', { tone: 'pink' }),
          toCopy: link('mm2', 'copy', { tone: 'pink' }),
          read: link('orders', 'billing', { tone: 'green' }),
        },
        [
          { path: ['in'], rate: 0.5 },
          { path: ['toMm', 'toCopy'], kind: 'repl', rate: 0.4 },
          { path: ['read'], kind: 'fetch', bounce: true, back: 'record', rate: 0.35 },
        ],
      ),
    },
  ],
};
