import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Cast (fixed positions per notes/ucp/plan.md):
// Left column: Maya (Shopper), Compass (Platform), Delegated IdP.
// Right column: Member & Order DB / /.well-known/ucp (top), Hearth & Roam (Business), Hearth & Roam AS (bottom).
const maya = (o = {}) =>
  box(98, 72, 'Maya', { icon: 'user', tone: 'slate', sub: 'Gold member', ...o });

const compass = (o = {}) =>
  box(98, 224, 'Compass', { icon: 'globe', tone: 'blue', sub: 'Platform', ...o });

const delegatedIdp = (o = {}) =>
  box(98, 368, 'Delegated IdP', {
    icon: 'shield',
    tone: 'amber',
    sub: 'app.example.login',
    ...o,
  });

const memberDb = (o = {}) =>
  box(702, 64, 'Member & Order DB', {
    icon: 'db',
    tone: 'violet',
    sub: 'Gold · addrs · orders',
    ...o,
  });

const wellKnown = (o = {}) =>
  box(702, 64, '/.well-known/ucp', {
    icon: 'file',
    tone: 'teal',
    sub: 'identity_linking',
    ...o,
  });

const hearth = (o = {}) =>
  box(702, 224, 'Hearth & Roam', {
    icon: 'cart',
    tone: 'orange',
    sub: 'Business · MoR',
    ...o,
  });

const hearthAs = (o = {}) =>
  box(702, 368, 'Hearth & Roam AS', {
    icon: 'shield',
    tone: 'amber',
    sub: 'OAuth 2.0 server',
    ...o,
  });

