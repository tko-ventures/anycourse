// The GCP cheatsheet: reference architectures by workload, service pickers, storage
// minimums, and verified APIs, IAM roles, Org Policy constraints and defaults loaded
// from content/gcp/facts/gcp-reference.json. `npm run facts -- gcp` checks every name
// and lesson link on this page (`factNames` below).

const FACTS = 'content/gcp/facts/gcp-reference.json';

// A row is [groundTruthKeyOrNull, valueOrTitle, why, expectedScope?].
export const useCases = [
  {
    id: 'web-api',
    tone: 'blue',
    title: 'Public Web App & API',
    when: 'Customer storefronts, REST/GraphQL backends and public SaaS APIs with bursty traffic.',
    goal: 'Low latency worldwide via Anycast edge, automatic scale-to-zero or warm serverless compute, and private database connectivity.',
    compute: [
      ['run.googleapis.com', 'Cloud Run', 'Managed containers scaling from 0 to 1,000+ instances; set min-instances=1 on latency-sensitive endpoints.'],
      ['cloud-run.concurrency', '80 req / instance', 'Tune down for CPU-bound work; raise for async I/O handlers.'],
      [null, 'Global External ALB + Cloud CDN', 'Single Anycast IP terminates TLS at Google PoPs and caches static assets at the edge.'],
      [null, 'Cloud Armor WAF', 'Blocks L7 floods, rate-limits abusive IPs and filters OWASP patterns before traffic hits backends.'],
    ],
    data: [
      ['sqladmin.googleapis.com', 'Cloud SQL (Regional HA)', 'Managed Postgres/MySQL with synchronous cross-zone standby and automated backups.'],
      ['redis.googleapis.com', 'Memorystore for Redis', 'Sub-millisecond session and catalog cache inside the same VPC.'],
      ['storage.googleapis.com', 'Cloud Storage', 'Serves product images and invoice PDFs directly via Cloud CDN or Signed URLs.'],
    ],
    guardrails: [
      ['roles/run.invoker', 'Least-privilege caller access', 'Require IAM authentication for internal service-to-service Cloud Run endpoints.'],
      ['roles/cloudsql.client', 'Cloud SQL Auth Proxy / Private IP', 'Encrypts DB traffic and removes public IP exposure on Cloud SQL instances.'],
      ['constraints/sql.restrictPublicIp', 'Block public DB IPs', 'Org Policy ensures nobody provisions an internet-facing Cloud SQL instance.'],
    ],
    watch: 'Leaving Cloud Run min-instances at 0 eliminates idle cost but introduces cold starts on quiet endpoints. Always place a Cloud CDN cache in front of large Cloud Storage downloads to cut egress fees.',
    lessons: ['why-gcp', 'regions-zones', 'load-balancing', 'cloud-run', 'cloud-sql-alloydb'],
  },
  {
    id: 'gke-platform',
    tone: 'orange',
    title: 'Managed Kubernetes Platform',
    when: 'Multi-service microservice fleets, sidecar meshes, custom runtimes or teams standardized on Kubernetes APIs.',
    goal: 'Shared multi-tenant cluster operations with minimal node management, VPC-native pod IPs and keyless GCP access.',
    compute: [
      ['container.googleapis.com', 'GKE Autopilot', 'Google manages nodes, OS patching and autoscaling; you pay per pod vCPU, memory and ephemeral storage.'],
      [null, 'VPC-native Alias IPs', 'Pods receive native VPC subnet ranges via secondary CIDR blocks so routing stays flat without NAT overlays.'],
      [null, 'GKE Gateway / Regional ALB', 'Exposes Kubernetes Services cleanly with managed health checks and TLS certificates.'],
    ],
    data: [
      ['artifactregistry.googleapis.com', 'Artifact Registry', 'Regional private OCI registry with built-in OS vulnerability scanning.'],
      ['secretmanager.googleapis.com', 'Secret Manager', 'Centralized versioned secrets synced or fetched at runtime instead of raw Kubernetes Secrets.'],
      ['servicenetworking.googleapis.com', 'Private Service Access', 'Connects pods privately to Cloud SQL, AlloyDB or Memorystore without traversing the public internet.'],
    ],
    guardrails: [
      ['roles/artifactregistry.reader', 'Pull-only image access', 'Node service accounts pull signed images without write permissions to registries.'],
      ['roles/secretmanager.secretAccessor', 'Workload Identity Federation', 'Binds Kubernetes ServiceAccounts directly to IAM without static JSON keys.'],
      ['roles/container.clusterAdmin', 'Administer clusters separately', 'Restrict cluster-admin roles to platform engineers rather than app deployers.'],
    ],
    watch: 'Oversizing secondary pod CIDR blocks is far easier than running out of pod IPs later: a /14 pod range prevents cluster exhaustion as workloads grow.',
    lessons: ['resource-hierarchy', 'vpc-subnets', 'gke-architecture', 'service-accounts'],
  },
  {
    id: 'global-ledger',
    tone: 'violet',
    title: 'Global Transactional Ledger',
    when: 'Global inventory, financial ledgers and multi-continent writes requiring strong ACID consistency.',
    goal: 'External consistency across continents without sharding application code by hand or losing transactions in a region outage.',
    compute: [
      ['spanner.googleapis.com', 'Cloud Spanner', 'Horizontally scalable relational database using Paxos consensus and TrueTime clocks.'],
      [null, 'Regional or multi-region config', 'Pick multi-region (e.g. nam-eur-asia1 or nam3) only when surviving whole-region failure justifies higher write latency.'],
      [null, 'Interleaved parent-child tables', 'Physically co-locates OrderItems beside parent Order rows to eliminate distributed cross-split joins.'],
    ],
    data: [
      [null, 'UUIDv4 or bit-reversed PKs', 'Never use monotonically increasing integer primary keys; hot-spotting pins all writes onto one split.'],
      ['cloudkms.googleapis.com', 'Customer-Managed Keys (CMEK)', 'Controls data encryption keys explicitly for regulated financial or healthcare ledgers.'],
      ['logging.googleapis.com', 'Data Access Audit Logs', 'Records who queried or mutated sensitive ledger tables.'],
    ],
    guardrails: [
      ['roles/spanner.databaseUser', 'Application read/write role', 'Grants DML/DQL access to databases without permission to resize or delete instances.'],
      ['roles/cloudkms.cryptoKeyEncrypterDecrypter', 'KMS service agent binding', 'Allows Spanner to wrap and unwrap keys under your control; revoking blocks reads.'],
      ['constraints/gcp.resourceLocations', 'Enforce legal residency', 'Constrains multi-region placement so regulated rows never cross forbidden borders.'],
    ],
    watch: 'Spanner is built for horizontal scale and global consistency, not cheap small-shop CRUD. For < 10 TB inside one region, Cloud SQL or AlloyDB costs far less and runs standard Postgres.',
    lessons: ['regions-zones', 'cloud-spanner', 'cloud-sql-alloydb', 'org-policies-kms'],
  },
  {
    id: 'event-workers',
    tone: 'green',
    title: 'Event-Driven Background Work',
    when: 'Order fulfillment, receipt emails, webhook fan-out and decoupled async pipelines.',
    goal: 'Keep user checkout fast by publishing events once, retrying failures cleanly and isolating poison messages.',
    compute: [
      ['pubsub.googleapis.com', 'Cloud Pub/Sub', 'Global at-least-once messaging bus: independent subscriptions fan out one event to many services.'],
      ['pubsub.ack-deadline', '10 s default ack window', 'Extend deadlines or tune to match slowest normal worker batch before messages redeliver.'],
      ['cloudtasks.googleapis.com', 'Cloud Tasks', 'Use instead of Pub/Sub when you need per-task delays, rate limits or targeted HTTP dispatch.'],
      ['workflows.googleapis.com', 'Cloud Workflows', 'Orchestrates multi-step order sagas with branching, retries and compensation steps.'],
    ],
    data: [
      ['pubsub.max-delivery-attempts', '5 retries → Dead-Letter Topic', 'Captures malformed poison pills safely instead of looping forever.'],
      ['pubsub.retention-duration', '7 days subscription retention', 'Allows replaying missed events via seek without storing forever.'],
      [null, 'Idempotent consumer handlers', 'Pub/Sub delivers at least once by default; store an event ID or upsert by business key.'],
    ],
    guardrails: [
      ['roles/pubsub.publisher', 'Producer publish-only role', 'Checkout publishes events without permission to pull or delete subscriptions.'],
      ['roles/pubsub.subscriber', 'Worker consume-only role', 'Fulfillment reads only its own subscription; Billing reads another independently.'],
      ['roles/cloudtasks.enqueuer', 'Scoped task creation', 'Separates task enqueueing permissions from worker execution roles.'],
    ],
    watch: 'Ordering keys preserve per-entity sequence within a region, but one blocked key pauses messages behind it. Always attach a Dead-Letter Topic when enabling ordering.',
    lessons: ['pubsub-basics', 'pubsub-reliability', 'tasks-workflows'],
  },
  {
    id: 'streaming-analytics',
    tone: 'teal',
    title: 'Real-Time Analytics & Warehouse',
    when: 'Clickstreams, BI dashboards, fraud windows and multi-terabyte SQL warehousing.',
    goal: 'Fresh analytical tables in seconds without managing Hadoop/Spark clusters or scanning full history on every query.',
    compute: [
      ['dataflow.googleapis.com', 'Dataflow (Apache Beam)', 'Serverless streaming & batch transforms with event-time watermarks, session windows and late-data handling.'],
      ['bigquery.googleapis.com', 'BigQuery', 'Separates Capacitor columnar storage from Dremel compute slots; Storage Write API streams rows straight in.'],
      ['aiplatform.googleapis.com', 'BigQuery ML & Vertex AI', 'Train SQL fraud models in place or serve real-time features and grounded Gemini inference via endpoints.'],
    ],
    data: [
      [null, 'Partition by DATE + cluster', 'Prunes scanned partitions and storage blocks; require partition filters on multi-terabyte tables.'],
      [null, 'Never run SELECT * blindly', 'On-demand pricing charges per byte scanned; pick only needed columns and set maximum-bytes-billed.'],
      ['storage.nearline.min-days', 'GCS tiered raw archive', 'Keep raw event archives in Cloud Storage lifecycle rules matching 30 / 90 / 365-day minimums.'],
    ],
    guardrails: [
      ['roles/bigquery.jobUser', 'Separate compute from data', 'Grants query job execution while bigquery.dataViewer or dataEditor controls dataset access.'],
      ['roles/bigquery.dataEditor', 'Pipeline sink writes', 'Scoped strictly to curated analytics datasets rather than the whole project.'],
      [null, 'VPC Service Controls perimeter', 'Blocks stolen credentials from copying BigQuery tables or GCS exports into an attacker’s external project.'],
    ],
    watch: 'A single unpartitioned SELECT * over years of logs can burn hundreds of dollars in seconds. Enforce dry-run checks and per-query byte caps in CI and BI tools.',
    lessons: ['bigquery-architecture', 'bigquery-modeling', 'dataflow-pipelines', 'vertex-ai-ml'],
  },
  {
    id: 'landing-zone',
    tone: 'amber',
    title: 'Secure Multi-Team Landing Zone',
    when: 'Scaling beyond one project across multiple engineering teams, dev/staging/prod environments and shared networks.',
    goal: 'Isolate blast radius per project while inheriting company guardrails, keyless CI/CD and centralized billing.',
    compute: [
      ['cloudresourcemanager.googleapis.com', 'Org → Folders → Projects', 'Anchor every project in an Organization, group by lifecycle/team folders, and isolate dev from prod.'],
      ['serviceusage.googleapis.com', 'Enable APIs explicitly', 'Service APIs start disabled per project; Terraform enables only what each team actually uses.'],
      ['roles/compute.xpnAdmin', 'Shared VPC Host & Service Projects', 'Network team owns central subnets and firewalls; app teams deploy Compute/Run/GKE into them safely.'],
    ],
    data: [
      ['cloudbuild.googleapis.com', 'Cloud Build + Cloud Deploy', 'Automates artifact digests and dev → staging → prod rollouts instead of laptop deploys.'],
      ['cloudbilling.googleapis.com', 'Central Billing + BigQuery Export', 'Tracks costs across projects using env and team labels.'],
      ['billingbudgets.googleapis.com', 'Budgets & Quotas together', 'Budgets alert via email/Pub/Sub only; tight non-prod quotas prevent runaway spend.'],
    ],
    guardrails: [
      ['constraints/iam.disableServiceAccountKeyCreation', 'Ban static JSON keys', 'Forces Workload Identity Federation for GitHub Actions and attached Service Accounts on GCP compute.'],
      ['constraints/compute.vmExternalIpAccess', 'No public VM IPs', 'Requires IAP (35.235.240.0/20) or load balancers for ingress and Cloud NAT for outbound internet access.'],
      ['constraints/iam.allowedPolicyMemberDomains', 'Domain-restricted IAM', 'Prevents granting IAM permissions to personal Gmail accounts outside your Workspace/Cloud Identity org.'],
    ],
    watch: 'Budgets notify: they never cap spend automatically. Never hook a budget alert to unlink billing on production projects; reserve auto-stop scripts for disposable sandboxes.',
    lessons: ['resource-hierarchy', 'apis-gcloud-billing', 'iam-basics', 'org-policies-kms', 'design-landing-zone'],
  },
];

