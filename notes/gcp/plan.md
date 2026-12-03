# Google Cloud Platform — Course Plan & Shared World

## Scope & Audience
- **Version scope:** Google Cloud (2026), verified against local `gcloud` CLI surfaces (`499.0.0`), the local emulator lab (`content/gcp/lab/`), and primary Google Cloud documentation (`cloud.google.com`).
- **Audience:** Engineers comfortable with web services, HTTP, Linux, containers, and SQL who want a rigorous, architectural mental model of how Google Cloud works in production.
- **Structure:** 9 modules, 35 lessons (9–12 steps each), 1 interactive Cheatsheet (`content/gcp/pages/cheatsheet.js`), auto-generated Glossary, ground-truth reference (`content/gcp/facts/`), and local emulator lab (`content/gcp/lab/`).

---

## One Shared World: Nimbus Shop

Every lesson follows **Nimbus Shop**, an online retailer growing from a 4-server rack into a multi-region global platform. Icons and tones stay consistent across lessons:

| Cast / Concept | Drawn as |
| --- | --- |
| Shoppers / Users | `icon: 'users'`, `tone: 'slate'` |
| Storefront (web / edge) | `icon: 'cart'`, `tone: 'orange'` |
| Checkout / Orders API | `icon: 'service'`, `tone: 'blue'` |
| Billing (payments & ledger) | `icon: 'card'`, `tone: 'green'` |
| Fulfillment / Async Workers | `icon: 'truck'`, `tone: 'teal'` |
| Analytics / BI | `icon: 'chart'`, `tone: 'violet'` |
| Databases (Cloud SQL, Spanner, Firestore) | `icon: 'db'`, `tone: 'violet'` |
| Object / Block Storage (GCS, Disks) | `icon: 'disk'` or `icon: 'box'`, `tone: 'teal'` |
| Networking & Edge (LB, CDN, VPC, NAT) | `icon: 'globe'` or `icon: 'split'`, `tone: 'blue'` |
| IAM, Keys, KMS, Armor, VPC-SC | `icon: 'shield'` / `icon: 'key'` / `icon: 'lock'`, `tone: 'amber'` |
| Logging, Monitoring, Billing Alerts | `icon: 'bell'`, `tone: 'pink'` |
| Org / Folder / Project / Region / Zone / VPC | `zone(...)` in `slate`, `blue`, or `amber` |
| Failure, Denial, Outage, Budget Breach | `tone: 'red'` / `state: 'down'` (failure only) |

---

## Module & Lesson Map (9 Modules · 35 Lessons)

### Module 01 · Foundations (`foundations` · `slate`)
1. `why-gcp` — **Why Google Cloud Exists**
   - *Why here:* Establishes the shift from fixed racks to elastic infrastructure, private global fiber, managed services, shared responsibility, and variable spend.
   - *Metrics:* Active servers (`servers`), Idle capacity (`idle`, %), US shopper RTT (`rtt`, ms), Orders dropped (`lost`).
2. `resource-hierarchy` — **Organizations, Folders & Projects**
   - *Why here:* Every GCP resource lives in a Project; explains why teams separate dev/prod into Projects, group them with Folders, anchor them in an Organization, and let policies inherit downward.
   - *Metrics:* Projects (`projects`), Blast radius (`blast`), Shared quota (`sharedQuota`), Policy points (`policyPts`).
3. `regions-zones` — **Regions, Zones & Global Services**
   - *Why here:* Teaches where resources actually live and fail — zonal vs regional vs multi-regional vs GCP’s distinctively global VPC, IAM, and Load Balancing scopes.
   - *Metrics:* Healthy zones (`zones`), Shop status (`status`), Shopper RTT (`rtt`, ms), Failure domain (`scope`).
4. `apis-gcloud-billing` — **APIs, Quotas & Billing**
   - *Why here:* Shows how Console, `gcloud`, and Terraform hit disabled-by-default service APIs, how project quotas act as safety rails, and why Budgets notify without capping spend.
   - *Metrics:* APIs enabled (`apis`), Quota used (`quota`, %), Monthly spend (`spend`, $), Spend guard (`billing`).

