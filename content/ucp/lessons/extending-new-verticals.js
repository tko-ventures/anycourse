import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Cast: Compass (Platform), Hearth & Roam (Business / author), giftwrap.json,
// Authority Binding, allOf Composer, ucp-schema CLI, and cross-vertical ecosystem nodes.
const compass = (x = 95, y = 170, o = {}) =>
  box(x, y, 'Compass', { icon: 'globe', tone: 'blue', sub: 'Platform', ...o });
const hearth = (x = 685, y = 170, o = {}) =>
  box(x, y, 'Hearth & Roam', { icon: 'cart', tone: 'orange', sub: 'Business · author', ...o });
const extSchema = (x = 395, y = 170, o = {}) =>
  box(x, y, 'giftwrap.json', { icon: 'file', tone: 'teal', sub: 'com.hearthandroam.*', ...o });
const auth = (x = 365, y = 170, o = {}) =>
  box(x, y, 'Authority Binding', { icon: 'shield', tone: 'amber', sub: 'host provenance', ...o });
const composer = (x = 400, y = 170, o = {}) =>
  box(x, y, 'allOf Composer', { icon: 'merge', tone: 'blue', sub: 'Draft 2020-12', ...o });
const ucpCli = (x = 400, y = 165, o = {}) =>
  box(x, y, 'ucp-schema CLI', { icon: 'shield', tone: 'amber', sub: 'resolve + validate', ...o });

