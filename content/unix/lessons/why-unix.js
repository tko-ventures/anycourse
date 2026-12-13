import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The Pressroom cast: author Markdown on the left, build pipeline in the middle,
// email readers on the right. Every step mutates these same core characters.
const draft = (o = {}) => box(80, 105, 'draft.md', { icon: 'file', tone: 'blue', sub: 'Markdown', ...o });
const readers = (o = {}) => box(715, 375, 'Readers', { icon: 'mail', tone: 'orange', sub: 'SMTP inbox', ...o });

// Monolith internals (Steps 1–3) inside the `press-all` zone.
const monoZone = (o = {}) => zone(395, 215, 360, 270, 'press-all', { tone: 'teal', sub: '1 binary · shared RAM', ...o });
const mParse = (o = {}) => box(305, 148, 'Parser', { icon: 'code', tone: 'teal', sub: 'global buf', ...o });
const mResize = (o = {}) => box(305, 292, 'Resizer', { icon: 'layers', tone: 'teal', sub: 'global buf', ...o });
const mHtml = (o = {}) => box(485, 292, 'HTML', { icon: 'gear', tone: 'teal', sub: 'global buf', ...o });
const mMail = (o = {}) => box(485, 148, 'Mailer', { icon: 'mail', tone: 'orange', sub: 'global buf', ...o });

// Modular Unix stages (Steps 4–6, 8–10).
const pParse = (o = {}) => box(165, 235, 'press-parse', { icon: 'filter', tone: 'green', sub: 'parse', ...o });
const pHtml = (o = {}) => box(385, 235, 'press-html', { icon: 'gear', tone: 'teal', sub: 'render + resize', ...o });
const pSend = (o = {}) => box(605, 235, 'press-send', { icon: 'mail', tone: 'orange', sub: 'deliver', ...o });
const rules = (o = {}) => box(605, 95, 'rules.conf', { icon: 'file', tone: 'blue', sub: 'who & when', ...o });

// Existing Unix tools snapped into the pipe in Step 5.
const grepBox = (o = {}) => box(280, 100, 'grep', { icon: 'filter', tone: 'green', sub: 'drop drafts', ...o });
const wcBox = (o = {}) => box(490, 100, 'wc -l', { icon: 'chart', tone: 'pink', sub: 'line count', ...o });

// Grand rewrite trap (Step 7).
const v2Zone = (o = {}) => zone(395, 220, 380, 220, 'press-v2 framework', { tone: 'amber', sub: '20,000 LOC · 18 flags', dashed: true, ...o });
const v2Core = (o = {}) => box(305, 230, 'v2-engine', { icon: 'gear', tone: 'amber', state: 'hot', load: 0.85, tags: [tag('18 flags', 'amber')], ...o });
const v2Bus = (o = {}) => box(490, 230, 'plugin-bus', { icon: 'registry', tone: 'violet', sub: '9 API hooks', ...o });

const monoLinks = (o = {}) => ({
  inMono: link('draft', 'mParse', { label: 'read', fromSide: 'b', toSide: 'l', ...o.inMono }),
  pToR: link('mParse', 'mResize', { fromSide: 'b', toSide: 't', ...o.pToR }),
  rToH: link('mResize', 'mHtml', { ...o.rToH }),
  hToM: link('mHtml', 'mMail', { fromSide: 't', toSide: 'b', ...o.hToM }),
  outMono: link('mMail', 'readers', { label: 'SMTP', fromSide: 'r', toSide: 't', labelAt: 0.25, ...o.outMono }),
});

const pipeLinks = (o = {}) => ({
  lIn: link('draft', 'pParse', { label: 'stdin', fromSide: 'b', toSide: 'l', ...o.lIn }),
  lMid1: link('pParse', 'pHtml', { label: '|', ...o.lMid1 }),
  lMid2: link('pHtml', 'pSend', { label: '|', ...o.lMid2 }),
  lOut: link('pSend', 'readers', { label: 'SMTP', fromSide: 'r', toSide: 't', labelAt: 0.25, ...o.lOut }),
});

