// Google Cloud Platform, from resource hierarchy and global VPCs to whole systems:
// 9 modules, 35 lessons (vertical slice: Module 01 + Cheatsheet + Ground Truth + Lab).
// Everything about the subject lives in this folder: lessons/<id>.js, pages/*.js,
// facts/*, and lab/*.

export const meta = {
  id: 'gcp', // the folder's name and the URL (#/gcp); keep it stable once published (it keys saved progress)
  title: 'Google Cloud Platform',
  level: 'beginner', // where the subject starts: beginner, intermediate or advanced
  tone: 'blue',
  blurb: 'Projects, IAM and VPC networking; Compute Engine, Cloud Run and GKE; Storage, Cloud SQL, Spanner, Pub/Sub and BigQuery; running production on Google Cloud (2026), and when to keep it simple.',
  logo: `<svg class="logo" width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
  <path d="M9.5 23.5h13a5.2 5.2 0 0 0 .9-10.3A7 7 0 0 0 10.2 10.8a4.8 4.8 0 0 0-.7 12.7z" fill="var(--blue-f)" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
  <path d="M12 18.5h8M16 14.5v4" stroke="var(--accent)" stroke-width="2" stroke-linecap="round"/>
  <circle cx="12" cy="18.5" r="1.6" fill="var(--green-s)"/>
  <circle cx="20" cy="18.5" r="1.6" fill="var(--accent)"/>
  <circle cx="16" cy="14.5" r="1.6" fill="currentColor"/>
</svg>`,
  banner: { lesson: 'regions-zones', step: 9 },
};

// Modules, in the order a learner should take them. Lesson, module and page ids are
// unique within this subject (they are URLs: #/gcp/<lesson>/<step>, #/gcp/<page>).
export const modules = [
  {
    id: 'foundations',
    title: 'Foundations',
    tone: 'slate',
    blurb: 'What Google Cloud is, how projects isolate resources, and where workloads physically run.',
    lessons: [
      { id: 'why-gcp', title: 'Why Google Cloud Exists' },
      { id: 'resource-hierarchy', title: 'Organizations, Folders & Projects' },
      { id: 'regions-zones', title: 'Regions, Zones & Global Services' },
      { id: 'apis-gcloud-billing', title: 'APIs, Quotas & Billing' },
    ],
  },
  {
    id: 'iam',
    title: 'Identity & Access',
    tone: 'amber',
    blurb: 'Who can call which API, how workloads authenticate without static keys, and how guardrails hold.',
    lessons: [
      { id: 'iam-basics', title: 'Principals, Roles & Policy Inheritance', planned: true },
      { id: 'service-accounts', title: 'Service Accounts & Keyless Auth', planned: true },
      { id: 'org-policies-kms', title: 'Org Policies, Secrets & Cloud KMS', planned: true },
    ],
  },
  {
    id: 'networking',
    title: 'Networking',
    tone: 'blue',
    blurb: 'How packets travel inside a global VPC, reach Google APIs privately, and cross the edge.',
    lessons: [
      { id: 'vpc-subnets', title: 'Global VPC & Regional Subnets', planned: true },
      { id: 'firewalls-nat', title: 'Firewalls, Routes & Cloud NAT', planned: true },
      { id: 'load-balancing', title: 'Global Load Balancing & Cloud CDN', planned: true },
      { id: 'hybrid-networking', title: 'Shared VPC, Peering & Private Service Connect', planned: true },
    ],
  },
  {
    id: 'compute',
    title: 'Compute',
    tone: 'orange',
    blurb: 'Where application code runs: virtual machines, scale-to-zero containers, and managed Kubernetes.',
    lessons: [
      { id: 'compute-engine', title: 'Compute Engine, Disks & MIGs', planned: true },
      { id: 'cloud-run', title: 'Cloud Run & Serverless Containers', planned: true },
      { id: 'gke-architecture', title: 'GKE: Control Plane, Nodes & Autopilot', planned: true },
      { id: 'choosing-compute', title: 'Choosing Compute on GCP', planned: true },
    ],
  },
  {
    id: 'storage',
    title: 'Storage & Databases',
    tone: 'violet',
    blurb: 'Objects, relational tables, caches, wide-column stores, and globally consistent SQL.',
    lessons: [
      { id: 'cloud-storage', title: 'Cloud Storage: Buckets, Classes & Lifecycle', planned: true },
      { id: 'cloud-sql-alloydb', title: 'Cloud SQL & AlloyDB', planned: true },
      { id: 'firestore-bigtable', title: 'Firestore, Memorystore & Bigtable', planned: true },
      { id: 'cloud-spanner', title: 'Cloud Spanner: Global ACID', planned: true },
    ],
  },
  {
    id: 'messaging',
    title: 'Messaging & Events',
    tone: 'green',
    blurb: 'Decoupling services asynchronously: global fan-out, ordered delivery, dead letters, and sagas.',
    lessons: [
      { id: 'pubsub-basics', title: 'Pub/Sub: Topics, Subscriptions & Fan-Out', planned: true },
      { id: 'pubsub-reliability', title: 'Ordering, Retries & Dead Letters', planned: true },
      { id: 'tasks-workflows', title: 'Cloud Tasks, Eventarc & Workflows', planned: true },
    ],
  },
  {
    id: 'data',
    title: 'Data & AI',
    tone: 'teal',
    blurb: 'Columnar warehousing, cost control, unified batch/stream pipelines, and applied ML.',
    lessons: [
      { id: 'bigquery-architecture', title: 'BigQuery: Storage, Slots & Dremel', planned: true },
      { id: 'bigquery-modeling', title: 'Partitioning, Clustering & Cost Control', planned: true },
      { id: 'dataflow-pipelines', title: 'Dataflow: Batch & Streaming Pipelines', planned: true },
      { id: 'vertex-ai-ml', title: 'BigQuery ML & Vertex AI', planned: true },
    ],
  },
  {
    id: 'operations',
    title: 'Operating on GCP',
    tone: 'pink',
    blurb: 'Shipping safely, tracing latency, stopping data exfiltration, controlling spend, and surviving outages.',
    lessons: [
      { id: 'cicd-deploy', title: 'Cloud Build, Artifact Registry & Cloud Deploy', planned: true },
      { id: 'observability', title: 'Cloud Logging, Monitoring & Trace', planned: true },
      { id: 'security-vpc-sc', title: 'Audit Logs, Cloud Armor & VPC Service Controls', planned: true },
      { id: 'finops-quotas', title: 'Cost Control, CUDs & Quotas', planned: true },
      { id: 'multi-region-dr', title: 'Multi-Region & Disaster Recovery', planned: true },
    ],
  },
  {
    id: 'systems',
    title: 'Whole Systems',
    tone: 'red',
    blurb: 'Everything together: three end-to-end designs, and when to choose a simpler architecture.',
    lessons: [
      { id: 'design-web-platform', title: 'Design a Global E-Commerce Platform', planned: true },
      { id: 'design-analytics-pipeline', title: 'Design a Real-Time Analytics Pipeline', planned: true },
      { id: 'design-landing-zone', title: 'Design a Multi-Team Landing Zone', planned: true },
      { id: 'when-not-gcp', title: 'When Not to Over-Engineer on GCP', planned: true },
    ],
  },
];

