import { box, log, panel, link, tag, scene } from '../../../engine/kit.js';

// The Pressroom cast: queued thumbnails A–D on the left, press-pub in the middle
// (with an optional Result cache above it), and the CDN origin on the right.
const queue = (o = {}) => log(96, 202, 'thumbnails', {
  slots: 4,
  to: 4,
  keys: ['A', 'B', 'C', 'D'],
  offsets: false,
  labelAt: 'top',
  tone: 'blue',
  ...o,
});
const pub = (o = {}) => box(360, 202, 'press-pub', { icon: 'gear', tone: 'teal', sub: 'asset publisher', ...o });
const cache = (o = {}) => box(360, 56, 'Result cache', { icon: 'disk', tone: 'teal', sub: 'sha256 store', ...o });
const cdn = (o = {}) => box(684, 202, 'CDN origin', { icon: 'service', tone: 'orange', sub: '8 workers + disk', ...o });
const trace = (title, lines, o = {}) => panel(400, 396, title, lines, o);

const toPub = (label = 'dequeue', o = {}) => link('queue', 'pub', { label, ...o });
const toCache = (label = 'lookup', o = {}) => link('pub', 'cache', { label, fromSide: 't', toSide: 'b', ...o });
const toCdn = (label = 'POST + fsync', o = {}) => link('pub', 'cdn', { label, ...o });

const steadyScene = scene(
  {
    queue: queue({ cells: { 0: 'hot', '1-3': 'dim' }, sub: '80% hit · 20% miss' }),
    pub: pub({ sub: '8 in-flight + cache', tags: [tag('80% cache hit', 'green')] }),
    cache: cache({ sub: 'key: asset + tpl + flags' }),
    cdn: cdn({ load: 0.25, sub: '8 workers (relaxed)' }),
    trace: trace('Strict input-hash cache key', [
      '+ key = sha256(A + tpl_v2 + flags)',
      '+ tpl_v2 change misses safely',
      '  80% fresh hits: 1 ms local read',
      '  20% misses: 125 ms (8-way overlap)',
      '+ 320 items/s · 0 stale reads',
    ]),
  },
  {
    toPub: toPub('emit'),
    toCache: toCache('sha256(all)'),
    toCdn: toCdn('20% miss'),
  },
  [
    {
      paths: [
        { path: ['toPub', 'toCache'], weight: 0.8 },
        { path: ['toPub', 'toCache', '-toCache', 'toCdn'], weight: 0.2 },
      ],
      pick: 'weights',
      kind: 'cmd',
      bounce: true,
      back: 'ack',
      rate: 2.4,
    },
  ],
);