export const MATRICES = {
  scopes: [
    ['Zonal', 'Compute Engine VM, Zonal Persistent Disk', '1 building (power, cooling, network)', 'Fast local SSD/disk; goes offline if that zone fails.'],
    ['Regional', 'VPC Subnet, Cloud Run, Regional Cloud SQL, Regional MIG', '3+ zones in one metro (< 2 ms apart)', 'Survives a zone outage; pays cross-zone egress and sync hops.'],
    ['Multi-regional', 'Cloud Storage (EU/US), BigQuery (EU/US), Multi-region Spanner', 'Continent-wide (several regions)', 'Survives a full region failure; higher write latency and residency care.'],
    ['Global', 'VPC Network, Global External ALB, IAM, Cloud DNS, Pub/Sub API', 'Google global edge & control plane', 'One Anycast IP and one private VPC worldwide without manual peering.'],
  ],
  compute: [
    ['Stateless HTTP / webhook / microservice', 'Cloud Run Services', 'Scales 0 → N in seconds; no node patching; set min-instances=1 to avoid cold starts.'],
    ['Scheduled or finite batch container', 'Cloud Run Jobs / Batch', 'Runs to completion and exits; no HTTP server needed.'],
    ['Many microservices, sidecars, custom scheduling', 'GKE Autopilot', 'Kubernetes API without managing VMs or node pools; pay per pod request.'],
    ['Custom kernels, GPUs or legacy stateful daemons', 'Compute Engine (Regional MIG)', 'Full OS control; pair Instance Templates with autohealing and Spot VMs.'],
  ],
  databases: [
    ['Transactional relational (≤ ~10–64 TB, one region)', 'Cloud SQL or AlloyDB', 'Standard Postgres/MySQL; pick AlloyDB for heavy analytical + OLTP Postgres.'],
    ['Global ACID relational (> 10 TB or multi-region writes)', 'Cloud Spanner', 'TrueTime + Paxos external consistency; avoid monotonic integer primary keys.'],
    ['Mobile/web document sync & real-time listeners', 'Firestore', 'Serverless document store with offline sync and IAM/security rules.'],
    ['Sub-millisecond cache, counters, sessions', 'Memorystore (Redis / Valkey)', 'In-memory store inside your VPC; pair with Cloud SQL or Spanner.'],
    ['200k+ ops/s time-series / IoT / wide-column', 'Cloud Bigtable', 'Linear horizontal scaling; design row keys to spread writes across nodes.'],
  ],
};

