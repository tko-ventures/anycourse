import { box, log, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Shoppers and AI Assistant stacked on the left, Embedder & Intent Gate
// in the center column, Exact Cache / Vector Cache zone top-right, LLM bottom-right,
// and a diagnostic panel along the bottom.
const shoppers = (o = {}) => box(84, 102, 'Shoppers', { icon: 'users', tone: 'orange', sub: '10k q/hr', ...o });
const assistant = (o = {}) => box(84, 252, 'AI Assistant', { icon: 'zap', tone: 'blue', sub: 'FAQ router', ...o });

const exactZone = (sub = 'SHA-256(prompt)', o = {}) =>
  zone(500, 122, 280, 200, 'Exact Cache', { tone: 'teal', sub, ...o });
const exactHash = (o = {}) =>
  box(500, 80, 'Prompt Hash', { icon: 'layers', tone: 'teal', sub: 'exact key', ...o });
const exactSlots = (keys, o = {}) =>
  log(500, 184, 'cached FAQ', { slots: 5, to: keys.length, keys, labelAt: 'top', offsets: false, tone: 'teal', ...o });

const embedder = (o = {}) =>
  box(270, 102, 'Embedder', { icon: 'filter', tone: 'blue', sub: '1536d · 10 ms', ...o });
const intentGate = (o = {}) =>
  box(270, 252, 'Intent Gate', { icon: 'shield', tone: 'amber', sub: 'FAQ vs action', ...o });
const metaFilter = (o = {}) =>
  box(446, 102, 'Meta Filter', { icon: 'shield', tone: 'amber', sub: 'tenant·sku·lang', ...o });

const vecZone = (sub = 'Redis 8 / Valkey', o = {}) =>
  zone(678, 122, 236, 200, 'Vector Cache', { tone: 'teal', sub, ...o });
const vIndex = (o = {}) =>
  box(678, 80, 'Vector Index', { icon: 'search', tone: 'teal', sub: 'HNSW · M=16 · Q8', ...o });
const vSlots = (keys, o = {}) =>
  log(678, 184, 'cached Q&A', { slots: 5, to: keys.length, keys, labelAt: 'top', offsets: false, tone: 'teal', ...o });

const llm = (o = {}) =>
  box(678, 284, 'LLM', { icon: 'broker', tone: 'violet', sub: '900 ms · $0.004', ...o });

const info = (title, lines, o = {}) => panel(400, 424, title, lines, { w: 560, ...o });

// Links
const ask = (o = {}) => link('shoppers', 'assistant', { label: 'ask', fromSide: 'b', toSide: 't', ...o });
const toExact = (o = {}) =>
  link('assistant', 'exactHash', { label: 'SHA-256', fromSide: 'r', toSide: 'l', mid: 0.44, labelAt: 0.42, ...o });
const toLlm = (o = {}) =>
  link('assistant', 'llm', { label: 'on miss', fromSide: 'r', fromShift: 12, toSide: 'l', mid: 0.52, labelAt: 0.56, ...o });
const toEmbed = (o = {}) =>
  link('assistant', 'embedder', { label: 'embed', fromSide: 'r', toSide: 'l', mid: 0.46, labelAt: 0.48, ...o });
const toVecDirect = (o = {}) =>
  link('embedder', 'vIndex', { label: 'search', fromSide: 'r', toSide: 'l', mid: 0.30, labelAt: 0.50, ...o });
const toMeta = (o = {}) =>
  link('embedder', 'metaFilter', { label: 'vec', fromSide: 'r', toSide: 'l', labelAt: 0.5, ...o });
const metaToVec = (o = {}) =>
  link('metaFilter', 'vIndex', { label: 'VSIM', fromSide: 'r', toSide: 'l', labelAt: 0.25, ...o });
const toGate = (o = {}) =>
  link('assistant', 'intentGate', { label: 'gate', fromSide: 'r', toSide: 'l', labelAt: 0.5, ...o });
const gateToEmbed = (o = {}) =>
  link('intentGate', 'embedder', { label: 'FAQ 85%', fromSide: 't', toSide: 'b', labelAt: 0.5, ...o });
const gateToLlm = (o = {}) =>
  link('intentGate', 'llm', { label: 'miss + 15% bypass', fromSide: 'r', toSide: 'l', mid: 0.5, labelAt: 0.52, ...o });

const settledScene = scene(
  {
    shoppers: shoppers(),
    assistant: assistant({ sub: 'semantic guard', tags: [tag('0% wrong hits', 'green')] }),
    intentGate: intentGate({ tags: [tag('writes bypass', 'green')] }),
    embedder: embedder({ sub: '10 ms · $0.17/hr' }),
    metaFilter: metaFilter({ sub: 'tenant·sku·ver', tags: [tag('ver=v42', 'teal')] }),
    vecZone: vecZone('146 MiB Q8 + HNSW'),
    vIndex: vIndex({ sub: 'cos ≥ 0.92 · 5 ms' }),
    vSlots: vSlots(['J1', 'J2', 'J3', 'J4']),
    llm: llm({ load: 0.48, sub: '4,800 q/hr · $19.2/hr' }),
    info: info('Cost & RAM trade-off (100k vectors × 1,536 dims)', [
      '  FP32 raw vectors: 586 MiB | Q8 int8: 146 MiB + HNSW',
      '+ Embed RPC: 10 ms ($0.17/hr FAQ) vs 900 ms LLM ($40/hr)',
      '+ Break-even: > 2% hits for 900 ms LLM (> 50% vs 30 ms model)',
      '+ Catalog edit: bump ver=v42 metadata to skip stale entries',
    ]),
  },
  {
    ask: ask(),
    toGate: toGate(),
    gateToEmbed: gateToEmbed(),
    toMeta: toMeta(),
    metaToVec: metaToVec({ tone: 'teal' }),
    gateToLlm: gateToLlm(),
  },
  [
    {
      paths: [
        { path: ['ask', 'toGate', 'gateToEmbed', 'toMeta', 'metaToVec'], weight: 0.52, kind: 'kv', bounce: true, back: 'ack' },
        { path: ['ask', 'toGate', 'gateToEmbed', 'toMeta', 'metaToVec', '-metaToVec', '-toMeta', '-gateToEmbed', 'gateToLlm'], weight: 0.33, kind: 'query', bounce: true, back: 'ack' },
        { path: ['ask', 'toGate', 'gateToLlm'], weight: 0.15, kind: 'filter', bounce: true, back: 'ack' },
      ],
      pick: 'weights',
      rate: 2.8,
    },
  ],
);

export default {
  id: 'semantic-caching',
  title: 'Semantic Caching with Embeddings & Vector Search',
  summary: 'Cache LLM replies by vector similarity using HNSW, strict cosine thresholds, and metadata pre-filters.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'semHit', label: 'Cache hit rate', unit: '%', better: 'higher' },
    { key: 'llmCost', label: 'LLM spend', unit: '$/hr', better: 'lower' },
    { key: 'falseHit', label: 'False hit rate', unit: '%', better: 'lower' },
    { key: 'avgMs', label: 'Avg latency', unit: 'ms', better: 'lower' },
  ],
  legend: [
    ['query', 'shopper query'],
    ['kv', 'query vector'],
    ['filter', 'metadata / intent check'],
    ['ack', 'cached / LLM answer'],
    ['fail', 'miss / wrong hit'],
  ],
  goals: [
    { text: 'Why natural paraphrasing breaks an exact prompt-hash cache', step: 2 },
    { text: 'How embeddings and cosine similarity match queries by meaning', step: 3 },
    { text: 'How HNSW graphs and Redis 8 Vector Sets speed up vector search', step: 4 },
    { text: 'Why a loose similarity threshold causes dangerous false positives', step: 6 },
    { text: 'How metadata pre-filtering isolates tenants, SKUs, and languages', step: 7 },
    { text: 'How an intent guardrail bypasses the cache on account and write queries', step: 8 },
  ],
  quiz: [
    {
      q: 'Shoppers type “Does this trail jacket block rain?” and “Is the trail jacket waterproof?”. Why does a SHA-256 prompt-hash cache miss on the second question?',
      options: [
        'Exact-hash lookups check cosine distance and reject pairs below 0.92',
        'A cryptographic hash changes completely whenever even one character differs',
        'SHA-256 keys are evicted immediately whenever shoppers switch to free text',
        'Redis overwrites cached string keys whenever embedding models execute',
      ],
      answer: 1,
      why: 'Exact string hashing keys on byte-for-byte identity. Even minor rephrasing or punctuation shifts produce a totally unrelated hash key, forcing a miss back to the LLM.',
    },
    {
      q: 'To boost hit rate from 58% to 76%, a team lowers the cosine similarity cutoff from 0.92 to 0.80. Soon “Cancel my order #42” returns cached instructions for “Track my order #42”. Why?',
      options: [
        'Q8 quantization zeroes out every verb inside the embedding model output',
        'Redis 8 Vector Sets merge opposite actions whenever HNSW M equals sixteen',
        'Lowering the cutoff bypasses the intent guardrail on account and order verbs',
        'Both prompts share order vocabulary, landing within 0.20 cosine distance',
      ],
      answer: 3,
      why: 'Dense embeddings place topically similar sentences close together even when one crucial verb flips the meaning. At 0.80 cosine similarity (distance 0.20), “Cancel” and “Track” fall inside the match radius.',
    },
    {
      q: 'A shopper asks “Is it machine washable?” on Product B and gets the cached care answer for Product A. Both sentences are identical, and cosine similarity is 1.00. What prevents this leak?',
      options: [
        'Metadata pre-filtering on product SKU, tenant ID, and language in VSIM FILTER',
        'Raising the cosine cutoff to 0.99 to reject all ambiguous questions',
        'Switching HNSW vector storage from int8 quantization to full FP32 precision',
        'Increasing embedding RPC timeout from 10 ms to 250 ms per shopper request',
      ],
      answer: 0,
      why: 'Because both strings are identical (cosine 1.00), raising the cutoff cannot separate them. Pre-filtering by structured attributes (<code>sku</code>, <code>tenant</code>, <code>lang</code>) isolates candidates to the matching context.',
    },
    {
      q: 'You run metadata filters and cosine ≥ 0.92 in front of a 30 ms tiny classifier model that sees a 12% cache hit rate. Why does semantic caching slow requests down?',
      options: [
        'Metadata filters force the LLM to recompute every system prompt token twice',
        'Cosine thresholds above 0.90 lock HNSW write threads during concurrent lookups',
        'Paying 15 ms to embed and search on every request outweighs saving 12% of 30 ms',
        'Vector caches cannot serve cached JSON responses under 40 ms over TCP',
      ],
      answer: 2,
      why: 'Every query pays ~15 ms to embed and search before hitting or missing. Saving 12% of 30 ms trims just 3.6 ms on average while paying 15 ms every time (avg 41.4 ms vs 30 ms direct).',
    },
  ],
  steps: [
    {
      short: 'Prompt hash',
      chapter: 'setup',
      title: 'An exact prompt-hash cache catches identical FAQ clicks',
      body: [
        'The shop’s AI Shopping Assistant handles 10,000 queries an hour (illustrative). At launch, 70% of clicks come from preset FAQ buttons on product pages, so the text repeats verbatim.',
        'A <span class="term">prompt-hash cache</span> hashes the exact question string with SHA-256 and returns stored answers in 2 ms. Only 30% miss to the 900 ms LLM ($0.004 per call, $12/hr).',
      ],
      metrics: { semHit: 70, llmCost: 12, falseHit: 0, avgMs: 272 },
      scene: scene(
        {
          shoppers: shoppers(),
          assistant: assistant({ sub: 'SHA-256(prompt)' }),
          exactZone: exactZone(),
          exactHash: exactHash(),
          exactSlots: exactSlots(['J1', 'J2', 'J3', 'J4']),
          llm: llm({ load: 0.3, sub: '3,000 q/hr · $12/hr' }),
          info: info('Exact prompt-hash baseline (10,000 q/hr, illustrative)', [
            '+ Button click: "Is the trail jacket waterproof?" → HIT (2 ms)',
            '  SHA-256("Is the trail jacket waterproof?") = 8f3a…',
            '  3,000 misses × $0.004 = $12.00/hr | avg: 272 ms',
          ]),
        },
        { ask: ask(), toExact: toExact(), toLlm: toLlm() },
        [
          {
            paths: [
              { path: ['ask', 'toExact'], weight: 0.7 },
              { path: ['ask', 'toLlm'], weight: 0.3 },
            ],
            pick: 'weights',
            kind: 'query',
            bounce: true,
            back: 'ack',
            rate: 2.2,
          },
        ],
      ),
    },
    {
      short: 'Rephrasing',
      chapter: 'problem',
      title: 'Natural paraphrasing drops exact-hash hits to 8%',
      body: [
        'Shoppers start typing freely instead of clicking buttons: “Does this trail jacket block rain?”, “Will rain soak through?”, or “Trail jacket waterproof?”.',
        'Every word swap or extra space produces a totally unrelated SHA-256 key. Cache hits collapse from 70% to 8%, pushing 9,200 queries an hour to the LLM ($36.8/hr) and raising average latency to 830 ms.',
      ],
      callout: { kind: 'warn', text: 'Natural language has near-infinite phrasings for the same intent. Exact string keys cannot generalize across paraphrases.' },
      changes: ['~ Shoppers type free-text paraphrases', '~ LLM overloaded at 9,200 q/hr', '~ Cache hit rate 70 → 8%', '~ LLM spend 12 → 36.8 $/hr', '~ Avg latency 272 → 830 ms'],
      metrics: { semHit: { v: 8, tone: 'bad' }, llmCost: { v: 36.8, tone: 'bad' }, falseHit: 0, avgMs: { v: 830, tone: 'bad' } },
      scene: scene(
        {
          shoppers: shoppers({ sub: '10k free-text' }),
          assistant: assistant({ sub: 'SHA-256 misses!' }),
          exactZone: exactZone('92% cache misses'),
          exactHash: exactHash({ tone: 'amber', tags: [tag('8% hit rate!', 'red')] }),
          exactSlots: exactSlots(['J1', 'J2', 'J3', 'J4'], { cells: { '0-3': 'dim' } }),
          llm: llm({ load: 0.92, state: 'hot', sub: '9,200 q/hr · $36.8/hr', tags: [tag('overloaded', 'red')] }),
          info: info('Why exact hashing fails on natural language', [
            '+ "Is the trail jacket waterproof?"     → 8f3a… (cached)',
            '! "Does this trail jacket block rain?"  → c91b… (MISS)',
            '! "Will rain soak through this jacket?" → 4e02… (MISS)',
            '! 9,200 LLM calls/hr = $36.80/hr | avg latency: 830 ms',
          ]),
        },
        { ask: ask(), toExact: toExact({ tone: 'amber' }), toLlm: toLlm({ label: '92% miss → LLM', tone: 'red' }) },
        [
          {
            paths: [
              { path: ['ask', 'toExact'], weight: 0.08, kind: 'query', bounce: true, back: 'ack' },
              { path: ['ask', 'toExact', '-toExact', 'toLlm'], weight: 0.92, kind: 'fail', bounce: true, back: 'ack' },
            ],
            pick: 'weights',
            rate: 3.0,
          },
        ],
      ),
    },
    {
      short: 'Embeddings',
      chapter: 'solution',
      title: 'Embed prompts into vectors to cache by meaning',
      body: [
        'Replace exact hashing with a <span class="term">semantic cache</span>, which retrieves replies by prompt meaning instead of exact text. An <span class="term">embedding model</span> turns each prompt into a dense numeric vector (384 or 1,536 floats) where similar meanings point in nearby directions.',
        'Instead of comparing strings, the cache measures <span class="term">cosine similarity</span>: how closely two vectors align in direction (from −1 to 1). Hits reach 58%, cutting LLM spend to $16.8/hr, though overlapping meanings bring 1.2% false hits.',
        'With a flat scan over 20,000 vectors taking 25 ms plus a 10 ms embed RPC, hits return in 35 ms (avg latency 413 ms).',
      ],
      changes: ['− Exact Cache (Prompt Hash & cached FAQ)', '+ Embedder', '+ Vector Cache (flat cosine scan)', '~ Cache hit rate 8 → 58%', '~ LLM spend 36.8 → 16.8 $/hr', '~ False hit rate 0 → 1.2%', '~ Avg latency 830 → 413 ms'],
      metrics: { semHit: { v: 58, tone: 'good' }, llmCost: { v: 16.8, tone: 'good' }, falseHit: { v: 1.2, tone: 'none' }, avgMs: { v: 413, tone: 'good' } },
      scene: scene(
        {
          shoppers: shoppers(),
          assistant: assistant({ sub: 'semantic lookup', tags: [tag('meaning matches', 'green')] }),
          embedder: embedder(),
          vecZone: vecZone('20k flat scan'),
          vIndex: vIndex({ sub: 'flat scan · 25 ms' }),
          vSlots: vSlots(['J1', 'J2', 'J3', 'J4'], { cells: { 0: 'hot' } }),
          llm: llm({ load: 0.42, sub: '4,200 q/hr · $16.8/hr' }),
          info: info('Paraphrases land near each other in vector space', [
            '  "Is the trail jacket waterproof?"     → [0.91, 0.41, …]',
            '+ "Does this trail jacket block rain?"  → [0.89, 0.45, …]',
            '+ cosine similarity ≈ 0.96 → HIT (35 ms vs 900 ms LLM)',
            '# flat scan of 20k vectors still takes ~25 ms CPU',
          ]),
        },
        { ask: ask(), toEmbed: toEmbed(), toVecDirect: toVecDirect({ label: 'cosine' }), toLlm: toLlm({ label: '42% miss' }) },
        [
          {
            paths: [
              { path: ['ask', 'toEmbed', 'toVecDirect'], weight: 0.58, kind: 'kv', bounce: true, back: 'ack' },
              { path: ['ask', 'toEmbed', 'toVecDirect', '-toVecDirect', '-toEmbed', 'toLlm'], weight: 0.42, kind: 'query', bounce: true, back: 'ack' },
            ],
            pick: 'weights',
            rate: 2.5,
          },
        ],
      ),
    },
    {
      short: 'HNSW & VSIM',
      chapter: 'technique',
      title: 'HNSW vector search finds nearest neighbors in milliseconds',
      body: [
        'Linear scans slow down as the cache grows. Production caches build an <span class="term">HNSW</span> (Hierarchical Navigable Small World) graph, jumping across sparse top layers down to dense local neighbors in ~5 ms.',
        'Redis 8 Vector Sets (<code>VADD</code>, <code>VSIM</code>) use HNSW (<code>M=16</code>) and default 8-bit <span class="term">vector quantization</span> (<code>Q8</code>), compressing 32-bit floats to 1-byte ints. Valkey Search and Redis 8 Search (<code>FT.HYBRID</code>) also run HNSW.',
        '<code>Q8</code> packs 80,000 vectors in the same RAM, raising hits to 62%, trimming LLM spend to $15.2/hr, and dropping average latency to 357 ms.',
      ],
      callout: { kind: 'tip', text: 'Verified on Redis 8.12.2: <code>VADD</code> defaults to <code>quant-type: int8</code> (Q8) and <code>hnsw-m: 16</code> in <code>VINFO</code>, shrinking vector memory 4×.' },
      changes: ['~ Vector Index switches from flat scan to HNSW (M=16, Q8)', '~ Cache hit rate 58 → 62%', '~ LLM spend 16.8 → 15.2 $/hr', '~ Avg latency 413 → 357 ms'],
      metrics: { semHit: { v: 62, tone: 'good' }, llmCost: { v: 15.2, tone: 'good' }, falseHit: 1.2, avgMs: { v: 357, tone: 'good' } },
      scene: scene(
        {
          shoppers: shoppers(),
          assistant: assistant({ sub: 'semantic lookup', tags: [tag('15 ms cache hits', 'green')] }),
          embedder: embedder(),
          vecZone: vecZone('80k Q8 vectors'),
          vIndex: vIndex({ sub: 'HNSW · M=16 · Q8', tags: [tag('VADD / VSIM · 5 ms', 'teal')] }),
          vSlots: vSlots(['J1', 'J2', 'J3', 'J4']),
          llm: llm({ load: 0.38, sub: '3,800 q/hr · $15.2/hr' }),
          info: info('Redis 8 Vector Sets & HNSW search (~5 ms)', [
            '+ VADD semcache VALUES 1536 … "qa:jacket-rain"',
            '+ VSIM semcache VALUES 1536 … WITHSCORES COUNT 3',
            '# Also available: Redis 8 FT.HYBRID / Valkey Search HNSW',
            '+ 10 ms embed + 5 ms HNSW = 15 ms hit (avg 357 ms)',
          ]),
        },
        { ask: ask(), toEmbed: toEmbed(), toVecDirect: toVecDirect({ label: 'VSIM 5 ms' }), toLlm: toLlm({ label: '38% miss' }) },
        [
          {
            paths: [
              { path: ['ask', 'toEmbed', 'toVecDirect'], weight: 0.62, kind: 'kv', bounce: true, back: 'ack' },
              { path: ['ask', 'toEmbed', 'toVecDirect', '-toVecDirect', '-toEmbed', 'toLlm'], weight: 0.38, kind: 'query', bounce: true, back: 'ack' },
            ],
            pick: 'weights',
            rate: 2.6,
          },
        ],
      ),
    },
    {
      short: 'Threshold',
      chapter: 'technique',
      title: 'Similarity thresholds trade cache hits for answer safety',
      body: [
        'HNSW always returns a nearest neighbor, even when no cached prompt truly matches. A <span class="term">similarity threshold</span> sets the minimum match score required to reuse a cached neighbor instead of calling the LLM.',
        'Set cosine similarity ≥ 0.92 (cosine distance ≤ 0.08). True matches return cached answers in ~15 ms, while weaker matches call the 900 ms LLM.',
        'Setting a strict 0.92 cutoff instead of 0.90 trims hits slightly (62% → 58%, $16.8/hr, 393 ms avg), while cutting bad matches to 0.4%.',
      ],
      callout: { kind: 'insight', text: 'Note on Redis 8 <code>VSIM</code>: scores map cosine <code>[-1, 1]</code> to <code>(1 + cos) / 2</code>. Cosine <code>0.92</code> equals <code>VSIM</code> score <code>0.96</code> (<code>EPSILON 0.04</code>).' },
      changes: ['~ Vector Index enforces cosine ≥ 0.92 (dist ≤ 0.08)', '~ Cache hit rate 62 → 58%', '~ LLM spend 15.2 → 16.8 $/hr', '~ False hit rate 1.2 → 0.4%', '~ Avg latency 357 → 393 ms'],
      metrics: { semHit: { v: 58, tone: 'none' }, llmCost: { v: 16.8, tone: 'none' }, falseHit: { v: 0.4, tone: 'good' }, avgMs: { v: 393, tone: 'none' } },
      scene: scene(
        {
          shoppers: shoppers(),
          assistant: assistant({ sub: 'semantic lookup' }),
          embedder: embedder(),
          vecZone: vecZone('cos ≥ 0.92 gate'),
          vIndex: vIndex({ sub: 'HNSW · M=16 · Q8', tags: [tag('cos ≥ 0.92 (d ≤ 0.08)', 'green')] }),
          vSlots: vSlots(['J1', 'J2', 'J3', 'J4']),
          llm: llm({ load: 0.42, sub: '4,200 q/hr · $16.8/hr' }),
          info: info('Threshold gate (cosine similarity = 1 − distance)', [
            '+ "Does trail jacket block rain?" cos 0.96 → HIT (15 ms)',
            '  "Is trail jacket machine safe?" cos 0.86 → MISS → LLM',
            '# Strict cutoff trades 4% hits to cut false hits 1.2 → 0.4%',
          ]),
        },
        { ask: ask(), toEmbed: toEmbed(), toVecDirect: toVecDirect({ label: 'cos ≥ 0.92' }), toLlm: toLlm({ label: '42% miss' }) },
        [
          {
            paths: [
              { path: ['ask', 'toEmbed', 'toVecDirect'], weight: 0.58, kind: 'kv', bounce: true, back: 'ack' },
              { path: ['ask', 'toEmbed', 'toVecDirect', '-toVecDirect', '-toEmbed', 'toLlm'], weight: 0.42, kind: 'query', bounce: true, back: 'ack' },
            ],
            pick: 'weights',
            rate: 2.5,
          },
        ],
      ),
    },
    {
      short: 'Loose cutoff',
      chapter: 'problem',
      title: 'Lowering the threshold to 0.80 turns “Cancel order” into “Track order”',
      body: [
        'Trying to cut LLM bills further, the team loosens the cosine threshold from 0.92 to 0.80 (distance ≤ 0.20). Hit rate jumps to 76% ($9.6/hr, 231 ms avg).',
        'At 0.80, <span class="term">semantic false positives</span> (wrongly reusing a cached reply for a different intent or SKU) surge from 0.4% to 14.5%. “Cancel my order #42” matches cached “Track my order #42” (cos 0.84), and SKU queries leak answers across products.',
      ],
      callout: { kind: 'warn', text: 'A semantic false positive is silent corruption. The shopper gets a fast 15 ms reply for the wrong action, SKU, or tenant.' },
      changes: ['~ Threshold loosened to cos ≥ 0.80 (dangerously wide)', '~ Cache hit rate 58 → 76%', '~ LLM spend 16.8 → 9.6 $/hr', '~ False hit rate 0.4 → 14.5%', '~ Avg latency 393 → 231 ms'],
      metrics: { semHit: { v: 76, tone: 'none' }, llmCost: { v: 9.6, tone: 'none' }, falseHit: { v: 14.5, tone: 'bad' }, avgMs: { v: 231, tone: 'none' } },
      scene: scene(
        {
          shoppers: shoppers(),
          assistant: assistant({ sub: 'unsafe threshold', tags: [tag('14.5% wrong hits!', 'red')] }),
          embedder: embedder(),
          vecZone: vecZone('cos ≥ 0.80 · bad'),
          vIndex: vIndex({ state: 'hot', sub: 'loose match · d ≤ 0.20', tags: [tag('Cancel ≈ Track!', 'red')] }),
          vSlots: vSlots(['J1', 'O1', 'J2', 'J3'], { cells: { 1: 'hot' } }),
          llm: llm({ load: 0.24, sub: '2,400 q/hr · $9.6/hr' }),
          info: info('False-positive hazard at cosine ≥ 0.80', [
            '! Query:  "Cancel my order #42"',
            '! Match:  "Track my order #42" (cos 0.84 ≥ 0.80!)',
            '! Leak:   "Wash instructions?" returns wrong SKU B answer',
            '! 14.5% of hits serve wrong actions or wrong products',
          ]),
        },
        { ask: ask({ tone: 'red' }), toEmbed: toEmbed(), toVecDirect: toVecDirect({ label: 'cos ≥ 0.80', tone: 'red' }), toLlm: toLlm({ label: '24% miss' }) },
        [
          {
            paths: [
              { path: ['ask', 'toEmbed', 'toVecDirect'], weight: 0.62, kind: 'kv', bounce: true, back: 'ack' },
              { path: ['ask', 'toEmbed', 'toVecDirect'], weight: 0.14, kind: 'fail', bounce: true, back: 'fail' },
              { path: ['ask', 'toEmbed', 'toVecDirect', '-toVecDirect', '-toEmbed', 'toLlm'], weight: 0.24, kind: 'query', bounce: true, back: 'ack' },
            ],
            pick: 'weights',
            rate: 3.0,
          },
        ],
      ),
    },
    {
      short: 'Pre-filter',
      chapter: 'solution',
      title: 'Metadata pre-filtering isolates tenants, SKUs, and languages',
      body: [
        'Restore cosine ≥ 0.92 and add <span class="term">metadata pre-filtering</span>, which restricts vector candidates by structured tags (<code>tenant</code>, <code>sku</code>, <code>lang</code>) before matching. Each cached vector stores these fields via <code>VADD ... SETATTR</code> or a Search schema.',
        'At query time, <code>VSIM ... FILTER</code> (or pre-filtered <code>FT.SEARCH</code> / <code>FT.HYBRID</code> queries) limits HNSW candidates to matching tenant, SKU, and language.',
        'Cross-product and cross-tenant leaks vanish: false hits drop from 14.5% to 1.8% (same-SKU action collisions remain), with 56% hit rate ($17.6/hr, 411 ms avg).',
      ],
      changes: ['+ Meta Filter (tenant, sku, lang)', '~ Threshold restored to cos ≥ 0.92', '~ Cache hit rate 76 → 56%', '~ LLM spend 9.6 → 17.6 $/hr', '~ False hit rate 14.5 → 1.8%', '~ Avg latency 231 → 411 ms'],
      metrics: { semHit: { v: 56, tone: 'none' }, llmCost: { v: 17.6, tone: 'none' }, falseHit: { v: 1.8, tone: 'warn' }, avgMs: { v: 411, tone: 'none' } },
      scene: scene(
        {
          shoppers: shoppers(),
          assistant: assistant({ sub: 'tenant + sku' }),
          embedder: embedder(),
          metaFilter: metaFilter({ tags: [tag('SETATTR / FILTER', 'amber')] }),
          vecZone: vecZone('SKU isolated'),
          vIndex: vIndex({ sub: 'HNSW · cos ≥ 0.92' }),
          vSlots: vSlots(['J1', 'O1', 'J2', 'J3'], { cells: { 1: 'tomb' } }),
          llm: llm({ load: 0.44, sub: '4,400 q/hr · $17.6/hr' }),
          info: info('Hybrid metadata pre-filtering in Redis 8 / Valkey Search', [
            '+ VADD semcache VALUES 1536 … SETATTR \'{"sku":"A","lang":"en"}\'',
            '+ VSIM semcache VALUES 1536 … FILTER \'.sku=="A" and .lang=="en"\'',
            '# Cross-SKU & cross-tenant leaks drop to 0',
            '! Same-SKU action/state collisions still leave 1.8% false hits',
          ]),
        },
        {
          ask: ask(),
          toEmbed: toEmbed(),
          toMeta: toMeta(),
          metaToVec: metaToVec({ tone: 'teal' }),
          toLlm: toLlm({ label: '44% miss' }),
        },
        [
          {
            paths: [
              { path: ['ask', 'toEmbed', 'toMeta', 'metaToVec'], weight: 0.56, kind: 'filter', bounce: true, back: 'ack' },
              { path: ['ask', 'toEmbed', 'toMeta', 'metaToVec', '-metaToVec', '-toMeta', '-toEmbed', 'toLlm'], weight: 0.44, kind: 'query', bounce: true, back: 'ack' },
            ],
            pick: 'weights',
            rate: 2.6,
          },
        ],
      ),
    },
    {
      short: 'Intent gate',
      chapter: 'technique',
      title: 'Intent guardrails bypass semantic cache on account and write queries',
      body: [
        'Even within one SKU and tenant, 1.8% of false hits remain on account or state-changing queries (“Cancel order #42” vs “Track order #42”).',
        'Place a fast <span class="term">intent guardrail</span> (~5 ms classifier or verb rules) ahead of the cache to separate read-only FAQs from account or write actions. Route catalog FAQs (85% of traffic) through semantic caching, and send the remaining 15% (<code>order_write</code>, <code>account</code>) straight to the LLM.',
        'False hits fall from 1.8% to 0.1% (55% overall hit rate, $18/hr, 423 ms avg).',
      ],
      callout: { kind: 'tip', text: 'Never cache state-changing or user-private intents in a shared semantic cache. Fast-path bypassing protects correctness and skips embedding cost.' },
      changes: ['+ Intent Gate (FAQ vs action bypass)', '~ 15% write/account traffic bypasses cache to LLM', '~ Cache hit rate 56 → 55%', '~ LLM spend 17.6 → 18 $/hr', '~ False hit rate 1.8 → 0.1%', '~ Avg latency 411 → 423 ms'],
      metrics: { semHit: { v: 55, tone: 'none' }, llmCost: { v: 18, tone: 'none' }, falseHit: { v: 0.1, tone: 'good' }, avgMs: { v: 423, tone: 'none' } },
      scene: scene(
        {
          shoppers: shoppers(),
          assistant: assistant({ sub: 'semantic guard', tags: [tag('0.1% false hits', 'green')] }),
          intentGate: intentGate({ tags: [tag('writes bypass', 'green')] }),
          embedder: embedder(),
          metaFilter: metaFilter(),
          vecZone: vecZone('FAQ · cos ≥ 0.92'),
          vIndex: vIndex({ sub: 'HNSW · M=16 · Q8' }),
          vSlots: vSlots(['J1', 'J2', 'J3', 'J4']),
          llm: llm({ load: 0.45, sub: '4,500 q/hr · $18/hr' }),
          info: info('Intent guardrail splits static FAQs from live actions', [
            '+ FAQ (85%):    "Is jacket waterproof?" → Embedder → VSIM',
            '+ Action (15%): "Cancel order #42" → bypass straight to LLM',
            '# Optional: run cross-encoder rerank on borderline scores (0.90–0.92)',
            '+ False hit rate falls 1.8 → 0.1% | 55% overall hit rate',
          ]),
        },
        {
          ask: ask(),
          toGate: toGate(),
          gateToEmbed: gateToEmbed(),
          toMeta: toMeta(),
          metaToVec: metaToVec({ tone: 'teal' }),
          gateToLlm: gateToLlm(),
        },
        [
          {
            paths: [
              { path: ['ask', 'toGate', 'gateToEmbed', 'toMeta', 'metaToVec'], weight: 0.55, kind: 'kv', bounce: true, back: 'ack' },
              { path: ['ask', 'toGate', 'gateToEmbed', 'toMeta', 'metaToVec', '-metaToVec', '-toMeta', '-gateToEmbed', 'gateToLlm'], weight: 0.30, kind: 'query', bounce: true, back: 'ack' },
              { path: ['ask', 'toGate', 'gateToLlm'], weight: 0.15, kind: 'filter', bounce: true, back: 'ack' },
            ],
            pick: 'weights',
            rate: 2.8,
          },
        ],
      ),
    },
    {
      short: 'Cost & RAM',
      chapter: 'tradeoff',
      title: 'Weigh embedding latency, vector RAM, and catalog staleness',
      body: [
        'Every cacheable query pays ~10 ms for the embedding RPC ($0.17/hr for 8.5k FAQs) plus ~5 ms for HNSW search, even on misses. At 100,000 × 1,536 dimensions, raw FP32 vectors use 586 MiB vs 146 MiB under <code>Q8</code> int8 quantization plus HNSW graph links.',
        'Against a 900 ms LLM, semantic caching breaks even above ~2% hits. Against a 30 ms small model, it slows requests down unless hits exceed 50%.',
        'Tag cached entries with catalog version (<code>ver=v42</code>) so product edits invalidate stale replies (52% hit rate, $19.2/hr, 0% false hits, 450 ms avg).',
      ],
      callout: { kind: 'insight', text: 'Semantic caches shine on slow, costly models with repeated FAQs. Skip them for tiny fast models or single-digit hit rates.' },
      changes: ['~ Meta Filter adds catalog ver=v42', '~ Cache hit rate 55 → 52%', '~ LLM spend 18 → 19.2 $/hr', '~ False hit rate 0.1 → 0%', '~ Avg latency 423 → 450 ms'],
      metrics: { semHit: { v: 52, tone: 'none' }, llmCost: { v: 19.2, tone: 'none' }, falseHit: { v: 0, tone: 'good' }, avgMs: { v: 450, tone: 'none' } },
      scene: settledScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Cache by meaning, filter by metadata, and guard risky intents',
      body: [
        '<ul class="takeaways"><li><b>Beyond exact hashes:</b> paraphrasing breaks SHA-256 prompt keys (8% hits). Embeddings and cosine similarity match meaning.</li><li><b>Fast vector search:</b> HNSW in Redis 8 (<code>VADD</code>, <code>VSIM</code>, <code>FT.HYBRID</code>) or Valkey Search runs in ~5 ms. <code>Q8</code> cuts vector RAM 4×.</li><li><b>Strict thresholds:</b> require cosine ≥ 0.92 (distance ≤ 0.08). Loose cutoffs like 0.80 trigger semantic false positives (“Cancel” ≈ “Track”).</li><li><b>Pre-filters &amp; intent gates:</b> filter on <code>tenant</code>, <code>sku</code>, <code>lang</code>, and <code>ver</code>, and bypass account or write queries.</li><li><b>Measure break-even:</b> weigh 15 ms embed-and-search overhead and vector RAM against saved LLM tokens and latency.</li></ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Caching for RAG Pipelines &amp; Multi-Step AI Agents</b>. Cache embeddings, retrieval chunks, and deterministic tool calls across agent loops.',
      },
      metrics: { semHit: { v: 52, tone: 'none' }, llmCost: { v: 19.2, tone: 'none' }, falseHit: { v: 0, tone: 'good' }, avgMs: { v: 450, tone: 'none' } },
      scene: settledScene,
    },
  ],
};
