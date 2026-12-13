import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// The cast: Product page (reads) and Admin (writes/updates) on the left, Cache zone
// on the right showing how entries sit in physical memory, and a diagnostic panel below.
const app = (o = {}) => box(100, 130, 'Product page', { icon: 'service', tone: 'blue', sub: 'reads flags & prices', ...o });
const admin = (o = {}) => box(100, 265, 'Admin', { icon: 'gear', tone: 'amber', sub: 'updates catalog', ...o });
const cache = (sub, o = {}) => zone(525, 168, 450, 246, 'Cache', { tone: 'teal', sub, ...o });
const metaBox = (label, sub, o = {}) => box(525, 224, label, { icon: 'layers', tone: 'teal', sub, ...o });
const info = (title, lines, o = {}) => panel(525, 412, title, lines, { w: 400, ...o });

const readLink = (label = 'GET', o = {}) => link('app', 'cache', { label, fromSide: 'r', toSide: 'l', toShift: -38, labelAt: 0.45, ...o });
const writeLink = (label = 'SET', o = {}) => link('admin', 'cache', { label, fromSide: 'r', toSide: 'l', toShift: 42, labelAt: 0.45, ...o });

const readFlow = (rate = 2.2) => ({ path: ['read'], kind: 'query', bounce: true, back: 'ack', rate });
const writeFlow = (kind = 'record', rate = 0.9) => ({ path: ['write'], kind, rate });

const base = (sub, nodes, cacheOpts = {}) => ({
  app: app(),
  admin: admin(),
  cache: cache(sub, cacheOpts),
  ...nodes,
});

const packedScene = scene(
  base('Valkey 9 / Redis 8 · listpack', {
    hashLog: log(530, 128, 'prod:bucket:1', {
      slots: 6,
      to: 6,
      keys: ['p1', 's1', 'f1', 'p2', 's2', 'f2'],
      cells: { 1: 'dim', 4: 'dim' },
      marks: [mark(1, 'stock 60s', 'amber'), mark(0, 'price -1', 'teal', 'bottom')],
      offsets: false,
      tone: 'teal',
    }),
    layout: metaBox('listpack + HEXPIRE', '≤512 fields · ≤64 B values · 334 MiB', {
      icon: 'clock',
      tone: 'teal',
    }),
    info: info('Compact layout checklist', [
      '+ pack ≤ 512 related fields / hash',
      '+ keep field values ≤ 64 B (listpack)',
      '+ HEXPIRE sets per-field TTLs (+5 MiB)',
      '+ activedefrag / slab_automove guard RSS',
    ]),
  }),
  { read: readLink('HGET'), write: writeLink('HSET / HEXPIRE') },
  [readFlow(2.4), writeFlow('meta', 0.9)],
);

