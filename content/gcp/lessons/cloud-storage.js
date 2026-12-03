import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: clients/jobs on the left, IAM/policy gates in the center, Cloud Storage buckets on the right.
const chk = (y = 178, o = {}) => box(96, y, 'Checkout API', { icon: 'service', tone: 'blue', sub: 'nimbus-prod', ...o });
const invBucket = (x = 555, y = 182, o = {}) => box(x, y, 'nimbus-prod-invoices-eu', { icon: 'disk', tone: 'teal', ...o });

// Steps 9 and 10 (the recap) show the same Signed URL scene.
const signedUrlScene = () => scene(
  {
    shopper: box(96, 180, 'Shopper Browser', { icon: 'users', tone: 'slate', sub: 'return photo upload' }),
    chk: chk(86, { x: 344, sub: 'signs V4 URL (15 m)' }),
    anon: box(344, 274, 'Expired URL', { icon: 'alert', tone: 'red', sub: 'used after 15 minutes' }),
    gcs: zone(626, 180, 298, 224, 'Private Cloud Storage', { tone: 'teal', sub: 'no public access' }),
    bucket: box(626, 184, 'nimbus-prod-returns', { icon: 'disk', tone: 'teal', sub: 'private bucket', tags: [tag('zero client creds', 'green')] }),
    sigPanel: panel(400, 420, 'V4 Signed URL flow (scoped browser access)', [
      '+ 1. Checkout checks the shopper, signs a 15-min PUT URL',
      '+ 2. Browser PUTs the photo straight to Cloud Storage',
      '! altered URL → 403 SignatureDoesNotMatch',
      '! expired URL → 400 ExpiredToken',
      '# the bucket needs a CORS rule for the shop’s origin',
    ], { w: 560 }),
  },
  {
    askUrl: link('shopper', 'chk', { fromSide: 't', toSide: 'l', tone: 'blue', label: '1. ask URL', labelAt: 0.65 }),
    putObj: link('shopper', 'bucket', { fromSide: 'r', toSide: 'l', toShift: -10, tone: 'green', label: '2. direct PUT', labelAt: 0.45 }),
    badUrl: link('anon', 'bucket', { fromSide: 'r', toSide: 'l', toShift: 12, style: 'fail', label: '400 expired', mid: 0.45 }),
  },
  [
    { path: ['askUrl'], kind: 'http', bounce: true, back: 'token', rate: 0.7 },
    { path: ['putObj'], kind: 'record', bounce: true, back: 'ack', rate: 0.8 },
    { path: ['badUrl'], kind: 'fail', rate: 0.6 },
  ],
);

