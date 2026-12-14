// The Caching cheatsheet: 2026+ architecture cards, eviction/engine/HTTP/AI decision
// matrices, and verified Valkey 9.2.2, Redis 8.12.2, Dragonfly v2.2.0, Memcached 1.6.46
// & HTTP RFC defaults loaded from content/caching/facts/caching-2026.json.
// `npm run facts -- caching` checks every name and lesson link (`factNames` below).

const FACTS = 'content/caching/facts/caching-2026.json';

// A row is [groundTruthKeyOrNull, valueOrTitle, why, expectedScope?].
export const useCases = [
  {
    id: 'ecommerce-multi-tier',
    tone: 'teal',
    title: 'E-Commerce Multi-Tier L1 + L2 Stack',
    when: 'Product catalogs, pricing pages, session metadata and high-QPS API endpoints.',
    goal: 'Sub-millisecond hot reads, zero stampedes, bounded staleness and leak-free memory.',
    storage: [
      ['maxmemory-policy', 'Set an explicit eviction policy (allkeys-lru / allkeys-lfu)', 'Default noeviction refuses every new write once maxmemory fills; pick LRU/LFU or Redis 8 allkeys-lrm.', 'valkey-redis-config'],
      ['HEXPIRE', 'Pack small attributes with per-field HEXPIRE', 'Store per-field TTLs inside one compact hash instead of millions of separate string key headers.', 'cache-command'],
      ['BF.RESERVE', 'Guard missing-SKU lookups with Bloom + negative TTL', 'Stop random-ID bot penetration before it touches the origin database.', 'cache-command'],
    ],
    concurrency: [
      ['CLIENT TRACKING', 'RESP3 CLIENT TRACKING ON BCAST PREFIX', 'Push invalidations from Valkey/Redis over one socket to keep per-process W-TinyLFU/SIEVE L1s fresh.', 'cache-command'],
      ['DELEX', 'Atomic lock release via DELEX ... IFEQ token', 'Combine single-flight, XFetch or NX locks with atomic conditional deletion so stalled holders never drop another lock.', 'cache-command'],
      [null, 'Transactional Outbox / WAL CDC invalidation', 'Stream committed DB changes asynchronously to eliminate dual-write crash gaps, backed by a defensive TTL.'],
    ],
    safety: [
      ['stale-while-revalidate', 'Serve stale briefly during background refresh', 'Avoid 800-request rebuild queues on expiry; add ±10% TTL jitter on batch warms.', 'http-standard'],
      ['HOTKEYS', 'Detect hot keys safely without KEYS *', 'Use native HOTKEYS (Valkey 9.2 / Redis 8) or app L1 copies rather than blocking production with KEYS.', 'cache-command'],
      [null, 'Tight timeouts + circuit breaker', 'Fail cache reads in ~20–50 ms and degrade cleanly so slow cache networks never freeze app worker pools.'],
    ],
    watch: 'App-server singleflight only coalesces misses inside one process: 40 app servers still hit the DB 40 times without a shared lock or lease.',
    lessons: ['why-cache', 'expiry-invalidation', 'negative-caching-filters', 'stampedes', 'in-process-l1-l2', 'client-side-tracking', 'cdc-invalidation'],
  },
  {
    id: 'http-edge-cdn',
    tone: 'orange',
    title: 'Modern HTTP & Edge CDN Stack (RFC 9111–9875)',
    when: 'Public storefronts, static assets, API responses and global edge-accelerated web pages.',
    goal: 'High global PoP + Origin Shield hit rates, instant tag purges and zero query-param fragmentation.',
    storage: [
      ['CDN-Cache-Control', 'Split browser and edge TTLs (RFC 9213)', 'Cache aggressively on the CDN (e.g. max-age=3600) while keeping browser max-age=60 or no-cache.', 'http-standard'],
      ['Cache-Groups', 'Tag responses for group invalidation (RFC 9875)', 'Attach logical tags like "sale" or "cat-shoes" and purge batches via Cache-Group-Invalidation.', 'http-standard'],
      ['No-Vary-Search', 'Collapse tracking query parameters', 'Ignore utm_source, fbclid and parameter order so marketing links share one edge entry.', 'http-standard'],
    ],
    concurrency: [
      ['stale-if-error', 'Shield origin outages at the edge (RFC 5861)', 'Continue serving cached responses during 5xx origin spikes while collapsed forwarding deduplicates misses.', 'http-standard'],
      ['If-None-Match', 'Conditional revalidation via ETag → 304', 'Verify freshness cheaply without re-sending multi-kilobyte JSON/HTML payloads.', 'http-standard'],
      ['immutable', 'Content-addressed hashed bundles (RFC 8246)', 'Serve app.<hash>.js with max-age=31536000, immutable while keeping HTML documents short-lived.', 'http-standard'],
    ],
    safety: [
      ['Cache-Status', 'Debug every tier with RFC 9211 Cache-Status', 'Inspect standardized hit/miss/fwd/ttl parameters instead of proprietary X-Cache headers.', 'http-standard'],
      ['Vary', 'Guard secondary keys (avoid Vary: User-Agent)', 'Never rely on URL extensions alone for caching; mark private endpoints Cache-Control: private, no-store.', 'http-standard'],
      [null, 'Strip unkeyed forwarding headers at the edge', 'Block Web Cache Poisoning (X-Forwarded-Host) and normalize paths to stop Web Cache Deception.'],
    ],
    watch: 'Sending Cache-Control: no-cache still lets caches store the response—it only requires revalidation. Use no-store for secrets or PII.',
    lessons: ['http-caching-rfc9111', 'modern-cdn-standards', 'cdn-topology-shielding', 'content-addressed-caching', 'cache-security'],
  },
  {
    id: 'distributed-cluster',
    tone: 'violet',
    title: 'High-Throughput Distributed Cache Cluster',
    when: 'Multi-hundred-gigabyte working sets exceeding one server RAM or single-core RPS limits.',
    goal: 'Predictable sharding, smooth resharding, non-blocking snapshots and cost-capped capacity.',
    storage: [
      ['CLUSTER MIGRATESLOTS', '16384 fixed slots + atomic migration (Valkey 9)', 'Hash keys cleanly with CRC16 mod 16384 and stream whole slots atomically without hot-key stalls.', 'cache-command'],
      ['ext_item_size', 'NVMe flash tiering (Memcached extstore / Garnet)', 'Keep key indexes and hot items in RAM while spilling multi-terabyte cold values to fast NVMe SSD.', 'memcached-setting'],
      ['slab_automove', 'Rebalance Memcached slabs; watch jemalloc frag', 'Enable slab_automove in Memcached or activedefrag in Valkey/Redis when object sizes shift.', 'memcached-setting'],
    ],
    concurrency: [
      ['io-threads', 'Match engine architecture to hardware cores', 'Tune io-threads on Valkey/Redis, use Memcached worker threads or pick shared-nothing Dragonfly/Garnet.', 'valkey-redis-config'],
      ['mg', 'Pipelined Memcached Meta Protocol (mg / ms / md)', 'Carry TTL, CAS, stale hints and hit flags in compact single-round-trip meta commands.', 'memcached-meta'],
      ['forkless-policy', 'Avoid copy-on-write fork() OOM kills', 'Use Valkey 9.2 forkless snapshots or keep ≥ 50% RAM headroom during BGSAVE/full replica syncs.', 'valkey-config'],
    ],
    safety: [
      [null, 'Plot Miss Ratio Curves (MRCs) before sizing', 'Size RAM past the sharp LRU working-set cliff; avoid spending on flat diminishing-returns plateaus.'],
      ['replica-read-only', 'Replicas + Sentinel/Cluster failover', 'Replicate shards to prevent cold-restart database storms, remembering async replicas can drop latest writes.', 'valkey-redis-config'],
      [null, 'Split hot keys or layer L1 copies', 'Addressed hot keys overload a single shard regardless of node count; use key#1..#N copies or app L1.'],
    ],
    watch: 'Adding nodes to a naive hash(key) mod N cluster moves ~N/(N+1) of all keys at once; only rings, vnodes or fixed hash slots bound resharding misses.',
    lessons: ['consistent-hashing', 'memory-layout-fragmentation', 'working-set-mrc', 'modern-cache-engines', 'dragonfly-architecture', 'replication-failover-tiering'],
  },
  {
    id: 'ai-llm-stack',
    tone: 'pink',
    title: 'AI, LLM & Agentic Caching Stack',
    when: 'Conversational shopping assistants, multi-turn tool-using agents and high-volume RAG.',
    goal: 'Slash Time-to-First-Token (TTFT), avoid redundant GPU prefill and keep tool outputs honest.',
    storage: [
      [null, 'PagedAttention + RadixAttention prefix trees', 'Index GPU HBM KV blocks by token prefix so system prompts, tool schemas and shared docs reuse instantly.'],
      [null, 'LMCache / Mooncake hierarchical KV pool', 'Offload evicted GPU KV blocks into pooled CPU DRAM and NVMe; disaggregate prefill from decode over RDMA.'],
      ['VSIM', 'Semantic vector cache with metadata pre-filters', 'Embed paraphrased FAQs into Vector Sets (VADD/VSIM) or FT.HYBRID with strict tenant/SKU filters.', 'cache-command'],
    ],
    concurrency: [
      [null, 'Static-first prompt ordering', 'Keep immutable system instructions, tool schemas and docs at token 0; place timestamps and user turns last.'],
      [null, 'Deterministic embedding & tool-result caches', 'Cache vector embeddings and read-only catalog tool calls by normalized args + version in Valkey/Redis L2.'],
      [null, 'Prefix-aware load balancing', 'Route requests sharing a long document or agent session prefix to the GPU replica holding those KV blocks.'],
    ],
    safety: [
      [null, 'Guard semantic thresholds strictly', 'Loose cosine distance turns "cancel order" into "track order"; enforce high similarity + intent check.'],
      [null, 'Never cache mutable checkout or stock mutations', 'Keep live inventory checks and payment state uncached or under tight CDC invalidation.'],
      [null, 'Audit KV reuse length threshold', 'Only fetch remote KV blocks from DRAM/NVMe when transfer latency beats local GPU prefill recompute.'],
    ],
    watch: 'Putting a dynamic timestamp or request UUID at the top of a system prompt invalidates 100% of downstream KV prefix cache blocks on every turn.',
    lessons: ['llm-kv-prefix-caching', 'distributed-kv-offloading', 'semantic-caching', 'agentic-rag-caching', 'design-ai-assistant-stack'],
  },
  {
    id: 'multi-region-geo',
    tone: 'blue',
    title: 'Multi-Region Geo & Database Query Caching',
    when: 'Global traffic across US/EU/AP continents and heavy SQL joins outgrowing OLTP CPU.',
    goal: 'Local ~15 ms reads, fast cross-region invalidations and zero cold-region failover meltdowns.',
    storage: [
      [null, 'Regional read-aside caches (no cross-ocean sync reads)', 'Serve reads locally in each region; fall back to local DB read replicas or regional origin stores.'],
      [null, 'Incremental SQL view caches (e.g. ReadySet)', 'Maintain exact precomputed join/aggregation results from DB WAL streams without coarse table purges.'],
      [null, 'Distinguish DB shared_buffers from API caches', 'Database buffer pools eliminate disk reads, not serialization, JSON assembly or join CPU cost.'],
    ],
    concurrency: [
      [null, 'Async cross-region invalidation bus', 'Publish Postgres Outbox/CDC keys across regions to delete or version-bump remote caches in ~200 ms.'],
      [null, 'Session read-your-own-write version tokens', 'Include monotonic LSN or short write-bypass tokens so regional users see their own edits right away.'],
      [null, 'Shadow warming for failover regions', 'Continuously warm hot keys in backup regions before DNS traffic shifts during an outage.'],
    ],
    safety: [
      [null, 'Gradual traffic shifting + origin load shedding', 'Never shift 100% of an offline region onto a cold neighboring cache in one step; shed excess misses.'],
      ['cluster-node-timeout', 'Bound cluster failure detection vs false failovers', 'Balance 15,000 ms default node-timeout against cross-AZ network jitter.', 'valkey-redis-config'],
      [null, 'Know when one warm Postgres index beats caching', 'Skip external caches for uniform keys, counters, ledgers or 0.4 ms indexed buffer-pool lookups.'],
    ],
    watch: 'Failing over a whole region onto an empty neighbor cache without pre-warming or rate limits turns a regional outage into a global avalanche.',
    lessons: ['db-internals-query-caching', 'multi-region-caching', 'failure-modes-resilience', 'design-ecommerce-platform', 'when-not-to-cache'],
  },
];

