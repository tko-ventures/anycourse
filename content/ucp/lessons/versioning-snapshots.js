import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Cast: Compass (Platform), Hearth & Roam (Business), profile manifests,
// release branches, and com.hearthandroam.giftwrap schema.
const compass = (x = 95, y = 175, o = {}) =>
  box(x, y, 'Compass', { icon: 'globe', tone: 'blue', sub: 'Platform', ...o });
const hearth = (x = 700, y = 175, o = {}) =>
  box(x, y, 'Hearth & Roam', { icon: 'cart', tone: 'orange', sub: 'Business', ...o });
const rootProf = (x = 400, y = 115, o = {}) =>
  box(x, y, '/.well-known/ucp', { icon: 'file', tone: 'teal', sub: 'ucp.version: 2026-08-25', ...o });
const leafProf = (x = 400, y = 225, o = {}) =>
  box(x, y, '/ucp/2026-04-08', { icon: 'file', tone: 'teal', sub: 'leaf: 2026-04-08', ...o });
const extSchema = (x = 400, y = 222, o = {}) =>
  box(x, y, 'giftwrap.json', { icon: 'file', tone: 'teal', sub: '2026-05-01 · requires', ...o });

export default {
  id: 'versioning-snapshots',
  title: 'Release Snapshots, Versioning & requires',
  summary: 'How YYYY-MM-DD release snapshots, supported_versions, safe backports, and requires align versions.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'ver', label: 'Active UCP date' },
    { key: 'skew', label: 'Skew errors', better: 'lower' },
    { key: 'breaks', label: 'Breaking drift', better: 'lower' },
    { key: 'extOk', label: 'Extensions valid' },
  ],
  legend: ['profile', 'ucp', 'fail', 'sig'],
  goals: [
    { text: 'How YYYY-MM-DD release snapshots align core services and capabilities', step: 1 },
    { text: 'Why older dates return 422 version_unsupported at the root profile', step: 2 },
    { text: 'How supported_versions routes callers to self-contained leaf profiles', step: 3 },
    { text: 'Why a Platform rejects skewed dev.ucp.* entries inside a snapshot', step: 4 },
    { text: 'How in-place backports amend release/D safely via HTTP caching', step: 6 },
    { text: 'How requires verifies compatibility after versions are chosen', step: 8 },
  ],
  quiz: [
    {
      q: 'Compass runs UCP <code>2026-04-08</code> and fetches Hearth &amp; Roam’s <code>/.well-known/ucp</code>, which sets <code>ucp.version</code> to <code>"2026-08-25"</code> and maps <code>supported_versions["2026-04-08"]</code> to an HTTPS leaf URI. That fetched leaf profile declares <code>ucp.version: "2026-08-25"</code> by mistake. What must Compass do?',
      options: [
        'Use the leaf anyway because the root profile key already promised 2026-04-08',
        'Merge capabilities from the root 2026-08-25 profile and the 2026-04-08 leaf',
        'Reject the leaf profile because its ucp.version does not equal the 2026-04-08 key',
        'Send POST /checkout-sessions with 2026-04-08 and let Hearth & Roam downgrade it',
      ],
      answer: 2,
      why: 'Under Initial Service and Capability Discovery, a Platform must verify that the fetched leaf profile’s <code>ucp.version</code> equals the selected <code>supported_versions</code> key. On mismatch, Compass must refuse that profile and must never merge capabilities across versions.',
    },
    {
      q: 'Hearth &amp; Roam’s <code>/.well-known/ucp</code> declares <code>ucp.version: "2026-08-25"</code>. Its <code>dev.ucp.shopping.checkout</code> and <code>dev.ucp.shopping.fulfillment</code> entries say <code>2026-08-25</code>, while <code>dev.ucp.shopping.discount</code> accidentally says <code>2026-04-08</code>. How must Compass process this profile?',
      options: [
        'Reject the mismatched discount entry as absent and continue with checkout and fulfillment',
        'Reject the entire /.well-known/ucp document with version_unsupported HTTP 422',
        'Activate discount at 2026-04-08 anyway because Compass also supports 2026-04-08',
        'Keep discount active after fetching the 2026-04-08 leaf profile and merging both',
      ],
      answer: 0,
      why: 'Every <code>dev.ucp.*</code> service, capability, and extension in a profile must match its <code>ucp.version</code>. When a <code>dev.ucp.*</code> entry has version skew, the Platform must reject that individual entry (treating it as absent) and may continue with the valid entries.',
    },
    {
      q: 'Compass cached Hearth &amp; Roam’s <code>2026-08-25</code> schemas this morning. At noon, UCP merges an approved security backport onto <code>release/2026-08-25</code> adding a new optional response field, re-certifies, and republishes under <code>2026-08-25</code>. Why does Compass keep working before its cache expires?',
      options: [
        'Compass automatically upgrades to a newer YYYY-MM-DD tag whenever HTTP ETag changes',
        'Backports always mark new response fields required so older clients refresh immediately',
        'Hearth & Roam freezes HTTP Cache-Control with no-store so stale caches cannot exist',
        'Backports default to backwards-compatible additions, so earlier copies ignore optional fields',
      ],
      answer: 3,
      why: 'In-place backports on <code>release/D</code> default to backwards-compatible additions such as optional response fields, so cache differences between earlier and refreshed copies stay safe. Breaking changes instead require a <code>!</code> PR, 2-week notice, and a new <code>YYYY-MM-DD</code> snapshot.',
    },
    {
      q: '<code>com.hearthandroam.giftwrap</code> (<code>2026-05-01</code>) declares <code>requires.protocol: { min: "2026-01-23" }</code> and <code>requires.capabilities["dev.ucp.shopping.fulfillment"]: { min: "2026-04-08" }</code>. Compass negotiates on the <code>2026-01-23</code> leaf profile where <code>fulfillment</code> is <code>2026-01-23</code>. What happens?',
      options: [
        'requires upgrades dev.ucp.shopping.fulfillment to 2026-04-08 so giftwrap stays active',
        'Compass excludes giftwrap because selected fulfillment 2026-01-23 is below min 2026-04-08',
        'Hearth & Roam rejects the entire session with HTTP 422 version_unsupported',
        'Compass activates giftwrap because requires.protocol min 2026-01-23 already matches',
      ],
      answer: 1,
      why: '<code>requires</code> constraints verify compatibility after protocol and capability versions are chosen; they never select or upgrade versions. Because selected <code>fulfillment</code> (<code>2026-01-23</code>) fails <code>min: "2026-04-08"</code>, Compass excludes <code>giftwrap</code> cleanly during schema resolution.',
    },
  ],
  steps: [
    {
      short: 'Snapshot D',
      chapter: 'setup',
      title: 'Date-based YYYY-MM-DD snapshots bundle core UCP',
      body: [
        'Compass integrates with Hearth &amp; Roam on UCP <code>v2026-08-25</code>. UCP avoids per-file semver numbers and ships a date-based <code>YYYY-MM-DD</code> <span class="term">release snapshot</span>: a certified bundle of core services, capabilities, extensions, and shared schemas verified together.',
        'Inside <code>/.well-known/ucp</code>, Hearth &amp; Roam sets <code>ucp.version</code> to <code>"2026-08-25"</code>. Every <code>dev.ucp.shopping</code> service binding and every <code>dev.ucp.shopping.checkout</code>, <code>dev.ucp.shopping.fulfillment</code>, and <code>dev.ucp.shopping.discount</code> entry declares <code>version: "2026-08-25"</code>.',
        'Public profiles forbid pre-release strings like <code>"draft"</code>, and transport bindings have no separate version beyond their service.',
      ],
      callout: {
        kind: 'insight',
        text: 'OpenAPI and OpenRPC <code>info.version</code> fields are release metadata, never separately negotiated transport versions.',
      },
      metrics: { ver: '2026-08-25', skew: 0, breaks: 0, extOk: 'core ok' },
      scene: scene(
        {
          compass: compass(98, 175, { sub: 'Platform · 2026-08-25' }),
          bizZone: zone(538, 175, 492, 265, 'Hearth & Roam · v2026-08-25 Snapshot', { tone: 'orange', sub: 'certified bundle' }),
          rootProf: rootProf(400, 118),
          svcNode: box(410, 224, 'dev.ucp.shopping', { icon: 'connector', tone: 'orange', sub: 'rest · mcp · 2026-08-25' }),
          capsNode: box(660, 170, 'dev.ucp.shopping.*', { icon: 'layers', tone: 'teal', sub: 'checkout, disc: 08-25' }),
          snapPanel: panel(400, 415, 'Release Snapshot D = 2026-08-25', [
            '> ucp.version:       "2026-08-25"',
            '+ dev.ucp.shopping:  "2026-08-25"',
            '+ dev.ucp.* caps:    "2026-08-25"',
            '+ shared schemas:    under D',
            '! "draft" forbidden in discovery',
          ]),
        },
        {
          getProf: link('compass', 'rootProf', { label: 'GET /.well-known/ucp', fromSide: 't', toSide: 'l', tone: 'teal' }),
          profCaps: link('rootProf', 'capsNode', { label: 'all = D', fromSide: 'r', toSide: 't', tone: 'teal' }),
          callBiz: link('compass', 'svcNode', { label: '08-25 calls', fromSide: 'r', toSide: 'l', labelAt: 0.72, tone: 'blue' }),
        },
        [
          { path: ['getProf'], kind: 'profile', bounce: true, back: 'profile', rate: 0.8 },
          { path: ['callBiz'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.9 },
        ],
      ),
    },
    {
      short: '422 mismatch',
      chapter: 'problem',
      title: 'Older dates return 422 version_unsupported at the root profile',
      body: [
        'Now suppose Compass still runs UCP <code>2026-04-08</code>, while Hearth &amp; Roam’s root <code>/.well-known/ucp</code> only advertises <code>version: "2026-08-25"</code>.',
        'Compass sends <code>POST /checkout-sessions</code> with its <code>2026-04-08</code> Platform Profile. Hearth &amp; Roam checks protocol version alignment on every request before checking capabilities or creating any checkout session.',
        'Because <code>2026-04-08</code> lacks an exact match, Hearth &amp; Roam returns <code>version_unsupported</code> (HTTP <code>422</code> over REST or JSON-RPC <code>-32001</code> over MCP), optionally with <code>continue_url</code>.',
      ],
      callout: {
        kind: 'warn',
        text: 'Protocol version selection requires an exact <code>YYYY-MM-DD</code> match before capability intersection can run.',
      },
      changes: [
        '+ Hearth & Roam (request-time gate)',
        '+ version_unsupported (REST / MCP) panel',
        '− dev.ucp.shopping, dev.ucp.shopping.*, and Release Snapshot D panel',
        '~ Active UCP date 2026-08-25 → 422 rejected',
        '~ Extensions valid core ok → blocked',
      ],
      metrics: { ver: { v: '422 rejected', tone: 'bad' }, skew: 0, breaks: 0, extOk: { v: 'blocked', tone: 'bad' } },
      scene: scene(
        {
          compass: compass(95, 175, { sub: 'Platform · 2026-04-08', tags: [tag('422 version_unsupported', 'red')] }),
          bizZone: zone(530, 175, 500, 265, 'Hearth & Roam · Root Only', { tone: 'red', sub: 'exact match gate' }),
          rootProf: rootProf(400, 118, { sub: 'only 2026-08-25', state: 'hot' }),
          hearth: hearth(645, 220, { sub: 'request-time gate', state: 'down', tone: 'red', tags: [tag('no resource created', 'red')] }),
          errPanel: panel(400, 415, 'version_unsupported (REST / MCP)', [
            '! caller: 2026-04-08 != 2026-08-25',
            '! REST: HTTP 422 Unprocessable',
            '! MCP:  JSON-RPC error -32001',
            '> ucp.status: "error" (no session)',
            '+ optional continue_url fallback',
          ]),
        },
        {
          getProf: link('compass', 'rootProf', { label: 'only 08-25', fromSide: 't', toSide: 'l', tone: 'teal', style: 'dashed' }),
          callFail: link('compass', 'hearth', { label: '04-08 rejected (422)', style: 'fail', labelAt: 0.45 }),
        },
        [
          { path: ['getProf'], kind: 'profile', bounce: true, back: 'profile', rate: 0.6 },
          { path: ['callFail'], kind: 'fail', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Leaf profiles',
      chapter: 'solution',
      title: 'supported_versions routes callers to leaf profiles',
      body: [
        'To serve older Platforms, Hearth &amp; Roam adds <span class="term">supported_versions</span> to <code>/.well-known/ucp</code>: a map from older <code>YYYY-MM-DD</code> dates to self-contained leaf profile URIs.',
        'Here <code>supported_versions</code> maps <code>"2026-04-08"</code> and <code>"2026-01-23"</code> to leaf manifests. Leaf profiles describe one version only and must omit <code>supported_versions</code>.',
        'Compass picks the highest mutual date (<code>2026-04-08</code>), fetches that leaf, and checks that its <code>ucp.version</code> equals <code>"2026-04-08"</code> (refusing any mismatch).',
      ],
      callout: {
        kind: 'tip',
        text: 'Never combine capabilities across two different snapshot dates in one negotiation. Run separate sessions if you speak multiple versions.',
      },
      changes: [
        '+ /ucp/2026-04-08 (leaf profile)',
        '+ Root supported_versions -> leaf panel',
        '− version_unsupported (REST / MCP) panel',
        '~ Active UCP date 422 rejected → 2026-04-08',
        '~ Extensions valid blocked → leaf ok',
      ],
      metrics: { ver: { v: '2026-04-08', tone: 'good' }, skew: 0, breaks: 0, extOk: { v: 'leaf ok', tone: 'good' } },
      scene: scene(
        {
          compass: compass(95, 175, { sub: 'Platform · 2026-04-08', tags: [tag('picks 2026-04-08', 'green')] }),
          bizZone: zone(532, 175, 504, 265, 'Hearth & Roam · Multi-Version', { tone: 'orange', sub: 'root + leaf manifests' }),
          rootProf: rootProf(395, 118, { sub: 'root + supported_versions' }),
          leafProf: leafProf(395, 232, { sub: 'ucp.version: 2026-04-08' }),
          hearth: hearth(690, 210, { sub: 'runs 2026-04-08', tags: [tag('verified leaf', 'green')] }),
          leafPanel: panel(400, 415, 'Root supported_versions -> leaf', [
            '> root: "2026-08-25" + map:',
            '  "2026-04-08": "https://.../04-08"',
            '  "2026-01-23": "https://.../01-23"',
            '+ leaf ucp.version == "2026-04-08"',
            '! leaf omits supported_versions',
          ]),
        },
        {
          getProf: link('compass', 'rootProf', { label: 'read map', fromSide: 't', toSide: 'l', tone: 'teal' }),
          getLeaf: link('compass', 'leafProf', { label: '04-08 leaf', fromSide: 'r', toSide: 'l', tone: 'teal', labelAt: 0.5 }),
          callLeaf: link('leafProf', 'hearth', { label: '04-08 call', tone: 'blue' }),
        },
        [
          { path: ['getProf'], kind: 'profile', bounce: true, back: 'profile', rate: 0.7 },
          { path: ['getLeaf', 'callLeaf'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Version skew',
      chapter: 'problem',
      title: 'Platform rejects skewed dev.ucp.* entries inside a snapshot',
      body: [
        'Compass upgrades to <code>2026-08-25</code>. Meanwhile, a misconfigured deploy on Hearth &amp; Roam sets <code>ucp.version</code> to <code>"2026-08-25"</code> in <code>/.well-known/ucp</code>, yet leaves <code>"2026-04-08"</code> on <code>dev.ucp.shopping.discount</code>.',
        'Mixing component dates inside one profile creates <span class="term">version skew</span>, a mismatch between <code>ucp.version</code> and an entry’s declared <code>version</code>.',
        'Compass must reject that skewed <code>dev.ucp.shopping.discount</code> entry (treating it as absent and never activating it) while continuing checkout with valid <code>2026-08-25</code> entries.',
      ],
      callout: {
        kind: 'warn',
        text: 'Older <code>dev.ucp.*</code> versions belong solely in <code>supported_versions</code> leaf profiles, never inside a <code>2026-08-25</code> manifest.',
      },
      changes: [
        '+ checkout + fulf (2026-08-25) and shopping.discount (skewed 2026-04-08)',
        '+ Rule: every dev.ucp.* entry = D panel',
        '− /ucp/2026-04-08 and Root supported_versions -> leaf panel',
        '~ Active UCP date 2026-04-08 → 2026-08-25',
        '~ Skew errors 0 → 1',
        '~ Extensions valid leaf ok → 1 rejected',
      ],
      metrics: { ver: '2026-08-25', skew: { v: 1, tone: 'bad' }, breaks: 0, extOk: { v: '1 rejected', tone: 'warn' } },
      scene: scene(
        {
          compass: compass(95, 175, { sub: 'Platform · 2026-08-25', tags: [tag('rejects discount', 'amber')] }),
          bizZone: zone(530, 180, 500, 276, 'Hearth & Roam · Skewed 2026-08-25', { tone: 'red', sub: '1 entry mismatched' }),
          rootProf: rootProf(390, 110),
          capsOk: box(655, 110, 'checkout + fulf', { icon: 'layers', tone: 'teal', sub: 'version: 2026-08-25', tags: [tag('accepted', 'green')] }),
          capSkew: box(390, 240, 'shopping.discount', { icon: 'alert', tone: 'red', state: 'down', sub: 'version: 2026-04-08' }),
          hearth: hearth(655, 240, { sub: 'checkout proceeds' }),
          skewPanel: panel(400, 418, 'Rule: every dev.ucp.* entry = D', [
            '> profile ucp.version:  2026-08-25',
            '+ checkout, fulf:       2026-08-25',
            '! shopping.discount:    2026-04-08',
            '! Platform MUST reject skew entry',
            '+ continues with valid 2026-08-25',
          ]),
        },
        {
          getProf: link('compass', 'rootProf', { label: 'ucp: 08-25', fromSide: 't', toSide: 'l', tone: 'teal' }),
          checkOk: link('rootProf', 'capsOk', { label: '08-25 ok', tone: 'teal' }),
          checkSkew: link('rootProf', 'capSkew', { label: '04-08 != 08-25', style: 'fail', labelAt: 0.45 }),
          callBiz: link('capsOk', 'hearth', { label: 'active set', tone: 'blue' }),
        },
        [
          { path: ['getProf', 'checkOk', 'callBiz'], kind: 'ucp', rate: 0.8 },
          { path: ['checkSkew'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Breaking edit',
      chapter: 'problem',
      title: 'Breaking changes cannot share an existing release date',
      body: [
        'Hearth &amp; Roam fixes <code>dev.ucp.shopping.discount</code> to <code>"2026-08-25"</code>, clearing the skew error. Now suppose an engineer alters <code>2026-08-25</code> directly: renaming a checkout field or making an optional field required.',
        'Because Compass validates against the published <code>2026-08-25</code> contract, that unversioned edit causes breaking drift and fails live checkouts.',
        'UCP reserves breaking edits (removing fields, changing types, tightening rules, or altering state machines) for a new <code>YYYY-MM-DD</code> release.',
      ],
      callout: {
        kind: 'warn',
        text: 'Frozen <code>release/2026-08-25</code> takes only approved backports; breaking PRs target <code>main</code> with <code>!</code> in the title and 2-week notice in Discussions.',
      },
      changes: [
        '+ release/2026-08-25, Breaking changes, and Backwards-compatible panels',
        '− Hearth & Roam zone, /.well-known/ucp, checkout + fulf, shopping.discount, and Rule panel',
        '~ Skew errors 1 → 0',
        '~ Breaking drift 0 → 1',
        '~ Extensions valid 1 rejected → client break',
      ],
      metrics: { ver: '2026-08-25', skew: 0, breaks: { v: 1, tone: 'bad' }, extOk: { v: 'client break', tone: 'bad' } },
      scene: scene(
        {
          compass: compass(95, 175, { sub: 'Platform · 2026-08-25', tags: [tag('schema mismatch', 'red')] }),
          releaseBranch: box(395, 92, 'release/2026-08-25', { icon: 'lock', tone: 'red', state: 'hot', sub: 'frozen snapshot D' }),
          hearth: hearth(700, 175, { sub: 'unversioned break', state: 'down', tone: 'red', tags: [tag('breaks clients', 'red')] }),
          breakPanel: panel(210, 385, 'Breaking changes (new date)', [
            '! remove or rename existing fields',
            '! change field type or semantics',
            '! make optional field required',
            '! change auth or state machine',
            '# needs ! PR + 2-week notice',
          ]),
          safePanel: panel(590, 385, 'Backwards-compatible (safe)', [
            '+ add optional response fields',
            '+ add optional request params',
            '+ add new endpoints or errors',
            '+ append values to open enums',
            '# safe to ship on release/D',
          ]),
        },
        {
          pushBreak: link('hearth', 'releaseBranch', { label: 'breaking edit', fromSide: 't', toSide: 'r', style: 'fail', labelAt: 0.45 }),
          breakClient: link('releaseBranch', 'compass', { label: 'fails validation', fromSide: 'l', toSide: 't', style: 'fail', labelAt: 0.45 }),
          liveCall: link('compass', 'hearth', { label: 'checkout rejected', style: 'fail', labelAt: 0.5 }),
        },
        [
          { path: ['pushBreak', 'breakClient'], kind: 'fail', rate: 0.9 },
          { path: ['liveCall'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Backports',
      chapter: 'solution',
      title: 'In-place backports amend release/D safely via caching',
      body: [
        'To patch security or interop bugs safely, UCP applies a <span class="term">backport</span>: a backwards-compatible fix merged onto <code>release/D</code> that updates snapshot <code>D</code> in place.',
        'UCP adds an optional field, re-certifies the <code>2026-08-25</code> snapshot, and republishes. Two caches holding different copies of <code>2026-08-25</code> stay compatible because older copies ignore new optional fields.',
        'HTTP <code>Cache-Control: public, max-age</code> and <code>ETag</code> control refresh timing, while exceptional Governance Council breaking patches follow the 2-week notice rule.',
      ],
      callout: {
        kind: 'tip',
        text: 'Breaking changes merge to <code>main</code> with a <code>!</code> PR title and 2-week notice, then ship under a new <code>release/YYYY-MM-DD</code> branch.',
      },
      changes: [
        '+ main -> next D and In-place backport & cache skew panel',
        '− Breaking changes and Backwards-compatible panels',
        '~ Breaking drift 1 → 0',
        '~ Extensions valid client break → safe in place',
      ],
      metrics: { ver: '2026-08-25', skew: 0, breaks: { v: 0, tone: 'good' }, extOk: { v: 'safe in place', tone: 'good' } },
      scene: scene(
        {
          compass: compass(95, 165, { sub: 'cache max-age + ETag', tags: [tag('safe copy of D', 'green')] }),
          releaseBranch: box(400, 78, 'release/2026-08-25', { icon: 'shield', tone: 'amber', sub: 're-certified in place' }),
          mainBranch: box(400, 260, 'main -> next D', { icon: 'code', tone: 'slate', sub: '! PR + 2-week notice' }),
          hearth: hearth(700, 165, { sub: 'revalidates via ETag', tags: [tag('0 breaking drift', 'green')] }),
          bpPanel: panel(400, 415, 'In-place backport & cache skew', [
            '+ optional patch -> release/08-25',
            '+ snapshot D re-certified',
            '+ earlier copy ignores optional',
            '+ HTTP max-age + ETag refreshes',
            '! breaking PRs (!) -> next D',
          ]),
        },
        {
          toCompass: link('releaseBranch', 'compass', { label: 'max-age / ETag', fromSide: 'l', toSide: 't', tone: 'teal', labelAt: 0.45 }),
          toHearth: link('releaseBranch', 'hearth', { label: 're-certified D', fromSide: 'r', toSide: 't', tone: 'amber', labelAt: 0.45 }),
          liveCall: link('compass', 'hearth', { label: 'interop intact', tone: 'blue' }),
          toMain: link('hearth', 'mainBranch', { label: 'breaking (!) deferred', fromSide: 'b', toSide: 'r', style: 'dashed', tone: 'slate', labelAt: 0.55 }),
        },
        [
          { path: ['toCompass'], kind: 'sig', rate: 0.7 },
          { path: ['toHearth'], kind: 'profile', rate: 0.7 },
          { path: ['liveCall'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.9 },
        ],
      ),
    },
    {
      short: '3rd-party ext',
      chapter: 'technique',
      title: 'Third-party extensions version independently of ucp.version',
      body: [
        'While <code>dev.ucp.shopping</code> entries lock to <code>2026-08-25</code>, third-party extensions (<code>com.{vendor}.*</code>, <code>org.{org}.*</code>) control their own dates and release cadence.',
        'Hearth &amp; Roam ships <code>com.hearthandroam.giftwrap</code> at <code>2026-05-01</code> and <code>2026-03-01</code>. Unlike core capabilities, third-party entries may advertise multi-version arrays in a profile.',
        'It runs over the <code>2026-08-25</code> transport bindings, negotiates by exact-version intersection (<code>2026-05-01</code>), and declares <code>requires</code> inside <code>giftwrap.json</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'Third-party payment handlers also version independently: UCP defines their metadata structure without pinning their dates to <code>D</code>.',
      },
      changes: [
        '+ /.well-known/ucp, giftwrap.json, and com.hearthandroam.giftwrap schema panel',
        '− release/2026-08-25, main -> next D, and In-place backport & cache skew panel',
        '~ Extensions valid safe in place → giftwrap ok',
      ],
      metrics: { ver: '2026-08-25', skew: 0, breaks: 0, extOk: { v: 'giftwrap ok', tone: 'good' } },
      scene: scene(
        {
          compass: compass(100, 200, { sub: '08-25 · giftwrap 05-01', tags: [tag('giftwrap: 2026-05-01', 'green')] }),
          rootProf: rootProf(245, 82, { sub: 'giftwrap: [05-01, 03-01]' }),
          extSchema: extSchema(555, 82, { sub: 'giftwrap.json (2026-05-01)' }),
          hearth: hearth(700, 200, { sub: 'extends fulfillment', tags: [tag('requires: pass', 'green')] }),
          extPanel: panel(400, 398, 'com.hearthandroam.giftwrap schema', [
            '> version: "2026-05-01" (vendor)',
            '+ requires.protocol:',
            '  min 2026-01-23, max 2026-09-01',
            '+ requires.capabilities:',
            '  fulfillment: { min: 2026-04-08 }',
            '# keys must be subset of $defs',
          ]),
        },
        {
          getProf: link('compass', 'rootProf', { label: 'negotiate 05-01', fromSide: 't', toSide: 'l', tone: 'teal', labelAt: 0.28 }),
          getExt: link('rootProf', 'extSchema', { label: 'schema', tone: 'teal' }),
          verifyReq: link('extSchema', 'hearth', { label: 'requires ok', fromSide: 'r', toSide: 't', tone: 'amber', labelAt: 0.72 }),
          callExt: link('compass', 'hearth', { label: 'giftwrap active (2026-05-01)', tone: 'blue' }),
        },
        [
          { path: ['getProf', 'getExt', 'verifyReq'], kind: 'profile', rate: 0.8 },
          { path: ['callExt'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'requires gate',
      chapter: 'technique',
      title: 'requires verifies compatibility after versions are chosen',
      body: [
        'Now Compass falls back to Hearth &amp; Roam’s <code>2026-01-23</code> leaf profile, where <code>dev.ucp.shopping.fulfillment</code> is <code>2026-01-23</code> while both profiles still share <code>giftwrap</code> <code>2026-05-01</code>.',
        '<code>requires</code> verifies dependencies after version selection; it never selects versions. Ranges use inclusive <code>min</code> and optional inclusive <code>max</code>, with <code>requires.capabilities</code> keys a subset of <code>$defs</code>.',
        'Although <code>2026-01-23</code> satisfies <code>requires.protocol</code>, <code>fulfillment</code> <code>2026-01-23</code> is below <code>min: "2026-04-08"</code>, so Compass excludes <code>giftwrap</code> cleanly.',
      ],
      callout: {
        kind: 'insight',
        text: 'If an extension schema omits <code>requires</code>, implementations treat it as compatible with the versions declared by the profile.',
      },
      changes: [
        '+ /ucp/2026-01-23 and Resolution Flow Step 4 (requires) panel',
        '− /.well-known/ucp and com.hearthandroam.giftwrap schema panel',
        '~ Active UCP date 2026-08-25 → 2026-01-23',
        '~ Extensions valid giftwrap ok → giftwrap excl',
      ],
      metrics: { ver: '2026-01-23', skew: 0, breaks: 0, extOk: { v: 'giftwrap excl', tone: 'warn' } },
      scene: scene(
        {
          compass: compass(100, 200, { sub: 'leaf: 2026-01-23', tags: [tag('excludes giftwrap', 'amber')] }),
          leafProf: leafProf(255, 82, { label: '/ucp/2026-01-23', sub: 'fulfillment: 2026-01-23' }),
          extSchema: extSchema(545, 82, { state: 'down', tone: 'red', sub: 'fulfillment min: 04-08' }),
          hearth: hearth(700, 200, { sub: 'core checkout ok', tags: [tag('giftwrap excluded', 'amber')] }),
          reqPanel: panel(400, 398, 'Resolution Flow Step 4 (requires)', [
            '1. select ucp.version = 2026-01-23',
            '2. intersect -> fulfillment 01-23',
            '+ protocol 01-23 satisfies range',
            '! fulfillment 01-23 < min 04-08',
            '! exclude giftwrap (+ re-prune)',
          ]),
        },
        {
          getProf: link('compass', 'leafProf', { label: 'select 01-23', fromSide: 't', toSide: 'l', tone: 'teal', labelAt: 0.28 }),
          getExt: link('leafProf', 'extSchema', { label: 'requires?', style: 'fail' }),
          callCore: link('compass', 'hearth', { label: 'checkout without giftwrap', tone: 'blue' }),
        },
        [
          { path: ['getProf'], kind: 'profile', rate: 0.8 },
          { path: ['getExt'], kind: 'fail', rate: 0.9 },
          { path: ['callCore'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Multi-version',
      chapter: 'tradeoff',
      title: 'Maintaining multiple snapshots multiplies testing and cache risk',
      body: [
        'Keeping <code>2026-04-08</code> and <code>2026-01-23</code> leaf profiles alongside <code>2026-08-25</code> prevents <code>422 version_unsupported</code> for older Platforms, yet every snapshot multiplies operational overhead.',
        'Hearth &amp; Roam must test capability intersections, <code>requires</code> constraints, and backports across each active leaf separately, because Platforms must never merge profiles across versions.',
        'Each leaf URI also needs consistent <code>Cache-Control: public, max-age</code> headers and clean sunset windows before retirement.',
      ],
      callout: {
        kind: 'warn',
        text: 'When to retire an older snapshot is a Business policy choice; give Platforms advance notice before removing a leaf URI.',
      },
      changes: [
        '+ Active Snapshots (3×) zone, 2026-08-25 (root), 2026-04-08 (leaf), 2026-01-23 (leaf)',
        '+ Multi-snapshot operational cost panel',
        '− /ucp/2026-01-23, giftwrap.json, and Resolution Flow Step 4 (requires) panel',
        '~ Active UCP date 2026-01-23 → 3 snapshots',
        '~ Extensions valid giftwrap excl → 3× test matrix',
      ],
      metrics: { ver: '3 snapshots', skew: 0, breaks: 0, extOk: { v: '3× test matrix', tone: 'warn' } },
      scene: scene(
        {
          compass: compass(95, 180, { sub: 'caches per profile', tags: [tag('no cross-leaf merge', 'amber')] }),
          leafZone: zone(405, 180, 290, 292, 'Active Snapshots (3×)', { tone: 'teal' }),
          snap0825: box(405, 96, '2026-08-25 (root)', { icon: 'file', tone: 'teal', sub: 'supported_versions map' }),
          snap0408: box(405, 186, '2026-04-08 (leaf)', { icon: 'file', tone: 'teal', sub: 'own caps + schemas' }),
          snap0123: box(405, 276, '2026-01-23 (leaf)', { icon: 'file', tone: 'slate', sub: 'giftwrap requires fail' }),
          hearth: hearth(705, 180, { sub: '3× QA + backport runs', tags: [tag('3× matrix', 'amber')] }),
          costPanel: panel(400, 420, 'Multi-snapshot operational cost', [
            '! 3× test matrix (caps + requires)',
            '! backports re-certify each branch',
            '! never merge across leaf profiles',
            '+ HTTP max-age + ETag per leaf URI',
          ]),
        },
        {
          c08: link('compass', 'snap0825', { label: '08-25', fromSide: 't', toSide: 'l', tone: 'teal' }),
          c04: link('compass', 'snap0408', { label: '04-08', fromSide: 'r', fromShift: -6, toSide: 'l', tone: 'teal' }),
          c01: link('compass', 'snap0123', { label: '01-23', fromSide: 'r', fromShift: 14, toSide: 'l', tone: 'slate', style: 'dashed', labelAt: 0.68 }),
          h08: link('snap0825', 'hearth', { fromSide: 'r', toSide: 't', tone: 'orange' }),
          h04: link('snap0408', 'hearth', { label: '3× matrix', fromSide: 'r', toSide: 'l', toShift: -6, tone: 'orange' }),
          h01: link('snap0123', 'hearth', { fromSide: 'r', toSide: 'l', toShift: 14, tone: 'slate', style: 'dashed' }),
        },
        [
          { path: ['c08', 'h08'], kind: 'profile', rate: 0.8 },
          { path: ['c04', 'h04'], kind: 'ucp', rate: 0.7 },
          { path: ['c01', 'h01'], kind: 'sig', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap: dated snapshots, leaf routing, and requires',
      body: [
        '<ul class="takeaways">'
          + '<li>A UCP <b>release snapshot</b> (<code>YYYY-MM-DD</code>) bundles core services, capabilities, extensions, and shared schemas; every <code>dev.ucp.*</code> entry must match <code>ucp.version</code>.</li>'
          + '<li>Requesting an unsupported protocol date triggers <code>version_unsupported</code> (HTTP <code>422</code> / MCP <code>-32001</code>); Businesses expose older dates via self-contained <b>supported_versions</b> leaf profiles.</li>'
          + '<li>Any <code>dev.ucp.*</code> entry whose <code>version</code> disagrees with its profile’s <code>ucp.version</code> creates <b>version skew</b> and must be rejected as absent while valid entries continue.</li>'
          + '<li>Safe backwards-compatible fixes <b>backport</b> onto <code>release/D</code> in place and refresh via HTTP <code>max-age</code>, whereas breaking changes move to a new date (<code>!</code> PR title, 2-week notice).</li>'
          + '<li>Third-party extensions version independently and declare <code>requires</code> (<code>protocol</code> and <code>capabilities</code> ranges) to verify compatibility after version selection without selecting versions.</li>'
          + '</ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Primitives: Constraints, Actions, Policies &amp; Units</b>. How UCP validates requests, triggers out-of-band actions, declares policies, and encodes integer quantities.',
      },
      changes: [
        '+ /.well-known/ucp, giftwrap.json, and UCP versioning rules panel',
        '− Active Snapshots (3×) zone, 2026-08-25 (root), 2026-04-08 (leaf), 2026-01-23 (leaf), and Multi-snapshot operational cost panel',
        '~ Active UCP date 3 snapshots → 2026-08-25',
        '~ Extensions valid 3× test matrix → aligned',
      ],
      metrics: { ver: '2026-08-25', skew: 0, breaks: 0, extOk: { v: 'aligned', tone: 'good' } },
      scene: scene(
        {
          compass: compass(105, 200, { sub: 'selects D · checks req', tags: [tag('exact match + cache', 'green')] }),
          rootProf: rootProf(255, 82, { sub: 'root + supported_versions' }),
          extSchema: extSchema(545, 82, { sub: 'vendor date + requires' }),
          hearth: hearth(695, 200, { sub: 'release/D + backports', tags: [tag('0 skew · 0 drift', 'green')] }),
          recapPanel: panel(400, 398, 'UCP versioning rules', [
            '+ dev.ucp.* entries == ucp.version D',
            '+ older dates via supported_versions',
            '+ skew entry dropped, valid keep on',
            '+ safe backports amend release/D',
            '+ requires verifies after selection',
          ]),
        },
        {
          r1: link('compass', 'rootProf', { label: 'match D', fromSide: 't', toSide: 'l', tone: 'teal' }),
          r2: link('rootProf', 'extSchema', { label: 'requires', tone: 'amber' }),
          r3: link('extSchema', 'hearth', { label: 'valid ext', fromSide: 'r', toSide: 't', tone: 'teal' }),
          r4: link('compass', 'hearth', { label: 'aligned session (0 skew)', tone: 'blue' }),
        },
        [
          { path: ['r1', 'r2', 'r3'], kind: 'sig', rate: 0.8 },
          { path: ['r4'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.9 },
        ],
      ),
    },
  ],
};
