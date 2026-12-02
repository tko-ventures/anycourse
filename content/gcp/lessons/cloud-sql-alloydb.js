import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: apps on the left, auth/proxy in middle, Cloud SQL / AlloyDB nodes on the right.
const chk = (y = 178, o = {}) => box(96, y, 'Checkout API', { icon: 'service', tone: 'blue', ...o });
const store = (y = 246, o = {}) => box(96, y, 'Storefront', { icon: 'cart', tone: 'orange', ...o });
const bi = (y = 246, o = {}) => box(96, y, 'Analytics BI', { icon: 'chart', tone: 'violet', ...o });

export default {
  id: 'cloud-sql-alloydb',
  title: 'Cloud SQL & AlloyDB',
  summary: 'Protect Cloud SQL with Regional HA, scale catalog reads, connect privately, and adopt AlloyDB at scale.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'rpo', label: 'Write RPO' },
    { key: 'qps', label: 'Catalog QPS', better: 'higher' },
    { key: 'failover', label: 'Failover' },
    { key: 'connect', label: 'DB network' },
  ],
  legend: [
    ['http', 'SQL write'],
    ['fetch', 'SQL read'],
    ['repl', 'WAL replication'],
    ['token', 'IAM / Auth Proxy'],
    ['ack', 'committed / ok'],
    ['denied', 'lag / bottleneck'],
    ['fail', 'outage / blocked'],
  ],
  goals: [
    { text: 'Why single-zone Cloud SQL goes offline when one zone fails', step: 2 },
    { text: 'How Regional HA synchronous standby failover achieves zero RPO', step: 3 },
    { text: 'How read replicas scale catalog queries and introduce replication lag', step: 5 },
    { text: 'How Private IP and Cloud SQL Auth Proxy harden database connections', step: 7 },
    { text: 'When AlloyDB shared storage and columnar engine beat Cloud SQL', step: 9 },
  ],
  quiz: [
    {
      q: 'Nimbus Shop enables Regional HA on Cloud SQL PostgreSQL. During normal operation, can Storefront send product catalog reads to the HA standby?',
      options: [
        'Yes: Regional HA balances SELECT queries across primary and standby',
        'No: the HA standby stays passive for failover and serves zero reads',
        'Only when Storefront connects via public IP rather than Private IP',
      ],
      answer: 1,
      why: 'A Cloud SQL HA standby mirrors data synchronously for zero-RPO failover only. To scale read throughput, attach dedicated asynchronous read replicas.',
    },
    {
      q: 'After completing payment, a shopper refreshes their order history 200 ms later from an async read replica and sees nothing. What is the clean fix?',
      options: [
        'Route read-your-own-writes flows like recent orders straight to the primary',
        'Disable automated backups so WAL segments flush faster to replicas',
        'Replace Private Service Access with an open 0.0.0.0/0 firewall rule',
      ],
      answer: 0,
      why: 'Asynchronous read replicas incur WAL replication lag during bursts. Flows requiring immediate read-after-write consistency should read from the primary.',
    },
    {
      q: 'Security wants zero public IPs and zero static database TLS certificates on Cloud SQL connections. Which combination satisfies both rules?',
      options: [
        'Assign a static public IP and add Cloud Run egress NAT CIDRs to allowlists',
        'Enforce <code>constraints/sql.restrictPublicIp</code> and connect via Cloud SQL Auth Proxy',
        'Move every relational checkout table into unauthenticated Cloud Storage buckets',
      ],
      answer: 1,
      why: '<code>constraints/sql.restrictPublicIp</code> blocks public DB IPs via Org Policy, while Cloud SQL Auth Proxy uses <code>roles/cloudsql.client</code> IAM and auto-rotated encrypted tunnels.',
    },
    {
      q: 'Heavy live BI queries on PostgreSQL begin evicting Checkout’s buffer pool and saturating single-primary WAL I/O. Which upgrade fits cleanly?',
      options: [
        'Add more Regional HA standbys inside the same single-zone Cloud SQL instance',
        'Remove all database indexes so analytical table scans consume less disk RAM',
        'Adopt AlloyDB with shared disaggregated storage and its built-in columnar engine',
      ],
      answer: 2,
      why: 'AlloyDB keeps PostgreSQL compatibility while decoupling stateless compute nodes over one shared storage pool and accelerating analytical scans with a columnar engine.',
    },
  ],
  steps: [
    {
      short: 'Single zone',
      chapter: 'setup',
      title: 'Run relational orders on a zonal Cloud SQL instance',
      body: [
        'Nimbus Shop stores orders and inventory in <span class="term">Cloud SQL</span> (<code>sqladmin.googleapis.com</code>), Google Cloud’s managed relational service for PostgreSQL, MySQL, and SQL Server.',
        'Google automates OS patches, encryption, and backups. Starting in one zone (<code>europe-west1-b</code>), the instance serves an illustrative 2,000 catalog reads per second alongside Checkout writes.',
      ],
      callout: { kind: 'tip', text: 'Cloud SQL runs standard upstream PostgreSQL or MySQL engines, making lift-and-shift migrations straightforward.' },
      metrics: { rpo: 'backup window', qps: 2000, failover: 'manual', connect: 'public IP' },
      scene: scene(
        {
          chk: chk(178, { sub: 'orders + reads' }),
          zoneB: zone(555, 178, 360, 224, 'Zone: europe-west1-b', { tone: 'slate', sub: 'sqladmin.googleapis.com' }),
          primary: box(555, 182, 'Cloud SQL Primary', { icon: 'db', tone: 'violet', sub: 'PostgreSQL 16', tags: [tag('1 zone only', 'amber')] }),
          info: panel(400, 405, 'Managed single-zone Cloud SQL', [
            '+ managed : OS patching, backups & disk encryption',
            '! scope   : single zone (europe-west1-b) only',
            '> load    : ~2,000 QPS illustrative baseline',
          ], { w: 540 }),
        },
        {
          rw: link('chk', 'primary', { tone: 'blue', label: 'SQL R/W' }),
        },
        [{ path: ['rw'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 }],
      ),
    },
    {
      short: 'Zone outage',
      chapter: 'problem',
      title: 'A single-zone outage takes Checkout orders completely offline',
      body: [
        'When <code>europe-west1-b</code> suffers a power or cooling outage, the zonal database vanishes along with local availability.',
        'Catalog QPS drops to 0, orders fail immediately, and restoring from backups loses recent transactions committed since the last archived write-ahead log.',
      ],
      callout: { kind: 'warn', text: 'Zonal databases are fine for dev/test sandboxes, never for production checkout paths.' },
      changes: [
        '+ Why single-zone databases drop orders panel',
        '− Managed single-zone Cloud SQL panel removed',
        '~ Zone europe-west1-b & Cloud SQL Primary offline',
        '~ Write RPO backup window → minutes lost! · Catalog QPS 2000 → 0 · Failover manual → offline!',
      ],
      metrics: { rpo: { v: 'minutes lost!', tone: 'bad' }, qps: { v: 0, tone: 'bad' }, failover: { v: 'offline!', tone: 'bad' }, connect: 'public IP' },
      scene: scene(
        {
          chk: chk(178, { sub: '503 DB timeout' }),
          zoneB: zone(555, 178, 360, 224, 'Zone: europe-west1-b', { tone: 'red', state: 'down', sub: 'zone outage!' }),
          primary: box(555, 182, 'Cloud SQL Primary', { icon: 'db', tone: 'red', state: 'down', sub: 'offline in zone b', tags: [tag('manual restore!', 'red')] }),
          outPanel: panel(400, 405, 'Why single-zone databases drop orders', [
            '! zone failure stops all writes & reads immediately',
            '! point-in-time recovery takes minutes & loses recent WAL',
          ], { w: 545 }),
        },
        {
          rw: link('chk', 'primary', { style: 'fail', label: 'timeout!' }),
        },
        [{ path: ['rw'], kind: 'fail', rate: 0.9 }],
      ),
    },
    {
      short: 'Regional HA',
      chapter: 'solution',
      title: 'Regional HA mirrors synchronously to a standby in another zone',
      body: [
        'Enable <span class="term">Regional HA</span> so Cloud SQL replicates synchronously via regional persistent storage between a primary in <code>europe-west1-b</code> and a standby in <code>europe-west1-c</code>.',
        'Every commit waits for both zones before acknowledging Checkout, giving zero RPO. If zone b fails, Cloud SQL fails over automatically in roughly 60 seconds.',
      ],
      callout: { kind: 'insight', text: 'Cloud SQL Regional HA keeps the same connection endpoint across failover, so app code reconnects automatically.' },
      changes: [
        '+ Region: europe-west1 (Regional HA) zone, Primary (zone b), Standby (zone c) & Regional HA panel',
        '− Zone: europe-west1-b, Cloud SQL Primary & Why single-zone databases drop orders panel removed',
        '~ Write RPO minutes lost! → 0 (sync) · Catalog QPS 0 → 2000 · Failover offline! → ~60 s auto',
      ],
      metrics: { rpo: { v: '0 (sync)', tone: 'good' }, qps: 2000, failover: { v: '~60 s auto', tone: 'good' }, connect: 'public IP' },
      scene: scene(
        {
          chk: chk(182, { sub: 'writes -> primary' }),
          reg: zone(532, 182, 464, 232, 'Region: europe-west1 (Regional HA)', { tone: 'blue', sub: 'sync regional disk' }),
          primary: box(400, 184, 'Primary (zone b)', { icon: 'db', tone: 'violet', sub: 'active R/W', tags: [tag('RPO = 0', 'green')] }),
          standby: box(646, 184, 'Standby (zone c)', { icon: 'db', tone: 'slate', state: 'dim', sub: 'passive failover', tags: [tag('no reads', 'amber')] }),
          haPanel: panel(400, 405, 'Regional HA synchronous failover', [
            '+ sync mirror across zones -> 0 data loss (RPO = 0)',
            '+ zone failure -> automatic promotion in ~60 s',
            '> trade-off    -> slight cross-zone commit hop',
          ], { w: 545 }),
        },
        {
          rw: link('chk', 'primary', { tone: 'blue', label: 'SQL commit' }),
          sync: link('primary', 'standby', { tone: 'teal', label: 'sync WAL' }),
        },
        [
          { path: ['rw'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['sync'], kind: 'repl', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Hot standby',
      chapter: 'tradeoff',
      title: 'A Regional HA standby cannot serve catalog reads',
      body: [
        'Predict first: does enabling Regional HA double Storefront’s read throughput? No: the HA standby stays strictly passive and handles zero read queries.',
        'During a flash sale pushing 8,000 catalog reads per second, the single primary hits 95% CPU saturation. Throughput drops back while the standby sits idle.',
      ],
      callout: { kind: 'warn', text: 'Keep HA standbys strictly for failover; scaling read capacity requires dedicated read-only copies.' },
      changes: [
        '+ Storefront & Why Regional HA does not scale reads panel',
        '− Regional HA synchronous failover panel removed',
        '~ Primary (zone b) saturated at 95% CPU',
      ],
      metrics: { rpo: '0 (sync)', qps: { v: 2000, tone: 'warn' }, failover: '~60 s auto', connect: 'public IP' },
      scene: scene(
        {
          chk: chk(118, { sub: 'orders R/W' }),
          store: store(242, { sub: '8,000 QPS surge' }),
          reg: zone(532, 182, 464, 232, 'Region: europe-west1 (Regional HA)', { tone: 'blue', sub: 'standby passive' }),
          primary: box(400, 184, 'Primary (zone b)', { icon: 'db', tone: 'red', state: 'hot', load: 0.95, sub: '95% CPU saturated', tags: [tag('read wall!', 'red')] }),
          standby: box(646, 184, 'Standby (zone c)', { icon: 'db', tone: 'slate', state: 'dim', sub: 'idle · failover only', tags: [tag('0 reads', 'amber')] }),
          hotPanel: panel(400, 405, 'Why Regional HA does not scale reads', [
            '! standby stays closed to SQL clients until failover',
            '! Checkout writes + 8,000 catalog reads crowd 1 VM',
          ], { w: 545 }),
        },
        {
          w1: link('chk', 'primary', { fromSide: 'r', toSide: 'l', toShift: -12, tone: 'blue', label: 'writes', mid: 0.45 }),
          r1: link('store', 'primary', { fromSide: 'r', toSide: 'l', toShift: 12, tone: 'red', label: '8k reads', mid: 0.45 }),
          sync: link('primary', 'standby', { tone: 'teal', label: 'sync WAL' }),
        },
        [
          { path: ['w1'], kind: 'http', rate: 0.6 },
          { path: ['r1'], kind: 'denied', rate: 1.0 },
          { path: ['sync'], kind: 'repl', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Read scale',
      chapter: 'solution',
      title: 'Attach read replicas to offload Storefront catalog queries',
      body: [
        'Add a <span class="term">read replica</span>, an asynchronous copy of the primary that accepts independent read-only SQL connections.',
        'Storefront routes catalog browsing to two read replicas, scaling illustrative Catalog QPS to 8,000 while Checkout writes stay cleanly isolated on the primary.',
      ],
      callout: { kind: 'tip', text: 'Cloud SQL read replicas can also live in another region for lower cross-ocean read latency and disaster recovery promotion.' },
      changes: [
        '+ Read Replicas (x2) & Async read scaling panel',
        '− Why Regional HA does not scale reads panel removed',
        '~ Primary (zone b) relieved · Catalog QPS 2000 → 8000',
      ],
      metrics: { rpo: '0 (sync)', qps: { v: 8000, tone: 'good' }, failover: '~60 s auto', connect: 'public IP' },
      scene: scene(
        {
          chk: chk(114, { sub: 'writes -> primary' }),
          store: store(246, { sub: 'catalog reads' }),
          reg: zone(532, 182, 464, 268, 'Region: europe-west1', { tone: 'blue', sub: 'HA + read replicas' }),
          primary: box(400, 114, 'Primary (zone b)', { icon: 'db', tone: 'violet', sub: 'writes + HA sync' }),
          standby: box(646, 114, 'Standby (zone c)', { icon: 'db', tone: 'slate', state: 'dim', sub: 'HA failover only' }),
          replicas: box(400, 246, 'Read Replicas (x2)', { icon: 'db', tone: 'teal', sub: '8,000 catalog QPS', tags: [tag('read scaled', 'green')] }),
          repPanel: panel(400, 414, 'Async read replicas scale catalog queries', [
            '+ Checkout writes stay isolated on Primary',
            '+ Storefront reads fan out across Read Replicas',
            '> HA Standby still handles failover separately',
          ], { w: 545 }),
        },
        {
          w1: link('chk', 'primary', { tone: 'blue', label: 'SQL writes' }),
          sync: link('primary', 'standby', { tone: 'teal', label: 'sync HA' }),
          wal: link('primary', 'replicas', { fromSide: 'b', toSide: 't', style: 'dashed', tone: 'teal', label: 'async WAL' }),
          r1: link('store', 'replicas', { tone: 'green', label: '8k reads' }),
        },
        [
          { path: ['w1'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['sync'], kind: 'repl', rate: 0.7 },
          { path: ['wal'], kind: 'repl', rate: 0.8 },
          { path: ['r1'], kind: 'fetch', bounce: true, back: 'ack', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Replica lag',
      chapter: 'tradeoff',
      title: 'Asynchronous replicas incur lag and serve stale post-write reads',
      body: [
        'Because read replicas apply WAL streams asynchronously, heavy write bursts cause <span class="term">replication lag</span>, a window where replicas hold slightly older rows than the primary.',
        'A shopper pays at Checkout, refreshes “My Orders” 200 ms later off a lagging replica, and sees no order. Also, leaving public DB IPs exposed invites outside scans.',
      ],
      callout: { kind: 'warn', text: 'Route read-your-own-writes flows straight to the primary; reserve replicas for tolerant catalog and report reads.' },
      changes: [
        '+ Replication lag & public IP exposure panel',
        '− Async read replicas scale catalog queries panel removed',
        '~ Read Replicas (x2) lagging behind primary WAL · DB network public IP → public IP!',
      ],
      metrics: { rpo: '0 (sync)', qps: 8000, failover: '~60 s auto', connect: { v: 'public IP!', tone: 'warn' } },
      scene: scene(
        {
          chk: chk(114, { sub: 'writes order #904' }),
          store: store(246, { sub: 'reads order #904?' }),
          reg: zone(532, 182, 464, 268, 'Region: europe-west1', { tone: 'blue', sub: '400 ms async lag!' }),
          primary: box(400, 114, 'Primary (zone b)', { icon: 'db', tone: 'violet', sub: 'has order #904' }),
          standby: box(646, 114, 'Standby (zone c)', { icon: 'db', tone: 'slate', state: 'dim', sub: 'HA failover only' }),
          replicas: box(400, 246, 'Read Replicas (x2)', { icon: 'db', tone: 'red', sub: '400 ms lag!', tags: [tag('stale order!', 'red')] }),
          lagPanel: panel(400, 414, 'Replication lag & public IP exposure', [
            '! async WAL falls 400 ms behind during write spikes',
            '! read-after-write queries must hit Primary directly',
            '! public DB endpoints still need IP allowlist hygiene',
          ], { w: 545 }),
        },
        {
          w1: link('chk', 'primary', { tone: 'blue', label: 'commit #904' }),
          sync: link('primary', 'standby', { tone: 'teal', label: 'sync HA' }),
          wal: link('primary', 'replicas', { fromSide: 'b', toSide: 't', style: 'dashed', tone: 'red', label: '400 ms lag' }),
          r1: link('store', 'replicas', { tone: 'red', label: 'stale read!' }),
        },
        [
          { path: ['w1'], kind: 'http', bounce: true, back: 'ack', rate: 0.7 },
          { path: ['wal'], kind: 'denied', rate: 0.7 },
          { path: ['r1'], kind: 'denied', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Auth Proxy',
      chapter: 'solution',
      title: 'Lock down Cloud SQL with Private IP and the Auth Proxy',
      body: [
        'Enforce <code>constraints/sql.restrictPublicIp</code> via Org Policy so Cloud SQL allocates only a VPC Private IP over Private Service Access (<code>servicenetworking.googleapis.com</code>).',
        'Pair Private IP with the <span class="term">Cloud SQL Auth Proxy</span> and <code>roles/cloudsql.client</code>: workloads authenticate with IAM and encrypted, auto-rotated mTLS tunnels instead of static firewall allowlists.',
      ],
      callout: { kind: 'insight', text: 'Cloud SQL Auth Proxy removes static SSL cert rotation and IP allowlists while verifying caller IAM identity on every tunnel.' },
      changes: [
        '+ Cloud SQL Proxy, Public Internet, Private VPC + Peering zone & Hardened Private IP + Auth Proxy panel',
        '− Storefront, Region: europe-west1 zone, Standby (zone c) & Replication lag panel removed',
        '~ DB network public IP! → Private + Proxy',
      ],
      metrics: { rpo: '0 (sync)', qps: 8000, failover: '~60 s auto', connect: { v: 'Private + Proxy', tone: 'good' } },
      scene: scene(
        {
          chk: chk(136, { x: 88, sub: 'Auth Proxy sidecar' }),
          iam: box(342, 136, 'Cloud SQL Proxy', { icon: 'shield', tone: 'amber', sub: 'roles/cloudsql.client', tags: [tag('IAM + mTLS', 'green')] }),
          pubNet: box(342, 260, 'Public Internet', { icon: 'users', tone: 'red', sub: 'port 5432 scan' }),
          vpcZone: zone(622, 198, 316, 250, 'Private VPC + Peering', { tone: 'teal', sub: 'restrictPublicIp on' }),
          primary: box(622, 136, 'Cloud SQL Primary', { icon: 'db', tone: 'violet', sub: '10.88.0.3 (private)' }),
          replicas: box(622, 260, 'Read Replicas (x2)', { icon: 'db', tone: 'teal', sub: '10.88.0.4 (private)', tags: [tag('zero pub IP', 'green')] }),
          secPanel: panel(400, 414, 'Hardened Private IP + Auth Proxy connection', [
            '+ constraints/sql.restrictPublicIp blocks public endpoints',
            '+ servicenetworking.googleapis.com peers DB privately',
            '+ Cloud SQL Auth Proxy uses roles/cloudsql.client IAM',
          ], { w: 560 }),
        },
        {
          toProxy: link('chk', 'iam', { tone: 'amber', label: 'IAM' }),
          toDb: link('iam', 'primary', { tone: 'green', label: 'mTLS VPC' }),
          wal: link('primary', 'replicas', { fromSide: 'b', toSide: 't', style: 'dashed', tone: 'teal', label: 'async WAL' }),
          blk: link('pubNet', 'replicas', { style: 'fail', label: 'no public IP' }),
        },
        [
          { path: ['toProxy', 'toDb'], kind: 'token', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['blk'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'HTAP wall',
      chapter: 'problem',
      title: 'Heavy OLTP plus live analytics hit Cloud SQL single-node walls',
      body: [
        'Nimbus Shop scales to tens of thousands of writes per second while Analytics runs live order-margin SQL queries on the same Postgres database.',
        'Traditional row-oriented buffer pools thrash as analytical scans evict hot Checkout pages, while single-primary disk and WAL replication throughput hits a ceiling.',
      ],
      callout: { kind: 'warn', text: 'Mixed transactional and analytical queries compete for the same row cache and disk bandwidth on single-primary engines.' },
      changes: [
        '+ Analytics BI, Cloud SQL (Single-Primary Disk) zone & Single-primary row-store bottlenecks panel',
        '− Cloud SQL Proxy, Public Internet, Private VPC + Peering zone, Read Replicas (x2) & Hardened Private IP panel removed',
        '~ Catalog QPS 8000 → 1200',
      ],
      metrics: { rpo: '0 (sync)', qps: { v: 1200, tone: 'bad' }, failover: '~60 s auto', connect: 'Private + Proxy' },
      scene: scene(
        {
          chk: chk(114, { sub: 'heavy OLTP writes' }),
          bi: bi(246, { sub: 'live margin scans' }),
          reg: zone(555, 180, 390, 232, 'Cloud SQL (Single-Primary Disk)', { tone: 'red', sub: 'OLTP + BI clash' }),
          primary: box(555, 184, 'Cloud SQL Primary', { icon: 'db', tone: 'red', state: 'hot', load: 0.96, sub: 'buffer pool thrash', tags: [tag('WAL & cache wall!', 'red')] }),
          wallPanel: panel(400, 405, 'Single-primary row-store bottlenecks', [
            '! BI table scans evict hot Checkout pages from RAM',
            '! single-VM disk & WAL caps stall heavy OLTP scale',
          ], { w: 545 }),
        },
        {
          w1: link('chk', 'primary', { fromSide: 'r', toSide: 'l', toShift: -12, tone: 'red', label: 'WAL stall', mid: 0.45 }),
          q1: link('bi', 'primary', { fromSide: 'r', toSide: 'l', toShift: 12, tone: 'red', label: 'scan rows', mid: 0.45 }),
        },
        [
          { path: ['w1'], kind: 'denied', rate: 0.9 },
          { path: ['q1'], kind: 'denied', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'AlloyDB',
      chapter: 'solution',
      title: 'AlloyDB decouples shared storage and adds a columnar engine',
      body: [
        'For demanding Postgres workloads, adopt <span class="term">AlloyDB</span> (<code>alloydb.googleapis.com</code>, accessed via <code>roles/alloydb.client</code>), Google Cloud’s PostgreSQL-compatible database with a disaggregated storage tier.',
        'Primary and read-pool nodes share one storage pool via log shipping rather than copying databases. Meanwhile, a built-in <span class="term">columnar engine</span> speeds up live BI scans.',
      ],
      callout: { kind: 'insight', text: 'AlloyDB stays wire-compatible with PostgreSQL while eliminating primary-to-replica storage duplication and cross-node WAL bottlenecks.' },
      changes: [
        '+ AlloyDB for PostgreSQL zone, Primary Compute, Read Pool Nodes, Shared Storage Pool & AlloyDB panel',
        '− Cloud SQL (Single-Primary Disk) zone, Cloud SQL Primary & Single-primary bottlenecks panel removed',
        '~ Write RPO 0 (sync) → 0 (shared pool) · Catalog QPS 1200 → 45000 · Failover ~60 s auto → < 60 s fast',
      ],
      metrics: { rpo: { v: '0 (shared pool)', tone: 'good' }, qps: { v: 45000, tone: 'good' }, failover: { v: '< 60 s fast', tone: 'good' }, connect: 'Private + Proxy' },
      scene: scene(
        {
          chk: chk(114, { x: 92, sub: 'roles/alloydb.client' }),
          bi: bi(246, { x: 92, sub: 'live inventory SQL' }),
          alloyZone: zone(532, 180, 500, 250, 'AlloyDB for PostgreSQL', { tone: 'violet', sub: 'alloydb.googleapis.com' }),
          priNode: box(382, 118, 'Primary Compute', { icon: 'service', tone: 'blue', sub: 'stateless OLTP' }),
          readPool: box(382, 246, 'Read Pool Nodes', { icon: 'layers', tone: 'teal', sub: 'columnar engine', tags: [tag('columnar BI', 'green')] }),
          pool: box(674, 182, 'Shared Storage Pool', { icon: 'disk', tone: 'teal', sub: 'log-structured tier', tags: [tag('zero copy lag', 'green')] }),
          alloyPanel: panel(400, 414, 'AlloyDB disaggregated storage & columnar engine', [
            '+ Primary ships WAL to shared distributed storage',
            '+ Read Pool queries shared blocks + columnar cache',
            '+ fast < 60 s failover with full Postgres SQL support',
          ], { w: 560 }),
        },
        {
          w1: link('chk', 'priNode', { tone: 'blue', label: 'OLTP writes' }),
          q1: link('bi', 'readPool', { tone: 'violet', label: 'BI SQL' }),
          wal: link('priNode', 'pool', { fromSide: 'r', toSide: 'l', toShift: -12, tone: 'teal', label: 'WAL', mid: 0.45 }),
          rd: link('readPool', 'pool', { fromSide: 'r', toSide: 'l', toShift: 12, tone: 'green', label: 'blocks', mid: 0.45 }),
        },
        [
          { path: ['w1', 'wal'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['q1', 'rd'], kind: 'fetch', bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Run production <b>Cloud SQL</b> with <b>Regional HA</b> synchronous replication for zero-RPO automatic zone failover.</li>
          <li>HA standbys serve zero normal reads; attach asynchronous <b>read replicas</b> to scale catalog queries.</li>
          <li>Guard against async <b>replication lag</b> by routing read-your-own-writes flows back to the primary.</li>
          <li>Enforce <code>constraints/sql.restrictPublicIp</code> and connect with <b>Cloud SQL Auth Proxy</b> (<code>roles/cloudsql.client</code>).</li>
          <li>Pick <b>AlloyDB</b> (<code>alloydb.googleapis.com</code>) when Postgres OLTP plus heavy analytical scans outgrow Cloud SQL.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Firestore, Memorystore & Bigtable</b>. Serverless documents, sub-millisecond Redis caches, and high-scale wide columns.' },
      metrics: { rpo: { v: '0 (shared pool)', tone: 'good' }, qps: { v: 45000, tone: 'good' }, failover: { v: '< 60 s fast', tone: 'good' }, connect: 'Private + Proxy' },
      scene: scene(
        {
          chk: chk(114, { x: 92, sub: 'roles/alloydb.client' }),
          bi: bi(246, { x: 92, sub: 'live inventory SQL' }),
          alloyZone: zone(532, 180, 500, 250, 'AlloyDB for PostgreSQL', { tone: 'violet', sub: 'alloydb.googleapis.com' }),
          priNode: box(382, 118, 'Primary Compute', { icon: 'service', tone: 'blue', sub: 'stateless OLTP' }),
          readPool: box(382, 246, 'Read Pool Nodes', { icon: 'layers', tone: 'teal', sub: 'columnar engine', tags: [tag('columnar BI', 'green')] }),
          pool: box(674, 182, 'Shared Storage Pool', { icon: 'disk', tone: 'teal', sub: 'log-structured tier', tags: [tag('zero copy lag', 'green')] }),
          alloyPanel: panel(400, 414, 'AlloyDB disaggregated storage & columnar engine', [
            '+ Primary ships WAL to shared distributed storage',
            '+ Read Pool queries shared blocks + columnar cache',
            '+ fast < 60 s failover with full Postgres SQL support',
          ], { w: 560 }),
        },
        {
          w1: link('chk', 'priNode', { tone: 'blue', label: 'OLTP writes' }),
          q1: link('bi', 'readPool', { tone: 'violet', label: 'BI SQL' }),
          wal: link('priNode', 'pool', { fromSide: 'r', toSide: 'l', toShift: -12, tone: 'teal', label: 'WAL', mid: 0.45 }),
          rd: link('readPool', 'pool', { fromSide: 'r', toSide: 'l', toShift: 12, tone: 'green', label: 'blocks', mid: 0.45 }),
        },
        [
          { path: ['w1', 'wal'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['q1', 'rd'], kind: 'fetch', bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
  ],
};
