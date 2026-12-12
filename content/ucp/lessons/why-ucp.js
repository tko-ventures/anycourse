import { box, panel, link, tag, scene } from '../../../engine/kit.js';

// Cast helpers: fixed icons and tones across the UCP course (notes/ucp/plan.md).
const maya = (x, y, o = {}) => box(x, y, 'Maya', { icon: 'user', tone: 'slate', sub: 'shopper', ...o });
const compass = (x, y, o = {}) => box(x, y, 'Compass', { icon: 'globe', tone: 'blue', sub: 'AI assistant', ...o });
const agent2 = (x, y, o = {}) => box(x, y, 'Assistant B', { icon: 'phone', tone: 'blue', ...o });
const agent3 = (x, y, o = {}) => box(x, y, 'Assistant C', { icon: 'phone', tone: 'blue', ...o });

const hearth = (x, y, o = {}) => box(x, y, 'Hearth & Roam', { icon: 'cart', tone: 'orange', sub: 'kettles & beans', ...o });
const shop2 = (o = {}) => box(690, 154, 'Nordic Brew', { icon: 'cart', tone: 'orange', ...o });
const shop3 = (o = {}) => box(690, 248, 'Alpine Gear', { icon: 'cart', tone: 'orange', ...o });
const shop4 = (o = {}) => box(690, 344, 'Roast & Co', { icon: 'cart', tone: 'orange', ...o });
const shop5 = (o = {}) => box(690, 438, 'Camp Craft', { icon: 'cart', tone: 'orange', ...o });

const profile = (x, y, o = {}) => box(x, y, '/.well-known/ucp', { icon: 'file', tone: 'teal', sub: 'UCP profile', ...o });
const caps = (x, y, o = {}) => box(x, y, 'Capabilities', { icon: 'layers', tone: 'teal', sub: 'checkout · catalog', ...o });
const transports = (x, y, o = {}) => box(x, y, 'Transport layer', { icon: 'connector', tone: 'blue', sub: 'REST · MCP · A2A · EP', ...o });

const vaultpay = (x, y, o = {}) => box(x, y, 'VaultPay', { icon: 'key', tone: 'violet', sub: 'Credential Provider', ...o });
const clearsettle = (x, y, o = {}) => box(x, y, 'ClearSettle', { icon: 'bank', tone: 'green', sub: 'PSP', ...o });

const fiveShops = (overrides = {}) => ({
  hearth: hearth(690, 58, overrides.hearth),
  shop2: shop2(overrides.shop2),
  shop3: shop3(overrides.shop3),
  shop4: shop4(overrides.shop4),
  shop5: shop5(overrides.shop5),
});

const fourActors = (overrides = {}) => ({
  maya: maya(70, 135, overrides.maya),
  compass: compass(250, 135, { sub: 'Platform', ...overrides.compass }),
  hearth: hearth(700, 135, { sub: 'Business', ...overrides.hearth }),
  vaultpay: vaultpay(250, 375, overrides.vaultpay),
  clearsettle: clearsettle(700, 375, overrides.clearsettle),
});

const fourActorLinks = (overrides = {}) => ({
  ask: link('maya', 'compass', { fromSide: 'r', toSide: 'l', label: 'buy', ...overrides.ask }),
  toVault: link('compass', 'vaultpay', { fromSide: 'b', toSide: 't', label: 'tokenize', ...overrides.toVault }),
  toHearth: link('compass', 'hearth', { fromSide: 'r', toSide: 'l', label: 'checkout + token', ...overrides.toHearth }),
  toPsp: link('hearth', 'clearsettle', { fromSide: 'b', toSide: 't', label: 'charge & settle', ...overrides.toPsp }),
});

