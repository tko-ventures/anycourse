// Caching, from basic cache-aside and TTL invalidation to modern 2026+ eviction
// algorithms (W-TinyLFU, S3-FIFO, SIEVE, LRM), Valkey 9, Redis 8, Memcached 1.6,
// Dragonfly, Garnet, RESP3 client-side tracking, CDC invalidation, RFC 9111/9211/9213/9875
// HTTP & CDN standards, LLM KV/prefix/semantic/RAG caching, security, and whole systems:
// 9 modules, 30 lessons + Cheatsheet + Glossary + Ground Truth + Lab.
// Everything about the subject lives in this folder: lessons/<id>.js, pages/*.js,
// facts/*, and lab/*.

export const meta = {
  id: 'caching', // the folder's name and the URL (#/caching); keep it stable once published (it keys saved progress)
  title: 'Caching',
  level: 'beginner', // where the subject starts: beginner, intermediate or advanced
  tone: 'teal', // slate blue green amber red violet teal orange pink
  blurb: 'Cache-aside, invalidation & negative filters; W-TinyLFU, S3-FIFO, SIEVE & memory layout; Valkey 9, Redis 8, Memcached 1.6, Dragonfly & Garnet; L1/L2, RESP3 tracking & CDC; RFC 9111/9211/9213/9875 HTTP & CDN caching; LLM KV/prefix, semantic & RAG caches; security and resilience.',
  logo: `<svg class="logo" width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
  <rect x="4" y="5" width="24" height="6" rx="2" fill="var(--teal-f)" stroke="currentColor" stroke-width="1.8"/>
  <rect x="4" y="13" width="24" height="6" rx="2" fill="var(--teal-f)" stroke="currentColor" stroke-width="1.8"/>
  <rect x="4" y="21" width="24" height="6" rx="2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-dasharray="3 2"/>
  <path d="M18 3l-5 8h4l-2 7 6-9h-4z" fill="var(--accent)"/>
</svg>`,
  banner: { lesson: 'stampedes', step: 5 },
};

