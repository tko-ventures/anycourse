# Review: `k8s/statefulsets`

Reviewed `content/k8s/lessons/statefulsets.js` independently against Kubernetes 1.35 primary documentation (`kubernetes/website` main: `statefulset.md`, `node-shutdown.md`, `force-delete-stateful-set-pod.md`, `labels-annotations-taints/_index.md`, feature-gate pages), the Zalando `postgres-operator` docs (`README.md`, `docs/index.md`, `docs/reference/operator_parameters.md`), `content/k8s/facts/k8s-reference.json`, the writer's notes (`notes/k8s/statefulsets.md`) and a throwaway `rancher/k3s:v1.35.11-k3s1` server + agent lab.

## 1. Facts & Arithmetic Verified (Kubernetes 1.35)

- **Identity (`statefulset.md`):** Pod name `<set>-<ordinal>`, hostname = Pod name, PVC `<template>-<set>-<ordinal>`, governing headless Service you create yourself, CoreDNS negative caching (“currently caches for 30 seconds”). `apps.kubernetes.io/pod-index` label GA `1.32` (`PodIndexLabel` gate page).
- **Ordering & updates:** `OrderedReady` default; `RollingUpdate` “from the largest ordinal to the smallest, updating each Pod one at a time”, waiting for Running and Ready; partition “greater than or equal to the partition will be updated… even if they are deleted, they will be recreated at the previous version” (matches the step 7 panel); forced rollback text matches the step 7 callout.
- **Immutability (lab):** patching `volumeClaimTemplates[0]…storage` → `spec: Forbidden: updates to statefulset spec for fields other than 'replicas', 'ordinals', 'template', 'updateStrategy', 'revisionHistoryLimit', 'persistentVolumeClaimRetentionPolicy' and 'minReadySeconds' are forbidden` (step 4 callout correct).
- **Node loss (`force-delete-stateful-set-pod.md`):** at-most-one semantics; Pod on unreachable node removed only by Node deletion, kubelet coming back, or force deletion. Default `300 s` `not-ready`/`unreachable` tolerations.
- **Out-of-service taint:** key `node.kubernetes.io/out-of-service` is real (`labels-annotations-taints`, `node-shutdown.md`: `NoExecute` or `NoSchedule`, force-deletes Pods without a matching toleration, detaches volumes immediately, verify node is off first, remove the taint by hand). `NodeOutOfServiceVolumeDetach` GA `1.28` (gate removed after 1.31). Lab confirms (below).
- **Retention policy:** `StatefulSetAutoDeletePVC` GA `1.32`; defaults `Retain`/`Retain`.
- **Zalando operator:** `docs/index.md`: the operator “spawns… K8s StatefulSets” and leaves “cluster bootstrap and high availability” to Patroni. The old text credited the operator itself with pointing a Service at the primary; fixed (below).
- **Arithmetic:** metrics agree with text, `changes` and diagrams on every step (ready Pods 1/1/3/3/3/3/3/2/3/0/3/3; PVCs 1/1/0/3…; on-new-image 1 at step 7, 3 at steps 8–9). Step 6 panel timings 0/15/25/35 s are the writer's lab ratios, rounded.

## 2. Errors Fixed

- **#9 body:** “add the `out-of-service` taint” → “add the taint `node.kubernetes.io/out-of-service`” (labels-annotations-taints reference; lab).
- **Quiz 3 `why`:** “(Node deleted, `out-of-service` taint)” → “(Node deleted, or tainted `node.kubernetes.io/out-of-service`)”.
- **#12 recap:** “taint it `out-of-service`” → “taint it `node.kubernetes.io/out-of-service`”.
- **#11 body:** “Zalando’s `postgres-operator`… drives a StatefulSet and points a Service at the current primary” → “…creates the StatefulSet and runs Patroni in each Pod. Patroni elects the primary, promotes a replica on failure and keeps a Service pointed at it.” (Zalando `docs/index.md` scope section: HA is Patroni's job). Body now 98 words.
- **Facts:** added `node.kubernetes.io/out-of-service` (scope `taint`) to `content/k8s/facts/k8s-reference.json` and to `LABELS_ANNOTATIONS_TAINTS` in `dump-facts.mjs`, so a rebuild keeps it.

## 3. Learnability

No other edits. Terms (`StatefulSet`, `ordinal`, `volumeClaimTemplates`, `governing Service`, `podManagementPolicy`, `split-brain`, `Operator`) are defined on first use; bodies 53–115 words (recap 115, a list); no sentence over 25 words.

## 4. Quiz

No changes. Answers at `[0, 2, 1, 1, 0]`; each has one defensible answer and plausible distractors (quiz 4's “Pods keep running” is the `--cascade=orphan` outcome).

## 5. Open Doubts

- Writer's note says StatefulSet `maxUnavailable` is “beta only since 1.37”. The feature-gate page says: beta **on** in `1.35.0–1.35.3`, beta **off** from `1.35.4` to `1.36`, on again from `1.37`. The lesson's “one at a time” is still the default (`maxUnavailable` defaults to 1), so no edit.
- Step 5 “CoreDNS then answers for every Pod” is true for ready Pods (unless `publishNotReadyAddresses`); left as is.
- Phone (`390x844`) shows the diagram zoomed and pannable, as the engine does on every lesson.

## 6. Experiments

Server `rv-sts-k3s` + agent `rv-sts-k3s-agent` (hostname `node-2`), StatefulSet `pg` (1 replica, `local-path` PVC, 15 s not-ready/unreachable tolerations) on `node-2`; then `docker pause` on the agent:

```text
pg-0 deletionTimestamp 21:19:13Z, still Terminating at 21:23:56 (same UID)
kubectl taint node node-2 example.com/dead=yes:NoExecute   # control: 40 s later, same UID, still Terminating
kubectl taint node node-2 node.kubernetes.io/out-of-service=nodeshutdown:NoExecute   # 21:23:57
21:24:12 pg-0 new UID 2498b7a8…, Pending   # name freed in ≤15 s; Pending only because local-path PVs are node-pinned
```

So the key, not just any `NoExecute` taint, frees the name. All containers, anonymous volumes and the network were removed.

## 7. Verification

```sh
npm run validate -- k8s/statefulsets          # 12 steps · 0 errors · 0 warnings
npm run content -- k8s/statefulsets --all     # 0 likely mistakes (!) · 0 to review (·)
npm run facts -- k8s                          # 422 mentions of known names · 0 names not in k8s/facts/k8s-reference.json
```

Screenshots: desktop all 12 steps, phone `390x844` steps 9, 11, 12, in `/tmp/rv-sts-shots` (deleted).