export default {
  id: 'memory-layout-fragmentation',
  title: 'Memory Layout, Slabs, Fragmentation & HEXPIRE',
  summary: 'Why tiny keys waste RAM, how slabs and jemalloc fragment, and how HEXPIRE packs hashes safely.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'payloadMb', label: 'Payload data', unit: 'MiB' },
    { key: 'usedRam', label: 'Resident RAM', unit: 'MiB', better: 'lower' },
    { key: 'fragRatio', label: 'Frag ratio', unit: '×', better: 'lower' },
    { key: 'keysCount', label: 'Top-level keys', better: 'lower' },
  ],
  legend: [
    ['query', 'read'],
    ['ack', 'response'],
    ['record', 'write / update'],
    ['meta', 'EXPIRE / HEXPIRE'],
  ],
  goals: [
    { text: 'Per-key memory overhead: why tiny keys waste several times their payload', step: 2 },
    { text: 'Memcached slab allocator classes and slab calcination', step: 3 },
    { text: 'External fragmentation in jemalloc and mem_fragmentation_ratio', step: 4 },
    { text: 'Hash packing into a compact listpack to strip per-key overhead', step: 6 },
    { text: 'Per-field expiration with HEXPIRE and HTTL inside compact hashes', step: 8 },
  ],
  quiz: [
    {
      q: 'Product page caches 10 million 20-byte flags (191 MiB raw payload) as separate Redis 8 string keys with TTLs, yet Resident RAM reaches 1,237 MiB. Which change cuts RAM the most while keeping all 10 million flags?',
      options: [
        'Enable activedefrag yes so jemalloc packs every 20-byte flag together',
        'Pack 100 flags per listpack hash within 512 fields and 64 B values',
        'Switch maxmemory-policy from noeviction to allkeys-lru eviction mode',
        'Raise hash-max-listpack-entries from 512 to 5,000 for string values',
      ],
      answer: 1,
      why: '<code>activedefrag</code> removes page holes between allocations, not per-key hash table and object metadata. Packing 100 flags into one <code>listpack</code> hash eliminates 99% of top-level keys and drops resident RAM nearly 4×.',
    },
    {
      q: 'Memcached 1.6 runs with <code>slab_automove</code> disabled. Product entries grow from 60 B (96 B Class 1 slots) to 130 B (152 B Class 3 slots). Soon Class 3 evicts hot items while Class 1 sits mostly empty. Why?',
      options: [
        'Class 1 automatically shrinks chunk_size down to 48 bytes on deletes',
        'Memcached refuses items larger than 96 bytes once Class 1 pages fill',
        'jemalloc pins old 4 KiB Class 1 allocations until activedefrag runs',
        'Pages assigned to Class 1 stay locked there without page reassignment',
      ],
      answer: 3,
      why: 'Without <code>slab_automove</code> (default <code>1</code> in Memcached 1.6.46), 1 MiB pages never move between slab classes once claimed. Empty Class 1 pages starve Class 3, causing slab calcination.',
    },
    {
      q: 'After Admin deletes 40% of variably sized keys in Valkey 9, <code>used_memory</code> drops to 640 MiB while <code>used_memory_rss</code> stays 1,152 MiB (<code>mem_fragmentation_ratio</code> = 1.80). What happened and how do you fix it online?',
      options: [
        'Surviving keys pin jemalloc pages; enable activedefrag to compact runs',
        'Expired keys stayed in memory; lower maxmemory-samples to clear them',
        'Slab calcination locked pages; set slab_automove to 1 in Valkey config',
        'jemalloc is leaking OS memory; raise hash-max-listpack-value above 64',
      ],
      answer: 0,
      why: 'Even one surviving key inside a 4 KiB OS page prevents jemalloc from returning that page to the kernel. Turning on <code>activedefrag</code> relocates scattered values into dense runs so empty pages can be freed.',
    },
    {
      q: 'Admin packs 500 product fields (20 B each) into one hash and uses <code>HEXPIRE</code> for 60 s on <code>stock</code> while <code>price</code> stays -1. Next week Admin adds a 90 B JSON badge to each hash, and RAM jumps. Why?',
      options: [
        'HEXPIRE cannot run on listpack hashes and switches every field to TTL 60',
        'Adding one 90-byte value lowers hash-max-listpack-entries from 512 to 64',
        'Crossing hash-max-listpack-value converted the hashes into hashtables',
        'Each 90-byte field forces Memcached to allocate a new 1 MiB slab page',
      ],
      answer: 2,
      why: 'The default <code>hash-max-listpack-value</code> is 64 bytes. One 90-byte field converts the entire hash from a packed <code>listpack</code> into a pointer-heavy <code>hashtable</code> that <code>HDEL</code> cannot shrink back.',
    },
  ],
  steps: [
    {
      short: 'Tiny keys',
      chapter: 'setup',
      title: 'Two million tiny product flags fit comfortably',
      body: [
        'Product page and Admin store 2 million 20-byte flags in a 1 GiB Redis 8 cache, each with a 60 s TTL.',
        'At 20 bytes each, raw payload is 38 MiB. At 122 B per key in Redis 8, 2 million keys take 233 MiB (245 MiB resident RAM, or RSS).',
      ],
      callout: { kind: 'tip', text: 'Per-key sizes are measured in Valkey 9.2.2, Redis 8.12.2, and Memcached 1.6.46 using 16-byte keys and 20-byte values, then scaled to 2M–10M keys.' },
      metrics: { payloadMb: 38, usedRam: 245, fragRatio: 1.05, keysCount: '2M' },
      scene: scene(
        base('Redis 8 · 1,024 MiB limit', {
          strKeys: log(530, 128, 'string keys', {
            slots: 6,
            to: 4,
            keys: ['p1', 's1', 'p2', 's2'],
            offsets: false,
            tone: 'teal',
          }),
          layout: metaBox('String key + TTL', 'fits 1,024 MiB cache easily', { tone: 'teal' }),
          info: info('2M individual keys (Redis 8)', [
            '  raw payload   38 MiB (20 B × 2M)',
            '  used_memory  233 MiB (122 B/key)',
            '  resident RSS 245 MiB (1.05×)',
            '# fits well inside 1,024 MiB cap',
          ]),
        }),
        { read: readLink('GET'), write: writeLink('SET EX 60') },
        [readFlow(), writeFlow()],
      ),
    },
    {
      short: '6× overhead',
      chapter: 'problem',
      title: 'Ten million tiny keys burn 6× more RAM than payload',
      body: [
        'Admin enables flags for all 10 million SKUs (191 MiB payload). On paper, 191 MiB fits five times inside 1 GiB.',
        'Instead, resident RAM jumps to 1,237 MiB (1,167 MiB <code>used_memory</code>). Each 20 B flag takes 122 B total in Redis 8, including ~86 B of <span class="term">memory overhead</span> (dict slot, <code>robj</code> header, TTL entry, and padding).',
      ],
      callout: { kind: 'warn', text: 'Valkey 9 embeds keys inside hash slots at 91 B/key (873 MiB for 10M). Dragonfly v2.2.0 Dash tables use 74.8 B/key (713 MiB for 10M).' },
      changes: ['~ Catalog flags grow 2M → 10M', '~ Payload data 38 → 191 MiB', '~ Resident RAM 245 → 1,237 MiB (> 1 GiB cap)', '~ Frag ratio 1.05 → 1.06×', '~ Top-level keys 2M → 10M'],
      metrics: { payloadMb: 191, usedRam: { v: 1237, tone: 'bad' }, fragRatio: 1.06, keysCount: '10M' },
      scene: scene(
        base('Redis 8 · over 1,024 MiB!', {
          strKeys: log(530, 128, 'string keys', {
            slots: 6,
            to: 6,
            keys: ['p1', 's1', 'p2', 's2', 'p3', 's3'],
            cells: { '0-5': 'hot' },
            offsets: false,
            tone: 'teal',
            badge: { text: '6.1× RAM', tone: 'red' },
          }),
          layout: metaBox('122 B per 20 B flag', 'dict + key + robj + expire + pad', {
            tone: 'red',
            tags: [tag('OOM / evicting', 'red')],
          }),
          info: info('10M individual keys (Redis 8)', [
            '  raw payload   191 MiB (20 B each)',
            '! used_memory 1,167 MiB (122 B/key)',
            '! resident RSS 1,237 MiB (> 1 GiB)',
            '# Valkey 9 saves pointers: 91 B/key',
          ]),
        }),
        { read: readLink('GET'), write: writeLink('SET EX 60') },
        [readFlow(2.8), writeFlow('record', 1.4)],
      ),
    },
    {
      short: 'Slab calcine',
      chapter: 'problem',
      title: 'Memcached slabs lock pages into old size classes',
      body: [
        'Memcached 1.6.46 uses a <span class="term">slab allocator</span>. It splits <code>maxbytes</code> into 1 MiB (<code>1048576</code> B) pages of fixed slots (96 B, 120 B, 152 B; <code>growth_factor</code> 1.25).',
        'Small flags first fill 96 B Class 1 pages, then Admin adds 60 B JSON tags so items hit ~132 B (Class 3, 152 B). With <code>slab_automove</code> off, empty Class 1 pages stay trapped while Class 3 starves and evicts hot keys: <span class="term">slab calcination</span>.',
      ],
      changes: ['− string keys and 122 B per 20 B flag', '+ Class 1 (96 B) and Class 3 (152 B) slab logs', '~ Resident RAM 1,237 → 1,024 MiB', '~ Frag ratio 1.06 → 1.7×', '~ Top-level keys 10M → 5.2M'],
      metrics: { payloadMb: 191, usedRam: { v: 1024, tone: 'warn' }, fragRatio: { v: 1.7, tone: 'bad' }, keysCount: '5.2M' },
      scene: scene(
        base('Memcached 1.6 · slab allocator', {
          slab1: log(510, 128, 'class 1 (96 B)', {
            slots: 6,
            to: 6,
            keys: ['f1', 'f2', 'f3', 'f4', 'f5', 'f6'],
            cells: { 1: 'gone', 2: 'gone', 4: 'gone', 5: 'gone' },
            offsets: false,
            tone: 'teal',
            badge: { text: 'trapped', tone: 'amber' },
          }),
          slab3: log(510, 222, 'class 3 (152 B)', {
            slots: 6,
            to: 6,
            keys: ['j1', 'j2', 'j3', 'j4', 'j5', 'j6'],
            cells: { '4-5': 'hot' },
            offsets: false,
            tone: 'teal',
            badge: { text: 'evicting!', tone: 'red' },
          }),
          info: info('Memcached 1.6.46 slab calcination', [
            '  page size    1 MiB (item_size_max)',
            '  class step   growth_factor 1.25',
            '! class 1 holds empty locked pages',
            '! 604 MiB live slots / 1,024 MiB (1.7×)',
          ]),
        }),
        { read: readLink('mg'), write: writeLink('ms') },
        [readFlow(2.2), writeFlow('record', 1.1)],
      ),
    },
    {
      short: 'jemalloc frag',
      chapter: 'problem',
      title: 'Deletes leave jemalloc pages pinned at 1.8× RSS',
      body: [
        'Back in Valkey 9 and Redis 8, <code>mem_allocator</code> defaults to <code>jemalloc-5.3.0</code>. Unlike fixed Memcached pages, jemalloc returns empty 4 KiB pages to the kernel when objects shrink.',
        'Admin deletes 40% of variably sized keys. Live <code>used_memory</code> drops to 640 MiB (114 MiB payload), yet scattered surviving keys keep physical pages pinned at 1,152 MiB RSS. That gap is <span class="term">external fragmentation</span>, driving <code>mem_fragmentation_ratio</code> to 1.8×.',
      ],
      callout: { kind: 'insight', text: 'Measured in Valkey 9.2.2: deleting 80% of 800 B keys drove <code>mem_fragmentation_ratio</code> to 5.75 before defragmentation.' },
      changes: ['− Class 1 and Class 3 slab logs', '+ jemalloc Page A and Page B logs', '~ Payload data 191 → 114 MiB', '~ Resident RAM 1,024 → 1,152 MiB', '~ Frag ratio 1.7 → 1.8×', '~ Top-level keys 5.2M → 6M'],
      metrics: { payloadMb: 114, usedRam: { v: 1152, tone: 'bad' }, fragRatio: { v: 1.8, tone: 'bad' }, keysCount: '6M' },
      scene: scene(
        base('Valkey 9 / Redis 8 · jemalloc-5.3.0', {
          pageA: log(510, 128, '4 KiB page A', {
            slots: 6,
            to: 6,
            keys: ['a1', 'a2', 'a3', 'a4', 'a5', 'a6'],
            cells: { 0: 'hot', 1: 'gone', 2: 'gone', 3: 'hot', 4: 'gone', 5: 'gone' },
            offsets: false,
            tone: 'teal',
            badge: { text: 'pinned', tone: 'red' },
          }),
          pageB: log(510, 222, '4 KiB page B', {
            slots: 6,
            to: 6,
            keys: ['b1', 'b2', 'b3', 'b4', 'b5', 'b6'],
            cells: { 0: 'gone', 1: 'hot', 2: 'gone', 3: 'gone', 4: 'hot', 5: 'gone' },
            offsets: false,
            tone: 'teal',
            badge: { text: 'pinned', tone: 'red' },
          }),
          info: info('INFO memory (external fragmentation)', [
            '  used_memory       640 MiB',
            '! used_memory_rss 1,152 MiB',
            '! mem_fragmentation_ratio  1.80',
            '# 1 live key pins an entire 4 KiB page',
          ]),
        }),
        { read: readLink('GET'), write: writeLink('DEL / SET') },
        [readFlow(2.2), writeFlow('record', 1.2)],
      ),
    },
    {
      short: 'Defrag & move',
      chapter: 'solution',
      title: 'Reclaim stranded pages with activedefrag and slab_automove',
      body: [
        'Both allocators can reclaim stranded pages online without restarts. In Valkey 9 and Redis 8, <span class="term">active defragmentation</span> (<code>activedefrag</code>, default <code>no</code>) packs scattered values together. Empty pages then return to the OS.',
        'Resident RAM drops from 1,152 to 704 MiB (1.1×). In Memcached 1.6.46, <code>slab_automove</code> defaults to <code>1</code> (with <code>slab_reassign</code> <code>yes</code>) and moves cold Class 1 pages over automatically.',
      ],
      callout: { kind: 'tip', text: 'Default <code>activedefrag</code> waits until wasted space passes <code>active-defrag-ignore-bytes</code> (100 MiB) and <code>active-defrag-threshold-lower</code> (10%).' },
      changes: ['~ Page A compacted with live keys', '~ Page B emptied and freed to OS', '~ Resident RAM 1,152 → 704 MiB', '~ Frag ratio 1.8 → 1.1×'],
      metrics: { payloadMb: 114, usedRam: { v: 704, tone: 'good' }, fragRatio: { v: 1.1, tone: 'good' }, keysCount: '6M' },
      scene: scene(
        base('Valkey 9 / Redis 8 · activedefrag yes', {
          pageA: log(510, 128, '4 KiB page A', {
            slots: 6,
            to: 6,
            keys: ['a1', 'a4', 'b2', 'b5', 'x5', 'x6'],
            cells: { '0-3': 'hot', '4-5': 'gone' },
            offsets: false,
            tone: 'teal',
            badge: { text: 'compacted', tone: 'green' },
          }),
          pageB: log(510, 222, '4 KiB page B', {
            slots: 6,
            to: 6,
            keys: ['b1', 'b2', 'b3', 'b4', 'b5', 'b6'],
            cells: { '0-5': 'gone' },
            offsets: false,
            state: 'dim',
            tone: 'teal',
            badge: { text: 'freed to OS', tone: 'green' },
          }),
          info: info('Online page reclamation', [
            '+ Valkey/Redis: activedefrag yes',
            '+ RSS 1,152 → 704 MiB (ratio 1.10×)',
            '+ Memcached: slab_automove 1 (default)',
            '# moves cold pages to starving classes',
          ]),
        }),
        { read: readLink('GET'), write: writeLink('SET') },
        [readFlow(2.2), writeFlow('record', 0.8)],
      ),
    },
    {
      short: 'Hash packing',
      chapter: 'solution',
      title: 'Pack 100 flags per hash to cut overhead nearly 4×',
      body: [
        'Defragmentation removes holes between keys, not per-key metadata. To store 10 million flags (191 MiB payload) cheaply, use <span class="term">hash packing</span>. Group 100 flags into one hash instead of 100 string keys.',
        'Up to 512 fields and 64-byte values, Valkey and Redis store each hash as a <span class="term">listpack</span>: a flat byte array with zero per-field pointers. Resident RAM drops to 329 MiB across 100k keys.',
      ],
      callout: { kind: 'insight', text: 'Measured in Valkey 9.2.2 and Redis 8.12.2: 100-field <code>listpack</code> hashes use ~32 B per 20-byte value instead of 91–122 B.' },
      changes: ['− jemalloc Page A and Page B logs', '+ Packed prod:bucket:1 hash log and listpack box', '~ Payload data 114 → 191 MiB', '~ Resident RAM 704 → 329 MiB', '~ Frag ratio 1.1 → 1.08×', '~ Top-level keys 6M → 100k'],
      metrics: { payloadMb: 191, usedRam: { v: 329, tone: 'good' }, fragRatio: 1.08, keysCount: '100k' },
      scene: scene(
        base('Valkey 9 / Redis 8 · listpack', {
          hashLog: log(530, 128, 'prod:bucket:1', {
            slots: 6,
            to: 6,
            keys: ['p1', 's1', 'f1', 'p2', 's2', 'f2'],
            offsets: false,
            tone: 'teal',
            badge: { text: '100 fields', tone: 'green' },
          }),
          layout: metaBox('Encoding: listpack', 'flat byte array · 32 B per field', {
            icon: 'box',
            tone: 'teal',
          }),
          info: info('10M flags as 100k listpack hashes', [
            '  10M strings  1,237 MiB RSS (122 B used)',
            '+ 100k hashes    329 MiB RSS (32 B used)',
            '+ 99% fewer top-level dict entries',
            '# OBJECT ENCODING → listpack',
          ]),
        }),
        { read: readLink('HGET'), write: writeLink('HSET') },
        [readFlow(2.4), writeFlow('record', 0.8)],
      ),
    },
    {
      short: 'Whole-key TTL',
      chapter: 'problem',
      title: 'Classic EXPIRE drops every field in the hash together',
      body: [
        'Packing creates a fresh problem. Admin wants a 60 s flash-sale TTL on fast-changing <code>stock</code> fields, while stable <code>price</code> fields stay cached without expiry.',
        'For years, Valkey and Redis only supported <code>EXPIRE</code> on the whole top-level hash key. Calling <code>EXPIRE prod:bucket:1 60</code> wipes every price and flag in that bucket when stock expires.',
      ],
      changes: ['~ Hash fields marked gone on whole-key EXPIRE', '~ Layout box warns: whole-key TTL drops all fields'],
      metrics: { payloadMb: 191, usedRam: 329, fragRatio: 1.08, keysCount: '100k' },
      scene: scene(
        base('Valkey 9 / Redis 8 · EXPIRE problem', {
          hashLog: log(530, 128, 'prod:bucket:1', {
            slots: 6,
            to: 6,
            keys: ['p1', 's1', 'f1', 'p2', 's2', 'f2'],
            cells: { '0-5': 'gone' },
            marks: [mark(6, 'EXPIRE 60s', 'red')],
            offsets: false,
            tone: 'teal',
          }),
          layout: metaBox('Whole-key EXPIRE', 'wipes price & flags with stock!', {
            icon: 'clock',
            tone: 'red',
            tags: [tag('all 100 lost', 'red')],
          }),
          info: info('Why old hashes forced single keys', [
            '  EXPIRE prod:bucket:1 60',
            '! expires price, flag & stock together',
            '! next reads miss all 100 fields',
            '# per-field TTL used to be impossible',
          ]),
        }),
        { read: readLink('HGET'), write: writeLink('EXPIRE 60') },
        [readFlow(2.0), writeFlow('meta', 1.1)],
      ),
    },
    {
      short: 'HEXPIRE',
      chapter: 'solution',
      title: 'HEXPIRE gives each hash field its own TTL',
      body: [
        'Valkey 9 and Redis 7.4+ add <span class="term">per-field expiration</span> via <code>HEXPIRE</code> and <code>HTTL</code>. Admin gives <code>stock</code> a 60 s TTL while <code>price</code> stays <code>-1</code>.',
        'Valkey 9 keeps the <code>listpack</code> layout (Redis 8 uses <code>listpackex</code>). Expiring <code>stock</code> adds only ~5 MiB across 100k hashes (329 → 334 MiB).',
      ],
      callout: { kind: 'tip', text: 'Lab verified on Valkey 9.2.2, Redis 8.12.2, and Dragonfly v2.2.0: <code>HEXPIRE</code> returned <code>1</code>; <code>HTTL</code> returned <code>-1</code> for <code>price</code> and <code>60</code> (<code>61</code> on Dragonfly) for <code>stock</code>.' },
      changes: ['~ Only stock fields expire at 60 s; price stays -1', '~ Layout box: HEXPIRE & listpack', '~ Resident RAM 329 → 334 MiB'],
      metrics: { payloadMb: 191, usedRam: { v: 334, tone: 'good' }, fragRatio: 1.08, keysCount: '100k' },
      scene: scene(
        base('Valkey 9 / Redis 8 · HEXPIRE', {
          hashLog: log(530, 128, 'prod:bucket:1', {
            slots: 6,
            to: 6,
            keys: ['p1', 's1', 'f1', 'p2', 's2', 'f2'],
            cells: { 1: 'dim', 4: 'dim' },
            marks: [mark(1, 'stock 60s', 'amber'), mark(0, 'price -1', 'teal', 'bottom')],
            offsets: false,
            tone: 'teal',
          }),
          layout: metaBox('HEXPIRE & listpack', '+5 MiB on stock TTLs (100k hashes)', {
            icon: 'clock',
            tone: 'teal',
          }),
          info: info('Lab verified: HEXPIRE & HTTL', [
            '+ HEXPIRE prod:A 60 FIELDS 1 stock → 1',
            '+ HTTL prod:A FIELDS 2 price stock',
            '+ returns: price = -1, stock = 60',
            '# stays compact listpack / listpackex',
          ]),
        }),
        { read: readLink('HGET'), write: writeLink('HEXPIRE') },
        [readFlow(2.4), writeFlow('meta', 0.9)],
      ),
    },
    {
      short: 'Listpack cap',
      chapter: 'tradeoff',
      title: 'Cross 512 fields or 64 bytes and listpack turns into a hashtable',
      body: [
        'Compact hashes obey two defaults: <code>hash-max-listpack-entries</code> (512 fields) and <code>hash-max-listpack-value</code> (64 bytes).',
        'A 513th field or 65-byte value converts the hash to a <code>hashtable</code>. Across 19.5k 513-field hashes, Redis 8 RSS jumps from 334 to 542 MiB (+62%; +57% past 500 fields).',
      ],
      callout: { kind: 'warn', text: 'Once promoted to <code>hashtable</code>, even <code>HDEL</code> of the oversized field leaves it a <code>hashtable</code> until deleted or rebuilt.' },
      changes: ['~ Buckets exceed 512 fields (or get a 90 B value)', '~ Hash converts to hashtable (no HDEL revert)', '~ Resident RAM 334 → 542 MiB', '~ Top-level keys 100k → 19.5k'],
      metrics: { payloadMb: 191, usedRam: { v: 542, tone: 'warn' }, fragRatio: 1.08, keysCount: '19.5k' },
      scene: scene(
        base('Redis 8 · hashtable fallback', {
          hashLog: log(530, 128, 'prod:bucket:1', {
            slots: 6,
            to: 6,
            keys: ['f1', 'f2', 'f3', 'f4', 'f5', '90'],
            cells: { 5: 'hot' },
            marks: [mark(5, '>512 or >64B', 'red')],
            offsets: false,
            tone: 'teal',
            badge: { text: 'hashtable!', tone: 'red' },
          }),
          layout: metaBox('Encoding: hashtable', 'dict entry per field · +62% RSS', {
            icon: 'alert',
            tone: 'red',
            tags: [tag('stays hashtable', 'red')],
          }),
          info: info('Listpack thresholds (defaults)', [
            '  hash-max-listpack-entries  512',
            '  hash-max-listpack-value     64 B',
            '! 500 → 513 fields: 14.2 → 31.6 KiB',
            '# HDEL will not revert to listpack',
          ]),
        }),
        { read: readLink('HGET'), write: writeLink('HSET 90B') },
        [readFlow(2.2), writeFlow('record', 1.1)],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Keeping memory compact and unfragmented',
      body: [
        '<ul class="takeaways"><li>Tiny 20 B flags burn metadata RAM: 122 B/key in Redis 8, 91 B in Valkey 9, and 74.8 B in Dragonfly v2.2.0.</li><li>Keep Memcached <code>slab_automove</code> on (default <code>1</code>) so old size classes do not trap pages.</li><li>Watch <code>mem_fragmentation_ratio</code> in jemalloc and enable <code>activedefrag</code> to compact sparse runs.</li><li>Pack tiny attributes into hashes up to 512 fields and 64 B values for <code>listpack</code> layout.</li><li>Use <code>HEXPIRE</code> and <code>HTTL</code> (Valkey 9, Redis 7.4+, Dragonfly v2.2.0) for per-field TTLs inside compact hashes.</li></ul>',
      ],
      callout: { kind: 'next', text: 'Next up: <b>Working Set Sizing, Cache Cliffs &amp; Miss Ratio Curves</b>. How much total RAM does your workload need?' },
      changes: ['~ Return to ≤ 512 fields in listpack + HEXPIRE', '~ Resident RAM 542 → 334 MiB', '~ Top-level keys 19.5k → 100k'],
      metrics: { payloadMb: 191, usedRam: { v: 334, tone: 'good' }, fragRatio: 1.08, keysCount: '100k' },
      scene: packedScene,
    },
  ],
};
