import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Shared Meridian Pay cast (icons & tones fixed per notes/databases/plan.md).
const payments = (o = {}) =>
  box(88, 112, 'Payment API', { icon: 'card', tone: 'orange', sub: 'API writes', ...o });
const settlement = (o = {}) =>
  box(88, 250, 'Settlement', { icon: 'bank', tone: 'green', sub: 'ledger ops', ...o });
const reporting = (o = {}) =>
  box(88, 388, 'Reporting BI', { icon: 'chart', tone: 'violet', sub: 'BI & audit', ...o });

const db = (o = {}) =>
  box(316, 250, 'DB Engine', { icon: 'db', tone: 'violet', sub: 'PostgreSQL 17.12', ...o });

const tableZone = (label, o = {}) =>
  zone(614, 152, 354, 264, label, { tone: 'teal', ...o });

const txLog = (o = {}) =>
  log(614, 100, 'transactions', {
    labelAt: 'top',
    slots: 6,
    to: 6,
    keys: ['A', 'B', 'C', 'D', 'E', 'F'],
    offsets: false,
    tone: 'teal',
    ...o,
  });

const accLog = (o = {}) =>
  log(614, 100, 'accounts', {
    labelAt: 'top',
    slots: 6,
    to: 6,
    keys: ['A', 'B', 'C', 'D', 'E', 'F'],
    offsets: false,
    tone: 'red',
    ...o,
  });

const ledgerLog = (o = {}) =>
  log(614, 100, 'ledger_entries', {
    labelAt: 'top',
    slots: 6,
    to: 4,
    keys: ['A', 'B', 'C', 'D'],
    offsets: false,
    tone: 'green',
    ...o,
  });

const merchLog = (o = {}) =>
  log(614, 100, 'merchants', {
    labelAt: 'top',
    slots: 6,
    to: 6,
    keys: ['A', 'B', 'C', 'D', 'E', 'F'],
    offsets: false,
    tone: 'amber',
    ...o,
  });

const detailPanel = (title, lines, o = {}) =>
  panel(614, 212, title, lines, { w: 326, ...o });

const toastZone = (o = {}) =>
  zone(614, 397, 354, 168, 'pg_toast', { tone: 'orange', sub: 'out-of-line 2 KiB chunks', ...o });

const toastLog = (o = {}) =>
  log(614, 412, 'chunks', {
    labelAt: 'top',
    slots: 6,
    to: 6,
    keys: ['A', 'A', 'B', 'B', 'C', 'C'],
    offsets: false,
    tone: 'red',
    sub: 'compressed TOAST fork',
    ...o,
  });

const bottomBox = (label, opts = {}) =>
  box(614, 397, label, { w: 256, ...opts });

const p2db = (o = {}) =>
  link('payments', 'db', { fromSide: 'r', toSide: 'l', toShift: -12, mid: 0.24, labelAt: 0.38, ...o });
const s2db = (o = {}) =>
  link('settlement', 'db', { fromSide: 'r', toSide: 'l', labelAt: 0.62, ...o });
const r2db = (o = {}) =>
  link('reporting', 'db', { fromSide: 'r', toSide: 'l', toShift: 12, mid: 0.24, labelAt: 0.38, ...o });

const db2tbl = (o = {}) =>
  link('db', 'tableZone', { fromSide: 'r', toSide: 'l', fromShift: -12, mid: 0.44, labelAt: 0.52, ...o });
const db2bot = (to, o = {}) =>
  link('db', to, { fromSide: 'r', toSide: 'l', fromShift: 12, mid: 0.36, labelAt: 0.62, ...o });
const tbl2bot = (to, o = {}) =>
  link('tableZone', to, { fromSide: 'b', toSide: 't', labelAt: 0.5, ...o });

