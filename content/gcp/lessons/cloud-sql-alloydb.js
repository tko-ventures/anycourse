import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: apps on the left, the database instances on the right, one panel (`info`) below.
const chk = (y = 178, o = {}) => box(96, y, 'Checkout API', { icon: 'service', tone: 'blue', ...o });
const store = (y = 246, o = {}) => box(96, y, 'Storefront', { icon: 'cart', tone: 'orange', ...o });
const bi = (y = 246, o = {}) => box(96, y, 'Analytics BI', { icon: 'chart', tone: 'violet', ...o });
const region = (o = {}) => zone(532, 182, 464, 268, 'Region: europe-west1', { tone: 'blue', ...o });
const info = (title, lines, y = 414) => panel(400, y, title, lines, { w: 545 });

// Steps 10 and 11: the AlloyDB cluster.
const alloy = () => scene(
  {
    chk: chk(104, { sub: 'writes orders' }),
    store: store(204, { sub: 'catalog reads' }),
    bi: bi(304, { sub: 'margin queries' }),
    alloyZone: zone(540, 190, 480, 290, 'AlloyDB cluster', { tone: 'violet', sub: 'europe-west1' }),
    priNode: box(410, 104, 'Primary instance', { icon: 'db', tone: 'violet', sub: 'the only writer' }),
    poolCat: box(410, 204, 'Read pool: catalog', { icon: 'layers', tone: 'teal', sub: '2 nodes, load-balanced' }),
    poolBi: box(410, 304, 'Read pool: analytics', { icon: 'layers', tone: 'teal', sub: 'columnar engine on' }),
    pool: box(672, 204, 'Storage layer', { icon: 'disk', tone: 'teal', sub: 'shared by all instances', tags: [tag('no copy per pool', 'green')] }),
    info: info('AlloyDB: shared storage and a columnar engine', [
      '+ primary and read pools share one storage layer',
      '+ columnar engine: a scan reads only its columns',
      '> AlloyDB Auth Proxy checks roles/alloydb.client',
    ], 420),
  },
  {
    w1: link('chk', 'priNode', { tone: 'blue', label: 'writes' }),
    r1: link('store', 'poolCat', { tone: 'green', label: 'catalog' }),
    q1: link('bi', 'poolBi', { tone: 'violet', label: 'margins' }),
    wal: link('priNode', 'pool', { fromSide: 'r', toSide: 'l', toShift: -14, tone: 'teal', label: 'WAL', mid: 0.45 }),
    rdCat: link('poolCat', 'pool', { fromSide: 'r', toSide: 'l', tone: 'green' }),
    rdBi: link('poolBi', 'pool', { fromSide: 'r', toSide: 'l', toShift: 14, tone: 'green', label: 'blocks', mid: 0.45 }),
  },
  [
    { path: ['w1', 'wal'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
    { path: ['r1', 'rdCat'], kind: 'fetch', bounce: true, back: 'ack', rate: 1.0 },
    { path: ['q1', 'rdBi'], kind: 'fetch', bounce: true, back: 'ack', rate: 0.7 },
  ],
);

export default {
  id: 'cloud-sql-alloydb',
  title: 'Cloud SQL & AlloyDB',
  summary: 'Survive a zone outage, scale reads with replicas, connect privately, and know when AlloyDB fits.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'rpo', label: 'Data at risk' },
    { key: 'qps', label: 'Catalog QPS', better: 'higher' },
    { key: 'lag', label: 'Replica lag' },
    { key: 'failover', label: 'Zone failover' },
    { key: 'connect', label: 'DB address' },
  ],
  legend: [
    ['http', 'SQL write'],
    ['fetch', 'SQL read'],
    ['repl', 'replication'],
    ['token', 'SQL through the Auth Proxy'],
    ['ack', 'ok'],
    ['denied', 'not served / stale'],
    ['fail', 'failed / blocked'],
  ],
  goals: [
    { text: 'Why a zone outage takes a single-zone database offline, and what recovery loses', step: 2 },
    { text: 'How Regional HA keeps a standby in a second zone and loses no commit', step: 3 },
    { text: 'How read replicas add read capacity, and what replication lag costs', step: 5 },
    { text: 'Why a private IP and the Cloud SQL Auth Proxy replace a public address', step: 8 },
    { text: 'When AlloyDB’s shared storage and columnar engine beat Cloud SQL replicas', step: 10 },
  ],
  quiz: [
    {
      q: 'The single-zone instance has nightly backups and point-in-time recovery. Zone b fails at noon and Nimbus rebuilds the database in zone c. Which orders are missing afterwards?',
      options: [
        'None: point-in-time recovery replays every commit up to the failure',
        'All orders since the nightly backup, because the WAL is lost with the zone',
        'Those committed after the last WAL that was archived before the failure',
      ],
      answer: 2,
      why: 'Recovery restores a backup and replays the WAL archived in Cloud Storage, outside the failed zone. It reaches the last archived log, not the last commit. Only Regional HA, which puts every commit on disks in two zones before reporting it, loses nothing.',
    },
    {
      q: 'Nimbus Shop runs Cloud SQL with Regional HA and no read replicas. A flash sale triples the catalog reads. How much of the extra read load can the standby take?',
      options: [
        'About half: Cloud SQL balances SELECT queries across both zones',
        'None: the standby accepts no queries until a failover happens',
        'All of it, once Storefront connects to the standby’s own address',
      ],
      answer: 1,
      why: 'The standby exists to take over, and Cloud SQL lets no client query it. Read capacity comes from read replicas, which are separate instances with their own addresses.',
    },
    {
      q: 'A shopper pays, opens “My Orders” 200 ms later, and the new order is missing. The page reads from a replica that is 400 ms behind. What is the clean fix?',
      options: [
        'Read “My Orders” from the primary, and keep the replicas for catalog pages',
        'Add a third replica, so that each one has less WAL to apply and keeps up',
        'Turn on Regional HA for the replicas, which makes their replication synchronous',
      ],
      answer: 0,
      why: 'A replica is asynchronous by design: the primary never waits for it. Every replica applies the whole WAL, so a third one lags just the same, and HA on a replica protects the replica, not its freshness.',
    },
    {
      q: 'Security sets two rules for the orders database: no public IP address, and no long-lived client certificates to rotate. Which setup meets both?',
      options: [
        'Keep the public IP, but list only Checkout’s addresses in authorized networks',
        'Use a private IP only, and issue each service its own client certificate',
        'Use a private IP only, and connect through the Cloud SQL Auth Proxy',
      ],
      answer: 2,
      why: 'A private IP leaves nothing to reach from the internet, and <code>constraints/sql.restrictPublicIp</code> keeps new instances that way. The Auth Proxy checks <code>roles/cloudsql.client</code> through IAM and renews its own short-lived certificate, so nobody rotates anything by hand.',
    },
    {
      q: 'Analytics scans on the Cloud SQL read replicas push catalog pages out of memory, and each extra replica is another full copy of the data. What does AlloyDB change?',
      options: [
        'It makes replication synchronous, so a read pool can never return stale rows',
        'Read pools share the primary’s storage, and a columnar engine speeds up scans',
        'It adds a second primary instance, so Analytics stops sharing one with Checkout',
      ],
      answer: 1,
      why: 'AlloyDB separates compute from one storage layer that every instance reads, so a read pool for Analytics adds no full copy, and its columnar engine keeps the scanned columns in memory. A cluster still has exactly one primary, and read pools still replay the WAL and can lag.',
    },
  ],
  steps: [
    {
      short: 'Single zone',
      chapter: 'setup',
      title: 'Run orders on a single-zone Cloud SQL instance',
      body: [
        'Nimbus Shop keeps orders and inventory in <span class="term">Cloud SQL</span> (<code>sqladmin.googleapis.com</code>), Google Cloud’s managed service for PostgreSQL, MySQL and SQL Server. Google patches the operating system, encrypts the disk and runs the backups you schedule.',
        'The instance runs PostgreSQL 16 in one zone, <code>europe-west1-b</code>. In this example it answers 2,000 catalog queries per second (QPS) next to Checkout’s writes.',
      ],
      callout: { kind: 'tip', text: 'Cloud SQL runs the standard PostgreSQL and MySQL engines, so most existing applications and tools work with it unchanged.' },
      metrics: { rpo: 'up to 5 min', qps: 2000, lag: null, failover: 'none', connect: 'public IP' },
      scene: scene(
        {
          chk: chk(118, { sub: 'writes orders' }),
          store: store(242, { sub: 'catalog reads' }),
          zoneB: zone(555, 178, 360, 224, 'Zone: europe-west1-b', { tone: 'slate', sub: 'the only zone' }),
          primary: box(555, 182, 'Cloud SQL instance', { icon: 'db', tone: 'violet', sub: 'PostgreSQL 16', tags: [tag('1 zone only', 'amber')] }),
          info: info('Managed, but in a single zone', [
            '+ managed : OS patches, backups, disk encryption',
            '! scope   : one zone (europe-west1-b)',
            '> load    : 2,000 catalog QPS in this example',
          ], 405),
        },
        {
          w1: link('chk', 'primary', { fromSide: 'r', toSide: 'l', toShift: -12, tone: 'blue', label: 'writes', mid: 0.45 }),
          r1: link('store', 'primary', { fromSide: 'r', toSide: 'l', toShift: 12, tone: 'green', label: 'reads', mid: 0.45 }),
        },
        [
          { path: ['w1'], kind: 'http', bounce: true, back: 'ack', rate: 0.7 },
          { path: ['r1'], kind: 'fetch', bounce: true, back: 'ack', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Zone down',
      chapter: 'problem',
      title: 'A zone outage takes the whole database offline',
      body: [
        'A power failure hits <code>europe-west1-b</code>. The instance lives only there, so every query fails: no catalog for Storefront, no orders for Checkout.',
        'Nimbus can wait for the zone or rebuild elsewhere. <span class="term">Point-in-time recovery</span> builds a new instance from a backup plus the <span class="term">write-ahead log</span> (WAL), PostgreSQL’s record of every change, as archived in Cloud Storage. Orders after the last archived log are lost, typically five minutes or less.',
      ],
      callout: { kind: 'warn', text: 'A single-zone instance suits development and tests. A production checkout path should survive the loss of one zone.' },
      changes: [
        '~ Zone europe-west1-b and the Cloud SQL instance are down',
        '~ Checkout API and Storefront get errors',
        '~ Data at risk up to 5 min → up to 5 min lost · Catalog QPS 2000 → 0',
      ],
      metrics: { rpo: { v: 'up to 5 min lost', tone: 'bad' }, qps: { v: 0, tone: 'bad' }, lag: null, failover: { v: 'none', tone: 'bad' }, connect: 'public IP' },
      scene: scene(
        {
          chk: chk(118, { sub: 'orders fail' }),
          store: store(242, { sub: 'no catalog' }),
          zoneB: zone(555, 178, 360, 224, 'Zone: europe-west1-b', { tone: 'red', state: 'down', sub: 'power failure' }),
          primary: box(555, 182, 'Cloud SQL instance', { icon: 'db', tone: 'red', state: 'down', sub: 'offline with its zone', tags: [tag('no standby', 'red')] }),
          info: info('What a single-zone instance costs', [
            '! zone down: every read and write fails',
            '! rebuild: a backup + WAL archived in Cloud Storage',
            '! orders after the last archived log are lost',
          ], 405),
        },
        {
          w1: link('chk', 'primary', { fromSide: 'r', toSide: 'l', toShift: -12, style: 'fail', label: 'timeout', mid: 0.45 }),
          r1: link('store', 'primary', { fromSide: 'r', toSide: 'l', toShift: 12, style: 'fail', label: 'timeout', mid: 0.45 }),
        },
        [
          { path: ['w1'], kind: 'fail', rate: 0.7 },
          { path: ['r1'], kind: 'fail', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'HA standby',
      chapter: 'solution',
      title: 'Regional HA keeps a standby in a second zone',
      body: [
        'Switch the instance to <span class="term">Regional HA</span>, Cloud SQL’s high-availability setup (<code>--availability-type=regional</code>). It adds a standby in <code>europe-west1-c</code> and writes every change to disks in both zones.',
        'A commit is reported only once both zones have it, so losing a zone loses no order. The <span class="term">recovery point objective</span> (RPO), the data a failure may cost, is zero. If zone b fails, the standby takes over in about 60 seconds.',
      ],
      callout: { kind: 'insight', text: 'After a failover the IP address stays the same, but open connections are closed: Checkout must reconnect.' },
      changes: [
        '+ Region europe-west1, with a Standby in zone c',
        '− Zone europe-west1-b frame: the instance is now regional',
        '~ Cloud SQL instance → Primary (zone b), serving again',
        '~ Data at risk up to 5 min lost → none · Catalog QPS 0 → 2000 · Zone failover none → ~60 s auto',
      ],
      metrics: { rpo: { v: 'none', tone: 'good' }, qps: 2000, lag: null, failover: { v: '~60 s auto', tone: 'good' }, connect: 'public IP' },
      scene: scene(
        {
          chk: chk(118, { sub: 'writes orders' }),
          store: store(242, { sub: 'catalog reads' }),
          reg: region({ sub: 'Regional HA' }),
          primary: box(400, 184, 'Primary (zone b)', { icon: 'db', tone: 'violet', sub: 'reads + writes', tags: [tag('RPO 0', 'green')] }),
          standby: box(646, 184, 'Standby (zone c)', { icon: 'db', tone: 'slate', state: 'dim', sub: 'failover only' }),
          info: info('Regional HA: one instance, two zones', [
            '+ every write is on disk in 2 zones before commit',
            '+ zone failure: the standby serves after ~60 s',
            '> price: twice a single-zone instance',
          ]),
        },
        {
          w1: link('chk', 'primary', { fromSide: 'r', toSide: 'l', toShift: -12, tone: 'blue', label: 'writes', mid: 0.45 }),
          r1: link('store', 'primary', { fromSide: 'r', toSide: 'l', toShift: 12, tone: 'green', label: 'reads', mid: 0.45 }),
          sync: link('primary', 'standby', { tone: 'teal', label: 'sync disk' }),
        },
        [
          { path: ['w1'], kind: 'http', bounce: true, back: 'ack', rate: 0.7 },
          { path: ['r1'], kind: 'fetch', bounce: true, back: 'ack', rate: 1.0 },
          { path: ['sync'], kind: 'repl', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'No reads',
      chapter: 'tradeoff',
      title: 'The standby cannot serve catalog reads',
      body: [
        'Predict first: does the standby double Storefront’s read capacity? No. A Cloud SQL standby accepts no queries. It only waits, ready to take over.',
        'A flash sale now sends 8,000 catalog reads a second in this example. The primary has to answer them alone, runs at 95% CPU and still completes only about 2,000.',
      ],
      callout: { kind: 'warn', text: 'High availability and read capacity are separate purchases. The standby doubles the bill and serves nothing until a failover.' },
      changes: [
        '~ Storefront sends 8,000 catalog reads a second',
        '~ Primary (zone b) at 95% CPU · Standby (zone c) takes no reads',
      ],
      metrics: { rpo: 'none', qps: { v: 2000, tone: 'warn' }, lag: null, failover: '~60 s auto', connect: 'public IP' },
      scene: scene(
        {
          chk: chk(118, { sub: 'writes orders' }),
          store: store(242, { sub: '8,000 reads/s' }),
          reg: region({ sub: 'Regional HA' }),
          primary: box(400, 184, 'Primary (zone b)', { icon: 'db', tone: 'red', state: 'hot', load: 0.95, sub: '95% CPU', tags: [tag('serves 2,000/s', 'red')] }),
          standby: box(646, 184, 'Standby (zone c)', { icon: 'db', tone: 'slate', state: 'dim', sub: 'idle until failover', tags: [tag('no reads', 'amber')] }),
          info: info('Why the standby adds no read capacity', [
            '! the standby accepts no SQL clients',
            '! writes + 8,000 reads/s land on one instance',
            '! served: about 2,000 of the 8,000 reads/s',
          ]),
        },
        {
          w1: link('chk', 'primary', { fromSide: 'r', toSide: 'l', toShift: -12, tone: 'blue', label: 'writes', mid: 0.45 }),
          r1: link('store', 'primary', { fromSide: 'r', toSide: 'l', toShift: 12, tone: 'red', label: '8k reads', mid: 0.45 }),
          sync: link('primary', 'standby', { tone: 'teal', label: 'sync disk' }),
        },
        [
          { path: ['w1'], kind: 'http', bounce: true, back: 'ack', rate: 0.6 },
          { paths: [{ path: ['r1'], weight: 0.25, kind: 'fetch' }, { path: ['r1'], weight: 0.75, kind: 'denied' }], pick: 'weights', rate: 2.4 },
          { path: ['sync'], kind: 'repl', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Read scale',
      chapter: 'solution',
      title: 'Read replicas take the catalog reads off the primary',
      body: [
        'Add two <span class="term">read replicas</span>: read-only copies of the primary, each with its own address. The primary sends them its WAL, and they apply the changes.',
        'Storefront sends its catalog queries to the replicas, and Catalog QPS reaches 8,000. Checkout keeps writing to the primary, which is no longer overloaded. Replication is asynchronous: the primary does not wait for the replicas.',
      ],
      callout: { kind: 'tip', text: 'These replicas are not a load-balanced pool: Storefront spreads queries across the two addresses itself. A replica can also live in another region.' },
      changes: [
        '+ Read Replicas (x2), fed by the primary’s WAL',
        '~ Storefront reads move from the primary to the replicas',
        '~ Catalog QPS 2000 → 8000 · Replica lag: low',
      ],
      metrics: { rpo: 'none', qps: { v: 8000, tone: 'good' }, lag: 'low', failover: '~60 s auto', connect: 'public IP' },
      scene: scene(
        {
          chk: chk(114, { sub: 'writes orders' }),
          store: store(246, { sub: 'catalog reads' }),
          reg: region({ sub: 'HA + read replicas' }),
          primary: box(400, 114, 'Primary (zone b)', { icon: 'db', tone: 'violet', sub: 'writes only' }),
          standby: box(646, 114, 'Standby (zone c)', { icon: 'db', tone: 'slate', state: 'dim', sub: 'failover only' }),
          replicas: box(400, 246, 'Read Replicas (x2)', { icon: 'db', tone: 'teal', sub: 'read-only copies', tags: [tag('8,000 reads/s', 'green')] }),
          info: info('Read replicas add read capacity', [
            '+ Checkout writes stay on the primary',
            '+ Storefront reads go to the 2 replicas',
            '> the standby is still for failover only',
          ]),
        },
        {
          w1: link('chk', 'primary', { tone: 'blue', label: 'writes' }),
          sync: link('primary', 'standby', { tone: 'teal', label: 'sync disk' }),
          wal: link('primary', 'replicas', { fromSide: 'b', toSide: 't', style: 'dashed', tone: 'teal', label: 'async WAL' }),
          r1: link('store', 'replicas', { tone: 'green', label: '8k reads' }),
        },
        [
          { path: ['w1'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['sync'], kind: 'repl', rate: 0.7 },
          { path: ['wal'], kind: 'repl', rate: 0.8 },
          { path: ['r1'], kind: 'fetch', bounce: true, back: 'ack', rate: 1.4 },
        ],
      ),
    },
    {
      short: 'Replica lag',
      chapter: 'tradeoff',
      title: 'A lagging replica hides an order that was just placed',
      body: [
        'Replicas trail the primary, and a burst of writes widens the gap. <span class="term">Replication lag</span> is the time a replica is behind: 400 ms in this example.',
        'A shopper pays, and Checkout commits order #904 on the primary. 200 ms later, “My Orders” asks a replica that has not applied the change yet. The page shows no order.',
      ],
      callout: { kind: 'warn', text: 'Send reads that must see the caller’s own write, such as My Orders, to the primary. Catalog pages and reports can live with a slightly old copy.' },
      changes: [
        '~ Read Replicas (x2) fall 400 ms behind the primary',
        '~ Storefront reads order #904 200 ms after the commit and misses it',
        '~ Replica lag low → 400 ms',
      ],
      metrics: { rpo: 'none', qps: 8000, lag: { v: '400 ms', tone: 'bad' }, failover: '~60 s auto', connect: 'public IP' },
      scene: scene(
        {
          chk: chk(114, { sub: 'commits order #904' }),
          store: store(246, { sub: 'reads order #904' }),
          reg: region({ sub: 'burst of writes' }),
          primary: box(400, 114, 'Primary (zone b)', { icon: 'db', tone: 'violet', sub: 'has order #904' }),
          standby: box(646, 114, 'Standby (zone c)', { icon: 'db', tone: 'slate', state: 'dim', sub: 'failover only' }),
          replicas: box(400, 246, 'Read Replicas (x2)', { icon: 'db', tone: 'red', sub: '400 ms behind', tags: [tag('no order #904 yet', 'red')] }),
          info: info('Replication lag', [
            '! replicas apply the WAL 400 ms late in a burst',
            '! a read 200 ms after the commit misses #904',
            '+ fix: read your own writes from the primary',
          ]),
        },
        {
          w1: link('chk', 'primary', { tone: 'blue', label: 'commit #904' }),
          sync: link('primary', 'standby', { tone: 'teal', label: 'sync disk' }),
          wal: link('primary', 'replicas', { fromSide: 'b', toSide: 't', style: 'dashed', tone: 'red', label: '400 ms late' }),
          r1: link('store', 'replicas', { tone: 'red', label: 'stale read' }),
        },
        [
          { path: ['w1'], kind: 'http', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['sync'], kind: 'repl', rate: 0.9 },
          { path: ['wal'], kind: 'repl', rate: 0.4, speed: 60 },
          { path: ['r1'], kind: 'fetch', bounce: true, back: 'denied', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Public IP',
      chapter: 'problem',
      title: 'The database’s public address is open to the internet',
      body: [
        'From the start, the instances have had public IP addresses. Cloud SQL accepts a direct connection on a public IP only from <span class="term">authorized networks</span>, a list of allowed source ranges.',
        'Checkout runs on Cloud Run, whose outbound addresses change. To let it in, someone added <code>0.0.0.0/0</code>, which means every address. Now any scanner on the internet reaches port 5432, and a password is the only lock.',
      ],
      callout: { kind: 'warn', text: 'An address list says where a connection comes from, never who is making it. And <code>0.0.0.0/0</code> removes even that.' },
      changes: [
        '+ Internet scanner, trying logins on port 5432',
        '+ Cloud SQL instances frame: public IPs, authorized networks 0.0.0.0/0',
        '− Storefront, Standby (zone c) and the Region frame hidden: they are unchanged',
        '~ Replica lag 400 ms → low (the burst has passed) · DB address public IP → open to all',
      ],
      metrics: { rpo: 'none', qps: 8000, lag: 'low', failover: '~60 s auto', connect: { v: 'open to all', tone: 'bad' } },
      scene: scene(
        {
          chk: chk(136, { x: 88, sub: 'on Cloud Run' }),
          pubNet: box(342, 260, 'Internet scanner', { icon: 'globe', tone: 'slate', sub: 'tries port 5432' }),
          vpcZone: zone(622, 198, 316, 250, 'Cloud SQL instances', { tone: 'red', sub: 'allow 0.0.0.0/0' }),
          primary: box(622, 136, 'Primary (zone b)', { icon: 'db', tone: 'violet', sub: 'public IP' }),
          replicas: box(622, 260, 'Read Replicas (x2)', { icon: 'db', tone: 'teal', sub: 'public IPs', tags: [tag('reachable', 'red')] }),
          info: info('A public IP with an open allowlist', [
            '! authorized networks: 0.0.0.0/0 = everyone',
            '! any internet host can try a login on 5432',
            '! Cloud Run has no fixed outbound address',
          ]),
        },
        {
          toDb: link('chk', 'primary', { tone: 'blue', label: 'SQL over the public IP' }),
          wal: link('primary', 'replicas', { fromSide: 'b', toSide: 't', style: 'dashed', tone: 'teal', label: 'async WAL' }),
          scan: link('pubNet', 'replicas', { tone: 'red', label: 'logins' }),
        },
        [
          { path: ['toDb'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['scan'], kind: 'fetch', rate: 1.2 },
        ],
      ),
    },
    {
      short: 'Auth Proxy',
      chapter: 'solution',
      title: 'A private IP and the Auth Proxy',
      body: [
        'First the address. Private services access, a managed peering, gives the primary <code>10.88.0.3</code>. The public IP is removed, and <code>constraints/sql.restrictPublicIp</code> refuses new ones. Private Service Connect is recommended now; Nimbus keeps this peering.',
        'Then the caller. The <span class="term">Cloud SQL Auth Proxy</span>, a small program next to Checkout, checks in IAM that <code>checkout-sa</code> holds <code>roles/cloudsql.client</code>. Then it opens a TLS 1.3 tunnel with a short-lived certificate it renews itself.',
      ],
      callout: { kind: 'insight', text: 'The proxy adds no network path: Checkout still needs a route to <code>10.88.0.3</code>. The constraint leaves existing public IPs alone.' },
      changes: [
        '+ Cloud SQL Auth Proxy, next to Checkout',
        '~ Cloud SQL instances frame → Google service network, peered, range 10.88.0.0/20',
        '~ Primary and Read Replicas keep private IPs only · Internet scanner is blocked',
        '~ DB address open to all → private IP',
      ],
      metrics: { rpo: 'none', qps: 8000, lag: 'low', failover: '~60 s auto', connect: { v: 'private IP', tone: 'good' } },
      scene: scene(
        {
          chk: chk(136, { x: 88, sub: 'runs as checkout-sa' }),
          proxy: box(342, 136, 'Cloud SQL Auth Proxy', { icon: 'shield', tone: 'amber', sub: 'runs beside Checkout', tags: [tag('IAM + TLS 1.3', 'green')] }),
          pubNet: box(342, 260, 'Internet scanner', { icon: 'globe', tone: 'slate', sub: 'tries port 5432' }),
          vpcZone: zone(622, 198, 316, 250, 'Google service network', { tone: 'teal', sub: '10.88.0.0/20' }),
          primary: box(622, 136, 'Primary (zone b)', { icon: 'db', tone: 'violet', sub: '10.88.0.3' }),
          replicas: box(622, 260, 'Read Replicas (x2)', { icon: 'db', tone: 'teal', sub: '10.88.0.4, 10.88.0.5', tags: [tag('no public IP', 'green')] }),
          info: info('Private IP + Cloud SQL Auth Proxy', [
            '+ private IP 10.88.0.3 from range 10.88.0.0/20',
            '+ restrictPublicIp blocks new public IPs',
            '+ Auth Proxy: roles/cloudsql.client, TLS 1.3',
          ]),
        },
        {
          toProxy: link('chk', 'proxy', { tone: 'amber', label: 'local' }),
          toDb: link('proxy', 'primary', { tone: 'green', label: 'TLS 1.3' }),
          wal: link('primary', 'replicas', { fromSide: 'b', toSide: 't', style: 'dashed', tone: 'teal', label: 'async WAL' }),
          scan: link('pubNet', 'replicas', { style: 'fail', label: 'no public IP' }),
        },
        [
          { path: ['toProxy', 'toDb'], kind: 'token', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['scan'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Row scans',
      chapter: 'problem',
      title: 'Analytics scans crowd the catalog out of the replicas',
      body: [
        'Analytics wants live order margins and, sensibly, queries the read replicas. But a replica is the same row-oriented PostgreSQL. To sum two columns over a year of orders, it reads every row in full.',
        'The scans push catalog pages out of the replicas’ memory, and Catalog QPS falls from 8,000 to 1,200 in this example. A replica just for Analytics would be a third full copy, still scanned row by row.',
      ],
      callout: { kind: 'warn', text: 'Transactions fetch single rows by key. Analytics sums columns over millions of rows. Row storage favours the first.' },
      changes: [
        '+ Analytics BI, querying the read replicas',
        '+ Storefront, Standby (zone c) and the Region frame are shown again',
        '− Cloud SQL Auth Proxy, Internet scanner and Google service network hidden: they are unchanged',
        '~ Read Replicas (x2) overloaded by scans · Catalog QPS 8000 → 1200',
      ],
      metrics: { rpo: 'none', qps: { v: 1200, tone: 'bad' }, lag: 'low', failover: '~60 s auto', connect: 'private IP' },
      scene: scene(
        {
          chk: chk(104, { sub: 'writes orders' }),
          store: store(204, { sub: 'catalog reads' }),
          bi: bi(304, { sub: 'margin queries' }),
          reg: region({ sub: 'HA + read replicas' }),
          primary: box(400, 114, 'Primary (zone b)', { icon: 'db', tone: 'violet', sub: 'writes only' }),
          standby: box(646, 114, 'Standby (zone c)', { icon: 'db', tone: 'slate', state: 'dim', sub: 'failover only' }),
          replicas: box(400, 246, 'Read Replicas (x2)', { icon: 'db', tone: 'red', state: 'hot', load: 0.96, sub: 'catalog pages evicted', tags: [tag('serves 1,200/s', 'red')] }),
          info: info('Row storage under analytics scans', [
            '! a replica stores rows: a scan reads every column',
            '! scans push the catalog pages out of memory',
            '! one more replica = one more full copy',
          ], 420),
        },
        {
          w1: link('chk', 'primary', { tone: 'blue', label: 'writes' }),
          sync: link('primary', 'standby', { tone: 'teal', label: 'sync disk' }),
          wal: link('primary', 'replicas', { fromSide: 'b', toSide: 't', style: 'dashed', tone: 'teal', label: 'async WAL' }),
          r1: link('store', 'replicas', { fromSide: 'r', toSide: 'l', toShift: -12, tone: 'red', label: 'catalog', mid: 0.45 }),
          q1: link('bi', 'replicas', { fromSide: 'r', toSide: 'l', toShift: 12, tone: 'violet', label: 'full scans', mid: 0.45 }),
        },
        [
          { path: ['w1'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['wal'], kind: 'repl', rate: 0.8 },
          { paths: [{ path: ['r1'], weight: 0.15, kind: 'fetch' }, { path: ['r1'], weight: 0.85, kind: 'denied' }], pick: 'weights', rate: 2.4 },
          { path: ['q1'], kind: 'fetch', bounce: true, back: 'ack', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'AlloyDB',
      chapter: 'solution',
      title: 'AlloyDB shares one storage layer',
      body: [
        'Nimbus moves to <span class="term">AlloyDB</span> (<code>alloydb.googleapis.com</code>), a PostgreSQL-compatible service that separates compute from storage. The primary and every <span class="term">read pool</span>, a group of read-only nodes, read one storage layer, so a new pool adds no full copy.',
        'Storefront gets one read pool and Analytics another. There the <span class="term">columnar engine</span> keeps chosen columns in memory, column by column, so a scan touches only the columns it sums. Catalog QPS is back at 8,000.',
      ],
      callout: { kind: 'insight', text: 'Read pools still replay the primary’s WAL, so they can lag: My Orders keeps reading from the primary.' },
      changes: [
        '+ AlloyDB cluster: a Primary instance, two read pools and one shared Storage layer',
        '− Region frame, Primary (zone b), Standby (zone c) and Read Replicas (x2): replaced by the cluster',
        '~ Storefront and Analytics BI each query their own read pool',
        '~ Catalog QPS 1200 → 8000',
      ],
      metrics: { rpo: 'none', qps: { v: 8000, tone: 'good' }, lag: 'low', failover: '~60 s auto', connect: 'private IP' },
      scene: alloy(),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>A single-zone <b>Cloud SQL</b> instance stops with its zone. Rebuilding from a backup and the archived WAL typically loses five minutes of writes or less.</li>
          <li><b>Regional HA</b> puts every commit on disks in two zones: RPO 0 and a failover in about 60 seconds, for twice the price.</li>
          <li>The standby serves no queries. <b>Read replicas</b> add read capacity, but they lag, so reads that must see a fresh write go to the primary.</li>
          <li>Give the database a private IP only, keep it so with <code>constraints/sql.restrictPublicIp</code>, and connect through the <b>Cloud SQL Auth Proxy</b> (<code>roles/cloudsql.client</code>).</li>
          <li><b>AlloyDB</b> (<code>alloydb.googleapis.com</code>) shares one storage layer between its instances and adds a columnar engine. Pick it when analytics and transactions outgrow Cloud SQL replicas.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Firestore, Memorystore & Bigtable</b>. Serverless documents, sub-millisecond Redis caches, and high-scale wide columns.' },
      metrics: { rpo: 'none', qps: { v: 8000, tone: 'good' }, lag: 'low', failover: '~60 s auto', connect: 'private IP' },
      scene: alloy(),
    },
  ],
};
