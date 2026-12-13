import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Shared world: Shoppers (top-left) → AI Assistant (mid-left) → Intent & Policy / Valkey L2 / Stock & Checkout DB (col 2)
// → Vector Cache / KV Pool (col 3) → GPU Cluster (zone on right holding Co-located GPUs, splitting into Prefill GPUs + Decode GPUs).
// Steps 1–3 include a Prompt token-order log in the open central area before Layer 2 & 3 expand.
const shoppers = (o = {}) => box(80, 68, 'Shoppers', { icon: 'users', tone: 'orange', sub: '10k turns/hr', ...o });
const assistant = (o = {}) => box(80, 200, 'AI Assistant', { icon: 'zap', tone: 'blue', sub: 'RAG agent', ...o });

const policy = (o = {}) => box(268, 68, 'Intent & Policy', { icon: 'shield', tone: 'amber', sub: 'FAQ vs action', ...o });
const valkey = (o = {}) => box(268, 200, 'Valkey L2', { icon: 'layers', tone: 'teal', sub: 'embed · RAG · spec', ...o });
const db = (o = {}) => box(268, 332, 'Stock & Checkout DB', { icon: 'db', tone: 'violet', sub: 'live stock · CDC', ...o });

const prompt = (keys, o = {}) =>
  log(488, 108, 'Prompt', { slots: 5, to: keys.length, keys, labelAt: 'top', offsets: false, tone: 'violet', ...o });
const vector = (o = {}) => box(498, 64, 'Vector Cache', { icon: 'search', tone: 'teal', sub: 'VADD/VSIM · 45%', ...o });
const kvPool = (o = {}) => box(480, 332, 'KV Pool', { icon: 'disk', tone: 'teal', sub: 'LMCache DRAM/NVMe', ...o });

const gpuZone = (sub = 'Radix', o = {}) =>
  zone(696, 198, 200, 316, 'GPU Cluster', { tone: 'violet', sub, ...o });
const coGpu = (o = {}) => box(696, 200, 'Co-located GPUs', { icon: 'broker', tone: 'violet', sub: 'prefill + decode', ...o });
const prefill = (o = {}) => box(696, 126, 'Prefill GPUs', { icon: 'broker', tone: 'violet', sub: 'RadixAttention', ...o });
const decode = (o = {}) => box(696, 290, 'Decode GPUs', { icon: 'broker', tone: 'violet', sub: 'TPOT 15 ms', ...o });

const info = (title, lines, o = {}) => panel(400, 440, title, lines, { w: 580, ...o });

// Links: parallel, clean horizontal/vertical corridors with zero label collisions
const req = (o = {}) => link('shoppers', 'assistant', { label: 'turns', fromSide: 'b', toSide: 't', ...o });
const toDbDirect = (o = {}) => link('assistant', 'db', { label: 'RAG + tools', fromSide: 'b', toSide: 'l', labelAt: 0.65, ...o });
const toCoGpu = (o = {}) => link('assistant', 'coGpu', { label: '4.5k tok', fromSide: 'r', toSide: 'l', mid: 0.5, labelAt: 0.5, ...o });

const toPolicy = (o = {}) =>
  link('assistant', 'policy', { label: 'gate', fromSide: 'r', fromShift: -14, toSide: 'l', mid: 0.45, labelAt: 0.5, ...o });
const policyToVec = (o = {}) =>
  link('policy', 'vector', { label: 'FAQ 85%', fromSide: 'r', fromShift: -8, toSide: 'l', toShift: -4, labelAt: 0.5, ...o });
const policyToCoGpu = (o = {}) =>
  link('policy', 'coGpu', { label: 'miss + 15%', fromSide: 'b', toSide: 'l', mid: 0.35, labelAt: 0.68, ...o });

const policyToValkey = (o = {}) =>
  link('policy', 'valkey', { label: 'miss + 15%', fromSide: 'b', toSide: 't', labelAt: 0.5, ...o });
const valkeyToDb = (o = {}) =>
  link('valkey', 'db', { label: '20% miss', fromSide: 'b', fromShift: -34, toSide: 't', toShift: -34, labelAt: 0.5, ...o });
const valkeyToCoGpu = (o = {}) =>
  link('valkey', 'coGpu', { label: 'static-first', fromSide: 'r', toSide: 'l', labelAt: 0.5, ...o });

const coGpuToKv = (o = {}) =>
  link('coGpu', 'kvPool', { label: 'LMCache spill', fromSide: 'b', toSide: 'r', labelAt: 0.62, ...o });

const valkeyToPrefill = (o = {}) =>
  link('valkey', 'prefill', { label: 'static-first', fromSide: 'r', fromShift: -16, toSide: 'l', toShift: 8, mid: 0.86, labelAt: 0.48, ...o });
const policyToPrefill = (o = {}) =>
  link('policy', 'prefill', { label: '25ms fallback', style: 'dashed', fromSide: 'r', fromShift: 20, toSide: 'l', toShift: -6, mid: 0.08, labelAt: 0.54, ...o });
const prefillToDecode = (o = {}) =>
  link('prefill', 'decode', { label: 'Transfer Engine', fromSide: 'b', toSide: 't', labelAt: 0.5, ...o });
const prefillToKv = (o = {}) =>
  link('prefill', 'kvPool', { label: 'spill', fromSide: 'b', fromShift: -42, toSide: 't', mid: 0.45, labelAt: 0.55, ...o });
const kvToDecode = (o = {}) =>
  link('kvPool', 'decode', { label: '≥1k KV', fromSide: 'r', fromShift: -16, toSide: 'l', toShift: 16, mid: 0.5, labelAt: 0.5, ...o });

