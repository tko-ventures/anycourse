# Review: `k8s/cluster-autoscaling`

Reviewed `content/k8s/lessons/cluster-autoscaling.js` independently against the Cluster Autoscaler FAQ (`kubernetes/autoscaler` `cluster-autoscaler/FAQ.md`, master, fetched 2026-12-04), karpenter.sh docs v1.15 (Disruption, NodeClaims), the `kubernetes-sigs/karpenter` NodePool CRD on `main` (latest release v1.15.2), kubernetes.io `node-autoscaling.md` and `node-overprovisioning.md` (website `main`), `content/k8s/facts/`, and the writer's notes.

## 1. Facts & Arithmetic Verified

- **CA defaults (FAQ parameter table):** `scan-interval` 10s, `scale-down-utilization-threshold` 0.5 (max of CPU and memory requests ÷ allocatable, so both must be below), `scale-down-unneeded-time` 10m0s, `scale-down-delay-after-add` 10m0s, `expander` `least-waste`, `expendable-pods-priority-cutoff` −10. Non-empty nodes removed one at a time; evictions respect PDBs. Threshold is "smaller than 50%", so node-4 at exactly 2/4 stays (step 4) is right.
- **Scale-down blockers (FAQ "What types of pods can prevent CA from removing a node?"):** restrictive PDB, kube-system Pods without PDB, no controller, local storage (`hostPath`, non-Memory `emptyDir`) unless listed in `safe-to-evict-local-volumes`, scheduling constraints, `safe-to-evict: "false"`. `safe-to-evict: "true"` overrides only the starred items (kube-system, no controller, local storage), not PDBs.
- **Other CA claims:** "CPU-usage-based node autoscalers … NOT compatible with CA"; `NotTriggerScaleUp` text "pod didn't trigger scale-up (it wouldn't fit if a new node is added)"; backoff "up to 30 minutes"; "on GCE it usually takes 3 to 4 minutes"; HPA "usually closer to 1 minute", CA scale-up "less than 30 seconds". All match.
- **Karpenter (CRD + docs):** `karpenter.sh/v1` served + storage; defaults `consolidationPolicy: WhenEmptyOrUnderutilized`, `consolidateAfter: 0s`, budgets `nodes: 10%`, `expireAfter: 720h`. Termination uses the Eviction API "to respect PDBs"; Pod `karpenter.sh/do-not-disrupt: "true"` = permanent protection. NodeClaim maps one-to-one to an instance and a Node, sized from Pod requests; ICE → NodeClaim deleted, instance type marked temporarily unavailable, new NodeClaim. Budgets cover voluntary methods only; expiration ignores them (the lesson does not claim otherwise).
- **kubernetes.io node-autoscaling:** Karpenter published "as a library that cloud providers can integrate with"; AWS and Azure providers listed; CA integrates "numerous cloud providers". Matches step 6 callout.
- **Priority/preemption:** writer's k3s lab evidence (notes) plus kubernetes.io; PDB best effort, `nominatedNodeName`, `preemptionPolicy: Never`, values ≤ 1 billion, built-ins 2000000000 / 2000001000. Accepted.
- **Arithmetic (`node -e`):** 10.5/12 = 87.5 → 88; 16.5/20 = 82.5 → 83; 12.5/16 = 78.1 → 78; 18.5/24 = 77.1 → 77; 12.5/16 → 78; 14.5/16 = 90.6 → 91; 16.5/20 → 83; 18.5/20 = 92.5 → 93. Pending/nodes/preempted metrics and `changes` match the diagrams on every step.

## 2. Errors / Precision Fixed

- **#9 body:** added "…to its Pod templates. Priority is set when a Pod is created, so only new Pods carry it." (the Priority admission plugin resolves `priorityClassName` at Pod creation; the step 8 Pending Pods were created at priority 0, so without this the step implied existing Pods gain priority).
- **#11 callout:** "The CA FAQ uses −10 because CA ignores Pods below `--expendable-pods-priority-cutoff` (default −10): they never trigger scale-up" → "The CA FAQ picks −10 as the lowest priority that still triggers scale-up: CA ignores Pods below …" (old wording read as if the −10 placeholders themselves never trigger scale-up; FAQ: "Priority -10 … the lowest priority that triggers scaling clusters").
- **Facts (`k8s-reference.json` and `dump-facts.mjs`):** `safe-to-evict` description `"true" allows it` → `"true" lifts the local-storage, no-controller and kube-system blocks (not PDBs)` (FAQ footnote *). `safe-to-evict-local-volumes` entry was already correct.

## 3. Quiz

- **Q2:** "Its only Pod has a 1 GiB `emptyDir`" → "Its only Pod would fit elsewhere but has …" (in the lesson's world nodes 1–3 have 0.5 vCPU free, so "can't move" was a second plausible cause). `why` now also mentions `safe-to-evict: "true"`.
- Q1, Q3, Q4 correct; answers at [1, 2, 0, 1]; option lengths balanced.

## 4. Diagram

- **#11/#12 scene:** removed the `next spike` label on the dashed `b5` link; it sat against the `starts in seconds` tag. The pending box already says "next Checkout spike".

## 5. Open Doubts

- Step 6 swaps CA for Karpenter and step 7 only consolidates node-6 (which Karpenter launched); fine, but Karpenter would not manage the old CA nodes without migration. Writer flagged this too.
- Step 9 still glosses over how the Checkout Pods got the new class (a rollout replaces all Checkout Pods); kept short on purpose.
- Karpenter itself was not run (needs a cloud); all Karpenter claims are doc/CRD-checked.

## 6. Verification

```sh
npm run validate -- k8s/cluster-autoscaling   # 1 lessons checked, 12 steps · 0 errors · 0 warnings
npm run content -- k8s/cluster-autoscaling --all   # 0 likely mistakes (!) · 0 to review (·)
npm run facts -- k8s   # 652 mentions of known names · 0 names not in k8s/facts/k8s-reference.json
```

Desktop shots of all 12 steps and phone (390×844) of step 9 read in `/tmp/shots-review-cluster-autoscaling`; re-shot step 11 after the label change; folder deleted.