### Module 02 · Identity & Access (`iam` · `amber`)
5. `iam-basics` — **Principals, Roles & Policy Inheritance** *(Metrics: Permissions, Effective access, Risk)*
6. `service-accounts` — **Service Accounts & Keyless Auth** *(Metrics: Long-lived keys, Token TTL, Auth path)*
7. `org-policies-kms` — **Org Policies, Secrets & Cloud KMS** *(Metrics: Violations blocked, Secret version, Key control)*

### Module 03 · Networking (`networking` · `blue`)
8. `vpc-subnets` — **Global VPC & Regional Subnets** *(Metrics: Subnets, Free IPs, Network hops)*
9. `firewalls-nat` — **Firewalls, Routes & Cloud NAT** *(Metrics: Public IPs, Firewall verdict, Egress path)*
10. `load-balancing` — **Global Load Balancing & Cloud CDN** *(Metrics: Shopper RTT, Cache hit %, Healthy backends)*
11. `hybrid-networking` — **Shared VPC, Peering & Private Service Connect** *(Metrics: CIDR conflicts, Transitive?, Private hops)*

### Module 04 · Compute (`compute` · `orange`)
12. `compute-engine` — **Compute Engine, Disks & MIGs** *(Metrics: VMs up, CPU load, Cost/hr)*
13. `cloud-run` — **Cloud Run & Serverless Containers** *(Metrics: Instances, Cold start ms, Active reqs)*
14. `gke-architecture` — **GKE: Control Plane, Nodes & Autopilot** *(Metrics: Pods, Nodes, IP mode)*
15. `choosing-compute` — **Choosing Compute on GCP** *(Metrics: Ops effort, Idle cost, Best fit)*

### Module 05 · Storage & Databases (`storage` · `violet`)
16. `cloud-storage` — **Cloud Storage: Buckets, Classes & Lifecycle** *(Metrics: Storage $/TB, Retrieval fee, Min days)*
17. `cloud-sql-alloydb` — **Cloud SQL & AlloyDB** *(Metrics: Write RPO, Read QPS, Failover s)*
18. `firestore-bigtable` — **Firestore, Memorystore & Bigtable** *(Metrics: p99 latency, Write ops/s, Hot nodes)*
19. `cloud-spanner` — **Cloud Spanner: Global ACID** *(Metrics: Write region, Consistency, Split load)*

### Module 06 · Messaging & Events (`messaging` · `green`)
20. `pubsub-basics` — **Pub/Sub: Topics, Subscriptions & Fan-Out** *(Metrics: Unacked msgs, Subscribers, Checkout ms)*
21. `pubsub-reliability` — **Ordering, Retries & Dead Letters** *(Metrics: Redeliveries, DLQ depth, Blocked keys)*
22. `tasks-workflows` — **Cloud Tasks, Eventarc & Workflows** *(Metrics: Step state, Retries, Tool chosen)*

### Module 07 · Data & AI (`data` · `teal`)
23. `bigquery-architecture` — **BigQuery: Storage, Slots & Dremel** *(Metrics: Bytes scanned, Slots used, Query cost)*
24. `bigquery-modeling` — **Partitioning, Clustering & Cost Control** *(Metrics: GB scanned, Partitions read, Query $)*
25. `dataflow-pipelines` — **Dataflow: Batch & Streaming Pipelines** *(Metrics: Data freshness, Late records, Workers)*
26. `vertex-ai-ml` — **BigQuery ML & Vertex AI** *(Metrics: Inference ms, Grounded?, Quota used)*

### Module 08 · Operating on GCP (`operations` · `pink`)
27. `cicd-deploy` — **Cloud Build, Artifact Registry & Cloud Deploy** *(Metrics: Release stage, Prod canary %, Vulnerabilities)*
28. `observability` — **Cloud Logging, Monitoring & Trace** *(Metrics: p99 ms, Error budget, Log GB/day)*
29. `security-vpc-sc` — **Audit Logs, Cloud Armor & VPC Service Controls** *(Metrics: Blocked reqs, Exfil verdict, Audit trail)*
30. `finops-quotas` — **Cost Control, CUDs & Quotas** *(Metrics: Monthly $, Egress %, Quota headroom)*
31. `multi-region-dr` — **Multi-Region & Disaster Recovery** *(Metrics: RPO, RTO, Infra cost)*

