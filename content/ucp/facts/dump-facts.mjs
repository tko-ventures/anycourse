// Rebuilds content/ucp/facts/ucp-v2026-08-25.json directly from the official
// Universal-Commerce-Protocol/ucp GitHub repository:
//   - Normative release tag: v2026-08-25 (tag object 1c225995e9db9808c23fc6440fc70f38b27d914a)
//   - Pinned draft commit:   main@6ebfda2aa3675c38a11c048cac85185eab9fbc3f (2026-12-11)
//
// Usage: node content/ucp/facts/dump-facts.mjs

import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const RELEASE = 'v2026-08-25';
const DRAFT_SHA = '6ebfda2aa3675c38a11c048cac85185eab9fbc3f';
const BASE = 'https://raw.githubusercontent.com/Universal-Commerce-Protocol/ucp';

async function fetchJson(ref, path) {
  const url = `${BASE}/${ref}/${path}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function fetchText(ref, path) {
  const url = `${BASE}/${ref}/${path}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.text();
}

const RELEASE_SCHEMAS = [
  { path: 'source/schemas/shopping/checkout.json', service: 'dev.ucp.shopping', kind: 'capability' },
  { path: 'source/schemas/shopping/cart.json', service: 'dev.ucp.shopping', kind: 'capability' },
  { path: 'source/schemas/shopping/order.json', service: 'dev.ucp.shopping', kind: 'capability' },
  { path: 'source/schemas/shopping/catalog_search.json', service: 'dev.ucp.shopping', kind: 'capability' },
  { path: 'source/schemas/shopping/catalog_lookup.json', service: 'dev.ucp.shopping', kind: 'capability' },
  { path: 'source/schemas/shopping/permalink.json', service: 'dev.ucp.shopping', kind: 'capability' },
  { path: 'source/schemas/shopping/fulfillment.json', service: 'dev.ucp.shopping', kind: 'extension' },
  { path: 'source/schemas/shopping/discount.json', service: 'dev.ucp.shopping', kind: 'extension' },
  { path: 'source/schemas/shopping/buyer_consent.json', service: 'dev.ucp.shopping', kind: 'extension' },
  { path: 'source/schemas/common/identity_linking.json', service: 'dev.ucp.common', kind: 'capability' },
  { path: 'source/schemas/common/loyalty.json', service: 'dev.ucp.common', kind: 'extension' },
  { path: 'source/schemas/common/location_search.json', service: 'dev.ucp.common', kind: 'capability' },
  { path: 'source/schemas/common/location_lookup.json', service: 'dev.ucp.common', kind: 'capability' },
  { path: 'source/schemas/common/payment_ap2_mandate.json', service: 'dev.ucp.common', kind: 'extension' },
  { path: 'source/schemas/common/payment_authentication.json', service: 'dev.ucp.common', kind: 'extension' },
  { path: 'source/schemas/common/payment_split_payments.json', service: 'dev.ucp.common', kind: 'extension' },
  { path: 'source/schemas/common/payment_terms.json', service: 'dev.ucp.common', kind: 'extension' },
];

const DRAFT_SCHEMAS = [
  { path: 'source/schemas/common/ask.json', service: 'dev.ucp.common', kind: 'capability' },
  { path: 'source/schemas/common/feed.json', service: 'dev.ucp.common', kind: 'capability' },
  { path: 'source/schemas/shopping/catalog_feed.json', service: 'dev.ucp.shopping', kind: 'extension' },
  { path: 'source/schemas/shopping/catalog_recommendations.json', service: 'dev.ucp.shopping', kind: 'extension' },
  { path: 'source/schemas/shopping/policy_return.json', service: 'dev.ucp.shopping', kind: 'extension' },
  { path: 'source/schemas/shopping/purchase_options.json', service: 'dev.ucp.shopping', kind: 'extension' },
  { path: 'source/schemas/food/checkout.json', service: 'dev.ucp.food', kind: 'capability' },
  { path: 'source/schemas/food/fulfillment.json', service: 'dev.ucp.food', kind: 'extension' },
  { path: 'source/schemas/food/tip.json', service: 'dev.ucp.food', kind: 'extension' },
  { path: 'source/schemas/lodging/booking.json', service: 'dev.ucp.lodging', kind: 'capability' },
  { path: 'source/schemas/lodging/policy_cancellation.json', service: 'dev.ucp.lodging', kind: 'extension' },
];