const cdcToValkey = (o = {}) =>
  link('db', 'valkey', { label: 'CDC DEL', fromSide: 't', fromShift: 34, toSide: 'b', toShift: 34, labelAt: 0.5, tone: 'pink', ...o });
const cdcToVec = (o = {}) =>
  link('db', 'vector', { label: 'CDC ver', fromSide: 'r', fromShift: -14, toSide: 'l', toShift: 14, mid: 0.40, labelAt: 0.34, tone: 'pink', ...o });

const settledScene = scene(
  {
    shoppers: shoppers({ sub: '10k turns/hr' }),
    assistant: assistant({ sub: '348 ms · 5-layer' }),
    policy: policy({ sub: '85% FAQ · 0.1% bad' }),
    valkey: valkey({ sub: '80% hit · 25ms L2' }),
    db: db({ sub: 'live stock · CDC', load: 0.24 }),
    vector: vector({ sub: '45% hit · ver=v43' }),
    kvPool: kvPool({ sub: 'LMCache DRAM/NVMe', tags: [tag('skip <1k fetch', 'blue')] }),
    gpuZone: gpuZone('Mooncake P/D'),
    prefill: prefill({ sub: 'Radix · <1k gate', load: 0.28 }),
    decode: decode({ sub: 'TPOT 15 ms', load: 0.32 }),
    info: info('Steady 5-layer AI assistant stack (10k turns/hr, illustrative)', [
      '+ L1/L4: static-first + Radix + LMCache + Mooncake (<1k gate)',
      '+ L2/L3: Intent + Vector Cache (cos>=0.92, FILTER) + Valkey L2',
      '+ L5:    Postgres CDC ver=v43 purge + 25 ms fail-open fallback',
    ]),
  },
  {
    req: req(),
    toPolicy: toPolicy(),
    policyToVec: policyToVec(),
    policyToValkey: policyToValkey(),
    valkeyToDb: valkeyToDb(),
    liveDb: toDbDirect({ label: 'live stock/checkout', tone: 'violet' }),
    valkeyToPrefill: valkeyToPrefill({ tone: 'green' }),
    policyToPrefill: policyToPrefill({ tone: 'amber' }),
    prefillToDecode: prefillToDecode({ tone: 'violet' }),
    prefillToKv: prefillToKv({ tone: 'teal' }),
    kvToDecode: kvToDecode({ tone: 'violet' }),
    cdcToValkey: cdcToValkey(),
    cdcToVec: cdcToVec(),
  },
  [
    {
      paths: [
        { path: ['req', 'toPolicy', 'policyToVec'], weight: 0.45, kind: 'http', bounce: true, back: 'ack' },
        { path: ['req', 'toPolicy', 'policyToValkey', 'valkeyToPrefill', 'prefillToDecode'], weight: 0.44, kind: 'kv', bounce: true, back: 'ack' },
        { path: ['req', 'toPolicy', 'policyToValkey', 'valkeyToDb'], weight: 0.11, kind: 'query', bounce: true, back: 'ack' },
      ],
      pick: 'weights',
      rate: 3.0,
    },
    { path: ['req', 'liveDb'], kind: 'query', bounce: true, back: 'ack', rate: 1.0 },
    { path: ['prefillToKv'], kind: 'kv', rate: 0.7 },
    { path: ['kvToDecode'], kind: 'kv', rate: 1.1 },
    { path: ['cdcToValkey'], kind: 'inval', rate: 0.6 },
    { path: ['cdcToVec'], kind: 'cdc', rate: 0.6 },
  ],
);

