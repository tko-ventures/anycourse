import { box, log, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Shoppers, LLM Router (upgrades to Mooncake Conductor in Step 9), GPU nodes
// (co-located in Steps 1–6, then disaggregated Prefill & Decode GPUs in Steps 7–10),
// and the tiered KV Pool (L2 CPU DRAM, L3 Local NVMe, Shared Redis/Valkey/S3 Pool).
const shoppers = (o = {}) => box(92, 106, 'Shoppers', { icon: 'users', tone: 'orange', sub: 'AI assistant', ...o });
const router = (o = {}) => box(92, 248, 'LLM Router', { icon: 'split', tone: 'blue', sub: 'prefix-aware', ...o });

const gpuZone = (label, sub, o = {}) => zone(376, 152, 260, 200, label, { tone: 'violet', sub, ...o });
const coGpu = (o = {}) => box(376, 108, 'Co-located GPU', { icon: 'broker', tone: 'violet', sub: '50 GiB weights · 30 GiB KV', ...o });
const hbm = (keys, o = {}) => log(376, 212, 'HBM (30 GiB free)', { slots: 6, to: keys.length, keys: keys.split(''), offsets: false, labelAt: 'top', tone: 'violet', ...o });
const pod2 = (o = {}) => box(376, 304, 'GPU Node 2', { icon: 'broker', tone: 'violet', sub: '80 GiB HBM · 30 GiB KV', ...o });

const prefillGpu = (o = {}) => box(376, 106, 'Prefill GPUs', { icon: 'broker', tone: 'violet', sub: 'compute-bound · TTFT', ...o });
const decodeGpu = (o = {}) => box(376, 266, 'Decode GPUs', { icon: 'broker', tone: 'violet', sub: 'BW-bound · TPOT', ...o });

const kvZone = (label, sub, o = {}) => zone(674, 198, 224, 304, label, { tone: 'teal', sub, ...o });
const l2Dram = (o = {}) => box(674, 108, 'L2 CPU DRAM', { icon: 'layers', tone: 'teal', sub: '256 GiB host RAM', ...o });
const l3Nvme = (o = {}) => box(674, 202, 'L3 Local NVMe', { icon: 'disk', tone: 'teal', sub: '2,048 GiB SSD', ...o });
const l4Shared = (o = {}) => box(674, 296, 'Shared KV Pool', { icon: 'cloud', tone: 'teal', sub: 'Redis / Valkey / S3', ...o });

const info = (x, y, title, lines, o = {}) => panel(x, y, title, lines, { w: 232, ...o });

// Links
const ask = (o = {}) => link('shoppers', 'router', { label: 'ask', fromSide: 'b', toSide: 't', ...o });
const toGpu = (o = {}) => link('router', 'coGpu', { label: 'prompt', fromSide: 'r', toSide: 'l', mid: 0.5, ...o });
const toPod2 = (o = {}) => link('router', 'pod2', { label: '2nd pod', fromSide: 'r', fromShift: 12, toSide: 'l', mid: 0.5, ...o });
const toPrefill = (o = {}) => link('router', 'prefillGpu', { label: '1. prefill', fromSide: 'r', fromShift: -10, toSide: 'l', mid: 0.5, ...o });
const toDecode = (o = {}) => link('router', 'decodeGpu', { label: '2. decode', fromSide: 'r', fromShift: 10, toSide: 'l', mid: 0.5, ...o });

const gpuToDram = (o = {}) => link('coGpu', 'l2Dram', { label: 'offload', fromSide: 'r', toSide: 'l', mid: 0.5, labelAt: 0.36, ...o });
const dramToNvme = (o = {}) => link('l2Dram', 'l3Nvme', { label: 'spill', fromSide: 'b', toSide: 't', labelAt: 0.46, ...o });
const nvmeToShared = (o = {}) => link('l3Nvme', 'l4Shared', { label: 'sync', fromSide: 'b', toSide: 't', labelAt: 0.46, ...o });
const pod2ToShared = (o = {}) => link('pod2', 'l4Shared', { label: 'fetch KV', fromSide: 'r', toSide: 'l', mid: 0.5, labelAt: 0.38, ...o });

const prefillToDecode = (o = {}) => link('prefillGpu', 'decodeGpu', { label: 'Transfer Engine', fromSide: 'b', toSide: 't', ...o });
const prefillToDram = (o = {}) => link('prefillGpu', 'l2Dram', { label: 'RDMA put', fromSide: 'r', toSide: 'l', mid: 0.5, labelAt: 0.36, ...o });
const dramToDecode = (o = {}) => link('l2Dram', 'decodeGpu', { label: 'RDMA get', fromSide: 'l', fromShift: 14, toSide: 'r', mid: 0.62, labelAt: 0.5, ...o });

const steadyDisaggScene = scene(
  {
    shoppers: shoppers(),
    router: router({ label: 'Conductor', sub: 'KV-aware · SLO gate', tags: [tag('rebalance + reject', 'blue')] }),
    prefillGpu: prefillGpu({ load: 0.62, sub: 'compute-bound · < 1k gate' }),
    decodeGpu: decodeGpu({ load: 0.58, tags: [tag('TPOT 15 ms steady', 'green')] }),
    kvZone: kvZone('KV Pool', '16 TiB fabric'),
    l2Dram: l2Dram({ sub: '1 TiB DRAM · hot replicas' }),
    l3Nvme: l3Nvme({ sub: '4 × 2 TiB NVMe' }),
    l4Shared: l4Shared({ sub: '7 TiB Redis / S3' }),
    info: info(290, 426, 'Mooncake Conductor gates (illustrative)', [
      '> < 1k tokens:   recompute on prefill GPU',
      '+ ≥ 1k tokens:   RDMA fetch from KV replica',
      '+ hot prefix:    spread across pool DRAM',
      '! queue > SLO:   early-reject excess burst',
    ], { w: 400 }),
  },
  {
    ask: ask(),
    toPrefill: toPrefill(),
    toDecode: toDecode(),
    prefillToDecode: prefillToDecode({ label: 'RDMA push', tone: 'violet' }),
    prefillToDram: prefillToDram({ label: 'RDMA put', tone: 'teal' }),
    dramToNvme: dramToNvme({ style: 'dashed' }),
    nvmeToShared: nvmeToShared({ style: 'dashed' }),
    dramToDecode: dramToDecode({ tone: 'violet' }),
  },
  [
    { path: ['ask', 'toPrefill'], kind: 'query', rate: 1.4 },
    { path: ['prefillToDecode'], kind: 'kv', rate: 1.1 },
    { path: ['prefillToDram'], kind: 'repl', rate: 0.9 },
    { path: ['dramToDecode'], kind: 'kv', rate: 1.0 },
    { path: ['ask', 'toDecode'], kind: 'query', bounce: true, back: 'ack', rate: 2.0 },
  ],
);

export default {
  id: 'distributed-kv-offloading',
  title: 'Distributed KV Pools, LMCache & Disaggregated Serving',
  summary: 'Break the GPU HBM ceiling with LMCache tiered offloading and Mooncake disaggregated prefill/decode pools.',
  minutes: 10,
  level: 'advanced',
  metrics: [
    { key: 'kvPoolGb', label: 'KV cache pool', unit: 'GiB', better: 'higher' },
    { key: 'recomputePct', label: 'Prefill recompute', unit: '%', better: 'lower' },
    { key: 'tpotMs', label: 'Decode TPOT', unit: 'ms', better: 'lower' },
    { key: 'ttftMs', label: 'Median TTFT', unit: 'ms', better: 'lower' },
  ],
  legend: [
    ['query', 'prompt / request'],
    ['kv', 'KV tensor chunk'],
    ['ack', 'streamed tokens'],
    ['repl', 'offload / spill'],
    ['fail', 'evicted / stalled'],
  ],
  goals: [
    { text: 'Why 80 GiB GPU HBM hits a disaggregation cliff on long RAG prefixes', step: 2 },
    { text: 'How co-located 64k prefills stall interactive decode TPOT', step: 3 },
    { text: 'How LMCache offloads KV chunks to CPU DRAM and local NVMe', step: 4 },
    { text: 'How a shared KV pool reuses chunks across pods and restarts', step: 5 },
    { text: 'How Mooncake disaggregates prefill nodes and decode nodes via its Transfer Engine', step: 7 },
    { text: 'How the recompute threshold and Conductor KV-aware scheduling protect SLOs', step: 9 },
  ],
  quiz: [
    {
      q: 'An 80 GiB GPU reserves 50 GiB for weights and runtime buffers, leaving 30 GiB for KV blocks. Twelve 32k-token product prefixes (5 GiB each) rotate through afternoon RAG traffic. What happens without offloading, and how does LMCache fix it?',
      options: [
        'The GPU shrinks attention heads dynamically at runtime to fit all 60 GiB inside HBM',
        'PagedAttention compresses each 5 GiB KV tensor into 500 MiB inside HBM without spilling',
        'HBM evicts hot prefixes constantly; LMCache spills chunks to CPU DRAM, NVMe, and Redis',
        'The engine pauses incoming requests until one shopper finishes before loading the next',
      ],
      answer: 2,
      why: '30 GiB of free HBM holds at most six 5 GiB prefixes, so a 60 GiB working set causes rapid eviction and GPU recomputation. LMCache offloads evicted 256-token chunks down CPU DRAM, local NVMe, and remote Redis or Valkey instead of dropping them.',
    },
    {
      q: 'After adding local CPU DRAM and NVMe offloading, recomputation drops sharply, yet active shoppers still see decode TPOT freeze whenever a new 64k-token guide arrives. Why?',
      options: [
        'Prefill and decode still share the same GPU, so compute-heavy prefills stall token streaming',
        'CPU DRAM reads run synchronously on the NIC interrupt thread and lock the Ethernet card',
        'HBM paging refuses to allocate decode slots whenever NVMe capacity passes 1 TiB total',
        'LMCache flushes every active shopper’s KV blocks whenever a 64k-token prompt misses L1',
      ],
      answer: 0,
      why: 'Offloading expands KV capacity, not GPU compute isolation. Separating compute-bound prefill nodes from bandwidth-bound decode nodes (Mooncake disaggregated serving) prevents uncached long prefills from stalling interactive decode TPOT.',
    },
    {
      q: 'A shopper sends a 50-token greeting (~7.8 MiB of FP8 KV) that hits in a remote Redis KV pool over 1.25 GB/s TCP Ethernet. Why does Mooncake’s scheduler recompute it on a prefill GPU instead of fetching it?',
      options: [
        'Redis cannot serialize tensors smaller than 64 MiB without corrupting attention keys',
        'TCP Ethernet only carries output tokens and refuses binary tensor payloads by protocol',
        'Recomputing 50 tokens populates CPU DRAM directly without touching GPU HBM registers',
        'Fixed lookup RTT and TCP transfer time exceed the few milliseconds GPU prefill takes',
      ],
      answer: 3,
      why: 'Below the recompute threshold (~1k+ tokens depending on interconnect speed), metadata lookup RTT plus socket transfer takes longer than running prefill on a fast GPU. Remote KV fetching pays off on long prefixes over high-bandwidth RDMA or PCIe links.',
    },
    {
      q: 'Thirty shoppers simultaneously ask about the same newly published 32k-token flash-sale catalog cached on one pool node’s CPU DRAM. What prevents that single node’s NIC from saturating and spiking TTFT?',
      options: [
        'Disabling prefix hashing so every shopper computes a fresh private copy on decode GPUs',
        'KV-aware scheduling in the Conductor plus hot-prefix replication across pool nodes',
        'Lowering LMCache chunk size to 1 token so every Redis key fits in a single TCP packet',
        'Pinning all 32k prefixes onto S3 object storage instead of local DRAM across the fleet',
      ],
      answer: 1,
      why: 'Routing every matching 5 GiB fetch to one node bottlenecks its memory bus and NIC. Mooncake’s Conductor tracks chunk locations, spreads replicas of hot prefixes across pool nodes, and uses early rejection if queues would break TTFT or TPOT SLOs.',
    },
  ],
  steps: [
    {
      short: '80 GiB HBM',
      chapter: 'setup',
      title: 'One 80 GiB GPU fits morning catalog prefixes',
      body: [
        'The shop’s AI assistant serves a 70B-class GQA model with FP8 <span class="term">KV cache</span> (Key-Value attention) tensors (~160 KiB per token; illustrative). Model weights and buffers take ~50 GiB of the GPU’s 80 GiB HBM, leaving 30 GiB free.',
        'During prompt <span class="term">prefill</span>, the GPU builds KV tensors and measures <span class="term">TTFT</span> (time-to-first-token). Four 32k-token product catalog prefixes (4 × 5 GiB = 20 GiB) fit comfortably inside HBM.',
      ],
      metrics: { kvPoolGb: 30, recomputePct: 5, tpotMs: 18, ttftMs: 45 },
      scene: scene(
        {
          shoppers: shoppers(),
          router: router(),
          gpuZone: gpuZone('GPU Node 1', '80 GiB HBM'),
          coGpu: coGpu({ load: 0.45 }),
          hbm: hbm('ABCD'),
          info: info(674, 175, 'HBM budget (illustrative)', [
            '  total HBM:   80 GiB',
            '  weights:    ~50 GiB',
            '+ free KV:     30 GiB',
            '+ 4 × 32k =    20 GiB used',
          ]),
        },
        { ask: ask(), toGpu: toGpu() },
        [{ path: ['ask', 'toGpu'], kind: 'query', bounce: true, back: 'ack', rate: 1.8 }],
      ),
    },
    {
      short: 'HBM cliff',
      chapter: 'problem',
      title: 'Afternoon RAG prefixes hit the 80 GiB HBM cliff',
      body: [
        'Afternoon shoppers query 12 distinct 32k-token product and review RAG prefixes (12 × 5 GiB = 60 GiB) against only 30 GiB of free HBM.',
        'This capacity wall is the <span class="term">disaggregation cliff</span>: HBM overflows and evicts valuable 32k-token prefixes every 2 minutes. Returning requests miss and recompute full attention, pushing prefill recompute to 68% and TTFT to 840 ms.',
      ],
      callout: { kind: 'warn', text: 'GPU HBM is priced for compute bandwidth, not terabyte storage. Once active prefixes exceed free HBM, every eviction triggers an expensive full prefill recompute.' },
      changes: ['~ HBM adds E–F while A–B evict every 2 min', '~ Prefill recompute 5 → 68%', '~ Median TTFT 45 → 840 ms'],
      metrics: { kvPoolGb: 30, recomputePct: { v: 68, tone: 'bad' }, tpotMs: 18, ttftMs: { v: 840, tone: 'bad' } },
      scene: scene(
        {
          shoppers: shoppers(),
          router: router(),
          gpuZone: gpuZone('GPU Node 1', '30 GiB overflowing'),
          coGpu: coGpu({ load: 0.92, state: 'hot', tags: [tag('evicts every 2 min', 'red')] }),
          hbm: hbm('ABCDEF', { cells: { '0-1': 'gone' } }),
          info: info(674, 175, 'HBM capacity cliff', [
            '! working set: 60 GiB (12 × 5)',
            '! free HBM:    30 GiB (max 6)',
            '! evictions:   every ~2 min',
            '! TTFT jump:   45 → 840 ms',
          ]),
        },
        { ask: ask(), toGpu: toGpu({ label: 'recompute', tone: 'red' }) },
        [{ path: ['ask', 'toGpu'], kind: 'fail', bounce: true, back: 'ack', rate: 2.5 }],
      ),
    },
    {
      short: 'RAG stall',
      chapter: 'problem',
      title: 'Co-located 64k prefills stall interactive decode TPOT',
      body: [
        'A shopper uploads a 64k-token buying guide (10 GiB KV). One GPU shares compute-bound prefill and memory-bandwidth-bound <span class="term">decode</span> (streaming replies token by token), so that prefill monopolizes tensor cores.',
        'Every other shopper streaming tokens on the GPU stalls behind the 64k prefill. Streaming <span class="term">TPOT</span> (time-per-output-token) spikes from 18 to 145 ms, visibly freezing replies.',
      ],
      callout: { kind: 'warn', text: 'Co-locating prefill and decode mixes opposing workloads: one long uncached prompt hijacks latency for dozens of active token streams.' },
      changes: ['~ 64k RAG prefill saturates co-located GPU and evicts C from HBM', '~ Decode TPOT 18 → 145 ms', '~ Median TTFT 840 → 1,420 ms'],
      metrics: { kvPoolGb: 30, recomputePct: { v: 68, tone: 'bad' }, tpotMs: { v: 145, tone: 'bad' }, ttftMs: { v: 1420, tone: 'bad' } },
      scene: scene(
        {
          shoppers: shoppers(),
          router: router(),
          gpuZone: gpuZone('GPU Node 1', 'P/D collide'),
          coGpu: coGpu({ load: 1.0, state: 'hot', tags: [tag('64k stall', 'red'), tag('TPOT 145 ms', 'red')] }),
          hbm: hbm('ABCDEF', { cells: { '0-2': 'gone' } }),
          info: info(674, 175, 'Co-located interference', [
            '! 64k prefill: compute-bound',
            '! decode step: BW-bound',
            '! token stream freezes',
            '! TPOT: 18 → 145 ms',
          ]),
        },
        { ask: ask(), toGpu: toGpu({ label: '64k stall', tone: 'red' }) },
        [{ path: ['ask', 'toGpu'], kind: 'fail', bounce: true, back: 'fail', rate: 3.0 }],
      ),
    },
    {
      short: 'LMCache L2/L3',
      chapter: 'solution',
      title: 'LMCache spills evicted KV chunks to CPU DRAM and NVMe',
      body: [
        'Instead of dropping evicted blocks, <span class="term">LMCache</span> runs asynchronous <span class="term">KV offloading</span> to slower storage tiers. It slices prompts into 256-token chunks (<code>LMCACHE_CHUNK_SIZE</code>) keyed by rolling prefix hashes (such as <code>blake3</code>).',
        'Blocks spill from HBM (30 GiB) into host L2 CPU DRAM (<code>local_cpu</code>, 256 GiB) and L3 local NVMe SSD (<code>local_disk</code>, 2,048 GiB). Total pool reaches 2,334 GiB, cutting recomputation from 68% to 16% and TTFT to 190 ms.',
      ],
      changes: ['+ KV Pool with L2 CPU DRAM and L3 Local NVMe', '~ HBM offloads A–C blocks to DRAM instead of dropping them', '~ KV cache pool 30 → 2,334 GiB', '~ Prefill recompute 68 → 16%', '~ Median TTFT 1,420 → 190 ms'],
      metrics: { kvPoolGb: { v: 2334, tone: 'good' }, recomputePct: { v: 16, tone: 'good' }, tpotMs: { v: 145, tone: 'bad' }, ttftMs: { v: 190, tone: 'good' } },
      scene: scene(
        {
          shoppers: shoppers(),
          router: router(),
          gpuZone: gpuZone('GPU Node 1', 'HBM + LMCache'),
          coGpu: coGpu({ load: 0.78, tags: [tag('still co-located', 'amber')] }),
          hbm: hbm('ABCDEF', { cells: { '0-2': 'dim' } }),
          kvZone: kvZone('KV Pool', '2.3 TiB local'),
          l2Dram: l2Dram({ sub: '256 GiB · 51 × 32k warm' }),
          l3Nvme: l3Nvme(),
          info: info(290, 426, 'LMCache local hierarchy (illustrative)', [
            '+ L1 HBM:     30 GiB (active)',
            '+ L2 DRAM:   256 GiB (local_cpu)',
            '+ L3 NVMe: 2,048 GiB (local_disk)',
            '! co-located TPOT still 145 ms',
          ], { w: 400 }),
        },
        {
          ask: ask(),
          toGpu: toGpu(),
          gpuToDram: gpuToDram({ label: '256-tok KV', labelAt: 0.42, tone: 'teal' }),
          dramToNvme: dramToNvme({ style: 'dashed' }),
        },
        [
          { path: ['ask', 'toGpu'], kind: 'query', bounce: true, back: 'ack', rate: 2.0 },
          { path: ['gpuToDram'], kind: 'kv', bounce: true, back: 'kv', rate: 1.4 },
          { path: ['dramToNvme'], kind: 'repl', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Shared Pool',
      chapter: 'technique',
      title: 'Share KV chunks across pods and restarts',
      body: [
        'Local DRAM and NVMe stay trapped on Node 1: restarts or requests routed to GPU Node 2 cannot reach them. LMCache plugs into a <span class="term">shared KV pool</span> backed by Redis, Valkey, S3, or Mooncake Store.',
        'Any pod hashes the 256-token prefix, pulls serialized KV tensors across the network, and skips prefill across pods and restarts. Usable capacity reaches 10,526 GiB and recomputation drops to 4%.',
      ],
      changes: ['+ Shared KV Pool (8,192 GiB cluster store)', '+ GPU Node 2 reusing shared KV chunks', '~ KV cache pool 2,334 → 10,526 GiB', '~ Prefill recompute 16 → 4%', '~ Median TTFT 190 → 115 ms'],
      metrics: { kvPoolGb: { v: 10526, tone: 'good' }, recomputePct: { v: 4, tone: 'good' }, tpotMs: { v: 145, tone: 'bad' }, ttftMs: { v: 115, tone: 'good' } },
      scene: scene(
        {
          shoppers: shoppers(),
          router: router(),
          gpuZone: gpuZone('GPU Node 1', 'HBM + LMCache'),
          coGpu: coGpu({ load: 0.72 }),
          hbm: hbm('ABCDEF', { cells: { '0-2': 'dim' } }),
          pod2: pod2({ load: 0.55, tags: [tag('warm from pool', 'green')] }),
          kvZone: kvZone('KV Pool', '10.3 TiB tiered'),
          l2Dram: l2Dram(),
          l3Nvme: l3Nvme(),
          l4Shared: l4Shared({ sub: '8,192 GiB Redis / S3' }),
          info: info(235, 434, 'Cross-pod & restart sharing', [
            '+ 256-tok rolling hash (blake3)',
            '+ pod 2 skips prefill on hit',
            '+ survives pod restarts via S3',
            '! decode TPOT still 145 ms',
          ], { w: 360 }),
        },
        {
          ask: ask(),
          toGpu: toGpu(),
          toPod2: toPod2(),
          gpuToDram: gpuToDram({ label: 'offload', tone: 'teal' }),
          dramToNvme: dramToNvme(),
          nvmeToShared: nvmeToShared(),
          pod2ToShared: pod2ToShared({ tone: 'violet' }),
        },
        [
          { path: ['ask', 'toGpu'], kind: 'query', bounce: true, back: 'ack', rate: 1.6 },
          { path: ['ask', 'toPod2'], kind: 'query', bounce: true, back: 'ack', rate: 1.4 },
          { path: ['gpuToDram'], kind: 'repl', rate: 1.0 },
          { path: ['dramToNvme'], kind: 'repl', rate: 0.7 },
          { path: ['nvmeToShared'], kind: 'repl', rate: 0.6 },
          { path: ['pod2ToShared'], kind: 'kv', bounce: true, back: 'kv', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'Still shared',
      chapter: 'problem',
      title: 'Pooling KV alone cannot fix co-located decode stalls',
      body: [
        'Recomputation is now down to 4%, yet Decode TPOT remains stuck at 145 ms. Why? Both Node 1 and Node 2 still execute prefill and decode on the exact same GPUs.',
        'Whenever an uncached 64k-token catalog drop or upload misses the pool, its massive prefill pass steals compute from every shopper streaming tokens on that GPU.',
      ],
      callout: { kind: 'insight', text: 'Caching KV solves capacity across requests, but it cannot isolate compute-bound prefills from latency-sensitive decode loops on one GPU.' },
      changes: ['~ New 64k miss stalls GPU Node 1 decode streams'],
      metrics: { kvPoolGb: 10526, recomputePct: 4, tpotMs: { v: 145, tone: 'bad' }, ttftMs: 115 },
      scene: scene(
        {
          shoppers: shoppers(),
          router: router(),
          gpuZone: gpuZone('GPU Node 1', '64k miss stalls'),
          coGpu: coGpu({ load: 1.0, state: 'hot', tags: [tag('TPOT 145 ms stall', 'red')] }),
          hbm: hbm('ABCDEF', { cells: { '0-2': 'dim' } }),
          pod2: pod2({ load: 0.55 }),
          kvZone: kvZone('KV Pool', '10.3 TiB tiered'),
          l2Dram: l2Dram(),
          l3Nvme: l3Nvme(),
          l4Shared: l4Shared({ sub: '8,192 GiB Redis / S3' }),
          info: info(235, 434, 'Why TPOT stays stalled', [
            '+ 96% prefixes hit KV pool',
            '! 4% new 64k prefills still',
            '! share GPUs with decode loops',
            '! need prefill/decode split',
          ], { w: 360 }),
        },
        {
          ask: ask(),
          toGpu: toGpu({ label: '64k miss', tone: 'red' }),
          toPod2: toPod2(),
          gpuToDram: gpuToDram({ label: 'offload', tone: 'teal' }),
          dramToNvme: dramToNvme(),
          nvmeToShared: nvmeToShared(),
          pod2ToShared: pod2ToShared({ tone: 'violet' }),
        },
        [
          { path: ['ask', 'toGpu'], kind: 'fail', bounce: true, back: 'fail', rate: 2.2 },
          { path: ['ask', 'toPod2'], kind: 'query', bounce: true, back: 'ack', rate: 1.2 },
          { path: ['pod2ToShared'], kind: 'kv', bounce: true, back: 'kv', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Mooncake P/D',
      chapter: 'solution',
      title: 'Mooncake disaggregates prefill and decode over RDMA',
      body: [
        'Mooncake (Qin et al., FAST 2025) introduces KV-centric <span class="term">disaggregated serving</span>, splitting compute-bound <span class="term">prefill nodes</span> from bandwidth-bound <span class="term">decode nodes</span>. It also pools cluster CPU DRAM, NVMe, and NICs.',
        'Its <span class="term">Transfer Engine</span> streams KV tensors from Prefill GPUs or the KV pool into Decode GPUs via GPUDirect RDMA (with TCP fallback). Decode TPOT plummets from 145 to 16 ms.',
      ],
      changes: ['+ Prefill GPUs and Decode GPUs separated', '− Co-located GPU Node 1, GPU Node 2, and HBM (30 GiB free) log replaced', '~ KV cache pool 10,526 → 16,384 GiB', '~ Decode TPOT 145 → 16 ms', '~ Median TTFT 115 → 78 ms'],
      metrics: { kvPoolGb: { v: 16384, tone: 'good' }, recomputePct: 4, tpotMs: { v: 16, tone: 'good' }, ttftMs: { v: 78, tone: 'good' } },
      scene: scene(
        {
          shoppers: shoppers(),
          router: router(),
          prefillGpu: prefillGpu({ load: 0.72, sub: 'compute-bound · isolated' }),
          decodeGpu: decodeGpu({ load: 0.56, tags: [tag('TPOT 16 ms steady', 'green')] }),
          kvZone: kvZone('KV Pool', '16 TiB fabric'),
          l2Dram: l2Dram({ sub: '4 × 256 GiB DRAM' }),
          l3Nvme: l3Nvme({ sub: '4 × 2 TiB NVMe' }),
          l4Shared: l4Shared({ sub: '7 TiB Redis / S3' }),
          info: info(290, 426, 'Mooncake architecture (FAST 2025)', [
            '+ Prefill GPUs: compute-bound',
            '+ Decode GPUs:  BW-bound, isolated',
            '+ Transfer Engine: GPUDirect RDMA',
            '+ pools idle host DRAM/SSD/NICs',
          ], { w: 400 }),
        },
        {
          ask: ask(),
          toPrefill: toPrefill(),
          toDecode: toDecode(),
          prefillToDecode: prefillToDecode({ tone: 'violet' }),
          prefillToDram: prefillToDram({ tone: 'teal' }),
          dramToNvme: dramToNvme({ style: 'dashed' }),
          nvmeToShared: nvmeToShared({ style: 'dashed' }),
          dramToDecode: dramToDecode({ tone: 'violet' }),
        },
        [
          { path: ['ask', 'toPrefill'], kind: 'query', rate: 1.6 },
          { path: ['prefillToDecode'], kind: 'kv', rate: 1.3 },
          { path: ['prefillToDram'], kind: 'repl', rate: 1.0 },
          { path: ['dramToDecode'], kind: 'kv', rate: 1.2 },
          { path: ['ask', 'toDecode'], kind: 'query', bounce: true, back: 'ack', rate: 2.0 },
        ],
      ),
    },
    {
      short: 'BW break-even',
      chapter: 'tradeoff',
      title: 'Bandwidth vs compute: short prompts cost more to fetch',
      body: [
        'KV tensors are huge: at 160 KiB/token, 50 tokens take ~7.8 MiB and 1,024 tokens take 160 MiB. Over 1.25 GB/s TCP, ~6.6 ms wire time plus ~11 ms lookup and PCIe overhead totals ~18 ms, slower than ~6 ms GPU recomputation.',
        'Remote fetching wins past the <span class="term">recompute threshold</span> (~1k+ tokens on RDMA or PCIe, where 160 MiB fetches in ~7 ms vs ~110 ms compute; illustrative). Gating short prompts raises recompute to 8% intentionally, cutting TTFT to 74 ms.',
      ],
      callout: { kind: 'insight', text: 'Never fetch tiny prefixes over slow links: recomputing < 1k tokens on prefill GPUs beats metadata RTT and serialization.' },
      changes: ['~ Short < 1k-token prompts gated to local GPU prefill', '~ Prefill recompute 4 → 8% (intentional gate)', '~ Median TTFT 78 → 74 ms'],
      metrics: { kvPoolGb: 16384, recomputePct: { v: 8, tone: 'none' }, tpotMs: 16, ttftMs: { v: 74, tone: 'good' } },
      scene: scene(
        {
          shoppers: shoppers(),
          router: router({ tags: [tag('gate < 1k tok', 'blue')] }),
          prefillGpu: prefillGpu({ load: 0.68, sub: '50 tok recompute: ~6 ms' }),
          decodeGpu: decodeGpu({ load: 0.56, tags: [tag('TPOT 16 ms steady', 'green')] }),
          kvZone: kvZone('KV Pool', '16 TiB fabric'),
          l2Dram: l2Dram({ sub: '4 × 256 GiB DRAM' }),
          l3Nvme: l3Nvme({ sub: '4 × 2 TiB NVMe' }),
          l4Shared: l4Shared({ sub: '7 TiB Redis / S3' }),
          info: info(290, 426, 'Bandwidth vs compute (illustrative)', [
            '! 50 tok (7.8 MiB) TCP:  ~18 ms > 6 ms',
            '+ 1k tok (160 MiB) RDMA: ~7 ms < 110 ms',
            '+ 32k tok (5 GiB) RDMA: ~107 ms vs ~3 s',
            '# threshold drops as link BW rises',
          ], { w: 400 }),
        },
        {
          ask: ask(),
          toPrefill: toPrefill({ label: 'gate <1k' }),
          toDecode: toDecode(),
          prefillToDecode: prefillToDecode({ tone: 'violet' }),
          prefillToDram: prefillToDram({ style: 'dashed', tone: 'teal' }),
          dramToNvme: dramToNvme({ style: 'dashed' }),
          nvmeToShared: nvmeToShared({ style: 'dashed' }),
          dramToDecode: dramToDecode({ tone: 'violet' }),
        },
        [
          { path: ['ask', 'toPrefill'], kind: 'query', rate: 1.5 },
          { path: ['prefillToDecode'], kind: 'kv', rate: 1.2 },
          { path: ['dramToDecode'], kind: 'kv', rate: 1.0 },
          { path: ['ask', 'toDecode'], kind: 'query', bounce: true, back: 'ack', rate: 2.0 },
        ],
      ),
    },
    {
      short: 'Conductor',
      chapter: 'technique',
      title: 'KV-aware scheduling and early rejection protect SLOs',
      body: [
        'If every 32k-token request hits the same KV pool node, its NIC and memory bus choke. Mooncake’s global <span class="term">Conductor</span> tracks chunk replicas and node queues, using <span class="term">KV-aware scheduling</span> to balance requests across warm replicas.',
        'When traffic spikes past cluster limits, the Conductor predicts TTFT/TPOT violations and rejects doomed requests early rather than stalling everyone. Prefill recompute falls to 5%, TPOT to 15 ms, and TTFT to 62 ms.',
      ],
      changes: ['~ LLM Router upgraded to Mooncake Conductor', '+ Hot prefix replication across DRAM pool', '~ Prefill recompute 8 → 5%', '~ Decode TPOT 16 → 15 ms', '~ Median TTFT 74 → 62 ms'],
      metrics: { kvPoolGb: 16384, recomputePct: { v: 5, tone: 'good' }, tpotMs: { v: 15, tone: 'good' }, ttftMs: { v: 62, tone: 'good' } },
      scene: steadyDisaggScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Scaling KV capacity without stalling token streaming',
      body: [
        '<ul class="takeaways"><li><b>HBM capacity cliff:</b> weights leave ~30 GiB on an 80 GiB GPU, evicting long RAG prefixes and forcing costly recomputation.</li><li><b>LMCache tiering:</b> 256-token chunks spill from HBM to CPU DRAM, NVMe, and Redis, Valkey, or S3 across pods and restarts.</li><li><b>Mooncake disaggregation:</b> separating prefill nodes from decode nodes stops 64k prefills from stalling interactive decode TPOT.</li><li><b>Transfer Engine &amp; break-even:</b> GPUDirect RDMA beats prefill past the ~1k-token recompute threshold. Short prompts recompute locally.</li><li><b>Conductor scheduling:</b> KV-aware routing, hot-chunk replication, and SLO-based early rejection prevent pool NIC bottlenecks.</li></ul>',
      ],
      callout: { kind: 'next', text: 'Next up: <b>Semantic Caching with Embeddings &amp; Vector Search</b>. Skip LLM inference altogether when shoppers ask the same question in different words.' },
      metrics: { kvPoolGb: 16384, recomputePct: { v: 5, tone: 'good' }, tpotMs: { v: 15, tone: 'good' }, ttftMs: { v: 62, tone: 'good' } },
      scene: steadyDisaggScene,
    },
  ],
};