export default {
  id: 'identity-linking',
  title: 'Identity Linking & Delegated OAuth 2.0',
  summary: 'Connecting Maya’s member account to Compass via OAuth 2.0 discovery, PKCE, delegated IdPs, and scoped tokens.',
  minutes: 10,
  level: 'intermediate',
  checks: {
    // Step 3 cites the literal 40-char RFC 8414 path `/.well-known/oauth-authorization-server`.
    ignore: ['long-text@step 3'],
  },
  metrics: [
    { key: 'pwds', label: 'Shared passwords', better: 'lower' },
    { key: 'scopes', label: 'Active scopes' },
    { key: 'memberOk', label: 'Member pricing' },
    { key: 'tok', label: 'Token state' },
  ],
  legend: ['sig', 'ucp', 'profile', 'fail'],
  goals: [
    { text: 'Why sharing passwords exposes accounts and triggers MFA lockouts', step: 2 },
    { text: 'How identity linking discovers OAuth endpoints via /.well-known/ucp', step: 3 },
    { text: 'How direct OAuth with PKCE S256 issues a scoped access token', step: 4 },
    { text: 'How delegated IdPs chain upstream identity without browser redirects', step: 5 },
    { text: 'How least-privilege scopes gate operations and return 403 challenges', step: 6 },
    { text: 'How Identity Binding and Business-populated fields personalize checkout', step: 7 },
  ],
  quiz: [
    {
      q: 'Compass discovers Hearth &amp; Roam’s <code>dev.ucp.common.identity_linking</code> capability and runs direct OAuth 2.0 Authorization Code + PKCE (<code>S256</code>). Why must Compass verify <code>iss</code> on the callback byte-for-byte?',
      options: [
        'To cache the OAuth response without validating code_verifier at token_endpoint',
        'To prevent Mix-Up Attacks where a malicious authorization server redirects the code',
        'To bypass exact redirect_uri matching when Compass uses a server callback URL',
        'To skip client authentication when token_endpoint_auth_methods_supported requires private_key_jwt',
      ],
      answer: 1,
      why: 'Under RFC 9207, Businesses must return <code>iss</code> on the authorization callback and Platforms must match it byte-for-byte against the discovered <code>issuer</code> (no trailing-slash normalization) to block OAuth Mix-Up Attacks.',
    },
    {
      q: 'Hearth &amp; Roam’s <code>config.providers</code> lists <code>app.example.login</code> (<code>type: "oauth2"</code>) and Maya already holds an upstream token there. How does Compass complete the Accelerated IdP Flow?',
      options: [
        'Send the raw upstream IdP access token in Authorization: Bearer to Hearth &amp; Roam checkout',
        'Ask Hearth &amp; Roam to auto-merge accounts by matching Maya’s unverified email across IdPs',
        'Exchange the upstream token for a 60s JWT grant via RFC 8693, then send RFC 7523 jwt-bearer',
        'Redirect Maya through Hearth &amp; Roam’s login page so it returns a long-lived refresh_token',
      ],
      answer: 2,
      why: 'Platforms must never send raw IdP tokens to a Business. Compass uses RFC 8693 <code>token-exchange</code> for a short-lived JWT grant (single <code>aud</code>, unique <code>jti</code>) and exchanges it via RFC 7523 <code>jwt-bearer</code> for a Business-issued token (without a <code>refresh_token</code>).',
    },
    {
      q: 'Maya linked Compass with only <code>dev.ucp.shopping.order:read</code>. Compass later tries an order cancelation gated by <code>dev.ucp.shopping.order:manage</code>. What must Hearth &amp; Roam return?',
      options: [
        'HTTP 403 with code insufficient_scope and WWW-Authenticate listing the full required scope set',
        'HTTP 401 with code identity_required and a continue_url containing a pre-baked OAuth authorize link',
        'HTTP 200 with identity_optional so Compass retries without asking Maya for consent',
        'HTTP 403 listing only the single missing scope so Compass drops order:read on the next token',
      ],
      answer: 0,
      why: 'When a valid token lacks required permissions, Businesses return <code>403 Forbidden</code> with <code>code: "insufficient_scope"</code> and the full required <code>scope</code> set in <code>WWW-Authenticate</code> so Platforms run incremental authorization without losing existing scopes.',
    },
    {
      q: 'Compass calls checkout with <code>Authorization: Bearer &lt;token&gt;</code> and <code>UCP-Agent</code>. Which check enforces Identity Binding before Hearth &amp; Roam returns Maya’s Gold <code>loyalty</code> tier and saved <code>buyer</code> fields?',
      options: [
        'Echoing saved payment card numbers in buyer responses while ignoring client_id and azp claims',
        'Populating stored user state whenever context.eligibility names a loyalty program',
        'Matching only the email claim inside the payload while skipping UCP-Agent header checks',
        'Confirming client_id/azp matches UCP-Agent, validating iss/aud/exp, and binding sub to the session',
      ],
      answer: 3,
      why: 'Identity Binding verifies the authenticated principal is authorized for the claimed <code>UCP-Agent</code> profile, alongside validating <code>iss</code>, <code>aud</code>, <code>exp</code>, and user <code>sub</code> (and tokenization <code>identity</code>) before returning user-specific state.',
    },
  ],
  steps: [
    {
      short: 'Guest access',
      chapter: 'setup',
      title: 'Maya shops as a guest while Gold member perks sit locked',
      body: [
        'Maya asks Compass to buy whole-bean coffee from Hearth &amp; Roam (<code>hearthandroam.example</code>).',
        'She holds a Gold member account there with saved shipping addresses, loyalty points, and member pricing, yet refuses to share her password.',
        'Right now Compass operates at guest level with <code>0</code> shared passwords and <code>0</code> active user scopes.',
        'Guest checkout works, and Hearth &amp; Roam returns an <code>identity_optional</code> info message inviting Maya to sign in for member benefits.',
      ],
      callout: {
        kind: 'insight',
        text: '<code>identity_optional</code> signals that linking Maya’s account unlocks extra value, while public catalog and guest checkout still work.',
      },
      metrics: { pwds: 0, scopes: 0, memberOk: 'guest', tok: 'none' },
      scene: scene(
        {
          maya: maya(),
          compass: compass({ sub: 'guest session' }),
          guestChk: box(400, 224, 'Guest Checkout', {
            icon: 'service',
            tone: 'orange',
            sub: 'agent-authenticated',
            tags: [tag('identity_optional', 'teal')],
          }),
          memberDb: memberDb({ state: 'dim', tags: [tag('locked', 'slate')] }),
          hearth: hearth({ sub: 'guest tier' }),
          guestPanel: panel(400, 424, 'Guest session vs Gold perks', [
            '+ Public catalog & guest checkout',
            '> msg: info / identity_optional',
            '# Member pricing: locked (guest)',
            '# Saved addrs & loyalty: locked',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'buy beans', fromSide: 'b', toSide: 't', tone: 'slate' }),
          req: link('compass', 'guestChk', { label: 'POST /checkout', tone: 'blue' }),
          toBiz: link('guestChk', 'hearth', { label: 'guest', tone: 'orange', heads: 'both' }),
          lockedDb: link('hearth', 'memberDb', {
            label: 'no user auth',
            fromSide: 't',
            toSide: 'b',
            labelAt: 0.36,
            style: 'dashed',
            tone: 'slate',
          }),
        },
        [{ path: ['ask', 'req', 'toBiz'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.75 }],
      ),
    },
    {
      short: 'Password risk',
      chapter: 'problem',
      title: 'Sharing passwords exposes full accounts and hits MFA lockouts',
      body: [
        'Suppose Compass asks Maya for her Hearth &amp; Roam login password (<code>1</code> shared password) so an automated bot can sign in.',
        'One raw password hands Compass total account control instead of least-privilege access, turning any agent leak into complete account takeover.',
        'Automated logins also hit MFA challenges and password resets, while unauthenticated calls to gated endpoints like order history fail with HTTP <code>401</code> <code>identity_required</code>.',
        'Maya’s account sits exposed, and Compass still lacks a durable, revocable credential.',
      ],
      callout: {
        kind: 'warn',
        text: 'Credential sharing gives an AI platform unrestricted powers, cannot survive MFA prompts, and breaks whenever Maya rotates her password.',
      },
      changes: [
        '+ Password Replay & Why password sharing fails panel',
        '− Guest Checkout & Guest session vs Gold perks panel',
        '~ Shared passwords 0 → 1',
        '~ Member pricing guest → exposed!',
        '~ Token state none → raw pwd!',
      ],
      metrics: {
        pwds: { v: 1, tone: 'bad' },
        scopes: 0,
        memberOk: { v: 'exposed!', tone: 'bad' },
        tok: { v: 'raw pwd!', tone: 'bad' },
      },
      scene: scene(
        {
          maya: maya({ sub: 'gives password!' }),
          compass: compass({ sub: 'stores raw pwd' }),
          pwdReplay: box(400, 224, 'Password Replay', {
            icon: 'alert',
            tone: 'red',
            state: 'hot',
            sub: 'full access · breaks on MFA',
            tags: [tag('MFA lockout', 'red'), tag('401 on orders', 'red')],
          }),
          memberDb: memberDb({ state: 'dim', tags: [tag('at risk', 'red')] }),
          hearth: hearth({ tone: 'red', sub: 'blocks bot login' }),
          pwdPanel: panel(400, 424, 'Why password sharing fails', [
            '! 1 password = total account access',
            '! MFA / CAPTCHA stalls agent bots',
            '! No scope limit, no clean revoke',
            '! Unauth gated read -> 401',
          ]),
        },
        {
          givePwd: link('maya', 'compass', { label: 'raw pwd!', fromSide: 'b', toSide: 't', style: 'fail' }),
          botLogin: link('compass', 'pwdReplay', { label: 'POST /login?', style: 'fail' }),
          mfaFail: link('pwdReplay', 'hearth', { label: 'MFA blocked', style: 'fail' }),
          dbBlock: link('hearth', 'memberDb', {
            label: '401 challenge',
            fromSide: 't',
            toSide: 'b',
            labelAt: 0.36,
            style: 'fail',
          }),
        },
        [{ path: ['givePwd', 'botLogin', 'mfaFail'], kind: 'fail', rate: 0.9 }],
      ),
    },
    {
      short: 'AS discovery',
      chapter: 'solution',
      title: 'Identity linking discovers OAuth endpoints via /.well-known/ucp',
      body: [
        'UCP fixes credential sharing with <span class="term">identity linking</span>: the <code>dev.ucp.common.identity_linking</code> capability using OAuth 2.0 to act for a shopper safely.',
        'Hearth &amp; Roam advertises <code>dev.ucp.common.identity_linking</code> in <code>/.well-known/ucp</code>, publishing gated <code>config.scopes</code> and optional providers while keeping shared passwords at <code>0</code>.',
        'Compass resolves the authorization server via RFC 9728 protected-resource metadata first, or defaults to Hearth &amp; Roam’s origin.',
        'It then fetches <code>/.well-known/oauth-authorization-server</code> (falling back to OIDC metadata only on <code>404</code>) and verifies <code>issuer</code> byte-for-byte.',
      ],
      callout: {
        kind: 'tip',
        text: 'Never normalize trailing slashes when checking <code>issuer</code>, and abort discovery on any non-<code>404</code> error at the RFC 8414 endpoint.',
      },
      changes: [
        '+ /.well-known/ucp, OAuth AS Metadata, Hearth & Roam AS & RFC 8414 AS discovery panel',
        '− Password Replay, Member & Order DB & Why password sharing fails panel',
        '~ Shared passwords 1 → 0',
        '~ Member pricing exposed! → guest',
        '~ Token state raw pwd! → AS discovered',
      ],
      metrics: { pwds: 0, scopes: 0, memberOk: 'guest', tok: 'AS discovered' },
      scene: scene(
        {
          maya: maya(),
          compass: compass({ sub: 'discovers AS' }),
          asMeta: box(400, 224, 'OAuth AS Metadata', {
            icon: 'registry',
            tone: 'teal',
            sub: 'RFC 8414 · RFC 9728',
            tags: [tag('S256 PKCE', 'teal'), tag('iss param', 'amber')],
          }),
          wellKnown: wellKnown(),
          hearth: hearth({ sub: 'declares config.scopes' }),
          hearthAs: hearthAs({ sub: 'issuer verified' }),
          discPanel: panel(400, 424, 'RFC 8414 AS discovery', [
            '+ issuer: https://hearthandroam...',
            '+ authorization_endpoint + token',
            '+ scopes_supported: order:read...',
            '+ code_challenge_methods: ["S256"]',
          ]),
        },
        {
          getUcp: link('compass', 'wellKnown', {
            label: 'GET /.well-known/ucp',
            fromSide: 'r',
            fromShift: -16,
            toSide: 'l',
            mid: 0.16,
            labelAt: 0.65,
            tone: 'teal',
          }),
          getMeta: link('compass', 'asMeta', {
            label: 'GET oauth-as',
            fromSide: 'r',
            fromShift: 12,
            toSide: 'l',
            tone: 'teal',
          }),
          serveAs: link('hearthAs', 'asMeta', {
            label: 'RFC 8414 JSON',
            fromSide: 'l',
            toSide: 'r',
            tone: 'amber',
            heads: 'both',
          }),
          ownAs: link('hearth', 'hearthAs', {
            label: 'hosts AS',
            fromSide: 'b',
            toSide: 't',
            style: 'dashed',
            tone: 'orange',
          }),
        },
        [
          { path: ['getUcp'], kind: 'profile', bounce: true, back: 'profile', rate: 0.7 },
          { path: ['getMeta', '-serveAs'], kind: 'profile', bounce: true, back: 'profile', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'PKCE + Token',
      chapter: 'technique',
      title: 'Direct OAuth with PKCE S256 issues a scoped access token',
      body: [
        'Compass initiates Authorization Code flow with a registered <code>client_id</code>, unique <code>state</code>, exact <code>redirect_uri</code>, and PKCE <code>S256</code> (plain is forbidden).',
        'Maya signs in directly at Hearth &amp; Roam’s authorization endpoint, passes MFA natively, and approves <code>2</code> requested scopes.',
        'The callback carries <code>code</code>, <code>state</code>, and RFC 9207 <code>iss</code>, which Compass matches byte-for-byte against <code>issuer</code> to stop Mix-Up Attacks.',
        'At <code>token_endpoint</code>, server platforms authenticate via <code>private_key_jwt</code> or <code>tls_client_auth</code>, while public agents use <code>none</code> plus PKCE. Compass submits <code>code_verifier</code> to obtain an <span class="term">access token</span>: a short-lived Bearer credential carrying Maya’s consented scopes.',
      ],
      callout: {
        kind: 'tip',
        text: 'Exact string matching applies to <code>redirect_uri</code>, except loopback URIs (<code>127.0.0.1</code> or <code>[::1]</code>) where businesses ignore the ephemeral port.',
      },
      changes: [
        '+ OAuth Code + PKCE & Direct OAuth + PKCE exchange panel',
        '− OAuth AS Metadata, /.well-known/ucp & RFC 8414 AS discovery panel',
        '~ Active scopes 0 → 2',
        '~ Member pricing guest → linking',
        '~ Token state AS discovered → OAuth PKCE',
      ],
      metrics: { pwds: 0, scopes: 2, memberOk: 'linking', tok: 'OAuth PKCE' },
      scene: scene(
        {
          maya: maya({ sub: 'direct login + MFA' }),
          compass: compass({ sub: 'S256 + client_id' }),
          oauthFlow: box(400, 224, 'OAuth Code + PKCE', {
            icon: 'shield',
            tone: 'amber',
            sub: 'S256 · state · RFC 9207 iss',
            tags: [tag('private_key_jwt', 'teal'), tag('no pwd', 'green')],
          }),
          hearth: hearth({ sub: 'relies on AS' }),
          hearthAs: hearthAs({ sub: 'issues Bearer + refresh' }),
          pkcePanel: panel(400, 424, 'Direct OAuth + PKCE exchange', [
            '+ 1. Authz: code + S256 + state',
            '+ 2. Maya logs in & grants 2 scopes',
            '+ 3. Callback: verify state & iss',
            '+ 4. POST /token + verifier -> tok',
          ]),
        },
        {
          consent: link('maya', 'oauthFlow', {
            label: 'MFA + consent',
            fromSide: 'r',
            toSide: 't',
            tone: 'slate',
          }),
          startAuth: link('compass', 'oauthFlow', { label: 'code_challenge', tone: 'blue' }),
          exchange: link('oauthFlow', 'hearthAs', {
            label: 'code + verifier',
            fromSide: 'r',
            toSide: 'l',
            tone: 'amber',
            heads: 'both',
          }),
          asLink: link('hearth', 'hearthAs', {
            label: 'AS issuer',
            fromSide: 'b',
            toSide: 't',
            style: 'dashed',
            tone: 'orange',
          }),
        },
        [
          { path: ['consent'], kind: 'sig', rate: 0.7 },
          { path: ['startAuth', 'exchange'], kind: 'sig', bounce: true, back: 'sig', rate: 0.85 },
        ],
      ),
    },
    {
      short: 'Delegated IdP',
      chapter: 'technique',
      title: 'Delegated IdPs chain upstream identity without browser redirects',
      body: [
        'When Maya already holds a session with a <span class="term">delegated IdP</span>, a trusted external provider declared in <code>config.providers</code>, Compass skips browser redirects.',
        'Hearth &amp; Roam maps reverse-domain IdP keys to mechanism arrays (<code>type: "oauth2"</code>, <code>auth_url</code>, optional <code>required_claims</code>) and never lists itself.',
        'Compass calls RFC 8693 <code>token-exchange</code> at the IdP (targeting Hearth &amp; Roam’s issuer) for a <code>60</code>-second JWT grant carrying single <code>aud</code> and unique <code>jti</code>.',
        'It submits that grant via RFC 7523 <code>jwt-bearer</code>, never the raw IdP token, receiving a Business-issued token without a <code>refresh_token</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'Stable identity is <code>(iss, sub)</code> per IdP. Businesses should never auto-merge accounts across IdPs by email alone.',
      },
      changes: [
        '+ Delegated IdP, Accelerated IdP Flow & config.providers & JWT chaining panel',
        '− OAuth Code + PKCE & Direct OAuth + PKCE exchange panel',
        '~ Token state OAuth PKCE → Chained JWT',
      ],
      metrics: { pwds: 0, scopes: 2, memberOk: 'linking', tok: 'Chained JWT' },
      scene: scene(
        {
          maya: maya({ sub: 'signed into IdP' }),
          compass: compass({ sub: 'holds upstream tok' }),
          delegatedIdp: delegatedIdp({ tags: [tag('RFC 8693', 'teal')] }),
          chainHub: box(400, 224, 'Accelerated IdP Flow', {
            icon: 'shield',
            tone: 'amber',
            sub: 'RFC 8693 -> RFC 7523',
            tags: [tag('0 redirects', 'green'), tag('60s grant + jti', 'amber')],
          }),
          hearth: hearth({ sub: 'trusts config.providers' }),
          hearthAs: hearthAs({ sub: 'no refresh_token' }),
          chainPanel: panel(400, 424, 'config.providers & JWT chaining', [
            '+ providers["app.example.login"]',
            '+ 1. IdP token-exchange -> JWT',
            '+ 2. Business jwt-bearer -> Bearer',
            '# Miss or bad claim -> direct OAuth',
          ]),
        },
        {
          upstream: link('maya', 'compass', { label: 'IdP session', fromSide: 'b', toSide: 't', tone: 'slate' }),
          askGrant: link('compass', 'delegatedIdp', {
            label: 'token-exchange',
            fromSide: 'b',
            toSide: 't',
            tone: 'blue',
            heads: 'both',
          }),
          toChain: link('compass', 'chainHub', { label: 'JWT grant (60s)', tone: 'amber' }),
          redeem: link('chainHub', 'hearthAs', {
            label: 'jwt-bearer',
            fromSide: 'r',
            toSide: 'l',
            tone: 'amber',
            heads: 'both',
          }),
          verifyJwks: link('hearth', 'hearthAs', {
            label: 'check jti + jwks',
            fromSide: 'b',
            toSide: 't',
            style: 'dashed',
            tone: 'orange',
          }),
        },
        [
          { path: ['askGrant'], kind: 'sig', bounce: true, back: 'sig', rate: 0.75 },
          { path: ['toChain', 'redeem'], kind: 'sig', bounce: true, back: 'sig', rate: 0.85 },
        ],
      ),
    },
    {
      short: 'Scopes & 403',
      chapter: 'technique',
      title: 'Least-privilege scopes gate operations and return 403 challenges',
      body: [
        'UCP separates Public browsing, Agent-authenticated guest checkout, and User-authenticated operations gated by <code>config.scopes</code> in <code>{capability}:{scope}</code> syntax.',
        'Well-known scopes include <code>dev.ucp.shopping.checkout:manage</code>, <code>dev.ucp.shopping.cart:manage</code>, <code>dev.ucp.shopping.order:read</code>, and <code>dev.ucp.shopping.order:manage</code>, plus custom scopes or policies like <code>min_acr</code>.',
        'Compass applies least privilege by intersecting <code>config.scopes</code> with negotiated capabilities. Suppose Maya initially grants only <code>1</code> scope: <code>dev.ucp.shopping.order:read</code>.',
        'When Compass attempts an order update needing <code>order:manage</code>, Hearth &amp; Roam returns HTTP <code>403</code> <code>insufficient_scope</code> listing the full required set for incremental auth.',
      ],
      callout: {
        kind: 'tip',
        text: 'Do not restart linking from scratch on <code>403</code>: compare the returned full <code>scope</code> list and request only missing scopes.',
      },
      changes: [
        '+ Scope Gate (403) & 403 insufficient_scope challenge panel',
        '− Delegated IdP, Accelerated IdP Flow & config.providers & JWT chaining panel',
        '~ Active scopes 2 → 1',
        '~ Member pricing linking → Gold read',
        '~ Token state Chained JWT → 403 scope',
      ],
      metrics: {
        pwds: 0,
        scopes: 1,
        memberOk: 'Gold read',
        tok: { v: '403 scope', tone: 'warn' },
      },
      scene: scene(
        {
          maya: maya({ sub: 'granted 1 scope' }),
          compass: compass({ sub: 'has order:read' }),
          scopeGate: box(400, 224, 'Scope Gate (403)', {
            icon: 'shield',
            tone: 'amber',
            sub: '1 granted · 2 required',
            tags: [tag('insufficient_scope', 'amber'), tag('incremental auth', 'teal')],
          }),
          hearth: hearth({ tone: 'amber', sub: '403 Forbidden' }),
          hearthAs: hearthAs({ sub: 'issues delta scope' }),
          scopePanel: panel(400, 424, '403 insufficient_scope challenge', [
            '> Token: order:read (1 scope)',
            '! Op needs: order:manage too',
            '+ WWW-Auth scope=<FULL required>',
            '+ Compass requests delta only',
          ]),
        },
        {
          callOp: link('compass', 'scopeGate', { label: 'cancel order', tone: 'blue' }),
          denyOp: link('scopeGate', 'hearth', {
            label: 'missing manage',
            fromSide: 'r',
            fromShift: -10,
            toSide: 'l',
            toShift: -10,
            tone: 'amber',
            heads: 'both',
          }),
          stepUp: link('scopeGate', 'hearthAs', {
            label: '+order:manage',
            fromSide: 'r',
            fromShift: 14,
            toSide: 'l',
            mid: 0.45,
            style: 'dashed',
            tone: 'teal',
          }),
        },
        [
          { path: ['callOp', 'denyOp'], kind: 'sig', bounce: true, back: 'fail', rate: 0.85 },
          { path: ['stepUp'], kind: 'profile', rate: 0.65 },
        ],
      ),
    },
    {
      short: 'Bound data',
      chapter: 'technique',
      title: 'Identity Binding and Business-populated fields personalize checkout',
      body: [
        'With <code>2</code> active scopes approved, Compass sends <code>Authorization: Bearer</code> and <code>UCP-Agent</code> on checkout requests.',
        'Hearth &amp; Roam enforces <span class="term">Identity Binding</span>: confirming the authenticated client principal (<code>client_id</code> or <code>azp</code>) is authorized for the claimed <code>UCP-Agent</code> profile.',
        'It also validates <code>iss</code>, <code>aud</code>, <code>exp</code>, and binds Maya’s user <code>sub</code> to the session and payment tokenization <code>identity</code> against hijacking.',
        'Only then does Hearth &amp; Roam inject stored state (even <code>ucp_request: "omit"</code> fields): Gold <code>loyalty</code> perks (<code>provisional: false</code>), saved <code>buyer</code> addresses, and opaque <code>payment.instruments[]</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'Stored user state never leaves Hearth &amp; Roam unauthenticated, and saved <code>payment.instruments[]</code> carry opaque display references, never raw card numbers.',
      },
      changes: [
        '+ Identity Binding zone, Member & Order DB & Business-populated & bound panel',
        '− Scope Gate (403), Hearth & Roam AS & 403 insufficient_scope challenge panel',
        '~ Active scopes 1 → 2',
        '~ Member pricing Gold read → Gold active',
        '~ Token state 403 scope → Bearer bound',
      ],
      metrics: {
        pwds: 0,
        scopes: 2,
        memberOk: { v: 'Gold active', tone: 'good' },
        tok: { v: 'Bearer bound', tone: 'good' },
      },
      scene: scene(
        {
          maya: maya({ sub: '2 scopes active' }),
          compass: compass({ sub: 'sends Bearer' }),
          bindingZone: zone(400, 224, 244, 138, 'Identity Binding', {
            tone: 'amber',
            sub: 'client_id + sub',
          }),
          bindingBox: box(400, 232, 'Bearer + Binding', {
            icon: 'shield',
            tone: 'amber',
            sub: 'client_id · sub ok',
            tags: [tag('iss / aud / exp ok', 'green')],
          }),
          memberDb: memberDb({ tags: [tag('Gold hydrated', 'green')] }),
          hearth: hearth({ sub: 'populates Gold + addrs' }),
          bindPanel: panel(400, 424, 'Business-populated & bound', [
            '+ Bind: client_id matches UCP-Agent',
            '+ Bind: token sub -> session + tok',
            '+ loyalty: Gold (provisional: false)',
            '+ buyer + opaque instruments[]',
          ]),
        },
        {
          authCall: link('compass', 'bindingBox', { label: 'Bearer + Agent', tone: 'amber' }),
          passBiz: link('bindingBox', 'hearth', { label: 'verified sub', tone: 'orange', heads: 'both' }),
          readDb: link('hearth', 'memberDb', {
            label: 'Gold + saved addrs',
            fromSide: 't',
            toSide: 'b',
            labelAt: 0.36,
            tone: 'violet',
            heads: 'both',
          }),
        },
        [
          { path: ['authCall', 'passBiz'], kind: 'sig', bounce: true, back: 'ucp', rate: 0.9 },
          { path: ['readDb'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.7 },
        ],
      ),
    },
    {
      short: '401 & Revoke',
      chapter: 'technique',
      title: 'Revoked or expired tokens return 401 identity_required safely',
      body: [
        'When Maya unlinks Compass, it calls RFC 7009 revocation (invalidating the refresh token and derived access tokens), while OpenID RISC signals merchant-side revocations.',
        'Any subsequent scope-gated call fails with HTTP <code>401</code>, <code>code: "identity_required"</code>, and <code>WWW-Authenticate</code> carrying <code>error="invalid_token"</code> plus RFC 9728 <code>resource_metadata</code>.',
        'Hearth &amp; Roam may include <code>continue_url</code> strictly for non-OAuth onboarding like terms acceptance, never a pre-baked OAuth authorize URL.',
        'Compass recovers by running a fresh PKCE link flow or falling back cleanly to guest checkout for un-gated items.',
      ],
      callout: {
        kind: 'warn',
        text: 'Never treat <code>continue_url</code> as a pre-built OAuth URL: the Platform must construct authorization requests with its own PKCE and <code>state</code>.',
      },
      changes: [
        '+ 401 identity_required, Hearth & Roam AS & 401 identity_required & fallback panel',
        '− Identity Binding zone, Bearer + Binding & Business-populated & bound panel',
        '~ Active scopes 2 → 0',
        '~ Member pricing Gold active → guest',
        '~ Token state Bearer bound → 401 revoked',
      ],
      metrics: {
        pwds: 0,
        scopes: 0,
        memberOk: 'guest',
        tok: { v: '401 revoked', tone: 'bad' },
      },
      scene: scene(
        {
          maya: maya({ sub: 'unlinks Compass' }),
          compass: compass({ sub: 'calls /revoke' }),
          revokeBox: box(400, 224, '401 identity_required', {
            icon: 'alert',
            tone: 'red',
            state: 'hot',
            sub: 'expired or RFC 7009 revoked',
            tags: [tag('invalid_token', 'red'), tag('0 active scopes', 'amber')],
          }),
          memberDb: memberDb({ state: 'dim', tags: [tag('locked', 'slate')] }),
          hearth: hearth({ tone: 'red', sub: '401 challenge' }),
          hearthAs: hearthAs({ sub: 'RFC 7009 + RISC' }),
          revokePanel: panel(400, 424, '401 identity_required & fallback', [
            '! POST /revoke kills refresh + access',
            '! 401 WWW-Auth: error=invalid_token',
            '+ continue_url: onboarding only',
            '+ Re-link PKCE or guest fallback',
          ]),
        },
        {
          unlink: link('maya', 'compass', { label: 'unlink', fromSide: 'b', toSide: 't', tone: 'slate' }),
          callStale: link('compass', 'revokeBox', { label: 'stale Bearer', style: 'fail' }),
          reject401: link('revokeBox', 'hearth', { label: '401 challenge', style: 'fail' }),
          revokeCall: link('compass', 'hearthAs', {
            label: 'POST /revoke',
            fromSide: 'b',
            toSide: 'l',
            style: 'dashed',
            tone: 'amber',
            labelAt: 0.42,
          }),
          dbLock: link('hearth', 'memberDb', {
            label: 'locked',
            fromSide: 't',
            toSide: 'b',
            labelAt: 0.36,
            style: 'dashed',
            tone: 'slate',
          }),
        },
        [
          { path: ['callStale', 'reject401'], kind: 'fail', rate: 0.9 },
          { path: ['revokeCall'], kind: 'sig', rate: 0.65 },
        ],
      ),
    },
    {
      short: 'Trade-offs',
      chapter: 'tradeoff',
      title: 'Balancing redirect friction, client setup, and token freshness',
      body: [
        'Direct OAuth introduces first-time browser redirect friction for Maya, whereas delegated IdP chaining avoids redirects only when both parties share a trusted provider and claims.',
        'Unlike permissionless HTTP Message Signatures over <code>/.well-known/ucp</code>, OAuth 2.0 adds per-merchant onboarding with <code>client_id</code> setup, exact <code>redirect_uri</code> checks, and asymmetric client keys.',
        'Short token lifetimes (such as <code>60</code>-second chained grants without refresh tokens) cap hijack windows and stale Gold tier state, but increase token-exchange round trips.',
      ],
      callout: {
        kind: 'insight',
        text: 'Use HTTP Message Signatures for permissionless merchant calls and add OAuth identity linking only when user-specific state or scopes require it.',
      },
      changes: [
        '+ Delegated IdP, Direct OAuth Path & OAuth linking trade-offs panel',
        '− 401 identity_required, Member & Order DB & 401 identity_required & fallback panel',
        '~ Active scopes 0 → 2',
        '~ Member pricing guest → Gold active',
        '~ Token state 401 revoked → short TTL',
      ],
      metrics: {
        pwds: 0,
        scopes: 2,
        memberOk: { v: 'Gold active', tone: 'good' },
        tok: 'short TTL',
      },
      scene: scene(
        {
          maya: maya({ sub: '1st-link redirect' }),
          compass: compass({ sub: 'manages client_id' }),
          delegatedIdp: delegatedIdp({ sub: '0 redirects if matched' }),
          directPath: box(400, 224, 'Direct OAuth Path', {
            icon: 'split',
            tone: 'teal',
            sub: 'direct PKCE vs IdP chain',
            tags: [tag('client onboarding', 'amber'), tag('TTL vs refresh', 'teal')],
          }),
          hearth: hearth({ sub: 'enforces TTL & aud' }),
          hearthAs: hearthAs({ sub: '60s grant · no refresh' }),
          tradeoffPanel: panel(400, 424, 'OAuth linking trade-offs', [
            '+ Redirects: 1st direct vs 0 IdP',
            '+ Setup: client_id + exact URI',
            '+ TTL: short freshness vs extra RTT',
            '+ Revoke: RFC 7009 + OpenID RISC',
          ]),
        },
        {
          directHop: link('maya', 'directPath', {
            label: '1st-time redirect',
            fromSide: 'r',
            toSide: 't',
            tone: 'slate',
          }),
          platCall: link('compass', 'directPath', {
            label: 'client_id + PKCE',
            fromSide: 'r',
            toSide: 'l',
            toShift: -10,
            tone: 'blue',
          }),
          chainTry: link('delegatedIdp', 'directPath', {
            label: 'JWT chain',
            fromSide: 'r',
            toSide: 'l',
            toShift: 14,
            mid: 0.42,
            labelAt: 0.38,
            style: 'dashed',
            tone: 'amber',
          }),
          toMerchant: link('directPath', 'hearth', {
            label: 'scoped Bearer',
            fromSide: 'r',
            fromShift: -10,
            toSide: 'l',
            toShift: -10,
            tone: 'orange',
          }),
          toAs: link('directPath', 'hearthAs', {
            label: 'token policy',
            fromSide: 'r',
            fromShift: 14,
            toSide: 'l',
            mid: 0.45,
            style: 'dashed',
            tone: 'amber',
          }),
        },
        [
          { path: ['platCall', 'toMerchant'], kind: 'sig', rate: 0.85 },
          { path: ['chainTry', 'toAs'], kind: 'profile', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Identity linking in UCP: five rules to remember',
      body: [
        '<ul class="takeaways">'
          + '<li><b>Zero shared passwords:</b> <code>dev.ucp.common.identity_linking</code> uses RFC 8414/9728 discovery, PKCE <code>S256</code>, and RFC 9207 <code>iss</code> checks instead of credential replay.</li>'
          + '<li><b>Direct OAuth plus delegated IdPs:</b> Direct OAuth is always available; <code>config.providers</code> adds optional RFC 8693 + RFC 7523 JWT grant chaining without browser redirects.</li>'
          + '<li><b>Least-privilege scopes:</b> <code>config.scopes</code> gates user operations as <code>{capability}:{scope}</code>; missing scopes return <code>403</code> <code>insufficient_scope</code> with the full scope list for incremental auth.</li>'
          + '<li><b>Identity Binding and member data:</b> Verify <code>UCP-Agent</code> against client auth plus <code>sub</code> before returning Gold <code>loyalty</code>, saved <code>buyer</code> fields, or opaque instruments.</li>'
          + '<li><b>Clean revocation and fallback:</b> Support RFC 7009 revocation and recover from <code>401</code> <code>identity_required</code> via fresh PKCE or non-OAuth <code>continue_url</code>.</li>'
          + '</ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>HTTP Message Signatures (RFC 9421) &amp; Key Rotation</b>. Permissionless cryptographic identity using /.well-known/ucp JWK keys and zero-downtime rotation.',
      },
      changes: [
        '+ OAuth + Binding, Member & Order DB & Identity linking checklist panel',
        '− Direct OAuth Path & OAuth linking trade-offs panel',
        '~ Token state short TTL → Bearer bound',
      ],
      metrics: {
        pwds: 0,
        scopes: 2,
        memberOk: { v: 'Gold active', tone: 'good' },
        tok: { v: 'Bearer bound', tone: 'good' },
      },
      scene: scene(
        {
          maya: maya({ sub: 'consents · 0 pwds' }),
          compass: compass({ tags: [tag('PKCE + client_id', 'blue')] }),
          delegatedIdp: delegatedIdp({ sub: 'optional RFC 8693' }),
          authHub: box(400, 224, 'OAuth + Binding', {
            icon: 'shield',
            tone: 'amber',
            sub: 'PKCE S256 · scopes · sub',
            tags: [tag('403 delta', 'amber'), tag('401 revoke', 'teal')],
          }),
          memberDb: memberDb({ tags: [tag('Gold hydrated', 'green')] }),
          hearth: hearth({ sub: 'MoR · member state' }),
          hearthAs: hearthAs({ sub: 'RFC 8414 · 7523 · 7009' }),
          recapPanel: panel(400, 424, 'Identity linking checklist', [
            '+ RFC 8414/9728 + iss match',
            '+ Direct PKCE S256 or IdP chain',
            '+ Scoped Bearer + Identity Binding',
            '+ 403 incremental / 401 re-link',
          ]),
        },
        {
          consent: link('maya', 'authHub', { label: 'consent', fromSide: 'r', toSide: 't', tone: 'slate' }),
          chain: link('delegatedIdp', 'authHub', {
            label: 'JWT grant',
            fromSide: 'r',
            toSide: 'l',
            toShift: 14,
            mid: 0.42,
            labelAt: 0.38,
            style: 'dashed',
            tone: 'amber',
          }),
          call: link('compass', 'authHub', {
            label: 'Bearer + Agent',
            fromSide: 'r',
            toSide: 'l',
            toShift: -10,
            tone: 'blue',
          }),
          toBiz: link('authHub', 'hearth', {
            label: 'bound sub',
            fromSide: 'r',
            fromShift: -10,
            toSide: 'l',
            toShift: -10,
            tone: 'orange',
            heads: 'both',
          }),
          toAs: link('authHub', 'hearthAs', {
            label: 'token / revoke',
            fromSide: 'r',
            fromShift: 14,
            toSide: 'l',
            mid: 0.45,
            style: 'dashed',
            tone: 'amber',
          }),
          readDb: link('hearth', 'memberDb', {
            label: 'Gold + orders',
            fromSide: 't',
            toSide: 'b',
            labelAt: 0.36,
            tone: 'violet',
            heads: 'both',
          }),
        },
        [
          { path: ['call', 'toBiz'], kind: 'sig', bounce: true, back: 'ucp', rate: 0.9 },
          { path: ['readDb'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.65 },
          { path: ['chain', 'toAs'], kind: 'profile', rate: 0.55 },
        ],
      ),
    },
  ],
};
