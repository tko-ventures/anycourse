import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Cast: Maya (shopper), Compass (Platform), Hearth & Roam's 3 SF cafés (locations),
// and the Common/Shopping protocol handlers (icons & tones per notes/ucp/plan.md).
const maya = (o = {}) =>
  box(88, 110, 'Maya', { icon: 'user', tone: 'slate', sub: 'San Francisco', ...o });

const compass = (o = {}) =>
  box(88, 238, 'Compass', { icon: 'globe', tone: 'blue', sub: 'Platform', ...o });

const sfZone = (o = {}) =>
  zone(665, 195, 254, 344, 'Hearth & Roam · SF', {
    tone: 'orange',
    sub: '3 cafés',
    ...o,
  });

const soma = (o = {}) =>
  box(665, 92, 'SoMa Kiosk', { icon: 'box', tone: 'teal', sub: '0.5 km · Howard St', ...o });

const mission = (o = {}) =>
  box(665, 196, 'Mission Roastery', { icon: 'box', tone: 'teal', sub: '0.8 km · Valencia', ...o });

const marina = (o = {}) =>
  box(665, 300, 'Marina Bar', { icon: 'box', tone: 'teal', sub: '4.3 km · Chestnut', ...o });

export default {
  id: 'location-omnichannel',
  title: 'Store Locations, Operating Hours & Context',
  summary: 'Discovering nearby stores, evaluating deterministic hours and exceptions, and scoping shopping context.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'stores', label: 'Stores found' },
    { key: 'closedErr', label: 'Closed hits', better: 'lower' },
    { key: 'km', label: 'Nearest km', better: 'lower' },
    { key: 'ctxOk', label: 'Context bound' },
  ],
  legend: ['ucp', 'query', 'profile', 'fail'],
  goals: [
    { text: 'Why online-only catalog search misses physical stores and holiday closures', step: 2 },
    { text: 'How the location capability discovers stores via search and lookup', step: 3 },
    { text: 'How explicit distance and serves relations replace vague text queries', step: 4 },
    { text: 'How deterministic operating hours evaluate in the store’s timezone', step: 5 },
    { text: 'How exception hours override weekly schedules on local dates', step: 6 },
    { text: 'How context.location binds a store into catalog, cart, and checkout', step: 8 },
  ],
  quiz: [
    {
      q: 'Compass sends <code>POST /locations/search</code> with <code>query: "cafes within 1 km"</code>, an explicit <code>distance</code> (<code>max: 2000</code>), and <code>context.postal_code: "94110"</code>, while omitting <code>distance.center</code>. What must Hearth &amp; Roam do?',
      options: [
        'Derive distance.center from context.postal_code and clamp max down to 1000 meters from the query text',
        'Reject the request as invalid because distance requires an explicit center without context or IP fallback',
        'Ignore the distance predicate and evaluate only query text against locations in postal code 94110',
        'Copy coordinates from serves.point if omitted, or default to the nearest store inside 94110',
      ],
      answer: 1,
      why: 'Under <code>dev.ucp.common.location.search</code>, <code>distance</code> requires both <code>center</code> and <code>max</code>. A Business must never infer a missing center from <code>context</code>, <code>signals</code>, IP address, or <code>serves</code>, and free-text <code>query</code> never creates or overrides explicit spatial predicates.',
    },
    {
      q: 'On Monday May 25, <code>SoMa Kiosk</code> (<code>America/Los_Angeles</code>) lists regular Monday <code>hours</code> <code>07:00–19:00</code> plus an <code>exception_hours</code> entry for <code>2026-05-25</code> with <code>opens: "08:00"</code>, <code>closes: "14:00"</code>, and <code>title: "Open Holiday"</code>. Compass filters with <code>open_at: "2026-05-25T23:30:00Z"</code> (<code>16:30</code> PDT). How does Hearth &amp; Roam evaluate SoMa Kiosk?',
      options: [
        'Exclude SoMa Kiosk because exception_hours replaces Monday’s weekly schedule at local midnight and closes at 14:00',
        'Return SoMa Kiosk as open because weekly hours 07:00–19:00 union with the shorter holiday shift',
        'Return SoMa Kiosk as open because the exception title says "Open Holiday" and no closure was flagged',
        'Evaluate 23:30 UTC directly against 08:00–14:00 before converting to America/Los_Angeles',
      ],
      answer: 0,
      why: 'An <code>exception_hours</code> entry replaces regular weekly <code>hours</code> on every covered local date starting at local midnight. Converting <code>23:30Z</code> to <code>America/Los_Angeles</code> gives <code>16:30</code> PDT, past <code>14:00</code>, and presentation <code>title</code> fields never determine open status.',
    },
    {
      q: 'Compass runs <code>POST /locations/search</code> with <code>filters.items: ["var_kettle", "var_beans"]</code> and <code>filters.amenities</code> requiring in-store pickup, and gets <code>Mission Roastery</code> back. What does this response prove?',
      options: [
        'Both items are reserved at Mission Roastery for Maya’s requested pickup time and can check out together',
        'Hearth &amp; Roam guarantees both items can be fulfilled together via pickup without revalidation at Checkout',
        'Mission Roastery currently carries both items and advertises the pickup amenity key, evaluated independently',
        'Mission Roastery matched the amenity description text and at least one of the two item IDs',
      ],
      answer: 2,
      why: '<code>filters.items</code> and <code>filters.amenities</code> combine with AND and evaluate independently: both items are currently available at Mission Roastery and its <code>amenities{}</code> map contains the exact pickup key. Proving both items can transact together via pickup requires Catalog or Checkout fulfillment revalidation.',
    },
    {
      q: 'Compass threads <code>loc_mission</code> into Cart <code>context.location</code>, converts Cart to Checkout, and sets <code>selected_destination_id: "loc_mission"</code> on pickup. Between discovery and Checkout update, the last kettle at Mission Roastery sells out. What must Hearth &amp; Roam do?',
      options: [
        'Automatically switch selected_destination_id to Marina Bar so Checkout completes in one round trip',
        'Honor the earlier location search response as an inventory hold and confirm pickup anyway',
        'Drop pickup from Checkout silently and convert the order to standard shipping without an error',
        'Leave Checkout unchanged and return a recoverable error pointing to selected_destination_id',
      ],
      answer: 3,
      why: 'Location discovery and <code>context.location</code> are provisional signals that never reserve stock. When revalidation fails for a submitted <code>selected_destination_id</code>, Hearth &amp; Roam must not silently substitute another store; it leaves Checkout unchanged and returns a <code>recoverable</code> error targeting <code>selected_destination_id</code>.',
    },
  ],
  steps: [
    {
      short: 'Walk home',
      chapter: 'setup',
      title: 'Maya wants local pickup on her walk home in San Francisco',
      body: [
        'Maya is walking home in San Francisco at <code>16:30</code> PDT on Memorial Day. She asks Compass which nearby Hearth &amp; Roam café carries her Pour-Over Kettle and Whole-Bean Coffee for pickup today.',
        'Hearth &amp; Roam runs a central online warehouse plus three San Francisco cafés. Those stores are <code>SoMa Kiosk</code> (<code>0.5 km</code>), <code>Mission Roastery</code> (<code>0.8 km</code>), and <code>Marina Bar</code> (<code>4.3 km</code>).',
        'Compass must pick an open store within a <code>2 km</code> walk that stocks both items.',
      ],
      callout: {
        kind: 'insight',
        text: 'Online retail answers what Hearth &amp; Roam sells; omnichannel pickup requires knowing which store is nearby, open, and stocked.',
      },
      metrics: { stores: 0, closedErr: 0, km: null, ctxOk: 'none' },
      scene: scene(
        {
          maya: maya(),
          compass: compass({ sub: '2 km · 16:30' }),
          hearth: box(368, 174, 'Hearth & Roam', {
            icon: 'cart',
            tone: 'orange',
            sub: 'hearthandroam.example',
          }),
          sfZone: sfZone(),
          soma: soma({ state: 'dim' }),
          mission: mission({ state: 'dim' }),
          marina: marina({ state: 'dim' }),
          setupPanel: panel(275, 422, 'Maya’s pickup request', [
            '> Items: Kettle + Beans (250g)',
            '> Radius: <= 2.0 km walk (SF)',
            '> Time:   May 25, 16:30 PDT',
            '# Stores unqueried so far',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'pickup near me?', fromSide: 'b', toSide: 't', tone: 'slate' }),
          probe: link('compass', 'hearth', { label: 'catalog?', style: 'dashed', tone: 'blue' }),
          toStores: link('hearth', 'mission', { label: '3 SF cafés', style: 'off', tone: 'orange' }),
        },
        [{ path: ['ask', 'probe'], kind: 'query', rate: 0.7 }],
      ),
    },
    {
      short: 'Blind catalog',
      chapter: 'problem',
      title: 'Online-only catalog search misses store stock and holiday hours',
      body: [
        'Without physical store discovery, Compass calls <code>dev.ucp.shopping.catalog.search</code> without a store target. Hearth &amp; Roam returns central warehouse availability <code>12 km</code> away, leaving <code>0</code> walkable stores.',
        'Compass then scrapes an old web store list and routes Maya <code>0.5 km</code> to <code>SoMa Kiosk</code>, the closest café.',
        'On Memorial Day, <code>SoMa Kiosk</code> closed early at <code>14:00</code>. Maya reaches a locked door, causing <code>1</code> closed-store hit.',
      ],
      callout: {
        kind: 'warn',
        text: 'Scraped store pages lag behind real-time inventory and holiday schedule changes, eroding buyer trust.',
      },
      changes: [
        '+ Warehouse Stock, Scraped Directory & Why blind lookup fails panel',
        '− Maya’s pickup request panel',
        '~ Closed hits 0 → 1',
        '~ Nearest km unset → 0.5',
      ],
      metrics: { stores: 0, closedErr: { v: 1, tone: 'bad' }, km: 0.5, ctxOk: 'none' },
      scene: scene(
        {
          maya: maya(),
          compass: compass({ sub: 'stale HTML' }),
          hearth: box(368, 96, 'Hearth & Roam', {
            icon: 'cart',
            tone: 'orange',
            sub: 'online catalog only',
          }),
          warehouse: box(368, 200, 'Warehouse Stock', {
            icon: 'db',
            tone: 'slate',
            sub: '12 km · shipping only',
          }),
          scraper: box(368, 304, 'Scraped Directory', {
            icon: 'alert',
            tone: 'red',
            state: 'hot',
            sub: 'stale web schedule',
          }),
          sfZone: sfZone({ sub: '1 closed hit' }),
          soma: soma({
            state: 'down',
            tone: 'red',
            sub: '0.5 km · closed 14:00',
            tags: [tag('1 closed hit', 'red')],
          }),
          mission: mission({ state: 'dim', sub: '0.8 km · unchecked' }),
          marina: marina({ state: 'dim', sub: '4.3 km · unchecked' }),
          probPanel: panel(275, 424, 'Why blind lookup fails', [
            '! Catalog hits warehouse (12 km)',
            '! Scraped page ignores holiday',
            '! SoMa Kiosk closed at 14:00',
            '! Closed hits: 1 · Stores: 0',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'pickup today', fromSide: 'b', toSide: 't', tone: 'slate' }),
          catOnly: link('compass', 'hearth', { label: 'catalog API', fromSide: 'r', fromShift: -12, toSide: 'l', tone: 'blue' }),
          whHit: link('hearth', 'warehouse', { label: 'warehouse', fromSide: 'b', toSide: 't', tone: 'slate' }),
          tryScrape: link('compass', 'scraper', { label: 'stale HTML', fromSide: 'r', fromShift: 12, toSide: 'l', tone: 'red' }),
          badStore: link('scraper', 'soma', { label: 'closed!', style: 'fail', fromSide: 'r', toSide: 'l' }),
        },
        [
          { path: ['ask', 'catOnly', 'whHit'], kind: 'query', rate: 0.65 },
          { path: ['tryScrape', 'badStore'], kind: 'fail', rate: 0.85 },
        ],
      ),
    },
    {
      short: 'Location API',
      chapter: 'solution',
      title: 'The location capability exposes physical stores via search and lookup',
      body: [
        'Hearth &amp; Roam fixes scraping by advertising the <span class="term">location capability</span> in <code>/.well-known/ucp</code> under <code>services["dev.ucp.common"]</code>, a vertical-agnostic interface for discovering and retrieving physical locations.',
        'It defines <code>dev.ucp.common.location.search</code> (REST <code>POST /locations/search</code> or MCP <code>search_locations</code>) and <code>dev.ucp.common.location.lookup</code> (<code>POST /locations/lookup</code> or <code>lookup_locations</code>).',
        'Compass queries authoritative store records and finds all <code>3</code> cafés while keeping private dark hubs hidden.',
      ],
      callout: {
        kind: 'insight',
        text: 'Discovery responses report provisional current terms; final pickup availability still requires revalidation at Checkout.',
      },
      changes: [
        '+ /.well-known/ucp, Common Service & Location capability bindings panel',
        '− Hearth & Roam, Warehouse Stock, Scraped Directory & Why blind lookup fails panel',
        '~ Stores found 0 → 3',
      ],
      metrics: { stores: 3, closedErr: 1, km: 0.5, ctxOk: 'none' },
      scene: scene(
        {
          maya: maya(),
          compass: compass({ sub: 'dev.ucp.common' }),
          wellKnown: box(368, 96, '/.well-known/ucp', {
            icon: 'file',
            tone: 'teal',
            sub: 'location search + lookup',
          }),
          commonSvc: box(368, 238, 'Common Service', {
            icon: 'service',
            tone: 'teal',
            sub: 'dev.ucp.common · REST',
          }),
          sfZone: sfZone({ sub: '3 discovered' }),
          soma: soma({ sub: '0.5 km · loc_soma' }),
          mission: mission({ sub: '0.8 km · loc_mission' }),
          marina: marina({ sub: '4.3 km · loc_marina' }),
          locPanel: panel(275, 422, 'Location capability bindings', [
            '+ dev.ucp.common.location.search',
            '  POST /locations/search (REST)',
            '  search_locations (MCP)',
            '+ dev.ucp.common.location.lookup',
            '  POST /locations/lookup (REST)',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'find stores', fromSide: 'b', toSide: 't', tone: 'slate' }),
          disc: link('compass', 'wellKnown', { label: 'GET profile', fromSide: 'r', fromShift: -12, toSide: 'l', tone: 'teal' }),
          callLoc: link('compass', 'commonSvc', { label: 'search API', fromSide: 'r', fromShift: 12, toSide: 'l', tone: 'blue' }),
          toSoma: link('commonSvc', 'soma', { fromShift: -12, toSide: 'l', tone: 'teal' }),
          toMiss: link('commonSvc', 'mission', { toSide: 'l', tone: 'teal' }),
          toMar: link('commonSvc', 'marina', { fromShift: 12, toSide: 'l', tone: 'teal' }),
        },
        [
          { path: ['disc'], kind: 'profile', bounce: true, back: 'profile', rate: 0.6 },
          { path: ['ask', 'callLoc', 'toMiss'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Geo & serves',
      chapter: 'technique',
      title: 'Explicit distance and serves relations replace vague text queries',
      body: [
        'Compass sends an explicit <code>distance</code> predicate (<code>center</code> in WGS 84 degrees and inclusive <code>max: 2000</code> meters). Hearth &amp; Roam evaluates unrounded shortest WGS 84 geodesic distance and excludes <code>Marina Bar</code> (<code>4.3 km</code>).',
        'Businesses must reject a <code>max</code> it cannot honor rather than clamping it, and must never derive <code>distance.center</code> from <code>context</code> or IP.',
        'For serviceability, <code>serves</code> takes a one-entry map (<code>point</code> or coarse <code>address</code>) without exposing coverage geometry, and free-text <code>query</code> never relaxes explicit constraints.',
      ],
      callout: {
        kind: 'tip',
        text: 'A request with no spatial relation (or empty <code>{}</code>) is a valid bounded browse, never a spatial proof.',
      },
      changes: [
        '+ Spatial Evaluator & POST /locations/search spatial panel',
        '− /.well-known/ucp, Common Service & Location capability bindings panel',
        '~ Stores found 3 → 2',
      ],
      metrics: { stores: 2, closedErr: 1, km: 0.5, ctxOk: 'none' },
      scene: scene(
        {
          maya: maya(),
          compass: compass({ sub: 'max 2000 m' }),
          spatialGate: box(368, 224, 'Spatial Evaluator', {
            icon: 'filter',
            tone: 'blue',
            sub: 'WGS 84 geodesic · AND',
          }),
          sfZone: sfZone({ sub: '2 in 2 km' }),
          soma: soma({ sub: '0.5 km · loc_soma', tags: [tag('517 m <= 2 km', 'green')] }),
          mission: mission({ sub: '0.8 km · loc_mission', tags: [tag('798 m <= 2 km', 'green')] }),
          marina: marina({
            state: 'dim',
            sub: '4.3 km · loc_marina',
            tags: [tag('4274 m > 2 km', 'slate')],
          }),
          geoPanel: panel(275, 422, 'POST /locations/search spatial', [
            '> distance: { center, max: 2000 }',
            '  unrounded WGS 84 geodesic (m)',
            '> serves: { point | address }',
            '# query cannot relax predicates',
            '# never infer center from IP',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'walk <= 2 km', fromSide: 'b', toSide: 't', tone: 'slate' }),
          sendGeo: link('compass', 'spatialGate', { label: 'geo query', tone: 'blue' }),
          passSoma: link('spatialGate', 'soma', { fromShift: -12, label: '517 m', tone: 'teal' }),
          passMiss: link('spatialGate', 'mission', { label: '798 m', tone: 'teal' }),
          dropMar: link('spatialGate', 'marina', { fromShift: 12, label: '4274 m', style: 'dashed', tone: 'slate' }),
        },
        [
          { path: ['ask', 'sendGeo', 'passSoma'], kind: 'query', rate: 0.7 },
          { path: ['sendGeo', 'passMiss'], kind: 'query', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Hours & rules',
      chapter: 'technique',
      title: 'Deterministic operating hours evaluate schedules in the store’s timezone',
      body: [
        'Compass adds <code>filters.hours.open_at</code> set to <code>"2026-05-25T23:30:00Z"</code> (<code>16:30</code> PDT). Each store returns <span class="term">operating hours</span> as weekly <code>hours[]</code> intervals (<code>day</code>, <code>opens</code>, <code>closes</code> in 24-hour <code>HH:MM</code>) interpreted in the location’s IANA <code>timezone</code> (<code>America/Los_Angeles</code>).',
        'Businesses must keep that canonical timezone fixed rather than shifting it to match the buyer.',
        'Intervals are open at <code>opens</code> and closed at <code>closes</code>. Overnight spans use <code>closes &lt; opens</code>, <code>00:00</code>–<code>23:59</code> marks a full local day, equal bounds are invalid, and omitted <code>hours</code> means unknown, not closed.',
      ],
      callout: {
        kind: 'warn',
        text: 'Weekly schedules alone still treat SoMa Kiosk as open Monday 07:00–19:00, leaving closed hits at 1.',
      },
      changes: [
        '+ Schedule Evaluator & Operating hours[] rules panel',
        '− Spatial Evaluator & POST /locations/search spatial panel',
      ],
      metrics: { stores: 2, closedErr: 1, km: 0.5, ctxOk: 'none' },
      scene: scene(
        {
          maya: maya(),
          compass: compass({ sub: 'open_at 16:30' }),
          schedEval: box(368, 224, 'Schedule Evaluator', {
            icon: 'clock',
            tone: 'amber',
            sub: 'America/Los_Angeles',
          }),
          sfZone: sfZone({ sub: 'weekly hours[]' }),
          soma: soma({
            tone: 'amber',
            sub: '0.5 km · Mon 07-19',
            tags: [tag('weekly says open!', 'amber')],
          }),
          mission: mission({
            sub: '0.8 km · Mon 07-19',
            tags: [tag('open 07-19', 'green')],
          }),
          marina: marina({ state: 'dim', sub: '4.3 km · excluded' }),
          hoursPanel: panel(275, 422, 'Operating hours[] rules', [
            '> open_at -> local date & day',
            '> [opens, closes): open at opens',
            '+ closes < opens: overnight',
            '+ 00:00-23:59: full local day',
            '! no hours[] = unknown schedule',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'open at 16:30', fromSide: 'b', toSide: 't', tone: 'slate' }),
          sendHrs: link('compass', 'schedEval', { label: 'open_at', tone: 'blue' }),
          evalSoma: link('schedEval', 'soma', { fromShift: -10, label: 'Mon 07-19', tone: 'amber' }),
          evalMiss: link('schedEval', 'mission', { fromShift: 10, label: 'Mon 07-19', tone: 'teal' }),
        },
        [
          { path: ['ask', 'sendHrs', 'evalSoma'], kind: 'query', rate: 0.7 },
          { path: ['sendHrs', 'evalMiss'], kind: 'ucp', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Exceptions',
      chapter: 'technique',
      title: 'Exception hours override weekly schedules on matching local dates',
      body: [
        'Hearth &amp; Roam handles Memorial Day using <span class="term">exception hours</span> in <code>exception_hours[]</code>. These date-bounded rules use inclusive local <code>valid_from</code> and <code>valid_through</code> dates (<code>2026-05-25</code>) to replace weekly intervals on matching dates.',
        'Exceptions take authority at local midnight. Omitting both <code>opens</code> and <code>closes</code> marks a full closure, identical date bounds combine as split shifts, and overlapping unequal ranges are invalid.',
        'Because <code>SoMa Kiosk</code> runs <code>08:00</code>–<code>14:00</code> on May 25, <code>filters.hours</code> excludes it at <code>16:30</code> PDT. Only <code>Mission Roastery</code> (<code>0.8 km</code>) stays open, dropping closed hits to <code>0</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'An entry’s <code>title</code> (such as “Memorial Day”) is display metadata only: platforms must never inspect it to infer open or closed.',
      },
      changes: [
        '+ Exception Override & exception_hours[] override panel',
        '− Schedule Evaluator & Operating hours[] rules panel',
        '~ Stores found 2 → 1',
        '~ Closed hits 1 → 0',
        '~ Nearest km 0.5 → 0.8',
      ],
      metrics: {
        stores: { v: 1, tone: 'good' },
        closedErr: { v: 0, tone: 'good' },
        km: { v: 0.8, tone: 'good' },
        ctxOk: 'none',
      },
      scene: scene(
        {
          maya: maya(),
          compass: compass({ sub: '1 open store' }),
          excEval: box(368, 224, 'Exception Override', {
            icon: 'clock',
            tone: 'teal',
            sub: 'valid_from/through',
          }),
          sfZone: sfZone({ sub: '1 open · 0 err' }),
          soma: soma({
            state: 'down',
            tone: 'red',
            sub: '0.5 km · May 25 08-14',
            tags: [tag('closed at 16:30', 'red')],
          }),
          mission: mission({
            sub: '0.8 km · open 07-19',
            tags: [tag('open 16:30', 'green')],
          }),
          marina: marina({ state: 'dim', sub: '4.3 km · excluded' }),
          excPanel: panel(275, 422, 'exception_hours[] override', [
            '> SoMa Kiosk · 2026-05-25',
            '! replaces Mon 07-19 at 00:00',
            '! opens: 08:00, closes: 14:00',
            '# no opens/closes = full closure',
            '# overlapping unequal ranges err',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'holiday hours', fromSide: 'b', toSide: 't', tone: 'slate' }),
          sendExc: link('compass', 'excEval', { label: '16:30 PDT', tone: 'blue' }),
          failSoma: link('excEval', 'soma', { fromShift: -10, label: 'closed 14:00', style: 'fail' }),
          okMiss: link('excEval', 'mission', { fromShift: 10, label: 'open today', tone: 'teal' }),
        },
        [
          { path: ['sendExc', 'failSoma'], kind: 'fail', rate: 0.6 },
          { path: ['ask', 'sendExc', 'okMiss'], kind: 'ucp', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Amenities',
      chapter: 'technique',
      title: 'Amenities, item filters, and lookup confirm pickup support',
      body: [
        'Compass now adds <code>filters.amenities</code> and <code>filters.items</code> (<code>["var_kettle", "var_beans"]</code>), combining with <code>distance</code> and <code>hours</code> via AND. An <span class="term">amenity</span> is a static store feature or capability keyed in <code>amenities{}</code> by a reverse-DNS name with a mandatory plain-text <code>description</code>.',
        'Well-known keys pair UCP’s <code>dev.ucp.*</code> prefix with <code>amenity.*</code> tokens (<code>parking</code>, <code>wi_fi</code>, <code>shopping.in_store_pickup</code>), while Hearth &amp; Roam adds custom keys like <code>com.hearthandroam.amenity.brew</code>. Filter matching uses exact whole-key equality.',
        'Compass can also call <code>dev.ucp.common.location.lookup</code> by store ID, correlating results via <code>inputs[]</code> and respecting <code>batch_limit_applied</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'Matching both <code>filters.items</code> and a pickup key checks each independently; proving pickup handles both items together happens in Shopping.',
      },
      changes: [
        '+ Location Lookup & Amenities + lookup response panel',
        '− Exception Override & exception_hours[] override panel',
        '~ Context bound none → store picked',
      ],
      metrics: {
        stores: { v: 1, tone: 'good' },
        closedErr: { v: 0, tone: 'good' },
        km: { v: 0.8, tone: 'good' },
        ctxOk: 'store picked',
      },
      scene: scene(
        {
          maya: maya(),
          compass: compass({ sub: 'pickup + items' }),
          lookupBox: box(368, 224, 'Location Lookup', {
            icon: 'search',
            tone: 'teal',
            sub: 'ids: ["loc_mission"]',
          }),
          sfZone: sfZone({ sub: 'loc_mission' }),
          soma: soma({ state: 'down', tone: 'red', sub: '0.5 km · closed 14:00' }),
          mission: mission({
            sub: '0.8 km · loc_mission',
            tags: [tag('pickup', 'green'), tag('2/2 items', 'green')],
          }),
          marina: marina({ state: 'dim', sub: '4.3 km · excluded' }),
          amenPanel: panel(275, 422, 'Amenities + lookup response', [
            '+ inputs: [{ id: "loc_mission" }]',
            '+ ...amenity.shopping.in_store_pickup',
            '+ com.hearthandroam.amenity.brew',
            '  "description" required per key',
            '# over max -> batch_limit_applied',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'pickup + stock', fromSide: 'b', toSide: 't', tone: 'slate' }),
          reqLookup: link('compass', 'lookupBox', { label: 'lookup API', tone: 'blue' }),
          getMiss: link('lookupBox', 'mission', { label: 'store card', tone: 'teal', heads: 'both' }),
        },
        [{ path: ['ask', 'reqLookup', 'getMiss'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.8 }],
      ),
    },
    {
      short: 'Store context',
      chapter: 'solution',
      title: 'Threading context.location into catalog, cart, and checkout',
      body: [
        'With <code>loc_mission</code> confirmed, Compass passes <code>context.location: "loc_mission"</code> into <code>dev.ucp.shopping.catalog.search</code>, <code>dev.ucp.shopping.catalog.lookup</code>, and Cart creation.',
        'When <code>dev.ucp.shopping.fulfillment</code> extends Catalog, <code>context.location</code> scopes provisional pickup availability and pricing to Mission Roastery (while an explicit <code>filters.fulfills_to.location</code> takes precedence over <code>context</code>). Converting a cart to checkout carries that <code>context</code> forward.',
        'On Checkout, Compass submits <code>"loc_mission"</code> as <code>selected_destination_id</code> on the pickup method, promoting the hint into an authoritative binding.',
      ],
      callout: {
        kind: 'tip',
        text: '<code>context.location</code> hints a store, <code>filters.fulfills_to</code> filters catalog fulfillment, and <code>selected_destination_id</code> binds Checkout.',
      },
      changes: [
        '+ Shopping Pipeline & Location -> Shopping binding panel',
        '− Location Lookup & Amenities + lookup response panel',
        '~ Context bound store picked → loc_mission',
      ],
      metrics: {
        stores: { v: 1, tone: 'good' },
        closedErr: { v: 0, tone: 'good' },
        km: { v: 0.8, tone: 'good' },
        ctxOk: { v: 'loc_mission', tone: 'good' },
      },
      scene: scene(
        {
          maya: maya(),
          compass: compass({ sub: 'context hint' }),
          shopping: box(368, 224, 'Shopping Pipeline', {
            icon: 'cart',
            tone: 'orange',
            sub: 'dev.ucp.shopping',
          }),
          sfZone: sfZone({ sub: 'loc_mission' }),
          soma: soma({ state: 'dim', sub: '0.5 km · closed 14:00' }),
          mission: mission({
            sub: '0.8 km · loc_mission',
            tags: [tag('ctx bound', 'green')],
          }),
          marina: marina({ state: 'dim', sub: '4.3 km · excluded' }),
          ctxPanel: panel(275, 422, 'Location -> Shopping binding', [
            '> Catalog/Cart: context.location',
            '> Explicit: filters.fulfills_to',
            '> Catalog resp: methods[].location',
            '  -> selected_destination_id',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'checkout pickup', fromSide: 'b', toSide: 't', tone: 'slate' }),
          toShop: link('compass', 'shopping', { label: 'loc_mission', tone: 'blue' }),
          bindMiss: link('shopping', 'mission', { label: 'pickup ctx', tone: 'orange', heads: 'both' }),
        },
        [{ path: ['ask', 'toShop', 'bindMiss'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.9 }],
      ),
    },
    {
      short: 'Fallback',
      chapter: 'tradeoff',
      title: 'Provisional discovery still needs revalidation and shipping fallback',
      body: [
        'Because location queries and <code>context.location</code> are provisional signals, neither holds inventory. If another customer buys the last kettle at <code>Mission Roastery</code> before Checkout finishes, pickup stock goes stale.',
        'Hearth &amp; Roam cannot silently swap <code>selected_destination_id</code> to <code>Marina Bar</code>. Instead, Checkout rejects the update with a <code>recoverable</code> error so Compass can fall back to shipping or re-search stores.',
        'Omnichannel support also carries privacy costs: pass coarse locality early, truncate coordinates in server logs, hide dark hubs, and rate-limit <code>filters.items</code> probing.',
      ],
      callout: {
        kind: 'warn',
        text: 'Never treat a location lookup as an inventory lock, and never silently substitute another store ID on Checkout.',
      },
      changes: [
        '+ Checkout Revalidator, Online Shipping & Omnichannel costs & privacy panel',
        '− Shopping Pipeline & Location -> Shopping binding panel',
        '~ Context bound loc_mission → revalidate',
      ],
      metrics: {
        stores: 1,
        closedErr: { v: 0, tone: 'good' },
        km: 0.8,
        ctxOk: { v: 'revalidate', tone: 'warn' },
      },
      scene: scene(
        {
          maya: maya(),
          compass: compass({ sub: 'recoverable err' }),
          reval: box(368, 152, 'Checkout Revalidator', {
            icon: 'shield',
            tone: 'amber',
            sub: 'checks live pickup stock',
          }),
          shipping: box(368, 290, 'Online Shipping', {
            icon: 'truck',
            tone: 'teal',
            sub: 'fallback if store OOS',
          }),
          sfZone: sfZone({ sub: 'stock race' }),
          soma: soma({ state: 'dim', sub: '0.5 km · closed 14:00' }),
          mission: mission({
            tone: 'red',
            state: 'hot',
            sub: '0.8 km · kettle OOS',
            tags: [tag('recoverable err', 'red')],
          }),
          marina: marina({ state: 'dim', sub: '4.3 km · no silent swap' }),
          tradePanel: panel(275, 424, 'Omnichannel costs & privacy', [
            '! Discovery != inventory hold',
            '! No silent store substitution',
            '+ Recover via shipping fallback',
            '+ Coarse hints & log truncation',
            '+ Rate-limit filters.items',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'place order', fromSide: 'b', toSide: 't', tone: 'slate' }),
          tryChk: link('compass', 'reval', { label: 'dest_id', fromSide: 'r', fromShift: -12, toSide: 'l', tone: 'blue' }),
          staleErr: link('reval', 'mission', { label: 'kettle OOS', style: 'fail', fromSide: 'r', toSide: 'l' }),
          fallBack: link('reval', 'shipping', { label: 'OOS fallback', fromSide: 'b', toSide: 't', style: 'dashed', tone: 'teal' }),
          shipOk: link('compass', 'shipping', { label: 'ship home', fromSide: 'r', fromShift: 12, toSide: 'l', style: 'dashed', tone: 'teal' }),
        },
        [
          { path: ['tryChk', 'staleErr'], kind: 'fail', rate: 0.7 },
          { path: ['ask', 'shipOk'], kind: 'ucp', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap: store locations, deterministic hours, and context',
      body: [
        `<ul class="takeaways">
          <li><b>Location capability:</b> <code>dev.ucp.common.location.search</code> and <code>lookup</code> return provisional physical stores over REST and MCP while hiding internal dark hubs.</li>
          <li><b>Spatial relations:</b> <code>distance</code> compares unrounded WGS 84 geodesic meters and <code>serves</code> evaluates one explicit target; free-text <code>query</code> never weakens them.</li>
          <li><b>Schedules &amp; exceptions:</b> Weekly <code>hours[]</code> and date-bounded <code>exception_hours[]</code> run in the store’s IANA <code>timezone</code>, replacing regular rules at midnight.</li>
          <li><b>Open amenities &amp; AND logic:</b> Reverse-DNS <code>amenities{}</code> keys carry required buyer-facing <code>description</code> strings and combine via AND with <code>hours</code> and <code>items</code>.</li>
          <li><b>Shopping correlation:</b> Thread store IDs via <code>context.location</code> and <code>filters.fulfills_to</code> into Checkout’s <code>selected_destination_id</code>, revalidating live stock with shipping fallback.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Catalog Feeds, Recommendations &amp; Ask (Draft)</b>. Bulk snapshot feeds, anchored item recommendations, and natural-language Q&amp;A in UCP draft.',
      },
      changes: [
        '+ Omnichannel Flow & Omnichannel store checklist panel',
        '− Checkout Revalidator, Online Shipping & Omnichannel costs & privacy panel',
        '~ Context bound revalidate → bound',
      ],
      metrics: {
        stores: { v: 1, tone: 'good' },
        closedErr: { v: 0, tone: 'good' },
        km: { v: 0.8, tone: 'good' },
        ctxOk: { v: 'bound', tone: 'good' },
      },
      scene: scene(
        {
          maya: maya(),
          compass: compass({ sub: 'REST / MCP', tags: [tag('0 closed hits', 'green')] }),
          flowHub: box(368, 210, 'Omnichannel Flow', {
            icon: 'merge',
            tone: 'teal',
            sub: 'location -> context',
            tags: [tag('v2026-08-25', 'teal')],
          }),
          sfZone: sfZone({ sub: 'bound' }),
          soma: soma({ state: 'dim', sub: '0.5 km · holiday closed' }),
          mission: mission({
            sub: '0.8 km · loc_mission',
            tags: [tag('pickup bound', 'green')],
          }),
          marina: marina({ state: 'dim', sub: '4.3 km · > 2 km' }),
          recapPanel: panel(275, 422, 'Omnichannel store checklist', [
            '+ search & lookup (dev.ucp.common)',
            '+ WGS 84 distance & 1-key serves',
            '+ hours[] + exception_hours[]',
            '+ reverse-DNS amenities + items',
            '+ context.location -> checkout',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'pickup intent', fromSide: 'b', toSide: 't', tone: 'slate' }),
          toHub: link('compass', 'flowHub', { label: 'geo + ctx', tone: 'blue' }),
          toStore: link('flowHub', 'mission', { label: 'loc_mission', tone: 'orange', heads: 'both' }),
        },
        [{ path: ['ask', 'toHub', 'toStore'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.85 }],
      ),
    },
  ],
};