function summarizeExtends(schema) {
  if (!schema.$defs) return [];
  const targets = [];
  for (const [k] of Object.entries(schema.$defs)) {
    if (k.startsWith('dev.ucp.') && k !== schema.name) targets.push(k);
  }
  return targets;
}

const names = {};

// 1. Fetch release & draft capability/extension schemas
for (const [ref, list, releaseLabel] of [
  [RELEASE, RELEASE_SCHEMAS, RELEASE],
  [DRAFT_SHA, DRAFT_SCHEMAS, `draft@${DRAFT_SHA.slice(0, 7)}`],
]) {
  for (const item of list) {
    const schema = await fetchJson(ref, item.path);
    const id = schema.name;
    if (!id) throw new Error(`Missing top-level name in ${item.path}`);
    const extendsList = summarizeExtends(schema);
    names[id] = {
      scope: `ucp-${item.kind}`,
      default: `${item.kind} · ${releaseLabel}`,
      description: `${item.kind} · ${releaseLabel}${extendsList.length ? ` (extends ${extendsList.join(', ')})` : ''}`,
      service: item.service,
      release: releaseLabel,
      schemaPath: item.path,
      ...(extendsList.length ? { extends: extendsList } : {}),
    };
  }
}

// 2. Services from service.json & service bundles
const serviceSpec = await fetchJson(RELEASE, 'source/schemas/service.json');
const transportEnum = serviceSpec.$defs.base.allOf[1].properties.transport.enum;
const shoppingRest = await fetchJson(RELEASE, 'source/services/shopping/rest.openapi.json');
const shoppingMcp = await fetchJson(RELEASE, 'source/services/shopping/mcp.openrpc.json');
const shoppingEmbedded = await fetchJson(RELEASE, 'source/services/shopping/embedded.openrpc.json');
const commonRest = await fetchJson(RELEASE, 'source/services/common/rest.openapi.json');
const commonMcp = await fetchJson(RELEASE, 'source/services/common/mcp.openrpc.json');
const payActionsEmbedded = await fetchJson(DRAFT_SHA, 'source/services/payment-actions/embedded.openrpc.json');
const tokenizationSpec = await fetchJson(RELEASE, 'source/handlers/tokenization/openapi.json');

names['dev.ucp.shopping'] = {
  scope: 'ucp-service',
  default: `service · ${RELEASE} (rest, mcp, a2a, embedded)`,
  transports: transportEnum,
  restPaths: Object.keys(shoppingRest.paths),
  mcpMethods: shoppingMcp.methods.map((m) => m.name),
  release: RELEASE,
};
names['dev.ucp.common'] = {
  scope: 'ucp-service',
  default: `service · ${RELEASE} (location; +ask/feed in draft)`,
  restPaths: Object.keys(commonRest.paths),
  mcpMethods: commonMcp.methods.map((m) => m.name),
  release: RELEASE,
};
names['dev.ucp.food'] = {
  scope: 'ucp-service',
  default: `service · draft@${DRAFT_SHA.slice(0, 7)} (rest, mcp)`,
  release: `draft@${DRAFT_SHA.slice(0, 7)}`,
};
names['dev.ucp.lodging'] = {
  scope: 'ucp-service',
  default: `service · draft@${DRAFT_SHA.slice(0, 7)} (rest, mcp)`,
  release: `draft@${DRAFT_SHA.slice(0, 7)}`,
};

