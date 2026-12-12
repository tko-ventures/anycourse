import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Cast: Compass (Platform), Hearth & Roam (Business / MoR), VaultPay (CP),
// ClearSettle (PSP), and the production adapter layers built step by step.
const compass = (x = 96, y = 178, o = {}) =>
  box(x, y, 'Compass', { icon: 'globe', tone: 'blue', sub: 'Platform', ...o });

const engineCore = (x = 646, y = 178, o = {}) =>
  box(x, y, 'Business Engine', { icon: 'service', tone: 'orange', sub: 'unified UCP core', ...o });

const clearsettle = (x = 696, y = 250, o = {}) =>
  box(x, y, 'ClearSettle', { icon: 'bank', tone: 'green', sub: 'PSP · /detokenize', ...o });

export default {
  id: 'design-merchant-adapter',
  title: 'Whole System: Building a Production UCP Business',
  summary: 'End-to-end UCP Business: profile-driven 1+N codegen, unified core, hardened edge, ClearSettle, and webhooks.',
  minutes: 11,
  level: 'advanced',
  metrics: [
    { key: 'layers', label: 'Validation layers' },
    { key: 'dups', label: 'Duplicated logic', better: 'lower' },
    { key: 'relPct', label: 'Pay reliability', unit: '%', better: 'higher' },
    { key: 'covPct', label: 'Test coverage', unit: '%', better: 'higher' },
  ],
  legend: ['ucp', 'profile', 'sig', 'token', 'hook', 'fail'],
  goals: [
    { text: 'How one profile.json generates routes and typed models via ucp-schema', step: 2 },
    { text: 'How validation layering uses 1 + N layers instead of 2^N combinations', step: 3 },
    { text: 'How thin REST, MCP, and EP adapters achieve zero duplicated logic', step: 5 },
    { text: 'How SSRF pinning, RFC 9421, and fail-closed idempotency harden the edge', step: 7 },
    { text: 'How ClearSettle tokenization and transactional outbox webhooks work', step: 9 },
    { text: 'How a conformance suite proves parity against operational trade-offs', step: 10 },
  ],
  quiz: [
    {
      q: 'Hearth &amp; Roam compiles <code>profile.json</code> with 6 extensions into <code>1 + N</code> layers using <code>ucp-schema</code> (<code>main@6ebfda2</code>). During checkout, Compass negotiates only <code>dev.ucp.shopping.discount</code> and sends boolean <code>true</code> inside an integer field. What should the adapter do?',
      options: [
        'Compile a fresh 2^6 static schema subset first, then coerce the boolean inside the REST controller',
        'Skip JSON Schema checks and trust generated Pydantic DTOs so true casts cleanly to integer 1',
        'Validate against base plus the active discount layer via JSON Schema first, rejecting the boolean',
        'Validate against all 6 extension layers in generated/full/ and reject missing loyalty fields',
      ],
      answer: 2,
      why: 'Generated DTOs can be looser than JSON Schema (coercing booleans to integers or accepting nulls), so the Business validates against the <code>base</code> JSON Schema plus only the active negotiated extension layers first. Unnegotiated layers stay inactive, and invalid field types fail validation.',
    },
    {
      q: 'During a flash sale, a proxy re-serializes JSON keys alphabetically before reaching Hearth &amp; Roam, and Hearth &amp; Roam’s idempotency database goes offline during a retried <code>POST /checkout-sessions/chk_42/complete</code>. What must the hardened edge return?',
      options: [
        'HTTP 400 digest_mismatch on the re-serialized request, and fail-closed HTTP 503 on the DB outage',
        'HTTP 401 signature_invalid after running JCS canonicalization, and 200 OK by skipping the DB check',
        'HTTP 409 Conflict for both requests while letting the fetcher follow a 302 backup profile URL',
        'HTTP 424 profile_unreachable on the JSON mutation, and HTTP 201 by creating a second order row',
      ],
      answer: 0,
      why: '<code>Content-Digest</code> hashes exact raw HTTP body bytes without JCS canonicalization, so proxy re-serialization alters the wire bytes and fails with <code>400 digest_mismatch</code>. When idempotency storage is unavailable, UCP requires failing closed with <code>503 Service Unavailable</code> (and <code>Retry-After</code>) rather than risking duplicate charges.',
    },
    {
      q: 'Hearth &amp; Roam serves checkout over both REST and MCP from one Business Engine. Compass completes <code>chk_42</code> over MCP using a VaultPay token routed via <code>handler_id</code> to ClearSettle, and Maya’s EU issuer triggers a 3DS2 challenge. What must the MCP response do?',
      options: [
        'Echo credential.token inside content[] for audit logging and return HTTP 422 version_unsupported',
        'Let the MCP adapter compute its own discount math and return the token inside ucp.capabilities',
        'Send raw card PANs back to Compass in result.structuredContent so Compass completes 3DS2 locally',
        'Omit credential.token per ucp_response, emit actions{} or continue_url, and return structuredContent',
      ],
      answer: 3,
      why: 'Under UCP, write-only payment credentials carry <code>ucp_response: "omit"</code> so <code>credential.token</code> is never echoed back. ClearSettle SCA triggers 3DS2 <code>actions{}</code> or <code>requires_escalation</code> with <code>continue_url</code>, and MCP returns the exact same business payload as REST inside <code>result.structuredContent</code>.',
    },
    {
      q: 'Hearth &amp; Roam’s transactional outbox worker pushes an update for <code>ord_91</code> after rotating from <code>hr-2026-08</code> to <code>hr-2026-11</code> in <code>/.well-known/ucp</code>. Which webhook payload and key lifecycle prevent dropped updates at Compass?',
      options: [
        'Push only the changed tracking field with Idempotency-Key, and delete hr-2026-08 from keys[] immediately',
        'Push the full order snapshot with Webhook-Id, Webhook-Timestamp, and RFC 9421 sig, keeping hr-2026-08 >= 7 days',
        'Serve /.well-known/ucp with Cache-Control: no-store so Compass skips caching and fetches hr-2026-11 every push',
        'Send unsigned JSON diffs to webhook_url and require Compass to call POST /detokenize to confirm authenticity',
      ],
      answer: 1,
      why: 'UCP <code>dev.ucp.shopping.order</code> webhooks always push the full current-state order snapshot with <code>Webhook-Id</code>, <code>Webhook-Timestamp</code>, <code>UCP-Agent</code>, and RFC 9421 headers so retries stay idempotent. Overlapping old and new JWKs in <code>keys[]</code> for at least 7 days beyond <code>max-age</code> (never <code>no-store</code>) prevents <code>key_not_found</code> failures.',
    },
  ],
  steps: [
    {
      short: 'Legacy silos',
      chapter: 'setup',
      title: 'Legacy REST, MCP, and EP silos break when new extensions ship',
      body: [
        'Hearth &amp; Roam sells pour-over kettles and whole-bean coffee to Compass shoppers across three legacy storefront endpoints: REST, MCP, and Embedded Protocol (EP).',
        'Each endpoint evolved as a separate silo with handwritten JSON checks, custom discount math, and copied checkout rules (duplicated logic: <code>3</code>).',
        'Whenever Hearth &amp; Roam adds an extension like <code>dev.ucp.shopping.discount</code>, the three silos drift out of sync. Pay reliability stalls at <code>72%</code> and test coverage sits at <code>20%</code> (illustrative).',
      ],
      callout: {
        kind: 'warn',
        text: 'Hand-coded transport silos copy validation, pricing, and state transitions; adding one extension forces three fragile rewrites.',
      },
      metrics: { layers: 0, dups: { v: 3, tone: 'bad' }, relPct: 72, covPct: 20 },
      scene: scene(
        {
          compass: compass(96, 178, { sub: 'REST · MCP · EP' }),
          legacyZone: zone(536, 178, 456, 286, 'Hearth & Roam · Legacy Silos', {
            tone: 'red',
            sub: 'dups: 3 · layers: 0',
          }),
          restSilo: box(416, 94, 'REST Silo', { icon: 'connector', tone: 'orange', sub: 'custom JSON check' }),
          mcpSilo: box(416, 178, 'MCP Silo', { icon: 'phone', tone: 'red', state: 'hot', sub: 'stale promo logic' }),
          epSilo: box(416, 262, 'EP Silo', { icon: 'code', tone: 'amber', sub: 'separate UI rules' }),
          siloDb: box(664, 178, 'Storefront DB', { icon: 'db', tone: 'violet', sub: '3 diverging callers' }),
          siloPanel: panel(400, 412, 'Why legacy silos break (dups: 3)', [
            '! 3 copies of checkout math',
            '! Extension breaks REST/MCP/EP',
            '! 0 generated validation layers',
            '# Pay 72% reliable · 20% tested',
          ]),
        },
        {
          toRest: link('compass', 'restSilo', { label: 'REST', fromSide: 'r', toSide: 'l', fromShift: -12, mid: 0.42, tone: 'blue' }),
          toMcp: link('compass', 'mcpSilo', { label: 'MCP', fromSide: 'r', toSide: 'l', tone: 'red' }),
          toEp: link('compass', 'epSilo', { label: 'EP', fromSide: 'r', toSide: 'l', fromShift: 12, mid: 0.42, tone: 'amber' }),
          rDb: link('restSilo', 'siloDb', { label: 'rule v1', fromSide: 'r', toSide: 'l', toShift: -12, mid: 0.55, tone: 'orange' }),
          mDb: link('mcpSilo', 'siloDb', { label: 'drift!', fromSide: 'r', toSide: 'l', style: 'fail' }),
          eDb: link('epSilo', 'siloDb', { label: 'rule v2', fromSide: 'r', toSide: 'l', toShift: 12, mid: 0.55, tone: 'amber' }),
        },
        [
          { path: ['toRest', 'rDb'], kind: 'ucp', rate: 0.8 },
          { path: ['toMcp', 'mDb'], kind: 'fail', rate: 0.9 },
          { path: ['toEp', 'eDb'], kind: 'ucp', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'profile.json',
      chapter: 'solution',
      title: 'One profile.json generates routes and typed models via ucp-schema',
      body: [
        'Following the <code>main@6ebfda2</code> reference build pattern, Hearth &amp; Roam replaces scattered definitions with one <code>profile.json</code> hosted at the well-known URI <code>/.well-known/ucp</code>.',
        'The profile publishes <code>v2026-08-25</code> metadata (<code>services</code>, <code>capabilities</code>, <code>payment_handlers</code>, and an <code>ES256</code> baseline JWK in <code>keys[]</code>) with <code>Cache-Control: public, max-age=3600</code> and <code>ETag</code>.',
        'At build time, <code>ucp-schema</code> runs <code>generate-openapi</code> and <code>generate-types</code> to compile OpenAPI/OpenRPC routes, typed DTOs, and <code>1</code> base layer, lifting test coverage to <code>35%</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'Routes and models flow from one <code>profile.json</code> source: add a capability, regenerate, and missing handlers fail at startup.',
      },
      changes: [
        '+ Hearth & Roam · Build Pipeline, profile.json, ucp-schema Build & OpenAPI & Types',
        '+ One profile.json (main@6ebfda2) panel',
        '− Hearth & Roam · Legacy Silos, REST Silo, MCP Silo, EP Silo, Storefront DB & Why legacy silos break panel',
        '~ Validation layers 0 → 1',
        '~ Pay reliability 72 → 76%',
        '~ Test coverage 20 → 35%',
      ],
      metrics: { layers: 1, dups: 3, relPct: 76, covPct: 35 },
      scene: scene(
        {
          compass: compass(94, 178, { sub: 'GET /.well-known/ucp' }),
          buildZone: zone(518, 178, 504, 242, 'Hearth & Roam · Build Pipeline', {
            tone: 'orange',
            sub: 'main@6ebfda2 codegen',
          }),
          profFile: box(366, 122, 'profile.json', {
            icon: 'file',
            tone: 'teal',
            sub: 'v2026-08-25 · keys[]',
          }),
          ucpCli: box(366, 242, 'ucp-schema Build', {
            icon: 'gear',
            tone: 'teal',
            sub: 'openapi + types',
          }),
          genOut: box(664, 182, 'OpenAPI & Types', {
            icon: 'code',
            tone: 'orange',
            sub: 'routes + core DTOs',
            tags: [tag('1 base layer', 'green')],
          }),
          pipePanel: panel(400, 408, 'One profile.json (main@6ebfda2)', [
            '+ /.well-known/ucp (max-age>=60)',
            '+ keys[]: ES256 baseline JWK',
            '+ generate-openapi -> routes',
            '+ generate-types   -> base layer',
          ]),
        },
        {
          fetchProf: link('compass', 'profFile', { label: 'GET profile', fromSide: 'r', toSide: 'l', mid: 0.52, labelAt: 0.35, tone: 'teal', heads: 'both' }),
          toCli: link('profFile', 'ucpCli', { label: 'input', fromSide: 'b', toSide: 't', tone: 'teal' }),
          toOut: link('ucpCli', 'genOut', { label: 'codegen', fromSide: 'r', toSide: 'l', mid: 0.45, labelAt: 0.48, tone: 'orange' }),
        },
        [
          { path: ['fetchProf'], kind: 'profile', bounce: true, back: 'profile', rate: 0.75 },
          { path: ['toCli', 'toOut'], kind: 'ucp', rate: 0.85 },
        ],
      ),
    },
    {
      short: '1 + N layers',
      chapter: 'technique',
      title: 'Compile 1 + N validation layers instead of 2^N combinations',
      body: [
        'Hearth &amp; Roam advertises six checkout extensions: fulfillment, discount, consent, loyalty, AP2 mandates, and custom giftwrap. Pre-building every subset would explode into <code>2^6 = 64</code> static schemas.',
        'Instead, <code>reference/build.py</code> (<code>main@6ebfda2</code>) uses <span class="term">validation layering</span>: compiling one base schema plus <code>N</code> isolated extension deltas. Here 6 extensions yield <code>1 + 6 = 7</code> layers instead of 64.',
        'At runtime, Hearth &amp; Roam validates <code>base</code> plus only the negotiated extension layers. That matches <code>allOf composition</code> linearly and lifts test coverage to <code>45%</code>.',
      ],
      callout: {
        kind: 'insight',
        text: '<code>generated/full/</code> advertises all capabilities for OpenAPI and MCP discovery, while per-request checks run only <code>base</code> plus active layers.',
      },
      changes: [
        '+ Hearth & Roam · 1 + N Layers (7) zone, Base Layer (1), 6 Extension Layers & full/ Spec',
        '+ 1 + N validation layers (6 exts) panel',
        '− Hearth & Roam · Build Pipeline, profile.json, ucp-schema Build, OpenAPI & Types & One profile.json panel',
        '~ Validation layers 1 → 7',
        '~ Pay reliability 76 → 80%',
        '~ Test coverage 35 → 45%',
      ],
      metrics: { layers: 7, dups: 3, relPct: 80, covPct: 45 },
      scene: scene(
        {
          compass: compass(94, 178, { sub: 'negotiates 2 of 6' }),
          layerZone: zone(518, 178, 504, 242, 'Hearth & Roam · 1 + N Layers (7)', {
            tone: 'orange',
            sub: 'vs 2^6 = 64 static',
          }),
          baseLayer: box(366, 134, 'Base Layer (1)', { icon: 'layers', tone: 'orange', sub: 'core models' }),
          extLayers: box(366, 236, '6 Extension Layers', { icon: 'filter', tone: 'teal', sub: 'delta schemas only' }),
          fullSpec: box(664, 184, 'full/ Spec', {
            icon: 'file',
            tone: 'teal',
            sub: 'openapi + MCP tools',
            tags: [tag('1 + 6 = 7 layers', 'green')],
          }),
          layerPanel: panel(400, 412, '1 + N validation layers (6 exts)', [
            '+ generated/base/       -> core',
            '+ generated/extensions/ -> +6',
            '+ generated/full/       -> routes',
            '# runs base + active exts (vs 64)',
          ]),
        },
        {
          cToBase: link('compass', 'baseLayer', { label: 'base', fromSide: 'r', toSide: 'l', fromShift: -12, mid: 0.45, labelAt: 0.72, tone: 'blue' }),
          cToExt: link('compass', 'extLayers', { label: '2 exts', fromSide: 'r', toSide: 'l', fromShift: 12, mid: 0.45, labelAt: 0.72, tone: 'teal' }),
          baseFull: link('baseLayer', 'fullSpec', { label: 'core', fromSide: 'r', toSide: 'l', toShift: -10, mid: 0.55, labelAt: 0.42, tone: 'orange' }),
          extFull: link('extLayers', 'fullSpec', { label: 'deltas', fromSide: 'r', toSide: 'l', toShift: 10, mid: 0.55, labelAt: 0.42, tone: 'teal' }),
        },
        [
          { path: ['cToBase', 'baseFull'], kind: 'ucp', rate: 0.85 },
          { path: ['cToExt', 'extFull'], kind: 'profile', rate: 0.85 },
        ],
      ),
    },
    {
      short: 'Unified core',
      chapter: 'solution',
      title: 'One transport-agnostic Business Engine runs all commerce rules',
      body: [
        'Hearth &amp; Roam consolidates all business rules into one transport-agnostic core modeled on <code>Business.call</code> (<code>main@6ebfda2</code>), cutting duplicated logic from <code>3</code> to <code>1</code> during migration.',
        'Every call runs <code>capability intersection</code>, <code>orphan pruning</code>, and response capability selection so <code>ucp.capabilities</code> returns only negotiated capabilities relevant to that operation.',
        'Handlers share exact minor-unit cent totals and <code>BigInt</code> <code>sale basis</code> math (<code>price × quantity × 10^-scale</code>). They also drive the 6 checkout statuses, raising test coverage to <code>60%</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'Keep HTTP headers, JSON-RPC envelopes, and iframe RPCs outside domain handlers so pricing and status transitions stay identical everywhere.',
      },
      changes: [
        '+ Hearth & Roam · Unified Core zone, Intersect Gate, Business Engine & Unified Business Engine rules panel',
        '− Hearth & Roam · 1 + N Layers (7) zone, Base Layer (1), 6 Extension Layers, full/ Spec & 1 + N validation layers panel',
        '~ Duplicated logic 3 → 1',
        '~ Pay reliability 80 → 84%',
        '~ Test coverage 45 → 60%',
      ],
      metrics: { layers: 7, dups: 1, relPct: 84, covPct: 60 },
      scene: scene(
        {
          compass: compass(94, 178, { sub: 'REST · MCP · EP' }),
          coreZone: zone(518, 178, 504, 212, 'Hearth & Roam · Unified Core', {
            tone: 'orange',
            sub: 'Business.call',
          }),
          negGate: box(366, 178, 'Intersect Gate', {
            icon: 'filter',
            tone: 'teal',
            sub: 'prune + 1+N check',
          }),
          engineCore: engineCore(664, 178, {
            sub: 'cents · scale · 6 states',
            tags: [tag('dups: 1', 'amber')],
          }),
          corePanel: panel(400, 412, 'Unified Business Engine rules', [
            '1. intersect caps + prune orphans',
            '2. validate base + active layers',
            '3. cents + BigInt scale math',
            '4. trim ucp.capabilities per op',
          ]),
        },
        {
          toNeg: link('compass', 'negGate', { label: 'typed call', tone: 'blue' }),
          toEng: link('negGate', 'engineCore', { label: 'active caps', tone: 'orange', heads: 'both' }),
        },
        [{ path: ['toNeg', 'toEng'], kind: 'ucp', bounce: true, back: 'profile', rate: 0.9 }],
      ),
    },
    {
      short: 'Wire parity',
      chapter: 'technique',
      title: 'Thin REST, MCP, and EP adapters achieve zero duplicated logic',
      body: [
        'Hearth &amp; Roam replaces the remaining silo code with thin transport wrappers over the Business Engine, bringing duplicated logic down to <code>0</code>.',
        'REST (<code>rest.openapi.json</code>) serves <code>/checkout-sessions</code>, <code>/carts</code>, <code>/catalog/search</code>, <code>/catalog/lookup</code>, and <code>/orders/{id}</code> (returning <code>201</code> on creates and <code>200</code> on <code>ucp.status: "error"</code>).',
        'MCP (<code>mcp.openrpc.json</code>) maps <code>tools/call</code> (<code>meta["ucp-agent"]</code> profile URI, result in <code>structuredContent</code>), while <code>requires_escalation</code> emits <code>continue_url</code> for Embedded Protocol (<code>ec.ready</code> → <code>ec.complete</code>).',
      ],
      callout: {
        kind: 'insight',
        text: 'Thin adapters only unpack transport envelopes and format responses; payloads and business error codes match identically across REST and MCP.',
      },
      changes: [
        '+ Hearth & Roam · 0 Duplication zone, REST Adapter, MCP Adapter, EP Escalation & Thin adapter parity panel',
        '− Hearth & Roam · Unified Core zone, Intersect Gate & Unified Business Engine rules panel',
        '~ Duplicated logic 1 → 0',
        '~ Pay reliability 84 → 88%',
        '~ Test coverage 60 → 68%',
      ],
      metrics: { layers: 7, dups: { v: 0, tone: 'good' }, relPct: 88, covPct: 68 },
      scene: scene(
        {
          compass: compass(94, 178, { sub: 'multi-transport' }),
          parityZone: zone(518, 178, 512, 266, 'Hearth & Roam · 0 Duplication', {
            tone: 'orange',
            sub: 'dups: 0',
          }),
          restBind: box(386, 102, 'REST Adapter', { icon: 'connector', tone: 'blue', sub: '/checkout-sessions · /carts' }),
          mcpBind: box(386, 178, 'MCP Adapter', { icon: 'phone', tone: 'teal', sub: 'tools/call · structured' }),
          epBind: box(386, 254, 'EP Escalation', { icon: 'code', tone: 'amber', sub: 'continue_url · ec.ready' }),
          engineCore: engineCore(648, 178, {
            sub: '1 core · 0 drift',
            tags: [tag('dups: 0', 'green')],
          }),
          adaptPanel: panel(400, 415, 'Thin adapter parity (dups: 0)', [
            '+ REST: /checkout-sessions /carts',
            '+ REST: /catalog/* & /orders/{id}',
            '+ MCP:  tools/call -> structured',
            '+ EP:   continue_url -> ec.ready',
          ]),
        },
        {
          cRest: link('compass', 'restBind', { label: 'REST', fromSide: 'r', toSide: 'l', fromShift: -12, mid: 0.42, tone: 'blue' }),
          cMcp: link('compass', 'mcpBind', { label: 'MCP', fromSide: 'r', toSide: 'l', tone: 'teal' }),
          cEp: link('compass', 'epBind', { label: 'EP', fromSide: 'r', toSide: 'l', fromShift: 12, mid: 0.42, tone: 'amber' }),
          rCore: link('restBind', 'engineCore', { fromSide: 'r', toSide: 'l', toShift: -12, mid: 0.55, tone: 'orange', heads: 'both' }),
          mCore: link('mcpBind', 'engineCore', { fromSide: 'r', toSide: 'l', tone: 'teal', heads: 'both' }),
          eCore: link('epBind', 'engineCore', { fromSide: 'r', toSide: 'l', toShift: 12, mid: 0.55, tone: 'amber', heads: 'both' }),
        },
        [
          { path: ['cRest', 'rCore'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.8 },
          { path: ['cMcp', 'mCore'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.8 },
          { path: ['cEp', 'eCore'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Edge threats',
      chapter: 'problem',
      title: 'Unprotected edge invites SSRF, body tampering, and double charges',
      body: [
        'As <code>main@6ebfda2</code> notes in its “What it leaves out” list, a reference demo omits production edge security. Exposing Hearth &amp; Roam directly triggers three failures.',
        'First, a rogue <code>UCP-Agent</code> triggers <code>SSRF</code> via <code>302</code> redirects and <code>DNS rebinding</code> toward cloud metadata at <code>169.254.169.254</code>. Second, an unsigned middlebox mutates JSON payloads undetected.',
        'Third, a dropped mobile response triggers a blind retry, and an in-memory idempotency map loses keys on restart, dropping illustrative pay reliability to <code>64%</code>.',
      ],
      callout: {
        kind: 'warn',
        text: 'Never run handlers in production without SSRF socket IP pinning, HTTP Message Signatures, and persistent fail-closed idempotency.',
      },
      changes: [
        '+ Rogue Caller, Retry Client, Exposed Edge, Cloud Metadata & Production gaps exposed at edge panel',
        '− Compass, Hearth & Roam · 0 Duplication zone, REST Adapter, MCP Adapter, EP Escalation & Thin adapter parity panel',
        '~ Business Engine exposed (double charge / tampered)',
        '~ Pay reliability 88 → 64%',
      ],
      metrics: { layers: 7, dups: 0, relPct: { v: 64, tone: 'bad' }, covPct: 68 },
      scene: scene(
        {
          rogue: box(102, 108, 'Rogue Caller', { icon: 'alert', tone: 'red', state: 'hot', sub: '302 SSRF + spoof' }),
          retryClient: box(102, 240, 'Retry Client', { icon: 'zap', tone: 'amber', sub: '2x POST + altered' }),
          exposedEdge: box(400, 174, 'Exposed Edge', {
            icon: 'alert',
            tone: 'red',
            state: 'hot',
            sub: 'no pin · no sig · RAM',
            tags: [tag('64% reliable', 'red')],
          }),
          metaTarget: box(690, 108, 'Cloud Metadata', { icon: 'lock', tone: 'red', state: 'down', sub: '169.254.169.254' }),
          engineCore: engineCore(690, 240, {
            tone: 'red',
            state: 'hot',
            sub: '2x charge · tampered',
          }),
          gapPanel: panel(400, 405, 'Production gaps exposed at edge', [
            '! 302 SSRF -> 169.254.169.254',
            '! Unsigned proxy mutates JSON',
            '! Dropped ACK causes 2x charge',
            '! In-memory retry table lost',
          ]),
        },
        {
          ssrfIn: link('rogue', 'exposedEdge', { label: 'evil profile', fromSide: 'r', toSide: 'l', toShift: -10, tone: 'red' }),
          dupIn: link('retryClient', 'exposedEdge', { label: '2x POST / tamper', fromSide: 'r', toSide: 'l', toShift: 10, tone: 'amber' }),
          hitMeta: link('exposedEdge', 'metaTarget', { label: 'DNS rebind', fromSide: 'r', toSide: 'l', fromShift: -10, style: 'fail' }),
          hitBiz: link('exposedEdge', 'engineCore', { label: 'double charge!', fromSide: 'r', toSide: 'l', fromShift: 10, style: 'fail' }),
        },
        [
          { path: ['ssrfIn', 'hitMeta'], kind: 'fail', rate: 0.85 },
          { path: ['dupIn', 'hitBiz'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Hardened edge',
      chapter: 'solution',
      title: 'SSRF-safe fetcher, RFC 9421 verifier, and fail-closed idempotency DB',
      body: [
        'Hearth &amp; Roam places a hardened edge pipeline ahead of its Business Engine, lifting illustrative pay reliability to <code>99%</code> and test coverage to <code>76%</code>.',
        'The fetcher requires HTTPS, refuses <code>3xx</code> redirects, blocks RFC 6890 special-use IPs, and pins the vetted IP onto the socket. It also sets a body limit <code>≥ 128 KiB</code> and caches profiles ≥ <code>60</code> seconds.',
        'Next, RFC 9421 checks verify raw-byte <code>Content-Digest</code> (RFC 9530) and <code>ES256</code> signatures. Meanwhile, the Idempotency DB stores SHA-256 digests ≥ 24 hours, returning <code>409</code> on mismatch and failing closed with <code>503</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'Idempotency storage failures MUST fail closed with HTTP <code>503</code> and <code>Retry-After</code> rather than executing blind retries.',
      },
      changes: [
        '+ Compass, Edge Security Layer zone, SSRF Fetcher, RFC 9421 Check, Idempotency DB & Hardened edge panel',
        '− Rogue Caller, Retry Client, Exposed Edge, Cloud Metadata & Production gaps exposed at edge panel',
        '~ Business Engine restored (99% reliable)',
        '~ Pay reliability 64 → 99%',
        '~ Test coverage 68 → 76%',
      ],
      metrics: { layers: 7, dups: 0, relPct: { v: 99, tone: 'good' }, covPct: 76 },
      scene: scene(
        {
          compass: compass(86, 178, { sub: 'ES256 + UUIDs' }),
          edgeZone: zone(428, 178, 392, 240, 'Edge Security Layer', {
            tone: 'amber',
            sub: 'pre-handler gate',
          }),
          ssrfGuard: box(428, 118, 'SSRF Fetcher', { icon: 'shield', tone: 'teal', sub: 'no 3xx · IP pin' }),
          sigVerify: box(318, 232, 'RFC 9421 Check', { icon: 'lock', tone: 'amber', sub: 'Digest + ES256' }),
          idemDb: box(534, 232, 'Idempotency DB', { icon: 'db', tone: 'violet', sub: '24h · 409 · 503' }),
          engineCore: engineCore(714, 178, {
            sub: '99% reliable · core',
          }),
          edgePanel: panel(400, 408, 'Hardened edge (before core)', [
            '+ Fetch: HTTPS, no 3xx, IP pin',
            '+ Sig: raw Content-Digest + ES256',
            '+ Idem: body SHA-256 -> 409',
            '+ Outage: fail closed -> 503',
          ]),
        },
        {
          cToSig: link('compass', 'sigVerify', { label: 'sig + UUID', fromSide: 'r', toSide: 'l', mid: 0.45, labelAt: 0.45, tone: 'blue' }),
          fetchProf: link('sigVerify', 'ssrfGuard', { label: 'profile', fromSide: 't', toSide: 'l', labelAt: 0.35, heads: 'both', tone: 'teal' }),
          sigToIdem: link('sigVerify', 'idemDb', { label: 'check', tone: 'amber' }),
          idemToBiz: link('idemDb', 'engineCore', { label: '99% ok', fromSide: 'r', toSide: 'b', labelAt: 0.4, tone: 'green' }),
        },
        [
          { path: ['cToSig', 'sigToIdem', 'idemToBiz'], kind: 'sig', rate: 0.9 },
          { path: ['fetchProf'], kind: 'profile', bounce: true, back: 'profile', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'ClearSettle',
      chapter: 'technique',
      title: 'Negotiate payment_handlers, ClearSettle tokens, and 3DS2 actions',
      body: [
        'Inside Business Engine, Hearth &amp; Roam intersects <code>payment_handlers</code> and <code>available_instruments</code> (using <code>map_order</code> for display preference) while staying isolated from raw PANs (<code>PCI-DSS</code>).',
        'On completion, write-only credentials flow inward under <code>ucp_request</code> (<code>ucp_response: "omit"</code> suppresses response echoes), and <code>handler_id</code> routes tokens to ClearSettle.',
        'ClearSettle calls <code>POST /detokenize</code> on VaultPay (enforcing checkout <code>token binding</code>) and raises <code>3D Secure</code> step-up via <code>actions{}</code> or <code>continue_url</code> on SCA soft declines (coverage: <code>84%</code>).',
      ],
      callout: {
        kind: 'insight',
        text: 'Credentials flow strictly Platform → Business: never echo <code>credential.token</code> in responses or persist raw PANs in merchant logs.',
      },
      changes: [
        '+ VaultPay, ClearSettle & ClearSettle PSP & PCI isolation panel',
        '− Edge Security Layer zone, SSRF Fetcher, RFC 9421 Check & Hardened edge panel',
        '~ Test coverage 76 → 84%',
      ],
      metrics: { layers: 7, dups: 0, relPct: 99, covPct: 84 },
      scene: scene(
        {
          compass: compass(96, 104, { sub: 'submits token' }),
          vaultpay: box(96, 250, 'VaultPay', { icon: 'key', tone: 'violet', sub: 'CP · token binding' }),
          engineCore: engineCore(400, 104, {
            sub: 'handler_id · 3DS2 · omit',
          }),
          idemDb: box(696, 104, 'Idempotency DB', { icon: 'db', tone: 'violet', sub: 'complete lock' }),
          clearsettle: clearsettle(696, 250, { tags: [tag('capture ok', 'green')] }),
          payPanel: panel(400, 412, 'ClearSettle PSP & PCI isolation', [
            '+ handler_id routes to PSP',
            '+ ucp_response: "omit" hides tok',
            '+ /detokenize checks chk binding',
            '+ SCA -> actions{} 3DS2 challenge',
          ]),
        },
        {
          tokAcquire: link('vaultpay', 'compass', { label: 'bound token', fromSide: 't', toSide: 'b', tone: 'violet' }),
          completeCall: link('compass', 'engineCore', { label: 'POST /complete', tone: 'blue' }),
          lockIdem: link('engineCore', 'idemDb', { label: 'commit key', heads: 'both', tone: 'violet' }),
          chargePsp: link('engineCore', 'clearsettle', { label: 'charge + 3DS2', fromSide: 'b', toSide: 't', heads: 'both', tone: 'green' }),
          detokPsp: link('clearsettle', 'vaultpay', { label: 'POST /detokenize', fromSide: 'l', toSide: 'r', style: 'dashed', heads: 'both', tone: 'violet' }),
        },
        [
          { path: ['tokAcquire', 'completeCall', 'chargePsp'], kind: 'token', rate: 0.85 },
          { path: ['detokPsp'], kind: 'sig', bounce: true, back: 'token', rate: 0.65 },
          { path: ['lockIdem'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Order outbox',
      chapter: 'technique',
      title: 'Transactional outbox emits signed dev.ucp.shopping.order webhooks',
      body: [
        'Once ClearSettle authorizes capture, Hearth &amp; Roam commits <code>dev.ucp.shopping.order</code> and an event in one <span class="term">transactional outbox</span>: a database pattern writing state and notification jobs atomically.',
        'A background worker pushes the full current-state order snapshot (never incremental diffs) to Compass’s <code>config.webhook_url</code>, raising test coverage to <code>90%</code>.',
        'Every push carries <code>Webhook-Id</code>, <code>Webhook-Timestamp</code>, <code>UCP-Agent</code>, raw-byte <code>Content-Digest</code> (RFC 9530), and RFC 9421 signatures. Rotating <code>keys[]</code> overlap old and new <code>kid</code> entries ≥ 7 days, backed by <code>GET /orders/{id}</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'Overlap retired signing keys in <code>/.well-known/ucp</code> for at least 7 days beyond <code>max-age</code> so cached verifiers never raise <code>401 key_not_found</code>.',
      },
      changes: [
        '+ /.well-known/ucp, Outbox Worker, Order + Outbox DB & Signed order webhook outbox panel',
        '− VaultPay, Idempotency DB, ClearSettle & ClearSettle PSP & PCI isolation panel',
        '~ Test coverage 84 → 90%',
      ],
      metrics: { layers: 7, dups: 0, relPct: 99, covPct: 90 },
      scene: scene(
        {
          compass: compass(96, 248, { sub: 'webhook_url + GET', tags: [tag('verified order', 'green')] }),
          wellKnown: box(396, 108, '/.well-known/ucp', { icon: 'file', tone: 'teal', sub: 'keys[] · 7d overlap' }),
          worker: box(396, 248, 'Outbox Worker', {
            icon: 'bell',
            tone: 'pink',
            sub: 'RFC 9421 + retry',
            tags: [tag('full snapshot', 'pink')],
          }),
          engineCore: engineCore(694, 108, { sub: 'commits chk -> order' }),
          outboxDb: box(694, 248, 'Order + Outbox DB', { icon: 'db', tone: 'violet', sub: 'atomic commit' }),
          hookPanel: panel(400, 412, 'Signed order webhook outbox', [
            '+ 1 txn: order row + outbox job',
            '+ Full snapshot (never diffs)',
            '+ Webhook-Id + Webhook-Timestamp',
            '+ RFC 9421 sig + 7d JWK overlap',
          ]),
        },
        {
          commitOrd: link('engineCore', 'outboxDb', { label: 'atomic txn', fromSide: 'b', toSide: 't', tone: 'violet' }),
          pollJob: link('outboxDb', 'worker', { label: 'outbox row', fromSide: 'l', toSide: 'r', tone: 'pink' }),
          pushHook: link('worker', 'compass', { label: 'signed POST', fromSide: 'l', toSide: 'r', tone: 'pink' }),
          verifyKey: link('compass', 'wellKnown', { label: 'GET keys[]', fromSide: 't', toSide: 'l', style: 'dashed', heads: 'both', tone: 'teal' }),
          pubKeys: link('engineCore', 'wellKnown', { label: '7d JWK overlap', fromSide: 'l', toSide: 'r', style: 'dashed', tone: 'teal' }),
        },
        [
          { path: ['commitOrd', 'pollJob', 'pushHook'], kind: 'hook', rate: 0.85 },
          { path: ['verifyKey'], kind: 'sig', bounce: true, back: 'profile', rate: 0.65 },
        ],
      ),
    },
    {
      short: 'Conformance',
      chapter: 'tradeoff',
      title: 'Conformance suite proves parity against operational costs',
      body: [
        'Before deploy, Hearth &amp; Roam runs an automated <span class="term">conformance suite</span>: a CI verification harness lifting illustrative test coverage to <code>98%</code>.',
        'Following <code>main@6ebfda2</code>’s <code>make check</code> pattern, CI runs <code>ucp-schema validate</code> across <code>1 + N</code> layers and checks REST = MCP parity. It also fires negative SSRF (<code>302</code>, <code>169.254.169.254</code>), <code>400 digest_mismatch</code>, <code>409</code>, and <code>503</code> probes.',
        'In return, operators maintain <code>supported_versions</code> leaf profiles, retain ≥ 24-hour idempotency records, tune webhook retries, and enforce raw-byte proxy pass-through.',
      ],
      callout: {
        kind: 'insight',
        text: 'Validate both generated DTOs and raw JSON Schemas in CI because DTO codegen can accept nulls or coerce booleans into integers.',
      },
      changes: [
        '+ Negative Probes, Conformance Suite & Conformance checks vs ops costs panel',
        '− /.well-known/ucp, Outbox Worker, Order + Outbox DB & Signed order webhook outbox panel',
        '~ Test coverage 90 → 98%',
      ],
      metrics: { layers: 7, dups: 0, relPct: 99, covPct: { v: 98, tone: 'good' } },
      scene: scene(
        {
          compass: compass(104, 118, { sub: 'REST = MCP parity' }),
          probes: box(104, 248, 'Negative Probes', { icon: 'alert', tone: 'red', sub: 'SSRF · 400 · 409/503' }),
          suite: box(400, 178, 'Conformance Suite', {
            icon: 'table',
            tone: 'teal',
            sub: 'ucp-schema validate',
            tags: [tag('98% coverage', 'green')],
          }),
          engineCore: engineCore(694, 178, {
            sub: 'ops: TTL · leaves · retry',
            tags: [tag('prod ready', 'green')],
          }),
          confPanel: panel(400, 405, 'Conformance checks vs ops costs', [
            '+ ucp-schema validate + parity',
            '+ Negative: SSRF, 400, 409, 503',
            '! Ops: supported_versions leaves',
            '! Ops: 24h DB + raw-byte proxies',
          ]),
        },
        {
          cTest: link('compass', 'suite', { label: 'transcript diff', fromSide: 'r', toSide: 'l', toShift: -10, mid: 0.45, tone: 'blue' }),
          pTest: link('probes', 'suite', { label: 'attack suite', fromSide: 'r', toSide: 'l', toShift: 10, mid: 0.45, style: 'fail', labelAt: 0.35 }),
          sToBiz: link('suite', 'engineCore', { label: '98% green', heads: 'both', tone: 'green' }),
        },
        [
          { path: ['cTest', 'sToBiz'], kind: 'ucp', bounce: true, back: 'profile', rate: 0.85 },
          { path: ['pTest'], kind: 'fail', rate: 0.75 },
          { path: ['sToBiz'], kind: 'sig', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Production UCP Business architecture checklist',
      body: [
        '<ul class="takeaways">'
          + '<li><b>One <code>profile.json</code> source:</b> Serve <code>/.well-known/ucp</code> (<code>max-age >= 60</code>, <code>keys[]</code>) and generate OpenAPI/OpenRPC routes plus <code>1 + N</code> layers via <code>ucp-schema</code> (<code>main@6ebfda2</code>).</li>'
          + '<li><b>Unified Business Engine:</b> Centralize intersection, orphan pruning, cents, <code>BigInt</code> scale math, and 6 states behind thin REST, MCP, and EP adapters (<code>dups: 0</code>).</li>'
          + '<li><b>Hardened edge:</b> Socket-pin SSRF-safe profile fetches (no <code>3xx</code>, RFC 6890 blocked), verify raw-byte RFC 9421 signatures, and enforce <code>409</code>/<code>503</code> idempotency.</li>'
          + '<li><b>ClearSettle &amp; outbox:</b> Route write-only credentials to ClearSettle with 3DS2 <code>actions{}</code>, and sign full-snapshot <code>dev.ucp.shopping.order</code> webhooks with 7-day JWK overlap.</li>'
          + '<li><b>Conformance &amp; ops:</b> Prove parity and negative checks in CI (<code>98%</code>) while operating <code>supported_versions</code> leaves and byte-transparent proxies.</li>'
          + '</ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Whole System: Building a Multi-Merchant AI Platform</b>. Orchestrating discovery, capability negotiation, transport routing, payments, and order tracking across thousands of merchants.',
      },
      changes: [
        '+ Edge Security, ClearSettle, Order Outbox & Production Business blueprint panel',
        '− Negative Probes, Conformance Suite & Conformance checks vs ops costs panel',
      ],
      metrics: { layers: 7, dups: 0, relPct: 99, covPct: 98 },
      scene: scene(
        {
          compass: compass(92, 184, { sub: 'REST · MCP · EP' }),
          edge: box(294, 108, 'Edge Security', { icon: 'shield', tone: 'amber', sub: 'SSRF · RFC 9421 · Idem' }),
          engineCore: engineCore(532, 108, {
            sub: '1+N · 0 dups',
          }),
          clearsettle: clearsettle(708, 184, { sub: 'PSP · 3DS2 · PCI', tags: [tag('99% reliable', 'green')] }),
          outbox: box(406, 256, 'Order Outbox', { icon: 'bell', tone: 'pink', sub: 'signed snapshots' }),
          recapPanel: panel(400, 405, 'Production Business blueprint', [
            '+ 1 profile.json -> 1 + N layers',
            '+ 1 Business Engine -> REST/MCP/EP',
            '+ Edge: IP pin + RFC 9421 + 503',
            '+ ClearSettle + signed outbox',
          ]),
        },
        {
          cEdge: link('compass', 'edge', { label: 'signed + UUID', fromSide: 't', toSide: 'l', labelAt: 0.65, tone: 'blue' }),
          eCore: link('edge', 'engineCore', { label: 'safe', tone: 'amber' }),
          corePsp: link('engineCore', 'clearsettle', { label: 'tokens', fromSide: 'r', toSide: 't', labelAt: 0.4, heads: 'both', tone: 'green' }),
          coreHook: link('engineCore', 'outbox', { label: 'order txn', fromSide: 'b', toSide: 'r', labelAt: 0.4, tone: 'pink' }),
          hookBack: link('outbox', 'compass', { label: 'signed order webhook', fromSide: 'l', toSide: 'b', labelAt: 0.45, tone: 'pink' }),
        },
        [
          { path: ['cEdge', 'eCore'], kind: 'sig', rate: 0.85 },
          { path: ['corePsp'], kind: 'token', bounce: true, back: 'ucp', rate: 0.7 },
          { path: ['coreHook', 'hookBack'], kind: 'hook', rate: 0.85 },
        ],
      ),
    },
  ],
};
