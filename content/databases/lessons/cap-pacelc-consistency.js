import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Shared Meridian Pay cast (icons & tones fixed per notes/databases/plan.md).
const usZone = (o = {}) =>
  zone(376, 108, 204, 152, 'US-East', { tone: 'blue', sub: 'primary', ...o });
const euZone = (o = {}) =>
  zone(376, 344, 204, 180, 'EU-West', { tone: 'slate', sub: 'replica', ...o });

const usApi = (o = {}) =>
  box(80, 114, 'US Checkout', { icon: 'card', tone: 'orange', sub: 'writes A', ...o });
const usDb = (o = {}) =>
  box(376, 114, 'US Node', { icon: 'db', tone: 'violet', sub: 'A = $500', ...o });

const euDb = (o = {}) =>
  box(376, 344, 'EU Node', { icon: 'db', tone: 'violet', sub: 'A = $500', ...o });
const euApi = (o = {}) =>
  box(80, 294, 'EU Checkout', { icon: 'card', tone: 'orange', sub: 'local traffic', ...o });
const euReader = (o = {}) =>
  box(80, 404, 'EU Reader', { icon: 'users', tone: 'slate', sub: 'reads A', ...o });

const infoPanel = (title, lines, o = {}) =>
  panel(o.x ?? 654, o.y ?? 232, title, lines, { w: 256, ...o });

// Common links across Steps 1-8.
const lUsWrite = (o = {}) =>
  link('usApi', 'usDb', { label: 'write A', fromSide: 'r', toSide: 'l', labelAt: 0.43, ...o });
const lCross = (o = {}) =>
  link('usDb', 'euDb', { label: '70 ms sync', fromSide: 'b', toSide: 't', labelAt: 0.44, heads: 'both', tone: 'teal', ...o });
const lEuWrite = (o = {}) =>
  link('euApi', 'euDb', { label: 'write A', fromSide: 'r', toSide: 'l', toShift: -12, mid: 0.62, labelAt: 0.22, ...o });
const lEuRead = (o = {}) =>
  link('euReader', 'euDb', { label: 'read A', fromSide: 'r', toSide: 'l', toShift: 12, mid: 0.62, labelAt: 0.22, ...o });

// Step 9 & Recap scene: per-table consistency tiers across US-East and EU-West.
const finalScene = scene(
  {
    usZone: zone(176, 181, 316, 326, 'US-East', { tone: 'blue', sub: 'tiered by table' }),
    usLedger: box(176, 90, 'ledger_entries', { icon: 'bank', tone: 'green', sub: 'CP · linearizable' }),
    usSettings: box(176, 186, 'merchant_settings', { icon: 'service', tone: 'blue', sub: 'Causal · RYOW' }),
    usMetrics: box(176, 282, 'page_metrics', { icon: 'chart', tone: 'violet', sub: 'AP · eventual' }),
    euZone: zone(624, 181, 316, 326, 'EU-West', { tone: 'slate', sub: 'peer / replica' }),
    euLedger: box(624, 90, 'ledger_entries', { icon: 'bank', tone: 'green', sub: 'quorum · 70 ms' }),
    euSettings: box(624, 186, 'merchant_settings', { icon: 'service', tone: 'blue', sub: 'causal chain · 2 ms' }),
    euMetrics: box(624, 282, 'page_metrics', { icon: 'chart', tone: 'violet', sub: 'async · 2 ms' }),
    info: panel(400, 438, 'Meridian Pay consistency tiers', [
      '+ ledger_entries: CP linear (70ms)',
      '> settings: Causal + RYOW (2ms)',
      '# metrics: AP eventual (2ms)',
    ]),
  },
  {
    lLedger: link('usLedger', 'euLedger', { label: 'CP · 70 ms quorum', heads: 'both', tone: 'green' }),
    lSettings: link('usSettings', 'euSettings', { label: 'causal version chain', tone: 'blue' }),
    lMetrics: link('usMetrics', 'euMetrics', { label: 'AP · async eventual', style: 'dashed', tone: 'violet' }),
  },
  [
    { path: ['lLedger'], kind: 'sql', keys: ['A'], bounce: true, back: 'ack', rate: 0.7 },
    { path: ['lSettings'], kind: 'meta', keys: ['B'], rate: 1.0 },
    { path: ['lMetrics'], kind: 'wal', keys: ['C'], rate: 1.5 },
  ],
);