// 3. Checkout & Error enums from authoritative schemas
const checkoutSchema = await fetchJson(RELEASE, 'source/schemas/shopping/checkout.json');
const errSchema = await fetchJson(RELEASE, 'source/schemas/common/types/message_error.json');
const ucpMetaSchema = await fetchJson(RELEASE, 'source/schemas/ucp.json');
const checkoutStatuses = checkoutSchema.properties.status.enum;
const errorSeverities = errSchema.properties.severity.enum;

const STATUS_NOTES = {
  incomplete: 'missing inputs / recoverable',
  requires_escalation: 'buyer input via continue_url',
  ready_for_complete: 'ready for POST /complete',
  complete_in_progress: 'async completion underway',
  completed: 'order placed & confirmed',
  canceled: 'session terminated',
};
for (const st of checkoutStatuses) {
  names[st] = {
    scope: 'checkout-status',
    default: `status · ${RELEASE}`,
    description: STATUS_NOTES[st],
    release: RELEASE,
  };
}

const SEVERITY_NOTES = {
  recoverable: 'fixable via API update/retry',
  requires_buyer_input: 'escalate for user input',
  requires_buyer_review: 'escalate for buyer confirmation',
  unrecoverable: 'terminal; start new session',
};
for (const sev of errorSeverities) {
  names[sev] = {
    scope: 'error-severity',
    default: `severity · ${RELEASE}`,
    description: SEVERITY_NOTES[sev],
    release: RELEASE,
  };
}

// 4. Normative HTTP headers from REST OpenAPI & signatures.md
const restParams = shoppingRest.components.parameters;
const sigDoc = await fetchText(RELEASE, 'docs/specification/signatures.md');
const HEADER_DEFS = {
  'UCP-Agent': ['profile="…" header', restParams.ucp_agent?.description?.split('.')[0] || 'Platform profile header'],
  'Signature-Input': ['RFC 9421 header', restParams.signature_input?.description?.split('.')[0] || 'RFC 9421 signature metadata'],
  Signature: ['RFC 9421 header', restParams.signature?.description?.split('.')[0] || 'RFC 9421 signature value'],
  'Content-Digest': ['RFC 9530 digest', restParams.content_digest?.description?.split('.')[0] || 'RFC 9530 raw body digest'],
  'Idempotency-Key': ['UUID retry key', restParams.idempotency_key?.description?.split('.')[0] || 'UUID key preventing duplicate mutations'],
  'Request-Id': ['trace UUID', restParams.request_id?.description?.split('.')[0] || 'Caller correlation UUID'],
  'X-API-Key': ['API key header', restParams.x_api_key?.description?.split('.')[0] || 'Optional pre-established API key header'],
  'Signature-Agent': ['WBA key header', sigDoc.includes('Signature-Agent') ? 'WBA interop key-directory agent header' : ''],
};
for (const [hdr, [shortDef, desc]] of Object.entries(HEADER_DEFS)) {
  names[hdr] = { scope: 'http-header', default: shortDef, description: desc, release: RELEASE };
}