// Verified names and defaults from gcp-reference.json: [key, scope, decides].
export const reference = [
  {
    title: 'Core Service APIs (*.googleapis.com)',
    rows: [
      ['serviceusage.googleapis.com', 'api', 'Enables or disables other APIs in a project (APIs start off).'],
      ['cloudresourcemanager.googleapis.com', 'api', 'Manages Organizations, Folders, Projects and IAM bindings.'],
      ['cloudbilling.googleapis.com', 'api', 'Links projects to Cloud Billing Accounts and exports usage.'],
      ['billingbudgets.googleapis.com', 'api', 'Sends spend notifications via email or Pub/Sub (no hard cap).'],
      ['cloudquotas.googleapis.com', 'api', 'Inspects and requests increases on adjustable project quotas.'],
      ['run.googleapis.com', 'api', 'Deploys serverless Cloud Run services and jobs.'],
      ['sqladmin.googleapis.com', 'api', 'Creates and manages Cloud SQL database instances.'],
      ['pubsub.googleapis.com', 'api', 'Publishes and consumes asynchronous Pub/Sub messages.'],
      ['bigquery.googleapis.com', 'api', 'Runs columnar warehousing queries and Storage Write streams.'],
    ],
  },
  {
    title: 'IAM Roles & Org Constraints',
    rows: [
      ['roles/browser', 'iam', 'Reads Org/Folder/Project tree without reading workload data.'],
      ['roles/resourcemanager.projectCreator', 'iam', 'Creates new projects inside a folder or organization.'],
      ['roles/serviceusage.serviceUsageAdmin', 'iam', 'Enables and disables *.googleapis.com APIs on a project.'],
      ['roles/billing.user', 'iam', 'Links projects to a billing account without full billing admin.'],
      ['roles/iam.serviceAccountTokenCreator', 'iam', 'Mints short-lived OAuth2/OIDC tokens via impersonation.'],
      ['roles/compute.networkAdmin', 'iam', 'Manages VPCs, subnets and routes (pair with Shared VPC admin).'],
      ['constraints/iam.disableServiceAccountKeyCreation', 'org-policy', 'Blocks downloading long-lived service account JSON keys.'],
      ['constraints/gcp.resourceLocations', 'org-policy', 'Restricts regions/multi-regions for data residency compliance.'],
      ['constraints/storage.uniformBucketLevelAccess', 'org-policy', 'Disables legacy GCS ACLs so IAM governs every bucket uniformly.'],
    ],
  },
  {
    title: 'Runtime, Network & Storage Defaults',
    rows: [
      ['cloud-run.concurrency', 'run', 'Default concurrent requests per Cloud Run container instance.'],
      ['cloud-run.timeout', 'run', 'Default HTTP request timeout (configurable up to 3600 s).'],
      ['cloud-run.min-instances', 'run', 'Scales to zero when idle unless set > 0 for warm starts.'],
      ['vpc-firewall.priority-range', 'vpc', 'Lower number wins; explicit rules default to priority 1000.'],
      ['lb-health-check.cidrs', 'vpc', 'Required firewall source ranges for Google LB health probes.'],
      ['iap.cidr', 'vpc', 'Identity-Aware Proxy range for SSH/RDP without public IPs.'],
      ['metadata-server.ip', 'compute', 'VM link-local endpoint minting instance identity & tokens.'],
      ['storage.nearline.min-days', 'storage', 'Minimum billing duration (early delete pays remaining days).'],
      ['storage.coldline.min-days', 'storage', 'Minimum billing duration for quarterly archive access.'],
      ['storage.archive.min-days', 'storage', 'Minimum billing duration for long-term cold compliance.'],
      ['pubsub.ack-deadline', 'pubsub', 'Default ack wait before Pub/Sub redelivers unacked messages.'],
      ['pubsub.max-delivery-attempts', 'pubsub', 'Default delivery ceiling before routing to a Dead-Letter Topic.'],
    ],
  },
];

