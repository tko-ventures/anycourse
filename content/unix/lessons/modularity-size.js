import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Cast: author drafts enter on the left, pass through Pressroom's core, and ship to Readers on the right.
const draft = (o = {}) => box(58, 245, 'draft.md', { icon: 'file', tone: 'blue', sub: 'input', ...o });
const readers = (o = {}) => box(734, 245, 'Readers', { icon: 'mail', tone: 'orange', sub: 'SMTP out', ...o });

// Phase A (Steps 1–2): 3,200-LOC monolith with 4 internal subsystems in one shared address space.
const monoZone = (o = {}) => zone(395, 245, 380, 310, 'press-core', { tone: 'teal', sub: '1 module · 3,200 LOC', ...o });
const monoParse = (o = {}) => box(300, 180, 'Parser', { icon: 'code', tone: 'teal', sub: 'global buf', ...o });
const monoMime = (o = {}) => box(490, 180, 'MIME table', { icon: 'table', tone: 'violet', sub: 'shared', ...o });
const monoRender = (o = {}) => box(300, 325, 'Renderer', { icon: 'gear', tone: 'teal', sub: 'global buf', ...o });
const monoMail = (o = {}) => box(490, 325, 'Mailer', { icon: 'mail', tone: 'orange', sub: 'global buf', ...o });

// Phase B (Steps 3–5): 60 over-split micro-modules (~25 LOC each) represented by 6 tiny files.
const microZone = (o = {}) => zone(398, 185, 456, 240, '60 micro-modules', { tone: 'red', sub: '~25 LOC each · 42 edges', dashed: true, ...o });
const fTok = (o = {}) => box(250, 135, 'tok-line', { icon: 'code', tone: 'teal', sub: '24 LOC', w: 110, ...o });
const fTrim = (o = {}) => box(398, 135, 'trim-ws', { icon: 'filter', tone: 'green', sub: '22 LOC', w: 110, ...o });
const fMime = (o = {}) => box(546, 135, 'mime-jpg', { icon: 'table', tone: 'violet', sub: '26 LOC', w: 110, ...o });
const fEsc = (o = {}) => box(250, 245, 'esc-html', { icon: 'code', tone: 'teal', sub: '25 LOC', w: 110, ...o });
const fWrap = (o = {}) => box(398, 245, 'wrap-tag', { icon: 'gear', tone: 'teal', sub: '28 LOC', w: 110, ...o });
const fSmtp = (o = {}) => box(546, 245, 'smtp-hdr', { icon: 'mail', tone: 'orange', sub: '25 LOC', w: 110, ...o });

// Phase C (Steps 6–10): 6 cohesive, encapsulated modules (~300–320 logical LOC each) + SPOT registry.
const mCli = (o = {}) => box(225, 105, 'press-cli', { icon: 'split', tone: 'blue', sub: '300 LOC', ...o });
const mConfig = (o = {}) => box(395, 105, 'press-cfg', { icon: 'file', tone: 'blue', sub: '300 LOC', ...o });
const mRender = (o = {}) => box(565, 105, 'press-render', { icon: 'gear', tone: 'teal', sub: '300 LOC', ...o });
const mParse = (o = {}) => box(225, 245, 'press-parse', { icon: 'filter', tone: 'green', sub: '300 LOC', ...o });
const mAsset = (o = {}) => box(395, 245, 'press-asset', { icon: 'layers', tone: 'teal', sub: '300 LOC', ...o });
const mMail = (o = {}) => box(565, 245, 'press-mail', { icon: 'mail', tone: 'orange', sub: '300 LOC', ...o });
const mimeTab = (o = {}) => box(205, 405, 'mime.tab', { icon: 'table', tone: 'violet', sub: 'SPOT · 1 truth', ...o });

const ucurvePanel = panel(398, 405, 'Hatton’s U-curve (TAOUP Ch. 4)', [
  '! < 200 LOC  → glue & hop bloat',
  '+ 200–400    → lowest defects',
  '! > 400 LOC  → state overload',
  '# 200–400 logical = 400–800 phys',
]);

const driftPanel = panel(398, 405, 'Duplicated MIME tables (3 copies)', [
  '+ trim-ws    → .webp added',
  '! tok-line   → missing .webp',
  '! smtp-hdr   → missing .webp',
  '# 3 copies drift apart silently',
]);