export default {
  id: 'json-timeseries-patterns',
  title: 'Semi-Structured Data, Enums & Append-Only Ledgers',
  summary: 'Model sparse metadata with JSONB, avoid TOAST overhead, pick enums vs lookups, and build immutable ledgers.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'queryMs', label: 'Query time', unit: 'ms', better: 'lower' },
    { key: 'toastReads', label: 'TOAST reads', better: 'lower' },
    { key: 'gaps', label: 'Audit gaps', better: 'lower' },
    { key: 'sizeMb', label: 'Storage', unit: 'MiB', better: 'lower' },
  ],
  legend: [
    ['sql', 'SQL query'],
    ['record', 'row write'],
    ['page', 'heap / TOAST I/O'],
    ['commit', 'ledger commit'],
    ['dup', 'duplicate retry'],
    ['ack', 'response'],
    ['fail', 'error / conflict'],
  ],
  goals: [
    { text: 'Why a JSONB hybrid column beats wide nullable columns and EAV', step: 2 },
    { text: 'How TOAST stores oversized values out-of-line in pg_toast', step: 3 },
    { text: 'When to choose a lookup table over a PostgreSQL ENUM', step: 5 },
    { text: 'Why an immutable double-entry ledger replaces mutable balances', step: 7 },
    { text: 'How an idempotency key and UNIQUE index make retries safe', step: 8 },
    { text: 'How partial unique indexes fix the soft delete uniqueness trap', step: 9 },
  ],
  quiz: [
    {
      q: 'Meridian Pay merchants need 80 custom webhook fields, mostly empty per row, and filters like <code>payload @&gt; \'{"tax_region":"EU"}\'</code>. Which design avoids multi-table joins and sparse migration churn?',
      options: [
        'Add 80 nullable columns to transactions and query them through one wide B+Tree index',
        'Move all core columns and custom attributes into an Entity-Attribute-Value key table',
        'Keep money and status columns typed while indexing sparse fields in a JSONB GIN column',
        'Store raw JSON strings inside a TEXT column and parse every document on each query',
      ],
      answer: 2,
      why: 'A hybrid schema keeps typed columns fast and puts sparse attributes into <b>JSONB</b>, which stores pre-parsed binary keys and supports fast GIN <code>@&gt;</code> lookups without EAV self-joins or repeated schema migrations.',
    },
    {
      q: 'After adding 20 KiB raw payloads to <code>transactions.payload</code>, dashboard queries using <code>SELECT *</code> slow from 4 ms to 68 ms even though rows match an index. Why?',
      options: [
        'Payloads past ~2 KiB spilled to pg_toast, forcing extra out-of-line reads for SELECT *',
        'PostgreSQL disabled the B+Tree index because block_size defaults to 8192 bytes per row',
        'JSONB columns automatically lock the entire table whenever rows exceed one heap page',
        'Shared buffers (128 MiB default) dropped all typed columns to cache raw JSON strings',
      ],
      answer: 0,
      why: 'Oversized values past ~2 KiB trigger <b>TOAST</b>, moving compressed payloads into <code>pg_toast</code>. Calling <code>SELECT *</code> forces PostgreSQL to detoast every matched row, whereas projecting explicit columns skips <code>pg_toast</code> completely.',
    },
    {
      q: 'Product wants to rename payout status labels quarterly, attach UI descriptions, and retire old codes cleanly. Why is a lookup table with a foreign key better than a PostgreSQL <code>ENUM</code>?',
      options: [
        'ENUM values store full variable-length text per row and require 16 bytes on disk',
        'PostgreSQL cannot add any new label to an existing ENUM inside a transaction block',
        'Lookup tables avoid foreign-key checks and allow invalid states to be inserted safely',
        'Lookup rows edit and retire via plain UPDATEs, while dropping ENUM values rewrites tables',
      ],
      answer: 3,
      why: 'A PostgreSQL <code>ENUM</code> is compact (4 bytes) and supports <code>ALTER TYPE ... ADD VALUE</code> in transactions since PG 12, but removing or reordering values still forces a table rewrite. A lookup table updates labels and metadata cleanly in place.',
    },
    {
      q: 'A Payment API timeout causes a client to retry a $100 transfer from Merchant <code>A</code> to <code>B</code>. How does Meridian Pay guarantee exactly one transfer with full audit history?',
      options: [
        'Check an external cache for the request ID first, then UPDATE accounts.balance_cents',
        'Insert a UNIQUE idempotency key and balanced debit/credit ledger rows in one transaction',
        'Append only one positive row for B and update A later using an overnight batch job',
        'Delete any earlier row sharing the same tx_ref before inserting the retry ledger entry',
      ],
      answer: 1,
      why: 'Recording the <b>idempotency key</b> with a <code>UNIQUE</code> index inside the same ACID transaction as the balanced <code>-10000</code> / <code>+10000</code> <b>double-entry ledger</b> rows closes race windows and leaves an immutable audit trail.',
    },
    {
      q: 'Merchant <code>A</code> closes its account via <code>deleted_at = now()</code>, then tries to re-register with code <code>\'A\'</code> and hits a <code>UNIQUE (code)</code> error. Which fix preserves uniqueness for active merchants?',
      options: [
        'Drop the UNIQUE constraint and rely on application SELECT checks before every insert',
        'Keep UNIQUE (code) unchanged and overwrite deleted_at = NULL without audit history',
        'Create a partial unique index on merchants (code) WHERE deleted_at IS NULL',
        'Move code into a JSONB column, because JSONB keys reject duplicate active values',
      ],
      answer: 2,
      why: 'A standard <code>UNIQUE (code)</code> constraint includes soft-deleted rows. A partial unique index (<code>WHERE deleted_at IS NULL</code>) enforces uniqueness across live accounts only while letting retired records keep their historical code.',
    },
  ],
  steps: [
    {
      short: 'Sparse attrs',
      chapter: 'setup',
      title: 'Merchant metadata outgrows rigid table columns',
      body: [
        'Meridian Pay stores core payments in typed columns on <code>transactions</code> (<code>tx_id</code>, <code>merchant_id</code>, <code>status</code>, <code>amount_cents</code>). Soon merchants demand custom webhook fields like <code>tax_region</code> and <code>pos_serial</code>.',
        'Adding 120 mostly <code>NULL</code> columns bloats every tuple header and forces schema migrations. An Entity-Attribute-Value (EAV) table avoids nulls yet requires multi-way joins (42 ms and 128 MiB illustrative).',
      ],
      callout: {
        kind: 'tip',
        text: 'Keep identifiers, amounts, and primary foreign keys strictly typed; only sparse, merchant-specific attributes strain a fixed schema.',
      },
      metrics: { queryMs: 42, toastReads: 0, gaps: 0, sizeMb: 128 },
      scene: scene(
        {
          payments: payments({ sub: 'custom attrs' }),
          settlement: settlement({ state: 'dim', sub: 'core ok' }),
          reporting: reporting({ sub: 'tax_region' }),
          db: db({ sub: 'EAV multi-joins', load: 0.45 }),
          tableZone: tableZone('transactions · Fixed', { tone: 'slate', sub: '120 cols or EAV' }),
          txLog: txLog({ tone: 'slate', sub: 'typed core cols only' }),
          detailPanel: detailPanel('Wide Nulls vs EAV Trap', [
            '! 120 nullable cols bloat schema',
            '! EAV needs 4 self-joins per read',
            '# sparse tax_region, pos_serial',
            '# Query time 42 ms (illustrative)',
          ]),
          eavBox: bottomBox('tx_attributes (EAV)', {
            icon: 'table',
            tone: 'amber',
            sub: 'key/value rows · 4x joins',
            tags: [tag('multi-join slow', 'amber')],
          }),
        },
        {
          p2db: p2db({ label: 'INSERT' }),
          s2db: s2db({ style: 'off' }),
          r2db: r2db({ label: '4-join' }),
          db2tbl: db2tbl({ label: 'core row' }),
          db2bot: db2bot('eavBox', { label: 'EAV join', tone: 'amber' }),
        },
        [
          { path: ['p2db', 'db2tbl'], kind: 'record', keys: ['A', 'B'], rate: 0.9 },
          { path: ['r2db', 'db2bot'], kind: 'sql', bounce: true, back: 'ack', rate: 1.2 },
        ],
      ),
    },
    {
      short: 'JSONB hybrid',
      chapter: 'solution',
      title: 'A JSONB hybrid column indexes variable attributes',
      body: [
        '<span class="term">JSONB</span> is PostgreSQL’s binary decomposed JSON format, storing pre-parsed keys without reparsing text and supporting GIN indexing. Keeping core columns typed and packing sparse attributes into one <code>JSONB</code> column avoids wide nulls.',
        'Unlike plain <code>JSON</code>, which stores raw strings verbatim, <code>JSONB</code> strips whitespace and deduplicates keys. A GIN index matches <code>payload @&gt; \'{"tax_region":"EU"}\'</code> in 3 ms across 96 MiB (illustrative) without EAV joins.',
      ],
      callout: {
        kind: 'insight',
        text: 'Use a hybrid model: native columns for balances, timestamps, and foreign keys, plus one <code>JSONB</code> column for flexible metadata.',
      },
      changes: [
        '− tx_attributes (EAV)',
        '+ GIN Index (payload)',
        '~ transactions uses JSONB hybrid',
        '~ Query time 42 → 3 ms',
        '~ Storage 128 → 96 MiB',
      ],
      metrics: { queryMs: 3, toastReads: 0, gaps: 0, sizeMb: 96 },
      scene: scene(
        {
          payments: payments({ sub: 'typed + JSONB' }),
          settlement: settlement({ state: 'dim', sub: 'core ok' }),
          reporting: reporting({ sub: 'payload @> EU', tags: [tag('fast @> filter', 'green')] }),
          db: db({ sub: 'GIN @> index scan', load: 0.14 }),
          tableZone: tableZone('transactions · Hybrid', { tone: 'teal', sub: 'typed + JSONB' }),
          txLog: txLog({ cells: { 0: 'hot', 2: 'hot' }, sub: 'binary JSONB per row' }),
          detailPanel: detailPanel('JSONB Hybrid vs Plain JSON', [
            '+ binary decomposed · no reparse',
            '+ GIN @> skips EAV joins',
            '+ merchant_id, amount stay typed',
            '# Query time 3 ms (illustrative)',
          ]),
          ginBox: bottomBox('GIN Index (payload)', {
            icon: 'search',
            tone: 'blue',
            sub: 'posting lists for @> keys',
            tags: [tag('no EAV joins', 'green')],
          }),
        },
        {
          p2db: p2db({ label: 'INSERT' }),
          s2db: s2db({ style: 'off' }),
          r2db: r2db({ label: '@> EU', tone: 'blue' }),
          db2tbl: db2tbl({ label: 'heap row', tone: 'teal' }),
          db2bot: db2bot('ginBox', { label: 'GIN probe', tone: 'blue' }),
          tbl2bot: tbl2bot('ginBox', { label: 'TID match', fromSide: 'b', toSide: 't', heads: 'both', style: 'dashed' }),
        },
        [
          { path: ['p2db', 'db2tbl'], kind: 'record', keys: ['A', 'C'], rate: 0.9 },
          { path: ['r2db', 'db2bot'], kind: 'sql', bounce: true, back: 'ack', rate: 1.5 },
        ],
      ),
    },
    {
      short: 'TOAST tax',
      chapter: 'problem',
      title: 'Oversized JSONB triggers out-of-line TOAST storage',
      body: [
        'Merchants soon stuff 24 KiB raw webhook payloads into <code>payload</code>. PostgreSQL’s <code>block_size</code> defaults to 8192 bytes (8 KiB), and rows cannot cross page boundaries directly.',
        'Past roughly 2 KiB per row, PostgreSQL triggers <span class="term">TOAST</span> (The Oversized-Attribute Storage Technique), compressing and moving oversized values into a hidden <code>pg_toast</code> table.',
        'Running <code>SELECT *</code> or updating one JSON flag now triggers 4,200 TOAST reads (68 ms, 310 MiB illustrative), thrashing <code>shared_buffers</code> (128 MiB default).',
      ],
      callout: {
        kind: 'warn',
        text: 'Updating a single field inside an out-of-line <code>JSONB</code> blob forces PostgreSQL to read, decompress, modify, recompress, and rewrite the whole <code>pg_toast</code> entry.',
      },
      changes: [
        '− GIN Index (payload)',
        '+ pg_toast',
        '~ 24 KiB payloads exceed ~2 KiB',
        '~ TOAST reads 0 → 4,200',
        '~ Query time 3 → 68 ms',
        '~ Storage 96 → 310 MiB',
      ],
      metrics: { queryMs: { v: 68, tone: 'bad' }, toastReads: { v: 4200, tone: 'bad' }, gaps: 0, sizeMb: 310 },
      scene: scene(
        {
          payments: payments({ sub: '24 KiB blob' }),
          settlement: settlement({ sub: 'edit 1 flag' }),
          reporting: reporting({ sub: 'SELECT * scan', tags: [tag('detoasting!', 'red')] }),
          db: db({ state: 'hot', load: 0.88, sub: 'pg_toast I/O', tags: [tag('TOAST churn', 'red')] }),
          tableZone: tableZone('transactions · 8 KiB Heap', { tone: 'amber', sub: 'block_size = 8192 B' }),
          txLog: txLog({ tone: 'amber', cells: { 0: 'hot', 1: 'hot', 2: 'hot' }, sub: 'holds 18-byte TOAST pointers' }),
          detailPanel: detailPanel('Why ~2 KiB Triggers TOAST', [
            '! block_size defaults to 8192 B',
            '! 24 KiB blob out-of-lined',
            '! SELECT * detoasts every row',
            '! 1-key edit rewrites full blob',
          ]),
          toastZone: toastZone({ tone: 'orange' }),
          toastLog: toastLog({ cells: { '0-5': 'hot' } }),
        },
        {
          p2db: p2db({ label: '24 KiB' }),
          s2db: s2db({ label: 'patch', tone: 'orange' }),
          r2db: r2db({ label: 'SELECT *', tone: 'red' }),
          db2tbl: db2tbl({ label: '18B ptr', tone: 'amber' }),
          db2bot: db2bot('toastZone', { label: 'rewrite', tone: 'red' }),
          tbl2bot: tbl2bot('toastZone', { label: 'detoast', tone: 'red' }),
        },
        [
          { path: ['r2db', 'db2tbl', 'tbl2bot'], kind: 'page', bounce: true, back: 'fail', rate: 1.8 },
          { path: ['s2db', 'db2bot'], kind: 'record', keys: ['A', 'B'], rate: 1.1 },
        ],
      ),
    },
    {
      short: 'Slim selects',
      chapter: 'solution',
      title: 'Skip unused blobs and promote hot JSONB keys',
      body: [
        'Dashboard queries switch from <code>SELECT *</code> to explicit columns (<code>tx_id</code>, <code>status</code>, <code>amount_cents</code>). Skipping <code>payload</code> leaves <code>pg_toast</code> untouched, dropping TOAST reads back to 0 and query time to 4 ms.',
        'Frequently filtered attributes like <code>tax_region</code> move into native columns or generated stored columns so B+Tree indexes and planner statistics track them directly.',
      ],
      callout: {
        kind: 'tip',
        text: 'Compare <code>pg_relation_size</code> against <code>pg_total_relation_size</code> to see when hidden <code>pg_toast</code> and index storage outweighs the main heap.',
      },
      changes: [
        '~ Reporting BI drops SELECT *',
        '~ Hot tax_region promoted to column',
        '~ pg_toast bypassed on list scans',
        '~ TOAST reads 4,200 → 0',
        '~ Query time 68 → 4 ms',
      ],
      metrics: { queryMs: 4, toastReads: 0, gaps: 0, sizeMb: 310 },
      scene: scene(
        {
          payments: payments({ sub: '24 KiB blob' }),
          settlement: settlement({ state: 'dim', sub: 'idle' }),
          reporting: reporting({ sub: 'explicit cols', tags: [tag('no SELECT *', 'green')] }),
          db: db({ load: 0.18, sub: 'heap + B+Tree' }),
          tableZone: tableZone('transactions · Slim Cols', { tone: 'teal', sub: 'tax_region promoted' }),
          txLog: txLog({ cells: { 0: 'hot', 2: 'hot' }, sub: 'hot cols in 8 KiB heap' }),
          detailPanel: detailPanel('Two TOAST Fixes', [
            '+ Explicit SELECT skips payload',
            '+ Promote tax_region to column',
            '+ shared_buffers keeps hot pages',
            '# pg_toast read on detail only',
          ]),
          toastZone: toastZone({ tone: 'slate', state: 'dim', sub: 'bypassed on list queries' }),
          toastLog: toastLog({ tone: 'slate', state: 'dim', sub: 'untouched unless requested' }),
        },
        {
          p2db: p2db({ label: 'INSERT' }),
          s2db: s2db({ style: 'off' }),
          r2db: r2db({ label: 'slim SQL', tone: 'green' }),
          db2tbl: db2tbl({ label: 'heap only', tone: 'green' }),
          tbl2bot: tbl2bot('toastZone', { label: 'skipped', style: 'off' }),
        },
        [
          { path: ['r2db', 'db2tbl'], kind: 'sql', bounce: true, back: 'ack', rate: 1.6 },
          { path: ['p2db', 'db2tbl'], kind: 'record', keys: ['C', 'D'], rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Enums vs FK',
      chapter: 'tradeoff',
      title: 'Lookup tables trade join overhead for enum flexibility',
      body: [
        'Status columns (<code>pending</code>, <code>settled</code>, <code>failed</code>) offer two choices. A lookup table with a foreign key lets Meridian Pay rename labels, store metadata, and retire old statuses using plain <code>UPDATE</code>s.',
        'A PostgreSQL <code>ENUM</code> packs labels into 4-byte integers (storage drops to 286 MiB, illustrative) and allows <code>ALTER TYPE ... ADD VALUE</code> inside transactions since PG 12. Yet removing or reordering values still requires rewriting the table.',
      ],
      callout: {
        kind: 'insight',
        text: 'Choose a lookup table when statuses evolve, carry labels, or get retired; reserve PostgreSQL <code>ENUM</code> for static sets like card networks or currencies.',
      },
      changes: [
        '− pg_toast',
        '− chunks',
        '+ statuses Lookup vs ENUM',
        '~ Storage 310 → 286 MiB',
      ],
      metrics: { queryMs: 4, toastReads: 0, gaps: 0, sizeMb: 286 },
      scene: scene(
        {
          payments: payments({ sub: 'status = settled' }),
          settlement: settlement({ sub: 'check state' }),
          reporting: reporting({ sub: 'GROUP BY status' }),
          db: db({ load: 0.18, sub: 'FK vs 4B ENUM' }),
          tableZone: tableZone('transactions · Status', { tone: 'blue', sub: 'FK vs 4-byte ENUM' }),
          txLog: txLog({ tone: 'blue', sub: 'compact status codes' }),
          detailPanel: detailPanel('Lookup Table vs Postgres ENUM', [
            '+ Lookup FK: edit/retire rows',
            '+ ENUM: compact 4-byte integer',
            '+ PG 12+: ADD VALUE in txn ok',
            '! ENUM: drop/reorder rewrites',
          ]),
          lookupBox: bottomBox('statuses Lookup vs ENUM', {
            icon: 'table',
            tone: 'teal',
            sub: 'FK flexibility vs 4B code',
            tags: [tag('FK easy edit', 'green'), tag('ENUM 4B compact', 'blue')],
          }),
        },
        {
          p2db: p2db({ label: 'settled' }),
          s2db: s2db({ label: 'check' }),
          r2db: r2db({ label: 'group' }),
          db2tbl: db2tbl({ label: '4B code', tone: 'blue' }),
          tbl2bot: tbl2bot('lookupBox', { label: 'FK / ENUM', tone: 'teal' }),
        },
        [
          { path: ['p2db', 'db2tbl'], kind: 'record', keys: ['A', 'B'], rate: 0.9 },
          { path: ['r2db', 'db2tbl', 'tbl2bot'], kind: 'sql', bounce: true, back: 'ack', rate: 1.2 },
        ],
      ),
    },
    {
      short: 'Mutable flaw',
      chapter: 'problem',
      title: 'Mutable balance columns erase financial history',
      body: [
        'Now Meridian Pay tracks funds in <code>accounts.balance_cents</code> using in-place <code>UPDATE</code> statements. Subtracting $100 overwrites Merchant <code>A</code>’s previous balance directly.',
        'If a network retry double-charges <code>A</code> or finance asks how $500 became $350, the old balance is gone (Audit gaps: 2). Hot balance rows also accumulate dead tuple versions and row-lock contention under concurrent payouts.',
      ],
      callout: {
        kind: 'warn',
        text: 'A single mutable balance counter only tells you today’s number, never which transfers moved each cent or why.',
      },
      changes: [
        '− statuses Lookup vs ENUM',
        '− transactions',
        '+ accounts',
        '+ accounts (Mutable)',
        '~ Audit gaps 0 → 2',
        '~ Query time 4 → 9 ms',
      ],
      metrics: { queryMs: 9, toastReads: 0, gaps: { v: 2, tone: 'bad' }, sizeMb: 286 },
      scene: scene(
        {
          payments: payments({ sub: 'retry fires ×2', tags: [tag('double debit', 'red')] }),
          settlement: settlement({ sub: 'UPDATE balance' }),
          reporting: reporting({ sub: '$500 → $350?', tags: [tag('Audit gaps 2', 'red')] }),
          db: db({ state: 'hot', load: 0.65, sub: 'in-place overwrite', tags: [tag('no history', 'red')] }),
          tableZone: tableZone('accounts · Mutable', { tone: 'red', sub: 'UPDATE erases history' }),
          accLog: accLog({
            cells: { 0: 'hot' },
            marks: [mark(0, 'overwritten', 'red', 'bottom')],
            sub: 'Merchant A: $500 → $350 (?)',
          }),
          detailPanel: detailPanel('Why Mutable Balances Fail', [
            '! UPDATE overwrites old balance',
            '! retry double-charge is invisible',
            '! no counterpart account recorded',
            '! Audit gaps: 2 unexplained changes',
          ]),
          alertBox: bottomBox('accounts (Mutable)', {
            icon: 'bell',
            tone: 'red',
            sub: 'history overwritten in place',
            tags: [tag('2 audit gaps', 'red')],
          }),
        },
        {
          p2db: p2db({ label: 'retry ×2', tone: 'red' }),
          s2db: s2db({ label: 'UPDATE', tone: 'orange' }),
          r2db: r2db({ label: 'audit?', style: 'dashed', tone: 'red' }),
          db2tbl: db2tbl({ label: 'overwrite', tone: 'red' }),
          tbl2bot: tbl2bot('alertBox', { label: 'history lost', tone: 'red' }),
        },
        [
          { path: ['p2db', 'db2tbl'], kind: 'dup', keys: ['A'], rate: 1.4 },
          { path: ['r2db', 'db2tbl', 'tbl2bot'], kind: 'sql', bounce: true, back: 'fail', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Ledger rows',
      chapter: 'solution',
      title: 'Append-only double-entry ledgers preserve every cent',
      body: [
        'A <span class="term">double-entry ledger</span> is an append-only accounting journal where every transfer writes balanced debit and credit rows summing to zero.',
        'Switching Meridian Pay to <code>ledger_entries</code> appends <code>-10000</code> for <code>A</code> and <code>+10000</code> for <code>B</code> under one <code>tx_ref</code>. Nothing is ever overwritten, eliminating audit gaps (Audit gaps: 0) and avoiding hot-row lock contention.',
      ],
      callout: {
        kind: 'insight',
        text: 'Every transfer in a <b>double-entry ledger</b> satisfies <code>SUM(delta_cents) = 0</code>, catching unbalanced writes and recording reversals as new rows.',
      },
      changes: [
        '− accounts',
        '− accounts (Mutable)',
        '+ ledger_entries',
        '+ Zero-Sum Check',
        '~ Audit gaps 2 → 0',
        '~ Query time 9 → 5 ms',
        '~ Storage 286 → 298 MiB',
      ],
      metrics: { queryMs: 5, toastReads: 0, gaps: 0, sizeMb: { v: 298, tone: 'none' } },
      scene: scene(
        {
          payments: payments({ sub: 'send $100 A→B' }),
          settlement: settlement({ sub: 'INSERT 2 rows', tags: [tag('append-only', 'green')] }),
          reporting: reporting({ sub: 'SUM(delta)', tags: [tag('full trail', 'green')] }),
          db: db({ load: 0.24, sub: 'append-only ledger' }),
          tableZone: tableZone('ledger_entries', { tone: 'green', sub: 'append-only journal' }),
          ledgerLog: ledgerLog({
            cells: { '0-1': 'hot' },
            marks: [mark(0, '-$100 A', 'orange', 'bottom'), mark(1, '+$100 B', 'green', 'bottom')],
            sub: 'tx_ref T1: A -10000, B +10000',
          }),
          detailPanel: detailPanel('Double-Entry Journal', [
            '+ row 1: tx_ref=T1 A -10000',
            '+ row 2: tx_ref=T1 B +10000',
            '+ SUM(delta_cents) = 0',
            '# corrections append reversals',
          ]),
          invariantBox: bottomBox('Zero-Sum Check', {
            icon: 'shield',
            tone: 'amber',
            sub: 'every tx_ref sums to 0',
            tags: [tag('0 audit gaps', 'green')],
          }),
        },
        {
          p2db: p2db({ label: 'transfer' }),
          s2db: s2db({ label: 'INSERT', tone: 'green' }),
          r2db: r2db({ label: 'SUM' }),
          db2tbl: db2tbl({ label: 'append', tone: 'green' }),
          tbl2bot: tbl2bot('invariantBox', { label: 'Σ = 0', tone: 'amber' }),
        },
        [
          { path: ['s2db', 'db2tbl'], kind: 'commit', keys: ['A', 'B'], rate: 1.2 },
          { path: ['r2db', 'db2tbl'], kind: 'sql', bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Idempotency',
      chapter: 'technique',
      title: 'Idempotency keys stop network retries from double-posting',
      body: [
        'Append-only ledgers record history, yet a network timeout can still trick a client into retrying the same $100 transfer.',
        'An <span class="term">idempotency key</span> is a client-generated unique token identifying one logical request so duplicate retries are detected and skipped. Payment API attaches key <code>K1</code> to the request.',
        'Inside the same ACID transaction, Settlement inserts into <code>idempotency_keys</code> guarded by a <code>UNIQUE</code> index; retries hit a unique violation and return the saved receipt safely.',
      ],
      callout: {
        kind: 'tip',
        text: 'Store the <b>idempotency key</b> inside the exact same database transaction as the ledger rows; checking an external cache first leaves a race window.',
      },
      changes: [
        '− Zero-Sum Check',
        '+ idempotency_keys',
        '~ Retry K1 blocked in same txn',
        '~ Storage 298 → 302 MiB',
      ],
      metrics: { queryMs: 5, toastReads: 0, gaps: 0, sizeMb: { v: 302, tone: 'none' } },
      scene: scene(
        {
          payments: payments({ sub: 'retry key = K1', tags: [tag('network retry', 'amber')] }),
          settlement: settlement({ sub: 'BEGIN + INSERT', tags: [tag('atomic dedupe', 'green')] }),
          reporting: reporting({ state: 'dim', sub: 'audit clean' }),
          db: db({ load: 0.22, sub: 'UNIQUE + ledger' }),
          tableZone: tableZone('ledger_entries', { tone: 'green', sub: 'no duplicate rows' }),
          ledgerLog: ledgerLog({
            marks: [mark(4, 'no duplicate', 'green', 'bottom')],
            sub: 'still 4 rows · K1 not re-posted',
          }),
          detailPanel: detailPanel('Same-Transaction Dedupe', [
            '  BEGIN;',
            '> INSERT idempotency_keys (K1)',
            '! retry → 23505 unique_violation',
            '+ return stored T1 receipt',
          ]),
          idemBox: bottomBox('idempotency_keys', {
            icon: 'lock',
            tone: 'amber',
            sub: 'UNIQUE (key) in same txn',
            tags: [tag('retry safe', 'green')],
          }),
        },
        {
          p2db: p2db({ label: 'retry K1', tone: 'orange' }),
          s2db: s2db({ label: 'BEGIN', tone: 'green' }),
          r2db: r2db({ style: 'off' }),
          db2tbl: db2tbl({ label: 'append once', tone: 'green' }),
          db2bot: db2bot('idemBox', { label: 'UNIQUE check', tone: 'amber' }),
        },
        [
          { path: ['p2db', 'db2bot'], kind: 'dup', bounce: true, back: 'ack', rate: 1.5 },
          { path: ['s2db', 'db2tbl'], kind: 'commit', keys: ['A', 'B'], rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Soft delete',
      chapter: 'problem',
      title: 'Soft deletes break unique constraints and pollute scans',
      body: [
        'Merchant <code>A</code> closes its store, and the app stamps <code>deleted_at = now()</code> instead of running <code>DELETE</code>. A <span class="term">soft delete</span> flags rows with a timestamp like <code>deleted_at</code> to hide them without removing them.',
        'When Merchant <code>A</code> later re-registers with code <code>\'A\'</code>, a plain <code>UNIQUE (code)</code> constraint rejects the insert. Every active query must also remember <code>WHERE deleted_at IS NULL</code>.',
        'Fix this with a partial unique index <code>WHERE deleted_at IS NULL</code>, or archive retired rows into a separate table.',
      ],
      callout: {
        kind: 'warn',
        text: 'Soft deletes silently break <code>UNIQUE</code> emails and merchant codes on re-signup unless paired with a partial unique index on active rows.',
      },
      changes: [
        '− ledger_entries',
        '− idempotency_keys',
        '+ merchants',
        '+ Partial UNIQUE Index',
        '~ Query time 5 → 14 ms',
        '~ Storage 302 → 306 MiB',
      ],
      metrics: { queryMs: { v: 14, tone: 'warn' }, toastReads: 0, gaps: 0, sizeMb: 306 },
      scene: scene(
        {
          payments: payments({ sub: 're-signup A', tags: [tag('UNIQUE fails', 'red')] }),
          settlement: settlement({ state: 'dim', sub: 'idle' }),
          reporting: reporting({ sub: 'WHERE IS NULL' }),
          db: db({ load: 0.36, sub: 'UNIQUE conflict' }),
          tableZone: tableZone('merchants · Soft Delete', { tone: 'red', sub: 'blocks code A' }),
          merchLog: merchLog({
            cells: { 0: 'tomb' },
            marks: [mark(0, 'deleted_at set', 'red', 'bottom')],
            sub: 'code A still occupies UNIQUE',
          }),
          detailPanel: detailPanel('Why Plain UNIQUE Fails', [
            '! row A: deleted_at = 2026-10-01',
            '! new A blocked by UNIQUE (code)',
            '+ CREATE UNIQUE INDEX ON merchants',
            '  (code) WHERE deleted_at IS NULL',
          ]),
          partialBox: bottomBox('Partial UNIQUE Index', {
            icon: 'shield',
            tone: 'teal',
            sub: 'WHERE deleted_at IS NULL',
            tags: [tag('active rows only', 'green')],
          }),
        },
        {
          p2db: p2db({ label: 'INSERT A', tone: 'red' }),
          s2db: s2db({ style: 'off' }),
          r2db: r2db({ label: 'IS NULL' }),
          db2tbl: db2tbl({ label: 'conflict!', tone: 'red' }),
          db2bot: db2bot('partialBox', { label: 'partial fix', tone: 'teal', style: 'dashed' }),
        },
        [
          { path: ['p2db', 'db2tbl'], kind: 'sql', bounce: true, back: 'fail', rate: 1.4 },
          { path: ['r2db', 'db2tbl'], kind: 'sql', bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Schema patterns that survive scale and audits',
      body: [
        `<ul class="takeaways">
          <li>Use a <b>JSONB</b> hybrid column with GIN indexing for sparse fields while keeping keys and amounts typed.</li>
          <li>Keep tuples compact: payloads past ~2 KiB spill into <b>pg_toast</b>, slowing <code>SELECT *</code> and small updates.</li>
          <li>Pick <b>lookup tables</b> with foreign keys when states change; use <b>ENUM</b> for compact, static sets.</li>
          <li>Record money in an append-only <b>double-entry ledger</b> with a same-txn <b>idempotency key</b> for safe retries.</li>
          <li>Guard <b>soft delete</b> tables with partial unique indexes (<code>WHERE deleted_at IS NULL</code>) or archive rows.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Zero-Downtime Schema Migrations</b>. How to evolve columns, constraints, and indexes on live tables without blocking traffic.',
      },
      changes: [
        '− merchants',
        '− Partial UNIQUE Index',
        '+ ledger_entries',
        '+ idempotency_keys',
        '~ Query time 14 → 4 ms',
        '~ Storage 306 → 302 MiB',
      ],
      metrics: { queryMs: 4, toastReads: 0, gaps: 0, sizeMb: 302 },
      scene: scene(
        {
          payments: payments({ sub: 'JSONB + idemp' }),
          settlement: settlement({ sub: 'paired writes', tags: [tag('zero-sum ok', 'green')] }),
          reporting: reporting({ sub: 'slim + SUM' }),
          db: db({ load: 0.2, sub: 'audit-safe schema', tags: [tag('0 audit gaps', 'green')] }),
          tableZone: tableZone('Meridian Pay · Production', { tone: 'teal', sub: 'typed + ledger' }),
          ledgerLog: ledgerLog({
            cells: { '0-3': 'hot' },
            marks: [mark(0, 'A -100', 'orange', 'bottom'), mark(1, 'B +100', 'green', 'bottom')],
            sub: 'immutable double-entry ledger',
          }),
          detailPanel: detailPanel('Schema Patterns Summary', [
            '+ JSONB + GIN for sparse attrs',
            '+ Slim SELECT skips pg_toast',
            '+ Lookup FK vs compact 4B ENUM',
            '+ Ledger + idemp + partial idx',
          ]),
          idemBox: bottomBox('idempotency_keys', {
            icon: 'lock',
            tone: 'teal',
            sub: 'UNIQUE retry guard + partial idx',
            tags: [tag('0 audit gaps', 'green')],
          }),
        },
        {
          p2db: p2db({ label: 'idemp K1', tone: 'green' }),
          s2db: s2db({ label: 'INSERT', tone: 'green' }),
          r2db: r2db({ label: 'slim SQL' }),
          db2tbl: db2tbl({ label: 'append', tone: 'green' }),
          db2bot: db2bot('idemBox', { label: 'UNIQUE guard', tone: 'teal' }),
        },
        [
          { path: ['p2db', 'db2bot'], kind: 'sql', bounce: true, back: 'ack', rate: 1.0 },
          { path: ['s2db', 'db2tbl'], kind: 'commit', keys: ['A', 'B'], rate: 1.0 },
          { path: ['r2db', 'db2tbl'], kind: 'sql', bounce: true, back: 'ack', rate: 0.8 },
        ],
      ),
    },
  ],
};