export default {
  id: 'extending-new-verticals',
  title: 'Authoring Custom Extensions & New Verticals',
  summary: 'Domain-bound custom extensions, open Draft 2020-12 schemas, cross-vertical primitives, and ucp-schema tests.',
  minutes: 11,
  level: 'advanced',
  metrics: [
    { key: 'breaks', label: 'Schema breaks', better: 'lower' },
    { key: 'checks', label: 'Schema checks' },
    { key: 'authOk', label: 'Authority pass' },
    { key: 'extFields', label: 'Custom fields' },
  ],
  legend: ['profile', 'ucp', 'sig', 'fail'],
  goals: [
    { text: 'How vertical capability domains and reverse-domain custom extensions fit UCP', step: 1 },
    { text: 'Why namespace hijack and CDN drift fail Authority Binding pre-fetch', step: 2 },
    { text: 'How domain hosting, extends, $defs, and version range bounds work', step: 3 },
    { text: 'Why root-array anti-pattern, closed objects, and enums break allOf', step: 5 },
    { text: 'How open Draft 2020-12 hygiene keeps extensions forward-compatible', step: 6 },
    { text: 'How new verticals reuse common types, binding, actions, policies, and checks', step: 7 },
  ],
  quiz: [
    {
      q: 'Hearth &amp; Roam publishes <code>com.hearthandroam.giftwrap</code> (<code>2026-05-01</code>) and hosts <code>giftwrap.json</code> on <code>cdn.thirdparty.example</code> with <code>requires.capabilities["dev.ucp.shopping.checkout"]: { min: "2026-04-08" }</code>. What does Compass do during discovery?',
      options: [
        'Fetch giftwrap.json over HTTPS and validate checkout payloads if requires passes',
        'Accept the extension anyway as long as the spec URL points to Hearth & Roam',
        'Reject the extension pre-fetch because the reversed CDN host fails Authority Binding',
        'Downgrade dev.ucp.shopping.checkout to 2026-04-08 so the extension can load',
      ],
      answer: 2,
      why: 'Authority Binding checks the <code>schema</code> URL host before fetching: reversing <code>cdn.thirdparty.example</code> does not prefix <code>com.hearthandroam.giftwrap</code>, so Compass rejects it pre-fetch. The <code>spec</code> host is not authority-bound, and <code>requires</code> verifies selected versions only after binding.',
    },
    {
      q: 'While prototyping a gift-wrap collection schema, an engineer sets <code>"type": "array"</code> at the schema root and adds <code>"additionalProperties": false</code> on checkout objects. Why do composed checkouts fail?',
      options: [
        'Root arrays block allOf injection and ucp metadata, while closed objects reject sibling extensions',
        'JSON Schema Draft 2020-12 prohibits arrays inside nested line_items or totals fields',
        'Closed objects remove ucp_request annotations while root arrays disable Authority Binding',
        'Root arrays require closed enum values before ucp-schema can resolve any $defs entry',
      ],
      answer: 0,
      why: 'Extensions inject <code>properties</code> via <code>allOf</code> onto objects, and only structured objects host ambient <code>ucp</code> (the <b>root-array anti-pattern</b> documented on <b>Draft <code>main@6ebfda2</code></b>). Setting <code>additionalProperties: false</code> causes the closed <code>allOf</code> branch to reject sibling extension fields.',
    },
    {
      q: 'Hearth &amp; Roam integrates a partner booking flow using <code>dev.ucp.lodging.booking</code> (<b>Draft <code>main@6ebfda2</code></b>) alongside VaultPay tokens and ClearSettle. Why can VaultPay and ClearSettle handle this new vertical without rewriting tokenization?',
      options: [
        'Lodging schemas embed raw card fields inside booking_confirmation so token binding is skipped',
        'Draft verticals bypass capability negotiation and copy retail checkout.json schemas verbatim',
        'UCP requires every Technical Council to register a separate payment tokenizer per vertical',
        'New verticals reuse common/ types, polymorphic token binding, policies[], and the 6-state lifecycle',
      ],
      answer: 3,
      why: 'New verticals such as Food and Lodging (<b>Draft <code>main@6ebfda2</code></b>) and future B2B or Local Services specs reuse <code>common/</code> types, polymorphic token <code>binding</code> (<code>type</code> + <code>id</code>), <code>actions{}</code>, <code>policies[]</code>, and the 6-state lifecycle rather than inventing vertical payment plumbing.',
    },
    {
      q: '<code>com.hearthandroam.giftwrap</code> passes all four <code>ucp-schema</code> and conformance fixture checks, yet Compass’s Platform Profile omits it. How can Maya still choose custom gift wrapping at checkout?',
      options: [
        'Compass auto-activates any valid com.* extension found in Hearth & Roam’s /.well-known/ucp',
        'Hearth & Roam triggers requires_escalation with Embedded Protocol or continue_url for custom UX',
        'Hearth & Roam renames the extension into dev.ucp.shopping to force automatic Platform support',
        'Compass injects giftwrap fields anyway because checkout.json sets additionalProperties: true',
      ],
      answer: 1,
      why: 'Custom <code>com.*</code> extensions activate only when both parties advertise them during capability intersection. When a Platform has not opted in, Hearth &amp; Roam can surface bespoke UI via <code>requires_escalation</code> (Embedded Protocol or <code>continue_url</code>) instead of claiming <code>dev.ucp.*</code>.',
    },
  ],
  steps: [
    {
      short: 'Goal',
      chapter: 'setup',
      title: 'Hearth & Roam designs a custom extension alongside new verticals',
      body: [
        'Hearth &amp; Roam wants Compass to support gift wrapping on orders: box style, a gift note, and hiding slip prices. Instead of a bespoke API, engineers design <code>com.hearthandroam.giftwrap</code> over <code>dev.ucp.shopping.checkout</code>.',
        'Across UCP, specialized sectors also define <span class="term">vertical capability</span> contracts: domain-specific schemas scoped to one industry’s workflow, built on shared UCP core rules.',
        'Core authoring rules here pin to UCP <code>v2026-08-25</code>. Sector additions like <code>dev.ucp.food.checkout</code>, <code>dev.ucp.lodging.booking</code>, and chartered B2B Procurement and Local Services Technical Councils sit on <b>Draft (<code>main@6ebfda2</code>)</b>.',
      ],
      callout: {
        kind: 'insight',
        text: 'Capabilities in <b>Draft (<code>main@6ebfda2</code>)</b> preview upcoming verticals and authoring guidance; never advertise <code>"draft"</code> in public discovery profiles.',
      },
      metrics: { breaks: 0, checks: 0, authOk: 'pending', extFields: 0 },
      scene: scene(
        {
          hearth: hearth(105, 175, { sub: 'authors extension' }),
          extDraft: extSchema(375, 175, { tags: [tag('v2026-08-25 base', 'teal')] }),
          verticalsZone: zone(670, 175, 235, 225, 'UCP Verticals', { tone: 'pink', sub: 'Draft @ 6ebfda2' }),
          shopNode: box(670, 122, 'Shopping', { icon: 'cart', tone: 'orange', sub: 'v2026-08-25' }),
          draftNode: box(670, 226, 'Food & Lodging', { icon: 'layers', tone: 'pink', sub: 'Draft (main@6ebfda2)' }),
          planPanel: panel(400, 405, 'Extension & TC ecosystem', [
            '+ custom: com.hearthandroam.giftwrap',
            '+ retail: dev.ucp.shopping (08-25)',
            '# Draft:  food.*, lodging.* (6ebfda2)',
            '# Draft:  B2B & Local Services TCs',
          ]),
        },
        {
          author: link('hearth', 'extDraft', { label: 'drafts schema', tone: 'orange' }),
          attach: link('extDraft', 'shopNode', { label: 'extends checkout', tone: 'teal', fromSide: 'r', toSide: 'l' }),
        },
        [{ path: ['author', 'attach'], kind: 'profile', rate: 0.8 }],
      ),
    },
    {
      short: 'Bad origin',
      chapter: 'problem',
      title: 'Namespace hijack and CDN drift fail Authority Binding',
      body: [
        'Before writing fields, an engineer tries two shortcuts: claiming <code>dev.ucp.*</code> under <code>dev.ucp.shopping</code> for gift wrap, or hosting <code>giftwrap.json</code> on a shared CDN at <code>cdn.thirdparty.example</code>.',
        'Both fail at discovery time. The <code>dev.ucp.*</code> namespace is reserved strictly for the UCP governing body and its Technical Councils, never individual merchants.',
        'Before Compass fetches any remote schema, Authority Binding reverses the <code>schema</code> URL host and checks for an exact match or dot-aligned prefix. Because neither host owns that namespace, Compass rejects both pre-fetch.',
      ],
      callout: {
        kind: 'warn',
        text: 'Even a CDN subdomain under your own domain (such as <code>cdn.hearthandroam.com</code>) fails if its reversed host does not prefix the capability name.',
      },
      changes: [
        '+ Compass, Authority Binding, and Why Authority Binding rejects panel',
        '+ cdn.thirdparty.example & dev.ucp.shopping hijack (rejected)',
        '− Hearth & Roam, giftwrap.json, UCP Verticals zone, Shopping, Food & Lodging, and Extension & TC ecosystem panel',
        '~ Authority pass pending → rejected',
      ],
      metrics: { breaks: 0, checks: 0, authOk: { v: 'rejected', tone: 'bad' }, extFields: 0 },
      scene: scene(
        {
          compass: compass(95, 170, { tags: [tag('pre-fetch check', 'amber')] }),
          auth: auth(365, 170, { sub: 'host vs name' }),
          badHost: box(675, 108, 'cdn.thirdparty.example', {
            icon: 'alert',
            tone: 'red',
            state: 'down',
            sub: 'giftwrap.json',
            tags: [tag('prefix mismatch', 'red')],
          }),
          hijackHost: box(675, 232, 'dev.ucp.shopping hijack', {
            icon: 'alert',
            tone: 'red',
            state: 'down',
            sub: 'reserved dev.ucp.*',
            tags: [tag('not ucp.dev', 'red')],
          }),
          badPanel: panel(400, 395, 'Why Authority Binding rejects', [
            '! dev.ucp.* reserved for ucp.dev',
            '! cdn.thirdparty.example != vendor',
            '! cdn.example.com != com.example',
            '# MUST NOT fetch or activate',
          ]),
        },
        {
          toAuth: link('compass', 'auth', { label: 'verify schema URL', tone: 'amber' }),
          toCdn: link('auth', 'badHost', { label: 'host mismatch', style: 'fail', fromSide: 'r', fromShift: -10, toSide: 'l' }),
          toUcp: link('auth', 'hijackHost', { label: 'hijack blocked', style: 'fail', fromSide: 'r', fromShift: 10, toSide: 'l' }),
        },
        [
          { path: ['toAuth', 'toCdn'], kind: 'fail', rate: 0.7 },
          { path: ['toAuth', 'toUcp'], kind: 'fail', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Bound schema',
      chapter: 'solution',
      title: 'Host under your domain with extends, $defs, and requires',
      body: [
        'Hearth &amp; Roam hosts <code>giftwrap.json</code> under its own domain (<code>https://hearthandroam.example</code> at <code>/schemas/giftwrap.json</code>). Top-level <code>name</code> is <code>com.hearthandroam.giftwrap</code> with an independent author <code>version</code> (<code>"2026-05-01"</code>).',
        'Authority Binding reverses DNS labels strictly: production <code>com.hearthandroam.*</code> binds to <code>hearthandroam.com</code>, while doc host <code>hearthandroam.example</code> reverses to <code>example.hearthandroam</code>.',
        'To extend checkout (and <code>dev.ucp.shopping.fulfillment</code>), it declares <code>extends</code> and wraps <code>checkout.json</code> inside <code>$defs["dev.ucp.shopping.checkout"]</code> via <code>allOf</code>. A <span class="term">version range</span> in <code>requires</code> sets inclusive <code>min</code> and optional <code>max</code> dates on <code>protocol</code> and <code>capabilities</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'Every parent in <code>extends</code> needs a matching <code>$defs</code> key, and every key in <code>requires.capabilities</code> must be a subset of those <code>$defs</code> keys.',
      },
      changes: [
        '+ Hearth & Roam Host zone, giftwrap.json, Hearth & Roam, and bound panel',
        '− cdn.thirdparty.example, dev.ucp.shopping hijack, and Why Authority Binding rejects panel',
        '~ Authority pass rejected → bound',
        '~ Schema checks 0 → 1',
        '~ Custom fields 0 → 3',
      ],
      metrics: { breaks: 0, checks: 1, authOk: { v: 'bound', tone: 'good' }, extFields: 3 },
      scene: scene(
        {
          compass: compass(85, 165),
          auth: auth(335, 118, { sub: 'domain + requires', tags: [tag('provenance ok', 'green')] }),
          hearthZone: zone(665, 175, 255, 240, 'Hearth & Roam Host', { tone: 'orange', sub: 'domain-aligned' }),
          extSchema: extSchema(665, 115, { sub: 'v2026-05-01 · 3 fields', tags: [tag('bound', 'green')] }),
          hearth: hearth(665, 248, { sub: 'com.hearthandroam.*' }),
          boundPanel: panel(400, 405, 'giftwrap.json (bound + requires)', [
            '+ host: hearthandroam.example',
            '+ name: com.hearthandroam.giftwrap',
            '+ version: "2026-05-01" (author)',
            '+ $defs[dev.ucp.shopping.checkout]',
            '+   allOf: [checkout.json, wrap]',
            '+ requires: protocol + caps',
          ]),
        },
        {
          toAuth: link('compass', 'auth', { label: 'check host', tone: 'amber', fromSide: 't', toSide: 'l' }),
          fetchExt: link('auth', 'extSchema', { label: 'GET giftwrap.json', tone: 'teal', fromSide: 'r', toSide: 'l' }),
          callBiz: link('compass', 'hearth', { label: 'allOf checkout', tone: 'blue', fromSide: 'b', toSide: 'l' }),
        },
        [
          { path: ['toAuth', 'fetchExt'], kind: 'profile', bounce: true, back: 'sig', rate: 0.75 },
          { path: ['callBiz'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.85 },
        ],
      ),
    },
    {
      short: 'Root array',
      chapter: 'problem',
      title: 'Root-array schemas break allOf composition and ucp metadata',
      body: [
        'Next, an engineer models a gift-wrap collection as a standalone array schema (<code>"type": "array"</code> at the root) instead of a JSON object.',
        'On <b>Draft (<code>main@6ebfda2</code>)</b>, UCP’s authoring guide explicitly bans this <span class="term">root-array anti-pattern</span>. Capability, extension, and composite schemas must use <code>"type": "object"</code> at the root.',
        'Bare arrays break three mechanisms: <code>allOf</code> injects <code>properties</code> only onto objects, and only structured objects host ambient <code>ucp</code> (such as <code>request_constraints</code>). Nor can you add summary or cursor fields later without breaking the wire shape.',
      ],
      callout: {
        kind: 'warn',
        text: 'Reserve standalone array types (such as <code>common/types/totals.json</code>) strictly for shared array-level <code>contains</code> rules over a singular item schema.',
      },
      changes: [
        '+ allOf Composer (blocked) and Root-array anti-pattern panel',
        '− Compass, Authority Binding, Hearth & Roam Host zone, and bound panel',
        '~ Schema breaks 0 → 1',
      ],
      metrics: { breaks: { v: 1, tone: 'warn' }, checks: 1, authOk: { v: 'bound', tone: 'good' }, extFields: 3 },
      scene: scene(
        {
          extSchema: extSchema(125, 170, {
            tone: 'red',
            state: 'hot',
            sub: 'root: type "array"',
            tags: [tag('anti-pattern', 'red')],
          }),
          composer: composer(400, 170, {
            tone: 'red',
            state: 'down',
            tags: [tag('cannot merge', 'red')],
          }),
          hearth: hearth(685, 170, {
            tone: 'red',
            state: 'down',
            sub: 'broken payload',
          }),
          rootArrPanel: panel(400, 392, 'Root-array anti-pattern (6ebfda2)', [
            '! root "type": "array" blocks:',
            '! 1) allOf property injection',
            '! 2) ambient ucp metadata block',
            '! 3) sibling summaries or cursors',
            '# wire shape [ ] -> {items} breaks',
          ]),
        },
        {
          toComp: link('extSchema', 'composer', { label: 'type: array', style: 'fail' }),
          toBiz: link('composer', 'hearth', { label: 'no ucp / allOf', style: 'fail' }),
        },
        [{ path: ['toComp'], kind: 'fail', rate: 0.9 }],
      ),
    },
    {
      short: 'Closed doors',
      chapter: 'problem',
      title: 'Closed objects and closed enums lock out future evolution',
      body: [
        'Even with an object root, setting <code>"additionalProperties": false</code> or closed <code>enum</code> / <code>oneOf</code> sets two more composition traps.',
        'In JSON Schema Draft 2020-12, each <code>allOf</code> branch evaluates payloads independently. A closed object rejects sibling fields added by other extensions or ambient <code>ucp</code>.',
        'Closed <code>enum</code> and <code>oneOf</code> lists are one-way doors: <code>allOf</code> intersects rather than unions their members. Strict generated clients also crash when a server adds a new wrap style like <code>"furoshiki"</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'Use strict <code>enum</code> or <code>oneOf</code> only for fixed protocol sets like the six checkout <code>status</code> values, where unknown states indicate a broken state machine.',
      },
      changes: [
        '+ Client Codegen (Quicktype) and 3 traps panel',
        '− Hearth & Roam and Root-array anti-pattern panel',
        '~ Schema breaks 1 → 3',
      ],
      metrics: { breaks: { v: 3, tone: 'bad' }, checks: 1, authOk: { v: 'bound', tone: 'good' }, extFields: 3 },
      scene: scene(
        {
          extSchema: extSchema(110, 170, {
            tone: 'red',
            state: 'hot',
            sub: 'closed props + enum',
            tags: [tag('3 traps', 'red')],
          }),
          composer: composer(385, 170, {
            tone: 'red',
            state: 'down',
            sub: 'sibling clash',
            tags: [tag('allOf rejects', 'red')],
          }),
          codegen: box(685, 170, 'Client Codegen', {
            icon: 'code',
            tone: 'red',
            state: 'down',
            sub: 'Quicktype / Go / Java',
            tags: [tag('unknown enum err', 'red')],
          }),
          trapsPanel: panel(400, 395, '3 traps breaking schema evolution', [
            '! 1. root type: "array" (6ebfda2)',
            '! 2. additionalProperties: false',
            '!    blocks sibling allOf fields',
            '! 3. closed enum / oneOf:',
            '!    allOf intersects, codegen fails',
          ]),
        },
        {
          toComp: link('extSchema', 'composer', { label: 'blocks siblings', style: 'fail' }),
          toCode: link('composer', 'codegen', { label: 'enum break', style: 'fail' }),
        },
        [
          { path: ['toComp'], kind: 'fail', rate: 0.8 },
          { path: ['toCode'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Open hygiene',
      chapter: 'solution',
      title: 'Open Draft 2020-12 hygiene keeps extensions composable',
      body: [
        'Hearth &amp; Roam fixes all three breaks using open Draft 2020-12 hygiene. Root and container schemas use <code>"type": "object"</code> with open properties (omitting <code>additionalProperties: false</code>).',
        'Wrap style becomes an open string vocabulary with <code>examples</code> and a tolerant-reader rule. Wrapping fees use minor-unit integer cents via <code>amount.json</code> (four custom fields total), and weights use sale-basis integer steps.',
        'Directional annotations (<code>ucp_request</code> per operation and <code>ucp_response</code> on write-only inputs) filter request vs response fields while <code>allOf</code> injects <code>giftwrap</code> cleanly onto <code>checkout.json</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'For Business-authored entities with no Platform write path (such as <code>order.json</code>), omit <code>ucp_request</code> entirely: its <code>required</code> array defines the response contract.',
      },
      changes: [
        '+ Hearth & Roam and Open Draft 2020-12 schema hygiene panel',
        '− Client Codegen and 3 traps panel',
        '~ Schema breaks 3 → 0',
        '~ Schema checks 1 → 2',
        '~ Custom fields 3 → 4',
      ],
      metrics: { breaks: 0, checks: 2, authOk: { v: 'bound', tone: 'good' }, extFields: 4 },
      scene: scene(
        {
          extSchema: extSchema(125, 165, {
            sub: 'Draft 2020-12 open',
            tags: [tag('0 breaks', 'green')],
          }),
          composer: composer(400, 165, {
            sub: 'open object merge',
            tags: [tag('ucp_request/resp', 'teal')],
          }),
          hearth: hearth(685, 165, {
            sub: 'composed checkout',
            tags: [tag('4 wrap fields', 'green')],
          }),
          hygienePanel: panel(400, 392, 'Open Draft 2020-12 schema hygiene', [
            '+ root: "type": "object" (open)',
            '+ style: string + examples (no enum)',
            '+ fee_cents: integer minor units',
            '+ ucp_request: create/update opt',
            '+ allOf injects giftwrap cleanly',
          ]),
        },
        {
          toComp: link('extSchema', 'composer', { label: 'allOf + open', tone: 'teal' }),
          toBiz: link('composer', 'hearth', { label: 'valid checkout', tone: 'orange' }),
        },
        [{ path: ['toComp', 'toBiz'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.9 }],
      ),
    },
    {
      short: 'Reuse core',
      chapter: 'technique',
      title: 'New verticals reuse common types, binding, actions, and policies',
      body: [
        'New UCP verticals never reinvent payments, signatures, locations, or state machines. Every vertical capability composes over shared <code>common/</code> schemas rather than duplicating plumbing.',
        'Shopping (<code>v2026-08-25</code>), Food (<code>dev.ucp.food.checkout</code>), and Lodging (<code>dev.ucp.lodging.booking</code>) on <b>Draft (<code>main@6ebfda2</code>)</b> reuse <code>common/</code> types (<code>totals.json</code>, <code>payment.json</code>, <code>link.json</code>). Chartered B2B Procurement and Local Services TCs follow the same rule.',
        'They also share polymorphic token <code>binding</code> (<code>type</code> + <code>id</code>), horizontal <code>actions{}</code> maps, and declarative <code>policies[]</code>. The 6-state lifecycle (<code>incomplete</code> → <code>requires_escalation</code> → <code>ready_for_complete</code> → <code>complete_in_progress</code> → <code>completed</code> / <code>canceled</code>) stays uniform too.',
      ],
      callout: {
        kind: 'insight',
        text: 'Because tokenizers match polymorphic <code>binding.type</code> as an opaque capability ID, VaultPay and ClearSettle handle Food, Lodging, and future verticals unchanged.',
      },
      changes: [
        '+ dev.ucp.shopping, Food & Lodging, and B2B & Local TCs vertical nodes',
        '+ Shared UCP Core Primitives zone (common/ types, Token binding, 6-state + RFC 9421, and reuse panel)',
        '− giftwrap.json, allOf Composer, Hearth & Roam, and Open Draft 2020-12 schema hygiene panel',
      ],
      metrics: { breaks: 0, checks: 2, authOk: { v: 'bound', tone: 'good' }, extFields: 4 },
      scene: scene(
        {
          shopVert: box(150, 102, 'dev.ucp.shopping', { icon: 'cart', tone: 'orange', sub: 'v2026-08-25' }),
          foodLodge: box(400, 102, 'Food & Lodging', { icon: 'layers', tone: 'pink', sub: 'Draft (main@6ebfda2)' }),
          newTcs: box(650, 102, 'B2B & Local TCs', { icon: 'service', tone: 'violet', sub: 'chartered (6ebfda2)' }),
          coreZone: zone(400, 335, 720, 235, 'Shared UCP Core Primitives', {
            tone: 'teal',
            sub: 'reused by all verticals',
          }),
          commonBox: box(150, 282, 'common/ types', { icon: 'file', tone: 'teal', sub: 'amount, totals, payment' }),
          bindBox: box(400, 282, 'Token binding', { icon: 'key', tone: 'violet', sub: 'type + opaque id' }),
          lifeBox: box(650, 282, '6-state + RFC 9421', { icon: 'shield', tone: 'amber', sub: 'actions{}, policies[]' }),
          reusePanel: panel(400, 395, 'What new verticals do NOT reinvent', [
            '+ payments, PCI handlers, signatures',
            '+ 6 checkout/booking states + errors',
            '+ REST / MCP / A2A / EP bindings',
          ]),
        },
        {
          l1: link('shopVert', 'commonBox', { label: 'reuses', tone: 'orange', fromSide: 'b', toSide: 't' }),
          l2: link('foodLodge', 'bindBox', { label: 'reuses', tone: 'pink', fromSide: 'b', toSide: 't' }),
          l3: link('newTcs', 'lifeBox', { label: 'reuses', tone: 'violet', fromSide: 'b', toSide: 't' }),
        },
        [
          { path: ['l1'], kind: 'ucp', rate: 0.7 },
          { path: ['l2'], kind: 'profile', rate: 0.7 },
          { path: ['l3'], kind: 'sig', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'ucp-schema',
      chapter: 'technique',
      title: 'Resolve and validate profiles and payloads with ucp-schema',
      body: [
        'Before publishing, Hearth &amp; Roam validates <code>giftwrap.json</code> with UCP’s <code>ucp-schema</code> resolver (installed via <code>cargo install ucp-schema</code>) and validation scripts.',
        'First, the tool checks self-describing metadata (<code>name</code>, <code>version</code>, <code>$defs</code> keys matching <code>extends</code>) and validates discovery snippets against the three entity variants: <code>platform_schema</code>, <code>business_schema</code>, and <code>response_schema</code>.',
        'Next, it resolves <code>checkout.json</code> plus <code>$defs["dev.ucp.shopping.checkout"]</code> via <code>allOf</code>, validating create, update, read, and complete payloads under <code>ucp_request</code> and <code>ucp_response</code> rules.',
      ],
      callout: {
        kind: 'tip',
        text: 'In UCP specs, CI runs <code>ucp-schema</code> on every JSON example via HTML comment annotations so prose examples and schemas never drift.',
      },
      changes: [
        '+ giftwrap.json, ucp-schema CLI, Composed Checkout, and validation stages panel',
        '− dev.ucp.shopping, Food & Lodging, B2B & Local TCs, and Shared UCP Core Primitives zone (common/ types, Token binding, 6-state + RFC 9421, What new verticals do NOT reinvent panel)',
        '~ Schema checks 2 → 3',
      ],
      metrics: { breaks: 0, checks: 3, authOk: { v: 'bound', tone: 'good' }, extFields: 4 },
      scene: scene(
        {
          extSchema: extSchema(115, 165, { sub: 'schema + $defs' }),
          ucpCli: ucpCli(400, 165, { tags: [tag('3/4 checks pass', 'teal')] }),
          composed: box(685, 165, 'Composed Checkout', {
            icon: 'layers',
            tone: 'orange',
            sub: 'create / update / read',
            tags: [tag('profiles + payloads', 'green')],
          }),
          cliPanel: panel(400, 392, 'ucp-schema validation stages', [
            '+ 1. metadata: name, version, $defs',
            '+ 2. variants: platform / biz / resp',
            '+ 3. allOf compose + directional dir',
            '# cargo install ucp-schema (CI)',
          ]),
        },
        {
          feedSchema: link('extSchema', 'ucpCli', { label: 'resolve $defs', tone: 'teal' }),
          valOut: link('ucpCli', 'composed', { label: 'validate 4 ops', tone: 'amber' }),
        },
        [{ path: ['feedSchema', 'valOut'], kind: 'profile', bounce: true, back: 'sig', rate: 0.9 }],
      ),
    },
    {
      short: 'Fixtures',
      chapter: 'technique',
      title: 'Ship conformance fixtures so Platforms interop on day one',
      body: [
        'Schema linting alone does not prove cross-platform behavior. Hearth &amp; Roam ships a conformance fixture pack alongside <code>giftwrap.json</code> so Platforms like Compass can test locally without guesswork.',
        'The suite checks four cases: composed profile variants, valid and invalid payloads, open-string tolerance, and <code>requires</code> boundary dates. Below minimum bounds, <code>giftwrap</code> drops cleanly.',
        'With all four schema and conformance checks green, third-party integrators validate against exact wire expectations before production launch.',
      ],
      callout: {
        kind: 'insight',
        text: 'Including an unknown open-string fixture (such as a future wrap style) confirms Compass’s generated DTOs ignore new values without crashing.',
      },
      changes: [
        '+ Conformance Pack and 4-part conformance fixture suite panel',
        '− Composed Checkout and ucp-schema validation stages panel',
        '~ Schema checks 3 → 4',
      ],
      metrics: { breaks: 0, checks: { v: 4, tone: 'good' }, authOk: { v: 'bound', tone: 'good' }, extFields: 4 },
      scene: scene(
        {
          extSchema: extSchema(115, 165, { sub: '2026-05-01 · bound' }),
          ucpCli: ucpCli(400, 165, { sub: 'CI + local runner', tags: [tag('4/4 checks pass', 'green')] }),
          fixtures: box(685, 165, 'Conformance Pack', {
            icon: 'table',
            tone: 'teal',
            sub: 'Compass test suite',
            tags: [tag('interop ready', 'green')],
          }),
          fixPanel: panel(400, 392, '4-part conformance fixture suite', [
            '+ 1. platform / biz / resp profiles',
            '+ 2. composed allOf request/response',
            '+ 3. requires min/max boundary gate',
            '+ 4. unknown string tolerant reader',
          ]),
        },
        {
          feedSchema: link('extSchema', 'ucpCli', { label: 'schema + $defs', tone: 'teal' }),
          runPack: link('ucpCli', 'fixtures', { label: 'run 4 fixtures', tone: 'teal', heads: 'both' }),
        },
        [{ path: ['feedSchema', 'runPack'], kind: 'sig', bounce: true, back: 'profile', rate: 0.9 }],
      ),
    },
    {
      short: 'Opt-in cost',
      chapter: 'tradeoff',
      title: 'Custom extensions require explicit Platform opt-in',
      body: [
        'Even a well-formed <code>com.hearthandroam.giftwrap</code> schema carries an adoption tradeoff. Capability negotiation activates an extension only when <b>both</b> Hearth &amp; Roam and Compass advertise it.',
        'Most general-purpose AI Platforms will not maintain custom UI or tool logic for one merchant’s private namespace. When Compass omits <code>giftwrap</code>, intersection drops it silently.',
        'For bespoke UX such as custom gift engraving across any Platform, hand off via Embedded Protocol or <code>continue_url</code> instead. Reserve custom <code>com.*</code> schemas for partner integrations, and bring sector-wide capabilities to a UCP Technical Council.',
      ],
      callout: {
        kind: 'warn',
        text: 'Never mint a custom <code>com.*</code> extension to reimplement a standard <code>dev.ucp.*</code> capability: Platforms already support the shared specification.',
      },
      changes: [
        '+ Compass, Capability Gate, EP / continue_url, Hearth & Roam, and When to mint com.* vs alternatives panel',
        '− giftwrap.json, ucp-schema CLI, Conformance Pack, and 4-part conformance fixture suite panel',
      ],
      metrics: { breaks: 0, checks: 4, authOk: { v: 'bound', tone: 'good' }, extFields: 4 },
      scene: scene(
        {
          compass: compass(95, 175, {
            sub: 'no giftwrap opt-in',
            tags: [tag('core checkout only', 'amber')],
          }),
          negotiator: box(385, 110, 'Capability Gate', {
            icon: 'filter',
            tone: 'amber',
            sub: 'drops unopted ext',
            tags: [tag('giftwrap pruned', 'amber')],
          }),
          epHandoff: box(385, 248, 'EP / continue_url', {
            icon: 'phone',
            tone: 'teal',
            sub: 'fallback UX path',
            tags: [tag('works on any host', 'green')],
          }),
          hearth: hearth(685, 175, { sub: 'offers giftwrap' }),
          tradePanel: panel(400, 400, 'When to mint com.* vs alternatives', [
            '! com.* needs explicit Platform opt-in',
            '+ bespoke UI -> EP / continue_url',
            '+ standard need -> reuse dev.ucp.*',
            '+ new sector -> propose UCP TC spec',
          ]),
        },
        {
          optGate: link('compass', 'negotiator', { label: 'omits giftwrap', style: 'dashed', tone: 'amber', fromSide: 't', toSide: 'l' }),
          dropExt: link('negotiator', 'hearth', { label: 'drops ext', style: 'off', fromSide: 'r', toSide: 't' }),
          epPath: link('compass', 'epHandoff', { label: 'requires_escalation', tone: 'blue', fromSide: 'b', toSide: 'l' }),
          epBiz: link('epHandoff', 'hearth', { label: 'gift UI in iframe', tone: 'teal', fromSide: 'r', toSide: 'b' }),
        },
        [{ path: ['epPath', 'epBiz'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.85 }],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Checklist for authoring extensions and new verticals',
      body: [
        '<ul class="takeaways"><li><b>Own namespace and host:</b> Publish under <code>com.{vendor}.*</code> (never <code>dev.ucp.*</code>) on an aligned HTTPS origin passing Authority Binding.</li><li><b>Compose with <code>extends</code>, <code>$defs</code>, and <code>requires</code>:</b> Mirror parents in <code>$defs</code> via <code>allOf</code>, version independently (<code>2026-05-01</code>), and bound <code>requires</code> ranges.</li><li><b>Keep schemas open:</b> Avoid the <b>root-array anti-pattern</b> (<b>Draft <code>main@6ebfda2</code></b>), <code>additionalProperties: false</code>, and closed <code>enum</code>/<code>oneOf</code>; annotate <code>ucp_request</code>/<code>ucp_response</code> and integer cents.</li><li><b>Reuse core primitives:</b> Build new verticals (Food/Lodging, B2B &amp; Local TCs) on <code>common/</code> types, token <code>binding</code>, <code>actions{}</code>, <code>policies[]</code>, and 6 states.</li><li><b>Test and weigh opt-in:</b> Validate with <code>ucp-schema</code> and fixtures; use Embedded Protocol or <code>continue_url</code> when Platforms skip custom extensions.</li></ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Whole System: Building a Production UCP Business</b>. End-to-end architecture for Hearth &amp; Roam from one profile.json to conformance tests.',
      },
      changes: [
        '+ giftwrap.json, ucp-schema CLI, and Extension authoring checklist panel',
        '− Capability Gate, EP / continue_url, and When to mint com.* vs alternatives panel',
      ],
      metrics: { breaks: 0, checks: { v: 4, tone: 'good' }, authOk: { v: 'bound', tone: 'good' }, extFields: 4 },
      scene: scene(
        {
          compass: compass(95, 225),
          extSchema: extSchema(265, 95, { sub: 'com.hearthandroam.*', tags: [tag('bound + open', 'green')] }),
          ucpCli: ucpCli(535, 95, { sub: '4/4 checks pass', tags: [tag('interop verified', 'green')] }),
          hearth: hearth(705, 225, { sub: 'Business · MoR' }),
          recapPanel: panel(400, 395, 'Extension authoring checklist', [
            '+ domain host + $defs allOf + requires',
            '+ root object + open props/strings',
            '+ reuse common/, binding, 6 states',
            '+ ucp-schema CI + fixtures (4/4)',
            '# custom com.* needs Platform opt-in',
          ]),
        },
        {
          toSchema: link('compass', 'extSchema', { label: 'Authority ok', tone: 'teal', fromSide: 't', toSide: 'l' }),
          toCli: link('extSchema', 'ucpCli', { label: 'validates', tone: 'amber' }),
          toBiz: link('ucpCli', 'hearth', { label: 'allOf ready', tone: 'orange', fromSide: 'r', toSide: 't' }),
          liveCall: link('compass', 'hearth', { label: 'checkout + giftwrap (or EP)', tone: 'blue' }),
        },
        [
          { path: ['toSchema', 'toCli', 'toBiz'], kind: 'profile', rate: 0.7 },
          { path: ['liveCall'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.9 },
        ],
      ),
    },
  ],
};