const spotPanel = panel(545, 405, 'SPOT Rule (TAOUP Ch. 4, p. 115)', [
  '> mime.tab   → 1 canonical source',
  '+ parse, asset, mail read 1 truth',
  '# add .webp once → zero drift',
]);

const boundaryPanel = panel(545, 405, 'Narrow module boundaries', [
  '+ public API: 3–4 entry points',
  '> hidden: structs, pools, buffers',
  '# callers depend only on contracts',
]);

const seamPanel = panel(545, 405, 'The tax at every seam', [
  '~ +20 LOC validation per module',
  '~ keep mime.tab schema stable',
  '# small tax vs 3,200-LOC tangle',
]);

const modCoreNodes = (o = {}) => ({
  draft: draft(o.draft),
  mCli: mCli(o.mCli),
  mConfig: mConfig(o.mConfig),
  mRender: mRender(o.mRender),
  mParse: mParse(o.mParse),
  mAsset: mAsset(o.mAsset),
  mMail: mMail(o.mMail),
  readers: readers(o.readers),
});

const modBaseLinks = (o = {}) => ({
  lDraft: link('draft', 'mParse', { label: 'read', ...o.lDraft }),
  lCliParse: link('mCli', 'mParse', { fromSide: 'b', toSide: 't', ...o.lCliParse }),
  lCliCfg: link('mCli', 'mConfig', { ...o.lCliCfg }),
  lCfgAsset: link('mConfig', 'mAsset', { fromSide: 'b', toSide: 't', ...o.lCfgAsset }),
  lParseAsset: link('mParse', 'mAsset', { ...o.lParseAsset }),
  lAssetRender: link('mAsset', 'mRender', { fromSide: 'r', toSide: 'l', mid: 0.5, ...o.lAssetRender }),
  lRenderMail: link('mRender', 'mMail', { fromSide: 'b', toSide: 't', ...o.lRenderMail }),
  lMailOut: link('mMail', 'readers', { label: 'SMTP', ...o.lMailOut }),
});

const spotLinks = () => ({
  lMimeParse: link('mimeTab', 'mParse', { fromSide: 't', toSide: 'b', toShift: -14, tone: 'violet' }),
  lMimeAsset: link('mimeTab', 'mAsset', { fromSide: 't', toSide: 'b', toShift: -14, tone: 'violet' }),
  lMimeMail: link('mimeTab', 'mMail', { fromSide: 't', toSide: 'b', toShift: -14, tone: 'violet' }),
});

const steadyScene = scene(
  {
    ...modCoreNodes({
      mCli: { sub: '320 LOC' },
      mConfig: { sub: '320 LOC' },
      mRender: { sub: '320 LOC · 3 fns' },
      mParse: { sub: '320 LOC' },
      mAsset: { sub: '320 LOC' },
      mMail: { sub: '320 LOC' },
    }),
    mimeTab: mimeTab(),
    seamPanel,
  },
  {
    ...modBaseLinks({ lCfgAsset: { label: 'via CLI', style: 'off' } }),
    ...spotLinks(),
  },
  [
    { path: ['lDraft', 'lParseAsset', 'lAssetRender', 'lRenderMail', 'lMailOut'], kind: 'line', rate: 1.1 },
    { path: ['lCliParse'], kind: 'cmd', rate: 0.6 },
    { path: ['lMimeAsset'], kind: 'cmd', rate: 0.5 },
  ],
);