const LAB = [
  ['Start local GCP emulators (no cloud billing)', 'docker compose -f content/gcp/lab/docker-compose.yml up -d'],
  ['Refresh ground-truth JSON from local gcloud SDK', 'node content/gcp/facts/dump-facts.mjs'],
  ['Verify every API, role & constraint in lessons', 'npm run facts -- gcp'],
  ['Target the local Pub/Sub emulator (port 18085)', 'export PUBSUB_EMULATOR_HOST=127.0.0.1:18085'],
  ['Target local Firestore / Spanner / GCS emulators', 'export FIRESTORE_EMULATOR_HOST=127.0.0.1:18080 SPANNER_EMULATOR_HOST=127.0.0.1:19010 STORAGE_EMULATOR_HOST=http://127.0.0.1:14443'],
  ['Stop and remove emulator containers', 'docker compose -f content/gcp/lab/docker-compose.yml down'],
];

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function settingRow(names, [key, value, why]) {
  if (!key) return `<li class="set set--advice"><div class="set__head"><b>${esc(value)}</b></div><p>${esc(why)}</p></li>`;
  const entry = names?.[key];
  const badge = entry?.default ? `<span class="set__def" title="Verified default / behavior">${esc(entry.default)}</span>` : '';
  return `<li class="set"><div class="set__head"><code>${esc(key)}</code><span class="set__eq">→</span><b>${esc(value)}</b>${badge}</div><p>${esc(why)}</p></li>`;
}

