import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Cast: Maya (Shopper), Compass (Platform), VaultPay (Credential Provider),
// Hearth & Roam (Business / MoR), and ClearSettle (PSP / Acquirer).
const maya = (o = {}) =>
  box(92, 84, 'Maya', { icon: 'user', tone: 'slate', sub: '$83 · card 4242', ...o });

const compass = (o = {}) =>
  box(92, 214, 'Compass', { icon: 'globe', tone: 'blue', sub: 'Platform', ...o });

const vaultpay = (o = {}) =>
  box(92, 356, 'VaultPay', { icon: 'key', tone: 'violet', sub: 'CP · holds PAN', ...o });

const hearth = (o = {}) =>
  box(708, 214, 'Hearth & Roam', { icon: 'cart', tone: 'orange', sub: 'Business · MoR', ...o });

const clearsettle = (o = {}) =>
  box(708, 356, 'ClearSettle', { icon: 'bank', tone: 'green', sub: 'PSP · acquirer', ...o });

const recapScene = scene(
  {
    maya: maya({ sub: '$83 authorized' }),
    compass: compass({ tags: [tag('no raw PAN', 'green')] }),
    vaultpay: vaultpay({ sub: 'CP · binding + TTL' }),
    tokenHub: box(400, 214, 'Bound Token Layer', {
      icon: 'shield',
      tone: 'violet',
      sub: 'binding + identity + split creds',
      tags: [tag('Processor | Platform | Enc', 'teal')],
    }),
    hearth: hearth({ sub: 'Business · MoR' }),
    clearsettle: clearsettle({ sub: 'PSP · PCI boundary' }),
    recapPanel: panel(400, 428, 'Tokenization checklist', [
      '+ binding: type + opaque id',
      '+ identity + caller auth verified',
      '+ split creds: pan | net | token',
      '+ 3 archetypes: 2-3 hops, low PCI',
    ]),
  },
  {
    ask: link('maya', 'compass', { label: 'pay $83', fromSide: 'b', toSide: 't', tone: 'slate' }),
    mint: link('vaultpay', 'compass', { label: 'token / enc', fromSide: 't', toSide: 'b', tone: 'violet' }),
    subHub: link('compass', 'tokenHub', { label: 'chk_91 bound', tone: 'orange' }),
    toBiz: link('tokenHub', 'hearth', { label: 'POST /complete', tone: 'orange' }),
    settle: link('hearth', 'clearsettle', { label: 'charge $83', fromSide: 'b', toSide: 't', tone: 'green' }),
    detok: link('clearsettle', 'vaultpay', {
      label: '/detokenize (if Platform)',
      fromSide: 'l',
      toSide: 'r',
      style: 'dashed',
      heads: 'both',
      tone: 'amber',
    }),
  },
  [
    { path: ['ask'], kind: 'ucp', rate: 0.7 },
    { path: ['mint', 'subHub', 'toBiz'], kind: 'token', rate: 0.9 },
    { path: ['settle'], kind: 'ucp', rate: 0.7 },
    { path: ['detok'], kind: 'sig', bounce: true, back: 'token', rate: 0.6 },
  ],
);

