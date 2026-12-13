import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Cast: Compass Web (REST), Compass LLM (MCP), Partner Travel Agent (A2A),
// and Hearth & Roam's shared UCP core vs thin transport edges.
const compassWeb = (y = 84, o = {}) =>
  box(102, y, 'Compass Web', { icon: 'globe', tone: 'blue', sub: 'REST caller', ...o });
const compassLlm = (y = 174, o = {}) =>
  box(102, y, 'Compass LLM', { icon: 'phone', tone: 'blue', sub: 'MCP host', ...o });
const travelAgent = (y = 264, o = {}) =>
  box(102, y, 'Travel Agent', { icon: 'users', tone: 'teal', sub: 'A2A concierge', ...o });

const hearthZone = (o = {}) =>
  zone(532, 170, 464, 288, 'Hearth & Roam · Business', { tone: 'orange', sub: 'hearthandroam.example', ...o });

const restEdge = (y = 84, o = {}) =>
  box(394, y, 'REST Edge', { icon: 'connector', tone: 'blue', sub: 'rest.openapi.json', ...o });
const mcpEdge = (y = 174, o = {}) =>
  box(394, y, 'MCP Edge', { icon: 'connector', tone: 'blue', sub: 'mcp.openrpc.json', ...o });
const a2aEdge = (y = 264, o = {}) =>
  box(394, y, 'A2A Edge', { icon: 'connector', tone: 'teal', sub: 'agent-card.json', ...o });
const core = (y = 174, o = {}) =>
  box(656, y, 'Shared UCP Core', { icon: 'service', tone: 'orange', sub: 'caps · 7470¢', ...o });

