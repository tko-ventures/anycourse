# Review notes: `gcp/choosing-compute`

First pass, 2026-12-02. Reviewed against `docs/REVIEW.md`, `docs/AUTHORING.md`,
`docs/GROUND-TRUTH.md`, `content/gcp/subject.js`, `content/gcp/facts/gcp-reference.json`,
the review notes of `compute-engine` and `cloud-run`, and the state of `gke-architecture.js`
on the review date (its review was in progress). Evidence: local `gcloud 499.0.0` help
(read-only) and Google Cloud documentation fetched on the review date (list at the end).
Quoted doc phrases are as the fetch tool returned them; I did not compare them with the
pages character by character. Only `content/gcp/lessons/choosing-compute.js` and this file
were edited.

The lesson's structure (10 steps, one workload per step, the final ladder), node ids and
layout coordinates are unchanged. Most of the text, the quiz, the metric values and several
labels were rewritten, because the factual problems ran through all of them.

## 1. Factual errors fixed (`#step: before → after (evidence)`)

- **#4, #5, quiz, recap: "Cloud Run Jobs = short tasks, Cloud Batch = multi-day".** Duration
  alone does not separate them: a job task may run "up to 168 hours (7 days)"
  (`run/docs/configuring/task-timeout`). What a 36-hour multi-node GPU job actually hits:
  "For tasks using GPUs, the maximum available timeout is 12 hours (preview)" (same page);
  "You can configure one GPU per Cloud Run instance" (`run/docs/configuring/jobs/gpu`);
  tasks are "multiple, independent tasks" (`run/docs/create-jobs`), so they cannot form an
  MPI cluster. → #5 gives those three reasons. Quiz Q3's tempting wrong option is now "a
  Cloud Run job with a GPU per task and `--task-timeout` raised to 36 h".
- **#5: the invoice job had no task timeout** (raised by the `cloud-run` review). A
  45-minute task needs `--task-timeout=60m`; the default is 10 minutes. → #5 says the export
  "already runs as a Cloud Run Job with `--task-timeout=60m`". 45 × 60 = 2700 s.
- **Product name "Cloud Batch" → "Batch".** The docs and `gcloud batch --help` call the
  product Batch ("manage Batch resources"); "cloudbatch" appears only in the service agent's
  name. The term is defined in #5 as "Batch (`batch.googleapis.com`, often written Cloud
  Batch)"; summary, goals, labels, quiz and recap follow. The cheatsheet and the
  `gke-architecture` `next` callout already say "Batch".
- **#5: "single-container tasks" on Cloud Run Jobs.** Not a limit worth teaching (Cloud Run
  runs sidecars) → "a container that exits; no VMs to manage".