// Modules, in the order a learner should take them. Lesson, module and page ids are
// unique within this subject (they are URLs: #/caching/<lesson>/<step>, #/caching/<page>).
export const modules = [
  {
    id: 'first-cache',
    title: 'Foundations & Patterns',
    tone: 'teal',
    blurb: 'Why caches help, how copies stay fresh, read/write patterns, and stopping missing-key probes.',
    lessons: [
      { id: 'why-cache', title: 'Why Cache' },
      { id: 'expiry-invalidation', title: 'Expiry & Invalidation' },
      { id: 'caching-patterns', title: 'Read-Through, Write-Behind & Refresh-Ahead', planned: true },
      { id: 'negative-caching-filters', title: 'Penetration, Negative Caching & Bloom Filters', planned: true },
    ],
  },
  {
    id: 'eviction-memory',
    title: 'Modern Eviction & Memory',
    tone: 'blue',
    blurb: 'Beyond LRU with W-TinyLFU, S3-FIFO, SIEVE and LRM, memory layout, HEXPIRE, and Miss Ratio Curves.',
    lessons: [
      { id: 'eviction-algorithms', title: 'Beyond LRU: W-TinyLFU, S3-FIFO, SIEVE & LRM', planned: true },
      { id: 'memory-layout-fragmentation', title: 'Memory Layout, Slabs, Fragmentation & HEXPIRE', planned: true },
      { id: 'working-set-mrc', title: 'Working Set Sizing, Cache Cliffs & Miss Ratio Curves', planned: true },
    ],
  },
  {
    id: 'distributed',
    title: 'Distributed Caches & Engines',
    tone: 'violet',
    blurb: 'Sharding keys across servers, taming stampedes and hot keys, 2026 engines, replication and NVMe tiering.',
    lessons: [
      { id: 'consistent-hashing', title: 'Consistent Hashing' },
      { id: 'stampedes', title: 'Stampedes & Hot Keys' },
      { id: 'modern-cache-engines', title: '2026 Engines: Valkey, Redis 8, Memcached, Dragonfly & Garnet', planned: true },
      { id: 'replication-failover-tiering', title: 'Replication, Failover, Forkless Sync & NVMe Tiering', planned: true },
    ],
  },
  {
    id: 'multi-tier',
    title: 'Multi-Tier & Client-Side Caching',
    tone: 'green',
    blurb: 'Combining in-process L1 caches with L2 stores, RESP3 server-assisted tracking, and CDC invalidation.',
    lessons: [
      { id: 'in-process-l1-l2', title: 'Multi-Tier L1 + L2 (HybridCache, Caffeine & Moka)', planned: true },
      { id: 'client-side-tracking', title: 'RESP3 Client-Side Caching (CLIENT TRACKING & BCAST)', planned: true },
      { id: 'cdc-invalidation', title: 'Event-Driven Invalidation with CDC, Outbox & Leases', planned: true },
    ],
  },
  {
    id: 'http-edge',
    title: 'HTTP, Edge & CDN Caching',
    tone: 'orange',
    blurb: 'Modern web caching from RFC 9111 to CDN-Cache-Control, Cache-Status, Cache-Groups, No-Vary-Search, and Origin Shield.',
    lessons: [
      { id: 'http-caching-rfc9111', title: 'HTTP Caching (RFC 9111): Freshness, Validation & Vary', planned: true },
      { id: 'modern-cdn-standards', title: 'Modern Edge Standards: Targeted Control, Cache-Groups & No-Vary-Search', planned: true },
      { id: 'cdn-topology-shielding', title: 'CDN Topology: PoPs, Origin Shield & Collapsed Forwarding', planned: true },
    ],
  },
  {
    id: 'db-geo',
    title: 'Database, Geo & Artifact Caching',
    tone: 'slate',
    blurb: 'Buffer pools vs incremental SQL caches, multi-region invalidation buses, and immutable content-addressed artifacts.',
    lessons: [
      { id: 'db-internals-query-caching', title: 'DB Buffer Pools, OS Page Cache & Incremental SQL Caches', planned: true },
      { id: 'multi-region-caching', title: 'Multi-Region Caching, Invalidation Buses & Failover', planned: true },
      { id: 'content-addressed-caching', title: 'Content-Addressed & Immutable Artifact Caching', planned: true },
    ],
  },
  {
    id: 'ai-caching',
    title: 'AI, LLM & Agentic Caching',
    tone: 'pink',
    blurb: 'KV prefix trees (RadixAttention), distributed KV offloading (LMCache & Mooncake), semantic vector caching, and RAG/agent caching.',
    lessons: [
      { id: 'llm-kv-prefix-caching', title: 'LLM KV Cache & Prefix Caching (RadixAttention)', planned: true },
      { id: 'distributed-kv-offloading', title: 'Distributed KV Pools, LMCache & Disaggregated Serving', planned: true },
      { id: 'semantic-caching', title: 'Semantic Caching with Embeddings & Vector Search', planned: true },
      { id: 'agentic-rag-caching', title: 'Caching for RAG Pipelines & Multi-Step AI Agents', planned: true },
    ],
  },
  {
    id: 'security-ops',
    title: 'Security, Observability & Resilience',
    tone: 'amber',
    blurb: 'Stopping cache poisoning and cache deception, safe hot-key detection and warming, and surviving cache avalanches.',
    lessons: [
      { id: 'cache-security', title: 'Web Cache Poisoning, Cache Deception & Tenant Isolation', planned: true },
      { id: 'observability-sizing-ops', title: 'Observability, Hot-Key Detection & Safe Warming', planned: true },
      { id: 'failure-modes-resilience', title: 'Cache Avalanches, Circuit Breakers & Origin Protection', planned: true },
    ],
  },
  {
    id: 'systems',
    title: 'Whole Systems',
    tone: 'red',
    blurb: 'End-to-end 2026 architectures for global e-commerce and AI assistants, plus knowing when not to cache.',
    lessons: [
      { id: 'design-ecommerce-platform', title: 'Whole System: Global E-Commerce Caching Stack', planned: true },
      { id: 'design-ai-assistant-stack', title: 'Whole System: Production AI Assistant Caching Stack', planned: true },
      { id: 'when-not-to-cache', title: 'When Not to Cache', planned: true },
    ],
  },
];