const seamScene = scene(
  {
    draft: draft(),
    pParse: pParse({ sub: 'parse · v1' }),
    pHtml: pHtml({ label: 'press-html2', sub: 'fast render + resize', tags: [tag('swapped', 'green')] }),
    pSend: pSend(),
    rules: rules(),
    readers: readers(),
    seam: panel(330, 405, 'The tax at every seam', [
      '~ serialize text at each pipe',
      '~ keep v1 line format stable',
      '# small tax vs giant binary rot',
    ]),
  },
  {
    ...pipeLinks({
      lMid1: { label: 'v1 text' },
      lMid2: { label: 'HTML' },
    }),
    lRule: link('rules', 'pSend', { label: 'rule v1', fromSide: 'b', toSide: 't', labelAt: 0.3 }),
  },
  [
    { path: ['lIn', 'lMid1', 'lMid2'], kind: 'line', rate: 1.2 },
    { path: ['lRule'], kind: 'cmd', rate: 0.7 },
    { path: ['lOut'], kind: 'cmd', rate: 1 },
  ],
);

export default {
  id: 'why-unix',
  title: 'Why the Unix Way Survives',
  summary: 'Small, sharp tools connected by narrow text seams outlive grand monolithic rewrites.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'parts', label: 'Parts' },
    { key: 'apis', label: 'API surface', better: 'lower' },
    { key: 'effort', label: 'Change time', unit: 'h', better: 'lower' },
    { key: 'bugs', label: 'Bugs', better: 'lower' },
  ],
  legend: ['line', 'cmd', 'fail', 'bin'],
  goals: [
    { text: 'Why one change breaks unrelated features inside a tight loop', step: 2 },
    { text: 'How modularity splits a giant tool into small, clear parts', step: 4 },
    { text: 'How composition snaps existing tools onto plain text pipes', step: 5 },
    { text: 'Why separate policy and mechanism to keep engines stable', step: 6 },
    { text: 'How parsimony resists grand rewrites and bloated options', step: 7 },
    { text: 'What every seam costs in boundary contracts and serialization', step: 9 },
  ],
  quiz: [
    {
      q: 'Fixing a thumbnail bug in <code>press-all</code> silently corrupts newsletter HTML because both share global state. Why does splitting the program stop this?',
      options: [
        'Separate processes share global state only at startup',
        'Narrow interfaces isolate each stage’s private state',
        'Splitting removes the need to test image resizing',
      ],
      answer: 1,
      why: 'Modularity hides internal memory behind a small boundary. A bug inside one stage cannot silently overwrite another stage’s private buffers.',
    },
    {
      q: 'A team wants to drop draft articles and count HTML lines from <code>press-html</code> without editing Pressroom’s code. Which rule makes that work?',
      options: [
        'Rule of Parsimony: rewrite the formatter with extra flags',
        'Rule of Separation: move line counts into a config file',
        'Rule of Composition: connect tools over plain text streams',
      ],
      answer: 2,
      why: 'Because <code>press-parse</code> and <code>press-html</code> emit plain text on standard output, existing tools like <code>grep</code>, <code>tee</code>, and <code>wc</code> snap straight into the pipeline.',
    },
    {
      q: 'Marketing wants to change who receives Tuesday previews every week while delivery code stays untouched. What should move out of <code>press-send</code>?',
      options: [
        'The recipient rules, into an external config file',
        'The SMTP delivery engine, into a shared C library',
        'The schedule tables, into compiled C header files',
      ],
      answer: 0,
      why: 'The Rule of Separation splits mechanism (how mail is sent) from policy (who gets it and when). Moving policy into an external file avoids touching or rebuilding engine code.',
    },
    {
      q: 'An engineer proposes replacing four working Unix tools with a 20,000-line <code>press-v2</code> framework carrying 18 options “for future flexibility”. What is the strongest Unix objection?',
      options: [
        'Only rewrite after profiling proves v1 is too slow',
        'Small tools belong in one process once teams add hooks',
        'Frameworks are fine once plugin formats are versioned',
        'Big rewrites multiply bugs without a proven failure',
      ],
      answer: 3,
      why: 'The <b>Rule of Parsimony</b> warns against writing big new programs unless small parts clearly fail. Premature frameworks multiply API surface and bugs without solving a real failure.',
    },
  ],
  steps: [
    {
      short: 'Monolith',
      chapter: 'setup',
      title: 'One giant binary does everything',
      body: [
        'Pressroom starts as <code>press-all</code>, a single binary that reads Markdown, resizes images, builds HTML, and emails previews in one tight loop.',
        'A <span class="term">monolith</span> packs every routine into one combined program and address space, so early tweaks feel fast at about 2 hours in this scenario.',
      ],
      callout: { kind: 'insight', text: 'A single combined program has only 1 part and 1 external command interface, so early features appear easy to wire up.' },
      metrics: { parts: 1, apis: 1, effort: 2, bugs: 1 },
      scene: scene(
        {
          draft: draft(),
          mono: monoZone(),
          mParse: mParse(),
          mResize: mResize(),
          mHtml: mHtml(),
          mMail: mMail(),
          readers: readers(),
        },
        monoLinks(),
        [
          { path: ['inMono'], kind: 'line', rate: 1 },
          { path: ['pToR', 'rToH', 'hToM'], kind: 'bin', rate: 1 },
          { path: ['outMono'], kind: 'cmd', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Coupled',
      chapter: 'problem',
      title: 'One change breaks three',
      body: [
        'As Pressroom grows to 14,000 lines, a developer fixes image cropping inside Resizer. That routine shares a global buffer with HTML and Mailer.',
        'The fix crops images cleanly, yet silently corrupts newsletter headers downstream. Tracing tangled memory across one big binary drives change effort to 14 hours and bugs to 5.',
      ],
      callout: { kind: 'warn', text: 'Inside a shared-memory loop, boundaries blur: touching one feature risks breaking features across the whole program.' },
      changes: ['+ Shared global state', '~ Resizer edit breaks HTML and Mailer', '~ Change time 2 → 14 h', '~ Bugs 1 → 5'],
      metrics: { parts: 1, apis: 1, effort: { v: 14, tone: 'bad' }, bugs: { v: 5, tone: 'bad' } },
      scene: scene(
        {
          draft: draft(),
          mono: monoZone({ tone: 'amber' }),
          mParse: mParse(),
          mResize: mResize({ tone: 'amber', tags: [tag('edited', 'amber')] }),
          mHtml: mHtml({ tone: 'red', state: 'hot', tags: [tag('corrupt', 'red')] }),
          mMail: mMail({ tone: 'red', tags: [tag('bad headers', 'red')] }),
          readers: readers({ tags: [tag('garbled mail', 'red')] }),
          shared: panel(330, 415, 'Shared global state', [
            '! resize writes past buffer end',
            '! html reads corrupt header ptr',
            '! mail ships broken newsletter',
          ]),
        },
        monoLinks({ rToH: { style: 'fail' }, hToM: { style: 'fail' } }),
        [
          { path: ['inMono'], kind: 'line', rate: 1 },
          { path: ['pToR'], kind: 'bin', rate: 1 },
          { path: ['rToH'], kind: 'fail', rate: 1.2 },
          { path: ['hToM'], kind: 'fail', rate: 1.2 },
        ],
      ),
    },
    {
      short: 'Opaque',
      chapter: 'problem',
      title: 'Opaque binary structs hide the fault',
      body: [
        'Each internal stage passes raw C pointers and undocumented structs. When Mailer crashes at midnight, operators cannot inspect the HTML bytes that HTML produced.',
        'Debugging requires recompiling with print statements and guessing which pointer drifted. Change effort climbs to 18 hours and active bugs reach 7.',
      ],
      callout: { kind: 'warn', text: 'When subsystems communicate through private binary structs, no human or shell tool can peek between the stages.' },
      changes: ['− Shared global state', '+ Internal struct dump', '~ Mailer crashes down', '~ Change time 14 → 18 h', '~ Bugs 5 → 7'],
      metrics: { parts: 1, apis: 1, effort: { v: 18, tone: 'bad' }, bugs: { v: 7, tone: 'bad' } },
      scene: scene(
        {
          draft: draft(),
          mono: monoZone({ tone: 'red' }),
          mParse: mParse(),
          mResize: mResize({ tone: 'amber' }),
          mHtml: mHtml({ tone: 'red', state: 'hot' }),
          mMail: mMail({ tone: 'red', state: 'down', tags: [tag('crash', 'red')] }),
          readers: readers({ state: 'dim' }),
          struct: panel(330, 415, 'Internal struct dump', [
            '! 0x7f 00 4a c9  ?? ?? 1b 04',
            '! opaque in-memory pointer',
            '# cannot read or grep output',
          ]),
        },
        monoLinks({ hToM: { style: 'fail' }, outMono: { style: 'off' } }),
        [
          { path: ['inMono'], kind: 'line', rate: 1 },
          { path: ['pToR', 'rToH'], kind: 'bin', rate: 1.1 },
          { path: ['hToM'], kind: 'fail', rate: 1.4 },
        ],
      ),
    },
    {
      short: 'Split',
      chapter: 'solution',
      title: 'Split into small, clear parts',
      body: [
        'Pressroom applies the Unix cure, the Rule of Modularity: write simple parts connected by clean interfaces. <span class="term">Modularity</span> keeps each program focused on one job with private memory.',
        '<code>press-all</code> splits into 3 small tools: <code>press-parse</code>, <code>press-html</code> (rendering and thumbnail resizing), and <code>press-send</code>.',
        'Each stage reads plain text from <code>stdin</code> (standard input) and passes text through a <code>|</code> pipe. Each stays small enough to read in one sitting (Rule of Clarity), dropping bugs to 2.',
      ],
      callout: { kind: 'insight', text: 'Rule of Clarity: clarity beats cleverness. Three readable programs with narrow seams beat one 14,000-line maze.' },
      changes: [
        '− press-all (Parser, Resizer, HTML, Mailer) & Internal struct dump',
        '+ press-parse, press-html, press-send',
        '+ Rule of Modularity',
        '~ Parts 1 → 3, API surface 1 → 2',
        '~ Change time 18 → 6 h, Bugs 7 → 2',
      ],
      metrics: { parts: 3, apis: 2, effort: 6, bugs: 2 },
      scene: scene(
        {
          draft: draft(),
          pParse: pParse(),
          pHtml: pHtml(),
          pSend: pSend(),
          readers: readers(),
          mod: panel(330, 405, 'Rule of Modularity', [
            '+ 3 narrow tools, 0 shared RAM',
            '+ 2 clean text seams between them',
            '# bugs stay inside one process',
          ]),
        },
        pipeLinks(),
        [
          { path: ['lIn', 'lMid1', 'lMid2'], kind: 'line', rate: 1.2 },
          { path: ['lOut'], kind: 'cmd', rate: 1 },
        ],
      ),
    },
    {
      short: 'Compose',
      chapter: 'technique',
      title: 'Connect stages with plain text pipes',
      body: [
        '<span class="term">Composition</span> means designing programs to connect with other tools over plain text streams, putting the Rule of Composition in action.',
        'Need to skip draft notes and count HTML lines? Pipe <code>press-parse</code> through <code>grep</code>, then split <code>press-html</code> with <code>tee</code> (which duplicates a stream) into <code>wc</code>. Zero Pressroom code edits cuts effort to 3 hours.',
      ],
      callout: { kind: 'tip', text: 'Design programs to connect with other programs: every new pipeline combination becomes free.' },
      changes: ['− Rule of Modularity', '+ grep, wc -l', '+ Shell pipeline', '~ Input link stdin → read', '~ Change time 6 → 3 h', '~ Bugs 2 → 1'],
      metrics: { parts: 3, apis: 2, effort: 3, bugs: 1 },
      scene: scene(
        {
          draft: draft(),
          pParse: pParse(),
          grepBox: grepBox(),
          pHtml: pHtml(),
          wcBox: wcBox(),
          pSend: pSend(),
          readers: readers(),
          pipe: panel(330, 405, 'Shell pipeline', [
            '> press-parse draft.md',
            '  | grep -v "^DRAFT:"',
            '  | press-html',
            '  | tee >(wc -l) | press-send',
          ]),
        },
        {
          lIn: link('draft', 'pParse', { label: 'read', fromSide: 'b', toSide: 'l' }),
          lToGrep: link('pParse', 'grepBox', { label: '|', fromSide: 't', toSide: 'l' }),
          lFromGrep: link('grepBox', 'pHtml', { label: '|', fromSide: 'b', toSide: 'l' }),
          lToWc: link('pHtml', 'wcBox', { label: 'tee', fromSide: 't', toSide: 'l', labelAt: 0.7 }),
          lMid2: link('pHtml', 'pSend', { label: '|' }),
          lOut: link('pSend', 'readers', { label: 'SMTP', fromSide: 'r', toSide: 't', labelAt: 0.25 }),
        },
        [
          { path: ['lIn', 'lToGrep', 'lFromGrep', 'lMid2'], kind: 'line', rate: 1.2 },
          { path: ['lToWc'], kind: 'line', rate: 0.7 },
          { path: ['lOut'], kind: 'cmd', rate: 1 },
        ],
      ),
    },
    {
      short: 'Policy',
      chapter: 'technique',
      title: 'Separate policy from mechanism',
      body: [
        'Marketing changes newsletter schedules weekly, while SMTP delivery rarely changes. A <span class="term">mechanism</span> is the stable engine logic of how work executes, such as reliable SMTP delivery.',
        '<span class="term">Policy</span> covers the fast-changing rules (who receives mail and when) kept outside engine code. Extracting <code>rules.conf</code> leaves <code>press-send</code> untouched, cutting change effort to 2 hours.',
      ],
      callout: { kind: 'insight', text: 'Rule of Separation: separate policy from mechanism; separate interfaces from engines. Mechanisms age in years; policies shift in days.' },
      changes: ['− grep, wc -l, Shell pipeline', '+ rules.conf', '+ Mechanism vs policy', '~ Input link read → stdin', '~ Parts 3 → 4, API surface 2 → 3', '~ Change time 3 → 2 h'],
      metrics: { parts: 4, apis: 3, effort: 2, bugs: 1 },
      scene: scene(
        {
          draft: draft(),
          pParse: pParse(),
          pHtml: pHtml(),
          pSend: pSend({ sub: 'mechanism' }),
          rules: rules(),
          readers: readers(),
          sep: panel(330, 405, 'Mechanism vs policy', [
            '+ press-send: how SMTP delivers',
            '+ rules.conf: who & when to mail',
            '# edit rules with 0 recompiles',
          ]),
        },
        {
          ...pipeLinks(),
          lRule: link('rules', 'pSend', { label: 'policy', fromSide: 'b', toSide: 't', labelAt: 0.3 }),
        },
        [
          { path: ['lIn', 'lMid1', 'lMid2'], kind: 'line', rate: 1.2 },
          { path: ['lRule'], kind: 'cmd', rate: 0.8 },
          { path: ['lOut'], kind: 'cmd', rate: 1 },
        ],
      ),
    },
    {
      short: 'Parsimony',
      chapter: 'tradeoff',
      title: 'Resist the grand rewrite',
      body: [
        'Tempted by “future scale”, an engineer pitches <code>press-v2</code>: a 20,000-line framework with 18 flags and 9 plugin hooks replacing the 4 small parts.',
        'Unix counters with the Rule of Parsimony and the Rule of Simplicity. <span class="term">Parsimony</span> means writing a big program only when nothing else will do.',
        'Speculative hooks jump API surface to 9 and introduce 4 new bugs.',
      ],
      callout: { kind: 'warn', text: 'Rule of Simplicity: design for simplicity; add complexity only where you must. Speculative hooks tax every future change.' },
      changes: [
        '− press-parse, press-html, press-send, rules.conf, Mechanism vs policy',
        '+ press-v2 framework (v2-engine, plugin-bus)',
        '+ Rule of Parsimony',
        '~ Parts 4 → 2, API surface 3 → 9',
        '~ Change time 2 → 12 h, Bugs 1 → 4',
      ],
      metrics: { parts: 2, apis: 9, effort: { v: 12, tone: 'bad' }, bugs: { v: 4, tone: 'bad' } },
      scene: scene(
        {
          draft: draft(),
          v2: v2Zone(),
          v2Core: v2Core(),
          v2Bus: v2Bus(),
          readers: readers({ tags: [tag('delayed', 'amber')] }),
          parsimony: panel(330, 405, 'Rule of Parsimony', [
            '! 20,000 LOC with no proven gap',
            '! 9 hooks & 18 flags to maintain',
            '# big rewrites rarely pay back',
          ]),
        },
        {
          vIn: link('draft', 'v2Core', { label: 'config', fromSide: 'b', toSide: 'l' }),
          vMid: link('v2Core', 'v2Bus', { label: '9 hooks' }),
          vOut: link('v2Bus', 'readers', { label: 'SMTP', style: 'dashed', fromSide: 'r', toSide: 't' }),
        },
        [
          { path: ['vIn'], kind: 'cmd', rate: 1 },
          { path: ['vMid'], kind: 'bin', rate: 1.2 },
          { path: ['vOut'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Swap stage',
      chapter: 'solution',
      title: 'Small parts outlive big frameworks',
      body: [
        'Pressroom cancels <code>press-v2</code> and keeps its 4 small parts. When HTML rendering needs a speed boost, the team swaps <code>press-html</code> for a faster <code>press-html2</code>.',
        'Because the text seam stays identical, <code>press-parse</code>, <code>press-send</code>, and <code>rules.conf</code> need zero edits. The swap ships in 1 hour with 0 bugs.',
      ],
      callout: { kind: 'tip', text: 'Unix tools survive decades because you replace one small part at a time without throwing away the pipeline.' },
      changes: [
        '− press-v2 framework (v2-engine, plugin-bus) & Rule of Parsimony',
        '+ press-parse, press-html2, press-send, rules.conf',
        '+ Swap one stage in 1 hr',
        '~ Parts 2 → 4, API surface 9 → 3',
        '~ Change time 12 → 1 h, Bugs 4 → 0',
      ],
      metrics: { parts: 4, apis: 3, effort: 1, bugs: 0 },
      scene: scene(
        {
          draft: draft(),
          pParse: pParse(),
          pHtml: pHtml({ label: 'press-html2', sub: 'fast render + resize', tags: [tag('swapped · 1 hr', 'green')] }),
          pSend: pSend(),
          rules: rules(),
          readers: readers(),
          swap: panel(330, 405, 'Swap one stage in 1 hr', [
            '+ replaced press-html only',
            '+ 0 edits to parse or send',
            '# 0 bugs across clean text seams',
          ]),
        },
        {
          ...pipeLinks(),
          lRule: link('rules', 'pSend', { label: 'policy', fromSide: 'b', toSide: 't', labelAt: 0.3 }),
        },
        [
          { path: ['lIn', 'lMid1', 'lMid2'], kind: 'line', rate: 1.3 },
          { path: ['lRule'], kind: 'cmd', rate: 0.8 },
          { path: ['lOut'], kind: 'cmd', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'Seam cost',
      chapter: 'tradeoff',
      title: 'Every seam carries a boundary tax',
      body: [
        'Splitting programs is not free. Each stage must format and re-parse text across process boundaries instead of reading shared structs directly in memory.',
        'Those 2 pipe seams and the <code>rules.conf</code> format also demand stable contracts so changes in <code>press-parse</code> never break <code>press-html2</code>. That boundary discipline adds about 1 hour of contract care.',
      ],
      callout: { kind: 'insight', text: 'You trade zero-copy memory pointers for process isolation, inspectable streams, and independent upgrades.' },
      changes: ['− Swap one stage in 1 hr', '+ The tax at every seam', '~ Pipe seams labeled with v1 contracts', '~ Change time 1 → 2 h'],
      metrics: { parts: 4, apis: 3, effort: 2, bugs: 0 },
      scene: seamScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Why the Unix way endures',
      body: [
        `<ul class="takeaways">
          <li><b>Rule of Modularity:</b> build small parts with private state and clean boundaries instead of fragile monoliths.</li>
          <li><b>Rule of Composition:</b> wire tools over plain text streams so existing utilities snap in for free.</li>
          <li><b>Rule of Separation:</b> keep stable mechanisms apart from fast-changing policy rules.</li>
          <li><b>Rule of Simplicity &amp; Rule of Parsimony:</b> add complexity last, and resist grand rewrites without proof.</li>
          <li><b>Boundary cost:</b> seams require serialization and stable contracts, trading minor overhead for decades of adaptability.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>OS Styles: Byte Streams vs Record Worlds</b>. Why Unix made every file and pipe a flat stream of bytes instead of kernel-enforced records.' },
      metrics: { parts: 4, apis: 3, effort: 2, bugs: 0 },
      scene: seamScene,
    },
  ],
};