export const MATRICES = {
  eviction: [
    ['LRU (Doubly-linked list)', 'Pointer move under lock per hit', 'Vulnerable to scan pollution; high multi-core lock contention.'],
    ['W-TinyLFU (Caffeine / Otter)', 'Window + 4-bit Count-Min Sketch', 'Admits only if candidate frequency beats victim; strong scan resistance.'],
    ['S3-FIFO (SOSP ’23)', 'Small + Main + Ghost FIFO + 2-bit counter', 'Filters one-hit wonders early; lock-free hit path (~6× LRU scaling).'],
    ['SIEVE (NSDI ’24)', '1 FIFO queue + hand + 1 visited bit', 'Simpler than LRU; zero list move on hit (only sets 1 bit).'],
    ['LRM (Redis 8.6+ allkeys-lrm)', 'Timestamp updated on writes only', 'Evicts oldest written/modified entries regardless of read frequency.'],
  ],
  engines: [
    ['Valkey 9.2.2 (BSD-3)', 'Linux Foundation open source', 'Forkless snapshots, B+Tree ZSETs, Path Hash, atomic slot migration, HOTKEYS GET.'],
    ['Redis 8.12.2 (AGPLv3 / RSALv2 / SSPLv1)', 'Tri-licensed core + stack modules', 'Built-in JSON, Search/FT.HYBRID, Vector Sets (VADD/VSIM), Bloom, allkeys-lrm.'],
    ['Memcached 1.6.46 (BSD-3)', 'Multi-threaded pure slab cache', 'Meta protocol (mg/ms/md), extstore NVMe flash tiering, optional Lua --enable-proxy.'],
    ['Dragonfly v2.2.0 (BSL 1.1 / DSAL)', 'Shared-nothing io_uring proactors', 'Dash tables (74.8 B/key), startup cache_mode 2Q, VLL, forkless .dfs, tiered_prefix, dual RESP+MC.'],
    ['Garnet (MIT)', 'Microsoft .NET / Tsavorite engine', 'Lock-free epoch concurrency with integrated RAM + SSD storage tiers.'],
  ],
  http: [
    ['Cache-Control (RFC 9111)', 'Shared + browser baseline', 'max-age, s-maxage, private, no-cache (revalidate), no-store (never store).'],
    ['CDN-Cache-Control (RFC 9213)', 'Edge-only TTL & SWR policy', 'Decouples CDN freshness from browser TTLs without header conflicts.'],
    ['Cache-Status (RFC 9211)', 'Standardized cache debugging', 'Structured hit, miss, ttl, fwd=miss, fwd-status fields across proxies.'],
    ['Cache-Groups (RFC 9875)', 'Tag-based HTTP invalidation', 'Cache-Groups: "sale" + Cache-Group-Invalidation: "sale" on unsafe writes.'],
    ['No-Vary-Search (httpbis)', 'Query-string key normalization', 'Drops tracking parameters (utm_source, fbclid) or reordered query keys.'],
  ],
  ai: [
    ['KV Prefix Cache (RadixAttention)', 'GPU HBM block tree', 'Exact token-prefix reuse for system prompts, tool schemas and multi-turn history.'],
    ['Distributed KV Pool (LMCache / Mooncake)', 'DRAM / NVMe / RDMA pool', 'Offloads cold KV blocks past HBM limits and disaggregates prefill from decode.'],
    ['Semantic Cache (Vector Sets / HNSW)', 'Embedding distance search', 'Serves paraphrased FAQs fast; requires tenant pre-filters and strict thresholds.'],
    ['Tool & Embedding Cache (Valkey L2)', 'Deterministic hash key-value', 'Eliminates repeated embeddings and read-only tool calls inside agent loops.'],
  ],
};

