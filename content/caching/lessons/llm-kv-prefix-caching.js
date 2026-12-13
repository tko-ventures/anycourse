import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Shared world (Mode A, Steps 1–7): Shoppers (left) → AI Assistant (center) → GPU Engine 1
// (zone on right holding KV Engine, optional Allocator / Block Table / Prefix Tree, and HBM KV log).
// Mode B (Steps 8–11): scales out with LLM Router, optional router Prefix Tree, and GPU Engine 1 + 2.
const shoppersA = (o = {}) => box(64, 108, 'Shoppers', { icon: 'users', tone: 'orange', sub: '1 active', ...o });
const assistantA = (o = {}) => box(236, 108, 'AI Assistant', { icon: 'zap', tone: 'blue', sub: '4k + 60 tok', ...o });

const gpu1ZoneA = (sub = '80 GiB HBM', o = {}) =>
  zone(598, 168, 386, 256, 'GPU Engine 1', { tone: 'violet', sub, ...o });
const gpu1A = (o = {}) =>
  box(482, 108, 'KV Engine', { icon: 'broker', tone: 'violet', sub: 'prefill + decode', ...o });
const allocator = (o = {}) =>
  box(694, 108, 'Contiguous Slab', { icon: 'table', tone: 'red', sub: 'max_seq=10,240', ...o });
const blockTable = (o = {}) =>
  box(694, 108, 'Block Table', { icon: 'table', tone: 'teal', sub: '16 tok / block', ...o });
const prefixTreeA = (o = {}) =>
  box(694, 108, 'Prefix Tree', { icon: 'layers', tone: 'teal', sub: 'RadixAttention', ...o });
const hbm1A = (keys, o = {}) =>
  log(634, 224, 'HBM KV', { slots: 8, to: keys.length, keys, offsets: false, tone: 'violet', ...o });

// Mode B (Steps 8–11): dual-GPU cluster view behind LLM Router.
const shoppersB = (o = {}) => box(78, 114, 'Shoppers', { icon: 'users', tone: 'orange', sub: '48 active', ...o });
const assistantB = (o = {}) => box(264, 114, 'AI Assistant', { icon: 'zap', tone: 'blue', sub: '4k + 60 tok', ...o });
const router = (o = {}) => box(264, 258, 'LLM Router', { icon: 'split', tone: 'blue', sub: 'round-robin', ...o });
const routerTree = (o = {}) => box(78, 258, 'Prefix Tree', { icon: 'layers', tone: 'teal', sub: 'shadow tree', ...o });

const gpu1ZoneB = (sub = '80 GiB HBM', o = {}) =>
  zone(594, 96, 396, 152, 'GPU Engine 1', { tone: 'violet', sub, ...o });
const gpu1B = (o = {}) =>
  box(474, 102, 'KV Engine', { icon: 'broker', tone: 'violet', sub: 'prefill + decode', ...o });
const hbm1B = (keys, o = {}) =>
  log(696, 104, 'HBM KV', { slots: 5, to: keys.length, keys, labelAt: 'top', offsets: false, tone: 'violet', ...o });

const gpu2ZoneB = (sub = '80 GiB HBM', o = {}) =>
  zone(594, 268, 396, 152, 'GPU Engine 2', { tone: 'violet', sub, ...o });
const gpu2B = (o = {}) =>
  box(474, 274, 'KV Engine', { icon: 'broker', tone: 'violet', sub: 'prefill + decode', ...o });
const hbm2B = (keys, o = {}) =>
  log(696, 276, 'HBM KV', { slots: 5, to: keys.length, keys, labelAt: 'top', offsets: false, tone: 'violet', ...o });

const info = (title, lines, o = {}) => panel(400, 424, title, lines, { w: 540, ...o });

const req = (o = {}) => link('shoppers', 'assistant', { label: 'turn', fromSide: 'r', toSide: 'l', labelAt: 0.5, ...o });
const toGpu1A = (o = {}) => link('assistant', 'gpu1', { label: '4k tok', fromSide: 'r', toSide: 'l', labelAt: 0.44, ...o });
const toRouter = (o = {}) => link('assistant', 'router', { label: 'prompt', fromSide: 'b', toSide: 't', labelAt: 0.5, ...o });
const treeLookup = (o = {}) =>
  link('router', 'routerTree', { label: 'match', fromSide: 'l', toSide: 'r', heads: 'both', labelAt: 0.5, ...o });
const toGpu1B = (o = {}) =>
  link('router', 'gpu1', { label: 'GPU 1', fromSide: 'r', fromShift: -10, toSide: 'l', mid: 0.45, labelAt: 0.35, ...o });
const toGpu2B = (o = {}) =>
  link('router', 'gpu2', { label: 'GPU 2', fromSide: 'r', fromShift: 10, toSide: 'l', mid: 0.45, labelAt: 0.35, ...o });