// Helper for 5 fanned straight links from Compass to the 5 shops.
const fanLinks = (fromId, opts = {}) => ({
  l1: link(fromId, 'hearth', { fromSide: 'r', toSide: 'l', fromShift: -16, straight: true, ...opts.l1 }),
  l2: link(fromId, 'shop2', { fromSide: 'r', toSide: 'l', fromShift: -8, straight: true, ...opts.l2 }),
  l3: link(fromId, 'shop3', { fromSide: 'r', toSide: 'l', fromShift: 0, straight: true, ...opts.l3 }),
  l4: link(fromId, 'shop4', { fromSide: 'r', toSide: 'l', fromShift: 8, straight: true, ...opts.l4 }),
  l5: link(fromId, 'shop5', { fromSide: 'r', toSide: 'l', fromShift: 16, straight: true, ...opts.l5 }),
});

const step9Scene = scene(
  {
    ...fourActors({
      compass: { tags: [tag('no raw PAN', 'green')] },
      hearth: { tags: [tag('Merchant of Record', 'orange')] },
      clearsettle: { tags: [tag('needs PSP keys', 'amber')] },
    }),
    bounds: panel(485, 285, 'Protocol boundaries', [
      '! Unshared caps are rejected',
      '# Missing input -> continue_url',
      '> Business <-> PSP: own contract',
      '> Auth & keys still required',
    ]),
  },
  {
    ...fourActorLinks({
      toHearth: { fromShift: -12, toShift: -12, labelAt: 0.33 },
      toPsp: { heads: 'both', tone: 'green', label: 'bilateral contract', labelAt: 0.32 },
    }),
    badExt: link('compass', 'hearth', {
      fromSide: 'r',
      toSide: 'l',
      fromShift: 12,
      toShift: 12,
      style: 'fail',
      label: 'unshared ext',
      labelAt: 0.72,
    }),
  },
  [
    { path: ['ask'], kind: 'ucp', rate: 0.7 },
    { path: ['toVault'], kind: 'token', bounce: true, back: 'token', rate: 0.7 },
    { path: ['toHearth'], pattern: ['ucp', 'token'], rate: 0.9 },
    { path: ['badExt'], kind: 'fail', rate: 0.6 },
    { path: ['toPsp'], kind: 'token', bounce: true, back: 'ucp', rate: 0.7 },
  ],
);

const recapScene = scene(
  {
    ...fourActors({
      compass: { tags: [tag('no raw PAN', 'green')] },
      hearth: { tags: [tag('Merchant of Record', 'orange')] },
    }),
    summary: panel(485, 285, 'UCP in one view', [
      '+ 1 discovery: /.well-known/ucp',
      '+ Shared capabilities & transports',
      '> 4 actors isolate card tokens',
      '+ Business keeps MoR & PSP ties',
    ]),
  },
  {
    ...fourActorLinks({
      toHearth: { label: 'one-way token ->' },
      toPsp: { heads: 'both', tone: 'green', label: 'charge & settle' },
    }),
  },
  [
    { path: ['ask'], kind: 'ucp', rate: 0.8 },
    { path: ['toVault'], kind: 'token', bounce: true, back: 'token', rate: 0.8 },
    { path: ['toHearth'], pattern: ['ucp', 'token'], rate: 1.0 },
    { path: ['toPsp'], kind: 'token', rate: 0.8 },
  ],
);