/** Extra pages of this subject: #/gcp/cheatsheet, #/gcp/glossary. */
export const pages = [
  {
    id: 'cheatsheet',
    title: 'Cheatsheet',
    icon: 'table',
    blurb: 'Architectures by use case, service pickers, storage minimums, and verified GCP APIs, roles and defaults.',
    nav: true,
    card: true,
    load: () => import('./pages/cheatsheet.js'),
  },
  { builtin: 'glossary' },
];

/** Packet kinds this subject adds to (or relabels in) engine/kinds.js. */
export const kinds = {
  http: { shape: 'sq', tone: 'blue', label: 'HTTP / API request' },
  token: { shape: 'diamond', tone: 'amber', label: 'IAM token / policy' },
  event: { shape: 'sq', tone: 'green', label: 'event / message' },
  metric: { shape: 'ring', tone: 'pink', label: 'log / metric / alert' },
  denied: { shape: 'sq', tone: 'red', label: 'denied / blocked' },
};

/**
 * Ground truth for `npm run facts` and `npm run content`: GCP APIs, IAM roles,
 * Org Policy constraints, and verified service defaults extracted from gcloud CLI
 * surfaces and primary Google Cloud documentation (content/gcp/facts/dump-facts.mjs).
 */
export const facts = {
  source: 'facts/gcp-reference.json',
  pattern: '(?:roles|constraints)/[a-zA-Z0-9_]+(?:\\.[a-zA-Z0-9_]+)*|[a-z0-9-]+\\.googleapis\\.com',
  allow: [],
  ignore: '',
};

/** Facts several lessons state, written once so lessons cannot drift apart (npm run content). */
export const claims = [
  {
    id: 'metadata-ip',
    pattern: '(169\\.254\\.\\d+\\.\\d+)',
    value: '169.254.169.254',
  },
  {
    id: 'iap-cidr',
    pattern: 'IAP[^.\\n]{0,40}(\\d+\\.\\d+\\.\\d+\\.\\d+/\\d+)',
    value: '35.235.240.0/20',
  },
  {
    id: 'nearline-min-days',
    pattern: 'Nearline[^.\\n]{0,40}\\b(\\d+)[ -]day minimum',
    value: '30',
  },
  {
    id: 'coldline-min-days',
    pattern: 'Coldline[^.\\n]{0,40}\\b(\\d+)[ -]day minimum',
    value: '90',
  },
  {
    id: 'archive-min-days',
    pattern: 'Archive[^.\\n]{0,40}\\b(\\d+)[ -]day minimum',
    value: '365',
  },
  {
    id: 'firewall-max-priority',
    pattern: 'priorit(?:y|ies)[^.\\n]{0,20}0[^.\\n]{0,6}(\\d+)',
    value: '65535',
  },
];