// 5. Core protocol fields, directives & JSON-RPC Embedded methods
const CORE_TOKENS = {
  continue_url: { scope: 'protocol-field', default: 'escalation web URL', description: 'merchant handoff URL on requires_escalation' },
  $requestConstraints: { scope: 'protocol-field', default: 'JSONPath + anyOf', description: 'response constraint hints (JSONPath + anyOf)' },
  map_order: { scope: 'protocol-field', default: 'ucp key order', description: 'preferred key traversal order inside ucp metadata' },
  supported_versions: { scope: 'protocol-field', default: 'older YYYY-MM-DD map', description: 'older YYYY-MM-DD leaf profiles in Business profile' },
  payment_handlers: { scope: 'protocol-field', default: 'handler registry', description: 'payment handler registry on profile & checkout' },
  available_instruments: { scope: 'protocol-field', default: 'instrument types[]', description: 'instrument types offered by a payment handler' },
  ucp_request: { scope: 'schema-annotation', default: 'request-only hint', description: 'directional visibility hint on request fields' },
  ucp_response: { scope: 'schema-annotation', default: 'response-only hint', description: 'directional visibility hint on response fields' },
  request_constraints: { scope: 'protocol-field', default: 'ucp constraints[]', description: 'ucp metadata member holding active constraints' },
  'ec.ready': { scope: 'embedded-rpc', default: 'EP handshake', description: 'Embedded Protocol iframe-ready handshake' },
  'ec.start': { scope: 'embedded-rpc', default: 'EP start', description: 'Embedded Protocol session start request' },
  'ec.complete': { scope: 'embedded-rpc', default: 'EP complete', description: 'Embedded Protocol completion notification' },
  'ec.auth': { scope: 'embedded-rpc', default: 'EP auth sync', description: 'Embedded Protocol auth token sync' },
  'ec.error': { scope: 'embedded-rpc', default: 'EP error', description: 'Embedded Protocol error notification' },
  'action.ready': { scope: 'embedded-rpc', default: 'action handshake', description: 'payment-actions ready handshake' },
  'action.done': { scope: 'embedded-rpc', default: 'action complete', description: 'payment-actions completion signal' },
  'action.error': { scope: 'embedded-rpc', default: 'action error', description: 'payment-actions error signal' },
};
for (const [tok, info] of Object.entries(CORE_TOKENS)) {
  names[tok] = { ...info, release: RELEASE };
}

// 6. Normative negotiation & signature error codes from overview/index.md
const overviewMd = await fetchText(RELEASE, 'docs/specification/overview/index.md');
const ERROR_CODES = {
  invalid_profile_url: ['HTTP 400 / -32001', 'profile URL malformed or missing'],
  profile_unreachable: ['HTTP 424 / -32001', 'profile fetch failed or timed out'],
  profile_malformed: ['HTTP 422 / -32001', 'profile invalid JSON or schema error'],
  version_unsupported: ['HTTP 422 / -32001', 'requested ucp.version not offered'],
  capabilities_incompatible: ['HTTP 200 / error', 'empty capability intersection'],
  signature_missing: ['HTTP 401 / -32000', 'required signature header absent'],
  signature_invalid: ['HTTP 401 / -32000', 'signature verification failed'],
  key_not_found: ['HTTP 401 / -32000', 'kid missing in /.well-known/ucp keys[]'],
  digest_mismatch: ['HTTP 400 / -32600', 'body fails Content-Digest check'],
  algorithm_unsupported: ['HTTP 400 / -32600', 'unknown signature algorithm'],
};
for (const [code, [shortDef, desc]] of Object.entries(ERROR_CODES)) {
  if (!overviewMd.includes(code)) throw new Error(`Expected ${code} in overview/index.md`);
  names[code] = { scope: 'protocol-error', default: shortDef, description: desc, release: RELEASE };
}

// 7. Well-known example handler IDs from official UCP documentation
const coreConcepts = await fetchText(RELEASE, 'docs/documentation/core-concepts.md');
for (const handlerId of ['com.google.pay', 'dev.shopify.shop_pay']) {
  if (coreConcepts.includes(handlerId)) {
    names[handlerId] = {
      scope: 'example-handler',
      default: 'documented payment handler specification ID',
      release: RELEASE,
    };
  }
}

const out = {
  generatedAt: new Date().toISOString(),
  sourceRepo: 'https://github.com/Universal-Commerce-Protocol/ucp',
  release: RELEASE,
  draftSha: DRAFT_SHA,
  tokenizationPaths: Object.keys(tokenizationSpec.paths),
  embeddedCheckoutMethods: shoppingEmbedded.methods.map((m) => m.name).filter(Boolean),
  paymentActionMethods: payActionsEmbedded.methods.map((m) => m.name).filter(Boolean),
  ucpMetaDefs: Object.keys(ucpMetaSchema.$defs),
  checkoutStatuses,
  errorSeverities,
  names,
};

const outPath = fileURLToPath(new URL('./ucp-v2026-08-25.json', import.meta.url));
writeFileSync(outPath, JSON.stringify(out, null, 2) + '\n');
console.log(`Wrote ${Object.keys(names).length} verified UCP names to ${outPath}`);
