import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: clients/jobs on the left, IAM/policy gates in the center, Cloud Storage buckets on the right.
const chk = (y = 178, o = {}) => box(96, y, 'Checkout API', { icon: 'service', tone: 'blue', sub: 'nimbus-prod', ...o });
const invBucket = (x = 555, y = 182, o = {}) => box(x, y, 'nimbus-prod-invoices-eu', { icon: 'disk', tone: 'teal', ...o });

export default {
  id: 'cloud-storage',
  title: 'Cloud Storage: Buckets, Classes & Lifecycle',
  summary: 'Configure globally unique buckets, uniform IAM, storage classes, lifecycle rules, and Signed URLs.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'placement', label: 'Placement' },
    { key: 'minDays', label: 'Min days', unit: 'd' },
    { key: 'access', label: 'Access guard' },
    { key: 'fees', label: 'Cost shape' },
  ],
  legend: [
    ['http', 'API / HTTPS call'],
    ['record', 'object upload'],
    ['ack', 'response / ok'],
    ['token', 'IAM / Signed URL'],
    ['meta', 'lifecycle / rule'],
    ['denied', 'ACL leak / cost trap'],
    ['fail', 'blocked / clash'],
  ],
  goals: [
    { text: 'Why bucket names are globally unique and object keys form a flat namespace', step: 1 },
    { text: 'How regional, dual-region, and multi-region bucket placement trades cost and resilience', step: 3 },
    { text: 'Why uniform bucket-level access and scoped IAM roles replace legacy object ACLs', step: 5 },
    { text: 'How storage class minimum durations trigger early-deletion fees on short backups', step: 6 },
    { text: 'When to use Object Lifecycle Management, Autoclass, and short-lived Signed URLs', step: 8 },
  ],
  quiz: [
    {
      q: 'Nimbus Shop tries creating a Cloud Storage bucket simply named <code>invoices</code> and receives HTTP 409 conflict. Why did creation fail?',
      options: [
        'Cloud Storage reserves words under ten letters for system billing',
        'Bucket names share one global namespace across all Google Cloud',
        'Regional buckets require attaching a VPC subnet before creation',
      ],
      answer: 1,
      why: 'Cloud Storage bucket names are globally unique across every Google Cloud customer. Prefixing buckets with your org or project avoids collisions.',
    },
    {
      q: 'An engineer enforces uniform bucket-level access and needs an ingest worker to drop logs without reading other files. Which role fits best?',
      options: [
        'Grant <code>roles/storage.objectAdmin</code> so the worker can rewrite buckets',
        'Attach per-object ACL grants on each uploaded file at write time',
        'Bind <code>roles/storage.objectCreator</code> on that single destination bucket',
      ],
      answer: 2,
      why: '<code>roles/storage.objectCreator</code> allows creating new objects without listing, reading, or overwriting existing objects. Uniform bucket-level access disables ACL drift.',
    },
    {
      q: 'A script stores 7-day rolling nightly database snapshots in Archive storage to save money. What surprises the monthly Cloud Billing invoice?',
      options: [
        'Deleting 7-day objects early bills the remaining 358 days per copy',
        'Archive refuses deleting objects until a full 365 days pass',
        'Every write into Archive waits 24 hours before persisting on disk',
      ],
      answer: 0,
      why: 'Archive enforces a 365-day minimum storage duration. Removing objects after 7 days triggers early-deletion charges for the remaining 358 days, plus retrieval fees on reads.',
    },
    {
      q: 'Shoppers need to upload return photos directly from browsers into a private Cloud Storage bucket for 15 minutes. Which design is safest?',
      options: [
        'Grant <code>roles/storage.objectCreator</code> to <code>allUsers</code> on the bucket path',
        'Mint a short-lived V4 Signed URL scoped to one <code>PUT</code> object path',
        'Embed a service account JSON key inside the storefront bundle',
      ],
      answer: 1,
      why: 'A Signed URL gives temporary cryptographic permission for one specific HTTP method and object key while keeping buckets private and avoiding client credentials.',
    },
  ],
  steps: [
    {
      short: 'Flat keys',
      chapter: 'setup',
      title: 'Store objects in globally unique buckets with flat keys',
      body: [
        'Nimbus Shop stores product photos and invoice PDFs in <span class="term">Cloud Storage</span> (<code>storage.googleapis.com</code>). Objects live inside a <span class="term">bucket</span>, a top-level container whose name must be globally unique across all Google Cloud.',
        'Unlike a POSIX filesystem, buckets use a <span class="term">flat namespace</span>: slashes in <code>2026/01/inv-1042.pdf</code> are characters inside one object key string, not nested directories.',
      ],
      callout: { kind: 'tip', text: 'Prefix bucket names with your company and project ID, such as <code>nimbus-prod-invoices-eu</code>, to claim unique names cleanly.' },
      metrics: { placement: 'europe-west1', minDays: 0, access: 'IAM default', fees: 'Standard / GB' },
      scene: scene(
        {
          chk: chk(178),
          gcs: zone(555, 178, 390, 224, 'Cloud Storage', { tone: 'teal', sub: 'storage.googleapis.com' }),
          bucket: invBucket(555, 182, { sub: 'region · flat key-value', tags: [tag('globally unique', 'green')] }),
          flatPanel: panel(400, 398, 'Flat object namespace (not POSIX folders)', [
            '+ key : "2026/01/inv-1042.pdf" (single string key)',
            '> Console groups "/" visually as virtual folders',
            '# objects are immutable; updates write a new object',
          ], { w: 545 }),
        },
        {
          put: link('chk', 'bucket', { tone: 'teal', label: 'PUT 2026/01/inv.pdf' }),
        },
        [{ path: ['put'], kind: 'record', bounce: true, back: 'ack', rate: 0.8 }],
      ),
    },
    {
      short: 'Name clash',
      chapter: 'problem',
      title: 'Generic bucket names collide and prefix renames rewrite every object',
      body: [
        'Two early surprises hit teams coming from local disks. First, creating a generic bucket named <code>invoices</code> fails immediately because another Google Cloud customer already owns that name.',
        'Second, renaming a pseudo-folder like <code>2026/</code> is not a fast directory pointer swap: Cloud Storage must copy and delete every matching object individually.',
      ],
      callout: { kind: 'warn', text: 'Never treat object prefixes like POSIX directories: renaming millions of keys costs N copy and N delete operations.' },
      changes: [
        '+ Bucket “invoices” & Global names & pseudo-folder renames panel',
        '− Cloud Storage zone & Flat object namespace panel removed',
        '~ Placement europe-west1 → name clash! · Cost shape Standard / GB → N copy+del ops',
      ],
      metrics: { placement: { v: 'name clash!', tone: 'bad' }, minDays: 0, access: 'IAM default', fees: { v: 'N copy+del ops', tone: 'bad' } },
      scene: scene(
        {
          chk: chk(178),
          globalNs: box(555, 114, 'Bucket "invoices"', { icon: 'globe', tone: 'red', state: 'down', sub: '409 name taken!' }),
          bucket: invBucket(555, 240, { tone: 'orange', sub: 'mv 2026/ -> arch/', tags: [tag('N copy + del ops', 'red')] }),
          clashPanel: panel(400, 405, 'Global names & pseudo-folder renames', [
            '! "invoices" exists globally in another GCP org -> 409',
            '! prefix rename executes N copies + N deletes across keys',
            '# design stable immutable key prefixes from day one',
          ], { w: 550 }),
        },
        {
          badName: link('chk', 'globalNs', { fromSide: 'r', toSide: 'l', fromShift: -10, style: 'fail', label: '409 clash', mid: 0.45 }),
          renameOps: link('chk', 'bucket', { fromSide: 'r', toSide: 'l', fromShift: 10, tone: 'red', label: 'N copy+del', mid: 0.45 }),
        },
        [
          { path: ['badName'], kind: 'fail', rate: 0.8 },
          { path: ['renameOps'], kind: 'denied', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Placement',
      chapter: 'technique',
      title: 'Pick regional, dual-region, or multi-region bucket placement',
      body: [
        'Once you pick a unique name, set <span class="term">bucket placement</span> at creation time. Regional keeps data in one metro, dual-region pairs two regions, and multi-region spans a continent.',
        'Co-locating <code>nimbus-prod-invoices-eu</code> in <code>europe-west1</code> alongside Checkout avoids cross-region transfer fees while keeping multi-zone durability inside Belgium.',
      ],
      callout: { kind: 'insight', text: 'Bucket location cannot be changed in place later; moving regions requires creating a new bucket and transferring objects.' },
      changes: [
        '+ Region (europe-west1), Dual-region (eur4), Multi-region (EU) & Placement trade-offs panel',
        '− Bucket “invoices”, nimbus-prod-invoices-eu & Global names panel removed',
        '~ Placement name clash! → europe-west1 · Cost shape N copy+del ops → regional base',
      ],
      metrics: { placement: { v: 'europe-west1', tone: 'good' }, minDays: 0, access: 'IAM default', fees: 'regional base' },
      scene: scene(
        {
          chk: chk(168, { sub: 'europe-west1' }),
          reg: box(575, 72, 'Region (europe-west1)', { icon: 'disk', tone: 'teal', sub: 'multi-zone · lowest $', tags: [tag('co-located', 'green')] }),
          dual: box(575, 178, 'Dual-region (eur4)', { icon: 'layers', tone: 'blue', sub: '2 EU regions · RPO 0 opt' }),
          multi: box(575, 266, 'Multi-region (EU)', { icon: 'globe', tone: 'violet', sub: 'continent geo-spread' }),
          placePanel: panel(400, 412, 'Placement trade-offs (chosen at creation)', [
            '+ Region       : lowest GB & transfer cost near compute',
            '> Dual-region  : 2 chosen regions + optional Turbo RPO 0',
            '> Multi-region : wide EU/US availability, higher cost',
          ], { w: 550 }),
        },
        {
          toReg: link('chk', 'reg', { fromSide: 'r', toSide: 'l', fromShift: -14, tone: 'green', label: 'low latency', mid: 0.45, labelAt: 0.72 }),
          toDual: link('chk', 'dual', { fromSide: 'r', toSide: 'l', fromShift: 0, style: 'dashed', label: 'geo-pair', mid: 0.52, labelAt: 0.72 }),
          toMulti: link('chk', 'multi', { fromSide: 'r', toSide: 'l', fromShift: 14, style: 'dashed', label: 'EU-wide', mid: 0.45, labelAt: 0.72 }),
        },
        [{ path: ['toReg'], kind: 'record', bounce: true, back: 'ack', rate: 0.8 }],
      ),
    },
    {
      short: 'ACL drift',
      chapter: 'problem',
      title: 'Legacy per-object ACLs leak files even when IAM looks tight',
      body: [
        'Older buckets allow fine-grained <span class="term">object ACLs</span>, legacy per-file permission lists stored alongside bucket IAM policies.',
        'An upload script sets public read on one invoice object by mistake. Even though project IAM restricts the bucket, anyone on the internet downloads that customer PDF.',
      ],
      callout: { kind: 'warn', text: 'Per-object ACLs make auditing bucket security painful because every individual object can drift from IAM.' },
      changes: [
        '+ Upload Script, Public Internet, Bucket Policy, Cloud Storage, nimbus-prod-invoices-eu & Why per-object ACLs leak data panel',
        '− Checkout API, Region (europe-west1), Dual-region (eur4), Multi-region (EU) & Placement trade-offs panel removed',
        '~ Access guard IAM default → ACL leak! · Cost shape regional base → egress spike!',
      ],
      metrics: { placement: 'europe-west1', minDays: 0, access: { v: 'ACL leak!', tone: 'bad' }, fees: { v: 'egress spike!', tone: 'bad' } },
      scene: scene(
        {
          ingest: box(88, 114, 'Upload Script', { icon: 'code', tone: 'orange', sub: 'sets object ACL' }),
          anon: box(88, 242, 'Public Internet', { icon: 'users', tone: 'red', sub: 'unauthenticated' }),
          iamGate: box(320, 178, 'Bucket Policy', { icon: 'shield', tone: 'amber', sub: 'IAM + legacy ACLs' }),
          gcs: zone(636, 178, 286, 224, 'Cloud Storage', { tone: 'red', sub: 'ACLs active!' }),
          bucket: invBucket(636, 182, { tone: 'red', sub: 'inv-1042: allUsers!', tags: [tag('public ACL leak!', 'red')] }),
          aclPanel: panel(400, 405, 'Why per-object ACLs leak data', [
            '+ Bucket IAM : billing group read only',
            '! Object ACL : overrides intent on single PDF',
            '! Result     : public internet reads private invoice',
          ], { w: 545 }),
        },
        {
          up: link('ingest', 'iamGate', { fromSide: 'r', toSide: 'l', toShift: -12, tone: 'orange', label: 'set ACL', mid: 0.45 }),
          leakIn: link('anon', 'iamGate', { fromSide: 'r', toSide: 'l', toShift: 12, tone: 'red', label: 'HTTP GET', mid: 0.45 }),
          leakOut: link('iamGate', 'bucket', { fromSide: 'r', toSide: 'l', tone: 'red', label: 'ACL allow' }),
        },
        [
          { path: ['up'], kind: 'record', rate: 0.6 },
          { path: ['leakIn', 'leakOut'], kind: 'denied', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Uniform IAM',
      chapter: 'solution',
      title: 'Enforce uniform bucket-level access and least-privilege roles',
      body: [
        'Enable <span class="term">uniform bucket-level access</span>, which disables per-object ACLs completely so only IAM policies and IAM Conditions govern every object.',
        'Lock the rule org-wide via Org Policy, then bind <code>roles/storage.objectCreator</code> for upload workers, <code>roles/storage.objectViewer</code> for readers, and <code>roles/storage.objectAdmin</code> only for lifecycle admins.',
      ],
      callout: { kind: 'insight', text: 'Granting <code>roles/storage.objectCreator</code> lets dropbox workers upload new files without reading or deleting prior uploads.' },
      changes: [
        '+ Upload Worker, Billing Analyst, Uniform IAM & Uniform bucket-level access panel',
        '− Upload Script, Bucket Policy & Why per-object ACLs leak data panel removed',
        '~ Access guard ACL leak! → IAM + UBLA · Cost shape egress spike! → regional base',
      ],
      metrics: { placement: 'europe-west1', minDays: 0, access: { v: 'IAM + UBLA', tone: 'good' }, fees: 'regional base' },
      scene: scene(
        {
          ingest: box(96, 94, 'Upload Worker', { icon: 'truck', tone: 'teal', sub: 'objectCreator' }),
          analyst: box(96, 198, 'Billing Analyst', { icon: 'user', tone: 'slate', sub: 'objectViewer' }),
          anon: box(96, 302, 'Public Internet', { icon: 'users', tone: 'red', sub: 'unauthenticated' }),
          iamGate: box(354, 198, 'Uniform IAM', { icon: 'shield', tone: 'amber', sub: 'ACLs disabled' }),
          gcs: zone(626, 198, 286, 240, 'Cloud Storage', { tone: 'teal', sub: 'UBLA enforced' }),
          bucket: invBucket(626, 200, { sub: 'IAM governs all keys', tags: [tag('ACLs stripped', 'green')] }),
          ublaPanel: panel(400, 424, 'Uniform bucket-level access & least privilege', [
            '+ constraints/storage.uniformBucketLevelAccess',
            '+ roles/storage.objectCreator (upload, no read)',
            '+ roles/storage.objectViewer  (read) vs objectAdmin',
          ], { w: 560 }),
        },
        {
          up: link('ingest', 'iamGate', { fromSide: 'r', toSide: 'l', toShift: -14, tone: 'teal', label: 'upload', mid: 0.45 }),
          rd: link('analyst', 'iamGate', { fromSide: 'r', toSide: 'l', toShift: 0, tone: 'green', label: 'read', mid: 0.45 }),
          blk: link('anon', 'iamGate', { fromSide: 'r', toSide: 'l', toShift: 14, style: 'fail', label: '403 denied', mid: 0.45 }),
          toBkt: link('iamGate', 'bucket', { fromSide: 'r', toSide: 'l', tone: 'green', label: 'IAM ok' }),
        },
        [
          { path: ['up', 'toBkt'], kind: 'record', rate: 0.7 },
          { path: ['rd', 'toBkt'], kind: 'token', bounce: true, back: 'ack', rate: 0.7 },
          { path: ['blk'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Class trap',
      chapter: 'problem',
      title: 'Storing 7-day backups in Archive triggers early-deletion penalties',
      body: [
        'Nightly database snapshots rotate every 7 days. Chasing the lowest per-GB storage rate, someone places the backup bucket in Archive storage.',
        'Archive requires a 365-day <span class="term">minimum storage duration</span> plus per-GB retrieval fees. Deleting 7-day snapshots charges early-deletion fees for all 358 remaining days.',
      ],
      callout: { kind: 'warn', text: 'Cheap per-GB cold classes become far costlier than Standard if objects are deleted early or restored often.' },
      changes: [
        '+ Nightly Backup, nimbus-db-snapshots & Archive early-deletion surprise panel',
        '− Upload Worker, Billing Analyst, Public Internet, Uniform IAM, nimbus-prod-invoices-eu & Uniform bucket-level access panel removed',
        '~ Min days 0 → 365 · Cost shape regional base → early-del + read!',
      ],
      metrics: { placement: 'europe-west1', minDays: { v: 365, tone: 'bad' }, access: 'IAM + UBLA', fees: { v: 'early-del + read!', tone: 'bad' } },
      scene: scene(
        {
          backupJob: box(96, 178, 'Nightly Backup', { icon: 'clock', tone: 'orange', sub: '1 TB/night · 7d keep' }),
          gcs: zone(555, 178, 376, 224, 'Cloud Storage', { tone: 'red', sub: 'Archive class!' }),
          bucket: box(555, 182, 'nimbus-db-snapshots', { icon: 'disk', tone: 'red', sub: '365-day minimum!', tags: [tag('358 d penalty!', 'red')] }),
          trapPanel: panel(400, 405, 'Archive early-deletion & retrieval surprise', [
            '! deleted at day 7 -> billed 358 remaining days',
            '! test restore     -> extra per-GB retrieval fee',
            '# Archive fits >= 365-day cold retention only',
          ], { w: 545 }),
        },
        {
          write7: link('backupJob', 'bucket', { fromSide: 'r', toSide: 'l', fromShift: -14, toShift: -14, tone: 'red', label: 'delete @ 7d', labelAt: 0.35 }),
          restore: link('bucket', 'backupJob', { fromSide: 'l', toSide: 'r', fromShift: 14, toShift: 14, tone: 'red', label: 'retrieval $', labelAt: 0.35 }),
        },
        [
          { path: ['write7'], kind: 'denied', rate: 0.8 },
          { path: ['restore'], kind: 'denied', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Four tiers',
      chapter: 'technique',
      title: 'Match Standard, Nearline, Coldline, and Archive to access cadence',
      body: [
        'All four Cloud Storage classes offer identical durability and millisecond first-byte latency, differing strictly in storage price, minimum duration, and retrieval fees.',
        'Standard uses a 0-day minimum for active reads. Nearline uses a 30-day minimum. Coldline uses a 90-day minimum, and Archive uses a 365-day minimum.',
      ],
      callout: { kind: 'insight', text: 'Unlike tape archives, Coldline and Archive return objects in milliseconds; only their billing minimums and retrieval fees differ.' },
      changes: [
        '+ Nimbus Workloads, Standard (0 d min), Nearline (30 d min), Coldline (90 d min), Archive (365 d min) & Storage classes panel',
        '− Nightly Backup, Cloud Storage zone, nimbus-db-snapshots & Archive early-deletion surprise panel removed',
        '~ Min days 365 → 30 · Cost shape early-del + read! → matched tier',
      ],
      metrics: { placement: 'europe-west1', minDays: 30, access: 'IAM + UBLA', fees: 'matched tier' },
      scene: scene(
        {
          app: box(96, 162, 'Nimbus Workloads', { icon: 'service', tone: 'blue', sub: 'by read cadence' }),
          tStd: box(578, 56, 'Standard (0 d min)', { icon: 'disk', tone: 'teal', h: 44 }),
          tNear: box(578, 124, 'Nearline (30 d min)', { icon: 'disk', tone: 'blue', h: 44 }),
          tCold: box(578, 192, 'Coldline (90 d min)', { icon: 'disk', tone: 'amber', h: 44 }),
          tArch: box(578, 260, 'Archive (365 d min)', { icon: 'disk', tone: 'slate', h: 44 }),
          tierPanel: panel(400, 405, 'Cloud Storage classes & billing minimums', [
            '+ Standard : 0-day min   | hot reads ($0 retrieval)',
            '+ Nearline : 30-day min  | <= 1x / month backups',
            '+ Coldline : 90-day min  | <= 1x / quarter audits',
            '+ Archive  : 365-day min | <= 1x / year compliance',
          ], { w: 545 }),
        },
        {
          lStd: link('app', 'tStd', { fromSide: 'r', toSide: 'l', fromShift: -18, tone: 'teal', label: 'hot / 7d snap', mid: 0.35, labelAt: 0.75 }),
          lNear: link('app', 'tNear', { fromSide: 'r', toSide: 'l', fromShift: -6, tone: 'blue', label: 'monthly', mid: 0.35, labelAt: 0.75 }),
          lCold: link('app', 'tCold', { fromSide: 'r', toSide: 'l', fromShift: 6, tone: 'amber', label: 'quarterly', mid: 0.35, labelAt: 0.75 }),
          lArch: link('app', 'tArch', { fromSide: 'r', toSide: 'l', fromShift: 18, tone: 'slate', label: 'yearly', mid: 0.35, labelAt: 0.75 }),
        },
        [
          { path: ['lStd'], kind: 'record', bounce: true, back: 'ack', rate: 0.9 },
          { path: ['lNear'], kind: 'record', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Lifecycle',
      chapter: 'solution',
      title: 'Automate transitions with Object Lifecycle or Autoclass',
      body: [
        'Use <span class="term">Object Lifecycle Management</span> when retention follows a calendar: automatically downgrade invoices after 30 days to Nearline, 90 days to Coldline, and delete expired files.',
        'When read patterns are unpredictable, turn on <span class="term">Autoclass</span> instead. It cools unused objects (128 KiB or larger) automatically and warms reads back to Standard without retrieval or early-deletion penalties.',
      ],
      callout: { kind: 'tip', text: 'Lifecycle rules run asynchronously within roughly 24 hours; pick Lifecycle for scheduled deletion and Autoclass for unknown access.' },
      changes: [
        '+ Lifecycle / Auto, Cloud Storage Tiering zone, Standard, Near / Cold, Archive / Del & Lifecycle vs Autoclass panel',
        '− Nimbus Workloads, Standard (0 d min), Nearline (30 d min), Coldline (90 d min), Archive (365 d min) & Storage classes panel removed',
        '~ Min days 30 → 0 · Cost shape matched tier → auto-tiered',
      ],
      metrics: { placement: 'europe-west1', minDays: { v: 0, tone: 'good' }, access: 'IAM + UBLA', fees: { v: 'auto-tiered', tone: 'good' } },
      scene: scene(
        {
          policy: box(92, 174, 'Lifecycle / Auto', { icon: 'clock', tone: 'amber', sub: 'storage policy' }),
          gcs: zone(504, 174, 548, 210, 'Cloud Storage Tiering', { tone: 'teal', sub: 'Lifecycle vs Autoclass' }),
          std: box(310, 180, 'Standard', { icon: 'disk', tone: 'teal', sub: 'day 0+' }),
          near: box(498, 180, 'Near / Cold', { icon: 'disk', tone: 'blue', sub: '30–90 d' }),
          arch: box(700, 180, 'Archive / Del', { icon: 'disk', tone: 'slate', sub: '365 d / TTL' }),
          lifePanel: panel(400, 398, 'Lifecycle Management vs Autoclass', [
            '+ Lifecycle : calendar rules (30d Near, 90d Cold, Delete)',
            '+ Autoclass : access-driven (>= 128 KiB), no early-del $',
            '# pair Object Versioning + NoncurrentAge delete rules',
          ], { w: 560 }),
        },
        {
          r0: link('policy', 'std', { tone: 'amber', label: 'rule' }),
          r1: link('std', 'near', { tone: 'blue', label: '30 d' }),
          r2: link('near', 'arch', { tone: 'slate', label: '365d' }),
        },
        [
          { path: ['r0'], kind: 'meta', rate: 0.7 },
          { path: ['r1', 'r2'], kind: 'meta', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Signed URLs',
      chapter: 'technique',
      title: 'Issue short-lived Signed URLs for direct browser transfers',
      body: [
        'Shoppers need to upload return photos without proxying multi-megabyte files through Checkout and without opening buckets publicly.',
        'Checkout mints a <span class="term">Signed URL</span>, a time-limited cryptographic URL authorizing one HTTP <code>PUT</code> or <code>GET</code> directly against Cloud Storage for 15 minutes.',
      ],
      callout: { kind: 'insight', text: 'Cloud Run or Compute workloads sign V4 URLs via IAM Credentials without storing static JSON key files on disk.' },
      changes: [
        '+ Shopper Browser, Checkout API, Expired / Tampered, Private Cloud Storage zone, nimbus-prod-returns & V4 Signed URL flow panel',
        '− Lifecycle / Auto, Cloud Storage Tiering zone, Standard, Near / Cold, Archive / Del & Lifecycle vs Autoclass panel removed',
        '~ Access guard IAM + UBLA → Signed URL (15m) · Cost shape auto-tiered → direct edge',
      ],
      metrics: { placement: 'europe-west1', minDays: 0, access: { v: 'Signed URL (15m)', tone: 'good' }, fees: 'direct edge' },
      scene: scene(
        {
          shopper: box(96, 180, 'Shopper Browser', { icon: 'users', tone: 'slate', sub: 'return photo upload' }),
          chk: chk(86, { x: 344, sub: 'signs V4 URL (15 m)' }),
          anon: box(344, 274, 'Expired / Tampered', { icon: 'alert', tone: 'red', sub: 'past 15-min TTL' }),
          gcs: zone(626, 180, 298, 224, 'Private Cloud Storage', { tone: 'teal', sub: 'no public access' }),
          bucket: box(626, 184, 'nimbus-prod-returns', { icon: 'disk', tone: 'teal', sub: 'private bucket', tags: [tag('zero client creds', 'green')] }),
          sigPanel: panel(400, 412, 'V4 Signed URL flow (scoped browser access)', [
            '+ 1. Checkout checks auth & signs 15-min PUT URL',
            '+ 2. Browser uploads photo straight to Cloud Storage',
            '! expired or altered signature -> 403 SignatureDoesNotMatch',
          ], { w: 560 }),
        },
        {
          askUrl: link('shopper', 'chk', { fromSide: 't', toSide: 'l', tone: 'blue', label: '1. ask URL', labelAt: 0.65 }),
          putObj: link('shopper', 'bucket', { fromSide: 'r', toSide: 'l', toShift: -10, tone: 'green', label: '2. direct PUT', labelAt: 0.45 }),
          badUrl: link('anon', 'bucket', { fromSide: 'r', toSide: 'l', toShift: 12, style: 'fail', label: '403 expired', mid: 0.45 }),
        },
        [
          { path: ['askUrl'], kind: 'http', bounce: true, back: 'token', rate: 0.7 },
          { path: ['putObj'], kind: 'record', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['badUrl'], kind: 'fail', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Bucket names are <b>globally unique</b>, while keys form a <b>flat namespace</b> without POSIX folders.</li>
          <li>Pick <b>regional</b> placement near compute, or <b>dual-region</b> / <b>multi-region</b> for wider durability.</li>
          <li>Enforce <b>uniform bucket-level access</b> and scoped roles (<code>objectCreator</code>, <code>objectViewer</code>) over ACLs.</li>
          <li>Match class minimums (0 / 30 / 90 / 365 days) so early deletes avoid penalty bills.</li>
          <li>Automate tiering via <b>Lifecycle</b> or <b>Autoclass</b>, and mint <b>Signed URLs</b> for browsers.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Cloud SQL & AlloyDB</b>. Managed PostgreSQL/MySQL, regional failover, and high-throughput AlloyDB.' },
      metrics: { placement: 'europe-west1', minDays: 0, access: { v: 'Signed URL (15m)', tone: 'good' }, fees: 'direct edge' },
      scene: scene(
        {
          shopper: box(96, 180, 'Shopper Browser', { icon: 'users', tone: 'slate', sub: 'return photo upload' }),
          chk: chk(86, { x: 344, sub: 'signs V4 URL (15 m)' }),
          anon: box(344, 274, 'Expired / Tampered', { icon: 'alert', tone: 'red', sub: 'past 15-min TTL' }),
          gcs: zone(626, 180, 298, 224, 'Private Cloud Storage', { tone: 'teal', sub: 'no public access' }),
          bucket: box(626, 184, 'nimbus-prod-returns', { icon: 'disk', tone: 'teal', sub: 'private bucket', tags: [tag('zero client creds', 'green')] }),
          sigPanel: panel(400, 412, 'V4 Signed URL flow (scoped browser access)', [
            '+ 1. Checkout checks auth & signs 15-min PUT URL',
            '+ 2. Browser uploads photo straight to Cloud Storage',
            '! expired or altered signature -> 403 SignatureDoesNotMatch',
          ], { w: 560 }),
        },
        {
          askUrl: link('shopper', 'chk', { fromSide: 't', toSide: 'l', tone: 'blue', label: '1. ask URL', labelAt: 0.65 }),
          putObj: link('shopper', 'bucket', { fromSide: 'r', toSide: 'l', toShift: -10, tone: 'green', label: '2. direct PUT', labelAt: 0.45 }),
          badUrl: link('anon', 'bucket', { fromSide: 'r', toSide: 'l', toShift: 12, style: 'fail', label: '403 expired', mid: 0.45 }),
        },
        [
          { path: ['askUrl'], kind: 'http', bounce: true, back: 'token', rate: 0.7 },
          { path: ['putObj'], kind: 'record', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['badUrl'], kind: 'fail', rate: 0.6 },
        ],
      ),
    },
  ],
};
