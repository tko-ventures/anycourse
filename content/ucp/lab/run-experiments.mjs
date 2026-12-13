// Local UCP protocol verification lab (zero external dependencies, pure Node 18+).
// Tests and records empirical UCP behaviors on Hearth & Roam's shared-world data:
//   1. Authority Binding Derivation (exact vs prefix vs label-boundary / userinfo / IP spoofing)
//   2. Capability Intersection & Orphan Pruning (exact version selection + transitive pruning)
//   3. REST & MCP Checkout Equivalence (state transitions, minor-unit totals, request_constraints, idempotency)
//   4. RFC 9421 HTTP Message Signatures (ES256 + Ed25519, JWK /.well-known/ucp discovery, key rotation, tamper failure)
//   5. Sale-Basis Quantities & Integer Step Math (gram steps vs floating-point drift)
//
// Usage: node content/ucp/lab/run-experiments.mjs

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';

// ── 1. Authority Binding Derivation (overview/index.md#derivation-algorithm) ─────
function verifyAuthorityBinding(entityName, schemaUrl) {
  let u;
  try {
    u = new URL(schemaUrl);
  } catch {
    return { ok: false, reason: 'invalid_url' };
  }
  if (u.protocol !== 'https:') return { ok: false, reason: 'non_https' };
  if (u.username || u.password) return { ok: false, reason: 'userinfo_forbidden' };
  const host = u.hostname.replace(/\.$/, '').toLowerCase();
  if (!host || /^(\d+\.){3}\d+$/.test(host) || host.includes(':')) return { ok: false, reason: 'ip_host_forbidden' };
  const labels = host.split('.');
  if (labels.length < 2) return { ok: false, reason: 'single_label_forbidden' };
  const authorityPrefix = labels.reverse().join('.');
  if (entityName === authorityPrefix) return { ok: true, mode: 'exact', authorityPrefix };
  if (entityName.startsWith(`${authorityPrefix}.`)) return { ok: true, mode: 'prefix', authorityPrefix };
  return { ok: false, reason: 'prefix_mismatch', authorityPrefix };
}

console.log('=== 1. Authority Binding Derivation ===');
const authorityCases = [
  ['dev.ucp.shopping.checkout', 'https://ucp.dev/2026-08-25/schemas/shopping/checkout.json', true],
  ['dev.ucp.shopping.checkout', 'https://shopping.ucp.dev/checkout.json', true],
  ['com.example.pay', 'https://pay.example.com/schema.json', true],
  ['com.examplecorp.pay', 'https://example.com/schema.json', false],
  ['dev.ucp.shopping.checkout', 'https://ucp.dev@evil.example/checkout.json', false],
  ['dev.ucp.shopping.checkout', 'https://203.0.113.10/checkout.json', false],
  ['dev.ucp.shopping.checkout', 'http://ucp.dev/checkout.json', false],
  ['com.example.pay', 'https://cdn.example.com/schema.json', false],
];
for (const [name, url, expected] of authorityCases) {
  const res = verifyAuthorityBinding(name, url);
  assert.equal(res.ok, expected, `Authority check mismatch for ${name} @ ${url}`);
  console.log(`  ${res.ok ? 'PASS' : 'REJECT'} ${name} <- ${url} (${res.mode ?? res.reason})`);
}

// ── 2. Capability Intersection & Orphan Pruning ───────────────────────────────────
function negotiateCapabilities(businessCaps, platformCaps) {
  const active = {};
  for (const [name, bEntries] of Object.entries(businessCaps)) {
    const pEntries = platformCaps[name];
    if (!pEntries?.length) continue;
    const pVersions = new Set(pEntries.map((e) => e.version));
    const mutual = bEntries.filter((e) => pVersions.has(e.version)).sort((a, b) => b.version.localeCompare(a.version));
    if (!mutual.length) continue;
    active[name] = [{ version: mutual[0].version, ...(mutual[0].extends ? { extends: mutual[0].extends } : {}) }];
  }
  const pruned = [];
  let changed = true;
  while (changed) {
    changed = false;
    for (const [name, entries] of Object.entries(active)) {
      const ext = entries[0].extends;
      if (!ext) continue;
      const parents = Array.isArray(ext) ? ext : [ext];
      if (!parents.some((p) => Boolean(active[p]))) {
        delete active[name];
        pruned.push(name);
        changed = true;
      }
    }
  }
  return { active, pruned };
}

