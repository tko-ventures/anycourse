import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Cast: Compass (Platform acting for Maya), Hearth & Roam (Business / Merchant of Record),
// and the catalog search, lookup, unit pricing, and context stages (notes/ucp/plan.md).
const compass = (o = {}) => box(100, 195, 'Compass', { icon: 'globe', tone: 'blue', sub: 'Maya · Platform', ...o });
const hearth = (o = {}) => box(700, 195, 'Hearth & Roam', { icon: 'cart', tone: 'orange', sub: 'catalog · MoR', ...o });

export default {
  id: 'catalog-search-lookup',
  title: 'Catalog Search, Lookup & Sale-Basis Pricing',
  summary: 'Catalog search and lookup, variant resolution, weighted quantity_unit pricing, unit_price, and context.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'precPct', label: 'Query precision', unit: '%', better: 'higher' },
    { key: 'errG', label: 'Weight drift', unit: 'g', better: 'lower' },
    { key: 'vars', label: 'Variants checked' },
    { key: 'cents', label: 'Price cents' },
  ],
  legend: ['ucp', 'profile', 'query', 'fail'],
  goals: [
    { text: 'Why broad keyword search returns wrong variants and stale prices', step: 2 },
    { text: 'How structured search filters, options, and pagination raise precision', step: 3 },
    { text: 'How batch lookup and get_product verify exact IDs before cart', step: 4 },
    { text: 'How quantity_unit integer steps prevent weighted coffee drift', step: 6 },
    { text: 'How unit_price compares shelf rates apart from quantity_unit', step: 7 },
    { text: 'How context, signals, and attribution localize queries without sessions', step: 8 },
  ],
  quiz: [
    {
      q: 'Compass sends <code>["var_kettle", "prod_missing"]</code> to <code>POST /catalog/lookup</code>, then calls <code>POST /catalog/product</code> with <code>id: "prod_missing"</code>. What does Hearth &amp; Roam return?',
      options: [
        'HTTP 200 with products: [kettle] and info message on lookup, then HTTP 200 with ucp.status: "error" (unrecoverable) on get_product',
        'HTTP 404 Not Found on both endpoints because missing catalog identifiers always trigger transport-level HTTP errors',
        'HTTP 200 with ucp.status: "error" on lookup to fail the batch, then an empty product object on get_product',
        'HTTP 200 with an empty variants array on get_product and a recoverable retry directive for prod_missing',
      ],
      answer: 0,
      why: 'Batch <code>POST /catalog/lookup</code> supports partial success: it returns found items in <code>products[]</code> plus optional <code>info</code> messages for misses. Single-resource <code>POST /catalog/product</code> returns <code>HTTP 200</code> with <code>ucp.status: "error"</code> and <code>severity: "unrecoverable"</code> so Compass does not retry the bad ID.',
    },
    {
      q: 'Maya narrows Ethiopia Yirgacheffe options via <code>POST /catalog/product</code> with <code>selected: [{"name": "Roast", "label": "Light"}, {"name": "Grind", "label": "Espresso"}]</code> and <code>preferences: ["Roast", "Grind"]</code>. No Light+Espresso option exists, while Light+Whole Bean is in stock. What happens?',
      options: [
        'Hearth & Roam rejects the call with HTTP 400 because selected combinations must match an active SKU',
        'Hearth & Roam keeps Roast=Light, drops Grind from preferences, and marks Espresso with exists: false',
        'Hearth & Roam drops Roast first because preferences relaxes left to right, returning Whole Bean',
        'Hearth & Roam builds a synthetic option combining Light and Espresso with available: false, exists: true',
      ],
      answer: 1,
      why: 'When no purchasable item matches all selections, <code>get_product</code> drops options from the end of <code>preferences</code> first (keeping <code>Roast</code> and relaxing <code>Grind</code>). Option values in the response carry <code>available: false</code> and <code>exists: false</code> for combinations absent from the catalog.',
    },
    {
      q: 'Hearth &amp; Roam prices bulk beans at <code>7200</code> cents/kg with <code>quantity_unit: {"unit": "KGM", "scale": 3, "increment": 50, "display_text": "kg"}</code>, and sells a boxed 250 g bag by <code>each</code> (<code>1800</code> cents) with <code>unit_price</code> (<code>7200</code> cents per 1 kg). How should Compass handle both?',
      options: [
        'Send quantity: 0.25 for the bulk beans and recompute the boxed bag’s unit_price locally for currency consistency',
        'Convert both items to LBR locally before checkout and treat unit_price.amount as the boxed bag line total',
        'Send integer quantity: 250 for bulk beans (1800 cents) and display the boxed bag’s 7200 unit_price untouched',
        'Multiply increment (50) by 250 steps on the bulk beans and omit quantity on the boxed bag',
      ],
      answer: 2,
      why: 'For bulk beans at <code>scale: 3</code>, <code>250</code> integer steps equals <code>0.250 kg</code> (<code>7200 × 250 × 10^-3 = 1800</code> cents). On the boxed bag, <code>unit_price.amount</code> is an authoritative shelf comparator computed once by the Business and must never be recomputed or substituted.',
    },
    {
      q: 'Compass sends <code>filters: {"price": {"max": 8000}}</code>, <code>context: {"currency": "USD", "location": "loc_mission"}</code>, observed reverse-domain <code>signals</code>, and <code>attribution: {"campaign_source": "compass"}</code>. Which statement holds?',
      options: [
        'context.location locks store inventory across sessions, while signals accepts buyer-typed claims as verified',
        'Omitting attribution triggers a 422 error unless buyer_consent disables campaign query parameters',
        'filters.price applies independently of context.currency and reserves stock inside the catalog cache',
        'filters.price uses context.currency, signals hold non-buyer observations, and checkout stays authoritative',
      ],
      answer: 3,
      why: 'Price filter bounds are denominated in <code>context.currency</code>, and <code>signals</code> must carry platform-observed or verified attestation data rather than buyer-asserted claims. Catalog responses are non-binding localization hints, so binding stock and eligibility checks happen at checkout.',
    },
  ],
  steps: [
    {
      short: 'Catalog ask',
      chapter: 'setup',
      title: 'Compass searches Hearth & Roam for coffee and a kettle',
      body: [
        'Maya asks Compass for single-origin Ethiopia Yirgacheffe whole-bean coffee and a pour-over kettle from Hearth &amp; Roam.',
        'Compass reads Hearth &amp; Roam’s Business Profile and finds <code>dev.ucp.shopping.catalog.search</code>. It binds to REST (<code>POST /catalog/search</code>) and MCP (<code>search_catalog</code>).',
        'Starting cleanly with one <code>6500</code>-cent kettle match, Compass queries Hearth &amp; Roam’s catalog directly over HTTPS instead of scraping HTML pages.',
      ],
      callout: {
        kind: 'insight',
        text: 'Catalog operations return live Business listings over REST or MCP, while checkout remains the authoritative transaction boundary.',
      },
      metrics: { precPct: 100, errG: 0, vars: 1, cents: 6500 },
      scene: scene(
        {
          compass: compass(),
          searchBox: box(400, 195, 'Catalog Search', {
            icon: 'search',
            tone: 'teal',
            sub: 'REST POST / MCP tool',
            tags: [tag('v2026-08-25', 'teal')],
          }),
          hearth: hearth(),
          setupPanel: panel(400, 385, 'dev.ucp.shopping.catalog.search', [
            '+ REST: POST /catalog/search',
            '+ MCP:  search_catalog tool',
            '  Ask:  Pour-Over Kettle (6500c)',
            '      + Ethiopia whole beans',
          ]),
        },
        {
          cToS: link('compass', 'searchBox', { label: 'query / tool', tone: 'blue' }),
          sToH: link('searchBox', 'hearth', { label: 'live catalog', tone: 'orange', heads: 'both' }),
        },
        [{ path: ['cToS', 'sToH'], kind: 'query', bounce: true, back: 'ucp', rate: 0.9 }],
      ),
    },
    {
      short: 'Text sprawl',
      chapter: 'problem',
      title: 'Broad keyword search leaks mismatched grinds and stale prices',
      body: [
        'Next, Compass runs a broad text query for <code>"coffee"</code>. Each catalog product holds one or more <span class="term">variant</span> records: specific purchasable option sets like grind or size, each with its own price and availability.',
        'Without structured constraints, keyword sprawl returns <code>12</code> mixed hits. Espresso grinds, decaf pods, and out-of-stock bags crowd out whole beans.',
        'Worse, a stale cached kettle price shows <code>5900</code> cents instead of <code>6500</code> cents. Only 3 of 12 results fit Maya’s ask, dropping precision to <code>25%</code>.',
      ],
      callout: {
        kind: 'warn',
        text: 'Unfiltered text search and stale scraped caches mix wrong options, unavailable stock, and outdated prices.',
      },
      changes: [
        '+ Keyword Sprawl box & Unfiltered search pitfalls panel',
        '− Catalog Search & dev.ucp.shopping.catalog.search panel',
        '~ Query precision 100% → 25%',
        '~ Variants checked 1 → 12',
        '~ Price cents 6500 → 5900',
      ],
      metrics: { precPct: { v: 25, tone: 'bad' }, errG: 0, vars: 12, cents: { v: 5900, tone: 'warn' } },
      scene: scene(
        {
          compass: compass({ sub: 'query: "coffee"' }),
          sprawlBox: box(400, 195, 'Keyword Sprawl', {
            icon: 'alert',
            tone: 'red',
            state: 'hot',
            sub: '12 mixed results',
            tags: [tag('25% precision', 'red')],
          }),
          hearth: hearth({ sub: 'stale cache · 5900¢', tags: [tag('price mismatch', 'red')] }),
          sprawlPanel: panel(400, 385, 'Unfiltered search pitfalls', [
            '! espresso + decaf grinds mixed',
            '! out-of-stock items in page 1',
            '! stale kettle cache: 5900c',
            '! only 3 of 12 match Maya',
          ]),
        },
        {
          cToSprawl: link('compass', 'sprawlBox', { label: 'text: "coffee"', tone: 'blue' }),
          sprawlErr: link('sprawlBox', 'hearth', { label: '12 noisy hits', style: 'fail' }),
        },
        [
          { path: ['cToSprawl'], kind: 'query', rate: 0.8 },
          { path: ['sprawlErr'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Filters',
      chapter: 'solution',
      title: 'Structured filters, options, and pagination raise precision',
      body: [
        'Compass narrows the query using <code>filters</code> (<code>categories</code> plus a price cap) combined with AND logic, plus cursor <code>pagination</code> (<code>limit: 4</code>, opaque <code>cursor</code>, <code>has_next_page</code>).',
        'Hearth &amp; Roam returns <code>Product</code> entries whose ordered <code>variants[]</code> include <code>options[]</code> using the <code>selected_option</code> shape (<code>name</code>, <code>label</code>) and an <code>availability</code> object (<code>available</code>, <code>status</code>).',
        'Filtering to in-stock whole-bean coffee and kettles trims the check to <code>4</code> relevant hits. Kettle pricing refreshes to <code>6500</code> cents and precision reaches <code>100%</code>.',
      ],
      callout: {
        kind: 'tip',
        text: '<code>pagination.limit</code> is a requested ceiling, not a promise: Businesses may return fewer items and Platforms follow <code>has_next_page</code>.',
      },
      changes: [
        '+ Filtered Search box & Filtered search contract panel',
        '− Keyword Sprawl & Unfiltered search pitfalls panel',
        '~ Query precision 25% → 100%',
        '~ Variants checked 12 → 4',
        '~ Price cents 5900 → 6500',
      ],
      metrics: { precPct: { v: 100, tone: 'good' }, errG: 0, vars: 4, cents: 6500 },
      scene: scene(
        {
          compass: compass({ sub: 'filters + cursor' }),
          filterBox: box(400, 195, 'Filtered Search', {
            icon: 'filter',
            tone: 'teal',
            sub: 'AND filters · cursor',
            tags: [tag('100% precision', 'green')],
          }),
          hearth: hearth({ sub: '4 matching variants' }),
          filterPanel: panel(400, 385, 'Filtered search contract', [
            '+ filters: categories & price max',
            '+ pagination: cursor, limit: 4',
            '+ options[]: Whole Bean',
            '+ availability.available: true',
          ]),
        },
        {
          cToF: link('compass', 'filterBox', { label: '/catalog/search', tone: 'blue' }),
          fToH: link('filterBox', 'hearth', { label: '4 variants', tone: 'teal', heads: 'both' }),
        },
        [{ path: ['cToF', 'fToH'], kind: 'query', bounce: true, back: 'ucp', rate: 0.9 }],
      ),
    },
    {
      short: 'Lookup API',
      chapter: 'technique',
      title: 'Batch lookup and get_product verify exact IDs before cart',
      body: [
        'Once Compass knows candidate IDs, it calls <code>dev.ucp.shopping.catalog.lookup</code>. A <span class="term">lookup</span> resolves known product or variant identifiers directly without text-relevance ranking.',
        'Batch <code>POST /catalog/lookup</code> (MCP <code>lookup_catalog</code>) accepts at least 10 <code>ids[]</code> in any order. It tags every variant with <code>inputs[]</code> (<code>id</code>, <code>match: "exact" | "featured"</code>) for correlation.',
        'For Maya’s kettle, <code>POST /catalog/product</code> (<code>get_product</code>) narrows <code>selected</code> options via <code>preferences</code>. It returns <code>available</code> and <code>exists</code> flags per value (<code>2</code> finalists, <code>6500</code> cents).',
      ],
      callout: {
        kind: 'tip',
        text: 'Batch <code>/catalog/lookup</code> reports missing IDs via <code>info</code> messages, while <code>/catalog/product</code> returns <code>ucp.status: "error"</code> (<code>unrecoverable</code>).',
      },
      changes: [
        '+ dev.ucp.shopping.catalog.lookup zone, Batch Lookup & Get Product boxes & Lookup vs get_product panel',
        '− Filtered Search & Filtered search contract panel',
        '~ Variants checked 4 → 2',
      ],
      metrics: { precPct: 100, errG: 0, vars: 2, cents: 6500 },
      scene: scene(
        {
          compass: compass({ y: 185, sub: 'exact ID checks' }),
          lookupZone: zone(400, 178, 250, 224, 'dev.ucp.shopping.catalog.lookup', { tone: 'teal' }),
          batchBox: box(400, 122, 'Batch Lookup', {
            icon: 'layers',
            tone: 'teal',
            sub: 'POST /catalog/lookup',
          }),
          prodBox: box(400, 236, 'Get Product', {
            icon: 'code',
            tone: 'blue',
            sub: 'POST /catalog/product',
          }),
          hearth: hearth({ y: 185, sub: '2 IDs verified' }),
          lookupPanel: panel(400, 392, 'Lookup vs get_product', [
            '+ lookup: ids[] -> inputs[].match',
            '+ product: id + selected + prefs',
            '+ options: available & exists',
            '# missing id -> error on product',
          ]),
        },
        {
          cToBatch: link('compass', 'batchBox', { label: 'ids[]', fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.35, tone: 'teal' }),
          cToProd: link('compass', 'prodBox', { label: 'id + selected', fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.35, tone: 'blue' }),
          batchToH: link('batchBox', 'hearth', { label: 'inputs[]', fromSide: 'r', toSide: 'l', toShift: -10, mid: 0.65, tone: 'teal', heads: 'both' }),
          prodToH: link('prodBox', 'hearth', { label: 'option matrix', fromSide: 'r', toSide: 'l', toShift: 10, mid: 0.65, tone: 'orange', heads: 'both' }),
        },
        [
          { path: ['cToBatch', 'batchToH'], kind: 'query', bounce: true, back: 'ucp', rate: 0.8 },
          { path: ['cToProd', 'prodToH'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Weight drift',
      chapter: 'problem',
      title: 'Weight-priced coffee confuses bag size with comparison rate',
      body: [
        'Now Maya selects Hearth &amp; Roam’s bulk Ethiopia Yirgacheffe beans, sold by weight at <code>7200</code> cents per kilogram (<code>$7.20</code> per 100 g).',
        'Without sale-basis metadata, Compass mistakes the 100 g shelf rate for one bag. It sends <code>quantity: 1</code> at <code>720</code> cents, or an imprecise float <code>0.25</code>.',
        'Maya expects <code>250 g</code> while the request prices <code>100 g</code>. That leaves <code>150 g</code> of weight drift and a <code>1080</code>-cent underquote (<code>720</code> vs <code>1800</code> cents).',
      ],
      callout: {
        kind: 'warn',
        text: 'Never guess whether a weight-sold item’s quantity means bags, grams, or kilograms, and never send floating-point weights.',
      },
      changes: [
        '+ Weight Ambiguity box & Ambiguous weighted coffee panel',
        '− dev.ucp.shopping.catalog.lookup zone, Batch Lookup, Get Product & Lookup vs get_product panel',
        '~ Weight drift 0 → 150g',
        '~ Variants checked 2 → 1',
        '~ Price cents 6500 → 720',
      ],
      metrics: { precPct: 100, errG: { v: 150, tone: 'bad' }, vars: 1, cents: { v: 720, tone: 'bad' } },
      scene: scene(
        {
          compass: compass({ sub: 'wants 250g · qty 1' }),
          ambigBox: box(400, 195, 'Weight Ambiguity', {
            icon: 'alert',
            tone: 'red',
            state: 'hot',
            sub: '100g rate vs 250g bag',
            tags: [tag('150g drift', 'red')],
          }),
          hearth: hearth({ sub: '7200¢/kg · steps', state: 'down', tone: 'red' }),
          ambigPanel: panel(400, 385, 'Ambiguous weighted coffee', [
            '! Maya wants: 250g whole beans',
            '! Rate seen:  $7.20 / 100g (720c)',
            '! Sent qty=1 -> 100g priced',
            '! Drift: 150g (720c vs 1800c)',
          ]),
        },
        {
          cToAmbig: link('compass', 'ambigBox', { label: 'qty: 1 (or 0.25)', tone: 'blue' }),
          ambigFail: link('ambigBox', 'hearth', { label: '150g drift', style: 'fail' }),
        },
        [
          { path: ['cToAmbig'], kind: 'ucp', rate: 0.8 },
          { path: ['ambigFail'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Sale basis',
      chapter: 'solution',
      title: 'quantity_unit defines exact integer steps for weighted goods',
      body: [
        'Hearth &amp; Roam eliminates weight drift by publishing <code>variants[].quantity_unit</code>: <code>unit: "KGM"</code>, <code>scale: 3</code>, <code>increment: 50</code>, and <code>display_text: "kg"</code>.',
        'One integer step equals <code>10^-3 kg</code> (<code>1 g</code>), and <code>increment: 50</code> advises ordering in 50 g steps. Compass sends integer <code>quantity: 250</code> (<code>0.250 kg</code>), cutting weight drift to <code>0 g</code>.',
        'Variant <code>price.amount</code> (<code>7200</code> cents) quotes per whole <code>unit</code> (1 kg). Hearth &amp; Roam computes <code>7200 × 250 × 10<sup>-3</sup></code> equal to <code>1800</code> cents exact.',
      ],
      callout: {
        kind: 'tip',
        text: 'Counted items omit <code>quantity_unit</code> to encode the default <code>each</code> basis (<code>C62</code>, <code>scale: 0</code>), while <code>increment</code> stays advisory merchandising policy.',
      },
      changes: [
        '+ Sale Basis box & variants[].quantity_unit panel',
        '− Weight Ambiguity & Ambiguous weighted coffee panel',
        '~ Weight drift 150 → 0g',
        '~ Price cents 720 → 1800',
      ],
      metrics: { precPct: 100, errG: { v: 0, tone: 'good' }, vars: 1, cents: 1800 },
      scene: scene(
        {
          compass: compass({ sub: '50g step · qty 250' }),
          saleBox: box(400, 195, 'Sale Basis', {
            icon: 'table',
            tone: 'teal',
            sub: 'quantity_unit · scale 3',
            tags: [tag('0g drift · 1800¢', 'green')],
          }),
          hearth: hearth({ sub: '7200¢/kg -> 1800¢' }),
          salePanel: panel(400, 385, 'variants[].quantity_unit', [
            '+ unit: "KGM", scale: 3 (1 g)',
            '+ increment: 50, display: "kg"',
            '+ quantity: 250 -> 0.250 kg',
            '+ 7200c x 250 x 10^-3 = 1800c',
          ]),
        },
        {
          cToSale: link('compass', 'saleBox', { label: 'quantity: 250', tone: 'blue' }),
          saleToH: link('saleBox', 'hearth', { label: '1800c exact', tone: 'teal', heads: 'both' }),
        },
        [{ path: ['cToSale', 'saleToH'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.9 }],
      ),
    },
    {
      short: 'Unit price',
      chapter: 'technique',
      title: 'unit_price gives shelf comparisons without changing sale basis',
      body: [
        'Hearth &amp; Roam also sells a pre-packed 250 g pouch by <code>each</code> (<code>price: 1800</code> cents). It carries a <span class="term">unit_price</span>: a display comparator showing price per normalized measure.',
        'On that pouch, <code>unit_price</code> sets <code>measure</code> to <code>250</code> (<code>KGM</code>, <code>scale: 3</code>) and <code>reference</code> to <code>1</code> (<code>KGM</code>, <code>scale: 0</code>). Both variants display <code>7200</code> cents per kilogram.',
        'Both <code>measure.unit</code> and <code>reference.unit</code> must match, and <code>unit_price.currency</code> must match <code>price.currency</code> without cross-unit conversion.',
      ],
      callout: {
        kind: 'tip',
        text: 'Hearth &amp; Roam computes and rounds <code>unit_price.amount</code> once; Compass displays that rate authoritatively and must never recompute it.',
      },
      changes: [
        '+ Sale Basis box, Unit Price box & quantity_unit vs unit_price panel',
        '− Sale Basis & variants[].quantity_unit panel',
        '~ Variants checked 1 → 2',
        '~ Price cents 1800 → 7200',
      ],
      metrics: { precPct: 100, errG: 0, vars: 2, cents: 7200 },
      scene: scene(
        {
          compass: compass({ y: 185, sub: 'compares 250g' }),
          qtyUnitBox: box(400, 112, 'Sale Basis', {
            icon: 'table',
            tone: 'teal',
            sub: 'quantity_unit · qty & price',
          }),
          unitPriceBox: box(400, 236, 'Unit Price', {
            icon: 'chart',
            tone: 'blue',
            sub: 'unit_price · 7200¢ / 1 kg',
            tags: [tag('shelf rate', 'teal')],
          }),
          hearth: hearth({ y: 185, sub: '7200¢/kg fixed' }),
          upPanel: panel(400, 392, 'quantity_unit vs unit_price', [
            '+ quantity_unit: sale basis',
            '+ unit_price: shelf comparator',
            '+ measure:   250 KGM (scale 3)',
            '+ reference: 1   KGM (scale 0)',
            '# same unit & currency · fixed',
          ]),
        },
        {
          cToQty: link('compass', 'qtyUnitBox', { label: 'order steps', fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.35, tone: 'teal' }),
          cToUp: link('compass', 'unitPriceBox', { label: 'compare', fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.35, tone: 'blue' }),
          qtyToH: link('qtyUnitBox', 'hearth', { label: '1800c line', fromSide: 'r', toSide: 'l', toShift: -10, mid: 0.65, tone: 'teal', heads: 'both' }),
          upToH: link('unitPriceBox', 'hearth', { label: '7200c/kg', fromSide: 'r', toSide: 'l', toShift: 10, mid: 0.65, tone: 'orange', heads: 'both' }),
        },
        [
          { path: ['cToQty', 'qtyToH'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.8 },
          { path: ['cToUp', 'upToH'], kind: 'query', bounce: true, back: 'ucp', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Context',
      chapter: 'technique',
      title: 'Context, signals, and attribution tailor results without sessions',
      body: [
        'To localize calls without stateful sessions, Compass sends <span class="term">context</span>: provisional buyer hints. These include locality, <code>location</code> (a store ID), <code>currency</code>, and reverse-domain <code>eligibility</code> claims.',
        'Price filters use <code>context.currency</code>, so Hearth &amp; Roam filters cleanly and returns Maya’s kettle plus 250 g beans (<code>8300</code> cents combined).',
        'Compass pairs those hints with observed reverse-domain <code>signals</code> (client IP, user agent, or signed device attestations, never buyer claims). String-encoded <code>attribution</code> markers travel alongside them.',
      ],
      callout: {
        kind: 'insight',
        text: '<code>context</code> and <code>attribution</code> remain non-binding hints: Hearth &amp; Roam verifies stock, pricing, and member eligibility at checkout.',
      },
      changes: [
        '+ Context box, Signals & Attribution box & Stateless request fields panel',
        '− Sale Basis, Unit Price & quantity_unit vs unit_price panel',
        '~ Price cents 7200 → 8300',
      ],
      metrics: { precPct: 100, errG: 0, vars: 2, cents: 8300 },
      scene: scene(
        {
          compass: compass({ y: 185, sub: 'hints + IP' }),
          ctxBox: box(400, 112, 'Context', {
            icon: 'globe',
            tone: 'teal',
            sub: 'currency · loc · eligibility',
          }),
          sigBox: box(400, 236, 'Signals & Attribution', {
            icon: 'shield',
            tone: 'amber',
            sub: 'observed env · UTM strings',
          }),
          hearth: hearth({ y: 185, sub: '8300¢ basket' }),
          ctxPanel: panel(400, 392, 'Stateless request fields', [
            '+ context: country, loc, currency',
            '+ eligibility: reverse-domain',
            '+ signals: observed IP / attest',
            '+ attribution: string query tags',
          ]),
        },
        {
          cToCtx: link('compass', 'ctxBox', { label: 'buyer hints', fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.35, tone: 'teal' }),
          cToSig: link('compass', 'sigBox', { label: 'IP + UTM', fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.35, tone: 'amber' }),
          ctxToH: link('ctxBox', 'hearth', { label: 'USD · local', fromSide: 'r', toSide: 'l', toShift: -10, mid: 0.65, tone: 'teal', heads: 'both' }),
          sigToH: link('sigBox', 'hearth', { label: 'abuse check', fromSide: 'r', toSide: 'l', toShift: 10, mid: 0.65, tone: 'orange', heads: 'both' }),
        },
        [
          { path: ['cToCtx', 'ctxToH'], kind: 'query', bounce: true, back: 'ucp', rate: 0.8 },
          { path: ['cToSig', 'sigToH'], kind: 'profile', bounce: true, back: 'ucp', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Sync limits',
      chapter: 'tradeoff',
      title: 'Live search stays fresh but hits rate walls at bulk scale',
      body: [
        'Synchronous search and lookup keep prices and availability live-fresh with zero feed ingestion, ideal for Maya’s two-item shop at Hearth &amp; Roam.',
        'However, crawling a 100,000-SKU catalog or polling 1,000 stores via paginated <code>POST /catalog/search</code> and <code>POST /catalog/lookup</code> hits HTTP <code>429</code> rate limits and tail latency.',
        'In this illustrative 100-variant crawl, throttled pages leave coverage at <code>60%</code>. Store location endpoints and upcoming Draft bulk feeds solve wide-scale indexing cleanly.',
      ],
      callout: {
        kind: 'warn',
        text: 'Use live <code>search</code> and <code>lookup</code> for interactive buyer queries and pre-checkout checks, not continuous multi-store catalog crawling.',
      },
      changes: [
        '+ Rate & Latency Wall box & Sync search/lookup trade-offs panel',
        '− Context, Signals & Attribution & Stateless request fields panel',
        '~ Query precision 100% → 60%',
        '~ Variants checked 2 → 100',
      ],
      metrics: { precPct: { v: 60, tone: 'warn' }, errG: 0, vars: 100, cents: 8300 },
      scene: scene(
        {
          compass: compass({ sub: '1,000-store crawl' }),
          rateGate: box(400, 195, 'Rate & Latency Wall', {
            icon: 'clock',
            tone: 'red',
            state: 'hot',
            sub: 'HTTP 429 · 100k+ SKUs',
            tags: [tag('60% paged', 'red')],
          }),
          hearth: hearth({ sub: 'throttled · 429' }),
          tradePanel: panel(400, 385, 'Sync search/lookup trade-offs', [
            '+ Live price & stock on demand',
            '+ Zero feed pipeline for 2 items',
            '! 100k SKUs / 1k stores -> 429',
            '# Bulk feeds (Draft) scale crawl',
          ]),
        },
        {
          cToGate: link('compass', 'rateGate', { label: '100k SKU crawl', tone: 'blue' }),
          gateFail: link('rateGate', 'hearth', { label: '429 Too Many Req', style: 'fail' }),
        },
        [
          { path: ['cToGate'], kind: 'query', rate: 1.2 },
          { path: ['gateFail'], kind: 'fail', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap: search, lookup, sale basis, and stateless context',
      body: [
        '<ul class="takeaways">'
          + '<li><b>Search &amp; filters:</b> <code>dev.ucp.shopping.catalog.search</code> pairs AND-combined <code>filters</code>, <code>selected_option</code> labels, <code>availability</code>, and cursor <code>pagination</code>.</li>'
          + '<li><b>Authoritative lookup:</b> <code>POST /catalog/lookup</code> resolves <code>ids[]</code> with <code>inputs[].match</code> correlation, while <code>POST /catalog/product</code> drives option selection.</li>'
          + '<li><b>Sale-basis units:</b> <code>quantity_unit</code> defines integer <code>10^-scale</code> steps plus advisory <code>increment</code> so <code>price × quantity × 10^-scale</code> stays exact.</li>'
          + '<li><b>Unit price comparators:</b> <code>unit_price</code> displays shelf rates using matching units and currency, computed once by the Business.</li>'
          + '<li><b>Stateless context &amp; scale:</b> <code>context</code>, observed <code>signals</code>, and <code>attribution</code> localize live calls without sessions, leaving bulk indexing to feeds.</li>'
          + '</ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Store Locations, Operating Hours &amp; Context</b>. Discovering Hearth &amp; Roam cafés and correlating physical stores into shopping.',
      },
      changes: [
        '+ Catalog Flow Hub & v2026-08-25 catalog summary panel',
        '− Rate & Latency Wall & Sync search/lookup trade-offs panel',
        '~ Query precision 60% → 100%',
        '~ Variants checked 100 → 2',
      ],
      metrics: { precPct: { v: 100, tone: 'good' }, errG: { v: 0, tone: 'good' }, vars: 2, cents: 8300 },
      scene: scene(
        {
          compass: compass({ sub: 'REST / MCP caller' }),
          catHub: box(400, 195, 'Catalog Flow Hub', {
            icon: 'layers',
            tone: 'teal',
            sub: 'search -> lookup -> unit',
            tags: [tag('0g drift · 100%', 'green')],
          }),
          hearth: hearth({ sub: 'MoR · 8300¢ exact' }),
          recapPanel: panel(400, 385, 'v2026-08-25 catalog summary', [
            '+ search: filters + cursor paging',
            '+ lookup/product: IDs + options',
            '+ quantity_unit: integer steps',
            '+ unit_price + context/signals',
          ]),
        },
        {
          cToHub: link('compass', 'catHub', { label: 'search / lookup', tone: 'blue' }),
          hubToH: link('catHub', 'hearth', { label: 'exact basket', tone: 'orange', heads: 'both' }),
        },
        [{ path: ['cToHub', 'hubToH'], kind: 'query', bounce: true, back: 'ucp', rate: 0.9 }],
      ),
    },
  ],
};