export default {
  id: 'why-ucp',
  title: 'Why UCP Exists: Solving N×M Agentic Commerce',
  summary: 'Why brittle scrapers and N×M adapters fail, and how UCP v2026-08-25 unifies discovery and 4-actor checkout.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'links', label: 'Integrations', better: 'lower' },
    { key: 'breaks', label: 'Breakages', better: 'lower' },
    { key: 'okPct', label: 'Checkout %', unit: '%', better: 'higher' },
    { key: 'mor', label: 'MoR control' },
  ],
  legend: [
    ['fetch', 'HTML / bespoke API'],
    'ucp',
    'profile',
    'token',
    'fail',
  ],
  goals: [
    { text: 'Why storefront redesigns break brittle HTML scrapers', step: 2 },
    { text: 'Why bespoke APIs create an N×M integration tangle', step: 3 },
    { text: 'How a Platform discovers a Business via its UCP profile', step: 4 },
    { text: 'How Businesses declare standardized capabilities', step: 5 },
    { text: 'How four actors separate shopping from card credentials', step: 7 },
    { text: 'Why one-way tokens keep the Business as Merchant of Record', step: 8 },
  ],
  quiz: [
    {
      q: 'Compass and four rival AI assistants integrate with Hearth & Roam via bespoke APIs. A sixth assistant launches next month. What happens compared to UCP?',
      options: [
        'Bespoke APIs need one more custom adapter per shop; under UCP, the new assistant discovers each shop’s /.well-known/ucp profile once',
        'Bespoke APIs reuse existing HTML scrapers automatically; UCP still requires Hearth & Roam to write a custom adapter per assistant',
        'Neither approach needs work on the shop side, because the sixth assistant handles every merchant schema internally',
      ],
      answer: 0,
      why: 'Custom integrations grow as N×M: adding one more assistant adds a bespoke link at every shop. Under UCP, each shop publishes /.well-known/ucp once and any compatible Platform discovers it.',
    },
    {
      q: 'Compass asks Hearth & Roam for a custom gift-wrap feature that Hearth & Roam does not advertise in its /.well-known/ucp profile. What should happen?',
      options: [
        'Hearth & Roam activates the feature anyway and extracts fields from HTML checkout tags',
        'The unshared feature stays inactive, and Compass proceeds only with capabilities both parties advertised',
        'Compass falls back to scraping the gift-wrap form directly through ClearSettle’s gateway',
      ],
      answer: 1,
      why: 'UCP negotiation is opt-in and exact. Only capabilities both parties declare become active, so unshared extensions are excluded instead of breaking payloads.',
    },
    {
      q: 'During Maya’s checkout, VaultPay issues a payment token for her card. How does Hearth & Roam use it, and what must it never do?',
      options: [
        'It sends the token back to Compass in the response so Compass can settle funds with ClearSettle directly',
        'It replaces ClearSettle as acquirer and stores Maya’s raw card number in its own /.well-known/ucp profile',
        'It settles the charge through ClearSettle and never echoes the credential back in checkout responses',
      ],
      answer: 2,
      why: 'Credentials flow strictly one way (Platform → Business). Hearth & Roam submits the token to ClearSettle under their acquiring agreement and must never echo credentials back.',
    },
    {
      q: 'Compass routes a kettle purchase to Hearth & Roam over MCP instead of REST. Which statement about Merchant of Record control and payment contracts holds?',
      options: [
        'Compass becomes the Merchant of Record because MCP runs inside the AI assistant’s tool loop',
        'Switching from REST to MCP moves tax and refund liability onto VaultPay until settlement finishes',
        'UCP waives Hearth & Roam’s acquiring contract so any agent can settle directly with card networks',
        'Hearth & Roam remains Merchant of Record for pricing, tax, and refunds, and still needs its ClearSettle contract',
      ],
      answer: 3,
      why: 'Transport bindings only change how messages travel on the wire. Hearth & Roam stays Merchant of Record regardless of REST or MCP, and still relies on its bilateral ClearSettle contract.',
    },
  ],
  steps: [
    {
      short: 'Scrapers',
      chapter: 'setup',
      title: 'Compass shops five stores with brittle scripts',
      body: [
        'Maya asks Compass, her AI shopping assistant, to price a pour-over kettle and coffee beans across Hearth & Roam and four other shops.',
        'Without a shared commerce standard, Compass writes a custom HTML scraper for each storefront. Five shops mean five fragile scripts.',
        'Today every storefront matches the selectors Compass expects, so all five checkouts succeed.',
      ],
      metrics: { links: 5, breaks: 0, okPct: 100, mor: 'Storefront' },
      scene: scene(
        { maya: maya(75, 190), compass: compass(260, 190), ...fiveShops() },
        {
          ask: link('maya', 'compass', { fromSide: 'r', toSide: 'l', label: 'buy' }),
          ...fanLinks('compass', { l3: { label: 'scrape HTML', labelAt: 0.55 } }),
        },
        [
          { path: ['ask'], kind: 'fetch', rate: 0.8 },
          { paths: [['l1'], ['l2'], ['l3'], ['l4'], ['l5']], kind: 'fetch', bounce: true, back: 'fetch', rate: 2 },
        ],
      ),
    },
    {
      short: 'DOM breaks',
      chapter: 'problem',
      title: 'Storefront redesigns break brittle HTML scrapers',
      body: [
        'Overnight, Hearth & Roam, Alpine Gear, and Camp Craft restyle their product pages and rename checkout buttons.',
        'Every shop server is healthy, yet three of Compass’s five scrapers break on missing HTML elements. In this example, checkout success plunges from 100% to 40%.',
      ],
      callout: {
        kind: 'warn',
        text: 'Web pages are built for human eyes, not machine checkout. Any CSS refactor silently breaks automated agents.',
      },
      changes: [
        '+ Why scrapers break panel',
        '~ Three HTML scrapers fail on DOM changes',
        '~ Breakages 0 → 3',
        '~ Checkout % 100 → 40%',
      ],
      metrics: { links: 5, breaks: { v: 3, tone: 'bad' }, okPct: { v: 40, tone: 'bad' }, mor: 'Storefront' },
      scene: scene(
        {
          maya: maya(75, 190),
          compass: compass(260, 190),
          ...fiveShops({
            hearth: { tags: [tag('DOM changed', 'red')] },
            shop3: { tags: [tag('DOM changed', 'red')] },
            shop5: { tags: [tag('DOM changed', 'red')] },
          }),
          whyBreak: panel(185, 385, 'Why scrapers break', [
            '# brittle CSS selectors',
            '! Hearth & Roam HTML changed',
            '! Alpine Gear checkout moved',
            '! Camp Craft DOM updated',
            '# 3 of 5 checkouts fail',
          ]),
        },
        {
          ask: link('maya', 'compass', { fromSide: 'r', toSide: 'l', label: 'buy' }),
          ...fanLinks('compass', {
            l1: { style: 'fail' },
            l3: { style: 'fail', label: 'DOM broken', labelAt: 0.55 },
            l5: { style: 'fail' },
          }),
        },
        [
          { path: ['ask'], kind: 'fetch', rate: 0.7 },
          { paths: [['l2'], ['l4']], kind: 'fetch', bounce: true, back: 'fetch', rate: 1 },
          { paths: [['l1'], ['l3'], ['l5']], kind: 'fail', rate: 1.5 },
        ],
      ),
    },
    {
      short: 'N×M tangle',
      chapter: 'problem',
      title: 'Bespoke APIs create an N×M integration tangle',
      body: [
        'To replace fragile scraping, Compass and two rival AI assistants ask all five shops to build private REST adapters.',
        'Every assistant invents its own payload fields, so 3 assistants across 5 shops require 3 × 5 = 15 bespoke adapters. Five assistants would mean 5 × 5 = 25.',
        'Even then, schema drift breaks 3 of 15 adapters (80% succeed), and hosted agent carts blur who owns storefront policy.',
      ],
      callout: {
        kind: 'warn',
        text: 'One-off adapters scale quadratically as N × M. Every new assistant forces work on every merchant, and vice versa.',
      },
      changes: [
        '+ Assistant B and Assistant C',
        '+ N×M bespoke adapters panel',
        '− Why scrapers break panel',
        '~ Integrations 5 → 15',
        '~ Checkout % 40 → 80%',
        '~ MoR control: Split',
      ],
      metrics: {
        links: { v: 15, tone: 'bad' },
        breaks: { v: 3, tone: 'warn' },
        okPct: { v: 80, tone: 'warn' },
        mor: { v: 'Split', tone: 'warn' },
      },
      scene: scene(
        {
          maya: maya(75, 115),
          compass: compass(255, 115),
          agent2: agent2(255, 225),
          agent3: agent3(255, 330),
          ...fiveShops(),
          nmPanel: panel(165, 435, 'N×M bespoke adapters', [
            '  3 assistants x 5 shops = 15',
            '! 3 of 15 adapters drifted',
            '# 5 assistants -> 25 adapters',
          ]),
        },
        {
          ask: link('maya', 'compass', { fromSide: 'r', toSide: 'l', label: 'buy' }),
          ...fanLinks('compass', { l4: { style: 'fail' } }),
          b1: link('agent2', 'hearth', { fromSide: 'r', toSide: 'l', fromShift: -12, straight: true }),
          b2: link('agent2', 'shop2', { fromSide: 'r', toSide: 'l', fromShift: -6, straight: true, style: 'fail' }),
          b3: link('agent2', 'shop3', { fromSide: 'r', toSide: 'l', fromShift: 0, straight: true }),
          b4: link('agent2', 'shop4', { fromSide: 'r', toSide: 'l', fromShift: 6, straight: true }),
          b5: link('agent2', 'shop5', { fromSide: 'r', toSide: 'l', fromShift: 12, straight: true }),
          c1: link('agent3', 'hearth', { fromSide: 'r', toSide: 'l', fromShift: -12, straight: true }),
          c2: link('agent3', 'shop2', { fromSide: 'r', toSide: 'l', fromShift: -6, straight: true }),
          c3: link('agent3', 'shop3', { fromSide: 'r', toSide: 'l', fromShift: 0, straight: true }),
          c4: link('agent3', 'shop4', { fromSide: 'r', toSide: 'l', fromShift: 6, straight: true }),
          c5: link('agent3', 'shop5', { fromSide: 'r', toSide: 'l', fromShift: 12, straight: true, style: 'fail' }),
        },
        [
          { path: ['ask'], kind: 'fetch', rate: 0.7 },
          { paths: [['l1'], ['l2'], ['l3'], ['l5'], ['b1'], ['b3'], ['b4'], ['b5'], ['c1'], ['c2'], ['c3'], ['c4']], kind: 'fetch', rate: 2.5 },
          { paths: [['l4'], ['b2'], ['c5']], kind: 'fail', rate: 1.2 },
        ],
      ),
    },
    {
      short: 'Discovery',
      chapter: 'solution',
      title: 'A Platform discovers each Business via one profile',
      body: [
        'The Universal Commerce Protocol (UCP, version <code>v2026-08-25</code>) breaks the N×M trap with two clear roles.',
        'A <span class="term">Platform</span> consumes commerce features (here, Compass). A <span class="term">Business</span> exposes them (Hearth & Roam and its peers).',
        'Each Business publishes one machine-readable <span class="term">profile</span> at the well-known path <code>/.well-known/ucp</code>. Compass builds one UCP client and discovers all five stores.',
      ],
      callout: {
        kind: 'insight',
        text: 'Discovery is permissionless: any Platform can read a Business’s <code>/.well-known/ucp</code> JSON and start talking without prior per-store code.',
      },
      changes: [
        '+ /.well-known/ucp profile',
        '+ UCP v2026-08-25 panel',
        '− Assistant B and Assistant C',
        '− N×M bespoke adapters panel',
        '~ Integrations 15 → 1',
        '~ Breakages 3 → 0',
        '~ Checkout % 80 → 100%',
        '~ MoR control: Business',
      ],
      metrics: { links: 1, breaks: 0, okPct: 100, mor: 'Business' },
      scene: scene(
        {
          maya: maya(75, 248),
          compass: compass(235, 248, { sub: 'Platform' }),
          prof: profile(455, 58),
          ...fiveShops({ hearth: { sub: 'Business' } }),
          ucpNote: panel(185, 405, 'UCP v2026-08-25', [
            '+ GET /.well-known/ucp',
            '+ Platform = Compass',
            '+ Business = Hearth & Roam',
            '# 1 client fits all 5 shops',
          ]),
        },
        {
          ask: link('maya', 'compass', { fromSide: 'r', toSide: 'l', label: 'buy' }),
          getProf: link('compass', 'prof', { fromSide: 'r', toSide: 'l', label: 'GET profile', labelAt: 0.35, straight: true }),
          pubProf: link('hearth', 'prof', { fromSide: 'l', toSide: 'r', style: 'dashed', heads: 'none', label: 'publishes' }),
          l2: link('compass', 'shop2', { fromSide: 'r', toSide: 'l', fromShift: -8, straight: true }),
          l3: link('compass', 'shop3', { fromSide: 'r', toSide: 'l', fromShift: 0, straight: true }),
          l4: link('compass', 'shop4', { fromSide: 'r', toSide: 'l', fromShift: 8, straight: true }),
          l5: link('compass', 'shop5', { fromSide: 'r', toSide: 'l', fromShift: 16, straight: true }),
        },
        [
          { path: ['ask'], kind: 'ucp', rate: 0.7 },
          { path: ['getProf'], kind: 'profile', bounce: true, back: 'profile', rate: 0.9 },
          { paths: [['l2'], ['l3'], ['l4'], ['l5']], kind: 'profile', bounce: true, back: 'profile', rate: 1.6 },
        ],
      ),
    },
    {
      short: 'Cap layer',
      chapter: 'technique',
      title: 'Businesses declare standardized capabilities',
      body: [
        'Inside its <code>/.well-known/ucp</code> profile, a Business lists discrete, versioned features called <span class="term">capabilities</span>.',
        'Core features like <code>dev.ucp.shopping.catalog.search</code> and <code>dev.ucp.shopping.checkout</code> pair with extensions such as <code>dev.ucp.shopping.fulfillment</code> and <code>dev.ucp.shopping.discount</code>.',
        'Compass runs one checkout flow across all five shops.',
      ],
      changes: [
        '+ Capabilities layer across 5 shops',
        '+ Shared capabilities panel',
        '− UCP v2026-08-25 panel',
      ],
      metrics: { links: 1, breaks: 0, okPct: 100, mor: 'Business' },
      scene: scene(
        {
          maya: maya(75, 248),
          compass: compass(235, 248, { sub: 'Platform' }),
          prof: profile(455, 58),
          caps: caps(455, 248),
          ...fiveShops({ hearth: { sub: 'Business' } }),
          capPanel: panel(185, 405, 'Shared capabilities', [
            '> dev.ucp.shopping.catalog.search',
            '> dev.ucp.shopping.checkout',
            '+ dev.ucp.shopping.fulfillment',
            '+ dev.ucp.shopping.discount',
          ]),
        },
        {
          ask: link('maya', 'compass', { fromSide: 'r', toSide: 'l', label: 'buy' }),
          toCaps: link('compass', 'caps', { fromSide: 'r', toSide: 'l', label: 'UCP call' }),
          profDecl: link('prof', 'caps', { fromSide: 'b', toSide: 't', style: 'dashed', label: 'declares' }),
          pubProf: link('hearth', 'prof', { fromSide: 'l', toSide: 'r', style: 'dashed', heads: 'none' }),
          ...fanLinks('caps'),
        },
        [
          { path: ['ask'], kind: 'ucp', rate: 0.7 },
          { path: ['profDecl'], kind: 'profile', rate: 0.6 },
          { path: ['toCaps'], kind: 'ucp', rate: 1.2 },
          { paths: [['l1'], ['l2'], ['l3'], ['l4'], ['l5']], kind: 'ucp', bounce: true, back: 'ucp', rate: 2 },
        ],
      ),
    },
    {
      short: 'Transport',
      chapter: 'technique',
      title: 'One capability model across every transport',
      body: [
        'UCP separates what a service does from how bytes cross the wire. Under <code>dev.ucp.shopping</code>, Hearth & Roam exposes identical capabilities over four transports.',
        'Apps use <b>REST</b> (OpenAPI). AI agents call <b>MCP</b> tools (OpenRPC) or <b>A2A</b> Agent Cards. Custom flows embed UI via <b>Embedded</b>.',
        'Compass picks MCP or REST without changing Hearth & Roam’s checkout logic.',
      ],
      callout: {
        kind: 'tip',
        text: 'Transport bindings carry the same schemas and statuses. Picking MCP over REST never invents a second commerce API.',
      },
      changes: [
        '+ Transport layer for REST, MCP, A2A, and EP',
        '+ Same logic across 4 transports panel',
        '− Nordic Brew, Alpine Gear, Roast & Co, Camp Craft',
        '− Shared capabilities panel',
      ],
      metrics: { links: 1, breaks: 0, okPct: 100, mor: 'Business' },
      scene: scene(
        {
          maya: maya(70, 248),
          compass: compass(235, 248, { sub: 'Platform' }),
          caps: caps(465, 105, { sub: 'dev.ucp.shopping' }),
          transports: transports(465, 248),
          prof: profile(700, 105, { sub: 'service bindings' }),
          hearth: hearth(700, 248, { sub: 'Business' }),
          txPanel: panel(465, 415, 'Same logic across 4 transports', [
            '> REST      OpenAPI 3.1.0',
            '> MCP       OpenRPC (AI tools)',
            '> A2A       Agent Card',
            '> Embedded  JSON-RPC iframe UI',
          ]),
        },
        {
          ask: link('maya', 'compass', { fromSide: 'r', toSide: 'l', label: 'buy' }),
          toTx: link('compass', 'transports', { fromSide: 'r', toSide: 'l', label: 'MCP / REST' }),
          bindCap: link('caps', 'transports', { fromSide: 'b', toSide: 't', style: 'dashed', label: 'binds to' }),
          profCap: link('prof', 'caps', { fromSide: 'l', toSide: 'r', style: 'dashed', label: 'lists' }),
          pubProf: link('hearth', 'prof', { fromSide: 't', toSide: 'b', style: 'dashed', heads: 'none' }),
          toBiz: link('transports', 'hearth', { fromSide: 'r', toSide: 'l', label: 'checkout' }),
        },
        [
          { path: ['ask'], kind: 'ucp', rate: 0.7 },
          { path: ['profCap'], kind: 'profile', rate: 0.6 },
          { path: ['toTx', 'toBiz'], kind: 'ucp', bounce: true, back: 'ucp', rate: 1.0 },
        ],
      ),
    },
    {
      short: '4 actors',
      chapter: 'technique',
      title: 'Four actors separate shopping from card credentials',
      body: [
        'Who touches Maya’s card? UCP isolates sensitive payment data using four distinct actors.',
        '<b>Platform</b> (Compass) runs Maya’s session. <b>Business</b> (Hearth & Roam) prices and fulfills the order.',
        'A <span class="term">Credential Provider</span> (VaultPay) authenticates Maya and mints a single-use payment token. A <span class="term">Payment Service Provider</span> (ClearSettle) authorizes and settles funds for the Business.',
      ],
      changes: [
        '+ VaultPay (Credential Provider)',
        '+ ClearSettle (PSP)',
        '− /.well-known/ucp profile, Capabilities, and Transport layer',
        '− Same logic across 4 transports panel',
      ],
      metrics: { links: 1, breaks: 0, okPct: 100, mor: 'Business' },
      scene: scene(
        fourActors(),
        fourActorLinks(),
        [
          { path: ['ask'], kind: 'ucp', rate: 0.7 },
          { path: ['toVault'], kind: 'token', bounce: true, back: 'token', rate: 0.8 },
          { path: ['toHearth'], pattern: ['ucp', 'token'], rate: 1.0 },
          { path: ['toPsp'], kind: 'token', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'MoR role',
      chapter: 'insight',
      title: 'One-way tokens keep the Business as Merchant of Record',
      body: [
        'Hearth & Roam stays the <span class="term">Merchant of Record</span> (MoR). It sets prices, calculates tax and shipping, owns fraud and refund liability, and settles through ClearSettle.',
        'Payment credentials flow strictly one way: Platform → Business. Hearth & Roam must never echo tokens or card data back in checkout responses.',
        'Because Compass only passes an opaque VaultPay token, raw card numbers never enter the AI Platform’s compliance boundary.',
      ],
      callout: {
        kind: 'insight',
        text: 'One-way credentials keep PCI compliance narrow while letting the Business keep full control of the customer order.',
      },
      changes: [
        '+ MoR & credential rules panel',
        '~ Compass gets no raw PAN; Hearth & Roam is MoR',
        '~ MoR control: Hearth & Roam',
      ],
      metrics: { links: 1, breaks: 0, okPct: 100, mor: { v: 'Hearth & Roam', tone: 'good' } },
      scene: scene(
        {
          ...fourActors({
            compass: { tags: [tag('no raw PAN', 'green')] },
            hearth: { tags: [tag('Merchant of Record', 'orange')] },
          }),
          rules: panel(485, 285, 'MoR & credential rules', [
            '+ Business = Merchant of Record',
            '+ Owns tax, shipping, refunds',
            '> Creds: Platform -> Business',
            '! Never echoed back in response',
          ]),
        },
        fourActorLinks({
          toHearth: { label: 'one-way token ->' },
        }),
        [
          { path: ['ask'], kind: 'ucp', rate: 0.7 },
          { path: ['toVault'], kind: 'token', bounce: true, back: 'token', rate: 0.8 },
          { path: ['toHearth'], pattern: ['ucp', 'token'], rate: 1.0 },
          { path: ['toPsp'], kind: 'token', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Limits',
      chapter: 'tradeoff',
      title: 'UCP standardizes wires, not trust or unshared features',
      body: [
        'Shared discovery eliminates N×M plumbing, yet two boundaries stay deliberate.',
        'First, if Compass sends an unshared extension Hearth & Roam never advertised, Hearth & Roam excludes it instead of guessing. When buyer input is missing, checkout shifts to <code>requires_escalation</code> with a <code>continue_url</code> handoff.',
        'Second, UCP does not waive acquiring contracts: Hearth & Roam still maintains its bilateral keys and settlement agreement with ClearSettle.',
      ],
      callout: {
        kind: 'warn',
        text: 'A standard wire contract never bypasses merchant risk rules or PSP onboarding. Discovery proves format compatibility, not financial trust.',
      },
      changes: [
        '+ Protocol boundaries panel',
        '+ Unshared extension probe rejected cleanly',
        '− MoR & credential rules panel',
      ],
      metrics: { links: 1, breaks: 0, okPct: 100, mor: { v: 'Hearth & Roam', tone: 'good' } },
      scene: step9Scene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap: open discovery and four-actor commerce',
      body: [
        '<ul class="takeaways">'
          + '<li>HTML scrapers break on page redesigns, and bespoke APIs grow as an N×M tangle of one-off adapters.</li>'
          + '<li>A <b>Business</b> publishes a machine-readable <b>profile</b> at <code>/.well-known/ucp</code> so any <b>Platform</b> can discover it once (<code>v2026-08-25</code>).</li>'
          + '<li>Negotiated <b>capabilities</b> run identically over REST, MCP, A2A, and Embedded transports.</li>'
          + '<li>The four-actor model (Platform, Business, <b>Credential Provider</b>, <b>Payment Service Provider</b>) keeps payment credentials one-way.</li>'
          + '<li>The Business remains <b>Merchant of Record</b> and keeps its bilateral PSP contract.</li>'
          + '</ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Reverse-Domain Namespaces &amp; Authority Binding</b>. How UCP names capabilities without a central registry and proves who owns a schema.',
      },
      changes: [
        '+ UCP in one view panel',
        '− Protocol boundaries panel',
        '~ Healthy 4-actor checkout flow',
      ],
      metrics: { links: 1, breaks: 0, okPct: 100, mor: { v: 'Hearth & Roam', tone: 'good' } },
      scene: recapScene,
    },
  ],
};
