# Review notes: `gcp/gke-architecture`

First pass, 2026-12-02. Reviewed against `docs/REVIEW.md`, `docs/AUTHORING.md`,
`docs/GROUND-TRUTH.md`, `content/gcp/subject.js`, `content/gcp/facts/gcp-reference.json`,
local `gcloud 499.0.0` help text (read-only) and the Google Cloud documentation pages listed
in section 6, fetched on the review date. Quoted phrases are as the fetch tool returned them;
I did not compare them with the pages character by character. Only
`content/gcp/lessons/gke-architecture.js` and this file were edited.

## 1. Factual errors fixed (`#step: before → after (evidence)`)

- **#1–#3, the zone outage kept every node and pod alive.** #2 said pods "in other zones keep
  serving" with `Worker nodes 3` and `Active pods 4`, while the control plane's zone was down.
  A zonal cluster's nodes always include the control plane's zone (`gcloud container clusters
  create --help`: "for zonal clusters, --node-locations must contain the cluster's primary
  zone"). → #1 now says the three nodes are in zones b, c and d. #2: the node in zone b goes
  down with the control plane, `Worker nodes 3 → 2`, `Active pods 4 → 3`, and the lost
  Fulfillment pod is not replaced because the controllers are part of the control plane.
  #3: `2 → 3` nodes, `3 → 6` pods. (types-of-clusters: "Workloads still run during a cluster
  upgrade or an outage of the zone where the control plane runs. However, the cluster, its
  nodes, and its workloads can't be configured until the control plane is available.")
- **#2 panel: "master upgrade"** → control plane (current GKE wording). Callout "brief API
  blackouts" → no duration claimed.
- **#3 "Deploy a Regional GKE cluster"** read as a setting change. → a zonal cluster cannot be
  turned into a regional one; Nimbus Shop creates a new cluster (types-of-clusters: "a zonal
  cluster can't become a regional cluster").
- **#3 diagram: `API Server b · active replica` and `APIs c + d · quorum standby`.** The
  replicas are not one active and two standby. → `Replica b · serves the API`,
  `Replicas c + d · serve the API too`. "zero API downtime" → "the remaining replicas keep the
  Kubernetes API answering" (regional-clusters: "If a single zone becomes unavailable, your
  control plane is not impacted"; "you can access your control plane even during upgrades").
  Tag `HA 3-zone API` sat on the Fulfillment pods → `1 pod per zone`. The admin flow was drawn
  as a "response" packet → `meta`.
- **#3 callout** now also says a zone outage still takes that zone's nodes (types-of-clusters,
  multi-zonal: "the workload is disrupted in that zone but remains available in other zones").
- **#4 "route cap hit!" with 3 nodes.** Nothing is hit at 3 nodes, and no default number is
  documented (VPC quotas page lists "Static routes per network" without a value). → the route
  table is amber, tag `1 static route per node`, and the text says the quota caps the node
  count, without a number. The flow into the route table was a `denied` packet → ordinary pod
  traffic; the `denied` legend entry is gone. Red stays on the path that really fails.
- **#4 "Pods cannot route natively across peered VPC networks" / "cannot expose pod IPs across
  VPC peering"** was absolute. → a peered network does not learn custom routes by default, and
  Orders DB's private IP sits behind a peering (Cloud SQL docs: "For connecting using private
  IP, the GKE cluster must be VPC-native"). Routes-based mechanics added (routes-based-cluster:
  "each node is allocated a /24 range of IP addresses for Pods").
- **#4/#5 "Switch to a VPC-native cluster".** The mode cannot be switched (routes-based-cluster:
  "You cannot migrate a routes-based cluster to a VPC-native cluster"). → #4 callout says the
  mode is fixed at creation; #5 says the cluster is built once more.
- **#5 "secondary Alias IP range", `Alias 10.40.0.5`, "Secondary Alias IPs", metric
  `VPC-native Alias`** repeated the conflation the `vpc-subnets` reviewer fixed. Checked:
  the range on the subnet is a *secondary range*; the node holds a slice of it as an *alias IP
  range* (alias-ips: "Pod IP addresses are taken from the cluster subnet's secondary IP address
  range for Pods"; "GKE allocates a /24 alias IP range (256 addresses) to each node"). → text,
  zone label, box subs, panel, metric value, quiz and recap now use the two terms that way,
  with a pointer back to Global VPC & Regional Subnets.
- **#5 panel "secondary range : 10.40.0.0/14 for pods & Services".** Pods and Services never
  share a range (alias-ips: "two secondary IP address ranges in cluster's subnet: one for Pods
  and another for Services"), and the Service range is GKE-managed by default (alias-ips: "GKE
  assigns IP addresses for Services from a GKE-managed range by default: 34.118.224.0/20";
  Autopilot 1.27+, Standard 1.29+). → panel and callout say so. Both points the `vpc-subnets`
  reviewer raised are confirmed.
- **#5 addresses disagreed with the shared world.** `10.10.0.0/20` and `10.40.0.0/14` (which
  would swallow the `10.41.0.0/20` Services range) → `eu-subnet` `10.10.0.0/22` and pods
  `10.40.0.0/16`, as `vpc-subnets` and `firewalls-nat` end. Node `10.10.0.2` (a fleet VM in
  `vpc-subnets`) → `10.10.1.2`. Callout "/14 … never runs out" → "at a /24 per node, a /16
  holds 256 nodes".
