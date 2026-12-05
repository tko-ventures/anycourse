# Writer notes: `k8s/taints-topology-pdb`

13 steps (plan had 10). Taints got three steps (NoSchedule leaves running Pods, NoExecute evicts,
toleration does not attract → dedicated node), spread two (anti-affinity trap, spread), PDB four
(two drains without a budget, PDB, whole-zone drain deadlock, voluntary vs involuntary) plus the
too-strict budget. The zone-drain deadlock (step 10) was not in the plan: the lab showed it, and it
ties taints, spread and PDBs together.

Shared world kept from `scheduler-affinity`: node-1/node-2 in zone-a, node-3/node-4 in zone-b, same
tenants (Storefront, Orders DB + Billing, Billing replica 2). New: `node-gpu` in zone-b. Checkout is
4 replicas here (“after the sale”). Plan's 3-zone `2-2-2` became 2 zones `2-2` to keep the world.
Placements are lab runs or marked illustrative (step 1 panel, step 3 “(illustrative)”).

## How claims were checked

Lab: own compose project `w-taint` in the scratchpad, `rancher/k3s:v1.35.11-k3s1`: server
`w-taint-k3s` (hostname node-gpu, 127.0.0.1:16577, traefik/metrics-server/servicelb off) + agents
`w-taint-a1..a4` (node-1..4); zones set by hand. kubectl client v1.33.9 (drain messages are
client-side text). Workloads: `pause:3.10`, and `busybox:1.36` with a 15 s readiness delay for the
drain timings. Removed with `docker compose down -v`.

| Claim (step) | Evidence |
| --- | --- |
| Fresh node gets ordinary Pods (1) | lab: Storefront ×3 on node-gpu (others briefly cordoned to force it) |
| NoSchedule keeps running Pods, blocks new; message (2) | lab: taint added, 3 Pods stayed; scale-up avoided node-gpu; Pod pinned to node-gpu: “0/5 nodes are available: 1 node(s) had untolerated taint(s), 4 node(s) didn't match Pod's node affinity/selector.” |
| Effects table, Exists/empty effect matches all (2, 3) | kubernetes.io Taints and Tolerations (raw markdown, website `main`) |
| NoExecute evicts at once; event text (3) | lab: `TaintManagerEviction` “Marking for deletion Pod prod/storefront-…” in the same second |
| tolerationSeconds (3) | lab: toleration 30 s, taint 22:19:16 → evicted 22:19:46 |
| 300 s default not-ready/unreachable tolerations (3, 11) | lab Pod spec; docs |
| Toleration does not attract (4) | lab: 4 tolerating replicas → node-gpu, node-1, node-2, node-4; docs “allow scheduling but don't guarantee scheduling” |
| Label + required affinity pins (5) | lab: all 4 on node-gpu after rollout; docs “Dedicated Nodes” |
| nvidia.com/gpu callout (5) | docs (extended resources / “special hardware” use case); not tested (no device plugin) |
| Zone anti-affinity: 2 Running, 2 Pending; message (6) | lab, 4 replicas: “… 1 node(s) had untolerated taint(s), 4 node(s) didn't match pod anti-affinity rules.” |
| maxSkew / global minimum / DoNotSchedule / ScheduleAnyway / no rebalance (7) | `kubectl explain pod.spec.topologySpreadConstraints.*` on v1.35; docs “Known limitations”; lab 4 → node-1, node-2, node-3 ×2; 5 → 3/2 |
| Two parallel drains, no PDB → 1/4 Ready ~15 s (8) | lab, sampled every 2 s: 4 → 1 (23:33:53) → 4 (23:34:08); replacements on node-1, node-4 |
| PDB fields, maxUnavailable preferred, kubectl get pdb columns (9) | configure-pdb docs; lab `kubectl get pdb` |
| Drain message, 5 s retry, never below 3, ~1 min (9) | lab: “error when evicting pods/"checkout-…" -n "prod" (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.”; ready 4→3→4…, 23:34:50 → 23:35:48 |
| Eviction API 429 (9, 12) | `kubectl create --raw …/eviction`: 429, “The disruption budget checkout-pdb needs 4 healthy pods and has 4 currently”; api-eviction docs |
| Zone drain deadlock with default Ignore (10) | lab: zone + hostname spread (DoNotSchedule, no policy), PDB maxUnavailable 1, drain node-1 & node-2: replacement Pending “… 2 node(s) didn't match pod topology spread constraints, 2 node(s) were unschedulable.”, drain hit `--timeout=60s` |
| Honor fixes it; cordon = unschedulable taint (10) | lab: same drain with `nodeTaintsPolicy: Honor` completed, replacements in zone-b; cordoned node spec shows `node.kubernetes.io/unschedulable:NoSchedule`; explain: nil = Ignore |
| `--timeout` default 0 = infinite (10) | `kubectl drain --help` |
| Voluntary/involuntary, counts against budget, rollouts not limited (11) | disruptions docs |
| delete pod and NoExecute bypass PDB (11) | lab, PDB maxUnavailable 0: `kubectl delete pod` deleted at once; `kubectl taint … maint=now:NoExecute` evicted the Pod |
| maxUnavailable 0 / minAvailable 100% blocks drains (12) | configure-pdb docs; lab drain node-3 `--timeout=20s`: “global timeout reached: 20s” |
| IfHealthyBudget default, AlwaysAllow (12) | `kubectl explain pdb.spec.unhealthyPodEvictionPolicy`; lab: 2 never-Ready Pods, minAvailable 1 → eviction 429, after AlwaysAllow → Success |
| AlwaysAllow recommended (12) | disruptions and safely-drain-node docs |
| Plugin names TaintToleration, NodeAffinity, PodTopologySpread | scheduling config docs |

## Doubts left open

- Step 2's quoted message is from a Pod pinned to node-gpu; a normal Pod with other room just lands
  elsewhere without a message.
- Step 9's “same two drains” restarts from 4 Ready (the diagram drops the step-8 replacements on
  node-4); flagged in its changes list.
- Step 10 used one constraint in the text; the lab run that produced the message had zone + hostname
  constraints. The zone constraint alone gives the same arithmetic (3 vs 1).
- `npm run shot … all` leaves removed dim boxes on screen as ghosts (steps 10, 11) when it jumps
  between steps in one page; single-step shots are clean. Looks like the shot tool's timing (exit
  removal is a 260 ms `setTimeout` in engine/stage.js), not the lesson.