// Verified names and defaults from caching-2026.json: [key, scope, decides].
export const reference = [
  {
    title: 'Valkey 9.2.2 & Redis 8.12.2 Memory, Eviction & Tracking Defaults',
    rows: [
      ['maxmemory', 'valkey-redis-config', 'Byte limit before eviction policy fires (0 = unlimited RAM).'],
      ['maxmemory-policy', 'valkey-redis-config', 'Default noeviction returns OOM errors on writes; set allkeys-lru/lfu/lrm for caches.'],
      ['maxmemory-samples', 'valkey-redis-config', 'Random candidate keys sampled per approximated LRU/LFU eviction step.'],
      ['hz', 'valkey-redis-config', 'Background event loop ticks/sec controlling active expired-key sweeps.'],
      ['activedefrag', 'valkey-redis-config', 'Online jemalloc defragmentation when mem_fragmentation_ratio climbs.'],
      ['io-threads', 'valkey-redis-config', 'Socket I/O worker thread count (1 = single main thread I/O).'],
      ['tracking-table-max-keys', 'valkey-redis-config', 'Server memory cap for default per-client RESP3 key tracking before eviction.'],
      ['hash-max-listpack-entries', 'valkey-redis-config', 'Max fields before a compact listpack hash converts to a hashtable.'],
      ['cluster-node-timeout', 'valkey-redis-config', 'Milliseconds unreachable before cluster marks a node failing.'],
      ['replica-read-only', 'valkey-redis-config', 'Reject writes on replicas by default to avoid diverging state.'],
    ],
  },
  {
    title: '2026 Commands, Valkey 9 Extensions & Memcached 1.6.46 Settings',
    rows: [
      ['HEXPIRE', 'cache-command', 'Set independent TTL in seconds on individual fields inside a hash.'],
      ['DELEX', 'cache-command', 'Delete string key conditionally (IFEQ/IFNE) without Lua scripts.'],
      ['CLIENT TRACKING', 'cache-command', 'Server-assisted invalidation pushes over RESP3 (default or BCAST mode).'],
      ['HOTKEYS', 'cache-command', 'Live hot-key profiling (GET/RESET in Valkey 9.2; START/STOP/GET in Redis 8).'],
      ['CLUSTER MIGRATESLOTS', 'cache-command', 'Valkey 9.0 atomic slot migration across cluster shards.'],
      ['VADD', 'cache-command', 'Insert vectors into Redis 8 native Vector Sets for semantic similarity.'],
      ['maxbytes', 'memcached-setting', 'Total RAM allocated to slab classes (-m flag; 64 MiB default).'],
      ['slab_automove', 'memcached-setting', 'Automatically reassigns slab pages across size classes as item sizes shift.'],
      ['ext_item_size', 'memcached-setting', 'Minimum item size eligible for Memcached extstore NVMe flash spilling.'],
      ['mg', 'memcached-meta', 'Memcached meta-get command carrying TTL, CAS and hit flags in one line.'],
    ],
  },
  {
    title: 'HTTP & Edge Caching Standards (RFC 9111 / 9211 / 9213 / 9875)',
    rows: [
      ['Cache-Control', 'http-standard', 'Primary freshness and storage rules for browsers and CDNs.'],
      ['CDN-Cache-Control', 'http-standard', 'Targeted directives interpreted by shared CDN edges only.'],
      ['Cache-Status', 'http-standard', 'Uniform hit/miss/ttl debugging across multi-tier proxy hops.'],
      ['Cache-Groups', 'http-standard', 'Associates HTTP responses with opaque logical invalidation groups.'],
      ['Cache-Group-Invalidation', 'http-standard', 'Purges all stored entries belonging to named cache groups.'],
      ['No-Vary-Search', 'http-standard', 'Excludes tracking query params or key reordering from cache keys.'],
      ['stale-while-revalidate', 'http-standard', 'Serves stale HTTP responses while fetching a fresh copy asynchronously.'],
      ['stale-if-error', 'http-standard', 'Serves stale HTTP responses when origin fails with 5xx errors.'],
    ],
  },
  {
    title: 'Dragonfly v2.2.0 Startup Flags & Runtime Configs',
    rows: [
      ['cache_mode', 'dragonfly-flag', 'false = store/noeviction; set true at startup for bucket-local 2Q eviction.'],
      ['proactor_threads', 'dragonfly-flag', '0 = auto-size shared-nothing io_uring worker threads to host CPU cores.'],
      ['tiered_prefix', 'dragonfly-flag', 'SSD path prefix enabling io_uring O_DIRECT string offloading (empty = off).'],
      ['memcached_port', 'dragonfly-flag', '0 = off; set 11211 to serve Memcached clients over the same Dash keyspace.'],
      ['cluster_mode', 'dragonfly-flag', '"" standalone, "emulated" 1-node slots, or "yes" clustered sharding.'],
      ['tiered_min_value_size', 'dragonfly-config', '64 B minimum string size eligible for NVMe flash spilling.'],
      ['tiered_offload_threshold', 'dragonfly-config', '0.5 free/max memory ratio below which background offloading activates.'],
      ['rss_oom_deny_ratio', 'dragonfly-config', '1.25 max RSS-to-maxmemory cap before DENYOOM writes reject.'],
      ['replica_partial_sync', 'dragonfly-config', 'true allows parallel multi-stream partial resynchronization on reconnect.'],
      ['pipeline_squash', 'dragonfly-config', '1 squashes pipelined hops to trim cross-shard fiber dispatch cost.'],
    ],
  },
];