const settledScene = scene(
  {
    shoppers: shoppersB({ tags: [tag('95% prefix hit', 'green')] }),
    assistant: assistantB({ sub: '[sys][tools][ts]' }),
    router: router({ sub: 'prefix-aware', tags: [tag('shadow tree hit', 'green')] }),
    routerTree: routerTree({ tags: [tag('static-first', 'green')] }),
    gpu1Zone: gpu1ZoneB('19 GiB · T1 warm'),
    gpu1: gpu1B({ sub: '11% · 62 ms', load: 0.11 }),
    hbm1: hbm1B(['S0', 'S1', 'T1', 'Q3', 'TS'], {
      marks: [mark(0, 'shared S0-S1', 'green', 'top'), mark(4, 'ts tail', 'teal', 'bottom')],
    }),
    gpu2Zone: gpu2ZoneB('19 GiB · T2 warm'),
    gpu2: gpu2B({ sub: '11% · 62 ms', load: 0.11 }),
    hbm2: hbm2B(['S0', 'S1', 'Q1', 'T2', 'TS'], {
      marks: [mark(0, 'shared S0-S1', 'green', 'top'), mark(4, 'ts tail', 'teal', 'bottom')],
    }),
    info: info('Steady RadixAttention + prefix-aware stack', [
      '+ Prompt order: [sys 4k] [tools] [ts] [q] → 95% hit',
      '+ PagedAttention: 16-token blocks (<4% tail waste)',
      '+ RadixAttention: shared root + leaf-first LRU evict',
      '+ Router: shadow radix tree hits warm GPU replicas',
    ]),
  },
  {
    req: req(),
    toRouter: toRouter({ label: 'static-first' }),
    treeLookup: treeLookup({ label: 'prefix', tone: 'teal' }),
    toGpu1: toGpu1B({ label: 'T1..', tone: 'green' }),
    toGpu2: toGpu2B({ label: 'T2..', tone: 'teal' }),
  },
  [
    { path: ['req', 'toRouter'], kind: 'query', rate: 2.8 },
    { path: ['treeLookup'], kind: 'meta', bounce: true, back: 'ack', rate: 2.2 },
    {
      paths: [
        { path: ['toGpu1'], weight: 0.55 },
        { path: ['toGpu2'], weight: 0.45 },
      ],
      pick: 'weights',
      kind: 'query',
      bounce: true,
      back: 'ack',
      rate: 2.8,
    },
  ],
);