const column = (names, title, rows) =>
  `<section class="uc__col"><h3>${esc(title)}</h3><ul>${rows.map((r) => settingRow(names, r)).join('')}</ul></section>`;

export async function render(host, ctx) {
  const findLesson = (id) => ctx.lessons.find((l) => l.id === id);
  host.innerHTML = '<section class="hero"><div class="eyebrow">Cheatsheet</div><h1>GCP architectures by use case</h1><p>Loading verified GCP reference data…</p></section>';
  let names = null;
  let version = 'Google Cloud (2026)';
  try {
    const data = await (await (ctx.fetch ?? fetch)(FACTS)).json();
    names = data.names;
    version = data.version ?? version;
  } catch {}

  const lessonPill = (id) => {
    const l = findLesson(id);
    if (!l) return '';
    return l.planned
      ? `<span class="tag" title="Planned lesson">${esc(l.title)} · soon</span>`
      : `<a href="#/gcp/${esc(id)}/1">${esc(l.title)}</a>`;
  };

  host.innerHTML = `
    <section class="hero cheat__hero">
      <div class="eyebrow">Cheatsheet</div>
      <h1>Google Cloud architectures by use case</h1>
      <p>Pick the card matching your workload. Each one pairs compute, data and IAM/Org Policy guardrails with verified defaults (${esc(version)}).</p>
      <nav class="cheat__toc">${useCases.map((u) => `<a class="chapter tone-${u.tone}" href="#/gcp/cheatsheet/${u.id}">${esc(u.title)}</a>`).join('')}<button class="tool cheat__print" type="button" onclick="print()">Print</button></nav>
      ${names ? '' : '<p class="cheat__warn">The ground-truth JSON could not be loaded, so verified badges are hidden.</p>'}
    </section>

    ${useCases
      .map(
        (u) => `
      <article class="card uc" id="cheatsheet-${u.id}">
        <header class="uc__head">
          <span class="uc__mark tone-${u.tone}"></span>
          <div><h2>${esc(u.title)}</h2><p class="uc__when">${esc(u.when)}</p></div>
        </header>
        <p class="uc__goal"><b>Goal.</b> ${esc(u.goal)}</p>
        <div class="uc__cols">
          ${column(names, 'Compute & Edge', u.compute)}
          ${column(names, 'Data & Async', u.data)}
          ${column(names, 'Identity & Guardrails', u.guardrails)}
        </div>
        <p class="uc__watch"><b>Watch out.</b> ${esc(u.watch)}</p>
        <p class="uc__lessons"><span class="eyebrow">Lessons</span>${u.lessons.map(lessonPill).join('')}</p>
      </article>`,
      )
      .join('')}

    <section class="cheat__section">
      <h2>Decision matrices</h2>
      <p class="cheat__lead">Quick reference for choosing resource scopes, compute runtimes and managed databases without over-engineering.</p>
      <div class="card cheat__table" style="margin-bottom: 14px;">
        <figcaption>Resource scope matrix</figcaption>
        <table>
          <thead><tr><th>Scope</th><th>Examples</th><th>Failure domain</th><th>Trade-off</th></tr></thead>
          <tbody>${MATRICES.scopes.map(([a, b, c, d]) => `<tr><td><b>${esc(a)}</b></td><td>${esc(b)}</td><td>${esc(c)}</td><td>${esc(d)}</td></tr>`).join('')}</tbody>
        </table>
      </div>
      <div class="cheat__grid2">
        <figure class="card cheat__table">
          <figcaption>Compute picker</figcaption>
          <table>
            <thead><tr><th>Workload shape</th><th>Pick</th><th>Why</th></tr></thead>
            <tbody>${MATRICES.compute.map(([a, b, c]) => `<tr><td>${esc(a)}</td><td><b>${esc(b)}</b></td><td>${esc(c)}</td></tr>`).join('')}</tbody>
          </table>
        </figure>
        <figure class="card cheat__table">
          <figcaption>Database picker</figcaption>
          <table>
            <thead><tr><th>Access pattern</th><th>Pick</th><th>Why</th></tr></thead>
            <tbody>${MATRICES.databases.map(([a, b, c]) => `<tr><td>${esc(a)}</td><td><b>${esc(b)}</b></td><td>${esc(c)}</td></tr>`).join('')}</tbody>
          </table>
        </figure>
      </div>
    </section>

    <section class="cheat__section">
      <h2>Verified APIs, roles and defaults</h2>
      <p class="cheat__lead">${esc(version)}. Every API endpoint, IAM role, Org Policy constraint and service default below is checked against <code>content/gcp/facts/gcp-reference.json</code>.</p>
      <div class="cheat__grid2">
        ${reference
          .map(
            (group) => `<div class="card cheat__table cheat__ref"><table>
              <thead><tr><th>${esc(group.title)}</th><th>Default / Scope</th><th>Purpose</th></tr></thead>
              <tbody>${group.rows.map(([name, , what]) => `<tr><td><code>${esc(name)}</code></td><td class="cheat__def">${esc(names?.[name]?.default ?? 'verified')}</td><td>${esc(what)}</td></tr>`).join('')}</tbody>
            </table></div>`,
          )
          .join('')}
      </div>
    </section>

    <section class="cheat__section">
      <h2>Try it locally</h2>
      <p class="cheat__lead">Practice Pub/Sub fan-out, Firestore, Spanner interleaved tables, Bigtable and Cloud Storage semantics locally with zero cloud billing using <code>content/gcp/lab/</code>.</p>
      <div class="card cheat__lab">${LAB.map(([what, cmd]) => `<div><span>${esc(what)}</span><pre>${esc(cmd)}</pre></div>`).join('')}</div>
    </section>`;
}