const LAB = [
  ['Start local Valkey 9.2.2, Redis 8.12.2, Dragonfly v2.2.0 & Memcached 1.6.46 lab', 'docker compose -f content/caching/lab/docker-compose.yml up -d --wait'],
  ['Run live RESP3, HEXPIRE, DELEX, Dragonfly Dash/MC & eviction/MRC/Bloom checks', 'node content/caching/lab/run-experiments.mjs'],
  ['Run pure deterministic Node simulations without Docker', 'node content/caching/lab/run-experiments.mjs --sim-only'],
  ['Rebuild ground-truth JSON from live containers & verify', 'node content/caching/facts/dump-facts.mjs && npm run facts -- caching'],
  ['Stop and remove private lab containers and network', 'docker compose -f content/caching/lab/docker-compose.yml down -v'],
];

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function settingRow(names, [key, value, why]) {
  if (!key) return `<li class="set set--advice"><div class="set__head"><b>${esc(value)}</b></div><p>${esc(why)}</p></li>`;
  const entry = names?.[key];
  const badge = entry?.default ? `<span class="set__def" title="Verified default / behavior">${esc(entry.default)}</span>` : '';
  return `<li class="set"><div class="set__head"><code>${esc(key)}</code><span class="set__eq">→</span><b>${esc(value)}</b>${badge}</div><p>${esc(why)}</p></li>`;
}