export default {
  id: 'tokenization-archetypes',
  title: 'Tokenization & The Three Handler Archetypes',
  summary: 'How UCP binds payment tokens to checkouts and compares Processor, Platform, and Encrypted handlers.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'panExp', label: 'PAN exposures', better: 'lower' },
    { key: 'hops', label: 'Token hops' },
    { key: 'bound', label: 'Binding match' },
    { key: 'ok', label: 'Auth outcome' },
  ],
  legend: ['token', 'ucp', 'sig', 'fail'],
  goals: [
    { text: 'Why unbound reusable tokens create cross-merchant replay risks', step: 2 },
    { text: 'How POST /tokenize binds tokens to polymorphic resources and identity', step: 3 },
    { text: 'How split credentials isolate raw PANs from network and checkout tokens', step: 4 },
    { text: 'How POST /detokenize verifies binding, identity, and caller authority', step: 5 },
    { text: 'How Processor, Platform, and Encrypted handlers trade hops, UX, and key ops', step: 10 },
  ],
  quiz: [
    {
      q: 'Compass tokenizes Maya’s card for Hearth & Roam’s checkout <code>chk_91</code> (<code>binding.type: "dev.ucp.shopping.checkout"</code>, <code>identity: "merchant_hr"</code>). An attacker steals the token and calls <code>POST /detokenize</code> with a valid ClearSettle key, <code>binding.id: "chk_91"</code>, and <code>identity: "merchant_evil"</code>. What must the tokenizer do?',
      options: [
        'Return the PAN because binding.type and binding.id match chk_91 exactly',
        'Reject the request because both binding and authorized participant identity must match',
        'Issue a fresh token automatically and log a warning for Hearth & Roam',
        'Accept the request if ClearSettle adds a matching Content-Digest header',
      ],
      answer: 1,
      why: 'UCP tokenizers enforce both resource binding (exact <code>type</code> and <code>id</code>) and participant authorization. Even with valid caller auth and matching <code>chk_91</code>, a mismatched <code>identity</code> or unauthorized caller fails verification and blocks replay.',
    },
    {
      q: 'Maya pays Compass using a wallet network token verified with a discrete transaction <code>cryptogram</code>, and later books a partner lodging stay (Draft <code>dev.ucp.lodging.booking</code>) through the same tokenizer. Which statement holds under UCP <code>v2026-08-25</code>?',
      options: [
        'Send pan_credential at checkout directly and upgrade the tokenizer allowlist for lodging',
        'Convert the network token into card_credential because binding only supports shopping checkouts',
        'Omit binding on lodging bookings until the tokenizer adds a lodging-specific schema parser',
        'Use network_token_credential (with cryptogram) and pass lodging binding without tokenizer changes',
      ],
      answer: 3,
      why: 'A token with a discrete <code>cryptogram</code> uses <code>network_token_credential</code> (not deprecated <code>card_credential</code> or <code>pan_credential</code>, which is forbidden at checkout). Tokenizers also compare <code>binding.type</code> and opaque <code>binding.id</code> without rejecting unrecognized capability names.',
    },
    {
      q: 'Hearth & Roam wants Maya’s saved VaultPay wallet checkout with zero PCI-DSS card handling on its own servers and no public encryption keys to rotate. Which handler pattern fits best?',
      options: [
        'Platform Tokenizer where Hearth & Roam forwards VaultPay tokens to ClearSettle for /detokenize',
        'Encrypted Credential where Hearth & Roam decrypts PanCredential payloads on its web app',
        'Processor Tokenizer hosted directly on Hearth & Roam’s own internal checkout database',
        'Submitting raw pan_credential inside POST /checkout-sessions/chk_91/complete',
      ],
      answer: 0,
      why: 'With a Platform Tokenizer, VaultPay issues bound tokens for saved wallet cards and ClearSettle calls <code>POST /detokenize</code> using bilateral credentials, keeping raw credentials off Hearth & Roam’s servers without merchant-managed decryption keys.',
    },
    {
      q: 'ClearSettle enables an Encrypted Credential handler to eliminate the synchronous <code>POST /detokenize</code> hop at charge time. What operational duty and replay safeguard become mandatory?',
      options: [
        'Compass must embed Maya’s raw CVC outside the ciphertext so Hearth & Roam can verify brands',
        'VaultPay must call POST /tokenize on ClearSettle first so ClearSettle can look up the key',
        'ClearSettle must decrypt with PCI compliance, verify embedded binding, and overlap key_id rotations',
        'Hearth & Roam must echo encrypted_data back in the checkout response for audit logging',
      ],
      answer: 2,
      why: 'Encrypted Credential handlers avoid live <code>/detokenize</code> round-trips, but whichever party decrypts raw credentials must maintain PCI-DSS compliance, verify the encrypted <code>binding</code> against <code>chk_91</code>, and overlap old/new keys during rotation.',
    },
  ],
  steps: [
    {
      short: 'Ready chk_91',
      chapter: 'setup',
      title: 'Checkout chk_91 is ready for an $83 payment instrument',
      body: [
        'Maya’s Hearth & Roam checkout session <code>chk_91</code> reaches <code>ready_for_complete</code> at <code>8300</code> cents (<code>$83</code>).',
        'Hearth & Roam advertises card Payment Handlers in <code>payment_handlers</code> and <code>available_instruments</code> under its Trust Triangle with ClearSettle and VaultPay.',
        'To preserve PCI-DSS isolation, Compass must submit a checkout credential without ever storing or seeing Maya’s raw funding account number (FPAN).',
      ],
      callout: {
        kind: 'insight',
        text: 'Payment Handlers separate credential acquisition from checkout: Compass never submits a raw FPAN in <code>POST /complete</code>.',
      },
      metrics: { panExp: 0, hops: 0, bound: 'none', ok: 'awaiting' },
      scene: scene(
        {
          maya: maya(),
          compass: compass({ tags: [tag('no raw PAN', 'green')] }),
          vaultpay: vaultpay(),
          chkHub: box(400, 214, 'Checkout chk_91', {
            icon: 'file',
            tone: 'orange',
            sub: 'ready_for_complete',
            tags: [tag('$83 / 8300¢', 'orange'), tag('needs credential', 'amber')],
          }),
          hearth: hearth({ sub: 'MoR · 2 handlers' }),
          clearsettle: clearsettle(),
          setupPanel: panel(400, 428, 'chk_91 checkout state', [
            '+ status: "ready_for_complete"',
            '+ total: 8300c ($83.00)',
            '> payment_handlers: card',
            '! raw PAN stays off Compass',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'pay $83', fromSide: 'b', toSide: 't', tone: 'slate' }),
          holdPan: link('vaultpay', 'compass', { label: 'card on file', fromSide: 't', toSide: 'b', style: 'dashed', tone: 'violet' }),
          toChk: link('compass', 'chkHub', { label: 'POST /complete?', style: 'dashed', tone: 'blue' }),
          toBiz: link('chkHub', 'hearth', { label: 'chk_91', tone: 'orange' }),
          toPsp: link('hearth', 'clearsettle', { label: 'settle', fromSide: 'b', toSide: 't', style: 'dashed', tone: 'green' }),
        },
        [{ path: ['ask', 'toChk', 'toBiz'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.75 }],
      ),
    },
    {
      short: 'Static token',
      chapter: 'problem',
      title: 'Unbound reusable tokens let attackers replay across shops',
      body: [
        'Suppose VaultPay swaps Maya’s card for a static, reusable token <code>tok_static_77</code> with no checkout scope and no merchant restriction.',
        'If an attacker leaks <code>tok_static_77</code> from logs or a rogue plug-in, nothing ties it to <code>chk_91</code> or Hearth & Roam.',
        'The rogue shop <code>evilshop.example</code> replays <code>tok_static_77</code> on a <code>$400</code> checkout, and ClearSettle clears the fraudulent charge.',
      ],
      callout: {
        kind: 'warn',
        text: 'Replacing a PAN with a static string only moves the secret. Without resource scope and single-use expiry, stolen tokens replay anywhere.',
      },
      changes: [
        '+ tok_static_77 & evilshop.example',
        '+ Unbound token replay risk panel',
        '− Checkout chk_91 & chk_91 checkout state panel',
        '~ Token hops 0 → 2',
        '~ Binding match none → unbound',
        '~ Auth outcome awaiting → replay risk',
      ],
      metrics: {
        panExp: 0,
        hops: 2,
        bound: { v: 'unbound', tone: 'bad' },
        ok: { v: 'replay risk', tone: 'bad' },
      },
      scene: scene(
        {
          maya: maya(),
          compass: compass({ sub: 'sends static tok' }),
          vaultpay: vaultpay({ sub: 'static · no TTL', tags: [tag('unbound!', 'red')] }),
          staticTok: box(320, 214, 'tok_static_77', {
            icon: 'alert',
            tone: 'red',
            state: 'hot',
            sub: 'reusable · no scope',
            tags: [tag('no binding', 'red'), tag('no TTL', 'red')],
          }),
          evilShop: box(490, 78, 'evilshop.example', {
            icon: 'alert',
            tone: 'red',
            state: 'hot',
            sub: 'rogue merchant',
            tags: [tag('replays $400', 'red')],
          }),
          hearth: hearth({ sub: 'expects $83' }),
          clearsettle: clearsettle({ sub: 'honors any shop', tags: [tag('no scope check', 'amber')] }),
          replayPanel: panel(400, 428, 'Unbound token replay risk', [
            '! token: "tok_static_77"',
            '! binding: none (any checkout)',
            '! identity: none (any shop)',
            '! evilshop replays for $400',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'pay $83', fromSide: 'b', toSide: 't', tone: 'slate' }),
          getStatic: link('vaultpay', 'compass', { label: 'tok_static_77', fromSide: 't', toSide: 'b', tone: 'violet' }),
          sendStatic: link('compass', 'staticTok', { label: 'chk_91', tone: 'orange' }),
          toHearth: link('staticTok', 'hearth', { label: '$83', tone: 'orange' }),
          stolen: link('staticTok', 'evilShop', { label: 'leaked!', fromSide: 't', toSide: 'l', style: 'fail' }),
          evilCharge: link('evilShop', 'clearsettle', { label: 'replay $400', fromSide: 'b', toSide: 'l', labelAt: 0.38, style: 'fail' }),
        },
        [
          { path: ['getStatic', 'sendStatic', 'toHearth'], kind: 'token', rate: 0.75 },
          { path: ['stolen', 'evilCharge'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: '/tokenize',
      chapter: 'solution',
      title: 'POST /tokenize binds tokens to resource and identity',
      body: [
        'UCP defeats replay via <span class="term">token binding</span>: locking each issued token to one target capability resource and one recipient participant at creation.',
        '<code>POST /tokenize</code> takes <code>credential</code>, polymorphic <code>binding</code> (<code>type</code> plus opaque <code>id</code>), and <code>identity</code> (<code>access_token</code> for Hearth &amp; Roam when an agent calls).',
        'Polymorphic <code>binding</code> accepts <code>dev.ucp.shopping.checkout</code>, <code>dev.ucp.shopping.cart</code>, or Draft <code>dev.ucp.lodging.booking</code> without tokenizer changes. Calling external <code>/tokenize</code> sends the raw PAN once over TLS (<code>1</code> PAN exposure) for a single-use, 15-minute token.',
      ],
      callout: {
        kind: 'tip',
        text: 'Per <code>tokenization.md</code>, tokens need at least 128 bits of random entropy, non-reversible storage, and short TTLs (typically 5–30 minutes).',
      },
      changes: [
        '+ POST /tokenize box & POST /tokenize fields panel',
        '− tok_static_77 & Unbound token replay risk panel',
        '~ evilshop.example replay blocked',
        '~ PAN exposures 0 → 1',
        '~ Binding match unbound → chk_91 + biz',
        '~ Auth outcome replay risk → replay blocked',
      ],
      metrics: {
        panExp: { v: 1, tone: 'none' },
        hops: 2,
        bound: { v: 'chk_91 + biz', tone: 'good' },
        ok: { v: 'replay blocked', tone: 'good' },
      },
      scene: scene(
        {
          maya: maya(),
          compass: compass({ sub: 'binds chk_91' }),
          vaultpay: vaultpay({ sub: 'sends PAN once' }),
          tokenizeApi: box(320, 214, 'POST /tokenize', {
            icon: 'lock',
            tone: 'violet',
            sub: 'binding + identity',
            tags: [tag('single-use · 15m TTL', 'green'), tag('>= 128-bit random', 'teal')],
          }),
          evilShop: box(495, 78, 'evilshop.example', {
            icon: 'alert',
            tone: 'red',
            state: 'down',
            sub: 'wrong binding / id',
            tags: [tag('replay blocked', 'red')],
          }),
          hearth: hearth({ sub: 'id: merchant_hr' }),
          clearsettle: clearsettle({ sub: 'checks scope' }),
          bindPanel: panel(400, 428, 'POST /tokenize fields', [
            '+ binding: { type, id: "chk_91" }',
            '+ type: checkout | cart | lodging',
            '+ identity: { access_token }',
            '+ single-use · 15m TTL · 128b',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'pay $83', fromSide: 'b', toSide: 't', tone: 'slate' }),
          panOnce: link('vaultpay', 'tokenizeApi', { label: 'PAN + binding', fromSide: 'r', toSide: 'b', tone: 'violet', bounce: true, back: 'token' }),
          tokChk: link('compass', 'tokenizeApi', { label: 'chk_91 + id', tone: 'blue' }),
          boundPass: link('tokenizeApi', 'hearth', { label: 'bound token', tone: 'orange' }),
          blockedReplay: link('evilShop', 'clearsettle', { label: '403 blocked', fromSide: 'b', toSide: 'l', labelAt: 0.4, style: 'fail' }),
        },
        [
          { path: ['panOnce'], kind: 'token', bounce: true, back: 'token', rate: 0.75 },
          { path: ['tokChk', 'boundPass'], pattern: ['ucp', 'token'], rate: 0.8 },
          { path: ['blockedReplay'], kind: 'fail', rate: 0.65 },
        ],
      ),
    },
    {
      short: 'Split creds',
      chapter: 'technique',
      title: 'Split credentials isolate raw PANs from network and checkout tokens',
      body: [
        'In <code>v2026-08-25</code>, UCP replaces deprecated <code>card_credential</code> with split source types selected by wire shape rather than provenance.',
        '<code>pan_credential</code> (<code>type: "pan"</code>, FPAN and optional <code>cvc</code>) MUST NOT enter checkout and requires PCI-DSS on both endpoints.',
        '<code>network_token_credential</code> (<code>type: "network_token"</code>, wallet token plus discrete <code>cryptogram</code>) eliminates raw FPANs: handlers may tokenize it or accept it directly alongside <code>token_credential</code> (<code>ucp_response: "omit"</code>).',
      ],
      callout: {
        kind: 'insight',
        text: 'Wire shape decides: a network token verified by a dynamic CVC uses <code>pan_credential</code>, while one with a discrete <code>cryptogram</code> uses <code>network_token_credential</code>.',
      },
      changes: [
        '+ Source Credentials zone (pan, network_token), token_credential & Credential rules panel',
        '− POST /tokenize, evilshop.example & POST /tokenize fields panel',
        '~ PAN exposures 1 → 0',
        '~ Auth outcome replay blocked → PAN avoided',
      ],
      metrics: {
        panExp: 0,
        hops: 2,
        bound: { v: 'chk_91 + biz', tone: 'good' },
        ok: { v: 'PAN avoided', tone: 'good' },
      },
      scene: scene(
        {
          maya: maya({ sub: '$83 · wallet' }),
          compass: compass({ tags: [tag('no raw PAN', 'green')] }),
          vaultpay: vaultpay({ sub: 'holds net token' }),
          sourceZone: zone(304, 184, 260, 232, 'Source Credentials', {
            tone: 'violet',
            sub: 'v2026-08-25',
          }),
          panCred: box(304, 126, 'pan_credential', {
            icon: 'card',
            tone: 'amber',
            sub: 'FPAN + cvc · no chk',
          }),
          netCred: box(304, 246, 'network_token_credential', {
            icon: 'shield',
            tone: 'teal',
            sub: 'token + cryptogram',
          }),
          tokCred: box(534, 134, 'token_credential', {
            icon: 'key',
            tone: 'violet',
            sub: 'checkout · omit resp',
          }),
          hearth: hearth({ sub: 'accepts token / net' }),
          clearsettle: clearsettle({ sub: '0 raw FPAN' }),
          credPanel: panel(400, 428, 'Credential wire rules', [
            '> pan: FPAN + cvc (never checkout)',
            '> network_token: + cryptogram',
            '> token: opaque (ucp_response: omit)',
            '# card_credential is deprecated',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'pay $83', fromSide: 'b', toSide: 't', tone: 'slate' }),
          vpNet: link('vaultpay', 'netCred', { label: '0 FPAN', fromSide: 'r', toSide: 'b', labelAt: 0.35, tone: 'teal' }),
          netToTok: link('netCred', 'tokCred', { label: 'tokenize', fromSide: 'r', toSide: 'b', labelAt: 0.45, tone: 'violet' }),
          tokToBiz: link('tokCred', 'hearth', { label: '/complete', fromSide: 'r', toSide: 't', labelAt: 0.56, tone: 'orange' }),
          bizToPsp: link('hearth', 'clearsettle', { label: 'settle', fromSide: 'b', toSide: 't', tone: 'green' }),
        },
        [
          { path: ['vpNet', 'netToTok'], kind: 'token', rate: 0.8 },
          { path: ['tokToBiz', 'bizToPsp'], kind: 'ucp', rate: 0.8 },
        ],
      ),
    },
    {
      short: '/detokenize',
      chapter: 'technique',
      title: 'POST /detokenize verifies binding, identity, and caller authority',
      body: [
        'When a tokenizer stores a credential, the authorized Business or PSP retrieves it over authenticated TLS via <code>POST /detokenize</code>.',
        'The tokenizer checks exact equality on <code>binding.type</code> and <code>binding.id</code>, ignoring unrecognized extra members unless an extension says otherwise.',
        'It resolves the target participant from <code>identity</code> (omitted when Hearth & Roam calls directly). Next, it verifies the authenticated caller may act for it before invalidating the single-use token.',
      ],
      callout: {
        kind: 'warn',
        text: '<code>identity</code> is a participant identifier, not authentication: never trust <code>identity.access_token</code> without verifying the caller’s own auth token.',
      },
      changes: [
        '+ Detokenize Verifier, Rogue Caller & POST /detokenize checks panel',
        '− Source Credentials zone (pan, network_token), token_credential & Credential wire rules panel',
        '~ PAN exposures 0 → 1',
        '~ Token hops 2 → 3',
        '~ Binding match chk_91 + biz → exact match',
        '~ Auth outcome PAN avoided → authorized',
      ],
      metrics: {
        panExp: { v: 1, tone: 'none' },
        hops: 3,
        bound: { v: 'exact match', tone: 'good' },
        ok: { v: 'authorized', tone: 'good' },
      },
      scene: scene(
        {
          maya: maya(),
          compass: compass({ sub: 'submits bound tok' }),
          vaultpay: vaultpay({ sub: 'stores cred + scope' }),
          detokGate: box(400, 356, 'Detokenize Verifier', {
            icon: 'shield',
            tone: 'amber',
            sub: 'binding + identity + auth',
            tags: [tag('exact match', 'green'), tag('single-use pop', 'teal')],
          }),
          rogueCaller: box(400, 250, 'Rogue Caller', {
            icon: 'alert',
            tone: 'red',
            state: 'down',
            sub: 'wrong id / unauthed',
          }),
          hearth: box(708, 178, 'Hearth & Roam', {
            icon: 'cart',
            tone: 'orange',
            sub: 'forwards token',
          }),
          clearsettle: clearsettle({
            sub: 'Bearer psp_key',
            tags: [tag('acts for merchant_hr', 'green')],
          }),
          detokPanel: panel(400, 74, 'POST /detokenize checks', [
            '+ exact binding.type + binding.id',
            '+ identity matches issued shop',
            '+ Bearer auth allowed for shop',
            '! identity alone is NOT auth',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'pay $83', fromSide: 'b', toSide: 't', tone: 'slate' }),
          subTok: link('compass', 'hearth', { label: '/complete + tok', fromSide: 'r', toSide: 'l', mid: 0.22, labelAt: 0.78, tone: 'orange' }),
          fwdPsp: link('hearth', 'clearsettle', { label: 'forward tok', fromSide: 'b', toSide: 't', tone: 'green' }),
          pspDetok: link('clearsettle', 'detokGate', {
            label: 'POST /detokenize',
            fromSide: 'l',
            toSide: 'r',
            tone: 'amber',
            bounce: true,
            back: 'token',
          }),
          gateVault: link('detokGate', 'vaultpay', {
            label: 'valid -> pop cred',
            fromSide: 'l',
            toSide: 'r',
            tone: 'violet',
            heads: 'both',
          }),
          badDetok: link('rogueCaller', 'detokGate', { label: '403 mismatch', fromSide: 'b', toSide: 't', style: 'fail' }),
        },
        [
          { path: ['subTok', 'fwdPsp'], kind: 'ucp', rate: 0.7 },
          { path: ['pspDetok'], kind: 'sig', bounce: true, back: 'token', rate: 0.75 },
          { path: ['gateVault'], kind: 'token', bounce: true, back: 'token', rate: 0.75 },
          { path: ['badDetok'], kind: 'fail', rate: 0.55 },
        ],
      ),
    },
    {
      short: '1. Processor',
      chapter: 'technique',
      title: 'Archetype 1: Processor Tokenizer resolves tokens internally',
      body: [
        'A <span class="term">Processor Tokenizer</span> is a handler where the same entity that mints the token (a Business vault or its PSP) also processes the payment.',
        'VaultPay collects Maya’s card and calls ClearSettle’s <code>POST /tokenize</code> with <code>binding</code> and Hearth &amp; Roam’s <code>identity</code> (from <code>config.business_id</code>).',
        'Compass submits the opaque <code>token_credential</code> to Hearth & Roam, and ClearSettle resolves it internally with zero external <code>/detokenize</code> calls (<code>2</code> hops, minimal Business lift).',
      ],
      callout: {
        kind: 'tip',
        text: 'PSP-hosted Processor Tokenizers keep Hearth & Roam out of PCI-DSS scope while running on its existing ClearSettle acquiring contract.',
      },
      changes: [
        '+ Processor Tokenizer zone, POST /tokenize & Archetype 1 panel',
        '− Detokenize Verifier, Rogue Caller & POST /detokenize checks panel',
        '~ Token hops 3 → 2',
        '~ Binding match exact match → chk_91 + biz',
        '~ Auth outcome authorized → charged $83',
      ],
      metrics: {
        panExp: 1,
        hops: 2,
        bound: { v: 'chk_91 + biz', tone: 'good' },
        ok: { v: 'charged $83', tone: 'good' },
      },
      scene: scene(
        {
          maya: maya(),
          compass: compass({ sub: 'submits tok_psp' }),
          vaultpay: vaultpay({ sub: 'collects card' }),
          procZone: zone(582, 344, 396, 156, 'Processor Tokenizer (PSP)', {
            tone: 'green',
            sub: 'internal resolve',
          }),
          tokEp: box(472, 356, 'POST /tokenize', {
            icon: 'lock',
            tone: 'green',
            sub: 'VaultPay -> tok',
          }),
          clearsettle: box(688, 356, 'ClearSettle', {
            icon: 'bank',
            tone: 'green',
            sub: 'resolves + settles',
          }),
          hearth: box(688, 160, 'Hearth & Roam', {
            icon: 'cart',
            tone: 'orange',
            sub: '0 PCI · low lift',
            tags: [tag('existing contract', 'orange')],
          }),
          procPanel: panel(400, 88, 'Archetype 1: Processor Tokenizer', [
            '+ 1. VaultPay -> POST /tokenize',
            '+ 2. Compass submits token',
            '+ ClearSettle resolves internally',
            '+ No /detokenize call (2 hops)',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'pay $83', fromSide: 'b', toSide: 't', tone: 'slate' }),
          hop1: link('vaultpay', 'tokEp', {
            label: '1. POST /tokenize',
            fromSide: 'r',
            toSide: 'l',
            tone: 'violet',
            bounce: true,
            back: 'token',
          }),
          hop2: link('compass', 'hearth', { label: '2. POST chk_91 + tok', fromSide: 'r', toSide: 'l', tone: 'orange' }),
          toPsp: link('hearth', 'clearsettle', { label: 'charge tok', fromSide: 'b', toSide: 't', labelAt: 0.34, tone: 'green' }),
          internal: link('tokEp', 'clearsettle', { label: 'in PSP', fromSide: 'r', toSide: 'l', style: 'dashed', tone: 'green' }),
        },
        [
          { path: ['hop1'], kind: 'token', bounce: true, back: 'token', rate: 0.8 },
          { path: ['hop2', 'toPsp'], kind: 'ucp', rate: 0.8 },
        ],
      ),
    },
    {
      short: '2. Platform',
      chapter: 'technique',
      title: 'Archetype 2: Platform Tokenizer powers cross-merchant wallets',
      body: [
        'A <span class="term">Platform Tokenizer</span> is a handler where the Platform’s compliant Credential Provider holds saved cards, mints tokens internally, and exposes <code>POST /detokenize</code>.',
        'Wallet providers holding saved cards (like Maya’s VaultPay wallet) follow this model so shoppers check out across shops without re-entering cards.',
        'Hearth & Roam advertises its onboarded <code>business_id</code>, then forwards the token to ClearSettle, which calls VaultPay’s <code>/detokenize</code> with bilateral credentials (<code>3</code> hops).',
      ],
      callout: {
        kind: 'insight',
        text: 'Businesses may call <code>/detokenize</code> directly, or delegate it to their PSP so raw credentials never enter merchant servers.',
      },
      changes: [
        '+ Platform Tokenizer zone & Archetype 2 panel',
        '− Processor Tokenizer zone, POST /tokenize & Archetype 1 panel',
        '~ Token hops 2 → 3',
      ],
      metrics: {
        panExp: 1,
        hops: 3,
        bound: { v: 'chk_91 + biz', tone: 'good' },
        ok: { v: 'charged $83', tone: 'good' },
      },
      scene: scene(
        {
          maya: maya({ x: 176, sub: 'saved wallet card' }),
          platZone: zone(176, 286, 316, 232, 'Platform Tokenizer (Wallet)', {
            tone: 'violet',
            sub: 'no /tokenize',
          }),
          compass: box(176, 224, 'Compass', {
            icon: 'globe',
            tone: 'blue',
            sub: 'saved wallet · platform_tok',
          }),
          vaultpay: box(176, 356, 'VaultPay', {
            icon: 'key',
            tone: 'violet',
            sub: 'mints + /detokenize',
          }),
          hearth: box(692, 214, 'Hearth & Roam', {
            icon: 'cart',
            tone: 'orange',
            sub: 'forwards token',
          }),
          clearsettle: box(692, 356, 'ClearSettle', {
            icon: 'bank',
            tone: 'green',
            sub: 'calls /detokenize',
            tags: [tag('Bearer psp_key', 'green')],
          }),
          platPanel: panel(490, 88, 'Archetype 2: Platform Tokenizer', [
            '+ 1. Compass -> Hearth (ptok)',
            '+ 2. Hearth -> ClearSettle',
            '+ 3. ClearSettle -> /detokenize',
            '+ 3 hops · fast wallet UX',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: '1-click pay', fromSide: 'b', toSide: 't', tone: 'slate' }),
          mintTok: link('vaultpay', 'compass', { label: 'ptok (local)', fromSide: 't', toSide: 'b', tone: 'violet' }),
          hop1: link('compass', 'hearth', { label: '1. POST chk_91 + ptok', fromSide: 'r', toSide: 'l', tone: 'orange' }),
          hop2: link('hearth', 'clearsettle', { label: '2. forward ptok', fromSide: 'b', toSide: 't', tone: 'green' }),
          hop3: link('clearsettle', 'vaultpay', {
            label: '3. POST /detokenize + identity',
            fromSide: 'l',
            toSide: 'r',
            tone: 'amber',
            bounce: true,
            back: 'token',
          }),
        },
        [
          { path: ['mintTok', 'hop1', 'hop2'], kind: 'token', rate: 0.75 },
          { path: ['hop3'], kind: 'sig', bounce: true, back: 'token', rate: 0.8 },
        ],
      ),
    },
    {
      short: '3. Encrypted',
      chapter: 'technique',
      title: 'Archetype 3: Encrypted Credential skips runtime callbacks',
      body: [
        'An <span class="term">Encrypted Credential</span> handler uses asymmetric cryptography instead of <code>/tokenize</code> or <code>/detokenize</code> endpoints.',
        'ClearSettle registers a public key (<code>public_key_id: "key_2026_01"</code>, e.g. <code>RSA-OAEP-256</code>) during onboarding and Hearth & Roam advertises it in <code>payment_handlers</code>.',
        'VaultPay encrypts <code>pan_credential</code> plus embedded <code>binding</code> for <code>chk_91</code>; Compass passes ciphertext, and ClearSettle decrypts locally with zero synchronous callback (<code>2</code> hops).',
      ],
      callout: {
        kind: 'tip',
        text: 'Every encrypted payload MUST embed <code>binding</code> (<code>type</code> and <code>id</code>) inside the ciphertext so attackers cannot lift and replay ciphertext on another checkout.',
      },
      changes: [
        '+ Key: key_2026_01 & Archetype 3 panel',
        '− Platform Tokenizer zone & Archetype 2 panel',
        '~ Token hops 3 → 2',
        '~ Binding match chk_91 + biz → embedded chk_91',
      ],
      metrics: {
        panExp: 1,
        hops: 2,
        bound: { v: 'embedded chk_91', tone: 'good' },
        ok: { v: 'charged $83', tone: 'good' },
      },
      scene: scene(
        {
          maya: maya({ sub: '$83 · encrypted' }),
          compass: compass({ sub: 'passes ciphertext', tags: [tag('no raw PAN', 'green')] }),
          vaultpay: vaultpay({ sub: 'seals PAN + chk_91', tags: [tag('embeds binding', 'teal')] }),
          pubKeyBox: box(400, 356, 'Key: key_2026_01', {
            icon: 'key',
            tone: 'teal',
            sub: 'RSA-OAEP-256 pubkey',
          }),
          hearth: hearth({ sub: 'passes ciphertext' }),
          clearsettle: clearsettle({
            sub: 'decrypts + verifies',
            tags: [tag('0 /detokenize calls', 'green')],
          }),
          encPanel: panel(400, 88, 'Archetype 3: Encrypted Credential', [
            '+ 0. Register public_key_id',
            '+ 1. VaultPay seals PAN + chk_91',
            '+ 2. Compass -> Hearth -> PSP',
            '+ Local decrypt (2 hops, 0 callback)',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'pay $83', fromSide: 'b', toSide: 't', tone: 'slate' }),
          regKey: link('clearsettle', 'pubKeyBox', { label: 'pub key', fromSide: 'l', toSide: 'r', style: 'dashed', tone: 'teal' }),
          useKey: link('pubKeyBox', 'vaultpay', { label: 'key_2026_01', fromSide: 'l', toSide: 'r', style: 'dashed', tone: 'teal' }),
          hop1: link('vaultpay', 'compass', { label: '1. encrypted_data', fromSide: 't', toSide: 'b', tone: 'violet' }),
          hop2: link('compass', 'hearth', { label: '2. POST chk_91 + enc', tone: 'orange' }),
          decLoc: link('hearth', 'clearsettle', { label: 'local decrypt', fromSide: 'b', toSide: 't', tone: 'green' }),
        },
        [
          { path: ['regKey', 'useKey'], kind: 'sig', rate: 0.55 },
          { path: ['hop1', 'hop2', 'decLoc'], kind: 'token', rate: 0.85 },
        ],
      ),
    },
    {
      short: 'Key/PCI trap',
      chapter: 'problem',
      title: 'Abrupt key rotation and local Business decryption reopen risks',
      body: [
        'Encrypted handlers remove live callbacks, yet two operational mistakes break them immediately.',
        'First, if Hearth & Roam drops <code>key_2026_01</code> the instant it rotates to <code>key_2026_02</code>, cached Compass profiles send unreadable ciphertexts.',
        'Second, if Hearth & Roam decrypts <code>pan_credential</code> on a non-PCI server instead of ClearSettle, raw FPAN leaks across servers (<code>2</code> PAN exposures).',
      ],
      callout: {
        kind: 'warn',
        text: 'Whichever party decrypts raw credentials or calls <code>/detokenize</code> directly MUST hold full PCI-DSS compliance for card data.',
      },
      changes: [
        '+ Key rotation & PCI trap panel',
        '− Archetype 3: Encrypted Credential panel',
        '~ Key: key_2026_01 retired without overlap; Hearth & Roam leaks PAN',
        '~ PAN exposures 1 → 2',
        '~ Binding match embedded chk_91 → key mismatch',
        '~ Auth outcome charged $83 → PCI / key fail',
      ],
      metrics: {
        panExp: { v: 2, tone: 'bad' },
        hops: 2,
        bound: { v: 'key mismatch', tone: 'bad' },
        ok: { v: 'PCI / key fail', tone: 'bad' },
      },
      scene: scene(
        {
          maya: maya(),
          compass: compass({ sub: 'cached key_2026_01' }),
          vaultpay: vaultpay({ sub: 'encrypts w/ old key' }),
          pubKeyBox: box(400, 356, 'Key: key_2026_01', {
            icon: 'alert',
            tone: 'red',
            state: 'down',
            sub: 'retired early!',
          }),
          hearth: box(698, 214, 'Hearth & Roam', {
            icon: 'cart',
            tone: 'red',
            state: 'hot',
            sub: 'non-PCI local decrypt!',
            tags: [tag('PAN leaked', 'red'), tag('key_02 only', 'red')],
          }),
          clearsettle: clearsettle({ state: 'dim', sub: 'bypassed by mistake' }),
          trapPanel: panel(400, 88, 'Key rotation & PCI trap', [
            '! key_2026_01 dropped too early',
            '! Missing binding check -> replay',
            '! Biz decrypts -> full PCI-DSS',
            '+ Fix: overlap keys + PSP decrypt',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'pay $83', fromSide: 'b', toSide: 't', tone: 'slate' }),
          useKey: link('pubKeyBox', 'vaultpay', { label: 'retired!', fromSide: 'l', toSide: 'r', style: 'fail' }),
          hop1: link('vaultpay', 'compass', { label: 'stale key_2026_01', fromSide: 't', toSide: 'b', tone: 'violet' }),
          badEnc: link('compass', 'hearth', { label: 'key fail / PAN leak', style: 'fail' }),
        },
        [
          { path: ['useKey'], kind: 'fail', rate: 0.65 },
          { path: ['hop1', 'badEnc'], kind: 'fail', rate: 0.85 },
        ],
      ),
    },
    {
      short: 'Compare 3',
      chapter: 'tradeoff',
      title: 'Processor, Platform, and Encrypted handlers trade hops, UX, and key ops',
      body: [
        'Each archetype fits a different integration boundary. <b>Processor Tokenizer</b> minimizes merchant lift (<code>2</code> hops) under an existing PSP contract, at the cost of calling each PSP’s <code>/tokenize</code>.',
        '<b>Platform Tokenizer</b> delivers fast cross-merchant wallets (<code>3</code> hops) when ClearSettle bridges <code>/detokenize</code>, at the cost of bilateral CP onboarding.',
        '<b>Encrypted Credential</b> eliminates runtime callbacks (<code>2</code> hops) when ClearSettle manages overlapping <code>key_id</code> rotations inside a PCI-compliant boundary.',
      ],
      callout: {
        kind: 'insight',
        text: 'Pick Processor Tokenizer for broad merchant onboarding, Platform Tokenizer for saved wallets, and Encrypted Credential to eliminate synchronous callbacks.',
      },
      changes: [
        '+ 1. Processor Tokenizer, 2. Platform Tokenizer, 3. Encrypted Credential & Trade-off summary panel',
        '− Maya, VaultPay, Key: key_2026_01, ClearSettle & Key rotation & PCI trap panel',
        '~ PAN exposures 2 → 1',
        '~ Token hops 2 → 2–3',
        '~ Binding match key mismatch → all verified',
        '~ Auth outcome PCI / key fail → choice clear',
      ],
      metrics: {
        panExp: 1,
        hops: '2–3',
        bound: { v: 'all verified', tone: 'good' },
        ok: { v: 'choice clear', tone: 'good' },
      },
      scene: scene(
        {
          compass: box(98, 210, 'Compass', {
            icon: 'globe',
            tone: 'blue',
            sub: 'picks handler',
            tags: [tag('no raw PAN', 'green')],
          }),
          arch1: box(400, 74, '1. Processor Tokenizer', {
            icon: 'bank',
            tone: 'green',
            sub: '2 hops · lowest Biz lift',
          }),
          arch2: box(400, 186, '2. Platform Tokenizer', {
            icon: 'key',
            tone: 'violet',
            sub: '3 hops · wallet speed',
          }),
          arch3: box(400, 298, '3. Encrypted Credential', {
            icon: 'lock',
            tone: 'teal',
            sub: '2 hops · 0 callback',
          }),
          hearth: box(702, 210, 'Hearth & Roam', {
            icon: 'cart',
            tone: 'orange',
            sub: 'Business + PSP',
            tags: [tag('PCI on PSP', 'green')],
          }),
          comparePanel: panel(400, 428, 'Archetype trade-off matrix', [
            '+ Processor: 2 hops, easiest Biz',
            '+ Platform:  3 hops, saved wallet',
            '+ Encrypted: 2 hops, key rotation',
            '# Always isolate raw PAN in PCI',
          ]),
        },
        {
          c1: link('compass', 'arch1', { fromSide: 'r', toSide: 'l', fromShift: -12, label: 'POST /tokenize', tone: 'green' }),
          c2: link('compass', 'arch2', { fromSide: 'r', toSide: 'l', fromShift: 0, label: 'wallet tok', tone: 'violet' }),
          c3: link('compass', 'arch3', { fromSide: 'r', toSide: 'l', fromShift: 12, label: 'ciphertext', tone: 'teal' }),
          h1: link('arch1', 'hearth', { fromSide: 'r', toSide: 'l', toShift: -12, label: 'PSP internal', tone: 'green' }),
          h2: link('arch2', 'hearth', { fromSide: 'r', toSide: 'l', toShift: 0, label: '/detokenize', tone: 'violet' }),
          h3: link('arch3', 'hearth', { fromSide: 'r', toSide: 'l', toShift: 12, label: 'decrypt + check', tone: 'teal' }),
        },
        [
          { path: ['c1', 'h1'], kind: 'token', rate: 0.7 },
          { path: ['c2', 'h2'], kind: 'ucp', rate: 0.7 },
          { path: ['c3', 'h3'], kind: 'sig', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap: bound tokens, split credentials, and the three handler archetypes',
      body: [
        '<ul class="takeaways">'
          + '<li><b>Token binding:</b> <code>POST /tokenize</code> binds tokens to polymorphic <code>binding</code> (<code>type</code> + opaque <code>id</code>) and recipient <code>identity</code>, with single-use expiry.</li>'
          + '<li><b>Split credentials (<code>v2026-08-25</code>):</b> Wire shape distinguishes <code>pan_credential</code> (never on checkout), <code>network_token_credential</code> (with <code>cryptogram</code>), and <code>token_credential</code> (<code>ucp_response: "omit"</code>).</li>'
          + '<li><b>Strict /detokenize checks:</b> Tokenizers verify exact <code>binding</code> equality, participant <code>identity</code>, and caller authorization before returning credentials.</li>'
          + '<li><b>Processor vs Platform Tokenizer:</b> Processor Tokenizer resolves tokens inside the PSP (<code>2</code> hops, lowest lift). Platform Tokenizer powers wallets via PSP <code>/detokenize</code> (<code>3</code> hops).</li>'
          + '<li><b>Encrypted Credential &amp; PCI scope:</b> Encrypting credentials plus <code>binding</code> under <code>public_key_id</code> skips callbacks (<code>2</code> hops). Overlapping key rotation and PCI compliance stay mandatory.</li>'
          + '</ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Payment Authentication (3DS2 / SCA) via Actions</b>. Handling hidden device data collection and interactive 3DS challenges over Embedded Protocol.',
      },
      changes: [
        '+ Maya, VaultPay, Bound Token Layer, ClearSettle & Tokenization checklist panel',
        '− 1. Processor Tokenizer, 2. Platform Tokenizer, 3. Encrypted Credential & Archetype trade-off matrix panel',
      ],
      metrics: {
        panExp: 1,
        hops: '2–3',
        bound: { v: 'all verified', tone: 'good' },
        ok: { v: 'choice clear', tone: 'good' },
      },
      scene: recapScene,
    },
  ],
};