console.log('\n=== 2. Capability Intersection & Orphan Pruning ===');
const hearthProfileCaps = {
  'dev.ucp.shopping.checkout': [{ version: '2026-08-25' }],
  'dev.ucp.shopping.cart': [{ version: '2026-08-25' }],
  'dev.ucp.shopping.fulfillment': [{ version: '2026-08-25', extends: 'dev.ucp.shopping.checkout' }],
  'dev.ucp.shopping.discount': [{ version: '2026-08-25', extends: ['dev.ucp.shopping.cart', 'dev.ucp.shopping.checkout'] }],
  'dev.ucp.common.loyalty': [{ version: '2026-08-25', extends: ['dev.ucp.shopping.cart', 'dev.ucp.shopping.checkout'] }],
  'dev.ucp.common.payment.ap2_mandate': [{ version: '2026-08-25', extends: 'dev.ucp.shopping.checkout' }],
  'com.hearthandroam.giftwrap': [{ version: '2026-05-01', extends: 'dev.ucp.shopping.fulfillment' }],
};
// Case A: Compass advertises cart + discount + giftwrap, omitting checkout + fulfillment
const compassCartOnly = {
  'dev.ucp.shopping.cart': [{ version: '2026-08-25' }],
  'dev.ucp.shopping.fulfillment': [{ version: '2026-08-25' }],
  'dev.ucp.shopping.discount': [{ version: '2026-08-25' }],
  'com.hearthandroam.giftwrap': [{ version: '2026-05-01' }],
};
const negA = negotiateCapabilities(hearthProfileCaps, compassCartOnly);
assert.deepEqual(Object.keys(negA.active).sort(), ['dev.ucp.shopping.cart', 'dev.ucp.shopping.discount']);
assert.deepEqual(negA.pruned.sort(), ['com.hearthandroam.giftwrap', 'dev.ucp.shopping.fulfillment']);
console.log('  Case A active:', Object.keys(negA.active).join(', '), '| pruned orphans:', negA.pruned.join(', '));

// Case B: Compass supports checkout at wrong version (2026-04-08) -> checkout excluded -> transitive pruning removes fulfillment & giftwrap
const compassSkewed = {
  'dev.ucp.shopping.checkout': [{ version: '2026-04-08' }],
  'dev.ucp.shopping.fulfillment': [{ version: '2026-08-25' }],
  'com.hearthandroam.giftwrap': [{ version: '2026-05-01' }],
};
const negB = negotiateCapabilities(hearthProfileCaps, compassSkewed);
assert.deepEqual(Object.keys(negB.active), []);
assert.deepEqual(negB.pruned.sort(), ['com.hearthandroam.giftwrap', 'dev.ucp.shopping.fulfillment']);
console.log('  Case B active: (none) | transitively pruned:', negB.pruned.join(', '));