export default {
  id: 'throughput-latency',
  title: 'Throughput vs Latency: Batching, Overlap & Caching',
  summary: 'How batching, overlapping, and caching cut latency and lift throughput, and where each strategy breaks down.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'itemsS', label: 'Throughput', unit: 'items/s', better: 'higher' },
    { key: 'p99Ms', label: 'P99 latency', unit: 'ms', better: 'lower' },
    { key: 'hitPct', label: 'Cache hit', unit: '%', better: 'higher' },
    { key: 'stale', label: 'Stale reads', better: 'lower' },
  ],
  legend: [
    ['bin', 'thumbnail'],
    ['batch', 'batched upload'],
    ['cmd', 'lookup / request'],
    ['ack', '200 OK / hit'],
    ['fail', 'stale / stalled'],
  ],
  goals: [
    { text: 'How throughput and latency differ under lockstep I/O', step: 1 },
    { text: 'Why lockstep bursts stall queues and spike P99 latency', step: 2 },
    { text: 'How batching lifts throughput by sharing round trips', step: 3 },
    { text: 'Why batch timers raise single-item wait latency', step: 4 },
    { text: 'How overlapping hides round trips without batch delays', step: 5 },
    { text: 'How content-addressed caching prevents stale reads', step: 9 },
  ],
  quiz: [
    {
      q: 'Under a 20-item burst, <code>press-pub</code> runs lockstep at 125 ms per thumbnail. Why does the 20th item have a 2,500 ms P99 latency even though each upload takes 125 ms?',
      options: [
        'TCP halves its packet window after every sequential HTTP upload',
        'Each queued item waits behind all 19 thumbnails ahead of it',
        'The kernel throttles processes that run without a flush timer',
        'CPU image rendering slows down linearly with the number of queued files',
      ],
      answer: 1,
      why: 'Lockstep execution processes one item at a time (8 items/s). Item 20 waits 19 × 125 ms in the queue before its own 125 ms upload starts.',
    },
    {
      q: 'Switching from lockstep uploads to batches of 16 lifts capacity from 8 to 64 items/s, yet a lone author saving one diagram waits 425 ms instead of 125 ms. Why?',
      options: [
        'The publisher holds the lone edit waiting for the 300 ms flush timer',
        'Batch uploads force the CDN origin to re-render all 16 thumbnails',
        'Grouping payloads doubles the physical network round-trip delay',
        'HTTP servers reject single-item transfers once batching is enabled',
      ],
      answer: 0,
      why: 'Batching amortizes fixed round-trip and <code>fsync</code> costs across 16 items, but under light load the first item sits idle waiting for siblings or a timeout.',
    },
    {
      q: 'Why did raising overlapping concurrency from 8 to 64 in-flight uploads drop throughput from 64 to 40 items/s and push P99 latency to about 2,000 ms?',
      options: [
        'Local result caches expire entries automatically above 32 workers',
        'Non-blocking <code>epoll(2)</code> loops serialize requests above 8 sockets',
        'Excess in-flight uploads saturated the 8-worker origin and built queues',
        'Overlapping I/O disables kernel TCP acknowledgements on active links',
      ],
      answer: 2,
      why: 'Overlapping hides round-trip waits only up to the bottleneck’s capacity. Flooding an 8-worker origin with 64 concurrent uploads causes lock contention and deep queues.',
    },
    {
      q: 'An 80% cache hit rate lifts throughput 5× to 320 items/s while P99 latency stays at 125 ms, and a template update causes stale reads. What explains both?',
      options: [
        'The flush timer holds hits for 125 ms; shorten the cache TTL to 1 second',
        'Cache misses set the 99th percentile tail; hash source, template, and flags',
        'Hits still cross the network once; compress cached payloads with gzip',
        'Tail latency comes from hashing; skip templates inside the cache key',
      ],
      answer: 1,
      why: 'Because 20% of requests still miss and hit the origin, the slowest 1% (P99) remains 125 ms. Keying on every input (asset plus template plus flags) invalidates stale entries automatically.',
    },
  ],
  steps: [
    {
      short: 'Lockstep',
      chapter: 'setup',
      title: 'Lockstep I/O: throughput vs latency',
      body: [
        'Pressroom’s <code>press-pub</code> pushes generated thumbnails (<code>A</code> to <code>D</code>) to a remote CDN origin. In this example, rendering takes 5 ms and one synchronous HTTP upload plus <code>fsync</code> takes 120 ms.',
        '<span class="term">Latency</span> is the time one item takes from start to finish: here 125 ms (5 + 120 = 125). <span class="term">Throughput</span> is total work finished per second: lockstep finishes 1,000 / 125 = 8 items/s.',
        'TAOUP’s rule of thumb (Ch. 12, p. 331): design for low latency first; avoid round trips.',
      ],
      callout: { kind: 'insight', text: 'TAOUP Ch. 12 says measure before optimizing (p. 328), then names three strategies for reducing latency: batching, overlap, and caching (p. 332).' },
      metrics: { itemsS: 8, p99Ms: 125, hitPct: null, stale: null },
      scene: scene(
        {
          queue: queue({ cells: { 0: 'hot', '1-3': 'dim' }, sub: '1 active · 3 waiting' }),
          pub: pub({ sub: 'lockstep (1 at a time)' }),
          cdn: cdn({ load: 0.12 }),
        },
        { toPub: toPub('1 item'), toCdn: toCdn() },
        [{ path: ['toPub', 'toCdn'], kind: 'bin', bounce: true, back: 'ack', rate: 0.6 }],
      ),
    },
    {
      short: 'Burst stalls',
      chapter: 'problem',
      title: 'Lockstep bursts stall queues and spike P99 latency',
      body: [
        'A full book rebuild drops 20 thumbnails at once. Because <code>press-pub</code> waits 125 ms for item <code>A</code> before starting <code>B</code>, throughput stays stuck at 8 items/s.',
        'Every queued item waits behind the items ahead of it. The 20th thumbnail finishes at 20 × 125 = 2,500 ms, driving P99 latency from 125 ms to 2,500 ms.',
      ],
      callout: { kind: 'warn', text: 'Under lockstep I/O, <code>press-pub</code> spends 120 ms out of every 125 ms (96%) idle, waiting for one network and disk round trip.' },
      changes: ['+ Bottleneck trace', '~ 20 thumbnails queued behind lockstep RTT', '~ P99 latency 125 → 2,500 ms'],
      metrics: { itemsS: { v: 8, tone: 'bad' }, p99Ms: { v: 2500, tone: 'bad' }, hitPct: null, stale: null },
      scene: scene(
        {
          queue: queue({ cells: { 0: 'hot', '1-3': 'open' }, tone: 'amber', sub: '20 queued behind A' }),
          pub: pub({ state: 'hot', load: 0.95, sub: 'lockstep stalled', tags: [tag('96% RTT wait', 'red')] }),
          cdn: cdn({ load: 0.12, sub: '8 workers (7 idle)' }),
          trace: trace('Bottleneck trace (20-item burst)', [
            '  render CPU      5 ms/item',
            '! upload + fsync  120 ms/item (96%)',
            '  throughput      8 items/s',
            '! item 20 total   20 x 125 = 2500 ms',
          ]),
        },
        { toPub: toPub('stalled'), toCdn: toCdn('1/RTT', { tone: 'red' }) },
        [{ path: ['toPub', 'toCdn'], kind: 'fail', bounce: true, back: 'ack', rate: 0.6 }],
      ),
    },
    {
      short: 'Batching',
      chapter: 'solution',
      title: 'Batching lifts throughput by sharing round trips',
      body: [
        'Instead of paying 120 ms per thumbnail, <code>press-pub</code> uses <span class="term">batching</span>: grouping multiple small operations into one larger unit. Classic Unix tools do this with <code>xargs</code>, and databases do it with group commits.',
        'Packing 16 thumbnails takes 16 × 5 = 80 ms to render plus 170 ms for one combined upload and <code>fsync</code> (250 ms total). Sharing that round trip cuts the 20-item burst from 2,500 ms to 400 ms. Throughput jumps 8× to 64 items/s.',
      ],
      changes: ['~ 16 thumbnails grouped per upload', '~ Throughput 8 → 64 items/s', '~ P99 latency 2,500 → 400 ms'],
      metrics: { itemsS: 64, p99Ms: 400, hitPct: null, stale: null },
      scene: scene(
        {
          queue: queue({ cells: { '0-3': 'hot' }, sub: 'grouped (batch of 16)' }),
          pub: pub({ load: 0.45, sub: 'batch size = 16', tags: [tag('8× throughput', 'green')] }),
          cdn: cdn({ load: 0.45, sub: '1 fsync per 16' }),
          trace: trace('Batch of 16 (250 ms total)', [
            '+ 16 x 5 ms render   = 80 ms',
            '+ 1 combined POST    = 170 ms',
            '+ 16 / 0.25 s        = 64 items/s',
            '  20-item burst clears in 400 ms',
          ]),
        },
        { toPub: toPub('pack 16'), toCdn: toCdn('1 batch') },
        [{ path: ['toPub', 'toCdn'], kind: 'batch', bounce: true, back: 'ack', rate: 1.6 }],
      ),
    },
    {
      short: 'Batch wait',
      chapter: 'tradeoff',
      title: 'Batch timers raise single-item latency',
      body: [
        'Batching shines under bursts, yet hurts quiet interactive edits. An author saves one updated figure <code>A</code> and waits for a preview.',
        'To collect a batch, <code>press-pub</code> holds <code>A</code> until a 300 ms flush timer fires before sending. That idle wait plus 125 ms upload pushes single-item P99 latency to 425 ms, over 3× slower than lockstep for one item.',
      ],
      callout: { kind: 'warn', text: 'Batching cuts per-item overhead under load, yet a flush timer adds wait latency to lone interactive items. Tune flush timers carefully.' },
      changes: ['~ Quiet save waits 300 ms for siblings', '~ P99 latency 400 → 425 ms'],
      metrics: { itemsS: 64, p99Ms: { v: 425, tone: 'warn' }, hitPct: null, stale: null },
      scene: scene(
        {
          queue: queue({ cells: { 0: 'hot', '1-3': 'open' }, tone: 'amber', sub: 'A waits 300 ms' }),
          pub: pub({ load: 0.2, sub: '300 ms flush timer', tags: [tag('waiting on timer', 'amber')] }),
          cdn: cdn({ load: 0.15 }),
          trace: trace('Quiet save waits on batch timer', [
            '  A rendered at     t = 5 ms',
            '! timer hold        +300 ms idle',
            '  1-item upload     +120 ms',
            '! single-item P99   = 425 ms',
          ]),
        },
        { toPub: toPub('1 edit'), toCdn: toCdn('wait 300 ms') },
        [{ path: ['toPub', 'toCdn'], kind: 'batch', bounce: true, back: 'ack', rate: 0.6 }],
      ),
    },
    {
      short: 'Overlapping',
      chapter: 'solution',
      title: 'Overlapping hides round trips without batch delays',
      body: [
        'With <span class="term">overlapping</span>, <code>press-pub</code> starts the next upload before the previous one returns, hiding round-trip waits behind parallel work. Non-blocking I/O with <code>poll(2)</code> or <code>epoll(2)</code>, or HTTP pipelining, keeps multiple requests in flight.',
        'With 8 concurrent slots at 125 ms each, throughput stays at 64 items/s (8 / 0.125 = 64). Better still, a lone edit leaves immediately with zero batch wait, dropping P99 latency to 125 ms.',
      ],
      changes: ['~ 8 concurrent in-flight uploads', '~ P99 latency 425 → 125 ms'],
      metrics: { itemsS: 64, p99Ms: 125, hitPct: null, stale: null },
      scene: scene(
        {
          queue: queue({ cells: { '0-3': 'hot' }, sub: 'A–D overlap in flight' }),
          pub: pub({ load: 0.5, sub: '8 in-flight (epoll)', tags: [tag('zero batch wait', 'green')] }),
          cdn: cdn({ load: 0.75, sub: '8 workers busy' }),
          trace: trace('8-way overlap (125 ms)', [
            '+ 8 concurrent slots in flight',
            '+ 8 / 0.125 s       = 64 items/s',
            '+ lone edit wait    = 0 ms',
            '+ P99 latency       = 125 ms',
          ]),
        },
        { toPub: toPub('8 in flight'), toCdn: toCdn('pipelined') },
        [{ path: ['toPub', 'toCdn'], kind: 'cmd', bounce: true, back: 'ack', rate: 2.6 }],
      ),
    },
    {
      short: 'Queueing',
      chapter: 'tradeoff',
      title: 'Unbounded overlap builds queues and hurts P99',
      body: [
        'Overlapping only helps up to the bottleneck’s real capacity. Trying to go faster, an engineer raises in-flight concurrency from 8 to 64.',
        'The CDN origin still has only 8 worker threads and one disk lock, building a 56-request queue. Lock contention drops throughput from 64 to 40 items/s (mean 1.6 s) and pushes P99 latency to about 2,000 ms.',
      ],
      callout: { kind: 'warn', text: 'Overlapping beyond downstream capacity turns hidden RTTs into deep server queues. Always bound in-flight concurrency.' },
      changes: ['~ Concurrency pushed 8 → 64', '~ Throughput 64 → 40 items/s', '~ P99 latency 125 → 2,000 ms'],
      metrics: { itemsS: { v: 40, tone: 'warn' }, p99Ms: { v: 2000, tone: 'bad' }, hitPct: null, stale: null },
      scene: scene(
        {
          queue: queue({ cells: { '0-3': 'hot' }, tone: 'amber', sub: '64 flood 8 workers' }),
          pub: pub({ load: 0.85, sub: '64 in-flight (too high)' }),
          cdn: cdn({ state: 'hot', load: 1, sub: 'fsync lock thrash', tags: [tag('queue saturated', 'red')] }),
          trace: trace('64 in-flight saturates origin', [
            '! 64 uploads vs 8 origin workers',
            '! 56 requests queued on disk lock',
            '! 64 -> 40 items/s (mean 1.6 s)',
            '! P99 spikes 125 -> ~2,000 ms',
          ]),
        },
        { toPub: toPub('64 at once'), toCdn: toCdn('overloaded', { tone: 'red' }) },
        [{ path: ['toPub', 'toCdn'], kind: 'fail', bounce: true, back: 'ack', rate: 3.4 }],
      ),
    },
    {
      short: 'Result cache',
      chapter: 'technique',
      title: 'Result caching skips repeated work',
      body: [
        'Restoring bounded 8-way overlap returns to 64 items/s and 125 ms P99. Yet when authors edit one chapter, 80% of thumbnails are identical to the previous build.',
        'Adding a local result cache skips rendering and uploading unchanged thumbnails in 1 ms. Only 20% miss to the origin, lifting throughput to 320 items/s (64 × 5 = 320), while misses keep P99 latency at 125 ms.',
      ],
      callout: { kind: 'tip', text: 'Caching lifts throughput and median speed dramatically, yet the slowest 1% (P99) is still set by cache misses.' },
      changes: ['+ Result cache', '~ Concurrency restored to 8', '~ Throughput 40 → 320 items/s', '~ P99 latency 2,000 → 125 ms'],
      metrics: { itemsS: 320, p99Ms: 125, hitPct: 80, stale: 0 },
      scene: scene(
        {
          queue: queue({ cells: { 0: 'hot', '1-3': 'dim' }, sub: '80% hit · 20% miss' }),
          pub: pub({ sub: '8 in-flight + cache', tags: [tag('80% cache hit', 'green')] }),
          cache: cache({ sub: 'key: sha256(asset)' }),
          cdn: cdn({ load: 0.25, sub: '8 workers (relaxed)' }),
          trace: trace('Cache hit vs miss timing', [
            '+ 80% hit local cache  = 1 ms',
            '  20% miss to origin   = 125 ms',
            '+ effective throughput = 320 items/s',
            '# P99 stays 125 ms (tail misses)',
          ]),
        },
        { toPub: toPub('emit'), toCache: toCache('sha256(A)'), toCdn: toCdn('20% miss') },
        [
          {
            paths: [
              { path: ['toPub', 'toCache'], weight: 0.8 },
              { path: ['toPub', 'toCache', '-toCache', 'toCdn'], weight: 0.2 },
            ],
            pick: 'weights',
            kind: 'cmd',
            bounce: true,
            back: 'ack',
            rate: 2.4,
          },
        ],
      ),
    },
    {
      short: 'Stale reads',
      chapter: 'problem',
      title: 'Incomplete cache keys serve stale outputs',
      body: [
        'The team updates the global layout template to <code>tpl_v2</code>, changing border styles on every thumbnail. Then they trigger a 20-item rebuild.',
        'Because the cache key hashes only the raw source image and ignores the template, 80% of items (16 out of 20) hit outdated <code>tpl_v1</code> results. Speed stays high, yet 16 published pages show stale images.',
      ],
      callout: { kind: 'warn', text: 'TAOUP Ch. 12 (pp. 333–334) warns caches violate SPOT (single point of truth) and are hard to keep coherent. First ask whether the cache is needed, because every omitted input becomes a silent stale read.' },
      changes: ['~ Layout updated to tpl_v2', '~ Stale reads 0 → 16'],
      metrics: { itemsS: 320, p99Ms: 125, hitPct: 80, stale: { v: 16, tone: 'bad' } },
      scene: scene(
        {
          queue: queue({ cells: { '0-3': 'hot' }, tone: 'amber', sub: 'rebuild with tpl_v2' }),
          pub: pub({ sub: '8 in-flight + cache', tags: [tag('16 stale hits', 'red')] }),
          cache: cache({ state: 'hot', sub: 'key omits tpl_v2!', tags: [tag('stale tpl_v1', 'red')] }),
          cdn: cdn({ load: 0.25 }),
          trace: trace('Template v2 key mismatch', [
            '  key = sha256(asset_bytes)',
            '! ignores template + CLI flags',
            '! 80% of 20 items = 16 stale hits',
            '! CDN keeps outdated tpl_v1 PNGs',
          ]),
        },
        { toPub: toPub('emit'), toCache: toCache('stale hit', { tone: 'red' }), toCdn: toCdn('20% miss') },
        [
          { path: ['toPub', 'toCache'], kind: 'fail', bounce: true, back: 'fail', rate: 1.8 },
          { path: ['toPub', 'toCdn'], kind: 'bin', bounce: true, back: 'ack', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Strict key',
      chapter: 'solution',
      title: 'Content-addressed keys prevent stale reads',
      body: [
        'To fix invalidation without losing hits on untouched builds, <code>press-pub</code> switches to a strict content-addressed key: <code>sha256(asset + tpl_v2 + flags)</code>.',
        'Any change to the template or flags generates fresh keys automatically, dropping stale reads from 16 to 0. Once rebuilt, unchanged chapters keep an 80% hit rate, 320 items/s throughput, and 125 ms P99 latency.',
      ],
      callout: { kind: 'insight', text: 'Content-addressed input keys (the trick behind <code>ccache</code> and modern build caches) eliminate manual cache busting.' },
      changes: ['~ Key hashes asset + tpl_v2 + flags', '~ Stale reads 16 → 0'],
      metrics: { itemsS: 320, p99Ms: 125, hitPct: 80, stale: 0 },
      scene: steadyScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Balancing throughput, latency, and freshness',
      body: [
        `<ul class="takeaways">
          <li><b>Throughput</b> counts items per second; <b>latency</b> measures one item end to end.</li>
          <li><b>Lockstep I/O</b> caps throughput and turns bursts into deep queues that ruin P99 latency.</li>
          <li><b>Batching</b> amortizes fixed overhead like <code>xargs</code> or group commits, but wait timers hurt quiet edits.</li>
          <li><b>Overlapping</b> hides round trips without batch delays, provided in-flight concurrency stays bounded.</li>
          <li><b>Caching</b> multiplies throughput while misses still set P99; hash every input to prevent stale reads.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Composable Toolchains &amp; Dependency DAGs</b>. How <code>make</code> and Unix tools skip unchanged work across an entire build graph.' },
      metrics: { itemsS: 320, p99Ms: 125, hitPct: 80, stale: 0 },
      scene: steadyScene,
    },
  ],
};
