import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Cast: Maya (Shopper), Compass (Platform), Hearth & Roam (Business / MoR),
// VaultPay (Credential Provider), and ClearSettle (PSP) scaling to 1,000+ stores.
const maya = (x = 92, y = 74, o = {}) =>
  box(x, y, 'Maya', { icon: 'user', tone: 'slate', ...o });

const compass = (x = 92, y = 204, o = {}) =>
  box(x, y, 'Compass', { icon: 'globe', tone: 'blue', ...o });

const hearth = (x = 686, y = 204, o = {}) =>
  box(x, y, 'Hearth & Roam', { icon: 'cart', tone: 'orange', ...o });

export default {
  id: 'design-agentic-platform',
  title: 'Whole System: Building a Multi-Merchant AI Platform',
  summary: 'Compass scales to 1,000+ merchants via SSRF-safe discovery, dynamic schemas, transport routing, and VaultPay.',
  minutes: 12,
  level: 'advanced',
  metrics: [
    { key: 'merchants', label: 'Live merchants', better: 'higher' },
    { key: 'custom', label: 'Custom adapters', better: 'lower' },
    { key: 'savePct', label: 'Escalation save', unit: '%', better: 'higher' },
    { key: 'latMs', label: 'Checkout ms', better: 'lower' },
  ],
  legend: ['ucp', 'profile', 'sig', 'token', 'hook', 'fail'],
  goals: [
    { text: 'Why unguarded multi-merchant discovery fails SSRF, Authority Binding, and version checks', step: 2 },
    { text: 'How a Discovery Engine scales onboarding with SSRF guards, caching, and version selection', step: 3 },
    { text: 'How intersection, orphan pruning, and allOf schema composition eliminate custom DTOs', step: 4 },
    { text: 'How a transport router binds negotiated payloads to MCP and signed REST', step: 6 },
    { text: 'How Embedded Protocol and permalink fallbacks recover checkout escalations', step: 7 },
    { text: 'How multi-vertical orchestration and signed webhooks reconcile 1,000+ stores', step: 9 },
  ],
  quiz: [
    {
      q: 'Compass’s Discovery Engine receives a merchant capability <code>com.example.pay</code> whose <code>schema</code> URL is <code>https://cdn.example.com/pay.json</code>, plus a <code>ucp.version</code> newer than Compass supports with an older entry in <code>supported_versions</code>. What must Compass do?',
      options: [
        'Fetch pay.json anyway because example.com owns cdn.example.com, and send the latest version directly',
        'Reject com.example.pay pre-fetch for label-aligned Authority Binding, and fetch the matched supported_versions URI',
        'Follow one 302 redirect from pay.json to verify domain ownership, then merge capabilities across both versions',
        'Accept com.example.pay if its spec URL matches example.com, and bypass Cache-Control with no-store',
      ],
      answer: 1,
      why: 'Authority Binding checks that reversed <code>schema</code> hostname labels match or prefix the entity name on a label boundary, so <code>cdn.example.com</code> (<code>com.example.cdn</code>) fails for <code>com.example.pay</code>. For version fallback, Compass fetches the matched <code>supported_versions</code> leaf profile, verifies its <code>ucp.version</code> matches the key, and negotiates within that profile.',
    },
    {
      q: 'Compass builds a checkout update for Hearth &amp; Roam whole-bean coffee (<code>unit: "KGM"</code>, <code>scale: 3</code>, <code>increment: 50</code>, <code>quantity: 250</code> at <code>7200</code>¢/kg). The prior response carried <code>ucp.request_constraints</code> requiring buyer email and <code>totals[]</code> (<code>ucp_request: "omit"</code>). How should Compass build the update?',
      options: [
        'Convert quantity to 0.250 float kg, copy totals[] back on PUT, and skip request_constraints preflight',
        'Send scale: 0 with unit C62 for weight, and keep prior request_constraints even when later omitted',
        'Include server totals[] on PUT, compute price via binary64 floats, and negotiate attribution first',
        'Omit ucp_request: "omit" fields, preflight buyer email via request_constraints, and send integer quantity 250',
      ],
      answer: 3,
      why: 'UCP forbids floats on the wire: Compass sends integer <code>quantity: 250</code> (a 50-step multiple) and computes <code>7200 × 250 × 10^-3 = 1800</code> cents in exact integer math. Compass omits fields marked <code>ucp_request: "omit"</code> (such as <code>totals[]</code>) on outbound calls and runs optional preflight against the latest response’s <code>ucp.request_constraints</code>.',
    },
    {
      q: 'Compass calls Hearth &amp; Roam over MCP Streamable HTTP with <code>meta["idempotency-key"]</code> and receives <code>requires_escalation</code> plus a <code>continue_url</code>. Which handling works cleanly across both Compass’s web app and an SMS-only assistant?',
      options: [
        'Mount continue_url in a sandboxed EP iframe (ec.ready) on web, and link external continue_url on SMS',
        'Retry complete_checkout with the same Idempotency-Key after editing items, and hide continue_url on SMS',
        'Open a hidden EP iframe inside SMS, and force-switch the merchant’s REST endpoint into MCP JSON-RPC',
        'Strip Signature-Input on MCP calls and rewrite continue_url into a custom scraper form on web hosts',
      ],
      answer: 0,
      why: 'When a host supports Embedded Protocol, Compass mounts <code>continue_url</code> in a sandboxed frame via <code>ec.ready</code>, <code>ec.start</code>, and <code>ec.complete</code> to keep Maya in-context; SMS-only hosts link external <code>continue_url</code> (or pre-session <code>dev.ucp.shopping.permalink</code>). Reusing a prior <code>Idempotency-Key</code> with a changed payload triggers <code>409</code>.',
    },
    {
      q: 'Compass orchestrates Hearth &amp; Roam (<code>v2026-08-25</code>) alongside Pinecrest Lodge (<code>dev.ucp.lodging.booking</code>, <b>Draft <code>main@6ebfda2</code></b>), and rotates its signing key from <code>ES256</code> to <code>EdDSA</code>. Which engineering practice is conformant?',
      options: [
        'Drop the ES256 JWK immediately on rotation and serve Draft lodging capabilities under ucp.version: "draft"',
        'Verify order webhooks without Content-Digest and treat GET /orders/{id} as an unsupported legacy path',
        'Overlap ES256 and EdDSA in keys[] past cache TTLs, gate Drafts outside public discovery, and verify webhooks',
        'Store Maya’s raw card PAN in Compass for VaultPay retries and skip RFC 9421 checks on merchant webhooks',
      ],
      answer: 2,
      why: 'Staged key rotation keeps both JWKs in <code>keys[]</code> past merchant cache TTLs (and UCP’s 7-day grace guidance) to prevent <code>401 key_not_found</code>. Pre-release Draft contracts (<b><code>main@6ebfda2</code></b>) cannot use non-date strings like <code>"draft"</code> in public discovery, and merchant <code>order</code> webhooks require RFC 9421 plus <code>Content-Digest</code> verification backed by <code>GET /orders/{id}</code>.',
    },
  ],
  steps: [
    {
      short: '5-store core',
      chapter: 'setup',
      title: 'Compass serves Maya through five bespoke store adapters',
      body: [
        'Compass starts as Maya’s AI shopping assistant across <code>5</code> early partners, including Hearth &amp; Roam. Today it maintains <code>5</code> custom scraper and REST wrappers, averaging <code>640 ms</code> per checkout step in this illustrative benchmark.',
        'The platform targets frozen UCP <code>v2026-08-25</code> for retail shopping (<code>dev.ucp.shopping</code>) to eliminate custom adapters as it scales past 1,000 stores.',
        'Future Food (<code>dev.ucp.food.checkout</code>) and Lodging (<code>dev.ucp.lodging.booking</code>) integrations sit behind a <b>Draft (<code>main@6ebfda2</code>)</b> feature flag, kept separate from frozen <code>v2026-08-25</code> discovery.',
      ],
      callout: {
        kind: 'warn',
        text: 'Food and Lodging belong to <b>Draft (<code>main@6ebfda2</code>)</b> and use out-of-band pre-release coordination, never public <code>"draft"</code> version strings.',
      },
      metrics: { merchants: 5, custom: 5, savePct: 40, latMs: 640 },
      scene: scene(
        {
          maya: maya(92, 74, { sub: '5 partner shops' }),
          compass: compass(92, 204, { sub: 'Platform · 5 adapters' }),
          adapters: box(388, 204, 'Bespoke Scrapers', {
            icon: 'code',
            tone: 'amber',
            sub: '5 custom integrations',
            tags: [tag('custom: 5', 'amber')],
          }),
          hearth: hearth(686, 138, { sub: 'Shopping v2026-08-25' }),
          partners: box(686, 270, '4 Partner Stores', {
            icon: 'service',
            tone: 'orange',
            sub: 'custom REST + HTML',
          }),
          setupPanel: panel(400, 418, 'Compass multi-vertical plan', [
            '> Retail: v2026-08-25 baseline',
            '+ Goal: 1,000+ stores, 0 custom',
            '# Draft (main@6ebfda2): food/lodge',
            '# Today: 5 brittle store wrappers',
          ]),
        },
        {
          ask: link('maya', 'compass', { fromSide: 'b', toSide: 't', label: 'shop', tone: 'slate' }),
          toAdp: link('compass', 'adapters', { label: '5 scripts', tone: 'blue' }),
          toHearth: link('adapters', 'hearth', { fromSide: 'r', fromShift: -10, toSide: 'l', label: 'custom', tone: 'orange' }),
          toPart: link('adapters', 'partners', { fromSide: 'r', fromShift: 10, toSide: 'l', label: 'scrape', tone: 'orange' }),
        },
        [
          { path: ['ask', 'toAdp', 'toHearth'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.7 },
          { path: ['toAdp', 'toPart'], kind: 'ucp', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Scale & SSRF',
      chapter: 'problem',
      title: 'Unguarded discovery hits SSRF, spoofed schemas, and version skew',
      body: [
        'Compass tries onboarding 250 stores at once. Hand-coded adapters stall at <code>5</code> live merchants, while a naive UCP fetcher breaks on unvetted origins.',
        'An attacker returns a <code>302</code> redirect to <code>169.254.169.254</code> and rebinds DNS toward private VPC IPs. Another serves a spoofed <code>com.example.pay</code> schema from <code>evil.example</code>.',
        'Meanwhile, older merchant profiles fail with <code>version_unsupported</code> skew, pushing illustrative checkout latency to <code>920 ms</code>.',
      ],
      callout: {
        kind: 'warn',
        text: 'Permissionless multi-merchant discovery fails unless SSRF guards, label-aligned Authority Binding, and version fallback run before checkout.',
      },
      changes: [
        '+ Rogue Origin, Naive Fetcher & VPC & Spoofed Schema',
        '+ Why naive scaling fails panel',
        '− Bespoke Scrapers, 4 Partner Stores & Compass multi-vertical plan',
        '~ Checkout ms 640 → 920',
      ],
      metrics: { merchants: 5, custom: 5, savePct: 40, latMs: { v: 920, tone: 'bad' } },
      scene: scene(
        {
          maya: maya(92, 74, { sub: '250 stores queued' }),
          compass: compass(92, 204, { sub: 'tries naive scale-up' }),
          rogue: box(92, 336, 'Rogue Origin', { icon: 'alert', tone: 'red', sub: 'evil.example · 302' }),
          naiveFetch: box(374, 204, 'Naive Fetcher', {
            icon: 'connector',
            tone: 'red',
            state: 'hot',
            sub: 'no IP pin · substring host',
            tags: [tag('latMs: 920', 'red')],
          }),
          hearth: hearth(678, 128, { sub: 'v2026-08-25' }),
          ssrfBox: box(678, 260, 'VPC & Spoofed Schema', {
            icon: 'lock',
            tone: 'red',
            state: 'down',
            sub: '169.254.169.254 · 422',
            tags: [tag('SSRF + spoof', 'red')],
          }),
          probPanel: panel(400, 422, 'Why naive scaling fails', [
            '! 5 custom wrappers stall at scale',
            '! 302 & DNS rebind hit 169.254/16',
            '! Spoofed schema bypasses regex',
            '! Version skew -> 422 unsupported',
          ]),
        },
        {
          ask: link('maya', 'compass', { fromSide: 'b', toSide: 't', label: 'buy', tone: 'slate' }),
          cFetch: link('compass', 'naiveFetch', { label: 'UCP + custom', tone: 'blue' }),
          rFetch: link('rogue', 'naiveFetch', { fromSide: 'r', toSide: 'b', label: 'evil URL', tone: 'red' }),
          toH: link('naiveFetch', 'hearth', { fromSide: 'r', fromShift: -10, toSide: 'l', label: '422 skew', style: 'dashed', tone: 'amber' }),
          toSsrf: link('naiveFetch', 'ssrfBox', { fromSide: 'r', fromShift: 10, toSide: 'l', label: 'SSRF / spoof', style: 'fail' }),
        },
        [
          { path: ['ask', 'cFetch', 'toH'], kind: 'profile', rate: 0.6 },
          { path: ['rFetch', 'toSsrf'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Discovery hub',
      chapter: 'solution',
      title: 'A hardened Discovery Engine onboards 250 merchants with zero adapters',
      body: [
        'Compass deploys a Discovery Engine and retires all <code>5</code> custom adapters. Its <code>Platform Profile</code> hosts <code>keys[]</code> with rotating <code>ES256</code> and <code>EdDSA</code> keys for <code>UCP-Agent</code> and Web Bot Auth <code>Signature-Agent</code> interop.',
        'Outbound fetches to <code>/.well-known/ucp</code> run behind a socket-pinned RFC 6890 SSRF guard (HTTPS only, zero redirects, body limit <code>>= 128 KiB</code>). An HTTP <code>Cache-Control</code> and <code>ETag</code> cache enforces a 60-second TTL floor.',
        'Authority Binding checks label-aligned hostnames on every <code>schema</code> URL pre-fetch, while version selection falls back to <code>supported_versions</code> leaf profiles. Live stores jump to <code>250</code> and latency drops to <code>180 ms</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'When selecting a <code>supported_versions</code> leaf URI, always confirm its fetched <code>ucp.version</code> matches the selected map key.',
      },
      changes: [
        '+ Platform Profile & Discovery Engine (SSRF + Cache Guard, Authority & Version)',
        '+ 250 UCP Stores & Hardened discovery pipeline panel',
        '− Rogue Origin, Naive Fetcher, VPC & Spoofed Schema & Why naive scaling fails panel',
        '~ Live merchants 5 → 250',
        '~ Custom adapters 5 → 0',
        '~ Checkout ms 920 → 180',
      ],
      metrics: {
        merchants: { v: 250, tone: 'good' },
        custom: { v: 0, tone: 'good' },
        savePct: 40,
        latMs: 180,
      },
      scene: scene(
        {
          maya: maya(92, 74, { sub: '250 live stores' }),
          compass: compass(92, 204, { sub: '0 custom adapters' }),
          platProf: box(92, 336, 'Platform Profile', {
            icon: 'file',
            tone: 'teal',
            sub: 'keys[]: ES256 + EdDSA',
          }),
          discZone: zone(386, 204, 264, 224, 'Discovery Engine', {
            tone: 'teal',
            sub: '0 custom · 180 ms',
          }),
          ssrfGuard: box(386, 152, 'SSRF + Cache Guard', {
            icon: 'shield',
            tone: 'amber',
            sub: 'IP pin · 60s TTL · ETag',
          }),
          authBind: box(386, 250, 'Authority & Version', {
            icon: 'registry',
            tone: 'teal',
            sub: 'prefix · supported_versions',
          }),
          hearth: hearth(688, 146, { sub: '/.well-known/ucp · 08-25' }),
          fleet: box(688, 266, '250 UCP Stores', {
            icon: 'service',
            tone: 'orange',
            sub: 'supported_versions leaf',
          }),
          discPanel: panel(400, 422, 'Hardened discovery pipeline', [
            '+ HTTPS, 0 3xx, limit >= 128 KiB',
            '+ RFC 6890 socket IP pin + ETag',
            '+ Label-aligned schema host check',
            '+ WBA: Signature-Agent + EdDSA',
          ]),
        },
        {
          ask: link('maya', 'compass', { fromSide: 'b', toSide: 't', label: 'query', tone: 'slate' }),
          pubProf: link('compass', 'platProf', { fromSide: 'b', toSide: 't', label: 'UCP-Agent', style: 'dashed', tone: 'teal' }),
          toGuard: link('compass', 'ssrfGuard', { fromSide: 'r', toSide: 'l', label: 'fetch', tone: 'blue' }),
          guardToAuth: link('ssrfGuard', 'authBind', { fromSide: 'b', toSide: 't', label: 'verify', tone: 'amber' }),
          toH: link('ssrfGuard', 'hearth', { fromSide: 'r', toSide: 'l', label: 'cached 200', tone: 'teal' }),
          toFleet: link('authBind', 'fleet', { fromSide: 'r', toSide: 'l', label: 'ver fallback', tone: 'orange' }),
        },
        [
          { path: ['ask', 'toGuard', 'toH'], kind: 'profile', bounce: true, back: 'profile', rate: 0.7 },
          { path: ['toGuard', 'guardToAuth', 'toFleet'], kind: 'sig', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Schema engine',
      chapter: 'technique',
      title: 'Intersection, orphan pruning, and allOf composition replace custom DTOs',
      body: [
        'Each store enables different extensions like <code>dev.ucp.shopping.fulfillment</code> or <code>dev.ucp.shopping.discount</code>. Instead of compiling <code>2^N</code> DTOs, Compass builds a dynamic Schema Runtime.',
        'It computes capability intersection by name and exact version, then runs orphan pruning until stable. Next, it checks extension <code>requires</code> bounds and composes base schemas with active <code>$defs[root_capability]</code> via <code>allOf</code>.',
        'Outbound payloads honor <code>ucp_request</code> by omitting server-owned fields like <code>totals[]</code>, bringing <code>450</code> stores live at <code>165 ms</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'Composing <code>1</code> base schema plus <code>N</code> extension layers via <code>allOf</code> keeps client validation linear (<code>1 + N</code>) across every merchant mix.',
      },
      changes: [
        '+ Discovery Cache & Dynamic Schema Runtime (Intersection + Prune, allOf Composer)',
        '+ Dynamic composition rules panel',
        '− Platform Profile, Discovery Engine, SSRF + Cache Guard, Authority & Version, 250 UCP Stores & Hardened discovery pipeline panel',
        '~ Live merchants 250 → 450',
        '~ Checkout ms 180 → 165',
      ],
      metrics: { merchants: 450, custom: 0, savePct: 40, latMs: 165 },
      scene: scene(
        {
          maya: maya(92, 74, { sub: '450 live stores' }),
          compass: compass(92, 204, { sub: 'dynamic client' }),
          discCache: box(92, 336, 'Discovery Cache', {
            icon: 'db',
            tone: 'teal',
            sub: 'base + ext schemas',
          }),
          schemaZone: zone(388, 204, 274, 224, 'Dynamic Schema Runtime', {
            tone: 'blue',
            sub: '1 + N layers',
          }),
          interBox: box(388, 152, 'Intersection + Prune', {
            icon: 'filter',
            tone: 'blue',
            sub: 'orphan prune · requires',
          }),
          allOfBox: box(388, 250, 'allOf Composer', {
            icon: 'merge',
            tone: 'blue',
            sub: 'ucp_request / ucp_response',
          }),
          hearth: hearth(688, 204, {
            sub: '450 stores · 165 ms',
            tags: [tag('0 custom DTOs', 'green')],
          }),
          schemaPanel: panel(400, 422, 'Dynamic composition rules', [
            '+ Intersect caps -> prune orphans',
            '+ Check requires min/max bounds',
            '+ Compose base + $defs via allOf',
            '+ Omit ucp_request: "omit" fields',
          ]),
        },
        {
          ask: link('maya', 'compass', { fromSide: 'b', toSide: 't', label: 'cart', tone: 'slate' }),
          readCache: link('compass', 'discCache', { fromSide: 'b', toSide: 't', label: 'schemas', style: 'dashed', tone: 'teal' }),
          toInter: link('compass', 'interBox', { fromSide: 'r', toSide: 'l', label: 'negotiate', tone: 'blue' }),
          interToAll: link('interBox', 'allOfBox', { fromSide: 'b', toSide: 't', label: 'active[]', tone: 'blue' }),
          toH: link('allOfBox', 'hearth', { fromSide: 'r', toSide: 'l', label: 'valid JSON', tone: 'orange' }),
        },
        [{ path: ['ask', 'toInter', 'interToAll', 'toH'], kind: 'ucp', bounce: true, back: 'profile', rate: 0.75 }],
      ),
    },
    {
      short: 'Runtime rules',
      chapter: 'technique',
      title: 'Constraints preflight, integer sale-basis units, signals, and attribution',
      body: [
        'Composed schemas define legal shapes, while responses carry session rules. Compass runs preflight over <code>ucp.request_constraints</code> (<code>anyOf</code> plus JSONPath) to prevent wasted retries.',
        'Maya buys whole-bean coffee at Hearth &amp; Roam (<code>unit: "KGM"</code>, <code>scale: 3</code>, <code>increment: 50</code>, <code>quantity: 250</code>). Compass sends integer steps and computes <code>7200 × 250 × 10^-3 = 1800</code> cents in exact <code>BigInt</code> math.',
        'It also attaches un-negotiated <code>attribution</code> and minimal directly-observed <code>signals</code>, raising live stores to <code>550</code> and cutting latency to <code>150 ms</code>.',
      ],
      callout: {
        kind: 'tip',
        text: '<code>ucp.request_constraints</code> applies only to the next request on that resource and replaces any prior set; omission clears it.',
      },
      changes: [
        '+ Preflight + Units & Signals + Attribution',
        '+ Runtime payload invariants panel',
        '− Intersection + Prune, allOf Composer & Dynamic composition rules panel',
        '~ Live merchants 450 → 550',
        '~ Escalation save 40 → 45%',
        '~ Checkout ms 165 → 150',
      ],
      metrics: { merchants: 550, custom: 0, savePct: 45, latMs: 150 },
      scene: scene(
        {
          maya: maya(92, 74, { sub: '250 g coffee + kettle' }),
          compass: compass(92, 204, { sub: '550 live stores' }),
          discCache: box(92, 336, 'Discovery Cache', {
            icon: 'db',
            tone: 'teal',
            sub: 'request_constraints',
          }),
          schemaZone: zone(388, 204, 274, 224, 'Dynamic Schema Runtime', {
            tone: 'blue',
            sub: 'preflight',
          }),
          preflightBox: box(388, 152, 'Preflight + Units', {
            icon: 'shield',
            tone: 'amber',
            sub: 'request_constraints · BigInt',
          }),
          ctxBox: box(388, 250, 'Signals + Attribution', {
            icon: 'bell',
            tone: 'pink',
            sub: 'observed IP/UA · gclid',
          }),
          hearth: hearth(688, 204, {
            sub: '0 drift · 150 ms',
            tags: [tag('0 wasted retries', 'green')],
          }),
          runtimePanel: panel(400, 422, 'Runtime payload invariants', [
            '> constraints: anyOf + JSONPath',
            '+ units: 250 * 10^-3 KGM (BigInt)',
            '+ attribution: non-negotiated',
            '+ signals: observed, minimal',
          ]),
        },
        {
          ask: link('maya', 'compass', { fromSide: 'b', toSide: 't', label: 'beans', tone: 'slate' }),
          readCache: link('compass', 'discCache', { fromSide: 'b', toSide: 't', label: 'rules', style: 'dashed', tone: 'teal' }),
          toUnits: link('compass', 'preflightBox', { fromSide: 'r', toSide: 'l', label: 'build body', tone: 'blue' }),
          unitsToCtx: link('preflightBox', 'ctxBox', { fromSide: 'b', toSide: 't', label: 'enrich', tone: 'pink' }),
          toH: link('ctxBox', 'hearth', { fromSide: 'r', toSide: 'l', label: 'POST + sig', tone: 'orange' }),
        },
        [{ path: ['ask', 'toUnits', 'unitsToCtx', 'toH'], kind: 'ucp', bounce: true, back: 'sig', rate: 0.75 }],
      ),
    },
    {
      short: 'Wire router',
      chapter: 'technique',
      title: 'A transport router binds negotiated payloads to MCP and signed REST',
      body: [
        'At runtime, Compass routes every call through a <span class="term">transport router</span>: an adapter layer binding one negotiated payload to whichever service transport a merchant’s profile exposes.',
        'For MCP Streamable HTTP stores, it sends JSON-RPC <code>tools/call</code> with <code>meta["ucp-agent"]</code> and <code>meta["idempotency-key"]</code>. For REST stores like Hearth &amp; Roam, it attaches <code>UCP-Agent</code>, <code>Idempotency-Key</code>, <code>Request-Id</code>, RFC 9421 <code>Signature-Input</code>, and RFC 9530 <code>Content-Digest</code>.',
        'Both bindings reuse identical payloads and idempotent retries, onboarding <code>700</code> merchants at <code>135 ms</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'In MCP over Streamable HTTP, the HTTP status code remains the primary error signal while JSON-RPC <code>error.code</code> gives secondary detail.',
      },
      changes: [
        '+ Transport Router, Merchant MCP & Hearth & Roam REST',
        '+ Transport router bindings panel',
        '− Discovery Cache, Dynamic Schema Runtime, Preflight + Units, Signals + Attribution, Hearth & Roam & Runtime payload invariants panel',
        '~ Live merchants 550 → 700',
        '~ Checkout ms 150 → 135',
      ],
      metrics: { merchants: 700, custom: 0, savePct: 45, latMs: 135 },
      scene: scene(
        {
          maya: maya(92, 74, { sub: '700 live stores' }),
          compass: compass(92, 204, { sub: 'one core payload' }),
          router: box(368, 204, 'Transport Router', {
            icon: 'split',
            tone: 'blue',
            sub: 'MCP vs REST + IdempKey',
            tags: [tag('RFC 9421 signed', 'amber')],
          }),
          mcpTarget: box(686, 132, 'Merchant MCP', {
            icon: 'connector',
            tone: 'teal',
            sub: 'Streamable HTTP · tools/call',
          }),
          restTarget: box(686, 268, 'Hearth & Roam REST', {
            icon: 'cart',
            tone: 'orange',
            sub: 'Idempotency-Key · Digest',
          }),
          wirePanel: panel(400, 422, 'Transport router bindings', [
            '+ MCP: meta[ucp-agent + idemp-key]',
            '+ REST: UCP-Agent + Request-Id',
            '+ RFC 9421 + Content-Digest',
            '# Same payload, safe retries 135ms',
          ]),
        },
        {
          ask: link('maya', 'compass', { fromSide: 'b', toSide: 't', label: 'checkout', tone: 'slate' }),
          toRouter: link('compass', 'router', { label: 'UCP JSON', tone: 'blue' }),
          toMcp: link('router', 'mcpTarget', { fromSide: 'r', fromShift: -10, toSide: 'l', label: 'MCP HTTP', tone: 'teal' }),
          toRest: link('router', 'restTarget', { fromSide: 'r', fromShift: 10, toSide: 'l', label: 'signed REST', tone: 'orange' }),
        },
        [
          { path: ['ask', 'toRouter', 'toMcp'], kind: 'sig', bounce: true, back: 'ucp', rate: 0.7 },
          { path: ['toRouter', 'toRest'], kind: 'sig', bounce: true, back: 'ucp', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'EP + fallback',
      chapter: 'solution',
      title: 'Embedded Protocol and permalinks recover checkout escalations',
      body: [
        'Headless APIs hit limits when Hearth &amp; Roam asks for engraving or a 3DS2 challenge. The merchant returns status <code>requires_escalation</code> (such as for <code>requires_buyer_input</code> errors) with <code>continue_url</code>, or a 3DS2 challenge inside <code>actions{}</code>.',
        'On web and app hosts, Compass mounts a sandboxed EP frame (<code>ec.ready</code>, <code>ec.start</code>, <code>ec.complete</code>) for <code>continue_url</code>, or <code>action.ready</code> and <code>action.done</code> for <code>actions{}</code>.',
        'On SMS or voice surfaces without an EP host, Compass opens external <code>continue_url</code> or pre-session <code>dev.ucp.shopping.permalink</code>. Illustrative escalation save jumps from <code>45%</code> to <code>88%</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'Never fail a text-only shopper for lacking iframe support: treat <code>continue_url</code> and <code>dev.ucp.shopping.permalink</code> as first-class fallback routes.',
      },
      changes: [
        '+ Escalation Router, Embedded Frame (EP) & Text / SMS Fallback',
        '+ Escalation & fallback paths panel',
        '− Transport Router, Merchant MCP, Hearth & Roam REST & Transport router bindings panel',
        '~ Live merchants 700 → 800',
        '~ Escalation save 45 → 88%',
        '~ Checkout ms 135 → 130',
      ],
      metrics: { merchants: 800, custom: 0, savePct: { v: 88, tone: 'good' }, latMs: 130 },
      scene: scene(
        {
          maya: maya(92, 74, { sub: 'web or SMS surface' }),
          compass: compass(92, 204, { sub: '800 live stores' }),
          escRouter: box(368, 204, 'Escalation Router', {
            icon: 'split',
            tone: 'blue',
            sub: 'requires_escalation',
            tags: [tag('savePct: 88%', 'green')],
          }),
          epFrame: box(680, 132, 'Embedded Frame (EP)', {
            icon: 'lock',
            tone: 'teal',
            sub: 'ec.ready · action.ready (3DS)',
          }),
          fallback: box(680, 268, 'Text / SMS Fallback', {
            icon: 'phone',
            tone: 'amber',
            sub: 'continue_url · permalink',
          }),
          escPanel: panel(400, 422, 'Escalation & fallback paths', [
            '+ Web/App: sandboxed EP iframe',
            '+ EP: ec.ready/complete · action',
            '+ SMS/Voice: external continue_url',
            '+ Pre-session: shopping.permalink',
          ]),
        },
        {
          ask: link('maya', 'compass', { fromSide: 'b', toSide: 't', label: 'escalated', tone: 'slate' }),
          toRouter: link('compass', 'escRouter', { label: 'chk_204', tone: 'blue' }),
          toEp: link('escRouter', 'epFrame', { fromSide: 'r', fromShift: -10, toSide: 'l', label: 'EP mount', heads: 'both', tone: 'teal' }),
          toFallback: link('escRouter', 'fallback', { fromSide: 'r', fromShift: 10, toSide: 'l', label: 'continue_url', style: 'dashed', tone: 'amber' }),
        },
        [
          { path: ['ask', 'toRouter', 'toEp'], kind: 'ucp', bounce: true, back: 'token', rate: 0.75 },
          { path: ['toRouter', 'toFallback'], kind: 'profile', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Pay & link',
      chapter: 'technique',
      title: 'VaultPay tokens, identity linking, and AP2 mandates scale payments',
      body: [
        'Compass separates user identity from settlement without touching raw PANs or passwords. OAuth 2.0 <code>dev.ucp.common.identity_linking</code> links Maya’s loyalty account using RFC 8414 authorization metadata.',
        'At checkout, Compass inspects merchant <code>payment_handlers</code> (honoring <code>map_order</code> and <code>available_instruments</code>) and calls VaultPay’s <code>POST /tokenize</code> for a merchant-bound opaque token.',
        'For autonomous purchases, Compass attaches <code>dev.ucp.common.payment.ap2_mandate</code> with JCS-signed checkout and payment VDC mandates, scaling to <code>900</code> stores at <code>125 ms</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'Payment credentials flow strictly Platform → Business; Businesses MUST NOT echo credentials back in checkout responses.',
      },
      changes: [
        '+ OAuth 2.0 Link, VaultPay (CP), Hearth & Roam & ClearSettle (PSP)',
        '+ Payments & identity panel',
        '− Escalation Router, Embedded Frame (EP), Text / SMS Fallback & Escalation & fallback paths panel',
        '~ Live merchants 800 → 900',
        '~ Checkout ms 130 → 125',
      ],
      metrics: { merchants: 900, custom: 0, savePct: 88, latMs: 125 },
      scene: scene(
        {
          maya: maya(92, 74, { sub: 'member + wallet' }),
          compass: compass(92, 204, { sub: '900 live stores' }),
          idp: box(386, 114, 'OAuth 2.0 Link', {
            icon: 'shield',
            tone: 'amber',
            sub: 'identity_linking',
          }),
          vaultpay: box(386, 254, 'VaultPay (CP)', {
            icon: 'key',
            tone: 'violet',
            sub: 'POST /tokenize · AP2 VDC',
            tags: [tag('0 raw PANs', 'green')],
          }),
          hearth: hearth(686, 146, { sub: 'handler_id + ap2_mandate' }),
          clearsettle: box(686, 268, 'ClearSettle (PSP)', {
            icon: 'bank',
            tone: 'green',
            sub: 'captures bound token',
          }),
          payPanel: panel(400, 422, 'Payments & identity architecture', [
            '+ identity_linking -> member perks',
            '+ POST /tokenize -> bound token',
            '+ ap2_mandate: JCS-signed VDC',
            '! Credentials never echoed back',
          ]),
        },
        {
          ask: link('maya', 'compass', { fromSide: 'b', toSide: 't', label: 'authorize', tone: 'slate' }),
          toOauth: link('compass', 'idp', { fromSide: 'r', fromShift: -10, toSide: 'l', label: 'OAuth code', style: 'dashed', tone: 'amber' }),
          oauthToH: link('idp', 'hearth', { fromSide: 'r', toSide: 'l', toShift: -10, label: 'member tok', tone: 'amber' }),
          toVault: link('compass', 'vaultpay', { fromSide: 'r', fromShift: 10, toSide: 'l', label: '/tokenize', heads: 'both', tone: 'violet' }),
          toBiz: link('vaultpay', 'hearth', { fromSide: 'r', toSide: 'l', toShift: 10, label: 'tok + AP2', tone: 'violet' }),
          toPsp: link('hearth', 'clearsettle', { fromSide: 'b', toSide: 't', label: 'settle', tone: 'green' }),
        },
        [
          { path: ['ask', 'toOauth', 'oauthToH'], kind: 'sig', rate: 0.5 },
          { path: ['toVault', 'toBiz', 'toPsp'], kind: 'token', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Scale & hooks',
      chapter: 'solution',
      title: 'Multi-vertical orchestration and signed webhooks reconcile 1,000 stores',
      body: [
        'Compass reaches <code>1,000</code> merchants at <code>120 ms</code> illustrative checkout latency. It runs frozen <code>v2026-08-25</code> retail shopping (<code>dev.ucp.shopping.checkout</code>) alongside <b>Draft (<code>main@6ebfda2</code>)</b> verticals.',
        'It routes single-venue café orders to Mission Roastery (<code>dev.ucp.food.checkout</code>) and stays to Pinecrest Lodge (<code>dev.ucp.lodging.booking</code>) behind pre-release flags, never exposing invalid <code>"draft"</code> discovery versions.',
        'Post-purchase, Compass verifies <code>dev.ucp.shopping.order</code> webhooks via RFC 9421 (<code>UCP-Agent</code> → merchant <code>keys[]</code> and <code>Content-Digest</code>) and reconciles gaps via <code>GET /orders/{id}</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'Even with signed webhooks, keep <code>GET /orders/{id}</code> polling as a backstop when deliveries arrive late or out of order.',
      },
      changes: [
        '+ Webhook Ingest, Multi-Vertical Bus & Draft (main@6ebfda2) zone (Mission Roastery, Pinecrest Lodge)',
        '+ Orchestration & webhook checks panel',
        '− Maya, OAuth 2.0 Link, VaultPay (CP), ClearSettle (PSP) & Payments & identity panel',
        '~ Live merchants 900 → 1,000',
        '~ Checkout ms 125 → 120',
      ],
      metrics: {
        merchants: { v: 1000, tone: 'good' },
        custom: { v: 0, tone: 'good' },
        savePct: 88,
        latMs: 120,
      },
      scene: scene(
        {
          compass: compass(94, 214, { sub: '1,000 live stores' }),
          whIngest: box(352, 80, 'Webhook Ingest', {
            icon: 'bell',
            tone: 'pink',
            sub: 'RFC 9421 + /orders',
          }),
          orch: box(352, 232, 'Multi-Vertical Bus', {
            icon: 'layers',
            tone: 'blue',
            sub: '08-25 + Draft gate',
            tags: [tag('1,000 stores · 120ms', 'green')],
          }),
          hearth: hearth(684, 80, { sub: 'Shopping · v2026-08-25' }),
          draftZone: zone(670, 250, 248, 198, 'Draft (main@6ebfda2)', {
            tone: 'pink',
            dashed: true,
            sub: 'pre-release',
          }),
          foodBox: box(670, 208, 'Mission Roastery', {
            icon: 'service',
            tone: 'pink',
            sub: 'dev.ucp.food.checkout',
          }),
          lodgeBox: box(670, 290, 'Pinecrest Lodge', {
            icon: 'service',
            tone: 'pink',
            sub: 'dev.ucp.lodging.booking',
          }),
          mvPanel: panel(400, 426, 'Orchestration & webhook checks', [
            '+ Shopping: v2026-08-25 (1,000+)',
            '+ Food/Lodging: Draft (main@6ebfda2)',
            '+ Webhooks: UCP-Agent + Digest ok',
            '+ Gap fill: GET /orders/{id}',
          ]),
        },
        {
          toOrch: link('compass', 'orch', { fromSide: 'r', toSide: 'l', label: 'route', tone: 'blue' }),
          toShop: link('orch', 'hearth', { fromSide: 'r', fromShift: -14, toSide: 'l', toShift: 12, mid: 0.3, label: '08-25', tone: 'orange' }),
          toFood: link('orch', 'foodBox', { fromSide: 'r', fromShift: 2, toSide: 'l', label: 'food draft', style: 'dashed', tone: 'pink' }),
          toLodge: link('orch', 'lodgeBox', { fromSide: 'r', fromShift: 14, toSide: 'l', label: 'stay draft', style: 'dashed', tone: 'pink' }),
          whShop: link('hearth', 'whIngest', { fromSide: 'l', fromShift: -8, toSide: 'r', label: 'order hook', heads: 'both', tone: 'pink' }),
          whToC: link('whIngest', 'compass', { fromSide: 'l', toSide: 't', label: 'reconciled', style: 'dashed', tone: 'pink' }),
        },
        [
          { path: ['toOrch', 'toShop', 'whShop', 'whToC'], kind: 'hook', rate: 0.75 },
          { path: ['toOrch', 'toFood'], kind: 'ucp', rate: 0.55 },
          { path: ['toOrch', 'toLodge'], kind: 'ucp', rate: 0.55 },
        ],
      ),
    },
    {
      short: 'Ops duties',
      chapter: 'tradeoff',
      title: 'Zero custom adapters still leaves four platform engineering duties',
      body: [
        'UCP removes bespoke per-store integrations, yet platform teams still own four critical reliability surfaces across hundreds of merchant caches.',
        'First, teams bound client-side profile and schema caches (<code>Cache-Control</code>, <code>ETag</code>, 60-second TTL floors). Second, EP and 3DS2 frames require strict origin checks, CSP <code>frame-src</code> sandboxing, and user-activation gates.',
        'Third, retry paths scope one <code>Idempotency-Key</code> per intent to prevent <code>409</code> conflicts. Fourth, key rotation overlaps JWKs past cache TTLs (and UCP’s 7-day grace guidance) to prevent <code>401 key_not_found</code>.',
      ],
      callout: {
        kind: 'warn',
        text: 'Dropping a retired JWK before every merchant cache expires turns a routine key roll into a fleet-wide <code>401 key_not_found</code> outage.',
      },
      changes: [
        '+ Schema & TTL Cache, EP / 3DS Sandboxing, Idempotency Discipline & JWK Key Rotation',
        '+ What platform teams still own panel',
        '− Webhook Ingest, Multi-Vertical Bus, Hearth & Roam, Draft (main@6ebfda2) zone, Mission Roastery, Pinecrest Lodge & Orchestration panel',
      ],
      metrics: { merchants: 1000, custom: 0, savePct: 88, latMs: 120 },
      scene: scene(
        {
          compass: compass(94, 182, { sub: 'Compass Ops · 1,000+' }),
          cacheDuty: box(374, 106, 'Schema & TTL Cache', {
            icon: 'db',
            tone: 'amber',
            sub: 'ETag · 60s floor · LRU',
          }),
          cspDuty: box(374, 244, 'EP / 3DS Sandboxing', {
            icon: 'shield',
            tone: 'amber',
            sub: 'CSP frame-src · user act.',
          }),
          idempDuty: box(672, 106, 'Idempotency Discipline', {
            icon: 'clock',
            tone: 'amber',
            sub: '1 UUID / intent · no 409',
          }),
          rotDuty: box(672, 244, 'JWK Key Rotation', {
            icon: 'key',
            tone: 'amber',
            sub: 'overlap kids > cache TTL',
            tags: [tag('avoid 401 key_not_found', 'red')],
          }),
          opsPanel: panel(400, 418, 'What platform teams still own', [
            '# 1. Bound 1+N schema & ETag cache',
            '# 2. Enforce CSP + origin on EP/3DS',
            '# 3. Scope Idempotency-Key per call',
            '! 4. Overlap rotated keys (7d grace)',
          ]),
        },
        {
          d1: link('compass', 'cacheDuty', { fromSide: 'r', fromShift: -12, toSide: 'l', label: 'TTL / LRU', tone: 'amber' }),
          d2: link('compass', 'cspDuty', { fromSide: 'r', fromShift: 12, toSide: 'l', label: 'sandbox', tone: 'amber' }),
          d3: link('cacheDuty', 'idempDuty', { fromSide: 'r', toSide: 'l', label: 'retry safety', tone: 'amber' }),
          d4: link('cspDuty', 'rotDuty', { fromSide: 'r', toSide: 'l', label: '401 risk', style: 'dashed', tone: 'red' }),
        },
        [
          { path: ['d1', 'd3'], kind: 'profile', rate: 0.7 },
          { path: ['d2', 'd4'], kind: 'sig', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap: Compass end-to-end platform architecture',
      body: [
        '<ul class="takeaways"><li><b>Hardened discovery:</b> Fetch <code>/.well-known/ucp</code> via socket-pinned SSRF guards and <code>ETag</code> caches, enforce Authority Binding, and fall back with <code>supported_versions</code>.</li><li><b>Dynamic schemas:</b> Run intersection with orphan pruning, compose <code>1 + N</code> <code>allOf</code> layers, omit <code>ucp_request: "omit"</code> fields, preflight <code>request_constraints</code>, and compute integer sale-basis units.</li><li><b>Transport and escalation router:</b> Dispatch via MCP or signed REST with <code>Idempotency-Key</code>. Mount Embedded Protocol when hosted, or fall back to <code>continue_url</code> or <code>dev.ucp.shopping.permalink</code>.</li><li><b>Payments and multi-vertical scale:</b> Combine <code>identity_linking</code>, VaultPay <code>POST /tokenize</code>, and AP2 mandates across <code>v2026-08-25</code> and gated <b>Draft (<code>main@6ebfda2</code>)</b> verticals. Reconcile via RFC 9421 webhooks and <code>GET /orders/{id}</code>.</li><li><b>Operational ownership:</b> Teams still govern schema caches, EP/3DS CSP sandboxes, idempotency scoping, and staged key rotation.</li></ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>When Not to Use UCP</b>. Knowing where UCP’s discovery, negotiation, and protocol ceremony costs more than it buys.',
      },
      changes: [
        '+ Maya, Compass Core zone (Discovery, Schema & Constraints, Transport & EP Router), VaultPay (CP), Hearth & Roam, Food & Lodging & Order Webhooks',
        '− Schema & TTL Cache, EP / 3DS Sandboxing, Idempotency Discipline, JWK Key Rotation & What platform teams still own panel',
      ],
      metrics: { merchants: 1000, custom: 0, savePct: 88, latMs: 120 },
      scene: scene(
        {
          maya: maya(90, 92, { sub: 'Maya · web / SMS' }),
          compass: compass(90, 224, { sub: '0 custom · 1,000+' }),
          vaultpay: box(90, 368, 'VaultPay (CP)', {
            icon: 'key',
            tone: 'violet',
            sub: '/tokenize · AP2 VDC',
          }),
          platZone: zone(380, 240, 250, 336, 'Compass Core', {
            tone: 'blue',
            sub: '120 ms · 88% save',
          }),
          discBox: box(380, 136, 'Discovery & Authority', {
            icon: 'shield',
            tone: 'teal',
            sub: 'SSRF pin · ETag · versions',
          }),
          schemaBox: box(380, 238, 'Schema & Constraints', {
            icon: 'merge',
            tone: 'blue',
            sub: 'allOf · BigInt · signals',
          }),
          routeBox: box(380, 340, 'Transport & EP Router', {
            icon: 'split',
            tone: 'blue',
            sub: 'MCP/REST · EP · permalink',
          }),
          hearth: hearth(694, 136, { sub: 'Shopping · v2026-08-25' }),
          multiVert: box(694, 248, 'Food & Lodging', {
            icon: 'service',
            tone: 'pink',
            sub: 'Draft (main@6ebfda2)',
          }),
          whBox: box(694, 368, 'Order Webhooks', {
            icon: 'bell',
            tone: 'pink',
            sub: 'RFC 9421 + /orders/{id}',
          }),
        },
        {
          ask: link('maya', 'compass', { fromSide: 'b', toSide: 't', label: 'shop', tone: 'slate' }),
          toVault: link('compass', 'vaultpay', { fromSide: 'b', toSide: 't', label: 'token', heads: 'both', tone: 'violet' }),
          toDisc: link('compass', 'discBox', { fromSide: 'r', fromShift: -14, toSide: 'l', label: 'discover', tone: 'teal' }),
          toSchema: link('compass', 'schemaBox', { fromSide: 'r', toSide: 'l', label: 'compose', tone: 'blue' }),
          toRoute: link('compass', 'routeBox', { fromSide: 'r', fromShift: 14, toSide: 'l', label: 'dispatch', tone: 'blue' }),
          toH: link('discBox', 'hearth', { label: 'profile', tone: 'orange' }),
          toMV: link('routeBox', 'multiVert', { fromSide: 'r', fromShift: -6, toSide: 'l', label: 'MCP / REST', tone: 'pink' }),
          toWh: link('whBox', 'routeBox', { fromSide: 'l', toSide: 'r', toShift: 10, label: 'webhook', style: 'dashed', tone: 'pink' }),
        },
        [
          { path: ['ask', 'toDisc', 'toH'], kind: 'profile', rate: 0.65 },
          { path: ['toSchema'], kind: 'ucp', rate: 0.65 },
          { path: ['toRoute', 'toMV'], kind: 'sig', rate: 0.7 },
          { path: ['toVault'], kind: 'token', rate: 0.55 },
          { path: ['toWh'], kind: 'hook', rate: 0.6 },
        ],
      ),
    },
  ],
};