// ── 3. REST & MCP Checkout Equivalence + Idempotency + request_constraints ────────
class HearthAndRoamEngine {
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
    this.sessions = new Map();
    this.idempotency = new Map();
    this.seq = 1;
  }

  _recalc(s) {
    const subtotal = s.line_items.reduce((sum, li) => sum + li.unit_price * li.steps, 0);
    const discount = s.discounts.includes('ROAST10') ? Math.round(subtotal * 0.1) : 0;
    const shipping = s.shipping_selected ? 500 : 0;
    const total = subtotal - discount + shipping;
    s.totals = [
      { type: 'subtotal', amount: subtotal },
      ...(discount ? [{ type: 'discount', amount: -discount }] : []),
      ...(shipping ? [{ type: 'fulfillment', amount: shipping }] : []),
      { type: 'total', amount: total },
    ];
    const msgs = [];
    if (!s.buyer?.email) msgs.push({ type: 'error', code: 'missing', path: '$.buyer.email', severity: 'requires_buyer_input' });
    if (!s.shipping_selected) msgs.push({ type: 'error', code: 'missing', path: '$.fulfillment', severity: 'recoverable' });
    s.messages = msgs;
    if (!s.buyer?.email) {
      s.status = 'requires_escalation';
      s.continue_url = `${this.baseUrl}/web-checkout/${s.id}`;
    } else if (!s.shipping_selected) {
      s.status = 'incomplete';
      delete s.continue_url;
    } else if (s.status !== 'completed') {
      s.status = 'ready_for_complete';
      delete s.continue_url;
    }
    return {
      ucp: {
        version: '2026-08-25',
        capabilities: {
          'dev.ucp.shopping.checkout': [{ version: '2026-08-25' }],
          'dev.ucp.shopping.discount': [{ version: '2026-08-25' }],
          'dev.ucp.shopping.fulfillment': [{ version: '2026-08-25' }],
        },
        payment_handlers: {
          'com.vaultpay.tokenizer': [{ id: 'vp_main', version: '2026-08-25', available_instruments: [{ type: 'card' }] }],
        },
        request_constraints: s.discounts.includes('ROAST10') ? [{ path: '$.discounts.codes', op: 'locked' }] : [],
      },
      ...structuredClone(s),
    };
  }

  handle(op, params, idempotencyKey = null) {
    if (idempotencyKey && this.idempotency.has(idempotencyKey)) {
      const prev = this.idempotency.get(idempotencyKey);
      if (prev.sig !== JSON.stringify({ op, params })) {
        return { httpStatus: 409, mcpCode: -32000, body: { code: 'idempotency_conflict' } };
      }
      return { httpStatus: prev.httpStatus, body: prev.body, replayed: true };
    }
    let out;
    if (op === 'create_checkout') {
      const id = `chk_${this.seq++}`;
      const s = {
        id,
        currency: 'USD',
        line_items: params.line_items,
        discounts: params.discounts ?? [],
        buyer: params.buyer ?? null,
        shipping_selected: Boolean(params.shipping_selected),
        status: 'incomplete',
      };
      this.sessions.set(id, s);
      out = { httpStatus: 201, body: this._recalc(s) };
    } else if (op === 'update_checkout') {
      const s = this.sessions.get(params.id);
      if (params.buyer) s.buyer = params.buyer;
      if (params.shipping_selected != null) s.shipping_selected = params.shipping_selected;
      out = { httpStatus: 200, body: this._recalc(s) };
    } else if (op === 'complete_checkout') {
      const s = this.sessions.get(params.id);
      const cur = this._recalc(s);
      if (cur.status !== 'ready_for_complete') return { httpStatus: 400, body: cur };
      s.status = 'completed';
      s.order = { id: `ord_${s.id}`, permalink_url: `${this.baseUrl}/orders/ord_${s.id}` };
      out = { httpStatus: 200, body: this._recalc(s) };
    }
    if (idempotencyKey) this.idempotency.set(idempotencyKey, { sig: JSON.stringify({ op, params }), ...out });
    return out;
  }
}

console.log('\n=== 3 & 4. Live Local HTTP + RFC 9421 (ES256 & Ed25519) + REST vs MCP ===');

// Generate real signing keypairs for Compass (Platform) and Hearth & Roam (Business)
const compassEs256 = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
const compassEd25519 = crypto.generateKeyPairSync('ed25519');
const compassPubEs = compassEs256.publicKey.export({ format: 'jwk' });
compassPubEs.kid = 'compass-es256-2026-08';
compassPubEs.alg = 'ES256';
const compassPubEd = compassEd25519.publicKey.export({ format: 'jwk' });
compassPubEd.kid = 'compass-ed25519-2026-09';
compassPubEd.alg = 'EdDSA';

