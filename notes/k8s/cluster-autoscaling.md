# Writer notes: `k8s/cluster-autoscaling`

The plan had 10 steps; this has 12. CA got a scale-down step (4) and a rigid-node-group problem step
(5, the 6-vCPU Pod that gets `NotTriggerScaleUp`) so Karpenter answers a concrete failure. Karpenter
consolidation got its own step (7). The plan's "45–90 s" boot time is gone: no primary source gave it.
The lesson says "minutes" and quotes the CA FAQ's "3–4 minutes on GCE", marked illustrative.
The plan's "util 95%" while Pods are Pending was wrong for a requests-based metric (Pending Pods book
nothing), so CPU requested stays at 88% in step 2.

Shared world: workers with 4 vCPU allocatable each (8 vCPU for Karpenter's node-6), all illustrative.
CPU requested = summed requests ÷ summed allocatable, computed with `node -e`:
10.5/12 = 87.5 → 88 · 16.5/20 = 82.5 → 83 · 12.5/16 = 78.1 → 78 · 18.5/24 = 77.1 → 77 ·
14.5/16 = 90.6 → 91 · 16.5/20 → 83 · 18.5/20 = 92.5 → 93. Which Checkout Pods the ReplicaSet removes on
scale-in (step 4) is illustrative.

## What was doc-checked only

Cluster Autoscaler and Karpenter need a cloud provider; neither was run. Every CA and Karpenter claim
below is from docs, CRDs or source, not a lab.

| Claim (step) | Evidence |
| --- | --- |
| CA scales up for unschedulable Pods, checks every 10 s (`--scan-interval`), simulates template nodes of node groups; not CPU usage; metric-based node autoscalers incompatible (3, quiz 1) | CA FAQ (kubernetes/autoscaler `cluster-autoscaler/FAQ.md` and kubernetes-sigs/cluster-autoscaler `pkg/FAQ.md`, both fetched 2026-12-04): “How does scale-up work?”, “Is Cluster Autoscaler compatible with CPU-usage-based node autoscalers? No.” |
| `TriggeredScaleUp` / `NotTriggerScaleUp` event reasons; text “pod didn't trigger scale-up (it wouldn't fit if a new node is added)” (3, 5) | CA FAQ events section and example output. The lesson avoids quoting the TriggeredScaleUp message (format varies by version) |
| Scale-down: requests (CPU and memory) below 50% of allocatable, `--scale-down-utilization-threshold` 0.5, `--scale-down-unneeded-time` 10m, `--scale-down-delay-after-add` 10m, non-empty nodes one at a time, evictions respect PDBs (4) | CA FAQ parameter table and “How does scale-down work?” |
| Blockers: local storage unless `safe-to-evict-local-volumes`, no controller, restrictive PDB, `safe-to-evict: "false"` (4, quiz 2) | CA FAQ “What types of pods can prevent CA from removing a node?” |
| Expanders random, most-pods, least-waste (default), price, priority, grpc; least-waste = least idle CPU after scale-up (5) | CA FAQ “What are Expanders?” and `expander` flag default `"least-waste"` |
| Separate node groups per zone (5) | CA FAQ, StatefulSet zone section: “use separate node groups per zone” |
| Failed scale-ups back off up to 30 minutes; quota (8) | CA FAQ “What happens in scale-up when I have no more quota…” |
| 3–4 minutes on GCE from request to schedulable (8) | CA FAQ “How fast is HPA when combined with CA?” (their experience; old, so marked illustrative) |
| Karpenter: no node groups, watches unschedulable Pods, evaluates requests, nodeSelectors, affinities, tolerations, spread (6) | karpenter.sh/docs (v1.15 latest) overview; kubernetes.io “Node Autoscaling” comparison (CA needs pre-configured groups, Karpenter auto-provisions) |
| `NodePool` `karpenter.sh/v1`; requirements keys `karpenter.sh/capacity-type`, `kubernetes.io/arch`, zone; `limits` (6) | karpenter.sh NodePools page; `kubernetes-sigs/karpenter` CRD `karpenter.sh_nodepools.yaml` (`name: v1`, served + storage); latest release v1.15.2 |
| NodeClaim maps one-to-one to a cloud instance and a Node; sized from Pending Pods (6) | karpenter.sh NodeClaims page |
| AWS and Azure Karpenter providers; Karpenter is a library cloud providers build on (6) | kubernetes.io Node Autoscaling “Implementation comparison” |
| `consolidationPolicy` default `WhenEmptyOrUnderutilized`, `consolidateAfter` default `0s`, budgets default `nodes: 10%`, Eviction API honours PDBs, `karpenter.sh/do-not-disrupt: "true"`, `expireAfter` default `720h`, drift (7) | karpenter.sh Disruption page and the NodePool CRD defaults (`default: WhenEmptyOrUnderutilized`, `default: 0s`, `default: 10%`, `default: 720h`) |
| Insufficient capacity → NodeClaim deleted, instance type marked temporarily unavailable, retry (8) | karpenter.sh NodeClaims page |
| Placeholder Pods work with Karpenter too (11) | kubernetes.io “Overprovision Node Capacity For A Cluster” (requires an autoscaler; note naming Karpenter) |
| `--expendable-pods-priority-cutoff` default −10; overprovisioning PriorityClass −10 is the lowest that still triggers scale-up (11) | CA FAQ priority section and overprovisioning section (kubernetes.io task uses −1000; lesson follows the CA FAQ) |