### Module 09 · Whole Systems (`systems` · `red`)
32. `design-web-platform` — **Design a Global E-Commerce Platform** *(Metrics: Availability, Global p99, RPO)*
33. `design-analytics-pipeline` — **Design a Real-Time Analytics Pipeline** *(Metrics: Freshness s, Dropped msgs, Daily $)*
34. `design-landing-zone` — **Design a Multi-Team Landing Zone** *(Metrics: Teams isolated, Drift items, Keys = 0)*
35. `when-not-gcp` — **When Not to Over-Engineer on GCP** *(Metrics: Monthly $, Ops overhead, Best fit)*

---

## Module 01 — Step-by-Step Storyboards

### 01 · `why-gcp` (10 steps)
1. **Rack (`setup`):** Nimbus Shop runs on a 4-server on-prem rack in Frankfurt. Normal traffic uses ~30% capacity (70% idle).
2. **Sale spike (`problem`):** Black Friday traffic jumps 5×; the 4 servers saturate and drop orders while new hardware takes weeks to arrive.
3. **Elasticity (`solution`):** On Compute Engine / Cloud Run, Nimbus Shop adds servers in seconds (`4 → 12`), clearing the queue with 0 dropped orders.
4. **Scale down (`technique`):** After the sale, traffic drops and extra instances terminate (`12 → 3`). You pay per second only for active compute.
5. **Long haul (`problem`):** US shoppers traverse 12 public internet hops to Europe; round-trip latency sits around 150 ms.
6. **Edge fiber (`solution`):** Traffic enters Google’s nearest Point of Presence and rides Google’s private backbone fiber, cutting US RTT (`150 → 45 ms`) with regional backends.
7. **Managed ops (`technique`):** Instead of patching Postgres primaries and replicas by hand, Cloud SQL manages backups, OS patches, and failover.
8. **Shared split (`tradeoff`):** Shared responsibility boundary: Google secures physical hardware, network, and hypervisor; Nimbus Shop still owns IAM, firewall rules, app code, and data.
9. **Bill shock (`tradeoff`):** Elasticity works both ways: forgotten idle VMs, unattached disks, or cross-region egress keep charging on the meter.
10. **Recap (`recap`):** Five takeaways + pointer to `Organizations, Folders & Projects`.

### 02 · `resource-hierarchy` (10 steps)
1. **One bucket (`setup`):** Every GCP resource must live inside a **project**. Nimbus Shop starts with one project (`nimbus-all`) holding dev, staging, and prod.
2. **Quota collision (`problem`):** A dev load test burns through the project’s shared API quota, throttling production Checkout in the same project.
3. **Blast radius (`problem`):** A developer cleanup script meant for test buckets accidentally deletes production invoices (`prod-invoices`) in `nimbus-all`.
4. **Split projects (`solution`):** Split into `nimbus-prod`, `nimbus-dev`, and `nimbus-analytics`. Each project isolates IAM, APIs, quotas, and billing.
5. **Three IDs (`technique`):** Zoom into `nimbus-prod`: Project Name (mutable label), Project ID (globally unique, immutable slug), and Project Number (system numeric ID).
6. **Project sprawl (`problem`):** Three teams × three environments = 9 projects. Manually repeating security rules across all 9 drifts immediately.
7. **Folders (`solution`):** Group projects under **Folders** (`Production`, `Non-Prod`) so shared policies apply once to every environment inside.
8. **Organization (`solution`):** Anchor everything under one **Organization** root tied to Nimbus Shop’s domain, so projects stay owned by the company, not personal accounts.
9. **Inheritance (`technique`):** **Policy inheritance** flows strictly downward (Org → Folder → Project → Resource). Moving a project between folders swaps its inherited policies; moving resources across projects usually requires recreate or copy.
10. **Recap (`recap`):** Five takeaways + pointer to `Regions, Zones & Global Services`.