export default {
  id: 'cap-pacelc-consistency',
  title: 'CAP, PACELC & Consistency Models',
  summary: 'Partitions force C vs A; healthy links trade latency vs consistency across linearizable to eventual tiers.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'net', label: 'Network state' },
    { key: 'avail', label: 'Write availability', unit: '%', better: 'higher' },
    { key: 'staleMs', label: 'Read staleness', unit: 'ms', better: 'lower' },
    { key: 'rtt', label: 'Write latency', unit: 'ms', better: 'lower' },
  ],
  legend: [
    ['sql', 'write request'],
    ['query', 'read request'],
    ['wal', 'WAL replication'],
    ['meta', 'causal / quorum'],
    ['ack', 'response / ack'],
    ['abort', 'divergent write'],
    ['fail', 'blocked / cut'],
  ],
  goals: [
    { text: 'Why a subsea network partition isolates regions into an ambiguous split', step: 2 },
    { text: 'How the CAP theorem forces CP fencing vs AP availability during splits', step: 3 },
    { text: 'Why PACELC trades latency for consistency in calm weather', step: 5 },
    { text: 'How linearizability maintains a single real-time copy', step: 6 },
    { text: 'How causal consistency preserves cause before effect locally', step: 7 },
    { text: 'How eventual consistency trades freshness and how to pick per table', step: 9 },
  ],
  quiz: [
    {
      q: 'An architecture doc claims Meridian Pay is a “CA database” offering strict consistency and 100% availability by giving up partition tolerance. Why does that fail in production?',
      options: [
        'Because strict consistency disables write-ahead logging, forcing every node to restart after a failover',
        'Because real networks drop packets and sever links, leaving only C or A when a partition strikes',
        'Because giving up partition tolerance halves disk throughput even when cross-region fiber is healthy',
        'Because CAP forces every table to stay eventual unless synchronous commits run across five regions',
      ],
      answer: 1,
      why: 'Distributed networks cannot opt out of partitions: cables break and switches drop packets. Because P happens involuntarily, CAP means choosing C or A during a partition, while healthy links follow PACELC.',
    },
    {
      q: 'Meridian Pay’s cross-Atlantic fiber snaps between US-East and EU-West. Both regions receive checkout traffic for Merchant <code>A</code> ($500 balance). How do CP and AP modes behave?',
      options: [
        'CP lets both regions debit $300 independently, while AP blocks all traffic until the fiber repairs',
        'CP waits for cross-Atlantic sync indefinitely, whereas AP moves all rows automatically to US-East',
        'CP fences one side so A cannot overspend, while AP lets both sides accept diverging local debits',
        'CP switches every write to async WAL queues, whereas AP holds distributed locks across the cut link',
      ],
      answer: 2,
      why: 'In CP mode, the fenced side rejects writes (reducing availability) so A’s balance stays single-copy safe. In AP mode, both regions commit locally and A can spend the same $500 twice on divergent copies.',
    },
    {
      q: 'The subsea cable is healthy again, yet EU Checkout writes take 70 ms with cross-region sync enabled versus 2 ms locally. Which branch of PACELC explains this cost?',
      options: [
        'The E-L/C branch: even without partitions, normal writes trade low latency against cross-region consistency',
        'The P-A/C branch: healthy links still require fencing half the cluster before committing local queries',
        'The C-A branch: removing partitions lets databases achieve linearizability with zero cross-region RTT',
        'The L-P branch: local 2 ms writes automatically replay WAL records across continents in parallel',
      ],
      answer: 0,
      why: 'CAP only covers partitions, whereas PACELC adds Else (E): in calm weather a cluster still trades low Latency (2 ms local reply) against Consistency (waiting 70 ms for remote acknowledgment).',
    },
    {
      q: 'In Meridian Pay, a customer’s $100 charge triggers an automated refund seconds later. Every region must see the charge before the refund, yet independent writes for Merchant <code>B</code> should commit locally in 2 ms. Which model fits?',
      options: [
        'Eventual consistency, because async timers guarantee dependent events always arrive in strict order',
        'AP split mode, because discarding cross-region links lets both regions reconcile refunds without clocks',
        'Linearizability, because single-copy real-time order eliminates all cross-region round trips on writes',
        'Causal consistency, because version metadata orders dependent events while independent writes stay local',
      ],
      answer: 3,
      why: 'Causal consistency tracks cause-before-effect chains (“charge then refund”) across nodes without forcing unrelated writes for Merchant B to wait on global linearizable coordination.',
    },
    {
      q: 'Meridian Pay assigns consistency tiers to three tables: <code>ledger_entries</code>, <code>merchant_settings</code>, and <code>page_metrics</code>. Which assignment safely avoids double-spends without slowing down analytics counters?',
      options: [
        'Make ledger_entries AP eventual for fast payouts, and put page_metrics on CP linearizable quorums',
        'Keep ledger_entries CP linearizable, settings causal with RYOW, and page_metrics AP eventual',
        'Run all three tables on AP eventual consistency so EU and US dashboards never pay 70 ms RTT',
        'Run all three tables on CP linearizability so dashboard counters never lag even by a millisecond',
      ],
      answer: 1,
      why: 'Money movement in ledger_entries needs CP linearizability to prevent double-spends. Merchant settings work cleanly with causal/read-your-own-writes, and view counters in page_metrics tolerate AP eventual lag.',
    },
  ],
  steps: [
    {
      short: 'Two regions',
      chapter: 'setup',
      title: 'Two regions connected by calm cross-Atlantic fiber',
      body: [
        'Meridian Pay runs database nodes in <b>US-East</b> and <b>EU-West</b> across a cross-Atlantic link with a <code>70 ms</code> round-trip time (illustrative).',
        'During calm weather, synchronous replication keeps Merchant <code>A</code>’s <code>$500</code> balance identical in both regions with zero stale reads and 100% write availability.',
      ],
      callout: {
        kind: 'insight',
        text: 'When the network is healthy, synchronous replication looks both fresh and available. The real design forces show up when a link fails or latency matters.',
      },
      metrics: { net: { v: 'healthy', tone: 'good' }, avail: 100, staleMs: 0, rtt: 70 },
      scene: scene(
        {
          usZone: usZone(),
          usApi: usApi({ sub: 'writes A=$500' }),
          usDb: usDb({ sub: 'primary · A=$500' }),
          euZone: euZone(),
          euDb: euDb({ tags: [tag('sync replica', 'green')] }),
          euReader: euReader({ sub: 'reads A=$500' }),
          info: infoPanel('Calm-weather baseline', [
            '+ Cross-Atlantic RTT:  70 ms',
            '+ Sync WAL replica:    0 ms stale',
            '+ Write availability:  100%',
            '# Illustrative baseline numbers',
          ]),
        },
        {
          usW: lUsWrite({ label: 'write $500' }),
          cross: lCross({ label: '70 ms sync' }),
          euR: lEuRead({ label: 'reads $500', toShift: 0 }),
        },
        [
          { path: ['usW', 'cross'], kind: 'sql', keys: ['A'], bounce: true, back: 'ack', rate: 0.9 },
          { path: ['euR'], kind: 'query', bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Fiber cut',
      chapter: 'problem',
      title: 'A subsea cable snaps and isolates both regions',
      body: [
        'A subsea fiber cut causes a <span class="term">network partition</span>: a link failure splitting a cluster into isolated node groups that cannot communicate.',
        'Both <b>US Checkout</b> and <b>EU Checkout</b> still send local requests. Neither database node can tell if the other crashed or is merely unreachable across the severed cable.',
      ],
      callout: {
        kind: 'warn',
        text: 'Inside a partitioned node, silence is ambiguous: a dead peer and a cut cable look identical.',
      },
      changes: [
        '+ EU Checkout sends local traffic to EU Node',
        '~ Cross-region link cut between US Node and EU Node',
        '~ Network state healthy → split',
        '~ Write availability, Read staleness, and Write latency undecided on split',
      ],
      metrics: { net: { v: 'split', tone: 'bad' }, avail: null, staleMs: null, rtt: null },
      scene: scene(
        {
          usZone: usZone({ sub: 'isolated half' }),
          usApi: usApi(),
          usDb: usDb({ sub: 'A = $500 · split' }),
          euZone: euZone({ sub: 'isolated half' }),
          euDb: euDb({ tags: [tag('peer unreachable', 'amber')] }),
          euApi: euApi(),
          euReader: euReader(),
          info: infoPanel('Ambiguous silence on split', [
            '! Subsea fiber cut: drops packets',
            '! US-East receives local writes',
            '! EU-West receives local traffic',
            '# Must pick safety (C) or uptime',
          ]),
        },
        {
          usW: lUsWrite(),
          cross: lCross({ label: 'link cut', style: 'fail', heads: 'none' }),
          euW: lEuWrite({ tone: 'orange' }),
          euR: lEuRead(),
        },
        [
          { path: ['usW'], kind: 'sql', keys: ['A'], rate: 0.9 },
          { path: ['cross'], kind: 'fail', rate: 1.0 },
          { path: ['euW'], kind: 'sql', keys: ['A'], rate: 0.9 },
        ],
      ),
    },
    {
      short: 'CAP (CP)',
      chapter: 'solution',
      title: 'CAP (CP): fence one side to protect consistency',
      body: [
        'The <span class="term">CAP theorem</span> proves that during a network partition, nodes pick consistency (fresh reads or error) or availability (reachable nodes still answer).',
        'In <b>CP</b> mode, a tiebreaker witness lets <b>US-East</b> commit <code>A = $400</code> while fencing <b>EU-West</b>. Half the cluster stops taking writes so Merchant <code>A</code>’s balance never diverges.',
      ],
      callout: {
        kind: 'tip',
        text: 'Notice why “pick 2 of 3” misleads: you cannot turn off partitions. CAP only decides <b>C vs A</b> while a link is cut.',
      },
      changes: [
        '~ EU Node fenced (refuses writes and stale reads)',
        '~ Write availability → 50%',
        '~ Read staleness → 0 ms',
      ],
      metrics: { net: { v: 'split', tone: 'bad' }, avail: { v: 50, tone: 'warn' }, staleMs: 0, rtt: null },
      scene: scene(
        {
          usZone: usZone({ sub: 'majority · CP' }),
          usApi: usApi({ sub: 'debit $100' }),
          usDb: usDb({ sub: 'CP · A = $400' }),
          euZone: euZone({ state: 'dim', sub: 'fenced' }),
          euDb: euDb({ state: 'down', sub: 'fenced · 503', tags: [tag('fenced · no r/w', 'red')] }),
          euApi: euApi({ sub: '503 rejected' }),
          euReader: euReader({ state: 'dim', sub: 'blocked' }),
          info: infoPanel('CAP under partition: CP', [
            '+ US-East commits A = $400 safely',
            '! EU-West fenced: 503 on writes',
            '+ Zero balance drift across nodes',
            '# Required for ledger balances',
          ]),
        },
        {
          usW: lUsWrite({ label: 'write $400', tone: 'green' }),
          cross: lCross({ label: 'partition', style: 'fail', heads: 'none' }),
          euW: lEuWrite({ label: '503 fenced', style: 'fail' }),
          euR: lEuRead({ label: 'fenced', style: 'fail' }),
        },
        [
          { path: ['usW'], kind: 'sql', keys: ['A'], bounce: true, back: 'ack', rate: 1.0 },
          { path: ['euW'], kind: 'fail', rate: 0.9 },
          { path: ['euR'], kind: 'fail', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'CAP (AP)',
      chapter: 'tradeoff',
      title: 'CAP (AP): keep both regions writable and let copies drift',
      body: [
        'Flip to <b>AP</b> mode: both regions ignore the missing peer and commit local requests in <code>2 ms</code> (illustrative, <code>Write availability 100%</code>).',
        'US Checkout debits <code>$300</code> (<code>A = $200</code>), while EU Checkout also debits <code>$300</code> (<code>A = $200</code>). Merchant <code>A</code> just spent <code>$600</code> against one <code>$500</code> balance, and stale reads drift past <code>5,000 ms</code> (illustrative).',
      ],
      callout: {
        kind: 'warn',
        text: 'AP keeps every checkout button returning 200 OK while silently inventing money on disconnected copies.',
      },
      changes: [
        '~ EU Node accepts local writes despite split',
        '~ Write availability 50 → 100%',
        '~ Read staleness 0 → 5,000 ms (diverged copies)',
        '~ Write latency → 2 ms (local AP writes)',
      ],
      metrics: { net: { v: 'split', tone: 'bad' }, avail: { v: 100, tone: 'good' }, staleMs: { v: 5000, tone: 'bad' }, rtt: 2 },
      scene: scene(
        {
          usZone: usZone({ sub: 'AP · writes on' }),
          usApi: usApi({ sub: 'debit $300' }),
          usDb: usDb({ sub: 'A = $200 (split)' }),
          euZone: euZone({ tone: 'amber', sub: 'AP · writes on' }),
          euDb: euDb({ sub: 'A = $200', tags: [tag('diverged copy', 'amber')] }),
          euApi: euApi({ sub: 'debit $300' }),
          euReader: euReader({ sub: 'misses US' }),
          info: infoPanel('CAP under partition: AP', [
            '+ 100% available in both regions',
            '! US: $500 - $300 = $200',
            '! EU: $500 - $300 = $200',
            '! Overdraft: $600 spent on $500',
          ]),
        },
        {
          usW: lUsWrite({ label: 'debit $300', tone: 'amber' }),
          cross: lCross({ label: 'partition', style: 'fail', heads: 'none' }),
          euW: lEuWrite({ label: 'debit $300', tone: 'amber' }),
          euR: lEuRead({ label: 'sees $200', tone: 'amber' }),
        },
        [
          { path: ['usW'], kind: 'abort', keys: ['A'], bounce: true, back: 'ack', rate: 1.0 },
          { path: ['euW'], kind: 'abort', keys: ['A'], bounce: true, back: 'ack', rate: 1.0 },
          { path: ['euR'], kind: 'query', bounce: true, back: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'PACELC',
      chapter: 'insight',
      title: 'PACELC: trading latency for consistency in calm weather',
      body: [
        'The subsea link heals, yet CAP misses what happens every normal millisecond when networks are healthy.',
        'The <span class="term">PACELC</span> rule extends CAP: on P (partition), pick A (availability) or C (consistency); else (E), trade L (latency) against C (consistency).',
        'Paying the <code>70 ms</code> cross-Atlantic round trip keeps reads fresh; replying locally in <code>2 ms</code> (illustrative) lets replicas lag behind.',
      ],
      callout: {
        kind: 'insight',
        text: 'Most systems hit the <b>E</b> branch 99.99% of the time: your everyday p99 latency comes from choosing <b>L</b> vs <b>C</b>, not partitions.',
      },
      changes: [
        '~ Subsea link repaired (Network state → healthy)',
        '~ Read staleness 5,000 → 0 ms',
        '~ Write latency 2 → 70 ms (EC cross-region sync)',
      ],
      metrics: { net: { v: 'healthy', tone: 'good' }, avail: 100, staleMs: 0, rtt: 70 },
      scene: scene(
        {
          usZone: usZone({ sub: 'PC / EC quorum' }),
          usApi: usApi({ sub: 'writes A=$400' }),
          usDb: usDb({ sub: 'A = $400 · 70 ms' }),
          euZone: euZone({ sub: 'synced peer' }),
          euDb: euDb({ sub: 'A = $400', tags: [tag('70 ms sync', 'green')] }),
          euApi: euApi({ state: 'dim', sub: 'local writes off' }),
          euReader: euReader({ sub: 'reads A=$400' }),
          info: infoPanel('PACELC decision matrix', [
            '> P (split):  choose A vs C',
            '> E (calm):   choose L vs C',
            '  EC (safe):  70 ms cross-RTT',
            '  EL (fast):   2 ms local ack',
          ]),
        },
        {
          usW: lUsWrite({ label: 'write $400' }),
          cross: lCross({ label: '70 ms quorum' }),
          euW: lEuWrite({ label: 'writes off', style: 'off' }),
          euR: lEuRead({ label: 'reads $400' }),
        },
        [
          { path: ['usW', 'cross'], kind: 'meta', keys: ['A'], bounce: true, back: 'ack', rate: 0.9 },
          { path: ['euR'], kind: 'query', bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Linearizable',
      chapter: 'technique',
      title: 'Linearizability: one global copy in real time',
      body: [
        'Under <span class="term">linearizability</span>, once a write completes, every subsequent read anywhere returns that value or a newer one, preserving a single-copy real-time illusion.',
        'Raft quorum reads enforce this recency by paying the <code>70 ms</code> round trip. In PostgreSQL, setting <code>synchronous_commit</code> (default is <code>on</code>) to <code>remote_apply</code> with <code>synchronous_standby_names</code> and leader fencing does the same.',
      ],
      callout: {
        kind: 'tip',
        text: 'Inspect connected WAL senders and lag with <code>pg_stat_replication</code>; only <code>remote_apply</code> waits until the standby replays pages before returning <code>COMMIT</code>.',
      },
      changes: [
        '~ US and EU nodes enforce remote_apply / quorum recency',
        '~ EU Reader guaranteed to see $400 after t1 commit',
        '− Local EU write link removed (EU Checkout routes to US)',
      ],
      metrics: { net: { v: 'healthy', tone: 'good' }, avail: 100, staleMs: 0, rtt: 70 },
      scene: scene(
        {
          usZone: usZone({ sub: 'leader · sync' }),
          usApi: usApi({ sub: 't1: write $400' }),
          usDb: usDb({ sub: 't1: A = $400' }),
          euZone: euZone({ sub: 'remote_apply' }),
          euDb: euDb({ sub: 't2: A = $400', tags: [tag('linearizable', 'green')] }),
          euApi: euApi({ state: 'dim', sub: 'routes to US' }),
          euReader: euReader({ sub: 't2: never $500' }),
          info: infoPanel('Linearizability (real time)', [
            '+ t1: US commits A = $400 (70ms)',
            '+ t2: EU reads $400 or newer',
            '+ Never returns stale $500 again',
            '# Strongest single-key guarantee',
          ]),
        },
        {
          usW: lUsWrite({ label: 't1 write $400', tone: 'green' }),
          cross: lCross({ label: 'remote_apply', tone: 'green' }),
          euR: lEuRead({ label: 't2: $400', tone: 'green' }),
        },
        [
          { path: ['usW', 'cross'], kind: 'sql', keys: ['A'], bounce: true, back: 'ack', rate: 0.9 },
          { path: ['euR'], kind: 'query', bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Causal order',
      chapter: 'technique',
      title: 'Causal consistency: preserve cause before effect',
      body: [
        'With <span class="term">causal consistency</span>, cause-and-effect operations appear in the same order on every node, while unrelated writes proceed locally without global coordination.',
        'Version metadata ensures EU reads see Merchant <code>A</code>’s charge (<code>v1</code>) before its refund (<code>v2</code>). Meanwhile, unrelated writes for Merchant <code>B</code> commit locally in <code>2 ms</code> (illustrative).',
      ],
      changes: [
        '~ Write latency 70 → 2 ms (local causal commit)',
        '~ Read staleness 0 → 70 ms (async causal stream)',
        '~ EU Checkout writes unrelated Merchant B locally',
      ],
      metrics: { net: { v: 'healthy', tone: 'good' }, avail: 100, staleMs: 70, rtt: 2 },
      scene: scene(
        {
          usZone: usZone({ sub: 'writer A · causal' }),
          usApi: usApi({ sub: 'charge→refund' }),
          usDb: usDb({ sub: 'A: v1 → v2' }),
          euZone: euZone({ sub: 'local writer B' }),
          euDb: euDb({ sub: 'A: v1→v2 · B: v1', tags: [tag('causal order', 'blue')] }),
          euApi: euApi({ sub: 'writes B 2ms' }),
          euReader: euReader({ sub: 'sees v1 → v2' }),
          info: infoPanel('Causal consistency (v1 → v2)', [
            '+ v1 charge arrives before v2',
            '+ Unrelated B commits in 2 ms',
            '# No cross-region write lock',
            '# Async causal stream (~70 ms)',
          ]),
        },
        {
          usW: lUsWrite({ label: 'v1 → v2 (A)', tone: 'blue' }),
          cross: lCross({ label: 'causal v1→v2', style: 'dashed', heads: 'end', tone: 'blue' }),
          euW: lEuWrite({ label: 'write B 2ms', tone: 'green' }),
          euR: lEuRead({ label: 'reads v1→v2', tone: 'blue' }),
        },
        [
          { path: ['usW'], kind: 'sql', keys: ['A'], bounce: true, back: 'ack', rate: 0.9 },
          { path: ['cross'], kind: 'meta', keys: ['A'], rate: 0.9 },
          { path: ['euW'], kind: 'sql', keys: ['B'], bounce: true, back: 'ack', rate: 1.2 },
          { path: ['euR'], kind: 'query', bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Eventual',
      chapter: 'tradeoff',
      title: 'Eventual consistency: fast local writes, temporary drift',
      body: [
        'Under <span class="term">eventual consistency</span>, updates replicate asynchronously with no real-time or causal barrier, so replicas temporarily disagree and converge only after writes stop.',
        'Both regions acknowledge view counters in <code>2 ms</code>, while <b>EU Reader</b> sees <code>101</code> instead of <code>104</code> (<code>Read staleness</code> <code>500 ms</code>, illustrative). That works for dashboard counters, but breaks double-entry balances.',
      ],
      callout: {
        kind: 'warn',
        text: 'Eventual consistency makes no recency or ordering promise while traffic is flowing; convergence is guaranteed only once writes cease.',
      },
      changes: [
        '~ Cross-region sync switched to unordered async replication',
        '~ Read staleness 70 → 500 ms',
      ],
      metrics: { net: { v: 'healthy', tone: 'good' }, avail: 100, staleMs: { v: 500, tone: 'warn' }, rtt: 2 },
      scene: scene(
        {
          usZone: usZone({ sub: '2 ms writes' }),
          usApi: usApi({ sub: 'views A = 104' }),
          usDb: usDb({ sub: 'views A = 104' }),
          euZone: euZone({ sub: 'lagging peer' }),
          euDb: euDb({ sub: 'views A = 101', tags: [tag('500 ms behind', 'amber')] }),
          euApi: euApi({ sub: 'writes 2ms' }),
          euReader: euReader({ sub: 'sees stale' }),
          info: infoPanel('Eventual consistency', [
            '+ 2 ms local writes in US and EU',
            '! EU sees 101 while US has 104',
            '# Converges only if writes stop',
            '! Unsafe for money balances',
          ]),
        },
        {
          usW: lUsWrite({ label: '2 ms local', tone: 'green' }),
          cross: lCross({ label: 'async ~500 ms', style: 'dashed', heads: 'end', tone: 'amber' }),
          euW: lEuWrite({ label: '2 ms local', tone: 'green' }),
          euR: lEuRead({ label: 'stale 101', tone: 'amber' }),
        },
        [
          { path: ['usW'], kind: 'sql', keys: ['A'], bounce: true, back: 'ack', rate: 1.2 },
          { path: ['cross'], kind: 'wal', keys: ['A'], rate: 0.6 },
          { path: ['euW'], kind: 'sql', keys: ['B'], bounce: true, back: 'ack', rate: 1.2 },
          { path: ['euR'], kind: 'query', bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Per table',
      chapter: 'technique',
      title: 'Match each table to the weakest safe consistency model',
      body: [
        'Meridian Pay does not apply one dogma to every table. Instead, each workload picks the lowest latency model that still protects its invariants.',
        '<code>ledger_entries</code> pays the <code>70 ms</code> CP quorum cost so money never double-spends. Meanwhile, <code>merchant_settings</code> uses causal ordering with read-your-own-writes, and <code>page_metrics</code> stays AP eventual at <code>2 ms</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'Pay the 70 ms linearizable cost only on financial state and strict uniqueness; keep preferences causal and analytics eventual.',
      },
      changes: [
        '+ ledger_entries, merchant_settings, and page_metrics tiers',
        '~ Read staleness and Write latency vary per table',
        '− US/EU Checkout, Reader, and Node boxes replaced by per-table tiers',
      ],
      metrics: { net: { v: 'healthy', tone: 'good' }, avail: 100, staleMs: null, rtt: null },
      scene: finalScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'CAP, PACELC, and consistency tiers',
      body: [
        '<ul class="takeaways">' +
          '<li><b>Partitions force C vs A:</b> CAP means choosing CP fencing or AP divergence when links split.</li>' +
          '<li><b>PACELC covers calm weather:</b> healthy links still trade 2 ms local latency against 70 ms consistency.</li>' +
          '<li><b>Linearizability enforces recency:</b> consensus or <code>synchronous_commit = remote_apply</code> stops stale reads.</li>' +
          '<li><b>Causal vs eventual:</b> causal keeps dependent order locally; eventual converges only when writes stop.</li>' +
          '<li><b>Tier per table:</b> CP linearizable for <code>ledger_entries</code>, causal for settings, AP eventual for metrics.</li>' +
          '</ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Leader Election &amp; Consensus with Raft</b>. How distributed nodes actually elect one leader and commit logs safely across failures.',
      },
      metrics: { net: { v: 'healthy', tone: 'good' }, avail: 100, staleMs: null, rtt: null },
      scene: finalScene,
    },
  ],
};
