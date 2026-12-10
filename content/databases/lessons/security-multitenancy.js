import { box, log, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Shared Meridian Pay cast (icons & tones fixed per notes/databases/plan.md).
const api = (o = {}) =>
  box(100, 118, 'Payment API', {
    icon: 'card',
    tone: 'orange',
    w: 186,
    sub: '10k merchants',
    ...o,
  });

const pgZone = (o = {}) =>
  zone(656, 250, 276, 444, 'PostgreSQL 17.12', {
    tone: 'violet',
    sub: 'shared cluster',
    ...o,
  });

const pg = (o = {}) =>
  box(656, 98, 'PostgreSQL Engine', {
    icon: 'db',
    tone: 'violet',
    w: 224,
    sub: '12 core tables',
    ...o,
  });

const buffers = (o = {}) =>
  box(656, 228, 'shared_buffers', {
    icon: 'layers',
    tone: 'teal',
    w: 224,
    sub: '8 KiB RAM pages',
    ...o,
  });

const disk = (o = {}) =>
  box(656, 382, 'Storage / pg_dump', {
    icon: 'disk',
    tone: 'teal',
    w: 224,
    sub: 'unencrypted backups',
    ...o,
  });

const tcpGate = (o = {}) =>
  box(368, 118, 'Plain TCP :5432', {
    icon: 'split',
    tone: 'slate',
    w: 180,
    sub: 'ssl = off · open',
    ...o,
  });

const tlsGate = (o = {}) =>
  box(368, 118, 'TLS + SCRAM', {
    icon: 'shield',
    tone: 'amber',
    w: 180,
    sub: 'ssl = on · hostssl',
    ...o,
  });

const pooler = (o = {}) =>
  box(368, 146, 'PgBouncer', {
    icon: 'controller',
    tone: 'blue',
    w: 180,
    sub: 'pool_mode = txn',
    ...o,
  });

const txns = (o = {}) =>
  log(656, 224, 'transactions (shared)', {
    labelAt: 'top',
    slots: 6,
    to: 6,
    keys: ['A', 'B', 'A', 'E', 'B', 'A'],
    offsets: false,
    ...o,
  });

const silo = (o = {}) =>
  box(656, 412, 'Whale Silo DB', {
    icon: 'db',
    tone: 'violet',
    w: 224,
    sub: 'Merchant A via CDC',
    ...o,
  });

const reporting = (o = {}) =>
  box(100, 286, 'Reporting API', {
    icon: 'chart',
    tone: 'violet',
    w: 186,
    sub: 'omits WHERE tenant!',
    ...o,
  });

const guardrailsScene = scene(
  {
    api: api({
      label: 'Merchant E App',
      sub: '8 ms P99 protected',
      tags: [tag('impact: 8 ms', 'green')],
    }),
    reporting: reporting({
      label: 'Merchant A Job',
      sub: '2 s cap · siloed',
      tags: [tag('whale isolated', 'green')],
    }),
    pooler: pooler({
      sub: 'SET LOCAL + rate cap',
      tags: [tag('rate capped', 'green')],
    }),
    guardPanel: panel(
      368,
      302,
      'Noisy-neighbor guardrails',
      [
        '> statement_timeout = 2000 ms',
        '# default is 0 ms (unlimited)',
        '+ API batch rate limits active',
        '+ replicas / silo offload whales',
        '# 9,999 small tenants stay cheap',
      ],
      { w: 238 },
    ),
    pgZone: pgZone({
      y: 180,
      h: 292,
      sub: '12 shared tables',
    }),
    pg: pg({
      sub: 'RLS + 2 s timeout',
      load: 0.34,
    }),
    txns: txns({
      label: 'transactions (RLS + calm)',
      cells: { 0: 'dim', 2: 'dim', 5: 'dim' },
    }),
    silo: silo({
      tags: [tag('isolated whale A', 'green')],
    }),
  },
  {
    api2pool: link('api', 'pooler', { label: '8 ms', fromSide: 'r', toSide: 'l', toShift: -8, tone: 'green', mid: 0.48 }),
    pool2pg: link('pooler', 'pg', { label: 'B..E safe', fromSide: 'r', toSide: 'l', tone: 'green', mid: 0.5 }),
    pg2txns: link('pg', 'txns', { fromSide: 'b', toSide: 't', heads: 'both', label: 'RLS scan', tone: 'teal' }),
    txns2silo: link('txns', 'silo', { fromSide: 'b', toSide: 't', label: 'logical CDC', labelAt: 0.78, tone: 'violet' }),
    rep2silo: link('reporting', 'silo', { label: 'export A', fromSide: 'b', toSide: 'l', toShift: 10, labelAt: 0.58, tone: 'violet' }),
  },
  [
    { path: ['api2pool', 'pool2pg'], kind: 'sql', keys: ['E', 'B', 'C'], bounce: true, back: 'ack', rate: 2.2 },
    { path: ['txns2silo'], kind: 'repl', keys: ['A'], rate: 0.8 },
    { path: ['rep2silo'], kind: 'sql', keys: ['A'], bounce: true, back: 'ack', rate: 1.0 },
  ],
);

export default {
  id: 'security-multitenancy',
  title: 'Database Security, Encryption & Multi-Tenancy',
  summary: 'TLS, least privilege, envelope encryption, row-level security, and noisy-neighbor guardrails in PostgreSQL.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'leaks', label: 'Cross-tenant leaks', better: 'lower' },
    { key: 'objects', label: 'Schema objects' },
    { key: 'authn', label: 'TLS/Auth' },
    { key: 'impactMs', label: 'Noisy impact', unit: 'ms', better: 'lower' },
  ],
  legend: [
    ['sql', 'SQL query'],
    ['ack', 'allowed result'],
    ['lock', 'auth / TLS / RLS'],
    ['repl', 'logical CDC'],
    ['fail', 'leak / blocked'],
  ],
  goals: [
    { text: 'Why SQL injection, plaintext TCP, and superuser roles expose every tenant', step: 2 },
    { text: 'How least privilege separates table owners from narrow DML runtime roles', step: 3 },
    { text: 'How envelope encryption protects sensitive fields in dumps and logs', step: 4 },
    { text: 'Comparing DB, schema pg_class bloat, and shared multi-tenancy models', step: 5 },
    { text: 'Enforcing row-level security with FORCE, leading indexes, and SET LOCAL', step: 7 },
    { text: 'Stopping noisy neighbor scans with statement_timeout and whale silos', step: 9 },
  ],
  quiz: [
    {
      q: 'Meridian Pay’s search endpoint concatenates user input directly into SQL over an unencrypted TCP connection with default settings. Which pair of fixes stops injection and wire eavesdropping?',
      options: [
        'Use stored procedures with dynamic string building and keep ssl at its on default',
        'Strip single quotes in client JavaScript and rely on md5 inside pg_hba.conf',
        'Send queries with $1 parameter bindings and set ssl = on plus hostssl scram-sha-256',
        'Grant SUPERUSER only to internal workers while keeping plain host rules open',
      ],
      answer: 2,
      why: 'Wire-level bindings (<code>$1</code>) separate SQL grammar from input values so <code>\' OR 1=1--</code> stays harmless data. PostgreSQL 17 defaults <code>ssl</code> to <code>off</code> and <code>password_encryption</code> to <code>scram-sha-256</code>, so enable <code>ssl = on</code> with <code>hostssl</code>.',
    },
    {
      q: 'Volume encryption is enabled on Meridian Pay’s NVMe disks via Cloud KMS. Why can an attacker who steals a logical <code>pg_dump</code> or reads a slow-query log still see tax IDs?',
      options: [
        'Disk encryption protects SSD blocks, not RAM pages or SQL output; use envelope encryption',
        'PostgreSQL skips disk encryption for pg_dump exports unless shared_buffers is disabled',
        'Cloud KMS rotates volume keys nightly, leaving older slow-query log entries unhashed',
        'Disk encryption only covers WAL segments while heap pages stay unencrypted on SSD',
      ],
      answer: 0,
      why: 'Storage-level encryption decrypts pages as PostgreSQL reads them into <code>shared_buffers</code>, so SQL sessions, slow-query parameter logs, and <code>pg_dump</code> still see plaintext. With <b>envelope encryption</b>, only the app holds KEKs to unwrap per-merchant DEKs.',
    },
    {
      q: 'Why does Meridian Pay abandon schema-per-tenant for 10,000 merchants (20 objects each) in favor of shared tables keyed by <code>merchant_id</code>?',
      options: [
        'PostgreSQL limits a single cluster to 256 schemas regardless of shared_buffers size',
        'Schema-per-tenant forces every query to perform cross-database two-phase commit',
        'Shared tables automatically replicate to standalone shards without needing indexes',
        '200,000 pg_class catalog entries bloat lookups and multiply every DDL migration 10,000×',
      ],
      answer: 3,
      why: 'Creating 20 tables and indexes across 10,000 schemas registers 200,000+ rows in <code>pg_class</code> (plus sequences), bloating catalog caches and forcing 10,000× migration runs. Shared tables keep schema objects fixed near 12.',
    },
    {
      q: 'An engineer enables row-level security on <code>transactions</code> behind PgBouncer in <code>transaction</code> pooling mode, yet Merchant A still sees Merchant B’s rows. Which pair of mistakes explains this?',
      options: [
        'RLS refuses to compile without Hash indexes and PgBouncer caches SELECT results in RAM',
        'The app role owns the table (bypassing RLS) and uses session SET instead of SET LOCAL',
        'PgBouncer strips WHERE clauses in transaction mode unless ssl is turned off locally',
        'PostgreSQL disables row_security by default until shared_buffers exceeds 25% of RAM',
      ],
      answer: 1,
      why: 'Table owners silently bypass RLS unless <code>FORCE ROW LEVEL SECURITY</code> is set, while <code>SUPERUSER</code> and <code>BYPASSRLS</code> roles always bypass it. Under PgBouncer transaction pooling, session-wide <code>SET</code> persists across reused backends, so use <code>SET LOCAL</code> inside each transaction.',
    },
    {
      q: 'On a shared cluster with RLS enabled, Merchant A triggers a massive unindexed export that spikes Merchant E’s checkout latency from 6 ms to 180 ms. Which response protects small merchants cleanly?',
      options: [
        'Switch shared tables to DB-per-tenant on the same host so shared_buffers stops evicting',
        'Disable statement_timeout at 0 ms so Merchant A finishes its sequential scan earlier',
        'Set statement_timeout, cap batch rates, route exports to replicas, or silo whales via CDC',
        'Drop the leading merchant_id column from composite indexes to shrink B+Tree write amp',
      ],
      answer: 2,
      why: 'PostgreSQL’s <code>statement_timeout</code> defaults to <code>0 ms</code> (unlimited). Adding timeouts, rate limits, replica routing, and logical-CDC silo offload for extreme whales restores predictable sub-10 ms checkouts for small tenants.',
    },
  ],
  steps: [
    {
      short: 'Admin role',
      chapter: 'setup',
      title: 'Early Payment API connects as superuser over plain TCP',
      body: [
        'Meridian Pay hosts thousands of merchants on one PostgreSQL 17.12 cluster with 12 core tables. In the early prototype, Payment API connects as the table owner and <code>SUPERUSER</code>.',
        'PostgreSQL defaults <code>ssl</code> to <code>off</code>, so queries and result rows cross plain TCP unencrypted. While traffic is trusted, checkouts finish in 6 ms (illustrative).',
      ],
      callout: {
        kind: 'tip',
        text: 'Shared admin roles and default <code>ssl = off</code> feel convenient early on, yet leave every tenant one bug away from total exposure.',
      },
      metrics: { leaks: 0, objects: 12, authn: 'open', impactMs: 6 },
      scene: scene(
        {
          api: api({
            sub: 'role: postgres (admin)',
            tags: [tag('full DDL + DML', 'amber')],
          }),
          ops: box(100, 286, 'Admin Console', {
            icon: 'users',
            tone: 'slate',
            w: 186,
            sub: 'shares admin role',
          }),
          tcpGate: tcpGate(),
          setupPanel: panel(
            368,
            336,
            'Early prototype defaults',
            [
              '! ssl = off (PG 17 boot default)',
              '! pg_hba.conf allows plain host',
              '! API runs as table owner',
              '# 12 core tables · 6 ms baseline',
            ],
            { w: 234 },
          ),
          pgZone: pgZone(),
          pg: pg({ sub: 'SUPERUSER skips guards', load: 0.24 }),
          buffers: buffers(),
          disk: disk({ tags: [tag('plaintext dump risk', 'amber')] }),
        },
        {
          api2tcp: link('api', 'tcpGate', { label: 'plain TCP', fromSide: 'r', toSide: 'l', mid: 0.48 }),
          ops2tcp: link('ops', 'tcpGate', { label: 'same role', fromSide: 'r', toSide: 'l', toShift: 12, mid: 0.35, style: 'dashed' }),
          tcp2pg: link('tcpGate', 'pg', { label: 'superuser', fromSide: 'r', toSide: 'l', mid: 0.5 }),
          pg2buf: link('pg', 'buffers', { label: '8 KiB', fromSide: 'b', toSide: 't', heads: 'both', tone: 'teal' }),
          buf2disk: link('buffers', 'disk', { label: 'pages', fromSide: 'b', toSide: 't', heads: 'both', tone: 'teal' }),
        },
        [
          { path: ['api2tcp', 'tcp2pg'], kind: 'sql', keys: ['A', 'B', 'C'], bounce: true, back: 'ack', rate: 1.4 },
        ],
      ),
    },
    {
      short: 'SQL injection',
      chapter: 'problem',
      title: 'String concatenation invites SQL injection and wire sniffing',
      body: [
        'A search endpoint concatenates user text directly into SQL (<code>"SELECT ... WHERE code = \'" + input + "\'"</code>), and an attacker sends <code>\' OR 1=1--</code>. In <span class="term">SQL injection</span>, untrusted user input escapes a data literal and rewrites the SQL command’s grammar.',
        'The hijacked query dumps every merchant’s secrets over plain TCP. Fix this using wire-level <code>$1</code> parameter bindings, <code>ssl = on</code>, and <code>hostssl</code> with <code>scram-sha-256</code> (default <code>password_encryption</code>) in <code>pg_hba.conf</code>.',
      ],
      callout: {
        kind: 'warn',
        text: 'Never escape quotes in application strings: wire-level <code>$1</code> parameters separate SQL parse trees from bound values inside the protocol.',
      },
      changes: [
        '− Admin Console',
        '+ Attacker Input (\' OR 1=1--)',
        '− Early prototype defaults',
        '+ SQL injection + plain TCP',
        '~ Plain TCP :5432 flagged red',
        '~ Cross-tenant leaks 0 → 1',
      ],
      metrics: {
        leaks: { v: 1, tone: 'bad' },
        objects: 12,
        authn: { v: 'open', tone: 'bad' },
        impactMs: 6,
      },
      scene: scene(
        {
          api: api({
            sub: '"WHERE code=\'" + input',
            state: 'hot',
          }),
          attacker: box(100, 286, 'Attacker Input', {
            icon: 'users',
            tone: 'red',
            w: 186,
            sub: "' OR 1=1-- payload",
            tags: [tag('dumps all merchants', 'red')],
          }),
          tcpGate: tcpGate({
            tone: 'red',
            sub: 'ssl = off · plaintext',
            tags: [tag('needs ssl + hostssl', 'red')],
          }),
          sqliPanel: panel(
            368,
            336,
            'SQL injection + plain TCP',
            [
              "! WHERE code='' OR 1=1--",
              '! dumps every merchant row',
              '+ Fix: SELECT ... WHERE code=$1',
              '+ Fix: ssl=on + pg_hba hostssl',
              '+ Fix: scram-sha-256 (PG 17 def)',
            ],
            { w: 234 },
          ),
          pgZone: pgZone(),
          pg: pg({ sub: 'parses OR 1=1 literal', state: 'hot', load: 0.72 }),
          buffers: buffers({ sub: 'all merchants read!' }),
          disk: disk({ tags: [tag('breach in progress', 'red')] }),
        },
        {
          att2api: link('attacker', 'api', { label: "' OR 1=1--", fromSide: 't', toSide: 'b', tone: 'red' }),
          api2tcp: link('api', 'tcpGate', { label: 'raw SQL', fromSide: 'r', toSide: 'l', tone: 'red', mid: 0.48 }),
          tcp2pg: link('tcpGate', 'pg', { label: 'plaintext', fromSide: 'r', toSide: 'l', tone: 'red', mid: 0.5 }),
          pg2buf: link('pg', 'buffers', { label: 'seq scan', fromSide: 'b', toSide: 't', heads: 'both', tone: 'red' }),
          buf2disk: link('buffers', 'disk', { label: 'all rows', fromSide: 'b', toSide: 't', heads: 'both', tone: 'red' }),
        },
        [
          { path: ['att2api', 'api2tcp', 'tcp2pg'], kind: 'fail', bounce: true, back: 'fail', rate: 2.2 },
        ],
      ),
    },
    {
      short: 'Least priv',
      chapter: 'solution',
      title: 'Separate DDL table owners from a narrow DML runtime role',
      body: [
        'Lock down transport and parsing using <code>$1</code> parameter bindings, <code>ssl = on</code> (<code>TLSv1.2</code> minimum default), and <code>hostssl</code> plus <code>scram-sha-256</code> in <code>pg_hba.conf</code>.',
        'Next, split roles for least privilege. An offline migrator owns tables and runs DDL. Payment API uses a narrow runtime role granted only <code>SELECT</code>, <code>INSERT</code>, and <code>UPDATE</code> (no <code>DROP</code> or <code>SUPERUSER</code>).',
      ],
      callout: {
        kind: 'tip',
        text: 'Keeping the runtime role unprivileged contains compromise, blocks accidental <code>DROP TABLE</code> mistakes, and prevents table-owner bypasses later.',
      },
      changes: [
        '− Attacker Input',
        '+ Offline Migrator (DDL owner)',
        '− Plain TCP :5432',
        '+ TLS + SCRAM',
        '− SQL injection + plain TCP',
        '+ Least-privilege roles',
        '~ Cross-tenant leaks 1 → 0',
        '~ TLS/Auth open → TLS+SCRAM',
      ],
      metrics: {
        leaks: { v: 0, tone: 'good' },
        objects: 12,
        authn: { v: 'TLS+SCRAM', tone: 'good' },
        impactMs: 6,
      },
      scene: scene(
        {
          api: api({
            sub: 'meridian_app · DML',
            tags: [tag('$1 params + DML only', 'green')],
          }),
          migrator: box(100, 286, 'Offline Migrator', {
            icon: 'gear',
            tone: 'teal',
            w: 186,
            sub: 'table owner · DDL',
            tags: [tag('offline CI/CD only', 'teal')],
          }),
          tlsGate: tlsGate({
            sub: 'ssl = on · hostssl',
          }),
          rolesPanel: panel(
            368,
            336,
            'Least-privilege roles',
            [
              '+ meridian_app: SEL/INS/UPD',
              '! no DROP, CREATE, SUPERUSER',
              '+ migrator_ddl: owns tables',
              '+ $1 bindings block SQLi',
              '# hostssl + scram-sha-256',
            ],
            { w: 234 },
          ),
          pgZone: pgZone(),
          pg: pg({ sub: 'enforces role grants', load: 0.24 }),
          buffers: buffers(),
          disk: disk({ tags: [tag('DDL isolated', 'green')] }),
        },
        {
          api2tls: link('api', 'tlsGate', { label: '$1 + TLS', fromSide: 'r', toSide: 'l', mid: 0.48, tone: 'green' }),
          mig2tls: link('migrator', 'tlsGate', { label: 'DDL deploy', fromSide: 'r', toSide: 'l', toShift: 12, mid: 0.35, style: 'dashed', tone: 'teal' }),
          tls2pg: link('tlsGate', 'pg', { label: 'SCRAM', fromSide: 'r', toSide: 'l', mid: 0.5, tone: 'amber' }),
          pg2buf: link('pg', 'buffers', { label: '8 KiB', fromSide: 'b', toSide: 't', heads: 'both', tone: 'teal' }),
          buf2disk: link('buffers', 'disk', { label: 'pages', fromSide: 'b', toSide: 't', heads: 'both', tone: 'teal' }),
        },
        [
          { path: ['api2tls', 'tls2pg'], kind: 'lock', keys: ['A', 'B', 'C'], bounce: true, back: 'ack', rate: 1.6 },
        ],
      ),
    },
    {
      short: 'Encryption',
      chapter: 'technique',
      title: 'Layer TLS, disk encryption, and envelope encryption',
      body: [
        'TLS encrypts wire packets, while cloud KMS disk encryption protects stolen SSDs. Neither protects compromised SQL sessions, slow-query logs (<code>log_min_duration_statement</code>), or <code>pg_dump</code> exports, because PostgreSQL decrypts pages into <code>shared_buffers</code> as plaintext.',
        'With <span class="term">envelope encryption</span>, the app encrypts sensitive fields using a per-merchant data key (DEK), then wraps each DEK under a KMS key (KEK). Keeping KEKs outside the database keeps tax IDs unreadable in dumps.',
      ],
      callout: {
        kind: 'insight',
        text: 'Rotating a KMS root key only re-wraps tiny DEKs without re-encrypting terabytes of table rows.',
      },
      changes: [
        '− Offline Migrator',
        '+ Cloud KMS (KEK)',
        '− Least-privilege roles',
        '+ Three encryption layers',
        '~ Storage / pg_dump holds ciphertext + wrapped DEKs',
      ],
      metrics: {
        leaks: { v: 0, tone: 'good' },
        objects: 12,
        authn: { v: 'TLS+SCRAM', tone: 'good' },
        impactMs: 6,
      },
      scene: scene(
        {
          api: api({
            sub: 'DEK per merchant',
          }),
          kms: box(100, 306, 'Cloud KMS (KEK)', {
            icon: 'shield',
            tone: 'amber',
            w: 186,
            sub: 'outside Postgres',
            tags: [tag('unwraps DEKs', 'amber')],
          }),
          tlsGate: tlsGate({
            sub: 'layer 1: TLS wire',
          }),
          encPanel: panel(
            368,
            336,
            'Three encryption layers',
            [
              '1. TLS: protects wire packets',
              '2. Disk KMS: raw SSD blocks',
              '! pg_dump sees disk plaintext',
              '3. Envelope: DEK wrapped by KEK',
              '+ slow logs & pg_dump stay safe',
            ],
            { w: 234 },
          ),
          pgZone: pgZone(),
          pg: pg({ sub: 'sees ciphertext cols', load: 0.24 }),
          buffers: buffers({ sub: 'cipher cols stay opaque' }),
          disk: disk({
            sub: 'disk KMS + wrapped DEKs',
            tags: [tag('pg_dump unreadable', 'green')],
          }),
        },
        {
          kms2api: link('kms', 'api', { label: 'wrap DEK', fromSide: 't', toSide: 'b', heads: 'both', labelAt: 0.34, tone: 'amber' }),
          api2tls: link('api', 'tlsGate', { label: 'TLS + enc', fromSide: 'r', toSide: 'l', mid: 0.48, tone: 'green' }),
          tls2pg: link('tlsGate', 'pg', { label: 'SQL', fromSide: 'r', toSide: 'l', mid: 0.5, tone: 'amber' }),
          pg2buf: link('pg', 'buffers', { label: '8 KiB', fromSide: 'b', toSide: 't', heads: 'both', tone: 'teal' }),
          buf2disk: link('buffers', 'disk', { label: 'KMS blocks', fromSide: 'b', toSide: 't', heads: 'both', tone: 'teal' }),
        },
        [
          { path: ['kms2api'], kind: 'lock', rate: 0.9 },
          { path: ['api2tls', 'tls2pg'], kind: 'sql', keys: ['A', 'B', 'C'], bounce: true, back: 'ack', rate: 1.5 },
        ],
      ),
    },
    {
      short: '3 models',
      chapter: 'technique',
      title: 'Compare database, schema, and shared-table tenancy models',
      body: [
        'Database <span class="term">multi-tenancy</span> shares infrastructure across independent customers while isolating data and performance.',
        'At 10,000 merchants, three patterns trade isolation for scale.<ul><li><b>DB-per-tenant:</b> strong isolation, yet separate connection pools and per-DB overhead fail to scale across thousands of tenants.</li><li><b>Schema-per-tenant:</b> 10,000 schemas × 20 objects (tables + indexes) = 200,000 <code>pg_class</code> rows, bloating catalogs and migrations.</li><li><b>Shared tables:</b> 12 core tables keyed by <code>merchant_id</code> scale smoothly if queries filter tenants.</li></ul>',
      ],
      callout: {
        kind: 'insight',
        text: 'Shared tables keep <code>pg_class</code> small and buffer pools warm, shifting isolation duty to query filtering.',
      },
      changes: [
        '− Cloud KMS (KEK)',
        '− TLS + SCRAM',
        '− Three encryption layers',
        '− shared_buffers',
        '− Storage / pg_dump',
        '+ Shared tables',
        '+ Schema-per-tenant',
        '+ DB-per-tenant',
        '+ 10,000-tenant comparison',
        '~ Schema objects 12 → 200000 (schema-per risk)',
      ],
      metrics: {
        leaks: { v: 0, tone: 'good' },
        objects: { v: 200000, tone: 'warn' },
        authn: { v: 'TLS+SCRAM', tone: 'good' },
        impactMs: 6,
      },
      scene: scene(
        {
          api: api({
            x: 92,
            y: 232,
            w: 174,
            sub: '10k merchants',
            tags: [tag('weighs 3 models', 'amber')],
          }),
          sharedModel: box(374, 108, 'Shared tables', {
            icon: 'layers',
            tone: 'green',
            w: 204,
            sub: '12 objs + merchant_id',
          }),
          schemaModel: box(374, 232, 'Schema-per-tenant', {
            icon: 'table',
            tone: 'amber',
            w: 204,
            sub: '200k pg_class rows',
          }),
          dbModel: box(374, 356, 'DB-per-tenant', {
            icon: 'db',
            tone: 'slate',
            w: 204,
            sub: '10k pools & caches → OOM',
          }),
          pgZone: pgZone({ sub: '10,000-tenant math' }),
          pg: pg({
            sub: 'pg_class & pools',
            load: 0.42,
          }),
          tenancyPanel: panel(
            656,
            290,
            '10,000-tenant comparison',
            [
              '! DB-per: pools & RAM limit scale',
              '! Schema-per: 200k pg_class rows',
              '! 10,000× DDL migration fanout',
              '+ Shared: 12 objs, 1 pool, fast',
              '# needs strict merchant_id scope',
            ],
            { w: 244 },
          ),
        },
        {
          toShared: link('api', 'sharedModel', { label: '12 objs', fromSide: 'r', toSide: 'l', fromShift: -14, mid: 0.45, tone: 'green' }),
          toSchema: link('api', 'schemaModel', { label: '200k objs', fromSide: 'r', toSide: 'l', mid: 0.45, style: 'dashed', tone: 'amber' }),
          toDb: link('api', 'dbModel', { label: '10k DBs', fromSide: 'r', toSide: 'l', fromShift: 14, mid: 0.45, style: 'dashed', tone: 'slate' }),
          shared2pg: link('sharedModel', 'pg', { label: '1 pool', fromSide: 'r', toSide: 'l', mid: 0.5, tone: 'green' }),
        },
        [
          { path: ['toShared', 'shared2pg'], kind: 'sql', keys: ['A', 'B', 'E'], bounce: true, back: 'ack', rate: 1.8 },
        ],
      ),
    },
    {
      short: 'Missed WHERE',
      chapter: 'problem',
      title: 'A forgotten WHERE clause leaks another merchant’s payouts',
      body: [
        'Meridian Pay adopts shared tables (12 core schema objects), keeping <code>pg_class</code> tiny and PgBouncer shared. Weeks later, a new Reporting endpoint queries pending payouts and forgets <code>WHERE merchant_id = $1</code>.',
        'Because all merchants share the <code>transactions</code> table, Merchant A’s request returns Merchant B’s rows (one cross-tenant leak). Relying solely on code review makes one missed filter a cross-tenant breach.',
      ],
      callout: {
        kind: 'warn',
        text: 'Application-only filtering fails silently: one missing <code>WHERE</code> clause leaks neighboring tenants with zero database errors.',
      },
      changes: [
        '− DB-per-tenant',
        '− Schema-per-tenant',
        '− Shared tables',
        '− 10,000-tenant comparison',
        '+ Reporting API',
        '+ PgBouncer',
        '+ Forgotten WHERE clause',
        '+ transactions (shared)',
        '+ Shared table: 12 objects',
        '~ Schema objects 200000 → 12',
        '~ Cross-tenant leaks 0 → 1',
      ],
      metrics: {
        leaks: { v: 1, tone: 'bad' },
        objects: 12,
        authn: { v: 'TLS+SCRAM', tone: 'good' },
        impactMs: 6,
      },
      scene: scene(
        {
          api: api({
            y: 118,
            label: 'Merchant A App',
            sub: 'WHERE merchant_id = A',
            tags: [tag('scoped ok', 'green')],
          }),
          reporting: reporting({
            tags: [tag('leaks B to A!', 'red')],
          }),
          pooler: pooler(),
          leakPanel: panel(
            368,
            344,
            'Forgotten WHERE clause',
            [
              '+ Checkout: WHERE merchant_id=$1',
              "! Report:   WHERE status='pend'",
              '! missing merchant_id filter!',
              '! returns A + B + E rows to A',
              '# app review alone is fragile',
            ],
            { w: 234 },
          ),
          pgZone: pgZone(),
          pg: pg({ sub: 'no engine guard yet', state: 'hot', load: 0.32 }),
          txns: txns({
            cells: { 1: 'hot', 4: 'hot' },
          }),
          dbPanel: panel(
            656,
            382,
            'Shared table: 12 objects',
            [
              '+ pg_class stays tiny (12 objs)',
              '! shared rows: A, B, E mixed',
              '! B rows returned to Merchant A',
            ],
            { w: 244 },
          ),
        },
        {
          api2pool: link('api', 'pooler', { label: 'm = A', fromSide: 'r', toSide: 'l', toShift: -10, mid: 0.48, tone: 'green' }),
          rep2pool: link('reporting', 'pooler', { label: 'no WHERE', fromSide: 'r', toSide: 'l', toShift: 10, mid: 0.42, tone: 'red' }),
          pool2pg: link('pooler', 'pg', { label: 'unfiltered', fromSide: 'r', toSide: 'l', tone: 'red', mid: 0.5 }),
          pg2txns: link('pg', 'txns', { label: 'leaks B!', fromSide: 'b', toSide: 't', heads: 'both', tone: 'red' }),
        },
        [
          { path: ['api2pool', 'pool2pg'], kind: 'sql', keys: ['A'], bounce: true, back: 'ack', rate: 1.0 },
          { path: ['rep2pool', 'pool2pg'], kind: 'fail', keys: ['B'], bounce: true, back: 'fail', rate: 1.6 },
        ],
      ),
    },
    {
      short: 'RLS gate',
      chapter: 'solution',
      title: 'Row-Level Security enforces tenant isolation inside PostgreSQL',
      body: [
        'PostgreSQL <span class="term">row-level security</span> (RLS) attaches a predicate inside the engine so queries only touch rows matching a tenant policy. Run <code>ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;</code> comparing <code>merchant_id</code> to <code>current_setting(\'app.merchant_id\', true)</code> via <code>nullif(..., \'\')::int</code>.',
        'Table owners bypass RLS unless <code>FORCE ROW LEVEL SECURITY</code> is set, while <code>SUPERUSER</code> and <code>BYPASSRLS</code> roles always bypass it. Keep runtime roles unprivileged and lead composite indexes with <code>(merchant_id, created_at)</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'Under PgBouncer transaction pooling, always use transaction-local <code>SET LOCAL app.merchant_id</code> instead of session <code>SET</code> so tenant state never leaks.',
      },
      changes: [
        '− Forgotten WHERE clause',
        '+ RLS + PgBouncer checklist',
        '− Shared table: 12 objects',
        '+ RLS policy & index',
        '~ PgBouncer sets SET LOCAL per txn',
        '~ Reporting API blocked from B/E rows',
        '~ Cross-tenant leaks 1 → 0',
      ],
      metrics: {
        leaks: { v: 0, tone: 'good' },
        objects: 12,
        authn: { v: 'TLS+SCRAM', tone: 'good' },
        impactMs: 6,
      },
      scene: scene(
        {
          api: api({
            y: 118,
            label: 'Merchant A App',
            sub: 'app.merchant_id = A',
            tags: [tag('reads A only', 'green')],
          }),
          reporting: reporting({
            sub: 'still omits WHERE!',
            tags: [tag('RLS stops leak', 'green')],
          }),
          pooler: pooler({
            sub: 'SET LOCAL per txn',
            tags: [tag('safe under txn pool', 'green')],
          }),
          rlsPanel: panel(
            368,
            344,
            'RLS + PgBouncer checklist',
            [
              '+ ENABLE + FORCE RLS policy',
              '+ no owner, SUPERUSER, BYPASSRLS',
              '+ idx (merchant_id, created_at)',
              '+ SET LOCAL in BEGIN..COMMIT',
              '! session SET leaks across txns',
            ],
            { w: 234 },
          ),
          pgZone: pgZone(),
          pg: pg({ sub: 'injects tenant policy', load: 0.28 }),
          txns: txns({
            label: 'transactions (RLS: A)',
            cells: { 1: 'dim', 3: 'dim', 4: 'dim' },
          }),
          dbPanel: panel(
            656,
            382,
            'RLS policy & index',
            [
              '> POLICY tenant_iso ON txns',
              '> USING (merchant_id = nullif(',
              ">  current_setting('app.merchant_id'",
              ">  , true), '')::int)",
              '+ B & E rows hidden by engine',
            ],
            { w: 260 },
          ),
        },
        {
          api2pool: link('api', 'pooler', { label: 'txn A', fromSide: 'r', toSide: 'l', toShift: -10, mid: 0.48, tone: 'green' }),
          rep2pool: link('reporting', 'pooler', { label: 'txn A', fromSide: 'r', toSide: 'l', toShift: 10, mid: 0.42, tone: 'amber' }),
          pool2pg: link('pooler', 'pg', { label: 'SET LOCAL', fromSide: 'r', toSide: 'l', tone: 'amber', mid: 0.5 }),
          pg2txns: link('pg', 'txns', { label: 'A rows only', fromSide: 'b', toSide: 't', heads: 'both', tone: 'green' }),
        },
        [
          { path: ['api2pool', 'pool2pg'], kind: 'lock', keys: ['A'], bounce: true, back: 'ack', rate: 1.3 },
          { path: ['rep2pool', 'pool2pg'], kind: 'sql', keys: ['A'], bounce: true, back: 'ack', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Noisy tenant',
      chapter: 'problem',
      title: 'A whale tenant’s unindexed export starves small merchants',
      body: [
        'RLS prevents cross-tenant data leaks, yet tenants still share CPU, disk IOPS, and <code>shared_buffers</code>. When whale Merchant A launches a huge unindexed export, tiny Merchant E’s checkouts spike from 6 to 180 ms (illustrative).',
        'A <span class="term">noisy neighbor</span> happens when one tenant’s heavy workload starves shared CPU, disk IOPS, or memory from other tenants on the cluster.',
      ],
      callout: {
        kind: 'warn',
        text: 'Data isolation is not performance isolation: one unindexed batch export can sweep hot checkout pages out of <code>shared_buffers</code>.',
      },
      changes: [
        '− RLS + PgBouncer checklist',
        '+ Noisy neighbor impact',
        '− RLS policy & index',
        '+ Shared resource contention',
        '~ Merchant A Job floods primary',
        '~ Noisy impact 6 → 180 ms',
      ],
      metrics: {
        leaks: { v: 0, tone: 'good' },
        objects: 12,
        authn: { v: 'TLS+SCRAM', tone: 'good' },
        impactMs: { v: 180, tone: 'bad' },
      },
      scene: scene(
        {
          api: api({
            y: 118,
            label: 'Merchant E App',
            sub: 'tiny tenant · 180 ms',
            tags: [tag('impact: 180 ms', 'red')],
          }),
          reporting: reporting({
            label: 'Merchant A Job',
            sub: 'unindexed 10M scan',
            state: 'hot',
            tags: [tag('CPU + IOPS hog', 'red')],
          }),
          pooler: pooler({
            sub: 'CPU & cache full!',
            tags: [tag('queueing E behind A', 'red')],
          }),
          noisePanel: panel(
            368,
            344,
            'Noisy neighbor impact',
            [
              '! A runs huge unindexed export',
              '! burns CPU cores + NVMe IOPS',
              '! evicts E from shared_buffers',
              '! statement_timeout = 0 ms',
              '! tiny E slows 6 ms → 180 ms',
            ],
            { w: 234 },
          ),
          pgZone: pgZone(),
          pg: pg({
            sub: 'buffers thrashed!',
            state: 'hot',
            load: 0.98,
          }),
          txns: txns({
            label: 'transactions (shared)',
            cells: { 0: 'hot', 2: 'hot', 5: 'hot' },
          }),
          dbPanel: panel(
            656,
            382,
            'Shared resource contention',
            [
              '+ RLS hides A from E (0 leaks)',
              '! shared CPU, locks, buffer pool',
              '! A’s seq scan starves Merchant E',
            ],
            { w: 244 },
          ),
        },
        {
          api2pool: link('api', 'pooler', { label: '180 ms', fromSide: 'r', toSide: 'l', toShift: -10, mid: 0.48, tone: 'red' }),
          rep2pool: link('reporting', 'pooler', { label: 'big export', fromSide: 'r', toSide: 'l', toShift: 10, mid: 0.42, tone: 'red' }),
          pool2pg: link('pooler', 'pg', { label: '98% load', fromSide: 'r', toSide: 'l', tone: 'red', mid: 0.5 }),
          pg2txns: link('pg', 'txns', { label: 'thrashing', fromSide: 'b', toSide: 't', heads: 'both', tone: 'red' }),
        },
        [
          { path: ['rep2pool', 'pool2pg'], kind: 'sql', keys: ['A'], bounce: true, back: 'ack', rate: 3.2 },
          { path: ['api2pool', 'pool2pg'], kind: 'fail', keys: ['E'], bounce: true, back: 'fail', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Guardrails',
      chapter: 'tradeoff',
      title: 'Contain noisy neighbors with timeouts, limits, and silo tiers',
      body: [
        'PostgreSQL’s <code>statement_timeout</code> defaults to <code>0 ms</code> (unlimited). Setting a tight <code>statement_timeout</code> (such as <code>2000 ms</code> on the OLTP role) plus rate limits aborts runaway exports. Merchant E recovers to 8 ms (illustrative).',
        'Heavy exports route to read replicas, or a whale tenant migrates via <code>merchant_id</code>-filtered logical replication to a dedicated silo database. That adds routing complexity while keeping 9,999 small tenants cheap.',
      ],
      callout: {
        kind: 'insight',
        text: 'Start every tenant on shared RLS tables, enforce timeouts early, and promote only extreme whales to dedicated silos.',
      },
      changes: [
        '− Noisy neighbor impact',
        '+ Noisy-neighbor guardrails',
        '− Shared resource contention',
        '+ Whale Silo DB',
        '~ OLTP role enforces statement_timeout 2 s',
        '~ Merchant A Job routed to silo via logical CDC',
        '~ Noisy impact 180 → 8 ms',
      ],
      metrics: {
        leaks: { v: 0, tone: 'good' },
        objects: 12,
        authn: { v: 'TLS+SCRAM', tone: 'good' },
        impactMs: { v: 8, tone: 'good' },
      },
      scene: guardrailsScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Database security, encryption, and multi-tenancy summed up',
      body: [
        '<ul class="takeaways">' +
          '<li>Stop <b>SQL injection</b> with <code>$1</code> parameter bindings. Enable <code>ssl = on</code> (off by default) and <code>hostssl</code> with <code>scram-sha-256</code> in <code>pg_hba.conf</code>.</li>' +
          '<li>Separate DDL table owners from narrow DML roles. Layer TLS and disk KMS with <b>envelope encryption</b> (DEK wrapped by KMS KEK).</li>' +
          '<li>Choose shared <b>multi-tenancy</b> tables keyed by <code>merchant_id</code> over DB-per-tenant pool limits or 10,000-schema <code>pg_class</code> bloat.</li>' +
          '<li>Enforce <b>row-level security</b> on unprivileged roles with <code>FORCE ROW LEVEL SECURITY</code>, leading <code>(merchant_id, ...)</code> indexes, and <code>SET LOCAL</code> in PgBouncer transaction mode.</li>' +
          '<li>Contain <b>noisy neighbor</b> spikes with <code>statement_timeout</code> (0 ms default), rate caps, read replicas, and logical-CDC whale silos.</li>' +
          '</ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Design a Global Double-Entry Payments Ledger</b>. Putting storage, WAL, MVCC, isolation, replication, and consensus together end to end.',
      },
      metrics: {
        leaks: { v: 0, tone: 'good' },
        objects: 12,
        authn: { v: 'TLS+SCRAM', tone: 'good' },
        impactMs: { v: 8, tone: 'good' },
      },
      scene: guardrailsScene,
    },
  ],
};