const column = (names, title, rows) =>
  `<section class="uc__col"><h3>${esc(title)}</h3><ul>${rows.map((r) => settingRow(names, r)).join('')}</ul></section>`;

export async function render(host, ctx) {
  const findLesson = (id) => ctx.lessons.find((l) => l.id === id);
  host.innerHTML = '<section class="hero"><div class="eyebrow">Cheatsheet</div><h1>Caching architectures for 2026 and beyond</h1><p>Loading verified caching reference data…</p></section>';
  let names = null;
  let version = 'Valkey 9.2.2 · Redis 8.12.2 · Dragonfly v2.2.0 · Memcached 1.6.46 · HTTP RFCs';
  try {
    const data = await (await (ctx.fetch ?? fetch)(FACTS)).json();
    names = data.names;
    version = data.version ?? version;
  } catch {}

  const lessonPill = (id) => {
    const l = findLesson(id);
    if (!l) return '';
    return l.planned
      ? `<span class="tag" title="Planned lesson">${esc(l.title)} · soon</span>`
      : `<a href="#/caching/${esc(id)}/1">${esc(l.title)}</a>`;
  };

  host.innerHTML = `
    <section class="hero cheat__hero">
      <div class="eyebrow">Cheatsheet</div>
      <h1>Caching architectures for 2026 and beyond</h1>
      <p>Pick the stack matching your workload. Each card pairs storage layout, concurrency invalidation and operational guardrails with verified defaults (${esc(version)}).</p>
      <nav class="cheat__toc">${useCases.map((u) => `<a class="chapter tone-${u.tone}" href="#/caching/cheatsheet/${u.id}">${esc(u.title)}</a>`).join('')}<button class="tool cheat__print" type="button" onclick="print()">Print</button></nav>
      ${names ? '' : '<p class="cheat__warn">The ground-truth JSON could not be loaded, so verified badges are hidden.</p>'}
    </section>

    ${useCases
      .map(
        (u) => `
      <article class="card uc" id="cheatsheet-${u.id}">
        <header class="uc__head">
          <span class="uc__mark tone-${u.tone}"></span>
          <div><h2>${esc(u.title)}</h2><p class="uc__when">${esc(u.when)}</p></div>
        </header>
        <p class="uc__goal"><b>Goal.</b> ${esc(u.goal)}</p>
        <div class="uc__cols">
          ${column(names, 'Storage & Keying', u.storage)}
          ${column(names, 'Invalidation & Coherence', u.concurrency)}
          ${column(names, 'Safety & Operations', u.safety)}
        </div>
        <p class="uc__watch"><b>Watch out.</b> ${esc(u.watch)}</p>
        <p class="uc__lessons"><span class="eyebrow">Lessons</span>${u.lessons.map(lessonPill).join('')}</p>
      </article>`,
      )
      .join('')}

    <section class="cheat__section">
      <h2>Decision matrices</h2>
      <p class="cheat__lead">Quick comparisons for eviction policies, 2026 cache engines, HTTP edge RFCs and AI/LLM cache layers.</p>
      <div class="cheat__grid2" style="margin-bottom: 14px;">
        <figure class="card cheat__table">
          <figcaption>Eviction algorithms (2026)</figcaption>
          <table>
            <thead><tr><th>Policy</th><th>Hit-path work</th><th>Trade-off</th></tr></thead>
            <tbody>${MATRICES.eviction.map(([a, b, c]) => `<tr><td><b>${esc(a)}</b></td><td>${esc(b)}</td><td>${esc(c)}</td></tr>`).join('')}</tbody>
          </table>
        </figure>
        <figure class="card cheat__table">
          <figcaption>2026 in-memory engine picker</figcaption>
          <table>
            <thead><tr><th>Engine &amp; License</th><th>Architecture</th><th>Best fit</th></tr></thead>
            <tbody>${MATRICES.engines.map(([a, b, c]) => `<tr><td><b>${esc(a)}</b></td><td>${esc(b)}</td><td>${esc(c)}</td></tr>`).join('')}</tbody>
          </table>
        </figure>
      </div>
      <div class="cheat__grid2">
        <figure class="card cheat__table">
          <figcaption>HTTP &amp; CDN RFC standards</figcaption>
          <table>
            <thead><tr><th>Header / Spec</th><th>Scope</th><th>Role</th></tr></thead>
            <tbody>${MATRICES.http.map(([a, b, c]) => `<tr><td><b>${esc(a)}</b></td><td>${esc(b)}</td><td>${esc(c)}</td></tr>`).join('')}</tbody>
          </table>
        </figure>
        <figure class="card cheat__table">
          <figcaption>AI &amp; LLM cache layers</figcaption>
          <table>
            <thead><tr><th>Layer</th><th>Storage</th><th>What it skips</th></tr></thead>
            <tbody>${MATRICES.ai.map(([a, b, c]) => `<tr><td><b>${esc(a)}</b></td><td>${esc(b)}</td><td>${esc(c)}</td></tr>`).join('')}</tbody>
          </table>
        </figure>
      </div>
    </section>

    <section class="cheat__section">
      <h2>Verified settings, commands and HTTP headers</h2>
      <p class="cheat__lead">${esc(version)}. Every parameter, command and RFC header below is checked against <code>content/caching/facts/caching-2026.json</code>.</p>
      <div class="cheat__grid2">
        ${reference
          .map(
            (group) => `<div class="card cheat__table cheat__ref"><table>
              <thead><tr><th>${esc(group.title)}</th><th>Default / Verified note</th><th>Purpose</th></tr></thead>
              <tbody>${group.rows.map(([name, , what]) => `<tr><td><code>${esc(name)}</code></td><td class="cheat__def">${esc(names?.[name]?.default ?? 'verified')}</td><td>${esc(what)}</td></tr>`).join('')}</tbody>
            </table></div>`,
          )
          .join('')}
      </div>
    </section>

    <section class="cheat__section">
      <h2>Try it locally</h2>
      <p class="cheat__lead">Run live RESP3 client tracking, HEXPIRE, DELEX, Memcached meta commands and deterministic eviction/MRC/Bloom simulations with the lab in <code>content/caching/lab/</code>.</p>
      <div class="card cheat__lab">${LAB.map(([what, cmd]) => `<div><span>${esc(what)}</span><pre>${esc(cmd)}</pre></div>`).join('')}</div>
    </section>`;
}