- **#5 what Batch does.** "queue work onto managed ephemeral Compute Engine and Spot VMs" →
  "runs a job on Compute Engine VMs that it creates for the job and deletes afterwards. You
  choose machine types, GPUs and Spot VMs" ("each Batch job runs on a regional managed
  instance group (MIG)"; "Batch automatically creates and deletes the resources…";
  "a runnable … an executable script or container"; MPI: "interdependent tasks that
  communicate with each other across different VMs"; `gcloud batch jobs submit --help`:
  `--provisioning-model=SPOT`, `--network`, `--subnetwork`). The callout ("zero scheduler
  fee") was right ("There is no additional cost for using Batch") and now adds that Spot
  suits only jobs that can restart: a 36-hour run on preemptible VMs was offered with no
  caveat.
- **#3: "scales 0 -> 1000+ instances".** The default is 100: "By default, Cloud Run sets 100
  instances for each revision" (`run/docs/configuring/max-instances`); the ceiling depends on
  regional quota. → "0 → 100 instances by default (max-instances)".
- **#3: "bill per active request-second (or warm min-instances)".** → "With request-based
  billing, idle time costs nothing" ("instances are only charged when they process requests,
  when they start, and when they shut down", `run/docs/configuring/billing-settings`).
- **#4: Cloud Run drawn as `state: 'down'` in red.** The service is not down; the request
  times out. → normal blue box, sub `request ≤ 3600 s`, red tag `504 after 1 h`; the link
  stays `fail`. Body gives the sum: 36 h = 129,600 s against 3,600 s, then HTTP `504` (as
  settled in the `cloud-run` review).
- **#6: "sidecar meshes" as a reason to leave Cloud Run.** Cloud Run runs sidecars: "one
  ingress container and optionally one or more sidecar containers"
  (`run/docs/container-contract`). What needs a cluster is the Kubernetes API (Helm charts,
  custom resources). → body, panel and a new callout say so. "DaemonSets, StatefulSets &
  custom CRDs" (three undefined terms) removed from the panel.
- **#7, quiz, recap: "GKE Standard for specialized GPUs / pinned GPU topologies / local NVMe
  RAIDs".** Autopilot runs GPU pods and Local SSDs: the Autopilot/Standard comparison lists
  "Hardware accelerators (GPUs and TPUs)" and "Local SSDs" as optional in both modes, and the
  Autopilot overview says "Request GPUs in a ComputeClass or in your workload manifest". What
  Autopilot refuses is node access: "Autopilot blocks privileged containers by default", "No
  `hostNetwork`", "Autopilot blocks SSH access to nodes", node OS limited to
  Container-Optimized OS (`autopilot-security`, feature comparison). → the step's fifth
  workload is now a `Network Probe` that must run privileged on the host network; the text
  says "GPUs are no reason to leave". New quiz Q4 asks exactly this.
- **#7: "best default for 90% of Kubernetes fleets".** No source for the number. → "Google’s
  recommended mode" ("Autopilot clusters are the recommended way to use GKE").
- **#7: "self-managed node pools", Standard = you patch nodes.** "Node auto-repair and node
  auto-upgrade are defaults" in Standard too (feature comparison). → box says "you manage
  node pools"; the callout says what you really take on: sizing and idle capacity ("In
  Standard, you pay for node capacity regardless of whether Pods use the resources").
- **#8: "hardware-bound … stateful local service" placed in a MIG.** A MIG recreates VMs from
  the template (as `compute-engine` teaches), so a stateful, hardware-bound daemon would not
  survive it. → the daemon "ships as a VM image and loads its kernel module at boot"; state
  and "hardware-bound" are gone, also from #1's panel and the recap ("legacy stateful
  daemons"). "an Instance Template inside a … MIG" → "Name the image in an instance template
  and let a regional MIG keep two VMs running in different zones".
- **#8 why not a container.** Now stated with evidence: "Cloud Run doesn't support privileged
  containers. There is no Cloud Run equivalent to Docker's `--privileged` mode"
  (`container-contract`), and Autopilot blocks privileged containers. "BYOL licenses"
  (undefined, and usually a sole-tenant topic) removed.
- **#2: one box "all-VMs OR serverless-only" with four unlabelled outcomes, two of them red
  cost links with `denied` packets.** The picture mixed two scenarios, and red is for failure
  only. → each link names its scenario (`on VMs: idle cost`, `on Cloud Run: timeout`,
  `on VMs: ops toil`, `on Cloud Run: no module`); cost links are amber with `txn` packets
  (legend "runs, but costly"); only the two real failures are `fail`. Legend entry `denied`
  removed.
- **#2 metric "Best-fit runtime: over-engineered"**, #1 "4 shapes / unmapped / mixed",
  #4 "Host control: HTTP cap hit": values that did not answer their label. → see section 2.
- **#9: "trades lower idle cost and zero ops overhead for deeper … control"**; panel
  "Serverless first: Cloud Run / Batch". Batch runs VMs and is not the top of the ladder. →
  the ladder is defined (how much of the machine Google runs), with top and bottom named.

Checked and left: `run.googleapis.com`, `batch.googleapis.com`, `container.googleapis.com`,
`compute.googleapis.com` (facts file); request timeout maximum 3600 s; Autopilot pod-based
billing ("Pod-based billing model" for general-purpose pods); the `next` pointer
(`Cloud Storage: Buckets, Classes & Lifecycle`, lesson 16 in `subject.js`).

## 2. Learnability edits

- Step 1 listed three different sets of "dimensions" (body, callout, panel). Now one set of
  four questions in all three, and the four workloads are described in plain words.
- Terms defined where first used: kernel module (#1), Cloud Run service (#3, was a bare
  label), MPI (#4), Batch (#5), Helm and sidecar (#6), Kubernetes portability (#6, now a
  definition), privileged container (#7, in passing), compute abstraction (#9). Removed
  undefined jargon: HPC, OCI, CRDs, DaemonSets, StatefulSets, BYOL, NVMe RAID.
- Every title says what happens. Bodies 50–72 words (recap 79), no sentence over 25 words.
- Metric values now answer their labels and fit one row at 1440×900 (long values wrapped the
  chips onto a second row and shrank the diagram). #1 shows dashes: nothing is chosen yet.
- Link labels in #9/#10 name the deciding requirement (`HTTP requests`, `runs and exits`,
  `Kubernetes API`, `needs the kernel`). The scene of #9 and #10 is one helper
  (`ladderScene`) so they cannot drift apart.
- `changes` lists shortened; ASCII `->` replaced with `→`. A removed node that returns later
  keeps its full label in the `−` line (the `continuity` check asks for it).
- Recap shortened so the quiz header shows at 1440×900.

## 3. Quiz changes

Five questions, one per goal, all rewritten. Old distractors were jokes or strawmen ("rewrite
legacy C binaries into Go containers at boot", "one static e2-micro instance", "Instance
Templates stitched together manually"), and old Q3's wrong option named a "default 300 s …
cap".

- Q1 (goal 1): all four workloads on VMs: what goes wrong? Tests the direction of the
  mismatch. 70/76/77, answer 1.
- Q2 (goal 2): the webhook endpoint; distractors are Autopilot "billed only while requests
  arrive" and a MIG whose autohealing "removes the VMs". 79/76/79, answer 0.
- Q3 (goal 3): 36-hour MPI job; distractors are a service at 3600 s and a GPU job with a
  36-hour task timeout. 73/69/77, answer 2.
- Q4 (goal 4): which requirement forces Standard; distractors are a GPU pod and a Helm chart
  with sidecars. 63/67/63, answer 0.
- Q5 (goal 5): why the daemon cannot move to Cloud Run. 75/76/70, answer 1.

## 4. Verification

- `npm run validate -- gcp/choosing-compute`: 10 steps, 0 errors, 0 warnings.
- `npm run content -- gcp/choosing-compute --all`: 0 likely mistakes, 0 to review. No
  `checks.ignore`.
- `npm run facts -- gcp`: 0 names not in `gcp-reference.json`.
- `node -e`: 36 × 3600 = 129,600; 129,600 / 3,600 = 36; 45 × 60 = 2,700 < 3,600; 12 < 36 < 168.
- Screenshots of all 10 steps at 1440×900 before and after, and #2 and #9 at 390×844,
  written outside the repo with `--out`; nothing left in `shots/`.

## 5. Open doubts

- **12-hour GPU task limit** is a preview limit read on 2026-12-02 and will move. The lesson
  marks it "(in preview, 2026)"; the one-GPU and independent-tasks reasons do not depend on
  it.
- **"Cloud Run cannot form an MPI cluster"** rests on tasks being documented as independent;
  I found no sentence that says MPI is unsupported.
- **Spot VMs for a 36-hour MPI run**: the lesson only says Spot suits jobs that can restart.
  Whether this pipeline checkpoints is not said.
- **Kernel module on GKE Standard**: a privileged pod on a Standard node could load a module,
  so "needs a whole VM" is carried by "ships as a VM image", a scenario choice.
- **Autopilot cluster fee**: the pricing page did not render for the fetch tool; "pay per
  pod" follows the Autopilot overview and leaves the per-cluster management fee out.
- **#3 and #9 draw `Storefront HTTP → Cloud Run Service`** as "runs on", with request packets
  travelling through the workload box to the runtime. It is the lesson's convention
  (workload left, runtime right); a reader could take it for a network hop.
- **"What changed" is partly below the fold** at 1440×900 in most steps; the card scrolls.
- The scenario's `Network Probe` (#7) is new to the Nimbus Shop world; it replaces the
  `Pinned GPU Pool`, which did not need Standard.

## 6. Outside my files (not changed)

- `content/gcp/facts/gcp-reference.json`: worth adding `cloud-run.max-instances` (100 per
  revision), `cloud-run.task-timeout` (600 s default; 168 h maximum; 12 h with a GPU, preview)
  and a note on `batch.googleapis.com` that the product is named Batch.
- `content/gcp/lessons/when-not-gcp.js` line 339 (`Cloud Run -> GKE : sidecar mesh / custom
  K8s CRDs`) and `content/gcp/pages/cheatsheet.js` lines 39 and 168 give sidecars as a reason
  for GKE; Cloud Run runs sidecars. The Kubernetes API is the reason.
- `content/gcp/lessons/gke-architecture.js`: as of this review its panel reads "Standard:
  when you need node control or privileged pods", which agrees with #7 here. If any "special
  GPUs" wording survives its review, it contradicts this lesson and the docs.
- `notes/gcp/plan.md` lines 63 and 200 say "Cloud Batch" and list three metrics for this
  lesson; it has four.

## Sources

- https://docs.cloud.google.com/run/docs/configuring/task-timeout
- https://docs.cloud.google.com/run/docs/configuring/jobs/gpu
- https://docs.cloud.google.com/run/docs/create-jobs
- https://docs.cloud.google.com/run/docs/configuring/max-instances
- https://docs.cloud.google.com/run/docs/configuring/max-instances-limits
- https://docs.cloud.google.com/run/docs/configuring/billing-settings
- https://docs.cloud.google.com/run/docs/container-contract
- https://docs.cloud.google.com/batch/docs/get-started
- https://docs.cloud.google.com/batch/docs/create-run-job
- https://docs.cloud.google.com/kubernetes-engine/docs/concepts/autopilot-overview
- https://docs.cloud.google.com/kubernetes-engine/docs/concepts/autopilot-security
- https://docs.cloud.google.com/kubernetes-engine/docs/concepts/choose-cluster-mode
- https://docs.cloud.google.com/kubernetes-engine/docs/resources/autopilot-standard-feature-comparison
- `gcloud batch --help`, `gcloud batch jobs submit --help`, `gcloud run jobs create --help`,
  `gcloud run deploy --help`