export default {
  id: 'mcp-a2a-transports',
  title: 'AI-Native Transports: MCP & A2A Bindings',
  summary: 'Binding one shared UCP core to Model Context Protocol tools and A2A messages with identical payloads.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'handlers', label: 'Core handlers', better: 'lower' },
    { key: 'parityPct', label: 'Payload parity', unit: '%', better: 'higher' },
    { key: 'binding', label: 'Active binding' },
    { key: 'drift', label: 'Logic drift', better: 'lower' },
  ],
  legend: ['ucp', 'profile', 'sig', 'fail'],
  goals: [
    { text: 'Why duplicating handlers per transport causes pricing and rule drift', step: 2 },
    { text: 'How OpenRPC attaches Model Context Protocol onto one shared core', step: 3 },
    { text: 'How MCP maps operations into tools/call with meta and idempotency keys', step: 4 },
    { text: 'How Streamable HTTP signals protocol errors and RFC 9421 signatures', step: 5 },
    { text: 'How structuredContent delivers business-error parity with REST', step: 6 },
    { text: 'How Agent2Agent Agent Cards and DataParts preserve UCP payloads', step: 8 },
  ],
  quiz: [
    {
      q: 'Compass’s LLM host calls <code>complete_checkout</code> over MCP on Hearth &amp; Roam’s session <code>chk_1</code> after Maya adds payment data. Where must Compass place its Platform Profile URI, its retry UUID, and <code>"chk_1"</code>?',
      options: [
        'Profile URI in HTTP UCP-Agent only, omitting meta, and "chk_1" inside checkout.id',
        'Profile URI and idempotency-key in arguments.meta, "chk_1" in arguments.id, and no id in checkout',
        'Profile URI inside top-level _meta, idempotency-key in checkout, and "chk_1" inside checkout.id',
        'Method set to "complete_checkout" at the JSON-RPC root with "chk_1" inside params.checkout',
      ],
      answer: 1,
      why: 'Under UCP <code>v2026-08-25</code>, every MCP tool call uses JSON-RPC <code>method: "tools/call"</code> with the operation in <code>params.name</code>. Request metadata sits in <code>params.arguments.meta</code> (<code>ucp-agent.profile</code> and required <code>idempotency-key</code>), while existing session operations pass top-level <code>arguments.id</code> and forbid <code>id</code> inside <code>arguments.checkout</code>.',
    },
    {
      q: 'Compass’s LLM host invokes <code>create_checkout</code> over Streamable HTTP. Signatures verify and Hearth &amp; Roam fetches Compass’s profile, but capability intersection comes back empty (<code>capabilities_incompatible</code>). What should Hearth &amp; Roam return?',
      options: [
        'HTTP 422 with JSON-RPC error code -32001 because capability negotiation failed',
        'HTTP 400 with JSON-RPC error code -32600 because the request omitted capabilities',
        'HTTP 200 with JSON-RPC result.structuredContent holding ucp.status: "error" and messages[]',
        'HTTP 500 with JSON-RPC error code -32603 and an empty result.content text array',
      ],
      answer: 2,
      why: 'Discovery and version failures return JSON-RPC <code>error</code> <code>-32001</code>. Empty capability intersection (<code>capabilities_incompatible</code>) is a negotiation outcome handled by the core, so MCP returns a JSON-RPC <code>result</code> (HTTP <code>200</code>) with <code>ucp.status: "error"</code> inside <code>structuredContent</code>, matching REST.',
    },
    {
      q: 'Compass’s LLM host sends <code>POST /mcp</code> and receives a rate limit. It also wonders when <code>Idempotency-Key</code> is required over Streamable HTTP since every MCP call is an HTTP <code>POST</code>. Which rule holds?',
      options: [
        'HTTP 429 is the primary signal alongside JSON-RPC -32000, and Idempotency-Key follows the JSON-RPC operation',
        'JSON-RPC -32000 inside an HTTP 200 SSE stream is primary, and every POST /mcp requires Idempotency-Key',
        'Rate limits return result.structuredContent with retry_after, and read-only calls skip Content-Digest checks',
        'Streamable HTTP requires JCS JSON canonicalization before Content-Digest because JSON-RPC wraps UCP',
      ],
      answer: 0,
      why: 'On Streamable HTTP, the HTTP status code (<code>429</code>, paired with JSON-RPC <code>-32000</code> and <code>error.data.retry_after</code>) is the primary signal. Because every MCP call uses HTTP <code>POST</code>, whether <code>Idempotency-Key</code> is required follows the JSON-RPC operation (<code>complete_checkout</code>, <code>cancel_checkout</code>, <code>cancel_cart</code>), and <code>Content-Digest</code> hashes raw HTTP bytes with no JSON canonicalization.',
    },
    {
      q: 'A travel concierge agent orders from Hearth &amp; Roam over A2A, hits a timeout on <code>message/send</code>, and also wants to start a fresh order after an earlier A2A <code>Task</code> completed. How must it interact with the A2A agent?',
      options: [
        'Reuse the completed taskId for new orders, omit UCP-Agent, and parse totals from plain text parts',
        'Embed MCP tools/call envelopes inside Agent Card extensions and rotate messageId on every retry',
        'Treat natural-language approval in text parts as valid settlement without AP2 mandates or continue_url',
        'Keep contextId, reset the finished taskId, replay the same messageId on retry, and read a2a.ucp.checkout',
      ],
      answer: 3,
      why: 'A2A platforms keep <code>contextId</code> across turns, reset <code>taskId</code> once a task reaches a terminal state, preserve the original <code>messageId</code> on retries for server deduplication, and read the authoritative UCP payload from <code>DataPart</code> key <code>a2a.ucp.checkout</code>. Natural-language turns never bypass AP2 mandates or <code>continue_url</code> escalation.',
    },
  ],
  steps: [
    {
      short: 'REST baseline',
      chapter: 'setup',
      title: 'One Business core serves REST while AI hosts wait',
      body: [
        'Hearth &amp; Roam already serves <code>services["dev.ucp.shopping"]</code> over REST for Maya’s coffee-bean and kettle orders. One core handler computes <code>7470</code> cents after promo <code>ROAST10</code> and checks capability rules.',
        'Now two new callers want access. Compass runs inside an LLM host needing MCP tool calls, while a partner travel concierge wants to coordinate gear via A2A.',
        'Every surface must share Hearth &amp; Roam’s exact totals, capability intersection, and checkout state rules.',
      ],
      callout: {
        kind: 'insight',
        text: 'UCP separates what a Business does (capabilities and schemas) from how callers transport it (REST, MCP, A2A, or Embedded).',
      },
      metrics: { handlers: 1, parityPct: 100, binding: 'rest', drift: 0 },
      scene: scene(
        {
          compassWeb: compassWeb(),
          compassLlm: compassLlm(174, { state: 'dim', sub: 'needs MCP tools' }),
          travelAgent: travelAgent(264, { state: 'dim', sub: 'needs A2A tasks' }),
          hearthZone: hearthZone(),
          restEdge: restEdge(),
          core: core(),
          basePanel: panel(400, 412, '/.well-known/ucp · services', [
            '+ transport: "rest" -> active',
            '# transport: "mcp"  -> not bound',
            '# transport: "a2a"  -> not bound',
            '# 1 core handler · 100% parity',
          ]),
        },
        {
          cToRest: link('compassWeb', 'restEdge', { label: 'HTTPS REST', tone: 'blue' }),
          mWait: link('compassLlm', 'restEdge', { label: 'no MCP', style: 'off', fromSide: 'r', toSide: 'l', mid: 0.45, labelAt: 0.22 }),
          aWait: link('travelAgent', 'restEdge', { label: 'no A2A', style: 'off', fromSide: 'r', toSide: 'l', mid: 0.68, labelAt: 0.24 }),
          restCore: link('restEdge', 'core', { label: 'checkout()', tone: 'orange', heads: 'both' }),
        },
        [{ path: ['cToRest', 'restCore'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.9 }],
      ),
    },
    {
      short: 'Logic drift',
      chapter: 'problem',
      title: 'Duplicating handlers per transport creates pricing and rule drift',
      body: [
        'To ship quickly, engineers write separate business handlers for MCP tools and A2A tasks beside the REST API. Each copy reimplements <code>ROAST10</code> discounts, shipping rules, and capability checks.',
        'Bugs creep in fast. REST returns <code>7470</code> cents in <code>requires_escalation</code>, MCP forgets <code>ROAST10</code> and quotes <code>8300</code> cents, and A2A skips capability checks.',
        'With <code>3</code> divergent core handlers, logic drift reaches <code>3</code> mismatches and illustrative payload parity across the three callers falls to <code>33%</code>.',
      ],
      callout: {
        kind: 'warn',
        text: 'Duplicating business rules per protocol breaks price consistency, discount locks, and capability parity across AI surfaces.',
      },
      changes: [
        '+ REST, MCP, and A2A duplicated rule silos & drift panel',
        '− REST Edge, Shared UCP Core, and services panel',
        '~ Core handlers 1 → 3',
        '~ Payload parity 100% → 33%',
        '~ Active binding rest → 3 silos',
        '~ Logic drift 0 → 3',
      ],
      metrics: {
        handlers: { v: 3, tone: 'bad' },
        parityPct: { v: 33, tone: 'bad' },
        binding: { v: '3 silos', tone: 'bad' },
        drift: { v: 3, tone: 'bad' },
      },
      scene: scene(
        {
          compassWeb: compassWeb(),
          compassLlm: compassLlm(),
          travelAgent: travelAgent(),
          hearthZone: hearthZone({ tone: 'red', sub: '3 diverging rule copies' }),
          restSilo: box(394, 84, 'REST Handler', { icon: 'service', tone: 'orange', sub: '7470¢ · ROAST10 ok' }),
          mcpSilo: box(394, 174, 'MCP Handler', { icon: 'alert', tone: 'red', state: 'hot', sub: '8300¢ · missed promo' }),
          a2aSilo: box(394, 264, 'A2A Handler', { icon: 'alert', tone: 'red', state: 'hot', sub: 'skips escalation' }),
          restCopy: box(656, 84, 'REST Rules', { icon: 'db', tone: 'violet', sub: 'authoritative v1' }),
          mcpCopy: box(656, 174, 'MCP Rules Copy', { icon: 'db', tone: 'red', state: 'down', sub: 'stale discount copy' }),
          a2aCopy: box(656, 264, 'A2A Rules Copy', { icon: 'db', tone: 'red', state: 'down', sub: 'no cap intersection' }),
          driftPanel: panel(400, 412, 'Duplicated handler drift (3 copies)', [
            '+ REST: 7470c · requires_escalation',
            '! MCP:  8300c · forgot ROAST10',
            '! A2A:  skipped cap intersection',
            '! 3 handlers · 3 drift bugs (33%)',
          ]),
        },
        {
          rCall: link('compassWeb', 'restSilo', { label: 'REST', tone: 'blue' }),
          mCall: link('compassLlm', 'mcpSilo', { label: 'MCP', tone: 'blue' }),
          aCall: link('travelAgent', 'a2aSilo', { label: 'A2A', tone: 'teal' }),
          rLogic: link('restSilo', 'restCopy', { label: '7470c', tone: 'orange' }),
          mLogic: link('mcpSilo', 'mcpCopy', { label: '8300c!', style: 'fail' }),
          aLogic: link('a2aSilo', 'a2aCopy', { label: 'drift!', style: 'fail' }),
        },
        [
          { path: ['rCall', 'rLogic'], kind: 'ucp', rate: 0.8 },
          { path: ['mCall', 'mLogic'], kind: 'fail', rate: 0.9 },
          { path: ['aCall', 'aLogic'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'MCP OpenRPC',
      chapter: 'solution',
      title: 'Thin OpenRPC bindings attach Model Context Protocol onto one core',
      body: [
        'Hearth &amp; Roam deletes the copied silos and puts one shared core behind thin adapters. Now it enables <span class="term">Model Context Protocol</span> (MCP), an open JSON-RPC 2.0 protocol letting LLM hosts invoke structured merchant tools.',
        'In <code>/.well-known/ucp</code>, <code>services["dev.ucp.shopping"]</code> adds an entry with <code>transport: "mcp"</code>, an HTTPS <code>endpoint</code>, and <code>schema</code> pointing to <code>mcp.openrpc.json</code>.',
        'That OpenRPC spec stays thin: it maps <code>13</code> shopping operations (<code>create_checkout</code>, <code>complete_checkout</code>, <code>create_cart</code>, <code>search_catalog</code>, <code>get_order</code>) onto the exact same base schemas and core handler.',
      ],
      callout: {
        kind: 'tip',
        text: 'An OpenRPC document’s <code>info.version</code> is release metadata only. Service entries share the profile’s <code>YYYY-MM-DD</code> version and never negotiate a separate transport version.',
      },
      changes: [
        '+ REST Edge, MCP Edge, Shared UCP Core, and MCP OpenRPC binding panel',
        '− Duplicated REST/MCP/A2A handler silos & rule copies',
        '~ Core handlers 3 → 1',
        '~ Payload parity 33% → 100%',
        '~ Active binding 3 silos → rest + mcp',
        '~ Logic drift 3 → 0',
      ],
      metrics: {
        handlers: { v: 1, tone: 'good' },
        parityPct: { v: 100, tone: 'good' },
        binding: 'rest + mcp',
        drift: { v: 0, tone: 'good' },
      },
      scene: scene(
        {
          compassWeb: compassWeb(),
          compassLlm: compassLlm(),
          travelAgent: travelAgent(264, { state: 'dim', sub: 'A2A next' }),
          hearthZone: hearthZone(),
          restEdge: restEdge(),
          mcpEdge: mcpEdge(174, { tags: [tag('13 OpenRPC tools', 'teal')] }),
          core: core(130, { tags: [tag('1 handler · 0 drift', 'green')] }),
          openrpcPanel: panel(400, 412, 'MCP OpenRPC service binding', [
            '+ transport: "mcp"',
            '+ schema:    .../mcp.openrpc.json',
            '+ endpoint:  .../ucp/mcp',
            '+ tools:     create/complete_chk',
            '# thin edge -> shared base schemas',
          ]),
        },
        {
          rIn: link('compassWeb', 'restEdge', { label: 'REST', tone: 'blue' }),
          mIn: link('compassLlm', 'mcpEdge', { label: 'MCP JSON-RPC', tone: 'blue' }),
          rCore: link('restEdge', 'core', { label: 'same logic', tone: 'orange', toSide: 'l', toShift: -10 }),
          mCore: link('mcpEdge', 'core', { label: 'same logic', tone: 'orange', toSide: 'l', toShift: 10 }),
        },
        [
          { path: ['rIn', 'rCore'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.8 },
          { path: ['mIn', 'mCore'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'tools/call',
      chapter: 'technique',
      title: 'MCP maps OpenRPC operations into tools/call with meta',
      body: [
        'Although <code>mcp.openrpc.json</code> defines each operation as an OpenRPC method, MCP tool calls wrap every invocation in JSON-RPC 2.0 <code>method: "tools/call"</code>. The OpenRPC method name moves to <code>params.name</code> and its inputs move to <code>params.arguments</code>.',
        'Inside <code>params.arguments</code>, UCP reserves <code>meta</code>: <code>meta["ucp-agent"].profile</code> sends Compass’s Platform Profile URI (paralleling HTTP <code>UCP-Agent</code>), and <code>meta["idempotency-key"]</code> carries a UUID (required for <code>complete_checkout</code>, <code>cancel_checkout</code>, and <code>cancel_cart</code>).',
        'Existing-session calls pass a top-level <code>id</code> in <code>params.arguments</code> and forbid <code>id</code> inside <code>checkout</code>.',
      ],
      callout: {
        kind: 'insight',
        text: '<code>mcp_tool_call.json</code> validates the thin wrapper (<code>tools/call</code>, <code>meta</code>, <code>id</code>) while domain fields still validate against negotiated capability schemas.',
      },
      changes: [
        '+ MCP tools/call Request panel',
        '− REST Edge, Compass Web, Travel Agent, and MCP OpenRPC binding panel',
        '~ Active binding rest + mcp → tools/call',
      ],
      metrics: { handlers: 1, parityPct: 100, binding: 'tools/call', drift: 0 },
      scene: scene(
        {
          compassLlm: compassLlm(170, { sub: 'LLM Host · tools/call' }),
          hearthZone: hearthZone(),
          mcpEdge: mcpEdge(170, { sub: 'unwraps meta + id', tags: [tag('mcp_tool_call.json', 'teal')] }),
          core: core(170, { sub: 'negotiate + execute', tags: [tag('1 handler · 0 drift', 'green')] }),
          callPanel: panel(400, 412, 'MCP tools/call Request', [
            '> method: "tools/call"',
            '> params.name: "complete_checkout"',
            '+ meta["ucp-agent"].profile (req)',
            '+ meta["idempotency-key"] (UUID)',
            '+ arguments.id (none in checkout)',
          ]),
        },
        {
          callReq: link('compassLlm', 'mcpEdge', { label: 'tools/call', tone: 'blue' }),
          toCore: link('mcpEdge', 'core', { label: 'unwrapped ucp', tone: 'orange', heads: 'both' }),
        },
        [
          { path: ['callReq'], kind: 'profile', rate: 0.7 },
          { path: ['callReq', 'toCore'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'HTTP framing',
      chapter: 'technique',
      title: 'Streamable HTTP carries signatures and HTTP error signals',
      body: [
        'UCP specifies <span class="term">Streamable HTTP</span> for MCP: standard HTTP <code>POST</code> request-response framing that replaces legacy SSE-only transports. Every MCP call is an HTTP <code>POST</code>, so RFC 9421 signing reuses <code>Content-Digest</code> (raw bytes), <code>Signature-Input</code>, <code>Signature</code>, <code>UCP-Agent</code>, and <code>Idempotency-Key</code>.',
        'Whether <code>Idempotency-Key</code> is required follows the JSON-RPC operation, not the HTTP verb.',
        'On Streamable HTTP, the HTTP status code leads as the primary signal (like <code>429</code> with <code>error.data.retry_after</code>). JSON-RPC <code>error.code</code> pairs with it. Use <code>-32001</code> for discovery or version errors, <code>-32000</code> for auth, rate limits, or <code>409</code> conflicts, <code>-32600</code> for bad digests, and <code>-32603</code> for <code>500</code>.',
      ],
      callout: {
        kind: 'warn',
        text: 'Streamable HTTP servers must return the matching HTTP status code alongside JSON-RPC <code>error</code>: clients read the HTTP status first.',
      },
      changes: [
        '+ Streamable HTTP Gate, Transport Reject, and Error Mapping panel',
        '− MCP Request panel',
        '~ Active binding tools/call → mcp (http)',
      ],
      metrics: { handlers: 1, parityPct: 100, binding: 'mcp (http)', drift: 0 },
      scene: scene(
        {
          compassLlm: box(78, 135, 'Compass LLM', { icon: 'phone', tone: 'blue', sub: 'POST /mcp' }),
          httpGate: box(266, 135, 'Streamable HTTP', {
            icon: 'shield',
            tone: 'amber',
            sub: 'RFC 9421 · errors',
          }),
          protoErr: box(266, 265, 'Transport Reject', {
            icon: 'alert',
            tone: 'red',
            state: 'down',
            sub: '429/-32000 · 422/-32001',
          }),
          hearthZone: zone(588, 135, 370, 178, 'Hearth & Roam · Business', { tone: 'orange', sub: 'verified POST' }),
          mcpEdge: box(484, 135, 'MCP Edge', { icon: 'connector', tone: 'blue', sub: 'tools/call' }),
          core: box(680, 135, 'Shared UCP Core', {
            icon: 'service',
            tone: 'orange',
            sub: '7470¢ · 0 drift',
            tags: [tag('1 handler', 'green')],
          }),
          errPanel: panel(400, 412, 'Streamable HTTP Error Mapping', [
            '> HTTP status = primary signal',
            '! 400/422/424 discovery -> -32001',
            '! 401/403/409/429/503   -> -32000',
            '! 400 digest/alg_bad    -> -32600',
            '! 500 internal error    -> -32603',
          ]),
        },
        {
          signedPost: link('compassLlm', 'httpGate', { label: 'POST', tone: 'amber' }),
          errDrop: link('httpGate', 'protoErr', { label: '429 / -32000', style: 'fail', fromSide: 'b', toSide: 't' }),
          passEdge: link('httpGate', 'mcpEdge', { label: '200 ok', tone: 'blue' }),
          toCore: link('mcpEdge', 'core', { label: 'exec', tone: 'orange', heads: 'both' }),
        },
        [
          { path: ['signedPost'], kind: 'sig', rate: 0.9 },
          { path: ['errDrop'], kind: 'fail', rate: 0.7 },
          { path: ['passEdge', 'toCore'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Dual output',
      chapter: 'technique',
      title: 'MCP responses pair structuredContent with business-error parity',
      body: [
        'Once a call reaches the core, both valid sessions and business or negotiation outcomes return a JSON-RPC <code>result</code> (HTTP <code>200</code>), never a JSON-RPC <code>error</code>. That covers <code>requires_escalation</code>, <code>capabilities_incompatible</code>, and out-of-stock errors.',
        'MCP uses a dual-output response pattern. Servers must return the full UCP payload in <code>result.<span class="term">structuredContent</span></code>, a machine-typed object linked to <code>outputSchema</code>. They should also repeat serialized JSON text in <code>result.content[]</code> for older MCP clients.',
        'Because REST and MCP share one core, <code>ucp.status</code>, <code>capabilities</code>, and <code>7470</code> cent totals match byte-for-byte.',
      ],
      callout: {
        kind: 'tip',
        text: 'Keep business rejections like <code>capabilities_incompatible</code> or <code>out_of_stock</code> inside <code>result.structuredContent</code> with <code>ucp.status: "error"</code> and optional <code>continue_url</code>.',
      },
      changes: [
        '+ Compass Web, REST Edge, and Dual Output Parity panel',
        '− Streamable HTTP Gate, Transport Reject, and Error Mapping panel',
        '~ Active binding mcp (http) → mcp result',
      ],
      metrics: { handlers: 1, parityPct: 100, binding: 'mcp result', drift: 0 },
      scene: scene(
        {
          compassWeb: compassWeb(105, { sub: 'HTTP 200 body' }),
          compassLlm: compassLlm(225, { sub: 'structuredContent' }),
          hearthZone: zone(532, 165, 464, 240, 'Hearth & Roam · Business', { tone: 'orange', sub: '100% payload parity' }),
          restEdge: restEdge(105, { sub: 'JSON body · 7470¢' }),
          mcpEdge: mcpEdge(225, { sub: 'dual output · 7470¢', tags: [tag('outputSchema', 'teal')] }),
          core: core(165, { sub: 'ucp.status / 7470¢', tags: [tag('100% parity', 'green')] }),
          dualPanel: panel(400, 412, 'MCP Response Dual-Output Parity', [
            '> result.structuredContent (MUST)',
            '+ identical ucp, totals, messages',
            '+ capabilities_incompatible -> 200',
            '+ result.content[0].text (compat)',
            '# REST body == structuredContent',
          ]),
        },
        {
          rOut: link('restEdge', 'compassWeb', { label: '200 JSON', tone: 'blue', labelAt: 0.56 }),
          mOut: link('mcpEdge', 'compassLlm', { label: 'dual result', tone: 'blue', labelAt: 0.56 }),
          coreToR: link('core', 'restEdge', { label: '7470c', tone: 'orange', toSide: 'r' }),
          coreToM: link('core', 'mcpEdge', { label: '7470c', tone: 'orange', toSide: 'r' }),
        },
        [
          { path: ['coreToR', 'rOut'], kind: 'ucp', rate: 0.9 },
          { path: ['coreToM', 'mOut'], kind: 'ucp', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'A2A binding',
      chapter: 'technique',
      title: 'Agent2Agent exposes an Agent Card and session-scoped messages',
      body: [
        'Next, Maya’s travel concierge connects over <span class="term">Agent2Agent</span> (A2A), an open peer-to-peer protocol where autonomous agents discover capabilities and exchange multi-turn tasks and messages.',
        'Hearth &amp; Roam adds <code>transport: "a2a"</code> in <code>/.well-known/ucp</code> pointing to <code>/.well-known/agent-card.json</code>. That Agent Card advertises the UCP extension URI (<code>ucp.dev/2026-08-25/</code> + <code>specification/reference</code>) with <code>params.capabilities</code>.',
        'Calls hit JSON-RPC <code>message/send</code> carrying <code>UCP-Agent</code> and <code>X-A2A-Extensions</code> headers. Sessions pass <code>contextId</code> (plus <code>taskId</code> per task, resetting <code>taskId</code> once terminal) and <code>messageId</code> for idempotency.',
      ],
      callout: {
        kind: 'insight',
        text: 'Just like HTTP <code>Idempotency-Key</code> in REST and <code>meta["idempotency-key"]</code> in MCP, A2A agents deduplicate retries using each message’s <code>messageId</code>.',
      },
      changes: [
        '+ Travel Agent, Agent Card, A2A Edge, and A2A Discovery panel',
        '− Compass Web, Compass LLM, REST Edge, MCP Edge, and Dual Output panel',
        '~ Active binding mcp result → a2a card',
      ],
      metrics: { handlers: 1, parityPct: 100, binding: 'a2a card', drift: 0 },
      scene: scene(
        {
          travelAgent: travelAgent(180, { sub: 'UCP-Agent + X-A2A-Ext' }),
          agentCard: box(394, 96, 'Agent Card', { icon: 'file', tone: 'teal', sub: 'agent-card.json' }),
          hearthZone: hearthZone(),
          a2aEdge: a2aEdge(224, { sub: 'POST message/send', tags: [tag('contextId + messageId', 'teal')] }),
          core: core(180, { tags: [tag('1 handler · 0 drift', 'green')] }),
          a2aPanel: panel(400, 412, 'A2A Discovery & Headers', [
            '> transport: "a2a" -> Agent Card',
            '+ ext URI: .../reference',
            '+ UCP-Agent + X-A2A-Extensions',
            '+ contextId (+ taskId per task)',
            '+ messageId = retry deduplication',
          ]),
        },
        {
          fetchCard: link('travelAgent', 'agentCard', { label: 'GET agent-card', fromSide: 't', toSide: 'l', tone: 'teal' }),
          sendMsg: link('travelAgent', 'a2aEdge', { label: 'message/send', fromSide: 'r', toSide: 'l', tone: 'blue' }),
          cardToA2a: link('agentCard', 'a2aEdge', { label: 'UCP ext', style: 'dashed', tone: 'teal' }),
          a2aCore: link('a2aEdge', 'core', { label: 'same core', tone: 'orange', heads: 'both' }),
        },
        [
          { path: ['fetchCard'], kind: 'profile', bounce: true, back: 'profile', rate: 0.7 },
          { path: ['sendMsg', 'a2aCore'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'A2A DataPart',
      chapter: 'technique',
      title: 'A2A DataParts carry identical UCP capabilities and totals',
      body: [
        'Under <code>a2a_message.json</code>, each A2A <code>Message</code> mixes natural-language <code>text</code> parts with structured <code>data</code> parts (<code>DataPart</code>). Requests carry <code>action</code> (<code>add_to_checkout</code>, <code>complete_checkout</code>), <code>a2a.ucp.checkout.payment</code>, and <code>a2a.ucp.checkout.signals</code>.',
        'Hearth &amp; Roam’s A2A edge routes those inputs to the shared core. It returns the exact negotiated <code>Checkout</code> inside <code>DataPart</code> key <code>a2a.ucp.checkout</code> with matching <code>capabilities</code> and <code>7470</code> cents.',
        'When <code>dev.ucp.common.payment.ap2_mandate</code> is active, responses include a detached JWS in <code>ap2.merchant_authorization</code> and accept a signed <code>ap2.checkout_mandate</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'All three bindings (REST JSON, MCP <code>structuredContent</code>, and A2A <code>a2a.ucp.checkout</code>) run through one core handler, so totals and constraints never diverge.',
      },
      changes: [
        '+ Compass Web, Compass LLM, REST Edge, MCP Edge, and DataPart panel',
        '− Agent Card and A2A Discovery panel',
        '~ Active binding a2a card → all 3 active',
      ],
      metrics: { handlers: 1, parityPct: 100, binding: 'all 3 active', drift: 0 },
      scene: scene(
        {
          compassWeb: compassWeb(),
          compassLlm: compassLlm(),
          travelAgent: travelAgent(),
          hearthZone: hearthZone({ sub: '3 edges -> 1 shared core' }),
          restEdge: restEdge(),
          mcpEdge: mcpEdge(),
          a2aEdge: a2aEdge(264, { sub: 'DataPart a2a.ucp.*' }),
          core: core(174, { tags: [tag('100% parity · 7470¢', 'green')] }),
          dataPanel: panel(400, 412, 'a2a_message.json · DataPart Parity', [
            '> parts[]: text + DataPart',
            '+ req: action, .payment, .signals',
            '+ res: a2a.ucp.checkout (exact)',
            '+ ap2.merchant_authorization',
            '+ 7470c & ucp.capabilities match',
          ]),
        },
        {
          rIn: link('compassWeb', 'restEdge', { label: 'REST', tone: 'blue' }),
          mIn: link('compassLlm', 'mcpEdge', { label: 'MCP', tone: 'blue' }),
          aIn: link('travelAgent', 'a2aEdge', { label: 'DataPart', tone: 'teal' }),
          rCore: link('restEdge', 'core', { label: '7470c', tone: 'orange', toSide: 'l', toShift: -12 }),
          mCore: link('mcpEdge', 'core', { label: '7470c', tone: 'orange', toSide: 'l', toShift: 0 }),
          aCore: link('a2aEdge', 'core', { label: '7470c', tone: 'orange', toSide: 'l', toShift: 12 }),
        },
        [
          { path: ['rIn', 'rCore'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.8 },
          { path: ['mIn', 'mCore'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.8 },
          { path: ['aIn', 'aCore'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Edge costs',
      chapter: 'tradeoff',
      title: 'Envelope translation, streaming quirks, and agent trust boundaries',
      body: [
        'One core eliminates business-logic drift, yet running three transport edges adds real adapter cost. Each edge must translate envelopes faithfully: REST headers, MCP <code>tools/call</code> metadata plus dual output, and A2A <code>contextId</code>/<code>taskId</code> turns.',
        'MCP also carries transport compatibility work: servers must maintain Streamable HTTP status codes alongside legacy <code>result.content[]</code> text and watch out for older SSE-only clients.',
        'For A2A, conversational flexibility never relaxes authorization: autonomous agents still need cryptographic AP2 mandates or explicit buyer <code>continue_url</code> escalation before settlement.',
      ],
      callout: {
        kind: 'warn',
        text: 'Never let an A2A natural-language turn settle payment without verified AP2 mandates or interactive buyer consent via <code>continue_url</code>.',
      },
      changes: [
        '+ Multi-Transport Edge Trade-Offs panel',
        '~ MCP/A2A edges & core tag warn on adapter/trust costs',
        '− DataPart Parity panel',
        '~ Active binding all 3 active → edge tax',
      ],
      metrics: { handlers: 1, parityPct: 100, binding: { v: 'edge tax', tone: 'warn' }, drift: 0 },
      scene: scene(
        {
          compassWeb: compassWeb(),
          compassLlm: compassLlm(),
          travelAgent: travelAgent(),
          hearthZone: hearthZone({ sub: 'thin edges still need upkeep' }),
          restEdge: restEdge(84, { tone: 'teal', sub: 'verbs + headers' }),
          mcpEdge: mcpEdge(174, { tone: 'amber', sub: 'dual · HTTP/SSE' }),
          a2aEdge: a2aEdge(264, { tone: 'amber', sub: 'AP2 / esc gate' }),
          core: core(174, { tags: [tag('core clean · edges cost', 'amber')] }),
          costPanel: panel(400, 412, 'Multi-Transport Edge Trade-Offs', [
            '! 3 thin envelope adapters',
            '! MCP: dual out + HTTP vs SSE',
            '! A2A: contextId + taskId state',
            '! A2A needs AP2 or continue_url',
            '# 1 core prevents business drift',
          ]),
        },
        {
          rIn: link('compassWeb', 'restEdge', { label: 'REST', tone: 'blue' }),
          mIn: link('compassLlm', 'mcpEdge', { label: 'HTTP vs SSE', tone: 'amber' }),
          aIn: link('travelAgent', 'a2aEdge', { label: 'AP2 / esc?', tone: 'amber' }),
          rCore: link('restEdge', 'core', { label: 'valid', tone: 'orange', toSide: 'l', toShift: -12 }),
          mCore: link('mcpEdge', 'core', { label: 'valid', tone: 'orange', toSide: 'l', toShift: 0 }),
          aCore: link('a2aEdge', 'core', { label: 'gated', tone: 'amber', toSide: 'l', toShift: 12 }),
        },
        [
          { path: ['rIn', 'rCore'], kind: 'ucp', rate: 0.7 },
          { path: ['mIn', 'mCore'], kind: 'ucp', rate: 0.7 },
          { path: ['aIn', 'aCore'], kind: 'sig', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap: one commerce core across REST, MCP, and A2A',
      body: [
        '<ul class="takeaways">'
          + '<li><b>One shared core:</b> Separate business handlers drift across pricing and rules; thin OpenAPI, OpenRPC, and A2A adapters preserve 100% payload parity.</li>'
          + '<li><b>MCP tools/call envelope:</b> Operations map to <code>params.name</code> with <code>meta["ucp-agent"].profile</code>, conditional <code>meta["idempotency-key"]</code>, and top-level <code>id</code>.</li>'
          + '<li><b>Streamable HTTP &amp; dual output:</b> HTTP status codes lead protocol errors (<code>-32001</code>/<code>-32000</code>), while business outcomes sit in <code>result.structuredContent</code>.</li>'
          + '<li><b>A2A Agent Cards &amp; DataParts:</b> Agents discover <code>/.well-known/agent-card.json</code>, track <code>contextId</code>/<code>messageId</code>, and exchange <code>a2a.ucp.checkout</code>.</li>'
          + '<li><b>Edge costs &amp; boundaries:</b> Multi-transport support adds envelope translation and requires AP2 mandates or <code>continue_url</code> escalation for A2A trust.</li>'
          + '</ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Embedded Protocol (EP): Delegated Checkout UI</b>. How merchants render interactive checkout or escalation UIs safely inside a platform via JSON-RPC 2.0.',
      },
      changes: [
        '+ Multi-Transport Recap panel',
        '− Edge Trade-Offs panel',
        '~ Active binding edge tax → rest+mcp+a2a',
      ],
      metrics: {
        handlers: { v: 1, tone: 'good' },
        parityPct: { v: 100, tone: 'good' },
        binding: { v: 'rest+mcp+a2a', tone: 'good' },
        drift: { v: 0, tone: 'good' },
      },
      scene: scene(
        {
          compassWeb: compassWeb(),
          compassLlm: compassLlm(),
          travelAgent: travelAgent(),
          hearthZone: hearthZone({ sub: '1 core · 3 verified edges' }),
          restEdge: restEdge(),
          mcpEdge: mcpEdge(),
          a2aEdge: a2aEdge(),
          core: core(174, { tags: [tag('1 core · 100% parity', 'green')] }),
          recapPanel: panel(400, 412, 'v2026-08-25 Transport Architecture', [
            '+ REST: OpenAPI + HTTP headers',
            '+ MCP:  tools/call + structuredContent',
            '+ A2A:  Agent Card + DataPart',
            '+ Core: identical totals & caps',
            '# A2A trust: AP2 or continue_url',
          ]),
        },
        {
          rIn: link('compassWeb', 'restEdge', { label: 'REST', tone: 'blue' }),
          mIn: link('compassLlm', 'mcpEdge', { label: 'MCP', tone: 'blue' }),
          aIn: link('travelAgent', 'a2aEdge', { label: 'A2A', tone: 'teal' }),
          rCore: link('restEdge', 'core', { label: '100%', tone: 'orange', toSide: 'l', toShift: -12 }),
          mCore: link('mcpEdge', 'core', { label: '100%', tone: 'orange', toSide: 'l', toShift: 0 }),
          aCore: link('a2aEdge', 'core', { label: '100%', tone: 'orange', toSide: 'l', toShift: 12 }),
        },
        [
          { path: ['rIn', 'rCore'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.8 },
          { path: ['mIn', 'mCore'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.8 },
          { path: ['aIn', 'aCore'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.8 },
        ],
      ),
    },
  ],
};
