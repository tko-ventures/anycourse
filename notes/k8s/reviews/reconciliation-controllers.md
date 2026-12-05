# Review: `k8s/reconciliation-controllers`

Reviewed `content/k8s/lessons/reconciliation-controllers.js` independently against Kubernetes 1.35 primary documentation (kubernetes.io "Controllers", "Garbage Collection", "Finalizers", "Owners and Dependents", "Leases", the `kube-controller-manager` flag reference), the API conventions, `content/k8s/facts/k8s-reference.json`, the writer's notes (`notes/k8s/reconciliation-controllers.md`), the already-reviewed `content/k8s/lessons/etcd-apiserver.js`, and a throwaway `rancher/k3s:v1.35.11-k3s1` server started with `--cluster-init` (container `rv-ctrl-k3s`, `127.0.0.1:16491`, removed with its volume).

## 1. Facts & Arithmetic Verified (Kubernetes 1.35)

- **Leader election (`kube-controller-manager` reference, quoted):** `--leader-elect` default `true`; `--leader-elect-lease-duration` `15s` ("the duration that non-leader candidates will wait after observing a leadership renewal"); `--leader-elect-renew-deadline` `10s` ("before it stops leading"; must be less than the lease duration); `--leader-elect-retry-period` `2s`; `--leader-elect-resource-name` `kube-controller-manager`.
- **Lab Lease:** `kubectl -n kube-system get lease kube-controller-manager -o yaml` → `coordination.k8s.io/v1`, `leaseDurationSeconds: 15`, `holderIdentity: <host>_<uuid>`; `renewTime` sampled once a second: `:18.14, :20.15, :22.15, :24.16, :26.16` (every 2 s, the retry period).
- **Resync:** `--min-resync-period` default `12h0m0s`, "random between MinResyncPeriod and 2*MinResyncPeriod" → 12 to 24 h (step 3 callout correct).
- **generation / observedGeneration (lab):** new Deployment `gen=1 obs=1`; `kubectl scale --replicas=4` → `gen=2 obs=2` (step 4's 1 → 2 is right).
- **ownerReferences (lab):** Pod → `ReplicaSet`, RS → `Deployment`, both `controller: true`, `blockOwnerDeletion: true` (step 6 panel).
- **Orphan cascade (lab):** `kubectl delete deploy checkout --cascade=orphan --wait=false` → `200 OK`; a GET right after → `NotFound`; RS `ownerReferences` empty, still 4 replicas, 4 Pods. Table's "gone now" holds at human time scale (the `orphan` finalizer is cleared by the GC within the same second).
- **Finalizers (lab):** `type: LoadBalancer` Service gets `["service.kubernetes.io/load-balancer-cleanup"]`; adding a finalizer to a deleting ConfigMap → `Forbidden: no new finalizers can be added if the object is being deleted`; patching `finalizers: null` → object gone.
- **Stuck namespace (lab, ConfigMap stand-in for `DbBackup`):** phase `Terminating`, condition message `Some content in the namespace has finalizers remaining: harbor.shop/bucket-cleanup in 1 resource instances`; removing the finalizer → namespace deleted (step 10 panel matches).
- **Docs warning (step 11 callout):** "Finalizers" page: remove by hand only "when the purpose of the finalizer is understood and is accomplished in another way". Matches.
- **Metrics:** Left behind 0 → 5 (RS + 4 Pods) → 1 (LB) → 0 → 0 → 1 (bucket); Finalizers 0 → 1 → 1 → 0; every `changes` list matches metric moves.

### Errors fixed

- **#5 takeover timing:** "if the leader stops renewing, a standby takes over after 15 s" → "A leader that cannot renew for 10 s gives up and exits. Standbys wait `leaseDurationSeconds: 15` after the last renewal they saw, then one takes the Lease…" (flag reference: lease duration is counted from the last *observed* renewal; renew deadline 10 s < 15 s is what keeps two leaders from overlapping; kube-controller-manager exits on `leaderelection lost`).

## 2. Overlap with `etcd-apiserver`

`etcd-apiserver` step 7 already teaches informers (LIST once, WATCH from the resourceVersion, watch cache, bookmarks, `410 Gone` → re-LIST) and its quiz 2 asks about `410 Gone` on reconnect. This lesson repeated both.

- **#3:** "uses an informer from client-go: it lists all Pods once, then watches for changes, keeping a local cache. If the watch breaks it resumes; if its place is too old (410 Gone), it lists again." → "sees Pods through an informer, the LIST-then-WATCH cache from **etcd, Raft Quorum & the API Server**. When the connection returns, the informer resumes its watch or lists again." The step now stays on level-triggering.
- **Quiz 1 `why`:** dropped the `410 Gone` / `resourceVersion` mechanics; it now explains that either resume or re-list yields 2 against 3, which is enough to act. The question itself tests level-triggering (controller view), not the API server's history, so it is kept.

## 3. Learnability

- Terms defined on first use: controllers, control loop (1), edge-triggered (2), level-triggered, informer (3), metadata.generation, status.observedGeneration (4), Lease, leader (5), ownerReferences, garbage collector (6), finalizer (9).
- Body lengths 55–85 words (recap 96); `long-text@step 7` and `@step 9` ignores kept (table row, full finalizer name).

## 4. Quiz

- Answers at `[1, 2, 0, 1, 2]`; options of similar length; each has one defensible answer. Only quiz 1's `why` changed (above).

## 5. Verification

```sh
npm run validate -- k8s/reconciliation-controllers
# 1 lessons checked, 12 steps · 0 errors · 0 warnings
npm run content -- k8s/reconciliation-controllers --all
# 1 lesson · 0 likely mistakes (!) · 0 to review (·)
npm run facts -- k8s
# 743 mentions of known names · 0 names not in k8s/facts/k8s-reference.json
```

Screenshots: all 12 steps desktop (1440×900) and steps 5 and 10 at 390×844, in a scratch dir, deleted after. Layout clean. Note for later reviewers: in `npm run shot … all`, exiting nodes from earlier steps (standby kube-controller-manager in 6–7, dim Deployment in 8) can still show; shooting the step alone shows it correctly, so it is a capture-timing artifact, not the lesson.

## 6. Open doubts

- Takeover is about 15 s plus up to one 2 s retry; a leader that shuts down cleanly may release sooner. The lesson avoids an exact figure.
- Step 3 callout says resync "re-queues every cached object"; some handlers (e.g. ReplicaSet's Pod update handler) ignore resync events with an unchanged resourceVersion. Kept as a callout-level simplification.
- Where the service controller runs on managed clouds was not checked per provider (inherited from the writer's notes).