/** Extra pages of this subject, in the top bar and on its map: #/caching/<id>. */
export const pages = [
  {
    id: 'cheatsheet',
    title: 'Cheatsheet',
    icon: 'table',
    blurb: '2026+ caching stacks, eviction/engine/HTTP/AI decision matrices, and verified Valkey 9.2.2, Redis 8.12.2 & Memcached 1.6.46 defaults.',
    nav: true,
    card: true,
    load: () => import('./pages/cheatsheet.js'),
  },
  { builtin: 'glossary' },
];

/** Packet kinds this subject adds to (or relabels in) engine/kinds.js. */
export const kinds = {
  inval: { shape: 'diamond', tone: 'amber', label: 'invalidation' },
  cdc: { shape: 'sq', tone: 'pink', label: 'CDC / change event' },
  kv: { shape: 'big', tone: 'violet', label: 'KV tensor / vector' },
  http: { shape: 'sq', tone: 'teal', label: 'HTTP / CDN response' },
  filter: { shape: 'ring', tone: 'orange', label: 'probe / filter' },
};

/**
 * Ground truth for `npm run facts` and `npm run content`, dumped from live Valkey 9.2.2,
 * Redis 8.12.2, and Memcached 1.6.46 Docker containers plus HTTP caching RFCs
 * (content/caching/facts/dump-facts.mjs).
 */
export const facts = {
  source: 'facts/caching-2026.json',
  pattern: 'maxmemory(?:-[a-z-]+)?|allkeys-[a-z-]+|volatile-[a-z-]+|noeviction|activedefrag|active-defrag-[a-z-]+|io-threads|tracking-table-[a-z-]+|cluster-node-[a-z-]+|replica-read-only|hash-max-[a-z-]+|forkless-[a-z-]+|hotkeys-[a-z-]+|repl-compression|expired_keys|evicted_keys|keyspace_[a-z_]+|mem_fragmentation_ratio|mem_allocator|tracking_total_keys|slab_automove|growth_factor|ext_item_size|ext_max_frag|hash_algorithm|maxbytes|HEXPIRE|HTTL|DELEX|CLIENT TRACKING|HOTKEYS|ACL SETROLE|CLUSTER MIGRATESLOTS|PHSET|PHPATHSCAN|VADD|VSIM|FT\\.HYBRID|BF\\.(?:RESERVE|ADD|EXISTS)|CDN-Cache-Control|Cache-Control|Cache-Status|Cache-Groups|Cache-Group-Invalidation|No-Vary-Search|If-None-Match|stale-[a-z-]+|s-maxage|must-revalidate|no-store|no-cache',
  allow: [],
  ignore: '^(?:volatile-)$',
};

/** Canonical claims across lessons so verified facts cannot drift apart (npm run content). */
export const claims = [
  { id: 'default-eviction-policy', pattern: 'maxmemory-policy[^.\\n]{0,40}(?:default(?:s| is)?|:)\\s+(noeviction)\\b', value: 'noeviction' },
  { id: 'cluster-hash-slots', pattern: '(\\d+)\\s+(?:fixed\\s+)?hash\\s+slots', value: '16384' },
  { id: 'http-caching-rfc', pattern: 'HTTP\\s+Caching[^.\\n]{0,30}RFC\\s+(\\d+)', value: '9111' },
  { id: 'cache-status-rfc', pattern: 'Cache-Status[^.\\n]{0,30}RFC\\s+(\\d+)', value: '9211' },
  { id: 'cdn-cache-control-rfc', pattern: 'CDN-Cache-Control[^.\\n]{0,30}RFC\\s+(\\d+)', value: '9213' },
  { id: 'cache-groups-rfc', pattern: 'Cache-Groups[^.\\n]{0,30}RFC\\s+(\\d+)', value: '9875' },
];