### 03 · `regions-zones` (10 steps)
1. **One zone (`setup`):** Nimbus Shop launches Checkout and Orders DB in one **zone** (`europe-west1-b`) inside Belgium (`europe-west1`).
2. **Zone outage (`problem`):** A zone isolates power, cooling, and network. When `europe-west1-b` loses power, both Checkout and DB go offline together.
3. **Multi-zone (`solution`):** Run Checkout across `europe-west1-b` and `europe-west1-c` with a regional DB standby. Under 2 ms inter-zone RTT keeps failover fast.
4. **Zone egress (`tradeoff`):** Cross-zone replication buys high availability inside a region, at the cost of cross-zone network egress fees and synchronous write hops.
5. **Region & distance (`problem`):** An entire region degrades, and US shoppers crossing the Atlantic still wait ~95 ms per request.
6. **Multi-region (`solution`):** Deploy a second region in `us-central1`. Nearby shoppers hit the closest region (~25 ms RTT); a regional outage shifts traffic elsewhere.
7. **Data locality (`tradeoff`):** Two regions mean replicating data across oceans (higher latency/egress) and respecting EU data-residency boundaries.
8. **Four scopes (`insight`):** Compare GCP’s four scopes side by side: **Zonal** (VM, Persistent Disk), **Regional** (subnet, Cloud Run, regional Cloud SQL), **Multi-regional** (GCS `EU`/`US`, BigQuery, Spanner), and **Global** (VPC network, Global External Load Balancer, IAM).
9. **Global edge (`technique`):** Unlike clouds where VPCs and load balancers stay strictly regional, GCP’s global VPC and single Anycast IP route users seamlessly across regions.
10. **Recap (`recap`):** Five takeaways + pointer to `APIs, Quotas & Billing`.

### 04 · `apis-gcloud-billing` (10 steps)
1. **Three clients (`setup`):** Console, `gcloud`, and Terraform are not separate backends: all three send REST/gRPC calls to Google Cloud APIs (`*.googleapis.com`).
2. **API disabled (`problem`):** Fresh project `nimbus-checkout-prod` rejects `gcloud run deploy`: `run.googleapis.com` is disabled by default.
3. **Service Usage (`solution`):** Enable only the APIs each project needs via `serviceusage.googleapis.com` (`run.googleapis.com`, `sqladmin.googleapis.com`). Disabled APIs shrink attack surface and stray bills.
4. **Quota wall (`problem`):** Flash sale scales Checkout until Cloud Run hits a regional request/instance quota (`429` / `QUOTA_EXCEEDED`).
5. **Quotas vs limits (`technique`):** **Quotas** are safety rails you can view and request increases on; **system limits** are hard architectural caps that cannot be raised.
6. **Billing account (`technique`):** Projects attach to a **Cloud Billing Account** (`cloudbilling.googleapis.com`) via billing subaccounts/exports, using resource **labels** (`env=prod`, `team=checkout`) to attribute spend.
7. **Budget overrun (`problem`):** A retry bug doubles usage overnight and crosses Nimbus Shop’s $500 monthly **budget** to $840 by morning.
8. **Notify only (`insight`):** **Budgets & Alerts** (`billingbudgets.googleapis.com`) send emails or Pub/Sub events at thresholds (50%, 90%, 100%) — they do **not** shut down resources or cap spending automatically.
9. **Real guardrails (`solution`):** Pair tight quotas (hard ceiling) with Pub/Sub budget notifications and careful automation — noting that automatically unlinking billing kills production too.
10. **Recap (`recap`):** Five takeaways + pointer to `Principals, Roles & Policy Inheritance`.

---

## Module 02 — Step-by-Step Storyboards

### 05 · `iam-basics` (10 steps)
1. **IAM triple (`setup`):** Billing analyst needs read access to `prod-invoices`. Introduce IAM binding (Principal + Role + Resource) checked by `iam.googleapis.com`.
2. **Basic role (`problem`):** Granting `roles/editor` at `nimbus-prod` gives broad modify access across Cloud SQL, Cloud Run, and buckets. Introduce basic roles (`roles/owner`, `roles/editor`, `roles/viewer`).
3. **Predefined (`solution`):** Switch to predefined role `roles/storage.objectViewer` bound only on `prod-invoices`, enforcing least privilege.
4. **Groups (`technique`):** Bind a Google Group (`billing-analysts@nimbus.shop`) instead of individual user emails so onboarding and offboarding stay synced automatically.
5. **Additive (`technique`):** Show Org → Folder (`Production`) → Project (`nimbus-prod`) → Bucket (`prod-invoices`). Allow policies inherit downward additively; ask learners to predict whether a bucket policy can revoke `roles/storage.objectAdmin` inherited from the folder.
6. **Stuck grant (`problem`):** Reveal: child allow policies cannot subtract parent grants. `prod-invoices` stays deletable because of the `Production` folder binding.
7. **IAM Deny (`solution`):** Attach an IAM Deny policy (administered via `roles/iam.denyAdmin`), evaluated before allow policies and inherited downward, explicitly blocking object deletion.
8. **Conditions (`technique`):** Add IAM Conditions to scope temporary or prefix-bounded grants (time expiry or `invoices/2026/` prefix).
9. **Custom (`tradeoff`):** Compare predefined roles against custom roles (exact minimal permissions vs maintenance burden as GCP adds new permissions).
10. **Recap (`recap`):** Five takeaways + pointer to `Service Accounts & Keyless Auth`.

