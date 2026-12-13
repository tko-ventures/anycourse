import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Shared world: Shoppers → AI Agent → Valkey L2 (top-center, from Step 4) → Embedder / Vector DB / Catalog & Stock DB,
// plus LLM Engine zone (Prompt token layout log + KV Prefill box) and an info panel.
const shoppers = (o = {}) => box(72, 160, 'Shoppers', { icon: 'users', tone: 'orange', sub: '120 turns/min', ...o });
const agent = (o = {}) => box(254, 160, 'AI Agent', { icon: 'zap', tone: 'blue', sub: '4-stage loop', ...o });
const valkey = (o = {}) => box(452, 56, 'Valkey L2', { icon: 'layers', tone: 'teal', sub: 'embed + RAG + tools', ...o });

const embedder = (o = {}) => box(700, 56, 'Embedder', { icon: 'filter', tone: 'teal', sub: '0.25 s · text→vec', ...o });
const vectordb = (o = {}) => box(700, 160, 'Vector DB', { icon: 'search', tone: 'violet', sub: '0.25 s · top-k', ...o });
const catalog = (o = {}) => box(694, 260, 'Catalog & Stock DB', { icon: 'db', tone: 'violet', sub: 'products · stock', ...o });

const llmZone = (sub = 'RadixAttention', o = {}) => zone(196, 416, 376, 152, 'LLM Engine', { tone: 'violet', sub, ...o });
const prompt = (keys, o = {}) =>
  log(128, 428, 'Prompt', { slots: 5, to: keys.length, keys, labelAt: 'top', offsets: false, tone: 'violet', ...o });
const llm = (o = {}) => box(296, 428, 'KV Prefill', { icon: 'broker', tone: 'violet', sub: '0.55 s · warm', ...o });

const info = (title, lines, o = {}) => panel(594, 416, title, lines, { w: 380, ...o });

// Links: kept parallel and non-crossing with clean horizontal corridors for labels
const req = (o = {}) => link('shoppers', 'agent', { label: 'turn', fromSide: 'r', toSide: 'l', labelAt: 0.5, ...o });
const toLlm = (o = {}) =>
  link('agent', 'llm', { label: '0.55 s', fromSide: 'b', fromShift: -12, toSide: 't', toShift: -54, labelAt: 0.56, ...o });

// Direct links before Valkey L2 covers each stage
const directEmbed = (o = {}) =>
  link('agent', 'embedder', { label: 'embed', fromSide: 't', fromShift: 12, toSide: 'l', labelAt: 0.62, ...o });
const directVec = (o = {}) =>
  link('agent', 'vectordb', { label: 'top-k', fromSide: 'r', toSide: 'l', labelAt: 0.5, ...o });
const directCatalog = (o = {}) =>
  link('agent', 'catalog', { label: '3 tools', fromSide: 'b', fromShift: 34, toSide: 'l', toShift: 16, labelAt: 0.65, ...o });

// Valkey L2 lookup & cache-miss paths (Steps 4–9)
// Exit Embed/RAG/Tool miss links from Valkey L2's right edge so bottom tags never cross link lines.
const toValkey = (o = {}) =>
  link('agent', 'valkey', { label: 'L2 cache', fromSide: 't', fromShift: 12, toSide: 'l', labelAt: 0.64, ...o });
const vkToEmbed = (o = {}) =>
  link('valkey', 'embedder', { label: '20% miss', fromSide: 'r', fromShift: -12, toSide: 'l', toShift: -12, labelAt: 0.5, ...o });
const vkToVec = (o = {}) =>
  link('valkey', 'vectordb', { label: '20% miss', fromSide: 'r', fromShift: 4, toSide: 'l', toShift: -10, mid: 0.72, labelAt: 0.62, ...o });
const vkToCat = (o = {}) =>
  link('valkey', 'catalog', { label: '20% miss', fromSide: 'r', fromShift: 18, toSide: 'l', toShift: -16, mid: 0.16, labelAt: 0.62, ...o });

// Uncached / CDC paths (Steps 6–9)
const liveCatalog = (o = {}) =>
  link('agent', 'catalog', { label: 'live stock/cart', fromSide: 'b', fromShift: 34, toSide: 'l', toShift: 18, labelAt: 0.45, ...o });
const cdcInval = (o = {}) =>
  link('catalog', 'valkey', { label: 'CDC DEL', fromSide: 'l', fromShift: 0, toSide: 'b', toShift: -68, labelAt: 0.25, tone: 'amber', ...o });