export default {
  id: 'modularity-size',
  title: 'Encapsulation, Coupling & Module Size',
  summary: 'How encapsulation, SPOT, and Hatton’s 200–400 logical-line sweet spot keep modular software clean.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'loc', label: 'Module size', unit: 'LOC' },
    { key: 'defects', label: 'Defect risk', better: 'lower' },
    { key: 'edges', label: 'Coupling edges', better: 'lower' },
    { key: 'copies', label: 'Truth copies', better: 'lower' },
  ],
  legend: [
    ['line', 'document stream'],
    ['cmd', 'module API call'],
    ['bin', 'shared-state leak'],
    'dup',
    'fail',
  ],
  goals: [
    { text: 'Why shared state creates tight coupling without encapsulation', step: 2 },
    { text: 'Why over-splitting into tiny files raises defect density', step: 3 },
    { text: 'Hatton’s U-curve and the 200–400 logical line optimum', step: 4 },
    { text: 'Why copied MIME tables drift without SPOT', step: 5 },
    { text: 'Consolidating into six encapsulated modules', step: 6 },
    { text: 'The contract tax at every module seam', step: 9 },
  ],
  quiz: [
    {
      q: 'Inside <code>press-core</code>, <code>Mailer</code> reads <code>Parser</code>’s internal buffer and flips a shared encoding flag. What stops this class of bug?',
      options: [
        'Moving both functions into separate files that still export global variables',
        'Adding more command-line flags without changing internal buffers',
        'Encapsulating each module’s private state behind a narrow public interface',
      ],
      answer: 2,
      why: 'Encapsulation hides private buffers and flags behind a small interface, so other modules cannot reach in and mutate internal invariants.',
    },
    {
      q: 'A team splits a buggy 3,200-physical-line monolith (~1,600 logical lines) into 60 micro-files of 25 logical lines each. Why does defect risk go up instead of down?',
      options: [
        'Interface glue and hops dominate, pushing files onto the U-curve’s left leg',
        'Unix compilers cannot optimize programs split across more than ten source files',
        'Smaller files automatically duplicate every lookup table across disk blocks',
      ],
      answer: 0,
      why: 'On Les Hatton’s U-curve, modules below 200 logical lines spread logic across too many boundaries, so interface complexity overwhelms local simplicity.',
    },
    {
      q: 'Your team is refactoring Pressroom to hit the lowest defect density on Hatton’s U-curve. Which module structure hits that sweet spot?',
      options: [
        '80 micro-files averaging 15–40 logical lines each',
        '6 cohesive modules of 200–400 logical lines each',
        '1 combined binary of 2,000–3,000 logical lines',
        '50 tiny helper files under 80 physical lines each',
      ],
      answer: 1,
      why: 'Hatton’s study (TAOUP Ch. 4, pp. 109–111) found defect density hits its minimum around 200–400 logical lines (400–800 physical lines), avoiding both tiny-file glue bloat and monolith overload.',
    },
    {
      q: 'Three Pressroom modules copy-pasted the MIME table. You add <code>.webp</code> to <code>press-asset</code>, yet <code>press-mail</code> still rejects WebP attachments. What fixes this permanently?',
      options: [
        'Copy the <code>press-asset</code> table into the other modules every release',
        'Merge all six Pressroom modules back into one 3,200-line monolith',
        'Replace text tables with binary structs shared across global memory',
        'Keep one canonical <code>mime.tab</code> (SPOT) that every module reads from',
      ],
      answer: 3,
      why: 'The SPOT Rule (Single Point of Truth) gives each piece of knowledge one authoritative home so updating it once updates every consumer.',
    },
  ],
  steps: [
    {
      short: 'One module',
      chapter: 'setup',
      title: 'One 3,200-line module runs everything',
      body: [
        'Pressroom’s core engine, <code>press-core</code>, ships as one module of 3,200 physical lines (~1,600 logical lines). It handles parsing, MIME lookup, HTML rendering, and mail delivery.',
        'Every subsystem shares one file and one in-memory struct, with 8 dependency edges (4 drawn data paths plus shared-struct reads) inside the binary.',
        'In this example, the team tracks 14 open bugs across the release while keeping the single MIME table intact.',
      ],
      callout: { kind: 'insight', text: 'A single-module program has only one external shell, yet its internal routines still depend heavily on each other.' },
      metrics: { loc: 3200, defects: 14, edges: 8, copies: 1 },
      scene: scene(
        {
          draft: draft({ y: 180 }),
          mono: monoZone(),
          monoParse: monoParse(),
          monoMime: monoMime(),
          monoRender: monoRender(),
          monoMail: monoMail(),
          readers: readers({ y: 325 }),
        },
        {
          inMono: link('draft', 'monoParse', { label: 'read' }),
          pToM: link('monoParse', 'monoMime', { label: 'lookup' }),
          pToR: link('monoParse', 'monoRender', { fromSide: 'b', toSide: 't' }),
          rToMail: link('monoRender', 'monoMail'),
          mToMail: link('monoMime', 'monoMail', { fromSide: 'b', toSide: 't' }),
          outMono: link('monoMail', 'readers', { label: 'SMTP' }),
        },
        [
          { path: ['inMono', 'pToR', 'rToMail', 'outMono'], kind: 'line', rate: 1 },
          { path: ['pToM'], kind: 'cmd', rate: 0.6 },
          { path: ['mToMail'], kind: 'cmd', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Shared state',
      chapter: 'problem',
      title: 'Shared state leaks across boundaries',
      body: [
        'Inside <code>press-core</code>, <code>Mailer</code> reads the parser’s private buffer and flips a global encoding flag without telling the renderer.',
        'This creates tight <span class="term">coupling</span>: two components depend so strongly on each other’s internals that editing one breaks the other.',
        'The cure is <span class="term">encapsulation</span>, hiding private state behind a narrow public interface. Without those walls, coupling edges jump to 14 and defect risk climbs to 22.',
      ],
      callout: { kind: 'warn', text: 'When internals are public, any function anywhere can break invariants that another routine assumes.' },
      changes: ['~ Mailer mutates Parser’s shared buffer', '~ Coupling edges 8 → 14', '~ Defect risk 14 → 22'],
      metrics: { loc: 3200, defects: { v: 22, tone: 'bad' }, edges: { v: 14, tone: 'bad' }, copies: 1 },
      scene: scene(
        {
          draft: draft({ y: 180 }),
          mono: monoZone({ tone: 'red', sub: 'no walls · 14 edges' }),
          monoParse: monoParse({ state: 'hot', tags: [tag('buffer mutated', 'red')] }),
          monoMime: monoMime(),
          monoRender: monoRender({ tags: [tag('wrong flag', 'amber')] }),
          monoMail: monoMail({ state: 'hot' }),
          readers: readers({ y: 325 }),
        },
        {
          inMono: link('draft', 'monoParse', { label: 'read' }),
          pToM: link('monoParse', 'monoMime', { label: 'lookup' }),
          pToR: link('monoParse', 'monoRender', { fromSide: 'b', toSide: 't' }),
          rToMail: link('monoRender', 'monoMail'),
          mToMail: link('monoMime', 'monoMail', { fromSide: 'b', toSide: 't' }),
          leak: link('monoMail', 'monoParse', { label: 'mutates flag', style: 'fail', straight: true }),
          outMono: link('monoMail', 'readers', { label: 'SMTP' }),
        },
        [
          { path: ['inMono', 'pToR', 'rToMail', 'outMono'], kind: 'line', rate: 0.9 },
          { path: ['leak'], kind: 'bin', rate: 1.4 },
        ],
      ),
    },
    {
      short: 'Over-split',
      chapter: 'problem',
      title: 'Over-splitting into 60 tiny files',
      body: [
        'To break up the monolith, an engineer chops <code>press-core</code>’s ~1,600 logical lines into 60 micro-modules averaging 25 logical lines of code each.',
        'Every formatting job now bounces through dozens of tiny files, inflating cross-module edges from 14 to 42.',
        'Instead of shrinking, <span class="term">defect density</span> (bugs per thousand lines) rises. With so many seams, defect risk climbs to 30.',
      ],
      callout: { kind: 'warn', text: 'Tiny modules cut local state, yet every extra file boundary forces callers to juggle more interfaces and hops.' },
      changes: [
        '− press-core (Parser, MIME table, Renderer, Mailer)',
        '+ 60 micro-modules (~25 LOC each)',
        '~ Module size 3,200 → 25 LOC',
        '~ Coupling edges 14 → 42',
        '~ Defect risk 22 → 30',
      ],
      metrics: { loc: 25, defects: { v: 30, tone: 'bad' }, edges: { v: 42, tone: 'bad' }, copies: 1 },
      scene: scene(
        {
          draft: draft({ y: 185 }),
          micro: microZone(),
          fTok: fTok(),
          fTrim: fTrim(),
          fMime: fMime(),
          fEsc: fEsc(),
          fWrap: fWrap({ state: 'hot', tags: [tag('42 edges', 'red')] }),
          fSmtp: fSmtp(),
          readers: readers({ y: 185 }),
        },
        {
          dToTok: link('draft', 'fTok', { label: 'read' }),
          t1: link('fTok', 'fTrim'),
          t2: link('fTrim', 'fMime'),
          t3: link('fTok', 'fEsc', { fromSide: 'b', toSide: 't' }),
          t4: link('fTrim', 'fWrap', { fromSide: 'b', toSide: 't' }),
          t5: link('fEsc', 'fWrap'),
          t6: link('fMime', 'fSmtp', { fromSide: 'b', toSide: 't' }),
          t7: link('fWrap', 'fSmtp'),
          t8: link('fEsc', 'fTrim', { style: 'dashed', straight: true }),
          sOut: link('fSmtp', 'readers', { label: 'SMTP' }),
        },
        [
          { path: ['dToTok', 't1', 't2', 't6', 'sOut'], kind: 'cmd', rate: 1.5 },
          { path: ['t3', 't5', 't7'], kind: 'cmd', rate: 1.4 },
          { path: ['t8'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'U-curve',
      chapter: 'insight',
      title: 'Hatton’s U-curve and the 200–400 line optimum',
      body: [
        'Les Hatton’s empirical research (TAOUP Ch. 4, pp. 109–111) shows that defect density follows a U-shaped curve against module size.',
        'Huge files (> 400 logical lines) exceed human working memory. Tiny files (< 200 logical lines) drown logic in fixed interface glue.',
        'The optimum sits at 200–400 logical lines (400–800 physical lines including comments and whitespace), where defect density hits its minimum.',
      ],
      callout: { kind: 'insight', text: 'Both 3,200-line monoliths and 25-line micro-files sit high on opposite legs of Hatton’s U-curve.' },
      changes: ['+ Hatton’s U-curve size guide'],
      metrics: { loc: 25, defects: { v: 30, tone: 'bad' }, edges: { v: 42, tone: 'bad' }, copies: 1 },
      scene: scene(
        {
          draft: draft({ y: 185 }),
          micro: microZone(),
          fTok: fTok(),
          fTrim: fTrim(),
          fMime: fMime(),
          fEsc: fEsc(),
          fWrap: fWrap({ state: 'hot', tags: [tag('left leg', 'red')] }),
          fSmtp: fSmtp(),
          readers: readers({ y: 185 }),
          ucurve: ucurvePanel,
        },
        {
          dToTok: link('draft', 'fTok', { label: 'read' }),
          t1: link('fTok', 'fTrim'),
          t2: link('fTrim', 'fMime'),
          t3: link('fTok', 'fEsc', { fromSide: 'b', toSide: 't' }),
          t4: link('fTrim', 'fWrap', { fromSide: 'b', toSide: 't' }),
          t5: link('fEsc', 'fWrap'),
          t6: link('fMime', 'fSmtp', { fromSide: 'b', toSide: 't' }),
          t7: link('fWrap', 'fSmtp'),
          sOut: link('fSmtp', 'readers', { label: 'SMTP' }),
        },
        [
          { path: ['dToTok', 't1', 't2', 't6', 'sOut'], kind: 'cmd', rate: 1.2 },
          { path: ['t3', 't5', 't7'], kind: 'cmd', rate: 1.2 },
        ],
      ),
    },
    {
      short: 'SPOT drift',
      chapter: 'problem',
      title: 'Copied MIME tables drift without SPOT',
      body: [
        'Because importing yet another micro-file feels clumsy, three modules copy-paste their own MIME lookup table.',
        'A developer adds <code>.webp</code> to <code>trim-ws</code>, while <code>tok-line</code> and <code>smtp-hdr</code> keep older lists and reject valid images.',
        'This violates <span class="term">SPOT</span> (Single Point of Truth): every piece of knowledge needs one authoritative home. Truth copies rise to 3 and defect risk climbs to 34.',
      ],
      callout: { kind: 'warn', text: 'TAOUP’s SPOT Rule (Ch. 4, p. 115) warns that duplicated rules or tables always drift when one copy gets patched.' },
      changes: [
        '− Hatton’s U-curve size guide',
        '+ Duplicated MIME tables panel',
        '~ Truth copies 1 → 3',
        '~ Defect risk 30 → 34',
      ],
      metrics: { loc: 25, defects: { v: 34, tone: 'bad' }, edges: { v: 42, tone: 'bad' }, copies: { v: 3, tone: 'bad' } },
      scene: scene(
        {
          draft: draft({ y: 185 }),
          micro: microZone(),
          fTok: fTok({ tags: [tag('MIME v1', 'red')] }),
          fTrim: fTrim({ tags: [tag('MIME +webp', 'amber')] }),
          fMime: fMime(),
          fEsc: fEsc(),
          fWrap: fWrap(),
          fSmtp: fSmtp({ state: 'hot', tags: [tag('MIME v1', 'red')] }),
          readers: readers({ y: 245 }),
          drift: driftPanel,
        },
        {
          dToTok: link('draft', 'fTok', { label: 'read' }),
          t1: link('fTok', 'fTrim'),
          t2: link('fTrim', 'fMime'),
          t3: link('fTok', 'fEsc', { fromSide: 'b', toSide: 't' }),
          t4: link('fTrim', 'fWrap', { fromSide: 'b', toSide: 't' }),
          t5: link('fEsc', 'fWrap'),
          t6: link('fMime', 'fSmtp', { fromSide: 'b', toSide: 't' }),
          t7: link('fWrap', 'fSmtp'),
          sOut: link('fSmtp', 'readers', { label: 'fail', style: 'fail' }),
        },
        [
          { path: ['dToTok', 't1', 't4', 't7'], kind: 'dup', rate: 1 },
          { path: ['sOut'], kind: 'fail', rate: 1 },
        ],
      ),
    },
    {
      short: 'Six modules',
      chapter: 'solution',
      title: 'Consolidate into six encapsulated modules',
      body: [
        'The team merges the 60 fragments into six encapsulated modules: CLI, config, parser, asset checker, renderer, and mailer.',
        'Each averages 300 logical lines (about 600 physical lines), placing every module squarely inside Hatton’s sweet spot.',
        'Private buffers stay hidden inside each module, so coupling edges drop from 42 to 9 and defect risk falls from 34 to 8.',
      ],
      callout: { kind: 'tip', text: 'Group functions that share private data structures into one 200–400 logical-line module so details stay hidden.' },
      changes: [
        '− 60 micro-modules (tok-line, trim-ws, mime-jpg, esc-html, wrap-tag, smtp-hdr) and Duplicated MIME tables',
        '+ Six 300-LOC modules (press-cli, press-cfg, press-render, press-parse, press-asset, press-mail)',
        '~ Module size 25 → 300 LOC',
        '~ Coupling edges 42 → 9',
        '~ Defect risk 34 → 8',
      ],
      metrics: { loc: 300, defects: 8, edges: 9, copies: { v: 3, tone: 'bad' } },
      scene: scene(
        {
          ...modCoreNodes({
            mParse: { tags: [tag('MIME v1', 'red')] },
            mAsset: { tags: [tag('MIME +webp', 'amber')] },
            mMail: { tags: [tag('MIME v1', 'red')] },
          }),
        },
        {
          ...modBaseLinks(),
          lCfgParse: link('mConfig', 'mParse', { label: 'direct', fromSide: 'b', fromShift: -30, toSide: 'r', toShift: -14, straight: true, labelAt: 0.45, style: 'dashed', tone: 'amber' }),
        },
        [
          { path: ['lDraft', 'lParseAsset', 'lAssetRender', 'lRenderMail', 'lMailOut'], kind: 'line', rate: 1 },
          { path: ['lCliParse'], kind: 'cmd', rate: 0.6 },
          { path: ['lCfgParse'], kind: 'dup', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Single truth',
      chapter: 'solution',
      title: 'Enforce SPOT with one shared MIME table',
      body: [
        'Next, the team removes the three divergent MIME lists and extracts one canonical <code>mime.tab</code> file under the SPOT Rule.',
        'Parser, asset checker, and mailer all read or generate from that single table, dropping truth copies from 3 to 1.',
        'Adding <code>.webp</code> in one place updates the whole toolchain at once, cutting defect risk from 8 to 4.',
      ],
      callout: { kind: 'insight', text: 'When code and config derive from one authoritative source, whole classes of silent drift vanish.' },
      changes: [
        '+ mime.tab (SPOT registry) and SPOT Rule summary',
        '~ Truth copies 3 → 1',
        '~ Defect risk 8 → 4',
      ],
      metrics: { loc: 300, defects: 4, edges: 9, copies: 1 },
      scene: scene(
        {
          ...modCoreNodes(),
          mimeTab: mimeTab(),
          spotPanel,
        },
        {
          ...modBaseLinks(),
          lCfgParse: link('mConfig', 'mParse', { label: 'direct', fromSide: 'b', fromShift: -30, toSide: 'r', toShift: -14, straight: true, labelAt: 0.45, style: 'dashed', tone: 'amber' }),
          ...spotLinks(),
        },
        [
          { path: ['lDraft', 'lParseAsset', 'lAssetRender', 'lRenderMail', 'lMailOut'], kind: 'line', rate: 1 },
          { path: ['lMimeParse'], kind: 'cmd', rate: 0.7 },
          { path: ['lMimeAsset'], kind: 'cmd', rate: 0.7 },
          { path: ['lMimeMail'], kind: 'cmd', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Narrow seams',
      chapter: 'technique',
      title: 'Keep public boundaries narrow and stable',
      body: [
        'Good encapsulation means exposing the smallest useful surface: each module exports three or four functions instead of internal helpers.',
        'Config now flows only through <code>press-cli</code> instead of sneaking straight into parser and asset internals.',
        'Coupling edges fall from 9 to 5, so swapping the HTML buffer inside <code>press-render</code> touches zero lines elsewhere. Defect risk drops to 3.',
      ],
      callout: { kind: 'tip', text: 'Good modules hide a rich implementation behind a small API; TAOUP p. 109 calls APIs “choke points between the modules”.' },
      changes: [
        '− SPOT Rule summary and direct bypass (press-cfg → press-parse)',
        '+ Narrow module boundaries panel',
        '~ Coupling edges 9 → 5',
        '~ Defect risk 4 → 3',
      ],
      metrics: { loc: 300, defects: 3, edges: 5, copies: 1 },
      scene: scene(
        {
          ...modCoreNodes({
            mRender: { sub: '300 LOC · 3 fns' },
          }),
          mimeTab: mimeTab(),
          boundaryPanel,
        },
        {
          ...modBaseLinks({ lCfgAsset: { label: 'via CLI', style: 'off' } }),
          ...spotLinks(),
        },
        [
          { path: ['lDraft', 'lParseAsset', 'lAssetRender', 'lRenderMail', 'lMailOut'], kind: 'line', rate: 1.1 },
          { path: ['lCliParse'], kind: 'cmd', rate: 0.7 },
          { path: ['lMimeAsset'], kind: 'cmd', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Seam cost',
      chapter: 'tradeoff',
      title: 'Every module boundary carries a contract tax',
      body: [
        'Clean seams are not free. Every module boundary demands input validation, explicit data types, and stable API contracts.',
        'Defensive checks at each seam add about 20 logical lines per module, nudging module size from 300 to 320 LOC.',
        'Changing a shared interface now touches multiple callers, raising coupling edges to 6 and defect risk to 4, still far below the monolith.',
      ],
      callout: { kind: 'insight', text: 'Do not split modules arbitrarily. Pay the boundary tax only where components vary independently or hide real complexity.' },
      changes: [
        '− Narrow module boundaries panel',
        '+ The tax at every seam panel',
        '~ Module size 300 → 320 LOC',
        '~ Coupling edges 5 → 6',
        '~ Defect risk 3 → 4',
      ],
      metrics: { loc: 320, defects: 4, edges: 6, copies: 1 },
      scene: steadyScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Sizing modules and boundaries that last',
      body: [
        '<ul class="takeaways"><li><b>Encapsulation</b> hides private state behind narrow interfaces so internal changes stay local.</li><li><b>Coupling</b> tracks how tightly modules depend on each other’s internals; aim for few, clean seams.</li><li><b>Hatton’s U-curve</b> shows minimum <b>defect density</b> at <b>200–400 logical lines</b> (400–800 physical lines).</li><li><b>SPOT (Single Point of Truth)</b> keeps one authoritative source for each rule or table so copies never drift.</li><li>Every boundary adds contract and validation overhead, so split only along real seams of change.</li></ul>',
      ],
      callout: { kind: 'next', text: 'Next up: <b>Compactness, Orthogonality &amp; Thin Glue</b>. How independent primitives multiply capability without bloating module code.' },
      metrics: { loc: 320, defects: 4, edges: 6, copies: 1 },
      scene: steadyScene,
    },
  ],
};