### 06 · `service-accounts` (10 steps)
1. **Workload ID (`setup`):** Cloud Run Checkout must connect to Cloud SQL and read `prod-invoices` without a human login. Define service account (`checkout-sa`), both a principal and a resource.
2. **Default SA (`problem`):** Leaving workloads on the shared default compute service account with `roles/editor` gives one compromised helper access to every database and bucket.
3. **Dedicated (`solution`):** Split into dedicated service accounts (`checkout-sa` with `roles/cloudsql.client`, `fulfillment-sa` with `roles/pubsub.subscriber`). Deploying workloads with an attached identity requires `roles/iam.serviceAccountUser`.
4. **JSON key (`problem`):** An engineer exports a static JSON private key for CI and local testing; keys do not auto-expire and one committed key leaks permanent prod access.
5. **Metadata (`solution`):** Workloads running inside GCP call the link-local Metadata Server (`169.254.169.254`) with `Metadata-Flavor: Google` to fetch 1-hour (`3600 s`) OAuth 2.0 tokens with zero key files on disk.
6. **Impersonate (`technique`):** Laptop debugging uses service account impersonation via `iamcredentials.googleapis.com` (`roles/iam.serviceAccountTokenCreator`), logging both caller and service account.
7. **Federation (`solution`):** External CI (GitHub Actions) uses Workload Identity Federation: OIDC JWT → `sts.googleapis.com` → `iamcredentials.googleapis.com` (`roles/iam.workloadIdentityUser`) → 1-hour token without stored secrets.
8. **GKE pods (`technique`):** GKE Workload Identity Federation binds a Kubernetes ServiceAccount directly to a GCP service account (`roles/iam.workloadIdentityUser`), isolating pod permissions from node pools.
9. **Keyless ops (`tradeoff`):** Compare short-lived tokens (1 h window, repo/pod scoped, zero secret rotation) vs static keys (indefinite leak lifetime, manual rotation, reserved only for legacy external appliances).
10. **Recap (`recap`):** Five takeaways + pointer to `Org Policies, Secrets & Cloud KMS`.

### 07 · `org-policies-kms` (10 steps)
1. **IAM gap (`setup`):** Even least-privilege project admins can create JSON keys, attach public VM IPs, or pick US buckets; IAM controls who can call APIs, not allowed resource configurations.
2. **Org Policy (`solution`):** Enforce Organization Policies (`orgpolicy.googleapis.com`) down Org → Folder → Project: `constraints/iam.disableServiceAccountKeyCreation` and EU-only `constraints/gcp.resourceLocations` block non-compliant API creates immediately.
3. **Guardrails (`technique`):** Show core landing-zone constraints (`constraints/iam.allowedPolicyMemberDomains`, `constraints/compute.vmExternalIpAccess`, `constraints/storage.uniformBucketLevelAccess`), with narrow scoped exceptions when truly needed.
4. **Plain env (`problem`):** Checkout stores its payment key and DB password in container env vars committed in deployment manifests, exposing credentials in console views and logs.
5. **Secrets (`solution`):** Move credentials into Secret Manager (`secretmanager.googleapis.com`) with immutable versions (`v1`, `v2`) and per-secret `roles/secretmanager.secretAccessor`.
6. **Pin version (`tradeoff`):** Compare reading the floating `latest` alias vs pinning a specific version (`versions/2`): automatic pickup vs safe deploy rollouts and instant rollback.
7. **Envelope (`technique`):** Explain default Google-managed encryption at rest via envelope encryption: per-object Data Encryption Keys wrapped by Key Encryption Keys automatically.
8. **Cloud KMS (`solution`):** For regulated ledgers, manage Customer-Managed Encryption Keys (CMEK) in Cloud KMS (`cloudkms.googleapis.com`: Key Ring → Key → Key Version) and grant the service agent `roles/cloudkms.cryptoKeyEncrypterDecrypter`.
9. **Destroy key (`tradeoff`):** Predict-before-reveal: scheduling destruction on KMS key version `v1` blocks reads once disabled and causes permanent cryptographic loss after the soft-delete window (30-day default, configurable 24 h–120 d, enforced via `constraints/cloudkms.minimumDestroyScheduledDuration`).
10. **Recap (`recap`):** Five takeaways + pointer to `Global VPC & Regional Subnets`.