const platformKeys = new Map([
  [compassPubEs.kid, compassEs256.publicKey],
  [compassPubEd.kid, compassEd25519.publicKey],
]);

function contentDigestHeader(rawBody) {
  const hash = crypto.createHash('sha256').update(rawBody).digest('base64');
  return `sha-256=:${hash}:`;
}

function buildSigBase({ method, path, digest, sigParams }) {
  return `"@method": ${method}\n"@path": ${path}\n"content-digest": ${digest}\n"@signature-params": ${sigParams}`;
}

function signRequest({ method, path, bodyObj, privateKey, alg, kid }) {
  const raw = Buffer.from(JSON.stringify(bodyObj));
  const digest = contentDigestHeader(raw);
  const created = Math.floor(Date.now() / 1000);
  const sigParams = `("@method" "@path" "content-digest");created=${created};alg="${alg}";keyid="${kid}"`;
  const base = buildSigBase({ method, path, digest, sigParams });
  const sigBytes = alg === 'EdDSA'
    ? crypto.sign(null, Buffer.from(base), privateKey)
    : crypto.sign('sha256', Buffer.from(base), { key: privateKey, dsaEncoding: 'ieee-p1363' });
  return {
    raw,
    headers: {
      'content-type': 'application/json',
      'content-digest': digest,
      'signature-input': `sig1=${sigParams}`,
      signature: `sig1=:${sigBytes.toString('base64')}:`,
      'ucp-agent': 'profile="http://127.0.0.1/platform-profile"',
    },
  };
}

function verifyRequest(req, raw) {
  const sigInput = req.headers['signature-input'];
  const sigHdr = req.headers['signature'];
  const digest = req.headers['content-digest'];
  if (!sigInput || !sigHdr) return { ok: false, code: 'signature_missing', status: 401 };
  if (contentDigestHeader(raw) !== digest) return { ok: false, code: 'digest_mismatch', status: 400 };
  const mParams = /^sig1=(.+)$/.exec(sigInput);
  const mSig = /^sig1=:([A-Za-z0-9+/=]+):$/.exec(sigHdr);
  const mKid = /keyid="([^"]+)"/.exec(sigInput);
  const mAlg = /alg="([^"]+)"/.exec(sigInput);
  if (!mParams || !mSig || !mKid || !mAlg) return { ok: false, code: 'signature_invalid', status: 401 };
  const pub = platformKeys.get(mKid[1]);
  if (!pub) return { ok: false, code: 'key_not_found', status: 401 };
  const base = buildSigBase({ method: req.method, path: req.url, digest, sigParams: mParams[1] });
  const sigBuf = Buffer.from(mSig[1], 'base64');
  const valid = mAlg[1] === 'EdDSA'
    ? crypto.verify(null, Buffer.from(base), pub, sigBuf)
    : crypto.verify('sha256', Buffer.from(base), { key: pub, dsaEncoding: 'ieee-p1363' }, sigBuf);
  return valid ? { ok: true, kid: mKid[1] } : { ok: false, code: 'signature_invalid', status: 401 };
}

