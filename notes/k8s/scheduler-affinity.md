# Writer notes: `k8s/scheduler-affinity`

The plan had 10 steps; this has 12. Requests-vs-usage got a problem step (4, FailedScheduling) and a
solution step (5, right-size requests), as the brief asked. The plan's “image locality packs both
Checkout replicas onto node-1” was **not** reproducible: with default plugins the lab spread two replicas
even when one node was 70% requested (the built-in soft topology spread wins). The packing story is now
the one the lab showed reliably: replicas land together when only one node has room, and the scheduler
never moves them later (step 9, Billing on node-2). Plan step 2's “node-3 NotReady” became a cordoned
node so taints stay in the next lesson. Hard zone anti-affinity Pending (next lesson's step 4) is left
out; step 11 only cites hostname anti-affinity failing closed.

Shared world: 4 × 8 vCPU worker nodes, zone-a (node-1, node-2) and zone-b (node-3, node-4). Every vCPU
figure, the 25% usage, the ~0.4 vCPU Checkout use and the per-Pod placement order in step 3 are
illustrative and labelled so. Arithmetic: step 4 requested 7 + 8 + 7 = 22 of 24 schedulable vCPU;
step 5 node-1 3 + 3 × 0.5 = 4.5, node-2 2 + 3 × 0.5 = 3.5; step 10 node-3 7 + 1 = 8.

## How claims were checked

Lab: own compose project `w-sched` in the scratchpad: `rancher/k3s:v1.35.11-k3s1` server `w-sched-k3s`
(127.0.0.1:16561, traefik and metrics-server disabled) plus agents `w-sched-k3s-a1..a3` (hostnames
node-1..3). Server node cordoned to stand in for a cordoned worker; zones set by hand with
`topology.kubernetes.io/zone`. All test Pods used `registry.k8s.io/pause:3.10` (near-zero real CPU).
Removed with `docker compose down -v` afterwards.

| Claim (step) | Evidence |
| --- | --- |
| Pending Pod has empty `spec.nodeName`; cordon keeps running Pods (1) | lab: Pending Pod `nodeName` `<none>`; cordoned node-1 with 3 Pods → all still Running, `spec.unschedulable: true` + `node.kubernetes.io/unschedulable` taint |
| Filter then score; feasible nodes; ties random; binding (2, 3) | kubernetes.io “Kubernetes Scheduler” (quotes in session); scheduling-framework page: “Scheduling cycles are run serially” |
| Plugin names and roles: NodeResourcesFit (`LeastAllocated` default), NodeUnschedulable, NodePorts, NodeAffinity (nodeSelector + affinity), VolumeBinding, TaintToleration, BalancedAllocation, ImageLocality, InterPodAffinity (2, 3) | kubernetes.io “Scheduler Configuration”, “Scheduling plugins” list (website `main`) |
| Binding subresource | `kubectl get --raw /openapi/v3/api/v1` lists `/api/v1/namespaces/{namespace}/pods/{name}/binding` |
| `Scheduled` event text (3) | lab `describe pod`: “Successfully assigned prod/checkout-5bb47c6478-s6b6m to node-3” |
| Exact FailedScheduling text (4) | lab, 7 × `requests.cpu: 4` on three 10-CPU nodes + cordoned server: “0/4 nodes are available: 1 node(s) were unschedulable, 3 Insufficient cpu. no new claims to deallocate, preemption: 0/4 nodes are available: 1 Preemption is not helpful for scheduling, 3 No preemption victims found for incoming pod.” Lesson shows the first sentence only |
| Requests, not usage (4, 5) | lab: node-1 `Allocated resources` cpu 8 (80%) while the agent container used 2.7% CPU; kubernetes.io “Resource Management for Pods and Containers”: “although actual memory or CPU resource usage on nodes is very low, the scheduler still refuses to place a Pod…” |
| `PodScheduled=False`, reason `Unschedulable`; retried when a label appears (4, 6) | lab Pod conditions; nodeSelector Pod Pending, then `kubectl label node node-2 disktype=ssd` → Scheduled to node-2 within 5 s |
| nodeSelector = all labels must match (6) | kubernetes.io “Assigning Pods to Nodes” |
| Well-known labels `kubernetes.io/hostname`, `/os`, `/arch` on nodes (6) | lab `get nodes --show-labels`; zone label is cloud-set (docs), set by hand in the lab |
| Selector mismatch message with no cordoned node (7) | lab, server uncordoned: “0/4 nodes are available: 4 node(s) didn't match Pod's node affinity/selector. …” |
| Operators, weight 1–100, terms ORed / expressions ANDed, nodeSelector + affinity both must hold (8) | Assigning Pods to Nodes; `kubectl explain …preferredDuringSchedulingIgnoredDuringExecution.weight` (“in the range 1-100”) |
| Preferred is soft (quiz 3) | lab: required `zone In [zone-b]` + preferred `capacity NotIn [spot]` with only a spot node in zone-b → all 3 Pods still scheduled there |
| Preferred weight steers (8) | lab: required `disktype In [ssd, nvme]` + preferred ssd weight 50: with ssd node cordoned → nvme node; uncordoned → next 3 Pods all on the ssd node |
| IgnoredDuringExecution (8, quiz 2) | lab: removed `disktype=ssd` from node-2 under a running nodeSelector Pod → still Running 15 s later |
| Scheduler never rebalances (9) | lab: hogs (9500m) on node-2/3 → both Checkout replicas on node-1; hogs deleted → both stayed on node-1 |
| Default spread is soft (9) | Topology spread docs, built-in defaults `ScheduleAnyway`; lab: 2 replicas spread even with node-3 70% requested |
| 300 s default tolerations (9) | lab Pod spec: `not-ready` / `unreachable` `NoExecute`, `tolerationSeconds: 300` |
| Anti-affinity hostname + preferred podAffinity zone → node-2 and node-3 (both zone-b with orders-db) (10) | lab, 3 runs, same result every time (zone-b = node-2, node-3 in the lab) |
| `namespaces` default to the Pod's own (10 callout) | Assigning Pods to Nodes |
| Anti-affinity Pending text (11) | lab, 4 replicas on 3 nodes: “0/4 nodes are available: 1 node(s) were unschedulable, 3 node(s) didn't match pod anti-affinity rules. …” |
| Cost quote (11) | Assigning Pods to Nodes note: “require substantial amounts of processing which can slow down scheduling in large clusters significantly. We do not recommend using them in clusters larger than several hundred nodes.” |

## Doubts left open

- Step 3's placement order (node-2, node-1, node-2) follows LeastAllocated on CPU only; real scores also
  weigh memory, balance, image locality and default spreading. Marked illustrative.
- Step 11's “a fifth replica stays Pending” assumes the four nodes have room; with Billing at 1 vCPU they do.
- `<wbr>` inside the two long field names in step 8 is only for wrapping; the content check strips it,
  hence the `long-text@step 8` ignore.