---

## Modules 03–09 — Curriculum Storyboard Summaries (28 Lessons)

- **Module 03 · Networking:**
  - `08 vpc-subnets`: Global VPC software routing across regional subnets, custom vs auto (`10.128.0.0/9`) CIDR collisions, non-overlapping in-place subnet expansion, secondary Alias IP ranges for pods/services, Private Google Access (`private.googleapis.com` `199.36.153.8/30` / `restricted.googleapis.com` `199.36.153.4/30`).
  - `09 firewalls-nat`: Stateful VPC firewall rules (priority `0–65535`, default `1000`, implied `65535` deny-ingress / allow-egress), service-account targets vs network tags, custom routes, LB health check probes (`130.211.0.0/22`, `35.191.0.0/16`), IAP TCP tunnels (`35.235.240.0/20`), Cloud NAT outbound SNAT without public VM IPs.
  - `10 load-balancing`: Regional LB vs Global External ALB single Anycast IP at Google PoPs, edge TLS termination, URL maps & NEGs, health-check failover across regions, Cloud CDN cache offloading, Cloud Armor WAF at the edge.
  - `11 hybrid-networking`: Multi-project Shared VPC (`roles/compute.xpnAdmin` Host + Service projects), non-transitive VPC Network Peering, Private Service Access (`servicenetworking.googleapis.com`), Private Service Connect endpoints across overlapping CIDRs, HA VPN & Cloud Interconnect + Cloud Router BGP.
- **Module 04 · Compute:**
  - `12 compute-engine`: Zonal VMs, Persistent Disk vs Hyperdisk decoupled IOPS/throughput, zonal vs synchronous regional PD replication, Instance Templates, Regional MIG autoscaling/autohealing, Spot VMs (60–91% savings vs 30 s preemption).
  - `13 cloud-run`: Stateless HTTP containers, concurrency default `80` (up to `1000`), timeout default `300 s` (up to `3600 s`), scale-to-zero `min-instances = 0` vs cold starts, revisions & canary traffic splits, Cloud Run Jobs, `roles/run.invoker`.
  - `14 gke-architecture`: Regional GKE HA control plane across 3 zones, VPC-native Alias IPs, Standard node pools vs Autopilot managed nodes & per-pod billing, HPA + autoscaling, GKE Gateway & Workload Identity.
  - `15 choosing-compute`: Mapping Nimbus Shop workloads across Cloud Run, Cloud Run Jobs / Cloud Batch (`batch.googleapis.com`), GKE Autopilot, and Compute Engine Regional MIGs by statefulness, ops effort, and idle cost.
- **Module 05 · Storage & Databases:**
  - `16 cloud-storage`: Globally unique buckets, flat object namespaces, regional/dual/multi-region placement, uniform bucket-level access, storage classes & minimums (Standard `0-day`, Nearline `30-day`, Coldline `90-day`, Archive `365-day`) with early-deletion/retrieval fees, Autoclass & Lifecycle, Signed URLs.
  - `17 cloud-sql-alloydb`: Managed Postgres/MySQL, zonal vs Regional HA standby failover, read replicas, Private IP + Auth Proxy (`roles/cloudsql.client`, `constraints/sql.restrictPublicIp`), AlloyDB (`alloydb.googleapis.com`) decoupled storage & columnar engine for mixed OLTP/BI.
  - `18 firestore-bigtable`: Serverless Firestore (`firestore.googleapis.com`) documents & real-time listeners, in-VPC Memorystore (`redis.googleapis.com`) sub-ms cache, Cloud Bigtable (`bigtableadmin.googleapis.com`) 100k+ ops/s wide-column store and salted/reversed row keys vs hot-spotting.
  - `19 cloud-spanner`: Horizontal Paxos splits, TrueTime external consistency, regional vs multi-region write quorum latency, interleaved parent-child tables, UUIDv4/bit-reversed PKs vs sequential hot-spots, when Cloud SQL suffices.