## Lab-checked (core Kubernetes, own k3s)

Own compose project `w-ca` (container `w-ca-k3s`, `rancher/k3s:v1.35.11-k3s1`, 127.0.0.1:16591, one
10-CPU node), `pause:3.10` Pods. Removed with `docker compose down -v` afterwards.

| Claim (step) | Evidence |
| --- | --- |
| No priorityClassName → priority 0; FailedScheduling text “… Insufficient cpu. … preemption: … No preemption victims found for incoming pod.” (2) | lab: `spec.priority` 0; event text verbatim (lesson shows a 3-node version of the first sentence, as the scheduler-affinity lab did) |
| PriorityClass `scheduling.k8s.io/v1`, `checkout-critical` 100000 vs `analytics-batch` 100 preempts; event “Preempted by pod <uid> on node <node>”; preemptor Running within seconds; Deployment/Job replacement Pods go Pending (9) | lab: 3 × 3-CPU analytics Pods, 2 × 2-CPU checkout → 2 analytics preempted, checkout Running at 2 s, replacements Pending |
| PDB best effort (10, quiz 4) | lab: PDB `minAvailable: 3` (ALLOWED DISRUPTIONS 0) on analytics; 2 Pods still preempted. Also kubernetes.io “Pod Priority and Preemption”: “respecting PDB is best effort” |
| −10 placeholder Pods with `terminationGracePeriodSeconds: 0` preempted by a priority-0 Pod, which ran within 5 s; evicted placeholder replaced by a Pending Pod (11) | lab: `headroom` Deployment 4 × 2 CPU at −10, `burst` 3-CPU Pod |
| Victims get graceful termination; `nominatedNodeName`; `preemptionPolicy: Never` queues ahead but never preempts; value range up to 1 billion; `system-cluster-critical` 2000000000 / `system-node-critical` 2000001000 (9, 10) | kubernetes.io “Pod Priority and Preemption” (website `main`); lab `kubectl get priorityclass` shows both built-ins with those values |

## Facts files

Added `cluster-autoscaler.kubernetes.io/safe-to-evict` and `…/safe-to-evict-local-volumes` to
`content/k8s/facts/dump-facts.mjs` and `k8s-reference.json` (provenance: CA FAQ), since the subject's
facts pattern matches them.

## Doubts left open

- Step 6 treats Harbor Shop's old CA nodes as if Karpenter now manages them; in reality Karpenter only
  consolidates nodes it launched (NodeClaims). Step 7 only removes node-6, which Karpenter launched.
- “Starts within seconds” for preemption and placeholders is from a single-node lab, not a cloud cluster.
- Real allocatable on a 4-vCPU VM is below 4 (system reserved); the lesson's 4 is a round illustrative number.
- While setting up the lab, a first `docker compose up -d` run in a shared scratch folder picked up
  another agent's `compose.yml` (project `rv-sched`) and started its containers. They were left alone
  (not stopped or removed); its owner should check them.