export default {
  id: 'design-ai-assistant-stack',
  title: 'Whole System: Production AI Assistant Caching Stack',
  summary: 'Layer prompt ordering, semantic filtering, Valkey L2, RadixAttention, Mooncake KV, and CDC guards.',
  minutes: 11,
  level: 'advanced',
  metrics: [
    { key: 'ttftMs', label: 'Avg TTFT', unit: 'ms', better: 'lower' },
    { key: 'costPer1k', label: 'Cost / 1k turns', unit: 'USD', better: 'lower' },
    { key: 'kvHit', label: 'KV prefix hit', unit: '%', better: 'higher' },
    { key: 'staleRisk', label: 'Stale risk', unit: '/1k', better: 'lower' },
  ],
  legend: [
    ['query', 'turn / live DB call'],
    ['kv', 'KV tensor / vector'],
    ['http', 'cached FAQ / L2 hit'],
    ['inval', 'key / ver purge'],
    ['cdc', 'Postgres CDC event'],
    ['ack', 'streamed reply'],
    ['fail', 'miss / stall / hang'],
  ],
  goals: [
    { text: 'Why dynamic prompt tokens bust KV prefix reuse and push naive RAG turns to 4.2 s', step: 2 },
    { text: 'How static-first prompt ordering unlocks RadixAttention KV prefix hits', step: 3 },
    { text: 'How an intent gate and metadata-filtered vector cache safely serve read-only FAQs', step: 4 },
    { text: 'How Valkey L2 caches embeddings, chunks, and static tools while live stock bypasses', step: 5 },
    { text: 'How LMCache KV pools and Mooncake prefill/decode disaggregation scale past HBM limits', step: 8 },
    { text: 'How Postgres CDC and tight cache timeouts protect freshness and tail latency', step: 10 },
  ],
  quiz: [
    {
      q: 'The AI Assistant runs static-first prompts behind Mooncake disaggregated GPUs, yet a logging update inserts <code>request_id</code> at token 8 and KV prefix hit drops from 84% to 0%. Why?',
      options: [
        'Mooncake’s Transfer Engine refuses RDMA transfers whenever request IDs appear',
        'Vector Cache disables HNSW lookups once prompt lengths cross 4,000 tokens',
        'Prefix matching starts at token 0, so a change at token 8 misses trailing KV',
        'Valkey L2 normalizes the request ID into lowercase and overwrites system rules',
      ],
      answer: 2,
      why: 'RadixAttention matches exact token sequences from offset 0. Inserting a unique request ID or timestamp at token 8 diverges there and forces full prefill recomputation on all 4,500 trailing tokens.',
    },
    {
      q: 'Shoppers ask “Cancel my order #42” and “Is it machine washable?” on SKU B. Which Layer 2 guard stops Vector Cache from returning cached “Track order #42” instructions or SKU A care notes?',
      options: [
        'Bypass order actions at Intent & Policy, and pre-filter VSIM by tenant, sku, and ver',
        'Raise the cosine similarity cutoff to 0.99 without metadata filters or an intent router',
        'Cache order-action replies inside Redis 8 Vector Sets keyed by cosine similarity >= 0.92',
        'Keep one shared SKU-free index and rely on post-filtering HNSW candidates after VSIM',
      ],
      answer: 0,
      why: 'Intent & Policy keeps order-action and account intents off the semantic cache, while <code>VSIM ... FILTER</code> on <code>tenant</code>, <code>sku</code>, and catalog <code>ver</code> isolates candidates before matching. Raising cosine to 0.99 alone still leaks identical questions across SKUs (cos 1.00).',
    },
    {
      q: 'During a flash sale, someone caches <code>check_stock</code> and <code>checkout</code> for 10 minutes in Valkey L2 alongside <code>get_product</code>, pushing Stale risk to 40 /1k. Which boundary fixes this?',
      options: [
        'Move check_stock outputs into the static system prompt prefix on Prefill GPUs',
        'Keep check_stock and checkout in Valkey L2 under a shorter 60-second blind TTL',
        'Cache checkout responses in Vector Cache filtered by SKU and cosine >= 0.92',
        'Cache embed, RAG, and static specs in L2; route check_stock and checkout live',
      ],
      answer: 3,
      why: 'Embeddings, top-k retrieval chunks, and static product specs are deterministic and safe to cache in Valkey L2. Mutable inventory and checkout mutations must hit Stock & Checkout DB live because even a 60 s blind TTL oversells during a flash sale.',
    },
    {
      q: 'A price drop on jacket A leaves stale FAQ answers in Vector Cache, and silent packet loss on one Valkey L2 shard stalls turns for 30 s. Which Layer 5 safeguards fix both?',
      options: [
        'Poll Valkey L2 with SCAN every 5 minutes and raise socket read timeouts to 60 seconds',
        'Stream Postgres CDC to bump ver and purge keys, plus 25 ms fail-open timeouts to GPU/DB',
        'Keep 30 s socket timeouts so in-flight Valkey L2 retries finish without hitting the DB',
        'Evict Vector Cache via TTL alone and queue stalled app worker threads behind Valkey L2',
      ],
      answer: 1,
      why: 'Postgres CDC keeps cache freshness tight without polling scans by bumping catalog <code>ver</code> and issuing targeted deletes, while 25 ms timeouts with circuit-breaker bypass prevent hung cache sockets from blocking app threads.',
    },
  ],
  steps: [
    {
      short: 'Launch',
      chapter: 'setup',
      title: 'An uncached RAG assistant serves light launch traffic cleanly',
      body: [
        'Our shop’s AI Assistant launches at 1,200 turns/hr (20/min). Each turn builds a 4,500-token Retrieval-Augmented Generation (RAG) prompt from store rules, tool schemas, catalog docs, and the question.',
        'At light load, pre-LLM lookups take 700 ms and unqueued GPU prefill takes 900 ms. Avg time-to-first-token (TTFT) is 1,600 ms (2.0 s full turn with 400 ms decode), costing 18 USD per 1k turns.',
      ],
      callout: {
        kind: 'tip',
        text: 'Latencies, turn rates (10k turns/hr at scale), costs, and hit rates are illustrative for a 70B-class GQA assistant.',
      },
      metrics: { ttftMs: 1600, costPer1k: 18, kvHit: 0, staleRisk: 0 },
      scene: scene(
        {
          shoppers: shoppers({ sub: '1.2k turns/hr' }),
          assistant: assistant({ sub: 'uncached loop' }),
          db: db({ sub: 'RAG + tools · 700 ms', load: 0.25 }),
          prompt: prompt(['S0', 'TL', 'D1', 'Q1'], {
            marks: [mark(0, 'sys+tools+docs', 'blue', 'top'), mark(3, 'query', 'orange', 'bottom')],
          }),
          gpuZone: gpuZone('uncached'),
          coGpu: coGpu({ sub: '900 ms prefill', load: 0.24 }),
          info: info('Launch baseline: uncached RAG agent (illustrative)', [
            '  1. Embed + RAG + DB tools:  700 ms (0% cached)',
            '  2. Full 4.5k-tok prefill:   900 ms → 1,600 ms TTFT',
            '  3. Decode (400 ms):         2.0 s full turn · 18 USD / 1k',
          ]),
        },
        {
          req: req({ label: '20/min' }),
          toDbDirect: toDbDirect(),
          toCoGpu: toCoGpu(),
        },
        [
          { path: ['req', 'toDbDirect'], kind: 'query', bounce: true, back: 'ack', rate: 1.0 },
          { path: ['req', 'toCoGpu'], kind: 'query', bounce: true, back: 'ack', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Uncached 4.2s',
      chapter: 'problem',
      title: 'Scale and a token-12 timestamp turn naive RAG into 4.2 s waits',
      body: [
        'Traffic climbs to 10,000 turns/hr, and tracing prepends a dynamic timestamp at token 12. Even with prefix caching enabled, every request diverges at token 12.',
        'KV prefix hit stays at 0%. Saturated Co-located GPUs queue prefill to 2,900 ms plus 900 ms of DB/RAG calls. Avg TTFT reaches 3,800 ms (4.2 s turn) at 18 USD per 1k turns.',
      ],
      callout: {
        kind: 'warn',
        text: 'Putting even one changing token at position 12 wastes thousands of downstream KV tokens and turns scale into GPU queueing.',
      },
      changes: [
        '~ Traffic jumps 1.2k → 10k turns/hr',
        '~ Prompt places dynamic TS at token 12, busting S0, TL, D1',
        '~ Co-located GPUs saturate (95% load)',
        '~ Avg TTFT 1,600 → 3,800 ms (4.2 s turn)',
      ],
      metrics: { ttftMs: { v: 3800, tone: 'bad' }, costPer1k: { v: 18, tone: 'bad' }, kvHit: 0, staleRisk: 0 },
      scene: scene(
        {
          shoppers: shoppers({ sub: '10k turns/hr' }),
          assistant: assistant({ sub: '4.2 s · busted!' }),
          db: db({ sub: 'RAG + tools · 900 ms', load: 0.72 }),
          prompt: prompt(['TS', 'S0', 'TL', 'D1', 'Q1'], {
            cells: { 0: 'hot', '1-4': 'gone' },
            marks: [mark(0, 'ts@12', 'red', 'top'), mark(1, 'KV busted!', 'red', 'bottom')],
          }),
          gpuZone: gpuZone('0% hit!'),
          coGpu: coGpu({ sub: '2,900 ms queue!', state: 'hot', load: 0.95, tags: [tag('saturated', 'red')] }),
          info: info('Naive uncached RAG + prefix bust (4.2 s turn)', [
            '! [tok 12: ts] busts all 4.5k trailing tokens (0% KV hit)',
            '! Pre-LLM (900 ms) + queued GPU prefill (2,900 ms) = 3,800 ms TTFT',
            '! + 400 ms decode = 4.2 s full turn | Cost: 18 USD / 1k turns',
          ]),
        },
        {
          req: req({ label: '167/min', tone: 'red' }),
          toDbDirect: toDbDirect({ tone: 'amber' }),
          toCoGpu: toCoGpu({ label: '2.9 s!', tone: 'red' }),
        },
        [
          { path: ['req', 'toDbDirect'], kind: 'query', bounce: true, back: 'ack', rate: 2.2 },
          { path: ['req', 'toCoGpu'], kind: 'fail', bounce: true, back: 'fail', rate: 3.0 },
        ],
      ),
    },
    {
      short: 'L1: Prompt',
      chapter: 'solution',
      title: 'Layer 1: Static-first prompt ordering unlocks RadixAttention',
      body: [
        'Apply Layer 1 with a <span class="term">static-first prompt</span>: keep instructions, sorted tool schemas, and retrieved docs at token 0. Dynamic timestamps and the user turn move to the tail.',
        'On Co-located GPUs, <span class="term">RadixAttention</span> (a prefix radix tree of cached KV blocks) reuses the shared prefix immediately. KV prefix hit jumps to 72%, GPU prefill drops to 800 ms, Avg TTFT hits 1,700 ms, and cost falls to 12 USD.',
      ],
      changes: [
        '~ Prompt reordered static-first: S0, TL, D1 before TS, Q1',
        '~ Co-located GPUs warm RadixAttention prefix tree',
        '~ KV prefix hit 0 → 72%, Avg TTFT 3,800 → 1,700 ms, Cost / 1k turns 18 → 12 USD',
      ],
      metrics: { ttftMs: { v: 1700, tone: 'good' }, costPer1k: { v: 12, tone: 'good' }, kvHit: { v: 72, tone: 'good' }, staleRisk: 0 },
      scene: scene(
        {
          shoppers: shoppers(),
          assistant: assistant({ sub: 'L1 · static-first' }),
          db: db({ sub: 'RAG + tools · 900 ms', load: 0.72 }),
          prompt: prompt(['S0', 'TL', 'D1', 'TS', 'Q1'], {
            marks: [mark(0, 'prefix 72%', 'green', 'top'), mark(3, 'tail', 'teal', 'bottom')],
          }),
          gpuZone: gpuZone('Radix 72%'),
          coGpu: coGpu({ sub: '800 ms prefill', load: 0.48, tags: [tag('72% KV hit', 'green')] }),
          info: info('Layer 1: Prompt engineering for KV prefix caching', [
            '+ [0..3599] sys + sorted tools + docs (shared radix root)',
            '+ [tail]    timestamp + session_id + user query',
            '+ GPU prefill: 2,900 → 800 ms | TTFT: 1,700 ms | 12 USD / 1k',
          ]),
        },
        {
          req: req(),
          toDbDirect: toDbDirect(),
          toCoGpu: toCoGpu({ label: '72% KV hit', tone: 'green' }),
        },
        [
          { path: ['req', 'toDbDirect'], kind: 'query', bounce: true, back: 'ack', rate: 2.0 },
          { path: ['req', 'toCoGpu'], kind: 'kv', bounce: true, back: 'ack', rate: 2.2 },
        ],
      ),
    },
    {
      short: 'L2: Semantic',
      chapter: 'solution',
      title: 'Layer 2: Intent gate and semantic vector cache skip the LLM',
      body: [
        'Add Layer 2 ahead of RAG. A 5 ms <span class="term">intent gate</span> (<code>Intent &amp; Policy</code>) bypasses 15% account, order-action, and checkout queries so “Cancel order” never matches “Track order”.',
        'Product FAQs (85%) query <code>Vector Cache</code> (Redis 8 <code>VADD</code>/<code>VSIM</code> or <code>FT.HYBRID</code>) with <code>tenant</code>/<code>sku</code>/<code>ver</code> pre-filters and cosine ≥ 0.92. Hits (45%) take 20 ms (5 ms gate + 10 ms embed + 5 ms search), cutting Avg TTFT to 953 ms (6.6 USD).',
      ],
      callout: {
        kind: 'insight',
        text: 'Strict pre-filtering + high cosine thresholds keep false hits near zero while skipping tools and GPUs entirely on 45% of turns.',
      },
      changes: [
        '− Prompt detail (zoomed out to full stack)',
        '+ Intent & Policy gate (5 ms FAQ vs action router)',
        '+ Vector Cache (Redis 8 VADD/VSIM, FILTER, cos >= 0.92)',
        '~ Avg TTFT 1,700 → 953 ms, Cost / 1k turns 12 → 6.6 USD',
      ],
      metrics: { ttftMs: { v: 953, tone: 'good' }, costPer1k: { v: 6.6, tone: 'good' }, kvHit: 72, staleRisk: 0 },
      scene: scene(
        {
          shoppers: shoppers(),
          assistant: assistant({ sub: 'Layers 1–2' }),
          policy: policy({ sub: '85% FAQ · 0.1% bad' }),
          db: db({ sub: 'RAG + tools · 900 ms', load: 0.42 }),
          vector: vector(),
          gpuZone: gpuZone('Radix 72%'),
          coGpu: coGpu({ sub: '55% traffic · 800 ms', load: 0.28 }),
          info: info('Layer 2: Semantic cache + intent & metadata guard', [
            '+ Intent & Policy: 5 ms gate routes 85% FAQ vs 15% bypass',
            '+ Vector Cache: 10 ms embed + 5 ms HNSW FILTER(tenant,sku,ver)',
            '+ 45% hits @ 20 ms | 40% miss @ 1,720 ms | 15% bypass @ 1,705 ms',
          ]),
        },
        {
          req: req(),
          toPolicy: toPolicy(),
          policyToVec: policyToVec(),
          policyToCoGpu: policyToCoGpu(),
          toDbDirect: toDbDirect({ label: '55% RAG/tools' }),
        },
        [
          {
            paths: [
              { path: ['req', 'toPolicy', 'policyToVec'], weight: 0.45, kind: 'http', bounce: true, back: 'ack' },
              { path: ['req', 'toPolicy', 'policyToCoGpu'], weight: 0.40, kind: 'kv', bounce: true, back: 'ack' },
              { path: ['req', 'toPolicy', 'policyToCoGpu'], weight: 0.15, kind: 'query', bounce: true, back: 'ack' },
            ],
            pick: 'weights',
            rate: 2.8,
          },
          { path: ['req', 'toDbDirect'], kind: 'query', bounce: true, back: 'ack', rate: 1.5 },
        ],
      ),
    },
    {
      short: 'L3: Valkey L2',
      chapter: 'solution',
      title: 'Layer 3: Valkey L2 caches deterministic work while stock stays live',
      body: [
        'The remaining 55% of turns still pay 900 ms for pre-LLM calls. Add <code>Valkey L2</code> as a <span class="term">deterministic tool cache</span> for embeddings <code>(model_id, normalize(text))</code>, RAG chunks <code>(query_hash, index_ver)</code>, and static spec tools.',
        'At 80% hits, cached lookups shrink 750 → 150 ms. Live <code>check_stock</code> and <code>checkout</code> (150 ms) bypass straight to DB, keeping Stale risk at 0 /1k and Avg TTFT at 623 ms (5.8 USD).',
      ],
      changes: [
        '+ Valkey L2 (embed + RAG chunk + static spec tool cache)',
        '~ Intent & Policy routes misses + 15% actions via Valkey L2',
        '~ Direct DB link narrows to live check_stock and checkout',
        '~ Avg TTFT 953 → 623 ms, Cost / 1k turns 6.6 → 5.8 USD',
      ],
      metrics: { ttftMs: { v: 623, tone: 'good' }, costPer1k: { v: 5.8, tone: 'good' }, kvHit: 72, staleRisk: 0 },
      scene: scene(
        {
          shoppers: shoppers(),
          assistant: assistant({ sub: 'Layers 1–3' }),
          policy: policy({ sub: '85% FAQ · 0.1% bad' }),
          valkey: valkey({ sub: '80% hit · embed/spec' }),
          db: db({ sub: '20% miss + live stock', load: 0.24 }),
          vector: vector(),
          gpuZone: gpuZone('Radix 72%'),
          coGpu: coGpu({ sub: '800 ms prefill', load: 0.28 }),
          info: info('Layer 3: Deterministic Valkey L2 + live DB mutability split', [
            '+ Embed (model_id, norm) + RAG (query_hash, index_ver) + spec: 80% hit',
            '+ Pre-LLM drops 900 → 300 ms (150 ms cached stages + 150 ms live DB)',
            '+ check_stock & checkout stay live → Stale risk 0 /1k | TTFT 623 ms',
          ]),
        },
        {
          req: req(),
          toPolicy: toPolicy(),
          policyToVec: policyToVec(),
          policyToValkey: policyToValkey(),
          valkeyToDb: valkeyToDb(),
          liveDb: toDbDirect({ label: 'live stock/checkout', tone: 'violet' }),
          valkeyToCoGpu: valkeyToCoGpu(),
        },
        [
          {
            paths: [
              { path: ['req', 'toPolicy', 'policyToVec'], weight: 0.45, kind: 'http', bounce: true, back: 'ack' },
              { path: ['req', 'toPolicy', 'policyToValkey', 'valkeyToCoGpu'], weight: 0.44, kind: 'kv', bounce: true, back: 'ack' },
              { path: ['req', 'toPolicy', 'policyToValkey', 'valkeyToDb'], weight: 0.11, kind: 'query', bounce: true, back: 'ack' },
            ],
            pick: 'weights',
            rate: 2.8,
          },
          { path: ['req', 'liveDb'], kind: 'query', bounce: true, back: 'ack', rate: 1.2 },
        ],
      ),
    },
    {
      short: 'HBM & P/D',
      chapter: 'problem',
      title: 'Afternoon RAG prefixes overflow HBM and stall co-located decode',
      body: [
        'Afternoon catalog sessions and 64k-token buying guides exceed the 30 GiB free high-bandwidth memory (HBM) budget on Co-located GPUs.',
        'RadixAttention evicts warm prefix trees every 2 minutes, dropping KV prefix hit to 34% (down from 72%). Long prefills also stall decode streams, pushing GPU wait to 1,520 ms (Avg TTFT 1,019 ms, 9.2 USD).',
      ],
      callout: {
        kind: 'warn',
        text: 'GPU HBM is too small for large multi-turn catalogs, and sharing one GPU for 64k prefill plus decode freezes token streaming.',
      },
      changes: [
        '~ Co-located GPUs overflow 30 GiB HBM and stall decode streams',
        '~ KV prefix hit 72 → 34%',
        '~ Avg TTFT 623 → 1,019 ms, Cost / 1k turns 5.8 → 9.2 USD',
      ],
      metrics: { ttftMs: { v: 1019, tone: 'bad' }, costPer1k: { v: 9.2, tone: 'bad' }, kvHit: { v: 34, tone: 'bad' }, staleRisk: 0 },
      scene: scene(
        {
          shoppers: shoppers(),
          assistant: assistant({ sub: 'GPU cliff!' }),
          policy: policy({ sub: '85% FAQ · 0.1% bad' }),
          valkey: valkey({ sub: '80% hit · embed/spec' }),
          db: db({ sub: '20% miss + live stock', load: 0.24 }),
          vector: vector(),
          gpuZone: gpuZone('HBM cliff!'),
          coGpu: coGpu({ sub: '1,520 ms · P/D stall', state: 'hot', load: 0.94, tags: [tag('HBM evict + stall', 'red')] }),
          info: info('GPU bottleneck: HBM eviction cliff + co-located interference', [
            '! Afternoon 32k/64k working set exceeds 30 GiB free HBM',
            '! Prefix hit collapses 72 → 34% | GPU prefill 800 → 1,520 ms',
            '! Co-located 64k prefills stall decode streams | TTFT 1,019 ms',
          ]),
        },
        {
          req: req(),
          toPolicy: toPolicy(),
          policyToVec: policyToVec(),
          policyToValkey: policyToValkey(),
          valkeyToDb: valkeyToDb(),
          liveDb: toDbDirect({ label: 'live stock/checkout', tone: 'violet' }),
          valkeyToCoGpu: valkeyToCoGpu({ label: 'recompute!', tone: 'red' }),
        },
        [
          {
            paths: [
              { path: ['req', 'toPolicy', 'policyToVec'], weight: 0.45, kind: 'http', bounce: true, back: 'ack' },
              { path: ['req', 'toPolicy', 'policyToValkey', 'valkeyToCoGpu'], weight: 0.55, kind: 'fail', bounce: true, back: 'fail' },
            ],
            pick: 'weights',
            rate: 2.8,
          },
          { path: ['req', 'liveDb'], kind: 'query', bounce: true, back: 'ack', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'L4: LMCache',
      chapter: 'solution',
      title: 'Layer 4a: Prefix-aware routing and LMCache spill KV to DRAM/NVMe',
      body: [
        'Add prefix-aware routing and <span class="term">LMCache</span>, which spills evicted 256-token KV blocks to <code>KV Pool</code> (CPU DRAM and NVMe) via tiered <span class="term">KV offloading</span>.',
        'KV prefix hit jumps to 88% across pods and sessions, trimming GPU wait to 480 ms (Avg TTFT 447 ms, 4.8 USD). Yet co-located 64k misses still stall decode.',
      ],
      changes: [
        '+ KV Pool (LMCache CPU DRAM + NVMe offload)',
        '~ Prefix-aware routing + LMCache spill cut GPU recompute',
        '~ KV prefix hit 34 → 88%, Avg TTFT 1,019 → 447 ms, Cost / 1k turns 9.2 → 4.8 USD',
      ],
      metrics: { ttftMs: { v: 447, tone: 'good' }, costPer1k: { v: 4.8, tone: 'good' }, kvHit: { v: 88, tone: 'good' }, staleRisk: 0 },
      scene: scene(
        {
          shoppers: shoppers(),
          assistant: assistant({ sub: 'prefix route' }),
          policy: policy({ sub: '85% FAQ · 0.1% bad' }),
          valkey: valkey({ sub: '80% hit · embed/spec' }),
          db: db({ sub: '20% miss + live stock', load: 0.24 }),
          vector: vector(),
          kvPool: kvPool({ tags: [tag('256-tok KV chunks', 'teal')] }),
          gpuZone: gpuZone('LMCache'),
          coGpu: coGpu({ sub: '480 ms · P/D shared', load: 0.64 }),
          info: info('Layer 4a: Prefix routing + LMCache DRAM/NVMe spill', [
            '+ LMCache offloads evicted 256-token chunks to CPU DRAM & NVMe',
            '+ KV prefix hit jumps 34 → 88% | Avg TTFT drops 1,019 → 447 ms',
            '! Uncached 64k misses still share GPU cores with active decode',
          ]),
        },
        {
          req: req(),
          toPolicy: toPolicy(),
          policyToVec: policyToVec(),
          policyToValkey: policyToValkey(),
          valkeyToDb: valkeyToDb(),
          liveDb: toDbDirect({ label: 'live stock/checkout', tone: 'violet' }),
          valkeyToCoGpu: valkeyToCoGpu({ label: 'prefix-routed', tone: 'teal' }),
          coGpuToKv: coGpuToKv({ tone: 'teal' }),
        },
        [
          {
            paths: [
              { path: ['req', 'toPolicy', 'policyToVec'], weight: 0.45, kind: 'http', bounce: true, back: 'ack' },
              { path: ['req', 'toPolicy', 'policyToValkey', 'valkeyToCoGpu'], weight: 0.55, kind: 'kv', bounce: true, back: 'ack' },
            ],
            pick: 'weights',
            rate: 2.8,
          },
          { path: ['coGpuToKv'], kind: 'kv', bounce: true, back: 'kv', rate: 1.4 },
          { path: ['req', 'liveDb'], kind: 'query', bounce: true, back: 'ack', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'L4: Mooncake',
      chapter: 'technique',
      title: 'Layer 4b: Mooncake disaggregates prefill and decode with a <1k gate',
      body: [
        'Adopt Mooncake’s <span class="term">disaggregated serving</span>: split <code>GPU Cluster</code> into <code>Prefill GPUs</code> and <code>Decode GPUs</code> linked by the GPUDirect RDMA <code>Transfer Engine</code>. Long 64k prefills never stall decode time-per-output-token (TPOT).',
        'Below a ~1k-token <span class="term">recompute threshold</span>, local GPU prefill beats remote fetch RTT, so Mooncake skips tiny transfers. KV prefix hit settles at 84%, cutting Avg TTFT to 348 ms and cost to 4.4 USD.',
      ],
      callout: {
        kind: 'insight',
        text: 'Never pull tiny < 1k-token KV chunks over the network when prefill GPUs can recompute them faster than lookup plus wire RTT.',
      },
      changes: [
        '− Co-located GPUs replaced by disaggregated nodes',
        '+ Prefill GPUs and Decode GPUs linked by Transfer Engine',
        '~ KV Pool adds ≥1k KV RDMA fetch (short <1k recomputes locally)',
        '~ KV prefix hit 88 → 84%, Avg TTFT 447 → 348 ms, Cost / 1k turns 4.8 → 4.4 USD',
      ],
      metrics: { ttftMs: { v: 348, tone: 'good' }, costPer1k: { v: 4.4, tone: 'good' }, kvHit: { v: 84, tone: 'none' }, staleRisk: 0 },
      scene: scene(
        {
          shoppers: shoppers(),
          assistant: assistant({ sub: 'Layers 1–4' }),
          policy: policy({ sub: '85% FAQ · 0.1% bad' }),
          valkey: valkey({ sub: '80% hit · embed/spec' }),
          db: db({ sub: '20% miss + live stock', load: 0.24 }),
          vector: vector(),
          kvPool: kvPool({ tags: [tag('skip <1k fetch', 'blue')] }),
          gpuZone: gpuZone('Mooncake P/D'),
          prefill: prefill({ sub: 'Radix · <1k gate', load: 0.28 }),
          decode: decode({ sub: 'TPOT 15 ms', load: 0.32 }),
          info: info('Layer 4b: Mooncake P/D disaggregation + <1k gate', [
            '+ Prefill GPUs compute KV and stream via RDMA Transfer Engine',
            '+ Decode GPUs stay isolated at steady 15 ms TPOT during 64k runs',
            '+ Skip remote KV fetches < 1k tokens → TTFT 348 ms | 4.4 USD / 1k',
          ]),
        },
        {
          req: req(),
          toPolicy: toPolicy(),
          policyToVec: policyToVec(),
          policyToValkey: policyToValkey(),
          valkeyToDb: valkeyToDb(),
          liveDb: toDbDirect({ label: 'live stock/checkout', tone: 'violet' }),
          valkeyToPrefill: valkeyToPrefill({ tone: 'green' }),
          prefillToDecode: prefillToDecode({ tone: 'violet' }),
          prefillToKv: prefillToKv({ tone: 'teal' }),
          kvToDecode: kvToDecode({ tone: 'violet' }),
        },
        [
          {
            paths: [
              { path: ['req', 'toPolicy', 'policyToVec'], weight: 0.45, kind: 'http', bounce: true, back: 'ack' },
              { path: ['req', 'toPolicy', 'policyToValkey', 'valkeyToPrefill', 'prefillToDecode'], weight: 0.44, kind: 'kv', bounce: true, back: 'ack' },
              { path: ['req', 'toPolicy', 'policyToValkey', 'valkeyToDb'], weight: 0.11, kind: 'query', bounce: true, back: 'ack' },
            ],
            pick: 'weights',
            rate: 3.0,
          },
          { path: ['prefillToKv'], kind: 'kv', rate: 0.7 },
          { path: ['kvToDecode'], kind: 'kv', rate: 1.1 },
          { path: ['req', 'liveDb'], kind: 'query', bounce: true, back: 'ack', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Stale & hang',
      chapter: 'problem',
      title: 'Price edits go stale and a hung cache shard freezes turns for 30 s',
      body: [
        'Two Day-2 failures hit production. An admin lowers jacket A’s price in DB, yet Vector Cache and Valkey L2 still return old values (Stale risk hits 28 /1k).',
        'Meanwhile, silent packet loss stalls one Valkey L2 shard without closing sockets. Without tight timeouts, 5% of turns hang 30 s, spiking Avg TTFT to 1,848 ms.',
      ],
      callout: {
        kind: 'warn',
        text: 'Fast caches become liabilities if price edits linger past TTLs or hung cache sockets stall app worker pools.',
      },
      changes: [
        '~ Stock & Checkout DB updates price (Vector Cache & Valkey L2 stale)',
        '~ Valkey L2 suffers 5% silent 30 s socket hangs',
        '~ Stale risk 0 → 28 /1k, Avg TTFT 348 → 1,848 ms',
      ],
      metrics: { ttftMs: { v: 1848, tone: 'bad' }, costPer1k: 4.4, kvHit: { v: 84, tone: 'none' }, staleRisk: { v: 28, tone: 'bad' } },
      scene: scene(
        {
          shoppers: shoppers(),
          assistant: assistant({ sub: '5% hung · 1.85 s' }),
          policy: policy({ sub: '85% FAQ · 0.1% bad' }),
          valkey: valkey({ sub: '30 s hang · stale!', state: 'hot' }),
          db: db({ sub: 'price edited in DB!', load: 0.26, tags: [tag('no CDC purge', 'amber')] }),
          vector: vector({ sub: 'stale ver=v42!', state: 'hot' }),
          kvPool: kvPool({ tags: [tag('skip <1k fetch', 'blue')] }),
          gpuZone: gpuZone('Mooncake P/D'),
          prefill: prefill({ sub: 'Radix · <1k gate', load: 0.28 }),
          decode: decode({ sub: 'TPOT 15 ms', load: 0.32 }),
          info: info('Day-2 hazards: missing CDC purge + missing timeouts', [
            '! Price edit in DB leaves stale v42 entries (28 stale / 1k)',
            '! Silent packet loss on Valkey L2 blocks 5% of turns for 30 s',
            '! Avg TTFT: 348 + (0.05 × 30,000) = 1,848 ms',
          ]),
        },
        {
          req: req({ tone: 'red' }),
          toPolicy: toPolicy(),
          policyToVec: policyToVec({ tone: 'amber' }),
          policyToValkey: policyToValkey({ label: '30 s hang!', tone: 'red' }),
          valkeyToDb: valkeyToDb(),
          liveDb: toDbDirect({ label: 'live stock/checkout', tone: 'violet' }),
          valkeyToPrefill: valkeyToPrefill({ tone: 'red' }),
          prefillToDecode: prefillToDecode({ tone: 'violet' }),
          prefillToKv: prefillToKv({ tone: 'teal' }),
          kvToDecode: kvToDecode({ tone: 'violet' }),
        },
        [
          {
            paths: [
              { path: ['req', 'toPolicy', 'policyToVec'], weight: 0.45, kind: 'inval', bounce: true, back: 'fail' },
              { path: ['req', 'toPolicy', 'policyToValkey'], weight: 0.25, kind: 'fail', bounce: true, back: 'fail' },
              { path: ['req', 'toPolicy', 'policyToValkey', 'valkeyToPrefill', 'prefillToDecode'], weight: 0.30, kind: 'kv', bounce: true, back: 'ack' },
            ],
            pick: 'weights',
            rate: 3.0,
          },
          { path: ['req', 'liveDb'], kind: 'query', bounce: true, back: 'ack', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'L5: CDC+guard',
      chapter: 'solution',
      title: 'Layer 5: Postgres CDC purges and 25 ms fail-open timeouts protect production',
      body: [
        'Add Layer 5 resilience. Postgres <span class="term">CDC</span> (Change Data Capture) tails WAL commits, bumping catalog <code>ver</code> and purging Valkey L2 keys in ~150 ms. Stale risk returns to 0 /1k.',
        'Pair CDC with a <span class="term">fail-open bypass</span>: 25 ms cache timeouts and a circuit breaker skip stalled shards straight to GPUs and DB. Avg TTFT returns to 348 ms.',
      ],
      changes: [
        '+ CDC DEL link from Stock & Checkout DB to Valkey L2',
        '+ CDC ver link from Stock & Checkout DB to Vector Cache',
        '+ 25 ms fail-open fallback link from Intent & Policy to Prefill GPUs',
        '~ Stale risk 28 → 0 /1k, Avg TTFT 1,848 → 348 ms',
      ],
      metrics: { ttftMs: { v: 348, tone: 'good' }, costPer1k: 4.4, kvHit: { v: 84, tone: 'none' }, staleRisk: { v: 0, tone: 'good' } },
      scene: settledScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Defense-in-depth caching across prompts, vectors, L2, KV, and CDC',
      body: [
        '<ul class="takeaways"><li><b>Layer 1 (Prompt order):</b> place instructions, sorted tools, and docs before dynamic timestamps so RadixAttention hits from token 0.</li><li><b>Layer 2 (Semantic + Intent):</b> bypass order/checkout intents; serve FAQs via Redis 8 <code>VADD</code>/<code>VSIM</code> or <code>FT.HYBRID</code> with <code>tenant</code>/<code>sku</code>/<code>ver</code> filters and cosine ≥ 0.92.</li><li><b>Layer 3 (Valkey L2 + live DB):</b> cache embeddings, RAG chunks, and static specs; keep <code>check_stock</code> and <code>checkout</code> live.</li><li><b>Layer 4 (Radix + LMCache + Mooncake):</b> spill KV to DRAM/NVMe, separate prefill from decode over RDMA, and recompute &lt; 1k tails.</li><li><b>Layer 5 (CDC + resilience):</b> stream Postgres CDC to bump <code>ver</code> and purge stale keys; use 25 ms fail-open timeouts.</li></ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>When Not to Cache</b>. See when uniform keys, high-churn writes, or warm DB buffer pools make skipping external caches faster and safer.',
      },
      metrics: { ttftMs: { v: 348, tone: 'good' }, costPer1k: 4.4, kvHit: { v: 84, tone: 'none' }, staleRisk: { v: 0, tone: 'good' } },
      scene: settledScene,
    },
  ],
};