- **Module 06 · Messaging & Events:**
  - `20 pubsub-basics`: Decoupling Checkout from Billing/Fulfillment, global Pub/Sub Topics + independent Subscriptions fan-out vs competing consumers, pull vs push, at-least-once delivery, `10 s` ack deadline (`600 s` max), `7 days` retention.
  - `21 pubsub-reliability`: Duplicates & idempotency keys, ack expiry & exponential backoff retries, poison pills → Dead-Letter Topics (`5` default max attempts), regional ordering keys & head-of-line blocking, Seek replay by timestamp/snapshot.
  - `22 tasks-workflows`: Choosing Pub/Sub vs Cloud Tasks (`cloudtasks.googleapis.com` rate-limited/delayed HTTP queues) vs Eventarc (`eventarc.googleapis.com` CloudEvents triggers) vs Cloud Workflows (`workflows.googleapis.com` stateful multi-step sagas & compensations).
- **Module 07 · Data & AI:**
  - `23 bigquery-architecture`: Decoupled Capacitor columnar storage vs Dremel serverless slots, Storage Write API streaming ingestion, on-demand per-TiB scanned vs Editions autoscaling slots, `roles/bigquery.jobUser` vs `dataViewer`/`dataEditor`.
  - `24 bigquery-modeling`: Eliminating `SELECT *` bill shock via column projection, DATE partitioning + `require_partition_filter`, 4-column clustering, dry-run & `maximum_bytes_billed`, materialized views & BI Engine.
  - `25 dataflow-pipelines`: Apache Beam unified batch/stream DAGs on Dataflow (`dataflow.googleapis.com`), autoscaling workers, event-time vs processing-time, fixed/sliding/session windows, watermarks & allowed lateness, DLQ side outputs.
  - `26 vertex-ai-ml`: In-place BigQuery ML SQL models vs Vertex AI (`aiplatform.googleapis.com`) model registry, endpoints, Feature Store, and grounded RAG with Gemini embeddings & Vector Search.
- **Module 08 · Operating on GCP:**
  - `27 cicd-deploy`: Keyless Cloud Build (`cloudbuild.googleapis.com`), Artifact Registry (`artifactregistry.googleapis.com`) immutable SHA256 digests + vulnerability scanning, Cloud Deploy (`clouddeploy.googleapis.com`) staged promotion, canary splits, and fast rollbacks.
  - `28 observability`: Structured JSON logs, Cloud Logging sinks & exclusion filters, Cloud Monitoring golden signals & SLO error-budget burn alerts, Cloud Trace (`cloudtrace.googleapis.com`) latency spans.
  - `29 security-vpc-sc`: Audit Logs (Admin Activity always-on vs Data Access opt-in), Cloud Armor edge WAF, VPC Service Controls (`accesscontextmanager.googleapis.com`) perimeters preventing credential exfiltration, dry-run perimeter testing.
  - `30 finops-quotas`: Billing Export to BigQuery + `env`/`team` labels, pruning idle compute & cross-region egress with CDN/co-location, 1-yr/3-yr Spend vs Resource CUDs, proactive Cloud Quotas (`cloudquotas.googleapis.com`) headroom monitoring.
  - `31 multi-region-dr`: RPO vs RTO across Cold Backup, Pilot Light, Warm Standby, Active-Active (Global ALB + Spanner vs Cloud SQL async replicas), residency & split-brain caveats, failover game days.
- **Module 09 · Whole Systems:**
  - `32 design-web-platform`: Global e-commerce reference (Global ALB + Cloud Armor + CDN → Multi-region Cloud Run → Memorystore + Cloud SQL/Spanner + GCS → Pub/Sub + Observability).
  - `33 design-analytics-pipeline`: Real-time streaming analytics reference (Pub/Sub → Dataflow windows/DLQ → GCS cold lake + partitioned/clustered BigQuery → BigQuery ML + VPC-SC perimeter).
  - `34 design-landing-zone`: Multi-team landing zone reference (Org → Folders → Projects, Shared VPC + Cloud NAT + IAP `35.235.240.0/20`, WIF keyless CI/CD + Cloud Deploy, Org Policies, centralized Billing + Audit Logs).
  - `35 when-not-gcp`: When to keep GCP simple (Cloud SQL vs Spanner, Cloud Run vs GKE, BigQuery SQL vs Dataflow, Regional HA vs Active-Active, clean IAM before VPC-SC).
