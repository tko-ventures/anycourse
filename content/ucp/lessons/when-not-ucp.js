import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Cast helpers: fixed icons and tones from notes/ucp/plan.md.
const hearth = (x = 120, y = 165, o = {}) =>
  box(x, y, 'Hearth & Roam', { icon: 'cart', tone: 'orange', sub: 'UCP v2026-08-25', w: 175, ...o });
const iosApp = (x = 120, y = 165, o = {}) =>
  box(x, y, 'iOS Club App', { icon: 'phone', tone: 'blue', sub: 'owned by H&R', w: 175, ...o });
const compass = (x = 115, y = 220, o = {}) =>
  box(x, y, 'Compass', { icon: 'globe', tone: 'blue', sub: 'REST / MCP', w: 155, ...o });
const clearsettle = (x = 685, y = 225, o = {}) =>
  box(x, y, 'ClearSettle', { icon: 'bank', tone: 'green', sub: 'direct PSP SDK', w: 175, ...o });
const vaultpay = (x = 385, y = 245, o = {}) =>
  box(x, y, 'VaultPay', { icon: 'key', tone: 'violet', sub: 'token / AP2', w: 165, ...o });

export default {
  id: 'when-not-ucp',
  title: 'When Not to Use UCP',
  summary: 'When boring RPC, EDI, direct UI, or thin MCP beat UCP, and when open N×M commerce earns the stack.',
  minutes: 10,
  level: 'intermediate',
  checks: {
    // Step 9's compact 5-row comparison <table> strips cell boundaries in plain-text extraction.
    ignore: ['long-text@step 9'],
  },
  metrics: [
    { key: 'overhead', label: 'Protocol overhead', better: 'lower' },
    { key: 'lockIn', label: 'Lock-in risk', better: 'lower' },
    { key: 'days', label: 'Build days', better: 'lower' },
    { key: 'fit', label: 'Protocol fit' },
  ],
  legend: [
    'ucp',
    'profile',
    'sig',
    'fail',
    ['fetch', 'direct / non-UCP'],
  ],
  goals: [
    { text: 'Why closed 1-to-1 owned apps pay needless protocol ceremony under UCP', step: 2 },
    { text: 'Why a typed API and direct PSP SDK fit owned apps better', step: 3 },
    { text: 'Why high-frequency bilateral EDI and ERP syncs belong on streams', step: 4 },
    { text: 'How 3D CAD configurator UIs hand off via permalink or continue_url', step: 5 },
    { text: 'Why a 1-store internal bot only needs a thin MCP wrapper', step: 6 },
    { text: 'When open N×M agentic commerce earns UCP and how to score new work', step: 8 },
  ],
  quiz: [
    {
      q: 'Hearth &amp; Roam’s mobile team builds an official iOS coffee club app talking exclusively to Hearth &amp; Roam’s own backend. Why should they skip UCP here?',
      options: [
        'UCP prohibits mobile apps from calling ClearSettle through native checkout endpoints',
        'UCP requires every iOS app to pass WBA directory approval before releasing on mobile',
        'Discovery, allOf intersection, and RFC 9421 JWK checks add ceremony for zero multi-party gain',
        'Native iOS apps cannot carry HTTP headers like UCP-Agent or JSON checkout payloads',
      ],
      answer: 2,
      why: 'Both client and server ship inside Hearth &amp; Roam, so a compiled REST or GraphQL API plus ClearSettle’s direct SDK avoids self-negotiating <code>/.well-known/ucp</code>, dynamic <code>allOf</code> composition, and JWK key rotation. UCP remains easy to add at the public edge later.',
    },
    {
      q: 'Hearth &amp; Roam syncs 50,000 wholesale pallet invoices per minute with one contracted green-bean roaster over a private VPN. Should this move onto UCP <code>v2026-08-25</code>?',
      options: [
        'No: bilateral EDI or Kafka handles 50k/min bulk ledgers, and B2B Procurement TC is only chartered in Draft',
        'Yes: publishing /.well-known/ucp automatically compresses batch Kafka topics into single checkout sessions',
        'Yes: dev.ucp.shopping.checkout in v2026-08-25 replaces X12 and AS2 invoicing across contracted ERP systems',
        'No: UCP forbids businesses from reusing existing bilateral supplier contracts over private VPN links',
      ],
      answer: 0,
      why: 'High-volume contracted ERP syncs rely on fixed schemas and net-30 settlement already agreed offline, so per-request discovery and consumer checkout states add overhead without benefit. Also, UCP’s B2B Procurement TC is only at charter and nominations stage in <b>Draft (<code>main@6ebfda2</code>)</b>.',
    },
    {
      q: 'A bespoke 3D espresso-bar cabinet configurator enforces 200 interdependent CAD rules as Maya drags parts on screen. How should Hearth &amp; Roam pair it with UCP?',
      options: [
        'Encode all 200 CAD rules as nested request_constraints paths inside dev.ucp.shopping.checkout',
        'Ask AI agents to scrape the 3D WebGL canvas DOM directly so UCP discovery stays untouched',
        'Turn each cabinet hinge into an independent AP2 mandate signed before rendering the preview',
        'Run the 200 CAD rules in direct web UI, then hand off a finished SKU via permalink or continue_url',
      ],
      answer: 3,
      why: 'Dense visual CAD constraints do not belong in headless JSON extension schemas. Running the interactive configurator in direct web UI and returning a configured SKU via <code>dev.ucp.shopping.permalink</code> or <code>continue_url</code> preserves rich UX while keeping checkout standard.',
    },
    {
      q: 'Which integration actually earns UCP’s profile discovery, capability intersection, and 4-actor payment architecture?',
      options: [
        'An internal Slack bot running three database queries against one warehouse for staff',
        'Independent AI assistants discovering and checking out across many independent merchants',
        'A single merchant’s own website redirecting browsers straight to ClearSettle’s hosted page',
        'Two microservices inside Hearth &amp; Roam exchanging internal inventory counters over HTTP',
      ],
      answer: 1,
      why: 'A 1-store internal bot only needs a thin MCP wrapper, and your own storefront can use a hosted PSP checkout directly. UCP earns its keep in open N×M commerce where multiple Platforms and Businesses interoperate without bespoke adapters while Businesses stay Merchant of Record.',
    },
  ],
  steps: [
    {
      short: 'Five targets',
      chapter: 'setup',
      title: 'After Compass launches, the team tries UCP everywhere',
      body: [
        'Hearth &amp; Roam’s rollout with Compass on UCP <code>v2026-08-25</code> works cleanly. Compass discovers <code>/.well-known/ucp</code>, negotiates capabilities, and acquires tokens from VaultPay while ClearSettle settles orders.',
        'Next, engineering proposes putting UCP onto five new projects. The list spans an owned iOS club app, a 50k/min warehouse ERP link, a 3D configurator, an internal Slack bot, and multi-AI storefronts.',
        'Not every integration has independent counterparties. Walk each candidate before building unnecessary adapters.',
      ],
      callout: {
        kind: 'insight',
        text: 'UCP solves open N×M commerce across independent parties. A single-vendor or closed integration rarely needs open discovery.',
      },
      metrics: { overhead: 'baseline', lockIn: 'low', days: null, fit: '5 candidates' },
      scene: scene(
        {
          hearth: hearth(115, 135),
          iosApp: iosApp(630, 56, { sub: '1-to-1 owned app', w: 205 }),
          c2: box(630, 138, 'Roaster ERP Sync', { icon: 'broker', tone: 'violet', sub: '50k pallets/min', w: 205 }),
          c3: box(630, 220, '3D Bar Configurator', { icon: 'layers', tone: 'teal', sub: '200 CAD rules', w: 205 }),
          c4: box(630, 302, 'Internal Slack Bot', { icon: 'code', tone: 'slate', sub: '1 store DB lookup', w: 205 }),
          c5: box(630, 384, 'Multi-AI Storefront', { icon: 'globe', tone: 'blue', sub: 'open N×M agents', w: 205 }),
          listPanel: panel(180, 385, 'Five proposed UCP targets', [
            '# 1  Own iOS coffee club app',
            '# 2  50k/min roaster ERP sync',
            '# 3  3D espresso-bar CAD tool',
            '# 4  Internal Slack store bot',
            '# 5  Public multi-agent retail',
          ], { w: 280 }),
        },
        {
          l1: link('hearth', 'iosApp', { fromSide: 'r', toSide: 'l', fromShift: -16, straight: true, style: 'dashed', tone: 'blue' }),
          l2: link('hearth', 'c2', { fromSide: 'r', toSide: 'l', fromShift: -8, straight: true, style: 'dashed', tone: 'violet' }),
          l3: link('hearth', 'c3', { fromSide: 'r', toSide: 'l', fromShift: 0, straight: true, style: 'dashed', label: 'UCP?', labelAt: 0.45 }),
          l4: link('hearth', 'c4', { fromSide: 'r', toSide: 'l', fromShift: 8, straight: true, style: 'dashed', tone: 'slate' }),
          l5: link('hearth', 'c5', { fromSide: 'r', toSide: 'l', fromShift: 16, straight: true, tone: 'orange' }),
        },
        [
          { path: ['l1'], kind: 'profile', rate: 0.4 },
          { path: ['l2'], kind: 'profile', rate: 0.4 },
          { path: ['l3'], kind: 'profile', rate: 0.4 },
          { path: ['l4'], kind: 'profile', rate: 0.4 },
          { path: ['l5'], kind: 'ucp', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Owned app',
      chapter: 'problem',
      title: 'Case 1: Forcing UCP onto a closed 1-to-1 iOS app adds ceremony',
      body: [
        'Hearth &amp; Roam builds a native iOS coffee club app talking exclusively to Hearth &amp; Roam’s own backend. Forcing UCP here introduces <span class="term">protocol ceremony</span>: standardization machinery you pay for without gaining multi-party interoperability.',
        'Even though one organization owns both sides, the team must publish <code>/.well-known/ucp</code>, compute capability intersection against itself, compose <code>allOf</code> schemas, and verify RFC 9421 JWKs.',
        'Build effort balloons to 18 days (illustrative) while zero external Platforms gain access.',
      ],
      callout: {
        kind: 'warn',
        text: 'When one team controls both mobile client and backend releases, runtime profile discovery solves a problem you do not have.',
      },
      changes: [
        '+ Needless UCP Layer zone and Ceremony on a 1×1 owned app panel',
        '− Roaster ERP Sync, 3D Bar Configurator, Internal Slack Bot, Multi-AI Storefront, Five proposed UCP targets',
        '~ Protocol overhead baseline → high',
        '~ Build days → 18',
        '~ Protocol fit 5 candidates → overkill',
      ],
      metrics: {
        overhead: { v: 'high', tone: 'bad' },
        lockIn: { v: 'low', tone: 'good' },
        days: { v: 18, tone: 'bad' },
        fit: { v: 'overkill', tone: 'bad' },
      },
      scene: scene(
        {
          iosApp: iosApp(110, 165, { tags: [tag('same org', 'slate')] }),
          ucpLayer: zone(395, 165, 255, 200, 'Needless UCP Layer', { tone: 'red', sub: '1×1 overhead' }),
          profNode: box(395, 125, '/.well-known/ucp', { icon: 'file', tone: 'red', sub: 'intersect + allOf', w: 185 }),
          sigNode: box(395, 210, 'RFC 9421 JWKs', { icon: 'shield', tone: 'red', sub: 'internal key rotation', w: 185 }),
          hearth: hearth(685, 165, { sub: 'same backend team', tags: [tag('18 build days', 'red')] }),
          costPanel: panel(400, 395, 'Ceremony on a 1×1 owned app', [
            '! Self-negotiating /.well-known/ucp',
            '! Dynamic allOf vs compiled types',
            '! RFC 9421 keys inside one org',
            '# Zero external Platforms gain access',
          ], { w: 350 }),
        },
        {
          toProf: link('iosApp', 'profNode', { label: 'UCP-Agent', style: 'fail', fromSide: 'r', toSide: 'l', fromShift: -10 }),
          toSig: link('iosApp', 'sigNode', { label: 'sign body', style: 'fail', fromSide: 'r', toSide: 'l', fromShift: 10 }),
          profOut: link('profNode', 'hearth', { style: 'fail', fromSide: 'r', toSide: 'l', toShift: -10 }),
          sigOut: link('sigNode', 'hearth', { style: 'fail', fromSide: 'r', toSide: 'l', toShift: 10 }),
        },
        [
          { path: ['toProf', 'profOut'], kind: 'profile', rate: 0.7 },
          { path: ['toSig', 'sigOut'], kind: 'sig', rate: 0.7 },
          { path: ['toProf'], kind: 'fail', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Typed API',
      chapter: 'solution',
      title: 'Use a typed internal API and direct PSP SDK for owned apps',
      body: [
        'Dropping UCP lets mobile and backend share one typed REST or GraphQL schema from one repo. Ordinary OAuth 2.0 user sessions handle auth cleanly.',
        'ClearSettle’s direct mobile SDK tokenizes cards straight to ClearSettle. Raw card data stays off Hearth &amp; Roam servers without UCP Payment Handler discovery.',
        'Build effort drops from 18 days to 4 days (illustrative) with low overhead. Hearth &amp; Roam can still expose <code>/.well-known/ucp</code> later for outside AI agents.',
      ],
      callout: {
        kind: 'tip',
        text: 'Keep UCP at your public external boundary. Inside one organization, compiled schemas and direct PSP SDKs ship faster.',
      },
      changes: [
        '− Needless UCP Layer, /.well-known/ucp, RFC 9421 JWKs, Ceremony on a 1×1 owned app',
        '+ ClearSettle and Owned app without UCP ceremony panel',
        '~ Protocol overhead high → low',
        '~ Build days 18 → 4',
        '~ Protocol fit overkill → direct API',
      ],
      metrics: {
        overhead: { v: 'low', tone: 'good' },
        lockIn: { v: 'low', tone: 'good' },
        days: { v: 4, tone: 'good' },
        fit: { v: 'direct API', tone: 'good' },
      },
      scene: scene(
        {
          iosApp: iosApp(125, 165, { sub: 'compiled types', tags: [tag('4 build days', 'green')] }),
          hearth: hearth(665, 95, { sub: 'typed REST / GraphQL', w: 185, tags: [tag('OAuth session', 'green')] }),
          clearsettle: clearsettle(665, 240, { w: 185 }),
          winPanel: panel(400, 390, 'Owned app without UCP ceremony', [
            '+ Compiled REST or GraphQL schema',
            '+ Standard OAuth 2.0 user session',
            '+ Direct ClearSettle mobile SDK',
            '# Add /.well-known/ucp later for AI',
          ], { w: 345 }),
        },
        {
          appApi: link('iosApp', 'hearth', { label: 'typed RPC', tone: 'blue', fromSide: 'r', toSide: 'l', fromShift: -10 }),
          appPsp: link('iosApp', 'clearsettle', { label: 'card SDK', tone: 'green', fromSide: 'r', toSide: 'l', fromShift: 10 }),
          apiPsp: link('hearth', 'clearsettle', { label: 'capture', tone: 'green', fromSide: 'b', toSide: 't' }),
        },
        [
          { path: ['appApi'], kind: 'fetch', rate: 0.9, bounce: true, back: 'fetch' },
          { path: ['appPsp'], kind: 'sig', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Bilateral ERP',
      chapter: 'problem',
      title: 'Case 2: High-frequency B2B ERP sync overwhelms checkout flows',
      body: [
        'Next, Hearth &amp; Roam’s warehouse syncs 50,000 wholesale pallet invoices a minute (illustrative) with one contracted coffee roaster over a private VPN. For contracted replenishment with one partner, <span class="term">bilateral EDI</span> uses a fixed point-to-point data contract (AS2, X12, or a shared Kafka topic) tuned for bulk ledgers.',
        'Pushing 50,000 invoices/min through UCP’s per-request <code>UCP-Agent</code> checks and consumer <code>dev.ucp.shopping.checkout</code> states turns a steady stream into 24 wasted build days (illustrative).',
        'Moreover, UCP’s B2B Procurement Technical Council (B2B Procurement TC) is only at charter and nominations stage in <b>Draft (<code>main@6ebfda2</code>)</b>, not a <code>v2026-08-25</code> EDI replacement.',
      ],
      callout: {
        kind: 'warn',
        text: 'Do not confuse a chartered working group in <b>Draft (<code>main@6ebfda2</code>)</b> with a production high-throughput EDI protocol.',
      },
      changes: [
        '− iOS Club App, Hearth & Roam, ClearSettle, Owned app without UCP ceremony',
        '+ H&R Warehouse, UCP Checkout API, Private VPN + Kafka, Roaster ERP, Bilateral EDI vs consumer UCP',
        '~ Protocol overhead low → high',
        '~ Lock-in risk low → med',
        '~ Build days 4 → 24',
        '~ Protocol fit direct API → wrong layer',
      ],
      metrics: {
        overhead: { v: 'high', tone: 'bad' },
        lockIn: { v: 'med', tone: 'warn' },
        days: { v: 24, tone: 'bad' },
        fit: { v: 'wrong layer', tone: 'bad' },
      },
      scene: scene(
        {
          warehouse: box(115, 165, 'H&R Warehouse', { icon: 'service', tone: 'orange', sub: '50k invoices/min', w: 170, tags: [tag('1 partner', 'slate')] }),
          ucpChoke: box(395, 100, 'UCP Checkout API', { icon: 'alert', tone: 'red', state: 'hot', sub: 'HTTP + UCP-Agent', w: 195, tags: [tag('chokes at 50k/m', 'red')] }),
          ediPipe: box(395, 225, 'Private VPN + Kafka', { icon: 'broker', tone: 'violet', sub: 'EDI / Protobuf stream', w: 205, tags: [tag('use EDI/Kafka', 'green')] }),
          roaster: box(680, 165, 'Roaster ERP', { icon: 'table', tone: 'violet', sub: 'net-30 wholesale', w: 165 }),
          erpPanel: panel(400, 390, 'Bilateral EDI vs consumer UCP', [
            '! 50k/min chokes per-req checkout',
            '! Net-30 pallets != retail carts',
            '# Draft (6ebfda2): B2B TC chartered',
            '> Keep AS2/X12 or Kafka/gRPC stream',
          ], { w: 365 }),
        },
        {
          badIn: link('warehouse', 'ucpChoke', { label: '50k/min', style: 'fail', fromSide: 'r', toSide: 'l', fromShift: -10 }),
          badOut: link('ucpChoke', 'roaster', { label: 'stalls', style: 'fail', fromSide: 'r', toSide: 'l', toShift: -10 }),
          ediIn: link('warehouse', 'ediPipe', { label: 'batch stream', tone: 'violet', fromSide: 'r', toSide: 'l', fromShift: 10 }),
          ediOut: link('ediPipe', 'roaster', { label: 'ledger sync', tone: 'violet', fromSide: 'r', toSide: 'l', toShift: 10 }),
        },
        [
          { path: ['badIn'], kind: 'fail', rate: 1.3 },
          { path: ['ediIn', 'ediOut'], kind: 'fetch', rate: 1.5 },
        ],
      ),
    },
    {
      short: '3D CAD UI',
      chapter: 'tradeoff',
      title: 'Case 3: Keep 200-rule 3D configurators in web UI, hand off at checkout',
      body: [
        'Hearth &amp; Roam launches a 3D/AR espresso-bar cabinet configurator enforcing 200 interdependent CAD rules across boiler clearances, plumbing cutouts, and trim.',
        'Modeling 200 live geometry constraints inside headless <code>request_constraints</code> or <code>allOf</code> extensions creates brittle schemas that still cannot render interactive 3D feedback.',
        'Run the 3D configurator directly in web UI (9 build days, illustrative). Then hand off a finished SKU via <code>dev.ucp.shopping.permalink</code> or resume via <code>continue_url</code> on <code>requires_escalation</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'Use headless UCP for cart and checkout, and delegate dense bespoke visual interaction back to direct web UI via <code>continue_url</code> or permalinks.',
      },
      changes: [
        '− H&R Warehouse, UCP Checkout API, Private VPN + Kafka, Roaster ERP, Bilateral EDI vs consumer UCP',
        '+ Maya, Direct Web / AR UI, Hearth & Roam, Interactive UX vs headless fields',
        '~ Protocol overhead high → med',
        '~ Lock-in risk med → low',
        '~ Build days 24 → 9',
        '~ Protocol fit wrong layer → UI + handoff',
      ],
      metrics: {
        overhead: { v: 'med', tone: 'warn' },
        lockIn: { v: 'low', tone: 'good' },
        days: { v: 9, tone: 'good' },
        fit: { v: 'UI + handoff', tone: 'good' },
      },
      scene: scene(
        {
          maya: box(90, 165, 'Maya', { icon: 'user', tone: 'slate', sub: 'designs cabinet', w: 140 }),
          cadZone: zone(390, 165, 290, 205, 'Direct Web / AR UI', { tone: 'teal', sub: '200 live CAD rules' }),
          cadUi: box(390, 125, '3D CAD Configurator', { icon: 'layers', tone: 'teal', sub: '60 fps geometry', w: 205 }),
          badSchema: box(390, 218, 'Headless CAD Schema', { icon: 'alert', tone: 'red', state: 'down', sub: '200 rules in allOf', w: 205 }),
          hearth: hearth(695, 165, { sub: 'checkout session', w: 170, tags: [tag('configured SKU', 'green')] }),
          cadPanel: panel(400, 395, 'Interactive UX vs headless fields', [
            '! 200 CAD rules bloat allOf schemas',
            '+ Render 3D/AR directly in web UI',
            '+ Hand off SKU via permalink URL',
            '+ Or resume via continue_url',
          ], { w: 350 }),
        },
        {
          mCad: link('maya', 'cadUi', { label: 'drag & fit', tone: 'teal', fromSide: 'r', toSide: 'l' }),
          cadHandoff: link('cadUi', 'hearth', { label: 'handoff URL', tone: 'orange', fromSide: 'r', toSide: 'l' }),
          cadReject: link('cadUi', 'badSchema', { style: 'fail', fromSide: 'b', toSide: 't' }),
        },
        [
          { path: ['mCad'], kind: 'fetch', rate: 0.9 },
          { path: ['cadHandoff'], kind: 'ucp', rate: 0.7 },
        ],
      ),
    },
    {
      short: '1-store bot',
      chapter: 'problem',
      title: 'Case 4: A 1-store internal Slack bot only needs 3 private MCP tools',
      body: [
        'Operations requests an internal Slack bot that checks low-stock bean bins and drafts staff restock notes against Hearth &amp; Roam’s single store database.',
        'When one assistant talks only to one private database, a <span class="term">thin MCP wrapper</span> exposes private JSON-RPC tools directly over OAuth or mTLS without public discovery.',
        'Adding public <code>/.well-known/ucp</code>, Authority Binding, and AP2 mandates here adds needless work. Three private MCP tools ship in 3 build days (illustrative).',
      ],
      callout: {
        kind: 'insight',
        text: 'Single-tenant internal bots and closed single-vendor marketplaces already know their counterparty. Private auth beats public discovery.',
      },
      changes: [
        '− Maya, Direct Web / AR UI, 3D CAD Configurator, Headless CAD Schema, Hearth & Roam, Interactive UX vs headless fields',
        '+ Internal Slack Bot, 3 Private MCP Tools, Public UCP Stack, Store Catalog DB, 1-store internal tool vs public UCP',
        '~ Protocol overhead med → low',
        '~ Build days 9 → 3',
        '~ Protocol fit UI + handoff → 3 MCP tools',
      ],
      metrics: {
        overhead: { v: 'low', tone: 'good' },
        lockIn: { v: 'low', tone: 'good' },
        days: { v: 3, tone: 'good' },
        fit: { v: '3 MCP tools', tone: 'good' },
      },
      scene: scene(
        {
          slack: box(115, 165, 'Internal Slack Bot', { icon: 'code', tone: 'blue', sub: 'staff ops only', w: 195 }),
          mcpBox: box(400, 105, '3 Private MCP Tools', { icon: 'connector', tone: 'blue', sub: 'OAuth / mTLS', w: 205, tags: [tag('3 build days', 'green')] }),
          pubUcp: box(400, 225, 'Public UCP Stack', { icon: 'shield', tone: 'red', state: 'down', sub: '/.well-known + AP2', w: 205, tags: [tag('skip for 1 store', 'red')] }),
          storeDb: box(685, 165, 'Store Catalog DB', { icon: 'db', tone: 'violet', sub: 'single warehouse', w: 185 }),
          botPanel: panel(400, 390, '1-store internal tool vs public UCP', [
            '+ 3 private MCP tools over mTLS',
            '! No /.well-known/ucp needed',
            '! No Authority Binding or AP2 VDC',
            '# Same for closed 1-vendor hubs',
          ], { w: 350 }),
        },
        {
          sMcp: link('slack', 'mcpBox', { label: 'JSON-RPC', tone: 'blue', fromSide: 'r', toSide: 'l', fromShift: -10 }),
          mDb: link('mcpBox', 'storeDb', { label: 'SQL query', tone: 'violet', fromSide: 'r', toSide: 'l', toShift: -10 }),
          sUcp: link('slack', 'pubUcp', { label: 'overkill', style: 'fail', fromSide: 'r', toSide: 'l', fromShift: 10 }),
          uDb: link('pubUcp', 'storeDb', { style: 'off', fromSide: 'r', toSide: 'l', toShift: 10 }),
        },
        [
          { path: ['sMcp', 'mDb'], kind: 'fetch', rate: 1.0, bounce: true, back: 'fetch' },
          { path: ['sUcp'], kind: 'fail', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Alternatives',
      chapter: 'tradeoff',
      title: 'Case 5: Browser bots and hosted PSP pages hit walls at N×M scale',
      body: [
        'What about scraping websites or redirecting to payment pages? Browser automation takes little API setup upfront, yet breaks on DOM edits and triggers anti-bot blocks.',
        'On your own storefront, a <span class="term">hosted PSP checkout</span> delegates card entry and processing directly to an acquirer’s ready-made page. That skips open-web agent discovery in 5 build days (illustrative).',
        'Both paths hit a wall once independent AI agents shop across independent stores. Scrapers shatter constantly, while hosted processor pages lock flows into one vendor.',
      ],
      callout: {
        kind: 'warn',
        text: 'Hosted PSP pages excel on your own website. They cannot give external AI Platforms neutral capability discovery across competing merchants.',
      },
      changes: [
        '− Internal Slack Bot, 3 Private MCP Tools, Public UCP Stack, Store Catalog DB, 1-store internal tool vs public UCP',
        '+ Headless Bot, Own Web Buyer, Scraped DOMs, Hosted PSP Page, Scale Limit, Where simpler options hit walls',
        '~ Lock-in risk low → high',
        '~ Build days 3 → 5',
        '~ Protocol fit 3 MCP tools → closed only',
      ],
      metrics: {
        overhead: { v: 'low', tone: 'good' },
        lockIn: { v: 'high', tone: 'bad' },
        days: { v: 5, tone: 'good' },
        fit: { v: 'closed only', tone: 'warn' },
      },
      scene: scene(
        {
          bot: box(115, 100, 'Headless Bot', { icon: 'globe', tone: 'red', state: 'hot', sub: 'browser scraper', w: 165 }),
          ownWeb: box(115, 225, 'Own Web Buyer', { icon: 'user', tone: 'slate', sub: 'merchant website', w: 165 }),
          domTarget: box(400, 100, 'Scraped DOMs', { icon: 'alert', tone: 'red', sub: 'CSS selector drift', w: 185, tags: [tag('breaks on UI edit', 'red')] }),
          pspPage: box(400, 225, 'Hosted PSP Page', { icon: 'bank', tone: 'green', sub: 'Stripe / Adyen UI', w: 185, tags: [tag('wins on own site', 'green')] }),
          scaleWall: box(685, 165, 'Scale Limit', { icon: 'lock', tone: 'amber', sub: 'fragile or locked', w: 160, tags: [tag('high lock-in', 'amber')] }),
          altPanel: panel(400, 390, 'Where simpler options hit walls', [
            '! Scrapers: fragile DOM + blocks',
            '+ Hosted PSP: fast for own website',
            '! Thin MCP: 1-to-1, no shared trust',
            '> Open N×M needs standard discovery',
          ], { w: 355 }),
        },
        {
          scrape: link('bot', 'domTarget', { label: 'scrape HTML', style: 'fail' }),
          domWall: link('domTarget', 'scaleWall', { label: 'breaks', style: 'fail', fromSide: 'r', toSide: 'l', toShift: -10 }),
          ownPsp: link('ownWeb', 'pspPage', { label: 'hosted flow', tone: 'green' }),
          pspWall: link('pspPage', 'scaleWall', { label: '1-PSP lock', style: 'dashed', tone: 'amber', fromSide: 'r', toSide: 'l', toShift: 10 }),
        },
        [
          { path: ['scrape', 'domWall'], kind: 'fail', rate: 0.9 },
          { path: ['ownPsp'], kind: 'fetch', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Open N×M',
      chapter: 'insight',
      title: 'Where UCP shines: open N×M multi-merchant agentic commerce',
      body: [
        'Now connect independent Platforms (Compass and Assistant B) with independent Businesses (Hearth &amp; Roam and Pinecrest Lodge), VaultPay, and ClearSettle.',
        'Instead of writing N×M bespoke adapters, each Business publishes <code>/.well-known/ucp</code> once, intersects capabilities dynamically, and speaks REST, MCP, A2A, or <code>continue_url</code> with identical semantics.',
        'Hearth &amp; Roam stays Merchant of Record with ClearSettle, VaultPay shields raw card data, and 10 build days (illustrative) open every compatible agent.',
      ],
      callout: {
        kind: 'insight',
        text: 'Medium protocol overhead pays off immediately once N Platforms meet M independent Merchants without bilateral contracts.',
      },
      changes: [
        '− Headless Bot, Own Web Buyer, Scraped DOMs, Hosted PSP Page, Scale Limit, Where simpler options hit walls',
        '+ Platforms (N), UCP Discovery, VaultPay, Businesses (M), ClearSettle, When UCP earns its keep',
        '~ Protocol overhead low → med',
        '~ Lock-in risk high → low',
        '~ Build days 5 → 10',
        '~ Protocol fit closed only → open N×M wins',
      ],
      metrics: {
        overhead: { v: 'med', tone: 'warn' },
        lockIn: { v: 'low', tone: 'good' },
        days: { v: 10, tone: 'good' },
        fit: { v: 'open N×M wins', tone: 'good' },
      },
      scene: scene(
        {
          platZone: zone(115, 165, 195, 215, 'Platforms (N)', { tone: 'blue', sub: 'AI agents' }),
          agentB: box(115, 120, 'Assistant B', { icon: 'phone', tone: 'blue', sub: 'A2A / EP', w: 155 }),
          compass: compass(115, 220),
          ucpHub: box(385, 120, 'UCP Discovery', { icon: 'file', tone: 'teal', sub: 'intersect + RFC 9421', w: 185, tags: [tag('open N×M wins', 'green')] }),
          vaultpay: vaultpay(385, 245),
          bizZone: zone(675, 140, 210, 200, 'Businesses (M)', { tone: 'orange', sub: 'keep MoR' }),
          pinecrest: box(675, 95, 'Pinecrest Lodge', { icon: 'service', tone: 'orange', sub: 'partner stays', w: 175 }),
          hearth: hearth(675, 190, { sub: 'coffee & gear' }),
          clearsettle: clearsettle(675, 320, { sub: 'bilateral PSP' }),
          winNxM: panel(345, 410, 'When UCP earns its keep', [
            '+ N Platforms x M Businesses',
            '+ 1 /.well-known/ucp per shop',
            '+ Portable tokens via VaultPay',
            '+ Business stays MoR w/ ClearSettle',
          ], { w: 345 }),
        },
        {
          aUcp: link('agentB', 'ucpHub', { tone: 'blue', fromSide: 'r', toSide: 'l', toShift: -10 }),
          cUcp: link('compass', 'ucpHub', { label: 'UCP', tone: 'blue', fromSide: 'r', toSide: 'l', fromShift: -10, toShift: 10, mid: 0.35 }),
          cVault: link('compass', 'vaultpay', { label: 'tokenize', tone: 'violet', fromSide: 'r', toSide: 'l', fromShift: 12 }),
          uPine: link('ucpHub', 'pinecrest', { tone: 'orange', fromSide: 'r', toSide: 'l', fromShift: -10 }),
          uHearth: link('ucpHub', 'hearth', { label: 'intersect', tone: 'orange', fromSide: 'r', toSide: 'l', fromShift: 10 }),
          hPsp: link('hearth', 'clearsettle', { label: 'settle', tone: 'green', fromSide: 'b', toSide: 't' }),
        },
        [
          { path: ['cVault'], kind: 'sig', bounce: true, back: 'sig', rate: 0.7 },
          { path: ['cUcp', 'uHearth'], kind: 'ucp', rate: 1.0 },
          { path: ['aUcp', 'uPine'], kind: 'profile', rate: 0.7 },
          { path: ['hPsp'], kind: 'fetch', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Scorecard',
      chapter: 'technique',
      title: 'Architectural decision scorecard: pick the simplest winning fit',
      body: [
        'Score every proposed system on counterparties, discovery need, and UX complexity before choosing UCP.',
        `<table>
          <thead><tr><th>Workload</th><th>Scope</th><th>Right Fit</th><th>Why</th></tr></thead>
          <tbody>
            <tr><td>Owned App</td><td>1×1 internal</td><td>REST + PSP SDK</td><td>Zero discovery gain</td></tr>
            <tr><td>ERP Sync</td><td>1×1 partner</td><td>EDI / Kafka</td><td>50k/min bulk stream</td></tr>
            <tr><td>3D Config</td><td>Rich UI rules</td><td>Web + permalink</td><td>200 CAD rules</td></tr>
            <tr><td>Slack Bot</td><td>1 internal DB</td><td>3 MCP tools</td><td>mTLS, no public profile</td></tr>
            <tr><td>AI Retail</td><td>N×M open web</td><td>UCP (08-25)</td><td>Discovery + MoR</td></tr>
          </tbody>
        </table>`,
      ],
      callout: {
        kind: 'tip',
        text: 'Ask one question first: “Do independent Platforms and independent Businesses need to discover and transact without bespoke contracts?”',
      },
      changes: [
        '− Platforms (N), Assistant B, Compass, UCP Discovery, VaultPay, Businesses (M), Pinecrest Lodge, Hearth & Roam, ClearSettle, When UCP earns its keep',
        '+ Integration Gate, Boring 1×1 Protocol, Web UI + Handoff, Full UCP Stack, Architectural decision scorecard',
        '~ Protocol overhead med → by scope',
        '~ Protocol fit open N×M wins → scorecard',
      ],
      metrics: {
        overhead: 'by scope',
        lockIn: { v: 'low', tone: 'good' },
        days: 10,
        fit: 'scorecard',
      },
      scene: scene(
        {
          qGate: box(125, 160, 'Integration Gate', { icon: 'filter', tone: 'amber', sub: 'N×M external?', w: 170 }),
          boringPath: box(425, 82, 'Boring 1×1 Protocol', { icon: 'code', tone: 'blue', sub: 'RPC · EDI · MCP · PSP', w: 205, tags: [tag('1-to-1 / closed', 'green')] }),
          handoffPath: box(425, 238, 'Web UI + Handoff', { icon: 'layers', tone: 'teal', sub: 'permalink / continue_url', w: 205, tags: [tag('rich bespoke UX', 'teal')] }),
          ucpPath: box(685, 160, 'Full UCP Stack', { icon: 'cart', tone: 'orange', sub: 'profile + intersect', w: 175, tags: [tag('open N×M wins', 'orange')] }),
          scorePanel: panel(400, 395, 'Architectural decision scorecard', [
            '> Owned App     -> REST + PSP SDK',
            '> Bilateral ERP -> AS2 EDI / Kafka',
            '> 3D CAD UI     -> Web + permalink',
            '> 1-Store Bot   -> Private MCP',
            '+ Open N×M      -> UCP v2026-08-25',
          ], { w: 355 }),
        },
        {
          toBoring: link('qGate', 'boringPath', { label: 'closed 1×1', tone: 'blue', fromSide: 'r', toSide: 'l', fromShift: -12 }),
          toHandoff: link('qGate', 'handoffPath', { label: 'complex UI', tone: 'teal', fromSide: 'r', toSide: 'l', fromShift: 12 }),
          toUcp: link('qGate', 'ucpPath', { label: 'open N×M', tone: 'orange', fromSide: 'r', toSide: 'l' }),
        },
        [
          { path: ['toBoring'], kind: 'fetch', rate: 0.7 },
          { path: ['toHandoff'], kind: 'profile', rate: 0.7 },
          { path: ['toUcp'], kind: 'ucp', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap: earn UCP’s ceremony with open N×M commerce',
      body: [
        `<ul class="takeaways">
          <li>Skip UCP on <b>closed 1-to-1 owned apps</b>: compiled REST or GraphQL APIs plus a direct PSP SDK beat self-negotiating <code>/.well-known/ucp</code> and RFC 9421 JWKs.</li>
          <li>Keep <b>bilateral EDI</b> (Kafka, AS2, X12) for bulk ERP syncs: UCP’s B2B Procurement TC is only chartered in Draft (<code>main@6ebfda2</code>).</li>
          <li>Keep 200-rule 3D/AR tools in <b>direct web UI</b>, handing off SKUs via <code>dev.ucp.shopping.permalink</code> or <code>continue_url</code> instead of bloating <code>allOf</code>.</li>
          <li>Use a <b>thin MCP wrapper</b> for 1-store internal bots and <b>hosted PSP checkout</b> on your own site, skipping public discovery and brittle scrapers.</li>
          <li>Choose UCP for <b>open N×M commerce</b> connecting independent Platforms and Businesses while preserving Merchant of Record control and portable tokens.</li>
        </ul>`,
      ],
      callout: {
        kind: 'insight',
        text: 'Default to the simplest 1-to-1 protocol that fits; adopt UCP when N independent platforms meet M independent merchants.',
      },
      changes: [
        '− Integration Gate, Boring 1×1 Protocol, Web UI + Handoff, Full UCP Stack, Architectural decision scorecard',
        '+ Closed 1×1 Stack, Direct Target, Open N×M Commerce, UCP Standard, The UCP architectural litmus test',
        '~ Protocol overhead by scope → low–med',
        '~ Protocol fit scorecard → open N×M wins',
      ],
      metrics: {
        overhead: { v: 'low–med', tone: 'good' },
        lockIn: { v: 'low', tone: 'good' },
        days: 10,
        fit: { v: 'open N×M wins', tone: 'good' },
      },
      scene: scene(
        {
          closedPole: box(145, 100, 'Closed 1×1 Stack', { icon: 'code', tone: 'blue', sub: 'RPC · EDI · MCP · PSP', w: 195 }),
          closedOut: box(655, 100, 'Direct Target', { icon: 'db', tone: 'violet', sub: 'same org or 1 partner', w: 195, tags: [tag('zero discovery tax', 'green')] }),
          openPole: box(145, 225, 'Open N×M Commerce', { icon: 'globe', tone: 'blue', sub: 'Compass + AI agents', w: 195 }),
          openOut: box(655, 225, 'UCP Standard', { icon: 'cart', tone: 'orange', sub: '/.well-known/ucp + MoR', w: 195, tags: [tag('open N×M wins', 'green')] }),
          litmusPanel: panel(400, 390, 'The UCP architectural litmus test', [
            '> Same org or 1 partner -> boring 1×1',
            '> Rich visual rules     -> UI + permalink',
            '+ Open N×M storefronts  -> UCP 2026-08-25',
            '# Never pay discovery tax without N×M',
          ], { w: 375 }),
        },
        {
          directLink: link('closedPole', 'closedOut', { label: 'direct 1×1', tone: 'blue' }),
          ucpLink: link('openPole', 'openOut', { label: 'negotiated N×M', tone: 'orange' }),
        },
        [
          { path: ['directLink'], kind: 'fetch', rate: 0.8 },
          { path: ['ucpLink'], kind: 'ucp', rate: 1.0 },
        ],
      ),
    },
  ],
};