/** Entries for the search box: the page, and one per architecture card. */
export function search() {
  return [
    { title: 'Cheatsheet: GCP architectures & defaults', text: 'gcp cheatsheet architectures compute database storage roles apis constraints defaults' },
    ...useCases.map((u) => ({
      title: u.title,
      text: `${u.title} ${u.when} ${[...u.compute, ...u.data, ...u.guardrails].map((r) => `${r[0] ?? ''} ${r[1]}`).join(' ')}`,
      anchor: u.id,
    })),
  ];
}

/**
 * Names this page shows, for `npm run facts -- gcp`. Every API, role, constraint and default
 * must exist in `content/gcp/facts/gcp-reference.json`, and every lesson link must name a lesson.
 */
export function factNames({ truth, lessons }) {
  const out = [];
  const check = (name, expectedScope, where) => {
    const entry = truth[name];
    if (!entry) out.push([name, where]);
    else if (expectedScope && entry.scope !== expectedScope) out.push([`${name} (expected ${expectedScope}, got ${entry.scope})`, where]);
    else out.push([name, where]);
  };
  for (const u of useCases) {
    for (const col of ['compute', 'data', 'guardrails']) {
      for (const [name, , , scope] of u[col]) if (name) check(name, scope ?? null, u.id);
    }
    for (const id of u.lessons) if (!lessons.some((l) => l.id === id)) out.push([`lesson ${id}`, u.id]);
  }
  for (const group of reference) for (const [name, scope] of group.rows) check(name, scope, 'reference');
  return out;
}