const settledScene = scene(
  {
    shoppers: shoppers({ tags: [tag('0.9 s avg · 0 stale', 'green')] }),
    agent: agent({ sub: 'mutability-aware' }),
    valkey: valkey({ sub: '70% RAG+tool hits', tags: [tag('CDC 5 s guard', 'green')] }),
    embedder: embedder({ sub: '24/min · 0.05 s' }),
    vectordb: vectordb({ sub: '0.05 s avg · v18' }),
    catalog: catalog({ sub: 'live cart + CDC DEL', load: 0.28 }),
    llmZone: llmZone('96% prefix hit'),
    prompt: prompt(['S0', 'TL', 'D1', 'TS', 'Q1'], {
      marks: [mark(0, 'static prefix', 'green', 'top'), mark(3, 'tail', 'teal', 'bottom')],
    }),
    llm: llm({ sub: '0.55 s · warm', load: 0.25 }),
    info: info('Steady multi-layer RAG & agent cache', [
      '+ Prompt:    [sys][tools][docs] before [ts][q]',
      '+ Embed+RAG: model_id + norm + index_version',
      '+ Tools:     canonical args + schema_version',
      '+ Boundary:  cart live; stock 5 s TTL + CDC DEL',
    ]),
  },
  {
    req: req(),
    toLlm: toLlm({ label: '0.55 s', tone: 'green' }),
    toValkey: toValkey({ label: 'L2 hit/miss', tone: 'teal' }),
    vkToEmbed: vkToEmbed({ style: 'dashed' }),
    vkToVec: vkToVec({ style: 'dashed' }),
    vkToCat: vkToCat({ label: 'hints/static', style: 'dashed' }),
    liveCatalog: liveCatalog({ label: 'cart + stock ≤ 5', tone: 'violet' }),
    cdcInval: cdcInval(),
  },
  [
    { path: ['req'], kind: 'query', rate: 2.8 },
    { path: ['toValkey'], kind: 'http', bounce: true, back: 'ack', rate: 2.8 },
    { path: ['vkToEmbed'], kind: 'kv', bounce: true, back: 'kv', rate: 0.6 },
    { path: ['vkToVec'], kind: 'kv', bounce: true, back: 'http', rate: 0.6 },
    { path: ['vkToCat'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
    { path: ['liveCatalog'], kind: 'query', bounce: true, back: 'ack', rate: 1.0 },
    { path: ['cdcInval'], kind: 'inval', rate: 0.7 },
    { path: ['toLlm'], kind: 'kv', bounce: true, back: 'ack', rate: 2.2 },
  ],
);

export default {
  id: 'agentic-rag-caching',
  title: 'Caching for RAG Pipelines & Multi-Step AI Agents',
  summary: 'Speed up multi-step AI agents by caching prefixes, embeddings, retrieval results, and immutable tools safely.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'turnSec', label: 'Turn latency', unit: 's', better: 'lower' },
    { key: 'embedCalls', label: 'Embed calls/min', better: 'lower' },
    { key: 'toolHits', label: 'Tool & RAG hits', unit: '%', better: 'higher' },
    { key: 'staleActions', label: 'Stale actions/hr', better: 'lower' },
  ],
  legend: [
    ['query', 'turn / live call'],
    ['kv', 'embedding / KV prefix'],
    ['http', 'cached chunk / tool'],
    ['inval', 'CDC invalidation'],
    ['ack', 'response / hit'],
    ['fail', 'busted / oversell'],
  ],
  goals: [
    { text: 'How a multi-step RAG agent turn spends time across embed, retrieval, tools, and LLM stages', step: 1 },
    { text: 'Why placing dynamic timestamps early in a prompt busts the LLM KV prefix cache', step: 2 },
    { text: 'Static-first prompt ordering to keep KV prefix caches warm across reasoning steps', step: 3 },
    { text: 'Deterministic embedding caches keyed by (model_id, normalize(text))', step: 4 },
    { text: 'Retrieval result and canonical tool-result cache keys with version tags', step: 6 },
    { text: 'Splitting tools by mutability so live stock and carts never serve stale data', step: 8 },
  ],
  quiz: [
    {
      q: 'The AI Agent runs three reasoning steps per shopper turn over a 4,000-token system prompt, tool schemas, and retrieved chunks. After logging prepends a timestamp and <code>turn_id</code> at token 12, latency jumps 1.8 → 4.2 s. What fixes it?',
      options: [
        'Increase Valkey L2 TTLs on embeddings so the GPU skips decoding output tokens',
        'Move dynamic timestamps and turn IDs after static docs so early tokens match',
        'Cache each timestamp inside the Embedder key before searching Vector DB',
        'Randomize retrieved chunk order before token 0 so each GPU balances batches',
      ],
      answer: 1,
      why: 'LLM KV prefix caching matches tokens strictly from offset 0. Placing dynamic timestamps or turn IDs at token 12 forces full prefill recomputation on every step; moving them to the prompt tail restores prefix reuse.',
    },
    {
      q: 'Shoppers type <code>“Waterproof  Trail Jacket?”</code> and <code>“waterproof trail jacket?”</code> with varied casing and spaces. Your Valkey L2 embedding cache uses <code>(model_id, normalize(text))</code> as its key. Why include both parts?',
      options: [
        'Normalization trims key size while model_id lets upgraded embedders share old rows',
        'Normalization compresses float vectors so Valkey stores entries without eviction',
        'Including timestamps inside normalize(text) ensures embeddings refresh every turn',
        'Normalization folds spacing variants while model_id isolates incompatible vector spaces',
      ],
      answer: 3,
      why: 'Normalizing case and whitespace turns identical queries into cache hits without altering intent. Pinning <code>model_id</code> prevents comparing vectors across incompatible embedding models or checkpoints.',
    },
    {
      q: 'You re-embed the product catalog in Vector DB and also change the JSON response fields of <code>check_shipping_zone</code>. How do retrieval and tool caches avoid returning stale chunks or broken payloads without <code>KEYS *</code>?',
      options: [
        'Bump index_version and schema_version in keys alongside filters and canonical args',
        'Omit filters from retrieval keys so every country shares one warm top-k chunk list',
        'Key tool outputs on raw unparsed argument text so key order stays independent',
        'Run FLUSHALL on Valkey L2 on every rebuild, wiping warm embed and tool caches too',
      ],
      answer: 0,
      why: 'Including <code>index_version</code> in retrieval keys and <code>schema_version</code> in canonical tool keys gives instant logical invalidation when embeddings or schemas change, avoiding slow keyspace scans.',
    },
    {
      q: 'Caching <code>get_product</code> and <code>check_shipping_zone</code> works well, so an engineer caches <code>check_stock(A)</code> and <code>get_cart()</code> for 10 minutes too. During a flash sale, stale oversells jump to 38/hr. Which policy fixes this safely?',
      options: [
        'Keep a 60 s blind TTL on check_stock and get_cart instead of 10 minutes',
        'Inline check_stock and get_cart outputs inside the static LLM system prompt prefix',
        'Bypass cache on carts and checkouts; guard stock hints with CDC DEL and 5 s TTL',
        'Key get_cart by user_id with a 5-minute TTL and cache check_stock normally',
      ],
      answer: 2,
      why: 'Transactional cart and checkout state must bypass caches to read live DB truth; even short blind TTLs fail after a cart edit or during a flash sale. High-traffic stock hints stay safe only with low-stock bypass, 5 s TTLs, and instant CDC invalidation.',
    },
  ],
  steps: [
    {
      short: 'Agent loop',
      chapter: 'setup',
      title: 'Each shopper turn runs a four-stage RAG agent pipeline',
      body: [
        'Shoppers ask the AI Agent questions like “Which trail jacket ships to Berlin by Friday?”. Using <span class="term">RAG</span> (Retrieval-Augmented Generation), the assistant fetches catalog chunks to ground its reply. Each turn runs an <span class="term">agent loop</span> across four stages: embed, search, tool calls, and LLM synthesis.',
        'At 120 turns/min (illustrative latencies below), the agent embeds the query (0.25 s), searches Vector DB (0.25 s), and calls three catalog tools (0.75 s). Synthesizing an answer with a warm LLM prefix (0.55 s) totals 1.8 s.',
      ],
      callout: {
        kind: 'tip',
        text: 'Latencies, turn rates, and hit percentages are illustrative for one 120-turn/min e-commerce workload; Valkey L2 reads add ~1 ms each.',
      },
      metrics: { turnSec: 1.8, embedCalls: 120, toolHits: 0, staleActions: 0 },
      scene: scene(
        {
          shoppers: shoppers(),
          agent: agent(),
          embedder: embedder(),
          vectordb: vectordb(),
          catalog: catalog({ sub: '0.50 s + 0.25 s live', load: 0.45 }),
          llmZone: llmZone('warm prefix'),
          prompt: prompt(['S0', 'S1', 'TL', 'D1', 'Q1'], {
            marks: [mark(0, 'static 4k', 'green', 'top'), mark(4, 'turn', 'orange', 'bottom')],
          }),
          llm: llm({ load: 0.25 }),
          info: info('4-stage turn latency (1.8 s baseline)', [
            '  1. Embed query:    0.25 s (120/min)',
            '  2. Vector top-k:   0.25 s (0% cached)',
            '  3. 3 DB tools:     0.75 s (0.50 + 0.25)',
            '+ 4. LLM warm KV:    0.55 s → 1.80 s total',
          ]),
        },
        {
          req: req(),
          directEmbed: directEmbed(),
          directVec: directVec(),
          directCatalog: directCatalog(),
          toLlm: toLlm({ label: '0.55 s' }),
        },
        [
          { path: ['req', 'directEmbed'], kind: 'kv', bounce: true, back: 'kv', rate: 2.0 },
          { path: ['req', 'directVec'], kind: 'query', bounce: true, back: 'http', rate: 2.0 },
          { path: ['req', 'directCatalog'], kind: 'query', bounce: true, back: 'ack', rate: 2.2 },
          { path: ['req', 'toLlm'], kind: 'kv', bounce: true, back: 'ack', rate: 2.0 },
        ],
      ),
    },
    {
      short: 'Prefix bust',
      chapter: 'problem',
      title: 'Dynamic metadata at token 12 busts the KV prefix on every step',
      body: [
        'A tracing deploy prepends the current timestamp and <code>turn_id</code> at token 12 of the prompt, right before system rules, tool schemas, and retrieved chunks.',
        'As seen in <em>LLM KV Cache &amp; Prefix Caching (RadixAttention)</em>, prefix matching starts strictly at token 0. Every reasoning step misses the suffix, inflating LLM synthesis from 0.55 to 2.95 s. Turn latency climbs from 1.8 to 4.2 s.',
      ],
      callout: {
        kind: 'warn',
        text: 'Putting even one changing token at position 12 wastes 4,000+ downstream KV tokens across every reasoning iteration.',
      },
      changes: [
        '~ Prompt places dynamic TS at slot 0, shifting and busting S0, S1, TL, D1',
        '~ KV Prefill saturates (0.55 → 2.95 s)',
        '~ Turn latency 1.8 → 4.2 s',
      ],
      metrics: { turnSec: { v: 4.2, tone: 'bad' }, embedCalls: 120, toolHits: 0, staleActions: 0 },
      scene: scene(
        {
          shoppers: shoppers({ tags: [tag('4.2 s turns!', 'red')] }),
          agent: agent({ sub: 'step stalled' }),
          embedder: embedder(),
          vectordb: vectordb(),
          catalog: catalog({ sub: '0.50 s + 0.25 s live', load: 0.45 }),
          llmZone: llmZone('0% prefix hit!'),
          prompt: prompt(['TS', 'S0', 'S1', 'TL', 'D1'], {
            cells: { 0: 'hot', '1-4': 'gone' },
            marks: [mark(0, 'ts@12', 'red', 'top'), mark(1, 'KV busted!', 'red', 'bottom')],
          }),
          llm: llm({ sub: '2.95 s recompute!', state: 'hot', load: 0.94, tags: [tag('0% prefix hit', 'red')] }),
          info: info('Prompt-ordering bug (4.2 s total)', [
            '! [tok 12: ts, turn_id] before [sys][tools][docs]',
            '! Multi-step LLM prefill: 0.55 → 2.95 s',
            '  Embed + RAG + tools:   1.25 s unchanged',
            '! Turn latency:          1.8 → 4.2 s',
          ]),
        },
        {
          req: req({ tone: 'red' }),
          directEmbed: directEmbed(),
          directVec: directVec(),
          directCatalog: directCatalog(),
          toLlm: toLlm({ label: '2.95 s!', tone: 'red' }),
        },
        [
          { path: ['req', 'directEmbed'], kind: 'kv', bounce: true, back: 'kv', rate: 2.0 },
          { path: ['req', 'directVec'], kind: 'query', bounce: true, back: 'http', rate: 2.0 },
          { path: ['req', 'directCatalog'], kind: 'query', bounce: true, back: 'ack', rate: 2.0 },
          { path: ['req', 'toLlm'], kind: 'fail', bounce: true, back: 'fail', rate: 3.0 },
        ],
      ),
    },
    {
      short: 'Static first',
      chapter: 'solution',
      title: 'Static-first prompt ordering restores LLM KV prefix hits',
      body: [
        'Reorder the prompt template using <span class="term">static-first prompt ordering</span>: immutable instructions, canonically sorted tool schemas, and stable retrieved chunks go first.',
        'Dynamic timestamps, session IDs, and the user turn move to the tail. Multi-step iterations reuse the shared KV prefix immediately, dropping LLM time to 0.55 s and turn latency from 4.2 to 1.8 s.',
        'However, all 120 turns/min still recompute identical embeddings, vector searches, and catalog tools.',
      ],
      changes: [
        '~ Prompt reordered static-first: S0, TL, D1 before TS, Q1',
        '~ KV Prefill cools (2.95 → 0.55 s)',
        '~ Turn latency 4.2 → 1.8 s',
      ],
      metrics: { turnSec: { v: 1.8, tone: 'good' }, embedCalls: 120, toolHits: 0, staleActions: 0 },
      scene: scene(
        {
          shoppers: shoppers({ tags: [tag('1.8 s restored', 'green')] }),
          agent: agent(),
          embedder: embedder({ tags: [tag('120/min uncached', 'amber')] }),
          vectordb: vectordb(),
          catalog: catalog({ sub: '0.50 s + 0.25 s live', load: 0.45 }),
          llmZone: llmZone('96% prefix hit'),
          prompt: prompt(['S0', 'TL', 'D1', 'TS', 'Q1'], {
            marks: [mark(0, 'KV prefix hit', 'green', 'top'), mark(3, 'dynamic tail', 'teal', 'bottom')],
          }),
          llm: llm({ sub: '0.55 s · warm', load: 0.25, tags: [tag('static-first', 'green')] }),
          info: info('Static-first prompt ordering (1.8 s)', [
            '+ [0..3999]  sys + sorted tools + docs',
            '+ [tail]     timestamp + turn_id + user query',
            '+ LLM time:  2.95 → 0.55 s (KV prefix warm)',
            '! Still 120 embed calls/min & 0% RAG/tool hits',
          ]),
        },
        {
          req: req(),
          directEmbed: directEmbed({ tone: 'amber' }),
          directVec: directVec(),
          directCatalog: directCatalog(),
          toLlm: toLlm({ label: '0.55 s', tone: 'green' }),
        },
        [
          { path: ['req', 'directEmbed'], kind: 'kv', bounce: true, back: 'kv', rate: 2.2 },
          { path: ['req', 'directVec'], kind: 'query', bounce: true, back: 'http', rate: 2.0 },
          { path: ['req', 'directCatalog'], kind: 'query', bounce: true, back: 'ack', rate: 2.2 },
          { path: ['req', 'toLlm'], kind: 'kv', bounce: true, back: 'ack', rate: 2.2 },
        ],
      ),
    },
    {
      short: 'Embed cache',
      chapter: 'solution',
      title: 'Deterministic embedding cache skips repeat model calls',
      body: [
        'Many shoppers repeat common product questions with minor spacing or casing edits. A deterministic <span class="term">embedding cache</span> in Valkey L2 stores text-to-vector outputs keyed by <code>(model_id, normalize(text))</code>.',
        'Lowercasing and collapsing spaces raises hits without mixing vectors across models. At an 80% hit rate, Embed calls/min fall 120 → 24, saving 0.20 s (1.8 → 1.6 s).',
      ],
      callout: {
        kind: 'insight',
        text: 'Embeddings are deterministic functions of model version and normalized text, making them safe to cache with long TTLs.',
      },
      changes: [
        '+ Valkey L2 (deterministic cache)',
        '~ AI Agent queries Valkey L2 before calling Embedder',
        '~ Embed calls/min 120 → 24',
        '~ Turn latency 1.8 → 1.6 s',
      ],
      metrics: { turnSec: { v: 1.6, tone: 'good' }, embedCalls: { v: 24, tone: 'good' }, toolHits: 0, staleActions: 0 },
      scene: scene(
        {
          shoppers: shoppers(),
          agent: agent(),
          valkey: valkey({ sub: 'embed: (model, norm)', tags: [tag('80% embed hit', 'green')] }),
          embedder: embedder({ sub: '24/min · 0.05 s' }),
          vectordb: vectordb(),
          catalog: catalog({ sub: '0.50 s + 0.25 s live', load: 0.45 }),
          llmZone: llmZone('96% prefix hit'),
          prompt: prompt(['S0', 'TL', 'D1', 'TS', 'Q1'], {
            marks: [mark(0, 'KV prefix hit', 'green', 'top'), mark(3, 'tail', 'teal', 'bottom')],
          }),
          llm: llm({ load: 0.25 }),
          info: info('Embedding cache key & savings', [
            '+ Key: (model_id, normalize(text))',
            '+ "Trail  Jacket?" → "trail jacket?" (hit)',
            '+ Embed calls/min: 120 → 24 (80% hit)',
            '+ Avg embed: 0.25 → 0.05 s (1.8 → 1.6 s)',
          ]),
        },
        {
          req: req(),
          toValkey: toValkey({ label: 'embed key', tone: 'teal' }),
          vkToEmbed: vkToEmbed(),
          directVec: directVec(),
          directCatalog: directCatalog(),
          toLlm: toLlm({ label: '0.55 s', tone: 'green' }),
        },
        [
          { path: ['req', 'toValkey'], kind: 'kv', bounce: true, back: 'ack', rate: 2.6 },
          { path: ['vkToEmbed'], kind: 'kv', bounce: true, back: 'kv', rate: 0.7 },
          { path: ['req', 'directVec'], kind: 'query', bounce: true, back: 'http', rate: 2.0 },
          { path: ['req', 'directCatalog'], kind: 'query', bounce: true, back: 'ack', rate: 2.2 },
          { path: ['req', 'toLlm'], kind: 'kv', bounce: true, back: 'ack', rate: 2.0 },
        ],
      ),
    },
    {
      short: 'RAG chunks',
      chapter: 'technique',
      title: 'Retrieval result cache keys top-k chunks by query and index version',
      body: [
        'Even with cached embeddings, Vector DB still runs HNSW search on every turn (0.25 s). A <span class="term">retrieval result cache</span> in Valkey L2 stores ordered top-k product chunks keyed by <code>(query_hash, index_version, filters)</code>.',
        'Bumping <code>index_version</code> on catalog rebuilds prevents stale chunks, while <code>filters</code> isolate regions and categories. At 80% hits across 1 of 4 RAG+tool calls, Tool &amp; RAG hits reach 20% and latency drops 1.6 → 1.4 s.',
      ],
      changes: [
        '~ Valkey L2 adds retrieval result cache (query_hash, index_version, filters)',
        '~ Vector DB receives only 20% misses (0.05 s avg)',
        '~ Tool & RAG hits 0 → 20%',
        '~ Turn latency 1.6 → 1.4 s',
      ],
      metrics: { turnSec: { v: 1.4, tone: 'good' }, embedCalls: 24, toolHits: { v: 20, tone: 'good' }, staleActions: 0 },
      scene: scene(
        {
          shoppers: shoppers(),
          agent: agent(),
          valkey: valkey({ sub: 'embed + RAG chunks', tags: [tag('index_version=18', 'teal')] }),
          embedder: embedder({ sub: '24/min · 0.05 s' }),
          vectordb: vectordb({ sub: '0.05 s avg · 80% hit' }),
          catalog: catalog({ sub: '0.50 s + 0.25 s live', load: 0.45 }),
          llmZone: llmZone('96% prefix hit'),
          prompt: prompt(['S0', 'TL', 'D1', 'TS', 'Q1'], {
            marks: [mark(0, 'KV prefix hit', 'green', 'top'), mark(3, 'tail', 'teal', 'bottom')],
          }),
          llm: llm({ load: 0.25 }),
          info: info('Retrieval result cache (20% total hits)', [
            '+ Key: (query_hash, index_version, filters)',
            '+ Ordered [D1, D2, D3] preserves LLM KV prefix',
            '+ Vector DB: 0.25 → 0.05 s (80% hit on 1/4 calls)',
            '+ Turn latency: 1.6 → 1.4 s | RAG+tool: 20%',
          ]),
        },
        {
          req: req(),
          toValkey: toValkey({ label: 'embed + RAG', tone: 'teal' }),
          vkToEmbed: vkToEmbed(),
          vkToVec: vkToVec(),
          directCatalog: directCatalog(),
          toLlm: toLlm({ label: '0.55 s', tone: 'green' }),
        },
        [
          { path: ['req', 'toValkey'], kind: 'http', bounce: true, back: 'ack', rate: 2.6 },
          { path: ['vkToEmbed'], kind: 'kv', bounce: true, back: 'kv', rate: 0.6 },
          { path: ['vkToVec'], kind: 'kv', bounce: true, back: 'http', rate: 0.6 },
          { path: ['req', 'directCatalog'], kind: 'query', bounce: true, back: 'ack', rate: 2.2 },
          { path: ['req', 'toLlm'], kind: 'kv', bounce: true, back: 'ack', rate: 2.0 },
        ],
      ),
    },
    {
      short: 'Tool cache',
      chapter: 'technique',
      title: 'Canonical tool-result cache skips repeat catalog and shipping calls',
      body: [
        'Two catalog tools rarely change: <code>get_product(sku)</code> (0.25 s) and <code>check_shipping_zone(zone)</code> (0.25 s). A <span class="term">tool-result cache</span> in Valkey L2 stores deterministic outputs keyed by <code>(tool_name, canonical_args, schema_version)</code>.',
        'Sorting argument keys ensures equivalent JSON maps hit together. At 80% hits across 3 of 4 calls (RAG + 2 tools), hits climb 20 → 60% and latency drops 1.4 → 1.0 s.',
      ],
      changes: [
        '+ Valkey L2 miss link to Catalog & Stock DB for static tools',
        '~ Live DB link narrows to uncached check_stock (0.25 s)',
        '~ Tool & RAG hits 20 → 60%, Turn latency 1.4 → 1.0 s',
      ],
      metrics: { turnSec: { v: 1.0, tone: 'good' }, embedCalls: 24, toolHits: { v: 60, tone: 'good' }, staleActions: 0 },
      scene: scene(
        {
          shoppers: shoppers(),
          agent: agent(),
          valkey: valkey({ sub: 'embed + RAG + tools', tags: [tag('schema_v3', 'green')] }),
          embedder: embedder({ sub: '24/min · 0.05 s' }),
          vectordb: vectordb({ sub: '0.05 s avg · v18' }),
          catalog: catalog({ sub: '0.10 s + 0.25 s live', load: 0.32 }),
          llmZone: llmZone('96% prefix hit'),
          prompt: prompt(['S0', 'TL', 'D1', 'TS', 'Q1'], {
            marks: [mark(0, 'KV prefix hit', 'green', 'top'), mark(3, 'tail', 'teal', 'bottom')],
          }),
          llm: llm({ load: 0.25 }),
          info: info('Canonical tool caching (60% total hits)', [
            '+ Key: (tool_name, canonical_args, schema_v3)',
            '+ get_product + shipping: 0.50 → 0.10 s (80% hit)',
            '  check_stock remains uncached (0.25 s)',
            '+ 3/4 calls @ 80% = 60% hits | Turn: 1.4 → 1.0 s',
          ]),
        },
        {
          req: req(),
          toValkey: toValkey({ label: 'embed+RAG+tool', tone: 'teal' }),
          vkToEmbed: vkToEmbed(),
          vkToVec: vkToVec(),
          vkToCat: vkToCat({ label: '20% miss' }),
          liveCatalog: liveCatalog({ label: 'check_stock', tone: 'violet' }),
          toLlm: toLlm({ label: '0.55 s', tone: 'green' }),
        },
        [
          { path: ['req', 'toValkey'], kind: 'http', bounce: true, back: 'ack', rate: 2.8 },
          { path: ['vkToEmbed'], kind: 'kv', bounce: true, back: 'kv', rate: 0.6 },
          { path: ['vkToVec'], kind: 'kv', bounce: true, back: 'http', rate: 0.6 },
          { path: ['vkToCat'], kind: 'http', bounce: true, back: 'ack', rate: 0.6 },
          { path: ['liveCatalog'], kind: 'query', bounce: true, back: 'ack', rate: 1.4 },
          { path: ['toLlm'], kind: 'kv', bounce: true, back: 'ack', rate: 2.2 },
        ],
      ),
    },
    {
      short: 'Stale stock',
      chapter: 'problem',
      title: 'Caching check_stock and get_cart for 10 minutes sells out-of-stock gear',
      body: [
        'To squeeze out the last 0.25 s, an engineer enables the 10-minute Valkey L2 tool cache across <em>all</em> tools, including <code>check_stock(A)</code> and <code>get_cart()</code>.',
        'Tool &amp; RAG hits jump 60 → 80% and turn latency dips from 1.0 to 0.8 s. Yet when jacket A sells out in Catalog &amp; Stock DB, Valkey L2 still serves <code>stock: 3</code>, causing 38 stale oversells/hr.',
      ],
      callout: {
        kind: 'warn',
        text: 'Never cache transactional state like carts, checkouts, or scarce inventory with blind TTLs: fast wrong answers break orders.',
      },
      changes: [
        '− Live bypass link for check_stock/get_cart',
        '~ Valkey L2 caches check_stock(A) and get_cart() for 10 min',
        '~ Tool & RAG hits 60 → 80%, Turn latency 1.0 → 0.8 s',
        '~ Stale actions/hr 0 → 38',
      ],
      metrics: { turnSec: { v: 0.8, tone: 'none' }, embedCalls: 24, toolHits: { v: 80, tone: 'none' }, staleActions: { v: 38, tone: 'bad' } },
      scene: scene(
        {
          shoppers: shoppers({ tags: [tag('38 oversells/hr!', 'red')] }),
          agent: agent({ sub: 'stale stock!' }),
          valkey: valkey({ sub: 'stale 10m TTL!', state: 'hot', tags: [tag('stale check_stock!', 'red')] }),
          embedder: embedder({ sub: '24/min · 0.05 s' }),
          vectordb: vectordb({ sub: '0.05 s avg · v18' }),
          catalog: catalog({ sub: 'stock(A) = 0 in DB!', load: 0.14, tags: [tag('sold out in DB', 'amber')] }),
          llmZone: llmZone('96% prefix hit'),
          prompt: prompt(['S0', 'TL', 'D1', 'TS', 'Q1'], {
            marks: [mark(0, 'KV prefix hit', 'green', 'top'), mark(3, 'tail', 'teal', 'bottom')],
          }),
          llm: llm({ load: 0.25 }),
          info: info('Unsafe 10-min cache on mutable tools', [
            '+ check_stock(A): 0.25 → 0.05 s (80% cache hit)',
            '! DB:    stock(A) = 0, cart updated',
            '! Cache: stock(A) = 3 for up to 10 min',
            '! Result: 38 stale oversell actions/hr!',
          ]),
        },
        {
          req: req({ tone: 'red' }),
          toValkey: toValkey({ label: 'stale stock:3!', tone: 'red' }),
          vkToEmbed: vkToEmbed(),
          vkToVec: vkToVec(),
          vkToCat: vkToCat({ label: '20% miss' }),
          toLlm: toLlm({ label: '0.55 s', tone: 'green' }),
        },
        [
          { path: ['req', 'toValkey'], kind: 'fail', bounce: true, back: 'fail', rate: 2.8 },
          { path: ['vkToEmbed'], kind: 'kv', bounce: true, back: 'kv', rate: 0.6 },
          { path: ['vkToVec'], kind: 'kv', bounce: true, back: 'http', rate: 0.6 },
          { path: ['vkToCat'], kind: 'http', bounce: true, back: 'ack', rate: 0.6 },
          { path: ['toLlm'], kind: 'kv', bounce: true, back: 'ack', rate: 2.0 },
        ],
      ),
    },
    {
      short: 'Mutability',
      chapter: 'solution',
      title: 'Split tools by mutability so carts and live stock bypass the cache',
      body: [
        'Every agent tool needs a clear <span class="term">mutability boundary</span> separating cacheable static lookups from uncached transactional reads and writes. Immutable or slow-changing catalog specs (<code>get_product</code>) and shipping zones stay cached in Valkey L2 with long TTLs.',
        'Transactional tools (<code>get_cart</code>, <code>checkout</code>, live <code>check_stock</code>) stay strictly uncached (<code>no-store</code>) and query Catalog &amp; Stock DB directly. Oversells drop 38 → 0/hr as hits settle to 60% and latency to 1.0 s.',
      ],
      changes: [
        '+ Live bypass link to Catalog & Stock DB restored',
        '~ Valkey L2 drops check_stock and get_cart entries',
        '~ Stale actions/hr 38 → 0, Tool & RAG hits 80 → 60%, Turn latency 0.8 → 1.0 s',
      ],
      metrics: { turnSec: { v: 1.0, tone: 'none' }, embedCalls: 24, toolHits: { v: 60, tone: 'none' }, staleActions: { v: 0, tone: 'good' } },
      scene: scene(
        {
          shoppers: shoppers({ tags: [tag('0 oversells', 'green')] }),
          agent: agent({ sub: 'mutability split' }),
          valkey: valkey({ sub: 'immutable tools only', tags: [tag('no-store on cart/stock', 'green')] }),
          embedder: embedder({ sub: '24/min · 0.05 s' }),
          vectordb: vectordb({ sub: '0.05 s avg · v18' }),
          catalog: catalog({ sub: 'live cart + stock = 0', load: 0.34 }),
          llmZone: llmZone('96% prefix hit'),
          prompt: prompt(['S0', 'TL', 'D1', 'TS', 'Q1'], {
            marks: [mark(0, 'KV prefix hit', 'green', 'top'), mark(3, 'tail', 'teal', 'bottom')],
          }),
          llm: llm({ load: 0.25 }),
          info: info('Tool classification by mutability', [
            '+ Immutable (long TTL): get_product, shipping_zone',
            '+ Uncached (live DB):   get_cart, checkout, stock',
            '+ Stale actions/hr:     38 → 0',
            '  Hits: 60% | Turn latency: 1.0 s',
          ]),
        },
        {
          req: req(),
          toValkey: toValkey({ label: 'static tools', tone: 'teal' }),
          vkToEmbed: vkToEmbed(),
          vkToVec: vkToVec(),
          vkToCat: vkToCat({ label: '20% miss' }),
          liveCatalog: liveCatalog({ label: 'live cart + stock', tone: 'violet' }),
          toLlm: toLlm({ label: '0.55 s', tone: 'green' }),
        },
        [
          { path: ['req', 'toValkey'], kind: 'http', bounce: true, back: 'ack', rate: 2.6 },
          { path: ['vkToEmbed'], kind: 'kv', bounce: true, back: 'kv', rate: 0.6 },
          { path: ['vkToVec'], kind: 'kv', bounce: true, back: 'http', rate: 0.6 },
          { path: ['vkToCat'], kind: 'http', bounce: true, back: 'ack', rate: 0.6 },
          { path: ['liveCatalog'], kind: 'query', bounce: true, back: 'ack', rate: 1.4 },
          { path: ['toLlm'], kind: 'kv', bounce: true, back: 'ack', rate: 2.2 },
        ],
      ),
    },
    {
      short: 'CDC guard',
      chapter: 'technique',
      title: 'Tight CDC invalidation and short TTLs accelerate safe stock hints',
      body: [
        'During high traffic, read-only stock hints can be cached safely with strict bounds. Keep <code>get_cart</code>, <code>checkout</code>, and low-stock SKUs (<code>stock ≤ 5</code>) uncached on the live DB path.',
        'Ample-stock hints use a 5 s safety TTL plus instant CDC <code>DEL</code> events from Catalog &amp; Stock DB. That cuts stock read wait from 0.25 to 0.15 s (40% hit). Total hits rise 60 → 70%, dropping turn latency from 1.0 to 0.9 s.',
      ],
      changes: [
        '+ CDC DEL invalidation link from Catalog & Stock DB to Valkey L2',
        '~ Ample stock hints cached 5 s + CDC; cart and stock ≤ 5 uncached',
        '~ Tool & RAG hits 60 → 70%, Turn latency 1.0 → 0.9 s',
      ],
      metrics: { turnSec: { v: 0.9, tone: 'good' }, embedCalls: 24, toolHits: { v: 70, tone: 'good' }, staleActions: 0 },
      scene: settledScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Layer deterministic caches without serving stale agent state',
      body: [
        '<ul class="takeaways"><li><b>Four-stage agent loop:</b> measure embedding, retrieval, tool calls, and LLM synthesis separately so caches target real bottlenecks.</li><li><b>Static-first prompts:</b> place system rules, sorted tool schemas, and retrieved chunks at token 0; put timestamps and user turns last to protect KV prefix reuse.</li><li><b>Deterministic embed &amp; RAG keys:</b> key embeddings on <code>(model_id, normalize(text))</code> and retrieval chunks on <code>(query_hash, index_version, filters)</code>.</li><li><b>Canonical tool keys:</b> key deterministic tools by <code>(tool_name, canonical_args, schema_version)</code> to collapse argument formatting differences.</li><li><b>Strict mutability boundary:</b> never cache carts or checkouts; guard stock hints with low-stock bypass, 5 s TTLs, and instant CDC invalidation.</li></ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Web Cache Poisoning, Cache Deception &amp; Tenant Isolation</b>. Learn how unkeyed headers, path mismatches, and missing tenant prefixes turn shared caches into security holes.',
      },
      metrics: { turnSec: { v: 0.9, tone: 'good' }, embedCalls: 24, toolHits: { v: 70, tone: 'good' }, staleActions: 0 },
      scene: settledScene,
    },
  ],
};