- **#6 title and text: "force manual patching", "manages OS upgrades", tag `manual patch`.**
  Standard nodes auto-upgrade and auto-repair by default (`--enable-autoupgrade`: "Enabled by
  default"; feature comparison: "Node auto-upgrade (release channels only)" is a Standard
  default). → the team owns pool sizing, maintenance windows, upgrade settings and hardening.
  Red tags on healthy nodes → amber.
- **#6–#8 numbers did not connect.** #6: "35% used" of three `e2-standard-4`; #7: a third
  service, Catalog Pods, appeared with no replica counts while `Active pods` stayed 6; #8:
  "Checkout Pods 6 → 14 replicas", although Checkout had 3 replicas and the other 3 pods were
  Fulfillment. → one example throughout: 3 Checkout pods at 0.75 vCPU / 1.5 GiB and 3
  Fulfillment pods at 0.25 vCPU / 0.5 GiB. #6: 1 of 4 vCPU requested per node, 3 of 12 in
  total, 75% idle. #7: the third box is `Billed Requests · 3 vCPU · 6 GiB`. #8: Checkout
  3 → 11 (the 8 pending pods of the quiz), total 6 → 14.
- **#7 "Autopilot enforces regional HA and VPC-native Alias IPs by default"** → Autopilot
  clusters are always regional and VPC-native (types-of-clusters: "Autopilot clusters are
  always regional"; feature comparison: VPC-native "Pre-configured"). "pays strictly" →
  per second for what running pods request (pricing page, via search: "charged in one-second
  increments for the CPU, memory, and ephemeral storage resources that your running Pods
  request"). Added that the bill follows requests, not usage.
- **#7 panel, recap and quiz: "Standard only for custom kernels or special GPUs".** Autopilot
  runs GPUs (feature comparison: "Hardware accelerators (GPUs and TPUs)" in both modes). →
  Standard when you need node control or privileged pods (choose-cluster-mode: Standard is
  "Ideal for workloads that require special privileges").
- **#8** the node autoscaler's flow was a "response" packet → `meta`. The callout now gives the
  reason requests matter (HPA's CPU target is a percentage of the request).
- **#9 "GKE Workload Identity"** → Workload Identity Federation for GKE, the current name.
  The lesson keeps the impersonation path (`roles/iam.workloadIdentityUser` on `checkout-sa`),
  which is what `service-accounts` #8 teaches, and the callout says Google's best practice is
  now to grant roles to the Kubernetes ServiceAccount's principal (workload-identity how-to:
  "Best practice: Use IAM principal identifiers"; the linking method is the "Alternative").
- **#9 "programs Google Cloud Load Balancing … to pod Alias IPs"** → a Gateway resource
  becomes an Application Load Balancer whose backends are NEGs listing pod IPs (gateway-api:
  "a corresponding load balancer is created"; container-native LB: NEGs "where the endpoints
  are the Pods' IP addresses"). Metric value `Gateway + Alias` → `LB to pod IPs`.
- **Metric label `Network mode`** held `Gateway + Alias` → label `Pod networking`.

Checked and left: `container.googleapis.com`; `roles/container.clusterAdmin` ("Provides access
to management of clusters", no Kubernetes object permissions) and `roles/container.developer`
("Provides access to Kubernetes API objects inside clusters", no `container.clusters.create`,
`.delete`, `.update`); zones b, c, d of `europe-west1`; three control plane replicas in three
zones; VPC-native as the default for new clusters; 1-hour tokens; next-lesson title.

## 2. Learnability edits

- #1 defines Kubernetes (one clause), pod, control plane, node and `kubectl`; none had a
  definition anywhere in the lesson. `node pool` is defined in #6, where it is first needed.
- #1 callout says what each role cannot do, instead of "altering cluster networking or IAM".
- #2 first sentence states the event; the diagram shows 2 of 3 nodes and 1 of 2 Fulfillment pods.
- #4 title no longer says "peering walls"; routes-based cluster is a defined term.
- #5 and #7 no longer open with an imperative ("Switch to", "Run the cluster").
- Goal 5 split in two (autoscaling at #8, Gateway and identity at #9); goals 2 and 3 reworded.
- Recap rewritten to the corrected facts, six short bullets, 109 words.
- `changes` lines rewritten wherever labels, counts or metric values changed.
- Layout: #2 `timeout` label moved off the ✕ (`labelAt: 0.3`); #7 zone widened so the three
  boxes do not nearly touch; #9 metric value shortened so the chips stay on one row.

## 3. Quiz changes

All four questions had one sensible option and two that nobody would pick ("Workload Identity
grants extra vCPUs", "Standard clusters cannot run more than one container"). Rewritten in the
lesson's scenario, with wrong options a half-informed reader holds:

- Q1 (goal 3): why VPC-native fixes the Orders DB path. Distractors: pods share the node IP;
  static routes are exported across the peering.
- Q2 (goal 4): what Autopilot bills for the 3-of-12-vCPU example. Distractors: still the
  nodes; measured usage.
- Q3 (goal 2): the zone b outage. Distractors: a regional cluster losing quorum with one of
  three replicas down; routes vanishing.
- Q4 (goal 5): order of HPA and cluster autoscaling. Distractors: nodes first on CPU; HPA
  changing requests (vertical scaling).
- New Q5 (goal 6): per-pod identity. Distractors: the node's service account; a mounted key.
- Answer positions 1, 2, 0, 1, 2. Option lengths 74/78/70, 64/63/68, 74/76/74, 74/76/76,
  71/69/65.

## 4. Verification

- `npm run validate -- gcp/gke-architecture`: 0 errors, 0 warnings.
- `npm run content -- gcp/gke-architecture --all`: 0 likely mistakes, 0 to review. No `checks.ignore`.
- `npm run facts -- gcp`: 0 names not in the ground truth. (One run in between failed on
  another reviewer's half-edited `cloud-storage.js`; it passed on the next run.)
- Numbers (`node -e`): pods 2+2=4, 2+1=3, 3+3=6, 11+3=14; requests 3×0.75+3×0.25=3 vCPU,
  3×1.5+3×0.5=6 GiB; per node (0.75+0.25)/4=25%; idle 1−3/12=75%; 2^(24−16)=256 nodes in a /16.
- Screenshots of all ten steps at 1440×900 and of #3 and #8 at 390×844, read and deleted.

## 5. Open doubts

- #2 "the lost pod is not replaced while the control plane is down" follows from where the
  controllers run and from the GKE sentence quoted above; it was not reproduced in a lab.
- #3 "three replicas, one per zone": the GKE regional-clusters page says "multiple replicas";
  the number three comes from the Architecture Center disaster-recovery guide (search result).
- #4 "a peered network does not learn custom routes by default" is VPC Network Peering
  behaviour I did not re-fetch today; the Cloud SQL sentence supports the consequence.
- #6–#7: the Autopilot price per vCPU and the cluster management fee are not mentioned. The
  pricing page did not load in the fetch tool, so the lesson makes no claim that Autopilot is
  cheaper, only that idle node capacity is not billed.
- #7: Standard clusters can now run Autopilot-mode workloads through ComputeClasses; the
  lesson keeps the two modes apart and does not say whether a cluster's mode can be changed.
- The story now rebuilds the cluster twice (zonal → regional, routes-based → VPC-native) and
  then moves to Autopilot. That is what the documentation requires, and the recap is silent on it.
- The pod sizes (0.75 vCPU / 1.5 GiB, 0.25 vCPU / 0.5 GiB) are illustrative; #6 says "in this
  example". Both are valid Autopilot requests with or without bursting.
- At 900 px height the callouts of #2, #3, #5 and #9 scroll inside the text card.

Outside my files (not changed):

- `choosing-compute` #8 ("Drop to GKE Standard only for specialized GPUs or node tuning",
  "pinned GPU topologies") gives GPUs as a reason for Standard; Autopilot supports GPUs.
- `service-accounts` #8 says "GKE Workload Identity" and shows only the impersonation method;
  the current name is Workload Identity Federation for GKE and direct grants are the best practice.
- `vpc-subnets` #7 shows a user-managed Services range; this lesson now states the
  GKE-managed default next to it. `regions-zones` still draws the subnets as `/20`.

## 6. Sources

- `gcloud container clusters create --help` (SDK 499.0.0): `--node-locations`, `--num-nodes`,
  `--enable-ip-alias`, `--enable-autoupgrade`, `--gateway-api`, `--workload-pool`.
- docs.cloud.google.com/kubernetes-engine/docs/concepts/types-of-clusters
- docs.cloud.google.com/kubernetes-engine/docs/concepts/regional-clusters
- docs.cloud.google.com/kubernetes-engine/docs/concepts/alias-ips
- docs.cloud.google.com/kubernetes-engine/docs/how-to/routes-based-cluster
- docs.cloud.google.com/kubernetes-engine/docs/resources/autopilot-standard-feature-comparison
- docs.cloud.google.com/kubernetes-engine/docs/concepts/choose-cluster-mode
- docs.cloud.google.com/kubernetes-engine/docs/concepts/autopilot-overview
- docs.cloud.google.com/kubernetes-engine/docs/concepts/autopilot-resource-requests
- docs.cloud.google.com/kubernetes-engine/docs/concepts/workload-identity and
  docs.cloud.google.com/kubernetes-engine/docs/how-to/workload-identity
- docs.cloud.google.com/kubernetes-engine/docs/concepts/gateway-api and
  docs.cloud.google.com/kubernetes-engine/docs/concepts/container-native-load-balancing
- docs.cloud.google.com/iam/docs/roles-permissions/container
- docs.cloud.google.com/sql/docs/postgres/connect-kubernetes-engine
- docs.cloud.google.com/vpc/docs/quota
- cloud.google.com/kubernetes-engine/pricing (search-result excerpt only)
