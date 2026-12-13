import { box, log, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: shoppers, Product page app server, the Cache zone in memory (top),
// optional NVMe flash tier (step 8), Database (right), Profiler (bottom-left),
// and the MRC / diagnostic panel (bottom-right).
const shoppers = (o = {}) => box(72, 210, 'Shoppers', { icon: 'users', tone: 'orange', sub: '1,000 req/s', ...o });
const app = (o = {}) => box(235, 210, 'Product page', { icon: 'service', tone: 'blue', sub: 'app server', ...o });
const cache = (sub, o = {}) => zone(545, 92, 410, 118, 'Cache', { tone: 'teal', sub, ...o });
const entries = (keys, o = {}) => log(515, 110, 'entries', { slots: 6, to: keys.length, keys: keys.split(''), offsets: false, tone: 'teal', ...o });
const db = (o = {}) => box(720, 210, 'Database', { icon: 'db', tone: 'violet', sub: '10,000 SKUs', ...o });
const nvme = (o = {}) => box(490, 282, 'NVMe tier', { icon: 'disk', tone: 'teal', sub: 'extstore · cold tail', ...o });
const profiler = (o = {}) => box(235, 400, 'Profiler', { icon: 'chart', tone: 'blue', sub: 'SHARDS · ghost · HLL', ...o });
const info = (title, lines, o = {}) => panel(575, 412, title, lines, { w: 340, ...o });

const req = link('shoppers', 'app', { label: 'GET' });
const toCache = (o = {}) => link('app', 'cache', { label: 'look up', fromSide: 't', toSide: 'l', ...o });
const toDb = (o = {}) => link('app', 'db', { label: 'on a miss', fromSide: 'r', toSide: 'l', ...o });
const toNvme = (o = {}) => link('app', 'nvme', { label: 'tail read', fromSide: 'r', fromShift: 14, toSide: 'l', style: 'dashed', ...o });
const nvmeToDb = (o = {}) => link('nvme', 'db', { label: 'cold miss', fromSide: 'r', toSide: 'b', style: 'dashed', ...o });
const toProfiler = (o = {}) => link('app', 'profiler', { label: 'sample', labelAt: 0.28, fromSide: 'b', toSide: 't', style: 'dashed', ...o });
const plotMrc = (o = {}) => link('profiler', 'info', { label: 'MRC', fromSide: 'r', toSide: 'l', style: 'dashed', ...o });

const reads = (missWeight, rate = 3, failMiss = false) => [{
  paths: [
    { path: ['req', 'toCache'], weight: +(1 - missWeight).toFixed(3) },
    { path: ['req', 'toCache', '-toCache', 'toDb'], weight: +missWeight.toFixed(3), ...(failMiss ? { kind: 'fail' } : {}) },
  ],
  pick: 'weights',
  kind: 'query',
  bounce: true,
  back: 'ack',
  rate,
}];

const sampleFlow = (rate = 0.7) => ({ path: ['toProfiler'], kind: 'meta', rate });

export default {
  id: 'working-set-mrc',
  title: 'Working Set Sizing, Cache Cliffs & Miss Ratio Curves',
  summary: 'Size caches with Miss Ratio Curves: avoid LRU cache cliffs, target the knee, and stop before flat plateaus.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'capacity', label: 'Cache capacity', unit: 'items' },
    { key: 'workingSet', label: 'Working set', unit: 'items' },
    { key: 'hit', label: 'Hit rate', unit: '%', better: 'higher' },
    { key: 'dbLoad', label: 'Database load', unit: 'q/s', better: 'lower' },
  ],
  legend: [
    ['query', 'request'],
    ['ack', 'response'],
    ['meta', 'key sample'],
    ['http', 'NVMe read'],
    ['fail', 'cliff overload'],
  ],
  // Steps 1–2 show the same active entries; step 3 swaps to BCDEFG to illustrate cyclic tail eviction;
  // step 10 keeps the settled continuous-MRC scene.
  checks: { ignore: ['continuity@step 3'] },
  goals: [
    { text: 'Why falling 5% short of a cyclic working set triggers a cache cliff', step: 2 },
    { text: 'Why LRU thrashing evicts every entry right before its next reuse', step: 3 },
    { text: 'How SHARDS, ghost lists, and HyperLogLog plot a Miss Ratio Curve online', step: 4 },
    { text: 'Sizing past the knee with headroom, and stopping before the flat plateau', step: 6 },
    { text: 'Tiering the cold long tail to NVMe instead of over-provisioning DRAM', step: 8 },
    { text: 'Tracking workload shifts continuously before a new cliff hits', step: 9 },
  ],
  quiz: [
    {
      q: 'A service runs an LRU cache of 1,900 items while 92% of reads cycle steadily over 2,000 hot products. What happens to the hit rate?',
      options: [
        'It reaches about 95% of 92%, around 87%, because 1,900 items still fit',
        'It collapses near 0% because each hot item is evicted right before reuse',
        'It holds steady at 92% by automatically promoting the top 1,900 hot items',
        'It alternates between 50% and 92% as half of the hot items stay pinned',
      ],
      answer: 1,
      why: 'Under LRU, a cyclic 2,000-item working set needs all 2,000 slots. At 1,900 slots, item #0 falls off the LRU tail 100 requests before its next read, triggering continuous thrashing (0.2% hits in our simulation).',
    },
    {
      q: 'Why does an online profiler use SHARDS spatial sampling or HyperLogLog counters instead of running ten full shadow caches?',
      options: [
        'Full shadow caches can only simulate LRU and fail on modern FIFO policies',
        'Spatial sampling forces all traffic through one shard to smooth out spikes',
        'HyperLogLog stores full cached payloads so misses never touch the database',
        'They estimate reuse distances across many sizes using tiny metadata memory',
      ],
      answer: 3,
      why: 'Running ten full caches wastes 10× RAM on duplicate values. Sampling a small fraction of hashed keys (SHARDS) or tracking metadata-only ghost lists and HyperLogLog cardinalities plots the whole Miss Ratio Curve in megabytes.',
    },
    {
      q: 'On your Miss Ratio Curve for 1,000 req/s, 2,500 items gives 90.7% hits and 4,000 items gives 92.1% hits, while the database handles 400 q/s. Which size fits best?',
      options: [
        '2,500 items: past the knee with headroom, keeping DB load well under limit',
        '4,000 items: buying 60% more RAM eliminates nearly half of all misses left',
        '1,900 items: right below the cliff so LRU rotates entries faster under load',
        '10,000 items: caching the uniform tail in DRAM removes all database traffic',
      ],
      answer: 0,
      why: 'At 2,500 items the database sees 93 q/s, safely below 400 q/s. Moving to 4,000 items buys 60% more cache for +1.4% hits (14 of 93 q/s saved, only 15% of remaining misses) on the plateau.',
    },
    {
      q: 'After sizing at the knee, 8% of requests still miss across a 100-GiB cold tail that grows during sales. What is the most balanced plan?',
      options: [
        'Double DRAM every quarter so 100% of historical cold items always stay cached',
        'Disable eviction with noeviction so the working set never triggers a cache cliff',
        'Leave rare tail misses at DB or tier to NVMe, and watch the live MRC for shifts',
        'Switch to a 5 s TTL on every item so stale tail entries rotate out much quicker',
      ],
      answer: 2,
      why: 'Cramming a huge uniform tail into DRAM wastes memory on the flat plateau. Keep the hot working set in DRAM, leave light tail misses at the DB or spill them to NVMe, and track the MRC continuously so autoscaling catches working-set growth before a cliff.',
    },
  ],
  steps: [
    {
      short: 'Healthy',
      chapter: 'setup',
      title: 'A right-sized cache handles the shop cleanly',
      body: [
        'The shop serves 1,000 requests a second (illustrative), and the database handles up to 400 q/s. On 92% of reads, shoppers cycle across 1,600 hot products; 8% touch an 8,000-item tail.',
        'The active entries reused in a window form the <span class="term">working set</span>. At 1,900 LRU slots, all 1,600 hot products fit with 300 slots to spare.',
        'In our trace simulation, LRU hits 90.4% (9.6% miss), leaving 96 q/s for the database.',
      ],
      metrics: { capacity: 1900, workingSet: 1600, hit: 90.4, dbLoad: 96 },
      scene: scene(
        {
          shoppers: shoppers(),
          app: app(),
          cache: cache('1,900 items · LRU'),
          entries: entries('ABCDEF', { badge: { text: '90.4% hit', tone: 'green' } }),
          db: db({ load: 0.24 }),
          info: info('Workload & cache fit (120k trace)', [
            '  working set: 1,600 hot items (92%)',
            '  long tail:   8,000 items (8%)',
            '+ capacity:    1,900 (+300 spare)',
            '+ DB load:     96 q/s (< 400 limit)',
          ]),
        },
        { req, toCache: toCache(), toDb: toDb({ label: '9.6% miss' }) },
        reads(0.096, 2.2),
      ),
    },
    {
      short: 'Cache cliff',
      chapter: 'problem',
      title: 'Falling 5% short triggers a cache cliff',
      body: [
        'Seasonal items lift the active working set from 1,600 to 2,000 products. The 1,900-item cache is now just 100 items (5%) too small.',
        'Simulated hits plunge from 90.4% to 0.2% (99.8% miss), sending 998 q/s to the database.',
        'This sudden collapse just below the working set is a <span class="term">cache cliff</span>.',
      ],
      callout: { kind: 'warn', text: 'At Cap = 1,500, LRU hit 0.1% (99.9% miss). At Cap = 1,900, it hit 0.2%. Extra slots below the cliff bought almost nothing.' },
      changes: ['~ Working set 1,600 → 2,000 items', '~ Cache short by 5% (100 items)', '~ Hit rate 90.4 → 0.2%', '~ Database load 96 → 998 q/s, overloaded'],
      metrics: { capacity: 1900, workingSet: 2000, hit: { v: 0.2, tone: 'bad' }, dbLoad: { v: 998, tone: 'bad' } },
      scene: scene(
        {
          shoppers: shoppers(),
          app: app(),
          cache: cache('1,900 items · full'),
          entries: entries('ABCDEF', { cells: { '0-5': 'dim' }, badge: { text: '0.2% hit', tone: 'red' } }),
          db: db({ load: 1, state: 'hot', tags: [tag('overloaded', 'red')] }),
          info: info('Cache cliff at Cap = 1,900', [
            '  working set: 2,000 items',
            '! capacity:    1,900 (-5% short)',
            '! LRU hit:     0.2% (miss 99.8%)',
            '! DB load:     998 q/s (> 400 max)',
          ]),
        },
        { req, toCache: toCache(), toDb: toDb({ label: '99.8% miss', tone: 'red' }) },
        reads(0.998, 3.4, true),
      ),
    },
    {
      short: 'Thrashing',
      chapter: 'insight',
      title: 'LRU thrashing evicts every entry right before reuse',
      body: [
        'Why did missing 100 slots out of 2,000 erase nearly every hit? In a cyclic working set, 1,999 other hot items arrive before item #0 repeats.',
        'With only 1,900 LRU slots, #0 hits the tail and is evicted 100 reads too soon.',
        'Every hot item misses and evicts the next one: continuous churn called <span class="term">thrashing</span>.',
      ],
      callout: { kind: 'insight', text: 'A single hit-rate counter cannot warn you early. At 1,900 slots the cache stays full while every entry dies before reuse.' },
      changes: ['~ Entries churn: A evicted as G loads', '~ Panel: 2,000-item cyclic eviction loop'],
      metrics: { capacity: 1900, workingSet: 2000, hit: { v: 0.2, tone: 'bad' }, dbLoad: { v: 998, tone: 'bad' } },
      scene: scene(
        {
          shoppers: shoppers(),
          app: app(),
          cache: cache('1,900 items · thrashing'),
          entries: entries('BCDEFG', { cells: { 0: 'dim', 5: 'hot' }, badge: { text: 'evicts before reuse', tone: 'red' } }),
          db: db({ load: 1, state: 'hot', tags: [tag('overloaded', 'red')] }),
          info: info('Why 1,900 < 2,000 gives 0.2%', [
            '  req    1: load #0 into head',
            '  req 1901: #0 evicted at tail',
            '! req 2001: #0 misses by 100 items',
            '# every hot item repeats this miss',
          ]),
        },
        { req, toCache: toCache(), toDb: toDb({ label: '99.8% miss', tone: 'red' }) },
        reads(0.998, 3.4, true),
      ),
    },
    {
      short: 'MRC sampling',
      chapter: 'technique',
      title: 'Plot a Miss Ratio Curve online with lightweight sampling',
      body: [
        'A <span class="term">Miss Ratio Curve</span> (MRC) plots miss rate across capacities. Running ten shadow caches wastes 10× RAM, so Profiler samples cheaply.',
        '<span class="term">SHARDS</span> tracks reuse distances on a 0.1% key-hash slice. Key-only <span class="term">ghost lists</span> spot misses larger caches avoid. <span class="term">HyperLogLog</span> counters estimate unique keys in kilobytes.',
      ],
      callout: { kind: 'tip', text: 'Valkey 9 and Redis 8 ship HyperLogLog counters (<code>hll-sparse-max-bytes</code> defaults to <code>3000</code>) tracking millions of keys in ~12 KiB.' },
      changes: ['+ Profiler sampling 0.1% of key stream', '+ Simulated MRC table plotted'],
      metrics: { capacity: 1900, workingSet: 2000, hit: { v: 0.2, tone: 'bad' }, dbLoad: { v: 998, tone: 'bad' } },
      scene: scene(
        {
          shoppers: shoppers(),
          app: app(),
          cache: cache('1,900 items · thrashing'),
          entries: entries('BCDEFG', { cells: { 0: 'dim', 5: 'hot' }, badge: { text: '0.2% hit', tone: 'red' } }),
          db: db({ load: 1, state: 'hot', tags: [tag('overloaded', 'red')] }),
          profiler: profiler({ tags: [tag('0.1% sampled', 'blue')] }),
          info: info('Simulated MRC (120k trace)', [
            '! cap 1500 → 99.9% miss (0.1% hit)',
            '! cap 1900 → 99.8% miss (0.2% hit)',
            '+ cap 2000 → 16.6% miss (83.4% hit)',
            '+ cap 2500 →  9.3% miss (90.7% hit)',
            '  cap 4000 →  7.9% miss (92.1% hit)',
          ]),
        },
        { req, toCache: toCache(), toDb: toDb({ label: '99.8% miss', tone: 'red' }), toProfiler: toProfiler(), plotMrc: plotMrc() },
        [...reads(0.998, 3.4, true), sampleFlow()],
      ),
    },
    {
      short: 'At the cliff',
      chapter: 'solution',
      title: 'Cross the cliff at 2,000 items, then inspect the gap',
      body: [
        'Adding 100 slots (1,900 → 2,000) crosses the cliff. Simulated LRU hits jump from 0.2% to 83.4% (16.6% miss), dropping DB load from 998 to 166 q/s.',
        'Rare reads from the 8,000-item tail still evict a few hot items early, so sitting on the cliff edge leaves zero margin.',
      ],
      callout: { kind: 'insight', text: 'At Cap = 2,000, S3-FIFO hits 75.9% before reaching 81.8% at 2,100 because its small filter queue reserves space.' },
      changes: ['~ Cache capacity 1,900 → 2,000 items', '~ Hit rate 0.2 → 83.4%', '~ Database load 998 → 166 q/s, healthy', '~ Panel: cliff-edge metrics'],
      metrics: { capacity: 2000, workingSet: 2000, hit: 83.4, dbLoad: 166 },
      scene: scene(
        {
          shoppers: shoppers(),
          app: app(),
          cache: cache('2,000 items · cliff edge'),
          entries: entries('ABCDEF', { cells: { 2: 'dim', 5: 'hot' }, badge: { text: '83.4% hit', tone: 'amber' } }),
          db: db({ load: 0.42 }),
          profiler: profiler(),
          info: info('MRC at cliff edge (Cap = 2,000)', [
            '+ 1900→2000: +83.2% hit jump',
            '  LRU at 2000:     83.4% (16.6% miss)',
            '  S3-FIFO at 2000: 75.9% (81.8% @ 2100)',
            '! tail evictions leave 166 q/s on DB',
          ]),
        },
        { req, toCache: toCache(), toDb: toDb({ label: '16.6% miss' }), toProfiler: toProfiler(), plotMrc: plotMrc() },
        [...reads(0.166, 2.5), sampleFlow()],
      ),
    },
    {
      short: 'Size the knee',
      chapter: 'solution',
      title: 'Size past the knee of the curve with headroom',
      body: [
        'Adding 25% headroom (Cap = 2,500) clears the <span class="term">knee</span> of the MRC, the bend where steep miss drops level off.',
        'Extra slots absorb tail misses without evicting hot items. LRU climbs to 90.7% hits (9.3% miss; S3-FIFO hits 89.2%), halving database load from 166 to 93 q/s.',
      ],
      callout: { kind: 'tip', text: 'When sizing Valkey or Redis <code>maxmemory</code> for an item count, include per-key metadata and leave host RAM free for fragmentation and buffers.' },
      changes: ['~ Cache capacity 2,000 → 2,500 items', '~ Hit rate 83.4 → 90.7%', '~ Database load 166 → 93 q/s', '~ Panel: MRC knee sizing'],
      metrics: { capacity: 2500, workingSet: 2000, hit: { v: 90.7, tone: 'good' }, dbLoad: { v: 93, tone: 'good' } },
      scene: scene(
        {
          shoppers: shoppers(),
          app: app(),
          cache: cache('2,500 items · at knee'),
          entries: entries('ABCDEF', { badge: { text: '90.7% hit', tone: 'green' } }),
          db: db({ load: 0.23 }),
          profiler: profiler(),
          info: info('Knee of the MRC (Cap = 2,500)', [
            '+ +25% headroom over 2,000 working set',
            '+ LRU hit:     90.7% (miss 9.3%)',
            '+ S3-FIFO hit: 89.2%',
            '+ DB load:     93 q/s (safe)',
          ]),
        },
        { req, toCache: toCache(), toDb: toDb({ label: '9.3% miss' }), toProfiler: toProfiler(), plotMrc: plotMrc() },
        [...reads(0.093, 2.2), sampleFlow()],
      ),
    },
    {
      short: 'Plateau',
      chapter: 'tradeoff',
      title: 'Beyond the knee, extra RAM buys a flat plateau',
      body: [
        'Expanding capacity 60% more (2,500 → 4,000) moves LRU from 90.7% to 92.1% hits (7.9% miss). That saves just 14 q/s on the database for 1,500 extra cache slots.',
        'You are on the flat <span class="term">plateau</span>, where uniform tail misses burn DRAM for tiny gains.',
      ],
      callout: { kind: 'insight', text: 'Adding 600 items (1,900 → 2,500) cut DB load by 905 q/s. Adding 1,500 more (2,500 → 4,000) saved just 14 q/s.' },
      changes: ['~ Cache capacity 2,500 → 4,000 items', '~ Hit rate 90.7 → 92.1%', '~ Database load 93 → 79 q/s', '~ Panel: diminishing-returns plateau'],
      metrics: { capacity: 4000, workingSet: 2000, hit: 92.1, dbLoad: 79 },
      scene: scene(
        {
          shoppers: shoppers(),
          app: app(),
          cache: cache('4,000 items · plateau'),
          entries: entries('ABCDEF', { cells: { 4: 'dim', 5: 'dim' }, badge: { text: '+1.4% / +60% RAM', tone: 'amber' } }),
          db: db({ load: 0.2 }),
          profiler: profiler(),
          info: info('Diminishing-returns plateau', [
            '  2,500 → 4,000 (+60% capacity)',
            '  LRU hit: 90.7% → 92.1% (+1.4%)',
            '  DB load: 93 → 79 q/s (-14 q/s)',
            '! DRAM prices for uniform cold tail',
          ]),
        },
        { req, toCache: toCache(), toDb: toDb({ label: '7.9% miss' }), toProfiler: toProfiler(), plotMrc: plotMrc() },
        [...reads(0.079, 2.2), sampleFlow()],
      ),
    },
    {
      short: 'Tier the tail',
      chapter: 'technique',
      title: 'Keep the knee in DRAM; tier or skip the long tail',
      body: [
        'Return DRAM to the 2,500-item knee (90.7% hits, 93 q/s missing). At 93 q/s, the database is under 25% load, so leaving the 8,000-item tail uncached is often cheapest.',
        'For costly tail reads, <span class="term">NVMe tiering</span> (Memcached <code>extstore</code> or Garnet Tsavorite) keeps hot keys in DRAM while spilling cold or large values to SSDs.',
      ],
      callout: { kind: 'tip', text: 'Memcached’s <code>ext_item_size</code> defaults to <code>512</code> bytes: cold items ≥ 512 B spill to NVMe while smaller items and key metadata stay in DRAM.' },
      changes: ['~ Cache capacity 4,000 → 2,500 items', '+ Optional NVMe tier for cold tail', '~ Hit rate 92.1 → 90.7%, DB load 79 → 93 q/s'],
      metrics: { capacity: 2500, workingSet: 2000, hit: { v: 90.7, tone: 'good' }, dbLoad: { v: 93, tone: 'good' } },
      scene: scene(
        {
          shoppers: shoppers(),
          app: app(),
          cache: cache('2,500 items · DRAM knee'),
          entries: entries('ABCDEF', { badge: { text: '90.7% RAM hit', tone: 'green' } }),
          nvme: nvme(),
          db: db({ load: 0.23 }),
          profiler: profiler(),
          info: info('Long-tail options at 9.3% miss', [
            '+ leave 93 q/s at DB if cheap/fast',
            '+ or spill cold tail to NVMe SSD',
            '  ext_item_size = 512 B (Memcached)',
            '# saves DRAM while shielding DB',
          ]),
        },
        {
          req,
          toCache: toCache(),
          toDb: toDb({ label: '9.3% miss', toShift: -10 }),
          toNvme: toNvme(),
          nvmeToDb: nvmeToDb(),
          toProfiler: toProfiler(),
          plotMrc: plotMrc(),
        },
        [
          ...reads(0.093, 2.2),
          { path: ['req', 'toNvme'], kind: 'http', bounce: true, back: 'ack', rate: 0.45 },
          sampleFlow(),
        ],
      ),
    },
    {
      short: 'Shift',
      chapter: 'insight',
      title: 'Workloads shift, so track the MRC continuously',
      body: [
        'A sale lifts the active working set from 2,000 to 2,600 items. At 2,500 slots, LRU would plunge back to 0.2% hits (998 q/s).',
        'Because the Profiler updates the MRC continuously, alerts fire before the cliff arrives. Scaling DRAM to 3,000 items holds the 2,600-item set at 87.6% hits (124 q/s DB load).',
      ],
      callout: { kind: 'insight', text: 'In the 2,600-item simulation: Cap = 2,500 hit 0.2%, Cap = 3,000 hit 87.6% (S3-FIFO 88.1%), and Cap = 4,000 hit 91.1%.' },
      changes: ['− NVMe tier', '~ Working set 2,000 → 2,600 items', '~ Cache capacity 2,500 → 3,000 items', '~ Hit rate 90.7 → 87.6%, DB load 93 → 124 q/s'],
      metrics: { capacity: 3000, workingSet: 2600, hit: { v: 87.6, tone: 'good' }, dbLoad: { v: 124, tone: 'good' } },
      scene: scene(
        {
          shoppers: shoppers(),
          app: app(),
          cache: cache('3,000 items · scaled'),
          entries: entries('ABCDEF', { cells: { 5: 'hot' }, badge: { text: '87.6% hit', tone: 'green' } }),
          db: db({ load: 0.31 }),
          profiler: profiler({ tags: [tag('knee shifted', 'amber')] }),
          info: info('Shifted MRC (WS = 2,600)', [
            '! cap 2500 → 99.8% miss (0.2% hit)',
            '+ cap 3000 → 12.4% miss (87.6% hit)',
            '  cap 4000 →  8.9% miss (91.1% hit)',
            '+ scaled ahead of cliff → 124 q/s',
          ]),
        },
        { req, toCache: toCache(), toDb: toDb({ label: '12.4% miss' }), toProfiler: toProfiler(), plotMrc: plotMrc() },
        [...reads(0.124, 2.4), sampleFlow()],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Sizing caches with data, not guesses',
      body: [
        '<ul class="takeaways"><li>Size capacity for the <b>working set</b>, not the full catalog.</li><li>Missing a cyclic working set by 5% causes an LRU <b>cache cliff</b>.</li><li>A <b>Miss Ratio Curve (MRC)</b> reveals cliffs, knees, and plateaus.</li><li><b>SHARDS</b>, ghost lists, and HyperLogLog plot MRCs in tiny metadata memory.</li><li>Size 15–25% past the <b>knee</b>; stop before the flat plateau.</li><li>Leave rare tail reads at DB or tier to <b>NVMe</b> as workloads shift.</li></ul>',
      ],
      callout: { kind: 'next', text: 'Next up: <b>Consistent Hashing</b>. When one machine can no longer hold the working set, how do you shard keys across cache servers without miss storms?' },
      metrics: { capacity: 3000, workingSet: 2600, hit: { v: 87.6, tone: 'good' }, dbLoad: { v: 124, tone: 'good' } },
      scene: scene(
        {
          shoppers: shoppers(),
          app: app(),
          cache: cache('3,000 items · scaled'),
          entries: entries('ABCDEF', { cells: { 5: 'hot' }, badge: { text: '87.6% hit', tone: 'green' } }),
          db: db({ load: 0.31 }),
          profiler: profiler({ tags: [tag('knee shifted', 'amber')] }),
          info: info('Shifted MRC (WS = 2,600)', [
            '! cap 2500 → 99.8% miss (0.2% hit)',
            '+ cap 3000 → 12.4% miss (87.6% hit)',
            '  cap 4000 →  8.9% miss (91.1% hit)',
            '+ scaled ahead of cliff → 124 q/s',
          ]),
        },
        { req, toCache: toCache(), toDb: toDb({ label: '12.4% miss' }), toProfiler: toProfiler(), plotMrc: plotMrc() },
        [...reads(0.124, 2.4), sampleFlow()],
      ),
    },
  ],
};