export default {
  id: 'llm-kv-prefix-caching',
  title: 'LLM KV Cache & Prefix Caching (RadixAttention)',
  summary: 'Reuse transformer Key-Value tensors across shared prompt prefixes instead of recomputing them on every turn.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'ttftMs', label: 'TTFT latency', unit: 'ms', better: 'lower' },
    { key: 'gpuPrefill', label: 'GPU prefill load', unit: '%', better: 'lower' },
    { key: 'vramGb', label: 'KV HBM used', unit: 'GiB' },
    { key: 'prefixHit', label: 'Prefix hit rate', unit: '%', better: 'higher' },
  ],
  legend: [
    ['query', 'prompt / request'],
    'kv',
    ['ack', 'streamed token / hit'],
    ['meta', 'route / evict'],
    ['fail', 'recompute / miss'],
  ],
  goals: [
    { text: 'Why recomputing a shared system prompt saturates GPU compute', step: 2 },
    { text: 'How prefill computes KV cache tensors and decode reads them', step: 3 },
    { text: 'How PagedAttention fixes contiguous fragmentation with block tables', step: 5 },
    { text: 'How RadixAttention shares prefixes in a radix tree across requests', step: 6 },
    { text: 'How prefix-aware load balancing routes prompts to warm GPUs', step: 9 },
    { text: 'Why dynamic fields early in a prompt break downstream prefixes', step: 10 },
  ],
  quiz: [
    {
      q: 'The AI Shopping Assistant answers 24 concurrent shoppers who share the same 4,000-token system prompt and catalog tool schema. Which GPU work can RadixAttention skip for shoppers 2–24?',
      options: [
        'Decode steps for the answer tokens, since earlier shoppers already streamed similar replies',
        'Prefill computation of Key and Value tensors for the matching 4,000-token prefix',
        'Every attention check against the shopper’s 60-token question during answer decode',
        'Block-table lookups inside PagedAttention, because contiguous buffers replace pages',
      ],
      answer: 1,
      why: 'Prefill computes Key and Value tensors for matching prefix tokens once and caches them in HBM. Each new shopper still runs prefill on their unique 60-token question and runs decode steps attending to the full prefix.',
    },
    {
      q: 'Before enabling PagedAttention, an 80 GiB GPU runs out of KV memory with only 24 concurrent shoppers even though live KV tensors use just 24 GiB. Why?',
      options: [
        'Decode creates a fresh KV tensor copy for every generated token across the prompt',
        'RadixAttention pins every finished shopper’s conversation branch forever in HBM',
        'Each 16-token KV block forces a 4,000-token copy-on-write duplicate on cache hits',
        'Contiguous buffers reserve maximum sequence length upfront and leave unusable gaps',
      ],
      answer: 3,
      why: 'Contiguous allocators pre-allocate each request up to <code>max_seq_len</code>, wasting unused tail capacity inside buffers (internal fragmentation) and leaving scattered holes between variable-length slots (external fragmentation). PagedAttention’s 16-token blocks and block tables keep waste under 4%.',
    },
    {
      q: 'During a busy sale, HBM fills with 200 multi-turn shopper trees rooted at the 4,000-token system prompt. Leaf-first LRU eviction frees space for new shoppers. What happens to the shared root?',
      options: [
        'The shared root stays pinned because active child branches still reference it',
        'The shared root is evicted first because it was created earliest at startup',
        'The entire radix tree flushes at once so every branch starts empty again',
        'The shared root evicts as soon as the earliest shopper ends their session',
      ],
      answer: 0,
      why: 'SGLang’s RadixAttention evicts only unused leaf nodes first using reference counts and LRU order. While active shoppers or retained branches descend from the system-prompt root, it cannot become an unreferenced leaf and remains cached in HBM.',
    },
    {
      q: 'You run two GPU replicas behind a prefix-aware router, yet prefix hit rate suddenly drops near 0%. A diff shows a developer added <code>request_id</code> and <code>timestamp</code> at token 10. Why did hits collapse?',
      options: [
        'The prefix-aware router only hashes tokens past offset 4,000 in each request',
        'Two GPU replicas cannot share a radix tree unless KV tensors are deleted hourly',
        'Prefix matching is exact from token 0, so a change at token 10 breaks the suffix',
        'PagedAttention drops block tables whenever prompt length changes by two tokens',
      ],
      answer: 2,
      why: 'RadixAttention matches exact token-for-token prefixes starting from token 0. Inserting a unique ID or timestamp at token 10 diverges there, invalidating all 3,990 system and tool tokens after it. Always keep static prefixes first and append dynamic fields at the end.',
    },
  ],
  steps: [
    {
      short: 'System prompt',
      chapter: 'setup',
      title: 'Every AI assistant turn prepends a 4,000-token prefix',
      body: [
        'Shoppers ask the AI Shopping Assistant short 60-token questions. Before calling the GPU, the assistant prepends 4,000 tokens of store rules and catalog tool definitions.',
        'With 1 shopper on an illustrative 80 GiB GPU, <span class="term">time to first token</span> (TTFT) is 180 ms and high-bandwidth GPU memory (HBM) holds 1 GiB. TTFT measures the wait until streaming begins.',
      ],
      callout: {
        kind: 'tip',
        text: 'Traffic, TTFT, and HBM sizes are illustrative for an 80 GiB GPU. Paging and prefix-tree rules follow vLLM and SGLang.',
      },
      metrics: { ttftMs: 180, gpuPrefill: 12, vramGb: 1, prefixHit: 0 },
      scene: scene(
        {
          shoppers: shoppersA({ sub: '1 active' }),
          assistant: assistantA(),
          gpu1Zone: gpu1ZoneA('1 GiB / 80 GiB'),
          gpu1: gpu1A({ sub: '12% · 180 ms', load: 0.12 }),
          hbm1: hbm1A(['S0', 'S1', 'Q1'], {
            marks: [mark(0, 'sys+tools 4k', 'blue', 'top'), mark(2, 'q 60', 'orange', 'bottom')],
          }),
          info: info('Turn 1 prompt composition (4,060 tokens)', [
            '  [0..3999]     system rules + catalog tools (4,000 tok)',
            '  [4000..4059]  shopper question (60 tok)',
            '+ 1 active shopper: 180 ms TTFT, 1 GiB HBM used',
          ]),
        },
        { req: req(), toGpu1: toGpu1A() },
        [{ path: ['req', 'toGpu1'], kind: 'query', bounce: true, back: 'ack', rate: 0.8 }],
      ),
    },
    {
      short: 'Recompute',
      chapter: 'problem',
      title: 'Recomputing the 4,000-token prefix saturates GPU compute',
      body: [
        'During an evening promo, 24 concurrent shoppers ask quick questions. Without prefix sharing, GPU Engine 1 treats every turn as brand new and computes all 4,060 tokens from scratch.',
        'That sends 24 × 4,000 = 96,000 redundant tokens through attention per wave. GPU load hits 96%, queues build, and TTFT jumps 180 → 1,450 ms.',
      ],
      callout: {
        kind: 'warn',
        text: 'Each shopper asked only 60 new tokens, yet 98.5% of the prompt compute repeats the exact same system and tool text.',
      },
      changes: [
        '~ Shoppers surge 1 → 24 concurrent turns',
        '~ HBM KV stores duplicate S0, S1 prefix copies per shopper',
        '~ TTFT latency 180 → 1,450 ms, GPU prefill load 12 → 96%, KV HBM used 1 → 24 GiB',
      ],
      metrics: { ttftMs: { v: 1450, tone: 'bad' }, gpuPrefill: { v: 96, tone: 'bad' }, vramGb: 24, prefixHit: 0 },
      scene: scene(
        {
          shoppers: shoppersA({ sub: '24 active', tags: [tag('1,450 ms TTFT!', 'red')] }),
          assistant: assistantA({ sub: '24 × 4k tok' }),
          gpu1Zone: gpu1ZoneA('24 GiB live · saturated'),
          gpu1: gpu1A({ sub: '96% saturated!', state: 'hot', load: 0.96, tags: [tag('96k redundant tok', 'red')] }),
          hbm1: hbm1A(['S0', 'S1', 'Q1', 'S0', 'S1', 'Q2'], {
            cells: { '3-4': 'hot' },
            marks: [mark(0, 'turn 1', 'blue', 'top'), mark(3, 'duplicate S0-S1!', 'red', 'bottom')],
          }),
          info: info('Evening promo: 24 unshared turns', [
            '! 24 × 4,000 = 96,000 repeated prefix tokens',
            '! GPU compute hits 96% → queue backlog',
            '! TTFT latency jumps 180 → 1,450 ms',
          ]),
        },
        { req: req({ label: 'turns', tone: 'red' }), toGpu1: toGpu1A({ label: '97k tok', tone: 'red' }) },
        [{ path: ['req', 'toGpu1'], kind: 'fail', bounce: true, back: 'fail', rate: 3.0 }],
      ),
    },
    {
      short: 'Prefill & KV',
      chapter: 'insight',
      title: 'Prefill computes KV cache tensors once; decode reads them',
      body: [
        'Autoregressive inference has two phases. First, <span class="term">prefill</span> computes Key and Value tensors across all prompt tokens in parallel, storing them in HBM as the <span class="term">KV cache</span>.',
        'Next, <span class="term">decode</span> emits one token per step, attending to stored KV tensors instead of recomputing. At 256 KiB/token (illustrative), 24 unshared turns hold 24 GiB of near-identical prefix KV.',
      ],
      callout: {
        kind: 'insight',
        text: 'Prefill attention grows quadratically with prompt length; decode is memory-bandwidth bound reading cached KV tensors.',
      },
      changes: [
        '~ GPU Engine 1 diagram marks prefill KV write vs decode KV read',
        '~ Panel breaks down KV cache memory and attention phases',
      ],
      metrics: { ttftMs: 1450, gpuPrefill: 96, vramGb: 24, prefixHit: 0 },
      scene: scene(
        {
          shoppers: shoppersA({ sub: '24 active' }),
          assistant: assistantA({ sub: '4k shared tok' }),
          gpu1Zone: gpu1ZoneA('24 × 1 GiB live KV'),
          gpu1: gpu1A({ sub: 'KV write → read', load: 0.96, tags: [tag('identical 0..3999', 'amber')] }),
          hbm1: hbm1A(['S0', 'S1', 'Q1', 'S0', 'S1', 'Q2'], {
            cells: { '3-4': 'hot' },
            marks: [
              mark(0, 'prefill K/V', 'violet', 'top'),
              mark(2, 'decode reads', 'teal', 'bottom'),
              mark(3, 'same KV tensors!', 'amber', 'top'),
            ],
          }),
          info: info('Autoregressive phases & KV tensors', [
            '> Prefill: compute K & V for all prompt tokens (parallel)',
            '> Decode:  read stored KV tensors, emit 1 tok/step',
            '! 24 turns × ~1 GiB (4,096 tok @ 256 KiB) = 24 GiB live',
            '# Tokens 0..3999 yield identical KV tensors across shoppers',
          ]),
        },
        { req: req(), toGpu1: toGpu1A({ label: 'prefill' }) },
        [{ path: ['req', 'toGpu1'], kind: 'kv', bounce: true, back: 'ack', rate: 2.0 }],
      ),
    },
    {
      short: 'Contiguous',
      chapter: 'problem',
      title: 'Contiguous KV buffers waste over 60% of GPU HBM',
      body: [
        'Older engines pre-allocate one contiguous HBM slab per request sized for <code>max_seq_len</code> (10,240 tokens = 2.5 GiB). Our 4,060-token turns strand ~1.5 GiB per slab: <span class="term">internal fragmentation</span>.',
        'Variable reservations also leave unusable holes between slabs: <span class="term">external fragmentation</span>. With 24 × 2.5 = 60 GiB reserved plus 4 GiB gaps, 64 GiB holds just 24 GiB live (62.5% wasted).',
      ],
      callout: {
        kind: 'warn',
        text: 'Kwon et al. (SOSP 2023) observed 60%–80% KV memory waste under contiguous allocation, capping batch sizes early.',
      },
      changes: [
        '+ Contiguous Slab allocator (max_seq=10,240)',
        '~ HBM KV shows wasted contiguous tail slots',
        '~ KV HBM used 24 → 64 GiB (62.5% wasted)',
      ],
      metrics: { ttftMs: 1450, gpuPrefill: 96, vramGb: { v: 64, tone: 'bad' }, prefixHit: 0 },
      scene: scene(
        {
          shoppers: shoppersA({ sub: '24 active' }),
          assistant: assistantA({ sub: '4k + 60 tok' }),
          gpu1Zone: gpu1ZoneA('64 GiB / 80 GiB OOM risk!'),
          gpu1: gpu1A({ sub: 'batch capped!', state: 'hot', load: 0.96 }),
          allocator: allocator({ tags: [tag('62.5% wasted!', 'red')] }),
          hbm1: hbm1A(['S0', 'Q1', 'W1', 'W1', 'S0', 'Q2', 'W2', 'W2'], {
            cells: { '2-3': 'gone', '6-7': 'gone' },
            marks: [
              mark(2, 'wasted tail', 'red', 'top'),
              mark(6, 'external gap', 'red', 'bottom'),
            ],
          }),
          info: info('Contiguous pre-allocation waste (64 GiB used)', [
            '  24 slots × 2.5 GiB (max 10,240 tok) = 60 GiB reserved',
            '! + 4 GiB external gaps = 64 GiB for 24 GiB live KV',
            '! 64 - 24 = 40 GiB wasted (62.5% fragmentation)',
          ]),
        },
        { req: req(), toGpu1: toGpu1A({ label: '2.5 GiB', tone: 'red' }) },
        [{ path: ['req', 'toGpu1'], kind: 'kv', bounce: true, back: 'fail', rate: 2.0 }],
      ),
    },
    {
      short: 'Paged blocks',
      chapter: 'solution',
      title: 'PagedAttention splits KV into 16-token blocks via block tables',
      body: [
        'vLLM’s <span class="term">PagedAttention</span> (Kwon et al., SOSP 2023) borrows OS paging, splitting KV caches into fixed 16-token blocks allocated anywhere in HBM on demand.',
        'A per-request <span class="term">block table</span> maps logical offsets to physical blocks. Only the final block can stay partially unfilled (<4% waste), dropping HBM used 64 → 24 GiB.',
      ],
      callout: {
        kind: 'tip',
        text: 'PagedAttention removes HBM fragmentation, yet without prefix indexing every request still runs prefill from token 0.',
      },
      changes: [
        '− Contiguous Slab',
        '+ Block Table (16 tokens / block)',
        '~ HBM KV packed into 16-token blocks without tail gaps',
        '~ KV HBM used 64 → 24 GiB',
      ],
      metrics: { ttftMs: 1450, gpuPrefill: 96, vramGb: { v: 24, tone: 'good' }, prefixHit: 0 },
      scene: scene(
        {
          shoppers: shoppersA({ sub: '24 active' }),
          assistant: assistantA({ sub: '4k + 60 tok' }),
          gpu1Zone: gpu1ZoneA('24 GiB live · <4% waste'),
          gpu1: gpu1A({ sub: 'no OOM · prefill', load: 0.96 }),
          blockTable: blockTable({ tags: [tag('<4% waste', 'green')] }),
          hbm1: hbm1A(['S0', 'S1', 'Q1', 'S0', 'S1', 'Q2', 'S0', 'S1'], {
            marks: [
              mark(0, 'blk 0..253', 'teal', 'top'),
              mark(3, 'non-contiguous OK', 'teal', 'bottom'),
            ],
          }),
          info: info('PagedAttention (vLLM, SOSP 2023)', [
            '+ 4,060 tokens = 254 blocks × 16 tokens (4 tail empty)',
            '+ Logical → physical Block Table removes external gaps',
            '+ HBM reclaimed: 64 → 24 GiB (-40 GiB wasted)',
            '! Each shopper still stores & computes own S0, S1 copy',
          ]),
        },
        { req: req(), toGpu1: toGpu1A({ label: 'paged' }) },
        [{ path: ['req', 'toGpu1'], kind: 'kv', bounce: true, back: 'ack', rate: 2.2 }],
      ),
    },
    {
      short: 'Radix tree',
      chapter: 'solution',
      title: 'RadixAttention shares KV prefixes across requests in a radix tree',
      body: [
        'SGLang’s <span class="term">RadixAttention</span> (Zheng et al., NeurIPS 2024) indexes KV cache entries in a compressed <span class="term">radix tree</span> (a prefix tree keyed by token runs).',
        'All 24 shoppers hit the shared 4,000-token root edge (250 16-token blocks ≈ 1 GiB) and prefill only their 60-token question. Multi-turn replies extend child branches off the root.',
        'Prefix hits jump to 96%, prefill drops to 8%, TTFT plunges to 55 ms, and HBM falls to 6 GiB.',
      ],
      changes: [
        '− Block Table',
        '+ Prefix Tree (RadixAttention)',
        '~ HBM KV collapses 24 prefix copies into one shared S0-S1 root',
        '~ TTFT latency 1,450 → 55 ms, GPU prefill load 96 → 8%, KV HBM used 24 → 6 GiB, Prefix hit rate 0 → 96%',
      ],
      metrics: {
        ttftMs: { v: 55, tone: 'good' },
        gpuPrefill: { v: 8, tone: 'good' },
        vramGb: { v: 6, tone: 'good' },
        prefixHit: { v: 96, tone: 'good' },
      },
      scene: scene(
        {
          shoppers: shoppersA({ sub: '24 active', tags: [tag('55 ms TTFT!', 'green')] }),
          assistant: assistantA({ sub: '4k reused' }),
          gpu1Zone: gpu1ZoneA('6 GiB · shared root'),
          gpu1: gpu1A({ sub: '60 tok prefill', load: 0.08, tags: [tag('96% prefix hit', 'green')] }),
          prefixTree: prefixTreeA({ tags: [tag('1 shared root', 'green')] }),
          hbm1: hbm1A(['S0', 'S1', 'Q1', 'Q2', 'Q3', 'Q4', 'T1'], {
            marks: [
              mark(0, 'shared root (1 GiB)', 'green', 'top'),
              mark(2, 'per-turn branches', 'teal', 'bottom'),
            ],
          }),
          info: info('RadixAttention (SGLang, NeurIPS 2024)', [
            '+ Edge [0..3999]: 250 shared KV blocks (S0, S1 ≈ 1 GiB)',
            '+ Branches: Q1, Q2, Q3, Q4 + multi-turn T1 hang off root',
            '+ Prefill runs on 60 new tokens only (96% prefix hit)',
            '+ TTFT latency: 1,450 → 55 ms | GPU prefill: 96 → 8%',
          ]),
        },
        { req: req(), toGpu1: toGpu1A({ label: 'root hit', tone: 'green' }) },
        [{ path: ['req', 'toGpu1'], kind: 'query', bounce: true, back: 'ack', rate: 2.8 }],
      ),
    },
    {
      short: 'Leaf LRU',
      chapter: 'tradeoff',
      title: 'Leaf-first LRU eviction frees cold branches while pinning the root',
      body: [
        'Over an hour of multi-turn chats, conversation branches grow to 64 GiB and fill the HBM KV budget. RadixAttention relies on <span class="term">leaf-first LRU eviction</span> with reference counts.',
        'Active turns pin their path; when memory tightens, oldest unreferenced leaves (finished <code>Q1</code>, <code>Q2</code>) evict first. Active children keep the <code>S0–S1</code> root pinned (94% hit).',
      ],
      callout: {
        kind: 'insight',
        text: 'Once every child of a node is evicted, that parent becomes a leaf and can also be reclaimed if idle.',
      },
      changes: [
        '~ HBM KV evicts cold leaves Q1, Q2 while adding turn T2',
        '~ TTFT latency 55 → 65 ms, GPU prefill load 8 → 10%, KV HBM used 6 → 64 GiB, Prefix hit rate 96 → 94%',
      ],
      metrics: { ttftMs: 65, gpuPrefill: 10, vramGb: 64, prefixHit: 94 },
      scene: scene(
        {
          shoppers: shoppersA({ sub: 'multi-turn', tags: [tag('active + LRU', 'teal')] }),
          assistant: assistantA({ sub: 'multi-turn' }),
          gpu1Zone: gpu1ZoneA('64 GiB · LRU leaves'),
          gpu1: gpu1A({ sub: 'root pinned', load: 0.1 }),
          prefixTree: prefixTreeA({ sub: 'leaf-first LRU', tags: [tag('root ref > 0', 'green')] }),
          hbm1: hbm1A(['S0', 'S1', 'Q1', 'Q2', 'Q3', 'Q4', 'T1', 'T2'], {
            cells: { 2: 'gone', 3: 'gone' },
            marks: [
              mark(0, 'pinned root', 'green', 'top'),
              mark(2, 'evicted leaves', 'amber', 'bottom'),
              mark(7, 'new turn', 'teal', 'top'),
            ],
          }),
          info: info('Leaf-first LRU eviction with reference counts', [
            '+ Active requests pin path (ref_count > 0)',
            '− Idle leaf branches Q1, Q2 evicted in LRU order',
            '+ Shared S0-S1 root stays cached (64 GiB steady tree)',
            '  Returning dormant chats re-prefill missed turn tail (94%)',
          ]),
        },
        { req: req(), toGpu1: toGpu1A({ label: 'turns', tone: 'teal' }) },
        [
          { path: ['req', 'toGpu1'], kind: 'query', bounce: true, back: 'ack', rate: 2.6 },
          { path: ['-toGpu1'], kind: 'meta', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Round-robin',
      chapter: 'problem',
      title: 'Round-robin routing across two GPUs misses warm prefixes',
      body: [
        'Traffic doubles to 48 concurrent shoppers, so Ops adds GPU Engine 2 behind a naive round-robin load balancer (<code>LLM Router</code>).',
        'Alternating turns across replicas breaks locality: a shopper’s Turn 2 lands on GPU 2 while their Turn 1 tree sits on GPU 1. Both replicas duplicate cold branches (76 GiB total).',
        'Prefix hit rate drops from 94% to 48%, GPU prefill jumps to 54%, and TTFT rises to 490 ms.',
      ],
      changes: [
        '− Local Prefix Tree detail (zoomed out to cluster view)',
        '+ LLM Router (round-robin)',
        '+ GPU Engine 2',
        '~ TTFT latency 65 → 490 ms, GPU prefill load 10 → 54%, KV HBM used 64 → 76 GiB, Prefix hit rate 94 → 48%',
      ],
      metrics: {
        ttftMs: { v: 490, tone: 'bad' },
        gpuPrefill: { v: 54, tone: 'bad' },
        vramGb: 76,
        prefixHit: { v: 48, tone: 'bad' },
      },
      scene: scene(
        {
          shoppers: shoppersB({ tags: [tag('490 ms TTFT', 'amber')] }),
          assistant: assistantB(),
          router: router({ sub: 'round-robin', tags: [tag('52% misses!', 'red')] }),
          gpu1Zone: gpu1ZoneB('40 GiB · has T1'),
          gpu1: gpu1B({ sub: '54% prefill', state: 'hot', load: 0.54 }),
          hbm1: hbm1B(['S0', 'S1', 'T1', 'Q3', 'Q5'], {
            cells: { 3: 'hot', 4: 'hot' },
            marks: [mark(2, 'Turn 1 here', 'amber', 'bottom')],
          }),
          gpu2Zone: gpu2ZoneB('36 GiB · cold turn 2'),
          gpu2: gpu2B({ sub: '54% prefill', state: 'hot', load: 0.54 }),
          hbm2: hbm2B(['S0', 'S1', 'Q1', 'T2'], {
            cells: { '2-3': 'hot' },
            marks: [mark(2, 'recomputed!', 'red', 'bottom')],
          }),
          info: info('Naive round-robin across 2 GPU replicas', [
            '! Turn 1 warmed GPU 1; Turn 2 routed to cold GPU 2',
            '! Both GPUs duplicate overlapping prefixes (76 GiB total)',
            '! Prefix hit rate plunges 94 → 48% | TTFT 65 → 490 ms',
          ]),
        },
        {
          req: req(),
          toRouter: toRouter(),
          toGpu1: toGpu1B({ label: '50%', tone: 'amber' }),
          toGpu2: toGpu2B({ label: '50%', tone: 'red' }),
        },
        [
          { path: ['req', 'toRouter'], kind: 'query', rate: 2.8 },
          { paths: [['toGpu1'], ['toGpu2']], kind: 'fail', bounce: true, back: 'ack', rate: 2.8 },
        ],
      ),
    },
    {
      short: 'Prefix route',
      chapter: 'solution',
      title: 'Prefix-aware load balancing routes matching prompts to warm GPUs',
      body: [
        'Enable <span class="term">prefix-aware load balancing</span> on the router (like <code>sgl-router</code>’s shadow radix tree or leading-token prefix hashing).',
        'The router checks <code>Prefix Tree</code> to pick the GPU with the longest matching prefix, bounded by a queue-depth guard. Hits recover to 95%, TTFT drops to 62 ms, and prefill falls to 11%.',
      ],
      callout: {
        kind: 'tip',
        text: 'If one hot prompt dominates, routers fall back to the least-loaded GPU once queue imbalance crosses a threshold.',
      },
      changes: [
        '+ Prefix Tree (shadow radix on router)',
        '~ LLM Router switches from round-robin to prefix-aware routing',
        '~ TTFT latency 490 → 62 ms, GPU prefill load 54 → 11%, KV HBM used 76 → 38 GiB, Prefix hit rate 48 → 95%',
      ],
      metrics: {
        ttftMs: { v: 62, tone: 'good' },
        gpuPrefill: { v: 11, tone: 'good' },
        vramGb: { v: 38, tone: 'good' },
        prefixHit: { v: 95, tone: 'good' },
      },
      scene: scene(
        {
          shoppers: shoppersB({ tags: [tag('62 ms TTFT', 'green')] }),
          assistant: assistantB(),
          router: router({ sub: 'prefix-aware', tags: [tag('longest match', 'green')] }),
          routerTree: routerTree({ tags: [tag('load-guarded', 'teal')] }),
          gpu1Zone: gpu1ZoneB('19 GiB · T1 warm'),
          gpu1: gpu1B({ sub: '11% · 62 ms', load: 0.11 }),
          hbm1: hbm1B(['S0', 'S1', 'T1', 'Q3', 'Q5'], {
            marks: [mark(0, 'S0-S1 hits', 'green', 'top'), mark(2, 'T1 branches', 'teal', 'bottom')],
          }),
          gpu2Zone: gpu2ZoneB('19 GiB · T2 warm'),
          gpu2: gpu2B({ sub: '11% · 62 ms', load: 0.11 }),
          hbm2: hbm2B(['S0', 'S1', 'Q1', 'T2', 'T4'], {
            marks: [mark(0, 'S0-S1 hits', 'green', 'top'), mark(3, 'T2 branch', 'teal', 'bottom')],
          }),
          info: info('Cache-aware routing (approximate radix tree)', [
            '+ Router matches leading prefix against shadow tree',
            '+ Routes S0..T1 turns → GPU 1, S0..T2 turns → GPU 2',
            '+ Queue-depth guard balances spikes without starving hits',
            '+ Prefix hit rate: 48 → 95% | TTFT: 490 → 62 ms',
          ]),
        },
        {
          req: req(),
          toRouter: toRouter(),
          treeLookup: treeLookup({ label: 'match', tone: 'teal' }),
          toGpu1: toGpu1B({ label: 'T1..', tone: 'green' }),
          toGpu2: toGpu2B({ label: 'T2..', tone: 'teal' }),
        },
        [
          { path: ['req', 'toRouter'], kind: 'query', rate: 2.8 },
          { path: ['treeLookup'], kind: 'meta', bounce: true, back: 'ack', rate: 2.2 },
          {
            paths: [
              { path: ['toGpu1'], weight: 0.55 },
              { path: ['toGpu2'], weight: 0.45 },
            ],
            pick: 'weights',
            kind: 'query',
            bounce: true,
            back: 'ack',
            rate: 2.8,
          },
        ],
      ),
    },
    {
      short: 'Prefix trap',
      chapter: 'tradeoff',
      title: 'Inserting a dynamic field at token 10 breaks the entire suffix',
      body: [
        'A deploy adds a timestamp (<code>ts=20:14:01Z</code>) and unsorted JSON tool keys at token 10. Because radix matching is exact from token 0, all 3,990 trailing tokens miss on every turn.',
        'Prefix hits plunge 95 → 0%, prefill hits 95%, TTFT spikes to 1,380 ms, and unshared branches fill 96 GiB.',
      ],
      callout: {
        kind: 'warn',
        text: 'Keep static rules and sorted tools at token 0; append timestamps, request IDs, and user context at the end.',
      },
      changes: [
        '~ AI Assistant injects timestamp at token 10',
        '~ HBM KV fills with unshared TS branches on both GPUs',
        '~ TTFT latency 62 → 1,380 ms, GPU prefill load 11 → 95%, KV HBM used 38 → 96 GiB, Prefix hit rate 95 → 0%',
      ],
      metrics: {
        ttftMs: { v: 1380, tone: 'bad' },
        gpuPrefill: { v: 95, tone: 'bad' },
        vramGb: { v: 96, tone: 'bad' },
        prefixHit: { v: 0, tone: 'bad' },
      },
      scene: scene(
        {
          shoppers: shoppersB({ tags: [tag('0% prefix hit!', 'red')] }),
          assistant: assistantB({ sub: '[ts]@10 + sys', state: 'hot' }),
          router: router({ sub: '0% tree match', state: 'hot' }),
          routerTree: routerTree({ tags: [tag('miss at tok 10', 'red')] }),
          gpu1Zone: gpu1ZoneB('48 GiB · unshared!'),
          gpu1: gpu1B({ sub: '95% · 1.38 s', state: 'hot', load: 0.95 }),
          hbm1: hbm1B(['TS', 'S0', 'S1', 'Q6'], {
            cells: { '0-3': 'hot' },
            marks: [mark(0, 'ts≠', 'red', 'bottom'), mark(1, 'suffix miss!', 'red', 'top')],
          }),
          gpu2Zone: gpu2ZoneB('48 GiB · unshared!'),
          gpu2: gpu2B({ sub: '95% · 1.38 s', state: 'hot', load: 0.95 }),
          hbm2: hbm2B(['TS', 'S0', 'S1', 'Q7'], {
            cells: { '0-3': 'hot' },
            marks: [mark(0, 'ts≠', 'red', 'bottom'), mark(1, 'suffix miss!', 'red', 'top')],
          }),
          info: info('Exact-prefix trap vs static-first ordering', [
            '! [tok 10: ts=20:14:01] [sys 4k] [tools] [q] → 0% hit',
            '! [tok 10: ts=20:14:02] [sys 4k] [tools] [q] → 0% hit',
            '+ Fix: [sys 4k] [sorted tools] [ts] [q]     → 95% hit',
          ]),
        },
        {
          req: req({ tone: 'red' }),
          toRouter: toRouter({ label: 'ts@10!', tone: 'red' }),
          treeLookup: treeLookup({ label: '', style: 'fail', tone: 'red' }),
          toGpu1: toGpu1B({ label: 'miss', tone: 'red' }),
          toGpu2: toGpu2B({ label: 'miss', tone: 'red' }),
        },
        [
          { path: ['req', 'toRouter'], kind: 'fail', rate: 3.0 },
          { path: ['treeLookup'], kind: 'fail', rate: 1.8 },
          { paths: [['toGpu1'], ['toGpu2']], kind: 'fail', bounce: true, back: 'fail', rate: 3.0 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Prefix caching turns prompt compute into HBM lookups',
      body: [
        '<ul class="takeaways"><li><b>Prefill vs decode:</b> prefill computes Key and Value tensors across the prompt once; decode generates tokens by attending to stored KV tensors in HBM.</li><li><b>PagedAttention (vLLM):</b> splits KV caches into 16-token blocks via block tables, cutting contiguous allocation waste from 60%+ down below 4%.</li><li><b>RadixAttention (SGLang):</b> indexes KV blocks in a compressed radix tree so concurrent shoppers and multi-turn chats reuse prefixes with zero recompute.</li><li><b>Leaf-first LRU eviction:</b> reference counts pin active trunks while cold leaf branches evict first as HBM fills.</li><li><b>Prefix-aware routing &amp; static-first prompts:</b> route matching prefixes to warm GPUs, and keep dynamic fields at the prompt tail so token 0 stays identical.</li></ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Distributed KV Pools, LMCache &amp; Disaggregated Serving</b>. What happens when 80 GiB of GPU HBM is still too small for all cached prefixes and long RAG contexts?',
      },
      changes: [
        '~ Timestamp moved after static prefix: [sys][tools][ts][q]',
        '~ TTFT latency 1,380 → 62 ms, GPU prefill load 95 → 11%, KV HBM used 96 → 38 GiB, Prefix hit rate 0 → 95%',
      ],
      metrics: {
        ttftMs: { v: 62, tone: 'good' },
        gpuPrefill: { v: 11, tone: 'good' },
        vramGb: { v: 38, tone: 'good' },
        prefixHit: { v: 95, tone: 'good' },
      },
      scene: settledScene,
    },
  ],
};
