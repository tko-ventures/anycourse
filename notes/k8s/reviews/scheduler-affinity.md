# Review: `k8s/scheduler-affinity`

Reviewed `content/k8s/lessons/scheduler-affinity.js` independently against Kubernetes 1.35 primary
documentation (`kubernetes/website` `main`: `assign-pod-node.md`, `kube-scheduler.md`,
`reference/scheduling/config.md`), `content/k8s/facts/k8s-reference.json`, the writer's notes, and an own
5-node k3s lab (`rancher/k3s:v1.35.11-k3s1`, compose project `rv-sched`: server `rv-sched-k3s` on
127.0.0.1:16571, agents `rv-sched-a1..a4` named node-1..node-4; the server's Node object was deleted so
the scheduler saw exactly 4 nodes; 10-CPU nodes with `pause` filler Pods standing in for the lesson's
booked requests). Lab removed with `docker compose down -v`.

## 1. Facts & arithmetic verified

- **FailedScheduling, requests (step 4, quiz 1):** fillers node-1 5 / node-2 4 / node-3 9 CPU, node-4
  cordoned, Checkout `requests.cpu: 2` scaled 3 → 6. First three: node-2, node-2, node-1 (matches step 3's
  illustrative 2-on-node-2 / 1-on-node-1). Sixth Pod:
  `0/4 nodes are available: 1 node(s) were unschedulable, 3 Insufficient cpu. no new claims to deallocate, preemption: …`
  Condition `PodScheduled=False`, reason `Unschedulable`. Lesson shows the first sentence verbatim.
- **Selector mismatch (step 7, quiz 2):** node-4 uncordoned, `disktype=nvme`, Pod `nodeSelector: {disktype: ssd}`:
  `0/4 nodes are available: 4 node(s) didn't match Pod's node affinity/selector. …` (verbatim).
- **Scheduled event (step 3):** `Successfully assigned prod/checkout-… to node-2`.
- **Filter/score/bind (steps 2, 3):** `kube-scheduler.md` (feasible nodes, scoring, highest score,
  ties picked at random, binding); `config.md` plugin list (`NodeUnschedulable`, `NodeResourcesFit`
  with `LeastAllocated` default, `NodeResourcesBalancedAllocation`, `ImageLocality`, `PodTopologySpread`);
  lab OpenAPI lists `/api/v1/namespaces/{namespace}/pods/{name}/binding`.
- **Node affinity (step 8, quiz 3):** operators `In, NotIn, Exists, DoesNotExist, Gt, Lt`; weight
  “between 1 and 100”; terms ORed, expressions ANDed; nodeSelector + nodeAffinity both must hold
  (`assign-pod-node.md` note); `kubectl explain …preferredDuringSchedulingIgnoredDuringExecution.weight` → “range 1-100.”
- **300 s tolerations (step 9):** lab Pod spec has `not-ready` / `unreachable` `NoExecute` `tolerationSeconds: 300`.
- **Step 10 placement:** Billing packed on node-2 (via a temporary hostname nodeSelector), orders-db label on
  node-3's filler, then `kubectl replace` with required hostname anti-affinity + preferred weight-100 zone
  affinity. Rollout: replica 1 → node-3, replica 2 → node-4 (as the lesson shows). Replica 2 was scheduled
  while one old Billing Pod still ran on node-2 (maxSurge 1 / maxUnavailable 0), which is why node-2 is not
  feasible for it.
- **Step 11 anti-affinity Pending:** scaled to 5: replicas 3 and 4 went to node-1 and node-2; the fifth got
  `0/4 nodes are available: 1 Insufficient cpu, 3 node(s) didn't match pod anti-affinity rules. …`
  The full node-3 fails `NodeResourcesFit` first, exactly as in the lesson's world (node-3 at 8/8).
- **Cost quote (step 11):** `assign-pod-node.md` note, verbatim: “require substantial amounts of processing
  which can slow down scheduling in large clusters significantly. We do not recommend using them in
  clusters larger than several hundred nodes.” Namespace default (step 10 callout) also verbatim there.
- **Arithmetic (`node -e`):** step 4 7 + 8 + 7 = 22 of 24 schedulable vCPU; step 5 3 + 1.5 = 4.5,
  2 + 1.5 = 3.5; step 10 7 + 1 = 8, 3 × 0.5 = 1.5. Metrics and `changes` agree on every step.

## Errors fixed

- #10 panel: `replica 2: node-1 or node-4 feasible → node-4 (zone-b) scores higher` →
  `replica 2: node-2 (old Pod), node-3 out → node-4 (zone-b) beats node-1` (the old line left the reader
  wondering why near-empty node-2 was not feasible; lab shows an old replica still on node-2 during the rollout).
- #11 body: `stays Pending with didn’t match pod anti-affinity rules` → `stays Pending, and every node with room
  reports didn't match pod anti-affinity rules` (lab: the full node reports `Insufficient cpu` instead).
- #11 changes: `no node passes the anti-affinity filter` → `no node passes the filters` (same reason).
- Quiz 2 `why` and #11: curly `didn’t` / `Pod’s` inside `<code>` → straight apostrophes, as the real message prints.

## 2. Learnability

No edits needed: terms (scheduling queue, cordoned, filtering, feasible nodes, scoring, binding,
FailedScheduling, node label, nodeSelector, node affinity, IgnoredDuringExecution, inter-pod affinity,
topologyKey) are defined on first use; `next` callout matches the outline's next lesson.

## 3. Quiz

Unchanged apart from the apostrophes. Answers at [0, 1, 2, 1], one defensible answer each, options of
similar length; quiz 1's message matches the lab verbatim.

## 4. Verification

```sh
npm run validate -- k8s/scheduler-affinity   # 12 steps · 0 errors · 0 warnings
npm run content -- k8s/scheduler-affinity --all   # 0 likely mistakes (!) · 0 to review (·)
npm run facts -- k8s                         # 578 mentions of known names · 0 names not in k8s-reference.json
```

Desktop shots of all 12 steps and phone (390×844) shots of steps 10 and 11 in a scratchpad dir; read
(edited panel line fits, no overlaps), then deleted.

## Open doubts

- Step 4's “in use: ~6 vCPU (illustrative)” vs the boxes' load bars sums to ≈ 5.5 vCPU (23%); within “about 25%”.
- Real clusters with registered control-plane nodes would count them in `0/N nodes`; the lesson's 4 assumes
  a managed control plane (not stated).
- Step 5's “three on node-1, three on node-2” is marked illustrative; in the lab the 500m rollout also used node-3.
- Step 9's “Billing nodes 1” while “Zones with Billing 0” counts assigned vs running; acceptable but slightly uneven.
