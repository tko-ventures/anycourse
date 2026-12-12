import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Cast: Maya (Buyer), Compass (Platform), Hearth & Roam (Business / Merchant of Record),
// and the Draft (main@6ebfda2) Feed, Recommendations, and Ask capabilities.
const maya = (o = {}) =>
  box(86, 92, 'Maya', { icon: 'user', tone: 'slate', ...o });

const compass = (o = {}) =>
  box(86, 224, 'Compass', { icon: 'globe', tone: 'blue', sub: 'Platform', ...o });

const hearth = (o = {}) =>
  box(708, 178, 'Hearth & Roam', { icon: 'cart', tone: 'orange', sub: 'MoR · 100k SKUs', ...o });

export default {
  id: 'feeds-recommendations-ask',
  title: 'Catalog Feeds, Recommendations & Ask (Draft)',
  summary: 'Draft bulk catalog feeds, anchored recommendations, and grounded natural-language Q&A (main@6ebfda2).',
  minutes: 10,
  level: 'intermediate',
  checks: {
    // Steps 6 and 10 name the 40-char capability ID `dev.ucp.shopping.catalog.recommendations`.
    ignore: ['long-text@step 6', 'long-text@step 10'],
  },
  metrics: [
    { key: 'calls', label: 'Sync API calls', better: 'lower' },
    { key: 'snapOk', label: 'Feed snapshot' },
    { key: 'grounded', label: 'Grounded Q&A' },
    { key: 'recs', label: 'Upsell matches' },
  ],
  legend: ['ucp', 'profile', 'query', 'fail'],
  goals: [
    { text: 'Why polling 100k SKUs via sync search hits rate walls', step: 2 },
    { text: 'How a feed manifest and sharded files replace catalog polling', step: 3 },
    { text: 'How contextual feeds and snapshot semantics handle overlays and removals', step: 4 },
    { text: 'How partial fetch guards, malformed row caps, and etiquette protect snapshots', step: 5 },
    { text: 'How anchored recommendations return similar, complementary, or substitute items', step: 6 },
    { text: 'How the Ask capability grounds natural-language answers without mutating state', step: 8 },
  ],
  quiz: [
    {
      q: 'Compass fetches Hearth &amp; Roam’s <code>us-en-usd</code> manifest (<code>part-00000</code> and <code>part-00001</code>). Part 00000 skips two malformed rows out of 50,000, while Part 00001 fails its <code>Content-Digest</code> check. What must Compass do?',
      options: [
        'Skip Part 00001, keep the 49,998 valid items from Part 00000, and delete any old items absent from Part 00000',
        'Reject the entire snapshot immediately because any single malformed product row invalidates the feed manifest',
        'Discard the partial snapshot, keep the prior us-en-usd copy without deleting items, and re-read the feed list',
        'Apply Part 00000 as a supplemental overlay and retry Part 00001 continuously without waiting for Retry-After',
      ],
      answer: 2,
      why: 'Under <code>dev.ucp.common.feed</code>, a Platform may skip isolated malformed records below its threshold, but a failed <code>digest</code> leaves the snapshot incomplete. Compass must not apply snapshot removal semantics from a partial fetch; it keeps its prior copy and re-reads the feed list subject to etiquette.',
    },
    {
      q: 'Hearth &amp; Roam publishes a daily <code>us-en-usd</code> base feed plus an hourly supplemental feed (<code>extends: "us-en-usd"</code>) for promo prices, with <code>prod_mug</code> absent from the supplement. What happens to <code>prod_mug</code>?',
      options: [
        'prod_mug stays in the us-en-usd index with its base price and attributes unchanged',
        'prod_mug is removed from us-en-usd because absence from a snapshot always deletes an item',
        'prod_mug stays only if Compass merges its base categories[] list with the previous supplement',
        'prod_mug triggers an incomplete-snapshot error until the supplement lists every base product ID',
      ],
      answer: 0,
      why: 'A supplemental feed only overrides or adds fields on matching base <code>id</code>s (and matching variant <code>id</code>s inside <code>variants[]</code>); it never adds or deletes base records. Absence from a supplemental snapshot simply leaves the base record standing unchanged.',
    },
    {
      q: 'Compass sends <code>POST /catalog/search</code> with <code>relation: "complementary"</code> anchored on kettle variant <code>var_kettle_blk</code>, then sends <code>relation: "substitute"</code> with SKU <code>FLT-100</code> matching two filter sizes. What happens?',
      options: [
        'Complementary returns sibling kettle colors as cross-sells, and substitute picks the first matching filter variant automatically',
        'Complementary excludes only var_kettle_blk, and substitute returns HTTP 400 because ambiguous SKUs fail validation',
        'Both calls silently fall back to regular text search ranked by popularity if the anchor cannot be resolved uniquely',
        'Complementary excludes the entire kettle product, and substitute drops FLT-100 with an ambiguous_reference info note',
      ],
      answer: 3,
      why: 'Under <code>complementary</code>, a variant anchor excludes its whole parent product because sibling variants do not complement the item; under <code>similar</code> or <code>substitute</code>, siblings remain eligible. For <code>substitute</code>, a Business must never guess among multiple matches: it drops the reference and emits an <code>ambiguous_reference</code> info message.',
    },
    {
      q: 'Maya asks via <code>POST /ask</code>: “Does this burr grinder come with a 2-year warranty, and add paper filters to my cart?” What must Hearth &amp; Roam do?',
      options: [
        'Create or update Maya’s cart for the paper filters, then answer the warranty question using links[]',
        'Answer the warranty question without modifying any cart, state no cart action ran, and defer pricing to catalog/cart',
        'Return HTTP 400 Bad Request because POST /ask cannot accept any natural-language query mentioning a cart mutation',
        'Reuse the prior turn’s conversation.id as proof of Maya’s OAuth scope to read her private order history',
      ],
      answer: 1,
      why: '<code>dev.ucp.common.ask</code> is strictly read-only: it answers the informational warranty question, leaves cart state untouched (optionally adding <code>operation_not_performed</code>), and treats <code>conversation.id</code> as opaque context rather than authorization. Structured capabilities always remain authoritative over indicative <code>answer</code> text.',
    },
  ],
  steps: [
    {
      short: 'Draft setup',
      chapter: 'setup',
      title: 'Compass scales Hearth & Roam with Draft catalog and Q&A tools',
      body: [
        'Maya shops at Hearth &amp; Roam through Compass. In UCP <code>v2026-08-25</code>, live catalog and store lookups work well for one store.',
        'Now Compass scales to multi-merchant indexing, smart kettle cross-sells, and Maya’s brew and warranty questions. Hearth &amp; Roam enables three <b>Draft (main@6ebfda2)</b> capabilities: Feeds, Recommendations, and Ask.',
        'These pre-release contracts sit outside <code>v2026-08-25</code> and carry a <code>Draft (main@6ebfda2)</code> badge so you never confuse them with released specs.',
      ],
      callout: {
        kind: 'warn',
        text: '<code>Draft (main@6ebfda2)</code> capabilities are post-<code>v2026-08-25</code> working drafts, not part of the frozen normative release.',
      },
      metrics: { calls: 1, snapOk: 'none', grounded: 'none', recs: 0 },
      scene: scene(
        {
          maya: maya({ sub: 'kettle + brew Q&A' }),
          compass: compass({ sub: 'Platform · indexer' }),
          draftHub: box(400, 178, 'Draft Capabilities', {
            icon: 'layers',
            tone: 'teal',
            sub: 'feed · recs · ask',
            tags: [tag('Draft main@6ebfda2', 'amber')],
          }),
          hearth: hearth(),
          draftPanel: panel(400, 386, 'Draft additions (main@6ebfda2)', [
            '> Baseline: v2026-08-25 search',
            '+ dev.ucp.common.feed (Draft)',
            '+ ...catalog.recommendations',
            '+ dev.ucp.common.ask (Draft)',
            '# Pre-release; not in v2026-08-25',
          ]),
        },
        {
          mToC: link('maya', 'compass', { label: 'shop + ask', fromSide: 'b', toSide: 't', tone: 'slate' }),
          cToHub: link('compass', 'draftHub', { label: 'capabilities', tone: 'blue' }),
          hubToH: link('draftHub', 'hearth', { label: '100k SKUs', tone: 'orange', heads: 'both' }),
        },
        [{ path: ['mToC', 'cToHub', 'hubToH'], kind: 'query', bounce: true, back: 'ucp', rate: 0.75 }],
      ),
    },
    {
      short: 'Polling wall',
      chapter: 'problem',
      title: 'Crawling 100k SKUs with sync search exhausts rate limits',
      body: [
        'First, Compass tries to build a multi-merchant product index by polling synchronous <code>POST /catalog/search</code> across Hearth &amp; Roam’s 100,000 SKUs.',
        'Walking thousands of paginated cursors across merchants spikes traffic to an illustrative <code>500</code> sync API calls per refresh cycle.',
        'Hearth &amp; Roam hits rate limits and rejects requests with HTTP <code>429 Too Many Requests</code> and <code>Retry-After</code>. Compass stalls mid-crawl before indexing the catalog.',
      ],
      callout: {
        kind: 'warn',
        text: 'Synchronous search endpoints are built for interactive buyer queries, not full-catalog polling across merchants.',
      },
      changes: [
        '+ Sync Crawl Wall & Synchronous crawl failure panel',
        '− Draft Capabilities & Draft additions (main@6ebfda2) panel',
        '~ Sync API calls 1 → 500',
      ],
      metrics: { calls: { v: 500, tone: 'bad' }, snapOk: 'none', grounded: 'none', recs: 0 },
      scene: scene(
        {
          maya: maya({ state: 'dim', sub: 'waiting for index' }),
          compass: compass({ sub: 'crawls 100k SKUs' }),
          rateWall: box(400, 178, 'Sync Crawl Wall', {
            icon: 'clock',
            tone: 'red',
            state: 'hot',
            sub: 'POST /catalog/search',
            tags: [tag('500 calls · HTTP 429', 'red')],
          }),
          hearth: hearth({ state: 'down', tone: 'red', sub: '429 Retry-After' }),
          crawlPanel: panel(400, 386, 'Synchronous crawl failure', [
            '! 100k SKUs x cursor pages',
            '! 500 sync POST /catalog/search',
            '! HTTP 429 Too Many Requests',
            '! Incomplete index · tail latency',
          ]),
        },
        {
          cToWall: link('compass', 'rateWall', { label: '500 page calls', tone: 'blue' }),
          wallFail: link('rateWall', 'hearth', { label: 'HTTP 429', style: 'fail' }),
        },
        [
          { path: ['cToWall'], kind: 'query', rate: 1.5 },
          { path: ['wallFail'], kind: 'fail', rate: 1.3 },
        ],
      ),
    },
    {
      short: 'Bulk feeds',
      chapter: 'solution',
      title: 'Feed lists and immutable feed manifests replace sync polling',
      body: [
        'Hearth &amp; Roam enables <code>dev.ucp.common.feed</code> (<code>config.endpoint</code>) plus <code>dev.ucp.shopping.catalog.feed</code>. Compass polls one small HTTPS feed list (authenticated via <code>UCP-Agent</code>) instead of <code>500</code> search calls.',
        'Each feed entry points to a <span class="term">feed manifest</span>: an immutable snapshot document at its own HTTPS URL listing <code>generated_at</code>, retention <code>expires_at</code>, and sharded <code>files[]</code>.',
        'Those sharded files use reverse-domain <code>format</code> profiles for gzipped JSONL (<code>...catalog.jsonl</code>) or nested Parquet (<code>...catalog.parquet</code>). Sync catalog search calls drop to <code>0</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'Separating the control-plane feed list from immutable data-plane manifests keeps polls tiny while CDNs cache snapshot shards.',
      },
      changes: [
        '+ Bulk Feed Pipeline zone, Feed List, Manifest, Sharded Files & Control vs data plane panel',
        '− Sync Crawl Wall & Synchronous crawl failure panel',
        '~ Sync API calls 500 → 0',
        '~ Feed snapshot none → immutable',
      ],
      metrics: { calls: { v: 0, tone: 'good' }, snapOk: { v: 'immutable', tone: 'good' }, grounded: 'none', recs: 0 },
      scene: scene(
        {
          maya: maya({ state: 'dim', sub: 'waiting for index' }),
          compass: compass({ sub: 'UCP-Agent GET' }),
          feedZone: zone(400, 174, 376, 246, 'Bulk Feed Pipeline · Draft', {
            tone: 'teal',
            sub: 'main@6ebfda2',
          }),
          feedList: box(302, 124, 'Feed List', {
            icon: 'file',
            tone: 'teal',
            sub: 'config.endpoint',
          }),
          manifest: box(498, 124, 'Manifest', {
            icon: 'registry',
            tone: 'teal',
            sub: 'immutable URL',
          }),
          shards: box(400, 232, 'Sharded Files', {
            icon: 'layers',
            tone: 'violet',
            sub: 'JSONL.gz / Parquet',
            tags: [tag('immutable', 'green')],
          }),
          hearth: hearth({ sub: 'files -> manifest' }),
          feedPanel: panel(400, 398, 'Control vs data plane (Draft)', [
            '+ Profile: config.endpoint URL',
            '+ Feed List: id, format, interval',
            '+ Manifest: generated_at, files[]',
            '+ Files: gzip JSONL or Parquet',
            '# Files published before manifest',
          ]),
        },
        {
          cToList: link('compass', 'feedList', { label: 'GET feeds', fromSide: 'r', toSide: 'l', tone: 'teal' }),
          listToMan: link('feedList', 'manifest', { label: 'new ts', tone: 'teal' }),
          manToShards: link('manifest', 'shards', { label: 'parts 0..N', fromSide: 'b', toSide: 't', tone: 'violet' }),
          hToShards: link('hearth', 'shards', { label: 'writes bytes', fromSide: 'l', toSide: 'r', tone: 'orange' }),
        },
        [
          { path: ['cToList', 'listToMan', 'manToShards'], kind: 'profile', rate: 0.8 },
          { path: ['hToShards'], kind: 'ucp', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Snapshots',
      chapter: 'technique',
      title: 'Contextual and supplemental feeds apply snapshot semantics per market',
      body: [
        'Each feed resolves records for one <code>context</code> (such as US English USD). Under <span class="term">snapshot semantics</span>, each manifest materializes that entire feed as of <code>generated_at</code> and replaces Compass’s prior copy.',
        'Any product absent from a new snapshot is gone from that market’s feed. Compass must never infer removal across separate feeds.',
        'Supplemental feeds declare <code>extends</code> to patch fields by Product <code>id</code> and Variant <code>id</code> (never adding or removing base items).',
      ],
      callout: {
        kind: 'tip',
        text: 'Non-identified lists like <code>categories[]</code> replace whole in supplements, while identified <code>variants[]</code> merge element by element by <code>id</code>.',
      },
      changes: [
        '+ Local Index, Base Feed, Supplemental & Snapshot & removal semantics panel',
        '− Bulk Feed Pipeline zone, Feed List, Manifest, Sharded Files & Control vs data plane panel',
        '~ Feed snapshot immutable → scoped',
      ],
      metrics: { calls: 0, snapOk: { v: 'scoped', tone: 'good' }, grounded: 'none', recs: 0 },
      scene: scene(
        {
          maya: maya({ state: 'dim', sub: 'waiting for index' }),
          compass: compass({ sub: 'joins by id' }),
          localIdx: box(278, 178, 'Local Index', {
            icon: 'db',
            tone: 'violet',
            sub: 'snapshot replace',
            tags: [tag('us-en-usd', 'green')],
          }),
          baseFeed: box(504, 114, 'Base Feed', {
            icon: 'file',
            tone: 'teal',
            sub: 'us-en-usd · P1D',
          }),
          suppFeed: box(504, 240, 'Supplemental', {
            icon: 'layers',
            tone: 'blue',
            sub: 'extends · PT1H',
          }),
          hearth: hearth({ sub: '2 feed entries' }),
          snapPanel: panel(400, 396, 'Snapshot & removal semantics', [
            '+ context: country, lang, currency',
            '+ extends: patch fields by id',
            '+ variants[]: identified list merge',
            '+ absent record = removed in feed',
            '# Never infer removal across feeds',
          ]),
        },
        {
          hToBase: link('hearth', 'baseFeed', { label: 'daily', fromSide: 'l', fromShift: -10, toSide: 'r', tone: 'orange' }),
          hToSupp: link('hearth', 'suppFeed', { label: 'hourly', fromSide: 'l', fromShift: 10, toSide: 'r', tone: 'blue' }),
          baseToIdx: link('baseFeed', 'localIdx', { label: 'full', fromSide: 'l', toSide: 'r', toShift: -10, tone: 'teal' }),
          suppToIdx: link('suppFeed', 'localIdx', { label: 'patch', fromSide: 'l', toSide: 'r', toShift: 10, tone: 'blue' }),
          cToIdx: link('compass', 'localIdx', { label: 'read', fromSide: 'r', toSide: 'l', tone: 'violet' }),
        },
        [
          { path: ['hToBase', 'baseToIdx'], kind: 'profile', rate: 0.7 },
          { path: ['hToSupp', 'suppToIdx'], kind: 'ucp', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Partial guard',
      chapter: 'technique',
      title: 'Partial fetch guards, row tolerance, and etiquette protect index state',
      body: [
        'Feed manifests carry RFC 9530 <code>Content-Digest</code> hashes (such as <code>sha-256=:...:</code>) over raw file bytes. If one shard fails download or digest checks, Compass faces a partial fetch.',
        'Compass must reject that snapshot, keep its prior copy intact without deleting anything, and re-read the feed list. Individual malformed rows are skipped unless they exceed a threshold.',
        'Good etiquette polls no faster than <code>interval</code>, uses <code>ETag</code> caching, obeys <code>Retry-After</code>, and treats <code>expires_at</code> as retention rather than validity.',
      ],
      callout: {
        kind: 'warn',
        text: '<code>digest</code> verifies file bytes against the manifest, not authenticity; authenticity comes from obtaining manifest URLs through <code>config.endpoint</code>.',
      },
      changes: [
        '+ Digest Gate, Shard 2 Fail & Partial fetch, bad rows & retention panel',
        '− Base Feed, Supplemental & Snapshot & removal semantics panel',
        '~ Feed snapshot scoped → guarded',
      ],
      metrics: { calls: 0, snapOk: { v: 'guarded', tone: 'good' }, grounded: 'none', recs: 0 },
      scene: scene(
        {
          maya: maya({ state: 'dim', sub: 'waiting for index' }),
          compass: compass({ sub: 'ETag · backoff' }),
          localIdx: box(278, 178, 'Local Index', {
            icon: 'db',
            tone: 'violet',
            sub: 'prior copy',
            tags: [tag('guarded', 'green')],
          }),
          guard: box(484, 114, 'Digest Gate', {
            icon: 'shield',
            tone: 'amber',
            sub: 'RFC 9530 · skip',
          }),
          badPart: box(484, 240, 'Shard 2 Fail', {
            icon: 'alert',
            tone: 'red',
            state: 'down',
            sub: 'bad digest',
          }),
          hearth: hearth({ sub: 'expires_at · 503' }),
          guardPanel: panel(400, 396, 'Partial fetch, bad rows & retention', [
            '+ digest: sha-256=:...: raw bytes',
            '! partial fetch -> keep prior feed',
            '+ malformed row -> skip up to cap',
            '+ expires_at = retention, not valid',
            '+ poll >= interval; obey Retry-After',
          ]),
        },
        {
          hToGuard: link('hearth', 'guard', { label: 'part 1', fromSide: 'l', fromShift: -10, toSide: 'r', tone: 'teal' }),
          hToBad: link('hearth', 'badPart', { label: 'bad hash', fromSide: 'l', fromShift: 10, toSide: 'r', style: 'fail', labelAt: 0.4 }),
          guardToIdx: link('guard', 'localIdx', { label: 'skip 1', fromSide: 'l', toSide: 'r', toShift: -10, style: 'dashed', tone: 'amber' }),
          holdPrior: link('badPart', 'localIdx', { label: 'hold', fromSide: 'l', toSide: 'r', toShift: 10, style: 'fail' }),
          cToIdx: link('compass', 'localIdx', { label: 'read', fromSide: 'r', toSide: 'l', tone: 'blue' }),
        },
        [
          { path: ['hToGuard', 'guardToIdx'], kind: 'profile', rate: 0.7 },
          { path: ['hToBad', 'holdPrior'], kind: 'fail', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Cross-sells',
      chapter: 'technique',
      title: 'Anchored recommendations extend catalog search with relation and references',
      body: [
        'With Maya’s catalog indexed, she picks a Pour-Over Kettle. Compass runs an <span class="term">anchored recommendation</span>: a Catalog Search query tied to known catalog items rather than generic browsing.',
        'Hearth &amp; Roam advertises <code>dev.ucp.shopping.catalog.recommendations</code> extending <code>dev.ucp.shopping.catalog.search</code> with supported <code>config.relations</code> (<code>similar</code>, <code>complementary</code>, <code>substitute</code>).',
        'Compass sends one search call with <code>relation: "complementary"</code> and <code>references: [{ id: "prod_kettle" }]</code>. Hearth &amp; Roam excludes the kettle and returns paper filters plus a burr grinder (<code>2</code> upsell matches).',
      ],
      callout: {
        kind: 'tip',
        text: 'Variant anchors exclude only that variant under <code>similar</code> or <code>substitute</code>, but exclude the whole product under <code>complementary</code>.',
      },
      changes: [
        '+ Recommendations & Anchored search request & rules panel',
        '− Local Index, Digest Gate, Shard 2 Fail & Partial fetch, bad rows & retention panel',
        '~ Sync API calls 0 → 1',
        '~ Upsell matches 0 → 2',
      ],
      metrics: { calls: 1, snapOk: 'guarded', grounded: 'none', recs: { v: 2, tone: 'good' } },
      scene: scene(
        {
          maya: maya({ sub: 'picked kettle' }),
          compass: compass({ sub: 'search + relation' }),
          recEngine: box(400, 178, 'Recommendations', {
            icon: 'filter',
            tone: 'teal',
            sub: 'extends catalog.search',
            tags: [tag('2 cross-sells', 'green')],
          }),
          hearth: hearth({ sub: 'config.relations' }),
          recPanel: panel(400, 386, 'Anchored search request & rules', [
            '> relation: "complementary"',
            '> references: [{ id: "prod_kettle" }]',
            '+ returns: filters + burr grinder',
            '+ similar / complementary / substitute',
            '# excludes anchor; bad ref -> info',
          ]),
        },
        {
          mToC: link('maya', 'compass', { label: 'kettle in bag', fromSide: 'b', toSide: 't', tone: 'slate' }),
          cToRec: link('compass', 'recEngine', { label: 'catalog/search', tone: 'blue' }),
          recToH: link('recEngine', 'hearth', { label: 'filters + grinder', tone: 'orange', heads: 'both' }),
        },
        [{ path: ['mToC', 'cToRec', 'recToH'], kind: 'query', bounce: true, back: 'ucp', rate: 0.9 }],
      ),
    },
    {
      short: 'Hallucination',
      chapter: 'problem',
      title: 'Ungrounded LLM guesses invent grinder care and warranty terms',
      body: [
        'Maya asks Compass two questions before buying: can Hearth &amp; Roam’s burr grinder go in a dishwasher, and how long is the warranty?',
        'Instead of querying Hearth &amp; Roam, an LLM agent guesses from generic training data. It tells Maya “top-rack dishwasher safe, 2-year warranty”.',
        'Both claims are wrong: steel burrs rust in dishwashers and Hearth &amp; Roam offers a 1-year limited warranty. Guessing leaves Q&amp;A ungrounded.',
      ],
      callout: {
        kind: 'warn',
        text: 'Never let a platform model answer merchant-specific care, safety, or warranty rules from memory without authoritative merchant grounding.',
      },
      changes: [
        '+ LLM Hallucination & Why ungrounded Q&A fails panel',
        '− Recommendations & Anchored search request & rules panel',
        '~ Grounded Q&A none → guessed',
      ],
      metrics: { calls: 1, snapOk: 'guarded', grounded: { v: 'guessed', tone: 'bad' }, recs: 2 },
      scene: scene(
        {
          maya: maya({ sub: 'care & warranty' }),
          compass: compass({ sub: 'LLM guesses' }),
          halluc: box(400, 178, 'LLM Hallucination', {
            icon: 'alert',
            tone: 'red',
            state: 'hot',
            sub: 'unverified memory',
            tags: [tag('guessed', 'red')],
          }),
          hearth: hearth({ state: 'dim', sub: 'never consulted' }),
          hallucPanel: panel(400, 386, 'Why ungrounded Q&A fails', [
            '! LLM says: "dishwasher safe"',
            '! Truth: hand-brush steel burrs',
            '! LLM says: "2-year warranty"',
            '! Truth: 1-year limited policy',
            '! No merchant source or policy link',
          ]),
        },
        {
          mToC: link('maya', 'compass', { label: 'washable?', fromSide: 'b', toSide: 't', tone: 'slate' }),
          cToHal: link('compass', 'halluc', { label: 'prompt only', tone: 'red' }),
          halMiss: link('halluc', 'hearth', { label: 'unasked', style: 'fail' }),
        },
        [
          { path: ['mToC', 'cToHal'], kind: 'query', rate: 0.8 },
          { path: ['halMiss'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Ask API',
      chapter: 'solution',
      title: 'The Ask capability grounds answers with resource IDs and policy links',
      body: [
        'Hearth &amp; Roam solves guesswork with the <span class="term">Ask capability</span> (<code>dev.ucp.common.ask</code>): a read-only natural-language Q&amp;A interface bound on <code>dev.ucp.common</code> via REST (<code>POST /ask</code>) or MCP (<code>ask_business</code>).',
        'Compass passes <code>query</code>, grounding <code>ids[]</code> (product GID or SKU), and <code>context</code>. Hearth &amp; Roam returns <code>answer.plain</code>, opaque <code>conversation.id</code> for follow-ups (sent with <code>Idempotency-Key</code>), and structured <code>links[]</code>.',
        'Ask answers and never mutates state: if Maya asks to add filters too, Ask states nothing changed (<code>operation_not_performed</code>).',
      ],
      callout: {
        kind: 'insight',
        text: '<code>conversation.id</code> preserves turn context, not authority: every turn re-checks credentials and keeps <code>dev.ucp.common.ask:read</code> separate from actions.',
      },
      changes: [
        '+ Ask Endpoint, Merchant KB & GIDs & dev.ucp.common.ask contract (Draft) panel',
        '− LLM Hallucination & Why ungrounded Q&A fails panel',
        '~ Sync API calls 1 → 2',
        '~ Grounded Q&A guessed → merchant',
      ],
      metrics: { calls: { v: 2, tone: 'good' }, snapOk: 'guarded', grounded: { v: 'merchant', tone: 'good' }, recs: 2 },
      scene: scene(
        {
          maya: maya({ sub: 'care + follow-up' }),
          compass: compass({ sub: 'POST /ask · MCP' }),
          askGate: box(400, 106, 'Ask Endpoint', {
            icon: 'service',
            tone: 'teal',
            sub: 'dev.ucp.common.ask',
            tags: [tag('merchant answer', 'green')],
          }),
          policyDb: box(400, 256, 'Merchant KB & GIDs', {
            icon: 'db',
            tone: 'violet',
            sub: 'links[] · read-only',
          }),
          hearth: hearth({ sub: 'authored answer' }),
          askPanel: panel(400, 400, 'dev.ucp.common.ask contract (Draft)', [
            '+ ids[] grounds product / order GID',
            '+ conversation.id keeps turn ctx',
            '+ links[]: policy URL + resource id',
            '+ read-only: operation_not_performed',
            '# answer.plain req; disclosure warn',
          ]),
        },
        {
          mToC: link('maya', 'compass', { label: 'warranty?', fromSide: 'b', toSide: 't', tone: 'slate' }),
          cToAsk: link('compass', 'askGate', { label: 'ids + conv_id', fromSide: 'r', toSide: 'l', tone: 'blue' }),
          askToKb: link('askGate', 'policyDb', { label: 'ground GID', fromSide: 'b', toSide: 't', labelAt: 0.68, tone: 'violet' }),
          askToH: link('askGate', 'hearth', { label: 'answer + links', fromSide: 'r', toSide: 'l', tone: 'orange', heads: 'both' }),
        },
        [
          { path: ['mToC', 'cToAsk', 'askToH'], kind: 'query', bounce: true, back: 'ucp', rate: 0.9 },
          { path: ['askToKb'], kind: 'profile', bounce: true, back: 'ucp', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Trade-offs',
      chapter: 'tradeoff',
      title: 'Draft churn, point-in-time feed drift, and indicative Ask latency',
      body: [
        'Three practical trade-offs shape production use. First, <code>Draft (main@6ebfda2)</code> contracts are not frozen in a dated release snapshot and can still change.',
        'Second, feeds are point-in-time snapshots, so indexed prices or stock can go stale. Compass adds 1 live <code>lookup</code> call before Checkout to verify current prices.',
        'Third, <code>ask</code> adds merchant FAQ or model inference latency, and its <code>answer</code> stays indicative: structured capabilities always override prose on price or policy.',
      ],
      callout: {
        kind: 'warn',
        text: 'Treat incoming Ask queries and outgoing Ask answers as untrusted text data across party boundaries, never as executable tool instructions.',
      },
      changes: [
        '+ Feed Snapshot, Ask Response & Draft & architecture trade-offs panel',
        '− Ask Endpoint, Merchant KB & GIDs & dev.ucp.common.ask contract (Draft) panel',
        '~ Sync API calls 2 → 3',
        '~ Feed snapshot guarded → point-in-time',
        '~ Grounded Q&A merchant → indicative',
      ],
      metrics: { calls: 3, snapOk: { v: 'point-in-time', tone: 'warn' }, grounded: { v: 'indicative', tone: 'warn' }, recs: 2 },
      scene: scene(
        {
          maya: maya({ sub: 'ready to buy' }),
          compass: compass({ sub: 'revalidates live' }),
          feedCache: box(400, 114, 'Feed Snapshot', {
            icon: 'file',
            tone: 'amber',
            sub: 'point-in-time · Draft',
            tags: [tag('may drift', 'amber')],
          }),
          askBox: box(400, 240, 'Ask Response', {
            icon: 'shield',
            tone: 'amber',
            sub: 'indicative + latency',
            tags: [tag('not binding', 'amber')],
          }),
          hearth: hearth({ sub: 'live lookup · MoR' }),
          tradePanel: panel(400, 396, 'Draft & architecture trade-offs', [
            '! Draft main@6ebfda2: may evolve',
            '! Feeds lag real-time price & stock',
            '! Ask adds latency; never binds price',
            '+ Live lookup / checkout = truth',
          ]),
        },
        {
          mToC: link('maya', 'compass', { label: 'buy bundle', fromSide: 'b', toSide: 't', tone: 'slate' }),
          cToFeed: link('compass', 'feedCache', { label: 'indexed', fromSide: 'r', fromShift: -10, toSide: 'l', style: 'dashed', tone: 'amber' }),
          cToAsk: link('compass', 'askBox', { label: 'FAQ ms', fromSide: 'r', fromShift: 10, toSide: 'l', style: 'dashed', tone: 'amber' }),
          feedToH: link('feedCache', 'hearth', { label: 'live lookup', fromSide: 'r', toSide: 'l', toShift: -10, tone: 'orange', heads: 'both' }),
          askToH: link('askBox', 'hearth', { label: 'recheck terms', fromSide: 'r', toSide: 'l', toShift: 10, style: 'dashed', tone: 'blue' }),
        },
        [
          { path: ['mToC', 'cToFeed', 'feedToH'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.8 },
          { path: ['cToAsk', 'askToH'], kind: 'query', bounce: true, back: 'profile', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap: bulk feeds, anchored recommendations, and grounded Ask (Draft)',
      body: [
        '<ul class="takeaways">'
          + '<li><b>Bulk feeds (Draft main@6ebfda2):</b> <code>dev.ucp.common.feed</code> splits the per-caller feed list from immutable feed manifests, while <code>dev.ucp.shopping.catalog.feed</code> adds sharded JSONL or Parquet files.</li>'
          + '<li><b>Snapshot &amp; partial-fetch safety:</b> Snapshots replace prior copies per <code>context</code>, overlays patch by <code>id</code>, and failed digests preserve the previous index.</li>'
          + '<li><b>Anchored recommendations:</b> <code>dev.ucp.shopping.catalog.recommendations</code> extends search with <code>relation</code> (<code>similar</code>, <code>complementary</code>, <code>substitute</code>) and <code>references</code>.</li>'
          + '<li><b>Grounded Q&amp;A:</b> <code>dev.ucp.common.ask</code> serves read-only merchant answers (<code>POST /ask</code>, <code>ask_business</code>) grounded via <code>ids[]</code>, opaque <code>conversation</code>, and <code>links[]</code>.</li>'
          + '<li><b>Authoritative boundaries:</b> Draft schemas may evolve before release, and live <code>lookup</code> or Checkout remains authoritative over feeds and Ask prose.</li>'
          + '</ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Shopping Carts &amp; Cart-to-Checkout Conversion</b>. Collecting items pre-checkout without triggering payment handlers or tax finality.',
      },
      changes: [
        '+ Draft Discovery Stack & Draft main@6ebfda2 summary panel',
        '− Feed Snapshot, Ask Response & Draft & architecture trade-offs panel',
        '~ Feed snapshot point-in-time → immutable',
        '~ Grounded Q&A indicative → merchant',
      ],
      metrics: {
        calls: 3,
        snapOk: { v: 'immutable', tone: 'good' },
        grounded: { v: 'merchant', tone: 'good' },
        recs: { v: 2, tone: 'good' },
      },
      scene: scene(
        {
          maya: maya({ sub: 'kettle + Q&A' }),
          compass: compass({ sub: '3 targeted calls' }),
          hub: box(400, 178, 'Draft Discovery Stack', {
            icon: 'merge',
            tone: 'teal',
            sub: 'feed + recs + ask',
            tags: [tag('Draft main@6ebfda2', 'amber')],
          }),
          hearth: hearth({ sub: 'live lookup · MoR' }),
          recapPanel: panel(400, 388, 'Draft main@6ebfda2 summary', [
            '+ Feed: list -> manifest -> shards',
            '+ Partial fetch keeps prior copy',
            '+ Recs: similar / comp / substitute',
            '+ Ask: read-only, grounded via ids[]',
            '+ Live lookup / checkout = truth',
          ]),
        },
        {
          mToC: link('maya', 'compass', { label: 'shop + ask', fromSide: 'b', toSide: 't', tone: 'slate' }),
          cToHub: link('compass', 'hub', { label: 'Draft APIs', tone: 'blue' }),
          hubToH: link('hub', 'hearth', { label: 'live MoR', tone: 'orange', heads: 'both' }),
        },
        [{ path: ['mToC', 'cToHub', 'hubToH'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.85 }],
      ),
    },
  ],
};
