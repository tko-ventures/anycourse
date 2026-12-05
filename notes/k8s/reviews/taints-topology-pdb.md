# Review: `k8s/taints-topology-pdb`

Reviewed `content/k8s/lessons/taints-topology-pdb.js` independently against Kubernetes primary docs (`kubernetes/website` `main`: `taint-and-toleration.md`, `topology-spread-constraints.md`, `disruptions.md`, `configure-pdb.md`, `api-eviction.md`, `safely-drain-node.md`), `content/k8s/facts/k8s-reference.json`, the writer's notes, and my own 5-node k3s `v1.35.11+k3s1` lab using the **v1.35 client** (`k3s kubectl` inside the server container), not the writer's v1.33 client.

## 1. Facts verified and fixed

- **Step 10 deadlock reproduced (zone constraint only, no hostname constraint):** Checkout ×4 (node-1 ×2, node-4 ×2), `maxSkew: 1` zone `DoNotSchedule`, PDB `maxUnavailable: 1`, `kubectl drain node-1 node-2 --timeout=45s`: one Pod evicted, replacement Pending with exactly the step's message (`… 1 node(s) had untolerated taint(s), 2 node(s) didn't match pod topology spread constraints, 2 node(s) were unschedulable.`, then `preemption: …`, trimmed), the other got `error when evicting pods/"checkout-…" -n "prod" (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.` ×9, then `global timeout reached: 45s`. v1.35 client text = v1.33 text.
- **`nodeTaintsPolicy: Honor` does resolve it:** fresh Deployment with `Honor`, same drain: 2 × 429 then both evicted, `node-1 drained` in 13 s, replacements in zone-b. Why: cordoned nodes carry `node.kubernetes.io/unschedulable:NoSchedule`; under Honor zone-a stops being an eligible domain, so the global minimum becomes zone-b's own count (3 − 2 = 1 ≤ maxSkew). Docs: null `nodeTaintsPolicy` = Ignore; GA in 1.33.
- **Applying Honor mid-deadlock** (patching the stuck Deployment) also unblocks the drain, but via the rollout it triggers (new ReplicaSet replaces the stuck Pod; rollouts bypass PDBs). Drain finished ~20 s after the patch. Lesson wording ("with Honor set the drain finishes") is true either way; not added to the lesson.
- **#12 panel:** title `Error from server (TooManyRequests)` with the lines `The disruption budget checkout-pdb needs 4 healthy pods and has 4 currently` → title `Eviction API: 429 TooManyRequests (response body)`, lines `Cannot evict pod as it would violate the pod's disruption budget.` + `cause: checkout-pdb needs 4 healthy pods and has 4 currently`. (lab, `kubectl create --raw …/eviction -v=8`: kubectl prints `Error from server (TooManyRequests): Cannot evict pod as it would violate the pod's disruption budget.`; the "needs N healthy pods" text is only in `details.causes[].message`, reason `DisruptionBudget`. The old panel paired the CLI prefix with a message kubectl never prints.)
- **#10 body:** "cordoned nodes still count as part of zone-a, so it stays Pending" → "cordoned nodes still count, so zone-a's 1 sets the minimum and the Pod stays Pending" (states the actual mechanism: global minimum over eligible domains, docs).
- **#11 body:** "all four Checkout Pods run in zone-b" → "…, two per node here". With a zone-only constraint my lab placed 3 on node-4 + 1 on node-3 once, and 2 + 2 another time; the split is the scheduler's scoring, so the scenario now says it is the case "here".
- **#13 recap:** "`NoExecute` also evicts running Pods (after `tolerationSeconds`, if set)" → "… evicts running Pods that do not tolerate it" (old wording implied every Pod is evicted eventually; a toleration without `tolerationSeconds` stays forever, docs line 104).
- **Confirmed unchanged (lab v1.35):** zone anti-affinity, 4 replicas → 2 Running (node-1, node-4) + 2 Pending, message `… 1 node(s) had untolerated taint(s), 4 node(s) didn't match pod anti-affinity rules.`; `TaintManagerEviction` event `Marking for deletion Pod prod/checkout-…`; a `NoExecute` taint removed 2 Checkout Pods under a `maxUnavailable: 0` PDB; `unhealthyPodEvictionPolicy`: 2 never-Ready Pods, `minAvailable: 1` → 429, after `AlwaysAllow` → `Success` 201; `kubectl get pdb` columns. Docs: "allow scheduling but don't guarantee scheduling", empty effect matches all, "evicted immediately", 300 s not-ready/unreachable tolerations, `AlwaysAllow` "recommended" (disruptions.md:146, safely-drain-node.md:36), `maxUnavailable` recommended, zero budget → "the drain never completes", rollouts count against but are not limited by PDBs.
- **Arithmetic:** step 7 / quiz 3 skews (4−2=2 fails, 3−2=1 ok → 3/3); step 10 (zone-a 1, zone-b 2 → skew 1; placing in zone-b 3−1=2); step 11 (2 healthy − 3 desired → 0 allowed; zone skew 4−0=4); step 12 (maxUnavailable 0 → desired 4, has 4, allowed 0). Metrics, `changes` and diagrams agree on every step.

## 2. Learnability and step count

- 13 steps is warranted: 12 content steps, each one idea (NoSchedule / NoExecute+toleration / no pull / dedicated / anti-affinity trap / spread / unsafe drains / PDB / zone deadlock / involuntary / zero budget) + recap. Merging 11 into 12 would put two unrelated limits in one step; merging 2 and 3 would exceed ~110 words. Step 12 has two ideas (zero budget, unready Pods), both "budgets that block drains"; kept.
- Bodies 57–93 words; recap 108. Terms defined on first use (taint, toleration, topology spread constraint, skew, kubectl drain, PDB, Eviction API, voluntary/involuntary disruptions).

## 3. Quiz

No changes. Answers at [1, 2, 0, 1, 2]; one defensible answer each; distractors are the usual misconceptions (NoSchedule evicts, toleration attracts, budget per drain, PDB stops failures).

## 4. Verification

```sh
npm run validate -- k8s/taints-topology-pdb   # 13 steps · 0 errors · 0 warnings
npm run content -- k8s/taints-topology-pdb --all   # 0 likely mistakes · 0 to review
npm run facts -- k8s   # 654 mentions · 0 names not in facts
```

Shots: all 13 steps desktop + steps 10 and 12 at 390x844 in a scratch dir, read, deleted. Step 12's new panel fits. Minor: step 3's `NoExecute` link label sits on the zone-b border near node-gpu; still readable, left as is.

Lab: compose project `rv-taint` (`rv-taint-k3s` hostname node-gpu on 127.0.0.1:16591, agents `rv-taint-a1..a4` = node-1..4), zones labelled by hand, `busybox:1.36` with a 10 s readiness delay; removed with `docker compose down -v`.

## Open doubts

- Writer's doubts still stand: step 2's "untolerated taint(s)" message appears only for a Pod with nowhere else to go; step 9 restarts from 4 Ready (said in its `changes`).