export default {
  id: 'cloud-storage',
  title: 'Cloud Storage: Buckets, Classes & Lifecycle',
  summary: 'Configure globally unique buckets, uniform IAM, storage classes, lifecycle rules, and Signed URLs.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'placement', label: 'Placement' },
    { key: 'minDays', label: 'Min days' },
    { key: 'access', label: 'Access guard' },
    { key: 'fees', label: 'Cost shape' },
  ],
  legend: [
    ['http', 'API / HTTPS call'],
    ['record', 'object'],
    ['ack', 'response / ok'],
    ['token', 'IAM / Signed URL'],
    ['meta', 'lifecycle rule'],
    ['repl', 'object copy'],
    ['fail', 'refused'],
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
      q: 'Nimbus Shop tries to create a bucket named <code>invoices</code> in <code>nimbus-prod</code> and gets HTTP 409. What makes the create succeed?',
      options: [
        'Run it in another Nimbus project, where no bucket has that name yet',
        'Choose a name no Google Cloud customer has taken, using a prefix',
        'Pick another location, because bucket names are reserved per region',
      ],
      answer: 1,
      why: 'Bucket names share one namespace across all of Google Cloud, not one per project or per region. <code>invoices</code> is taken, so a prefixed name such as <code>nimbus-prod-invoices-eu</code> is the way out.',
    },
    {
      q: 'A bucket has uniform bucket-level access on. An ingest worker must add log files but must not read or replace existing ones. What do you grant?',
      options: [
        '<code>roles/storage.objectAdmin</code> on the bucket, since uploads need write access',
        'An object ACL giving the worker write access on each file it uploads',
        '<code>roles/storage.objectCreator</code> on that one bucket and nothing more',
      ],
      answer: 2,
      why: '<code>roles/storage.objectCreator</code> can create objects but cannot view, list, overwrite or delete them. <code>roles/storage.objectAdmin</code> adds reading and deleting, and with uniform bucket-level access on, object ACLs are disabled.',
    },
    {
      q: 'Nightly snapshots are deleted after 7 days, and their bucket uses the Archive class to save money. What does the bill show?',
      options: [
        'Each snapshot is billed for 365 days of Archive storage, not 7',
        'Nothing new: the deletes are refused until a snapshot is 365 days old',
        'Seven days of Archive storage per snapshot, the lowest rate there is',
      ],
      answer: 0,
      why: 'Archive has a 365-day minimum storage duration. A delete on day 7 succeeds, but the other 358 days are still charged as an early-deletion fee. Standard has no minimum, so it suits a 7-day snapshot.',
    },
    {
      q: 'Shoppers upload return photos from the browser into a private bucket. Which design keeps the bucket private and the files out of Checkout?',
      options: [
        'Grant <code>roles/storage.objectCreator</code> to <code>allUsers</code> on the returns bucket',
        'Checkout returns a V4 Signed URL for one <code>PUT</code>, valid for 15 minutes',
        'Ship a service account key in the storefront code and upload with it',
      ],
      answer: 1,
      why: 'A Signed URL allows one HTTP method on one object for a short time, so the bucket stays private and the browser never holds a credential. <code>allUsers</code> lets anyone write, and a shipped key can be copied by every visitor.',
    },
    {
      q: 'Some product photos are opened daily for years, others never after the first week, and nobody can predict which. What keeps storage cheap without fee surprises?',
      options: [
        'A lifecycle rule that moves every photo to Coldline at 30 days',
        'Archive as the bucket’s default class, since most photos go cold',
        'Autoclass on the bucket, so each photo’s class follows its reads',
      ],
      answer: 2,
      why: 'Autoclass moves each object by its own access pattern and charges no retrieval or early-deletion fees. An age-based rule or a cold default class makes every read of a popular photo pay a retrieval fee.',
    },
  ],
  steps: [
    {
      short: 'Flat keys',
      chapter: 'setup',
      title: 'Store objects in globally unique buckets with flat keys',
      body: [
        'Nimbus Shop keeps product photos and invoice PDFs in <span class="term">Cloud Storage</span> (<code>storage.googleapis.com</code>), Google Cloud’s service for storing file objects. Each file is stored as an <span class="term">object</span>: its bytes plus metadata, under a key.',
        'Objects live in a <span class="term">bucket</span>, a container whose name must be unique across all of Google Cloud. Inside it there is a <span class="term">flat namespace</span>: the slashes in <code>2026/01/inv-1042.pdf</code> are characters of one key, not nested directories.',
      ],
      callout: { kind: 'tip', text: 'Start bucket names with your company and project, as in <code>nimbus-prod-invoices-eu</code>. Bucket names are publicly visible, so keep secrets out of them.' },
      metrics: { placement: 'US (default)', minDays: 0, access: 'IAM + ACLs', fees: 'Standard / GB' },
      scene: scene(
        {
          chk: chk(178),
          gcs: zone(555, 178, 390, 224, 'Cloud Storage', { tone: 'teal', sub: 'storage.googleapis.com' }),
          bucket: invBucket(555, 182, { sub: 'created with defaults', tags: [tag('globally unique', 'green')] }),
          flatPanel: panel(400, 398, 'Flat object namespace (not POSIX folders)', [
            '+ key : "2026/01/inv-1042.pdf" (one string)',
            '> Console shows "/" as folders; none exist',
            '# objects are immutable; an update writes a new one',
          ], { w: 545 }),
        },
        {
          put: link('chk', 'bucket', { tone: 'teal', label: 'PUT inv-1042.pdf' }),
        },
        [{ path: ['put'], kind: 'record', bounce: true, back: 'ack', rate: 0.8 }],
      ),
    },
    {
      short: 'Name clash',
      chapter: 'problem',
      title: 'Generic bucket names collide and prefix renames rewrite every object',
      body: [
        'Two surprises hit teams coming from local disks. First, creating a bucket named <code>invoices</code> fails with HTTP <code>409</code>: another Google Cloud customer owns that name.',
        'Second, renaming the <span class="term">prefix</span> <code>2026/</code>, the start many keys share, renames no directory. Each of the N matching objects is renamed alone, usually as a copy plus a delete.',
      ],
      callout: { kind: 'tip', text: 'A bucket created with <span class="term">hierarchical namespace</span> has real folders that rename in one step. It can only be chosen at creation.' },
      changes: [
        '+ Bucket “invoices” (409) · Global names & prefix renames panel',
        '− Cloud Storage zone · Flat object namespace panel',
        '~ Cost shape Standard / GB → N copies + deletes',
      ],
      metrics: { placement: 'US (default)', minDays: 0, access: 'IAM + ACLs', fees: { v: 'N copies + deletes', tone: 'warn' } },
      scene: scene(
        {
          chk: chk(178),
          globalNs: box(555, 114, 'Bucket "invoices"', { icon: 'globe', tone: 'red', state: 'down', sub: '409 name taken!' }),
          bucket: invBucket(555, 240, { tone: 'amber', sub: 'rename 2026/ → arch/', tags: [tag('N copies + N deletes', 'amber')] }),
          clashPanel: panel(400, 405, 'Global names & prefix renames', [
            '! "invoices" belongs to another customer → 409',
            '> renaming a prefix = N copies + N deletes',
            '# plan key prefixes before the first upload',
          ], { w: 550 }),
        },
        {
          badName: link('chk', 'globalNs', { fromSide: 'r', toSide: 'l', fromShift: -10, style: 'fail', label: '409 clash', mid: 0.45 }),
          renameOps: link('chk', 'bucket', { fromSide: 'r', toSide: 'l', fromShift: 10, tone: 'amber', label: 'N copy+del', mid: 0.45 }),
        },
        [
          { path: ['badName'], kind: 'fail', rate: 0.8 },
          { path: ['renameOps'], kind: 'repl', rate: 1.6 },
        ],
      ),
    },
    {
      short: 'Placement',
      chapter: 'technique',
      title: 'Pick regional, dual-region, or multi-region bucket placement',
      body: [
        'Every bucket has a <span class="term">bucket location</span>, fixed at creation: a region, a dual-region (two regions) or a multi-region (a large area such as the EU). Created without one, the invoices bucket got the default: the <code>US</code> multi-region.',
        'Nimbus recreates it in <code>europe-west1</code>, next to Checkout. That avoids cross-region transfer fees, and the objects still sit in at least two zones of the region.',
      ],
      callout: { kind: 'insight', text: 'A location is not a setting you edit. Changing it means a bucket relocation, which can block writes, or copying every object into a new bucket.' },
      changes: [
        '+ Region, Dual-region, Multi-region · Location trade-offs panel',
        '− Bucket “invoices” · nimbus-prod-invoices-eu · Global names panel',
        '~ Placement US (default) → europe-west1 · Cost shape → regional base',
      ],
      metrics: { placement: { v: 'europe-west1', tone: 'good' }, minDays: 0, access: 'IAM + ACLs', fees: 'regional base' },
      scene: scene(
        {
          chk: chk(168, { sub: 'europe-west1' }),
          reg: box(575, 72, 'Region (europe-west1)', { icon: 'disk', tone: 'teal', sub: '≥ 2 zones · lowest $', tags: [tag('co-located', 'green')] }),
          dual: box(575, 178, 'Dual-region (eur4)', { icon: 'layers', tone: 'blue', sub: 'Finland + Netherlands' }),
          multi: box(575, 266, 'Multi-region (EU)', { icon: 'globe', tone: 'violet', sub: 'regions across the EU' }),
          placePanel: panel(400, 412, 'Location trade-offs (chosen at creation)', [
            '+ Region       : cheapest, no transfer fee to its compute',
            '> Dual-region  : survives a region loss; 2 named regions',
            '> Multi-region : EU / US / ASIA; wider, costs more',
            '! no --location : the US multi-region (the default)',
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
        'Unless you switch them off, a bucket also honours <span class="term">object ACLs</span> (access control lists): legacy per-object rules that grant access on top of IAM. Organizations created on or after 3 May 2024 force them off for new buckets, so this leak cannot happen there.',
        'An upload script sets public read on one invoice by mistake. The bucket’s IAM policy still names only the billing group, yet anyone on the internet can download that customer’s PDF.',
      ],
      callout: { kind: 'warn', text: 'A request passes if IAM or an ACL allows it. With ACLs on, auditing a bucket means checking every object, not one policy.' },
      changes: [
        '+ Upload Script · Public Internet · Access check · bucket in Cloud Storage',
        '− Checkout API · Region, Dual-region, Multi-region · Location panel',
        '~ Access guard IAM + ACLs → ACL leak!',
      ],
      metrics: { placement: 'europe-west1', minDays: 0, access: { v: 'ACL leak!', tone: 'bad' }, fees: 'regional base' },
      scene: scene(
        {
          ingest: box(88, 114, 'Upload Script', { icon: 'code', tone: 'orange', sub: 'sets object ACL' }),
          anon: box(88, 242, 'Public Internet', { icon: 'users', tone: 'red', sub: 'unauthenticated' }),
          iamGate: box(320, 178, 'Access check', { icon: 'shield', tone: 'amber', sub: 'IAM or ACL allows' }),
          gcs: zone(636, 178, 286, 224, 'Cloud Storage', { tone: 'red', sub: 'ACLs active!' }),
          bucket: invBucket(636, 182, { tone: 'red', sub: 'inv-1042: allUsers!', tags: [tag('public ACL leak!', 'red')] }),
          aclPanel: panel(400, 405, 'Why per-object ACLs leak data', [
            '+ Bucket IAM : billing group, read only',
            '! Object ACL : allUsers may read inv-1042.pdf',
            '! Result     : either one allowing is enough',
          ], { w: 545 }),
        },
        {
          up: link('ingest', 'iamGate', { fromSide: 'r', toSide: 'l', toShift: -12, tone: 'orange', label: 'set ACL', mid: 0.45 }),
          leakIn: link('anon', 'iamGate', { fromSide: 'r', toSide: 'l', toShift: 12, tone: 'red', label: 'HTTP GET', mid: 0.45 }),
          leakOut: link('iamGate', 'bucket', { fromSide: 'r', toSide: 'l', tone: 'red', label: 'ACL allow' }),
        },
        [
          { path: ['up'], kind: 'http', rate: 0.6 },
          { path: ['leakIn', 'leakOut'], kind: 'http', bounce: true, back: 'record', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Uniform IAM',
      chapter: 'solution',
      title: 'Enforce uniform bucket-level access and least-privilege roles',
      body: [
        'Turn on <span class="term">uniform bucket-level access</span> (UBLA), which disables object ACLs so IAM alone decides access.',
        'An Org Policy constraint can require it on every new bucket. Then grant narrow roles on the bucket: <code>roles/storage.objectCreator</code> to upload workers, <code>roles/storage.objectViewer</code> to readers, and <code>roles/storage.objectAdmin</code> only to jobs that must overwrite or delete.',
      ],
      callout: { kind: 'insight', text: 'A worker holding only <code>roles/storage.objectCreator</code> can add objects, but cannot read, list, overwrite or delete the ones already there.' },
      changes: [
        '+ Billing Analyst · Uniform bucket-level access panel',
        '− Why per-object ACLs leak data panel',
        '~ Upload Script → Upload Worker · Access check: IAM only',
        '~ Access guard ACL leak! → IAM + UBLA',
      ],
      metrics: { placement: 'europe-west1', minDays: 0, access: { v: 'IAM + UBLA', tone: 'good' }, fees: 'regional base' },
      scene: scene(
        {
          ingest: box(96, 94, 'Upload Worker', { icon: 'truck', tone: 'teal', sub: 'objectCreator' }),
          analyst: box(96, 198, 'Billing Analyst', { icon: 'user', tone: 'slate', sub: 'objectViewer' }),
          anon: box(96, 302, 'Public Internet', { icon: 'users', tone: 'red', sub: 'unauthenticated' }),
          iamGate: box(354, 198, 'Access check', { icon: 'shield', tone: 'amber', sub: 'IAM only' }),
          gcs: zone(626, 198, 286, 240, 'Cloud Storage', { tone: 'teal', sub: 'UBLA on' }),
          bucket: invBucket(626, 200, { sub: 'IAM governs every object', tags: [tag('ACLs ignored', 'green')] }),
          ublaPanel: panel(400, 424, 'Uniform bucket-level access & least privilege', [
            '+ constraints/storage.uniformBucketLevelAccess',
            '+ roles/storage.objectCreator (create only)',
            '+ roles/storage.objectViewer  (read + list)',
            '# reversible within 90 days, then it locks',
          ], { w: 560 }),
        },
        {
          up: link('ingest', 'iamGate', { fromSide: 'r', toSide: 'l', toShift: -14, tone: 'teal', label: 'upload', mid: 0.45 }),
          rd: link('analyst', 'iamGate', { fromSide: 'r', toSide: 'l', toShift: 0, tone: 'green', label: 'read', mid: 0.45, labelAt: 0.25 }),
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
        'Nightly database snapshots are kept for 7 days, then deleted. To pay the lowest price per GB, someone sets the <span class="term">storage class</span>, the price tier for an object’s bytes, to Archive, the coldest.',
        'Archive has a 365-day <span class="term">minimum storage duration</span>: delete sooner and the rest is still billed. Each snapshot deleted on day 7 pays for 358 more days, and each test restore pays a retrieval fee.',
      ],
      callout: { kind: 'warn', text: 'A cold class is cheap only for data that stays put. Delete early or read often, and it can cost more than Standard.' },
      changes: [
        '+ Nightly Backup · nimbus-prod-db-snapshots (Archive)',
        '− Upload Worker, Billing Analyst, Public Internet, Access check · UBLA panel',
        '~ Min days 0 → 365 · Cost shape regional base → early-del + read!',
      ],
      metrics: { placement: 'europe-west1', minDays: { v: 365, tone: 'bad' }, access: 'IAM + UBLA', fees: { v: 'early-del + read!', tone: 'bad' } },
      scene: scene(
        {
          backupJob: box(96, 178, 'Nightly Backup', { icon: 'clock', tone: 'orange', sub: '1 TB/night · 7d keep' }),
          gcs: zone(555, 178, 376, 224, 'Cloud Storage', { tone: 'red', sub: 'Archive class!' }),
          bucket: box(555, 182, 'nimbus-prod-db-snapshots', { icon: 'disk', tone: 'red', sub: '365-day minimum!', tags: [tag('358 d still billed', 'red')] }),
          trapPanel: panel(400, 405, 'Archive early-deletion & retrieval surprise', [
            '! deleted on day 7 → billed 358 more days',
            '! test restore     → per-GB retrieval fee',
            '# Archive suits data kept a year or longer',
          ], { w: 545 }),
        },
        {
          write7: link('backupJob', 'bucket', { fromSide: 'r', toSide: 'l', fromShift: -14, toShift: -14, tone: 'red', label: 'delete @ 7d', labelAt: 0.35 }),
          restore: link('bucket', 'backupJob', { fromSide: 'l', toSide: 'r', fromShift: 14, toShift: 14, tone: 'red', label: 'retrieval $', labelAt: 0.35 }),
        },
        [
          { path: ['write7'], kind: 'http', bounce: true, back: 'ack', rate: 0.8 },
          { path: ['restore'], kind: 'record', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Four tiers',
      chapter: 'technique',
      title: 'Match Standard, Nearline, Coldline, and Archive to access cadence',
      body: [
        'Standard, Nearline, Coldline and Archive are equally durable and all serve the first byte in milliseconds. A colder class is cheaper to keep data in and dearer to read or delete early.',
        'Standard has no minimum. Nearline uses a 30-day minimum. Coldline uses a 90-day minimum, and Archive uses a 365-day minimum. The 7-day snapshots belong in Standard. A new bucket also keeps each delete for 7 more days; in Standard that time is billed too.',
      ],
      callout: { kind: 'insight', text: 'Unlike a tape archive, Coldline and Archive return an object in milliseconds. You pay for coldness in fees, not in waiting.' },
      changes: [
        '+ Nimbus Workloads · Standard, Nearline, Coldline, Archive · classes panel',
        '− Nightly Backup · Cloud Storage zone · snapshots bucket · early-deletion panel',
        '~ Min days 365 → 0 · Cost shape early-del + read! → matched tier',
      ],
      metrics: { placement: 'europe-west1', minDays: { v: 0, tone: 'good' }, access: 'IAM + UBLA', fees: { v: 'matched tier', tone: 'good' } },
      scene: scene(
        {
          app: box(96, 162, 'Nimbus Workloads', { icon: 'service', tone: 'blue', sub: 'by read cadence' }),
          tStd: box(578, 56, 'Standard (0 d min)', { icon: 'disk', tone: 'teal', h: 44 }),
          tNear: box(578, 124, 'Nearline (30 d min)', { icon: 'disk', tone: 'blue', h: 44 }),
          tCold: box(578, 192, 'Coldline (90 d min)', { icon: 'disk', tone: 'amber', h: 44 }),
          tArch: box(578, 260, 'Archive (365 d min)', { icon: 'disk', tone: 'slate', h: 44 }),
          tierPanel: panel(400, 405, 'Cloud Storage classes & billing minimums', [
            '+ Standard : no minimum  | hot data, no retrieval fee',
            '+ Nearline : 30-day min  | read about once a month',
            '+ Coldline : 90-day min  | read about once a quarter',
            '+ Archive  : 365-day min | read less than once a year',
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
        'Invoices cool on a schedule, so use <span class="term">Object Lifecycle Management</span>: bucket rules that act on objects by age. Invoices move to Nearline at 30 days, Coldline at 90 and Archive at 365, and are deleted when retention ends.',
        'When nobody can predict reads, turn on <span class="term">Autoclass</span> instead, which sets each object’s class from its reads. It moves unread objects of at least 128 KiB to colder classes and back to Standard on a read, with no retrieval or early-deletion fees.',
      ],
      callout: { kind: 'tip', text: 'Autoclass adds a management fee and an enablement charge. Lifecycle actions are asynchronous: expect a lag, and up to 24 hours before a changed rule applies.' },
      changes: [
        '+ Lifecycle / Auto · Cloud Storage Tiering: Standard, Near / Cold, Archive / Del',
        '− Nimbus Workloads · Standard, Nearline, Coldline, Archive boxes · classes panel',
        '~ Min days 0 → met by age · Cost shape matched tier → auto-tiered',
      ],
      metrics: { placement: 'europe-west1', minDays: { v: 'met by age', tone: 'good' }, access: 'IAM + UBLA', fees: { v: 'auto-tiered', tone: 'good' } },
      scene: scene(
        {
          policy: box(92, 174, 'Lifecycle / Auto', { icon: 'clock', tone: 'amber', sub: 'rules on the bucket' }),
          gcs: zone(504, 174, 548, 210, 'Cloud Storage Tiering', { tone: 'teal', sub: 'invoices by age' }),
          std: box(310, 180, 'Standard', { icon: 'disk', tone: 'teal', sub: 'day 0+' }),
          near: box(498, 180, 'Near / Cold', { icon: 'disk', tone: 'blue', sub: 'day 30 / day 90' }),
          arch: box(700, 180, 'Archive / Del', { icon: 'disk', tone: 'slate', sub: 'day 365 / end' }),
          lifePanel: panel(400, 398, 'Lifecycle Management vs Autoclass', [
            '+ Lifecycle : by age (30d Near, 90d Cold, 365d Arch, delete)',
            '> days already stored count toward the new minimum',
            '+ Autoclass : by last read (≥ 128 KiB), no early-del fee',
            '# Autoclass stops at Nearline unless set to Archive',
          ], { w: 560 }),
        },
        {
          r0: link('policy', 'std', { tone: 'amber' }),
          r1: link('std', 'near', { tone: 'blue', label: '30 d' }),
          r2: link('near', 'arch', { tone: 'slate', label: '365 d' }),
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
        'Shoppers upload photos of the items they return. Passing multi-megabyte files through Checkout wastes its capacity, and a publicly writable bucket is out of the question.',
        'Checkout creates a <span class="term">Signed URL</span>: a URL whose signature allows one HTTP method on one object until it expires, here a <code>PUT</code> for 15 minutes. With it, the browser uploads straight to Cloud Storage.',
      ],
      callout: { kind: 'insight', text: 'On Cloud Run, Checkout signs through the IAM Credentials API as its service account, so no key file exists. A V4 Signed URL lasts at most 7 days.' },
      changes: [
        '+ Shopper Browser · Checkout API · Expired URL · returns bucket',
        '− Lifecycle / Auto · Standard, Near / Cold, Archive / Del · Lifecycle panel',
        '~ Min days → 0 · Access guard → Signed URL (15m) · Cost shape → direct upload',
      ],
      metrics: { placement: 'europe-west1', minDays: 0, access: { v: 'Signed URL (15m)', tone: 'good' }, fees: 'direct upload' },
      scene: signedUrlScene(),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Bucket names are <b>globally unique</b>; keys are a <b>flat namespace</b> with no real folders.</li>
          <li>Choose the <b>location</b> at creation: a region near compute, or a wider one to outlive a region.</li>
          <li>Use <b>uniform bucket-level access</b> and narrow roles (<code>objectCreator</code>, <code>objectViewer</code>), not ACLs.</li>
          <li>Class minimums are 0 / 30 / 90 / 365 days; an earlier delete is still billed.</li>
          <li><b>Lifecycle</b> tiers by age, <b>Autoclass</b> by access; <b>Signed URLs</b> let browsers upload directly.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Cloud SQL & AlloyDB</b>. Managed PostgreSQL/MySQL, regional failover, and high-throughput AlloyDB.' },
      metrics: { placement: 'europe-west1', minDays: 0, access: { v: 'Signed URL (15m)', tone: 'good' }, fees: 'direct upload' },
      scene: signedUrlScene(),
    },
  ],
};