/** Entries for the search box: the page, and one per architecture card. */
export function search() {
  return [
    { title: 'Cheatsheet: Caching architectures & defaults', text: 'caching valkey 9 redis 8 memcached 1.6 dragonfly garnet w-tinylfu s3-fifo sieve rfc 9111 9211 9213 9875 radixattention lmcache mooncake' },
    ...useCases.map((u) => ({
      title: u.title,
      text: `${u.title} ${u.when} ${[...u.storage, ...u.concurrency, ...u.safety].map((r) => `${r[0] ?? ''} ${r[1]}`).join(' ')}`,
      anchor: u.id,
    })),
  ];
}

/**
 * Names this page shows, for `npm run facts -- caching`. Every parameter, command and header
 * must exist in `content/caching/facts/caching-2026.json`, and every lesson link must name a lesson.
 */
export function factNames({ truth, lessons }) {
  const out = [];
  const check = (name, expectedScope, where) => {
    const entry = truth[name];
    if (!entry) out.push([name, where]);
    else if (expectedScope && entry.scope !== expectedScope) out.push([`${name} (expected ${expectedScope}, got ${entry.scope})`, where]);
    else out.push([name, where]);
  };
  for (const u of useCases) {
    for (const col of ['storage', 'concurrency', 'safety']) {
      for (const [name, , , scope] of u[col]) if (name) check(name, scope ?? null, u.id);
    }
    for (const id of u.lessons) if (!lessons.some((l) => l.id === id)) out.push([`lesson ${id}`, u.id]);
  }
  for (const group of reference) for (const [name, scope] of group.rows) check(name, scope, 'reference');
  return out;
}