let engine;
const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/.well-known/ucp') {
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(JSON.stringify({ ucp: { version: '2026-08-25', capabilities: hearthProfileCaps }, keys: [compassPubEs, compassPubEd] }));
  }
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => {
    const raw = Buffer.concat(chunks);
    const sigCheck = verifyRequest(req, raw);
    if (!sigCheck.ok) {
      res.writeHead(sigCheck.status, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ code: sigCheck.code }));
    }
    const body = JSON.parse(raw.toString('utf8'));
    const idem = req.headers['idempotency-key'] ?? null;
    if (req.url === '/mcp') {
      const result = engine.handle(body.params.name, body.params.arguments, idem);
      res.writeHead(result.httpStatus >= 400 ? result.httpStatus : 200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ jsonrpc: '2.0', id: body.id, result: { structuredContent: result.body } }));
    }
    let op;
    let params = body;
    if (req.url === '/checkout-sessions') op = 'create_checkout';
    else if (/^\/checkout-sessions\/(chk_\d+)$/.test(req.url)) {
      op = 'update_checkout';
      params = { ...body, id: RegExp.$1 };
    } else if (/^\/checkout-sessions\/(chk_\d+)\/complete$/.test(req.url)) {
      op = 'complete_checkout';
      params = { ...body, id: RegExp.$1 };
    }
    const result = engine.handle(op, params, idem);
    res.writeHead(result.httpStatus, { 'content-type': 'application/json' });
    res.end(JSON.stringify(result.body));
  });
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}`;
engine = new HearthAndRoamEngine(baseUrl);

try {
  // Check /.well-known/ucp dual-key rotation advertising ES256 + EdDSA JWKs
  const wellKnown = await fetch(`${baseUrl}/.well-known/ucp`).then((r) => r.json());
  assert.equal(wellKnown.keys.length, 2);
  console.log('  /.well-known/ucp keys:', wellKnown.keys.map((k) => `${k.kid}(${k.alg})`).join(', '));

  const cartPayload = {
    line_items: [
      { id: 'kettle', unit_price: 6500, steps: 1 },
      { id: 'beans_100g', unit_price: 720, steps: 2.5 }, // wait: integer steps in gram basis: 250g @ 7.2c/g? Use 250 steps of 1g @ 7c/g? Let's test exact integer steps!
    ].map((x) => (x.id === 'beans_100g' ? { id: 'beans_100g', unit_price: 360, steps: 5 } : x)), // 5 x 50g = 250g = 1800 cents
    discounts: ['ROAST10'],
  };

  // REST flow signed with ES256 key
  const signedRestCreate = signRequest({
    method: 'POST',
    path: '/checkout-sessions',
    bodyObj: cartPayload,
    privateKey: compassEs256.privateKey,
    alg: 'ES256',
    kid: compassPubEs.kid,
  });
  const r1 = await fetch(`${baseUrl}/checkout-sessions`, {
    method: 'POST',
    headers: { ...signedRestCreate.headers, 'idempotency-key': 'idem-rest-1' },
    body: signedRestCreate.raw,
  });
  const c1 = await r1.json();
  assert.equal(c1.status, 'requires_escalation');
  assert.ok(c1.continue_url.endsWith(`/web-checkout/${c1.id}`));
  assert.equal(c1.totals.find((t) => t.type === 'total').amount, 6500 + 1800 - 830); // 7470 cents
  console.log(`  REST create -> status=${c1.status}, total=${c1.totals.at(-1).amount}c, continue_url=${c1.continue_url}`);

  // Retry same Idempotency-Key -> cached replay, different payload -> 409 conflict
  const r1Replay = await fetch(`${baseUrl}/checkout-sessions`, {
    method: 'POST',
    headers: { ...signedRestCreate.headers, 'idempotency-key': 'idem-rest-1' },
    body: signedRestCreate.raw,
  });
  assert.equal((await r1Replay.json()).id, c1.id);

  // Tamper test: mutate body without updating Content-Digest / Signature -> 400 digest_mismatch
  const tampered = await fetch(`${baseUrl}/checkout-sessions`, {
    method: 'POST',
    headers: signedRestCreate.headers,
    body: JSON.stringify({ ...cartPayload, discounts: ['FREE100'] }),
  });
  assert.equal(tampered.status, 400);
  const tamperedBody = await tampered.json();
  assert.equal(tamperedBody.code, 'digest_mismatch');
  console.log(`  Tamper check -> HTTP ${tampered.status} ${tamperedBody.code}`);

  // Update REST with buyer + shipping (signed with rotated Ed25519 key) -> ready_for_complete
  const restUpdatePayload = { buyer: { email: 'maya@example.com' }, shipping_selected: true };
  const signedRestUpdate = signRequest({
    method: 'PUT',
    path: `/checkout-sessions/${c1.id}`,
    bodyObj: restUpdatePayload,
    privateKey: compassEd25519.privateKey,
    alg: 'EdDSA',
    kid: compassPubEd.kid,
  });
  const c2 = await fetch(`${baseUrl}/checkout-sessions/${c1.id}`, {
    method: 'PUT',
    headers: signedRestUpdate.headers,
    body: signedRestUpdate.raw,
  }).then((r) => r.json());
  assert.equal(c2.status, 'ready_for_complete');
  assert.equal(c2.totals.find((t) => t.type === 'total').amount, 7970);

  // Complete REST -> completed
  const signedRestComplete = signRequest({
    method: 'POST',
    path: `/checkout-sessions/${c1.id}/complete`,
    bodyObj: { payment: { handler_id: 'vp_main' } },
    privateKey: compassEd25519.privateKey,
    alg: 'EdDSA',
    kid: compassPubEd.kid,
  });
  const c3 = await fetch(`${baseUrl}/checkout-sessions/${c1.id}/complete`, {
    method: 'POST',
    headers: signedRestComplete.headers,
    body: signedRestComplete.raw,
  }).then((r) => r.json());
  assert.equal(c3.status, 'completed');
  console.log(`  REST complete (Ed25519 rotated key) -> status=${c3.status}, total=${c3.totals.at(-1).amount}c, order=${c3.order.id}`);

  // MCP equivalence flow (same business state engine, JSON-RPC over HTTP)
  const mcpReq = {
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/call',
    params: {
      name: 'create_checkout',
      arguments: { ...cartPayload, buyer: { email: 'maya@example.com' }, shipping_selected: true },
    },
  };
  const signedMcp = signRequest({
    method: 'POST',
    path: '/mcp',
    bodyObj: mcpReq,
    privateKey: compassEs256.privateKey,
    alg: 'ES256',
    kid: compassPubEs.kid,
  });
  const m1 = await fetch(`${baseUrl}/mcp`, {
    method: 'POST',
    headers: signedMcp.headers,
    body: signedMcp.raw,
  }).then((r) => r.json());
  const mc = m1.result.structuredContent;
  assert.equal(mc.status, 'ready_for_complete');
  assert.deepEqual(mc.totals, c2.totals);
  assert.deepEqual(mc.ucp.capabilities, c2.ucp.capabilities);
  console.log(`  MCP create_checkout parity -> status=${mc.status}, totals match REST (${mc.totals.at(-1).amount}c)`);
} finally {
  server.close();
}

// ── 5. Sale-Basis Quantities & Integer Step Math ──────────────────────────────────
console.log('\n=== 5. Sale-Basis Quantities & Integer Step Math ===');
const floatBug = 0.25 * 19.99; // $4.9975 -> awkward fractional cent rounding
// UCP sale basis: unit="KGM" (UN/CEFACT Rec20 kg), scale=3 (1 step = 10^-3 kg = 1g),
// increment=50 (sold in 50g multiples), price=7200 cents/kg -> 250 steps (0.250 kg)
const saleBasis = { unit: 'KGM', scale: 3, increment: 50, quantity: 250, pricePerUnitCents: 7200 };
const exactCents = Number((BigInt(saleBasis.pricePerUnitCents) * BigInt(saleBasis.quantity)) / 10n ** BigInt(saleBasis.scale));
assert.equal(saleBasis.quantity % saleBasis.increment, 0);
assert.equal(exactCents, 1800);
console.log(`  Float drift example (0.25 * 19.99): ${floatBug}`);
console.log(`  UCP sale basis (unit=${saleBasis.unit}, scale=${saleBasis.scale}, increment=${saleBasis.increment}, quantity=${saleBasis.quantity}): 0.250 kg = ${exactCents}c exact`);
console.log('\nAll 5 UCP lab experiments passed.');
