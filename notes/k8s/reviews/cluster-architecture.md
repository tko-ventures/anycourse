# Review: `k8s/cluster-architecture`

Reviewed `content/k8s/lessons/cluster-architecture.js` against Kubernetes 1.35+ primary documentation (`kubernetes.io`) and Kubernetes `release-1.35` upstream Go source (`github.com/kubernetes/kubernetes/tree/release-1.35`), plus `docs/REVIEW.md` and `docs/AUTHORING.md`.

## 1. Factual Errors Fixed

- **Step 7 (`Node failure timers`, body, callout):** `40 s` monitor grace period → **`50 s`** (`--node-monitor-grace-period` default in Kubernetes 1.35+ is `50s`; `40s` was the pre-1.29/1.30 default). Also clarified that `kube-controller-manager` sets the node's `Ready` condition to `Unknown` (displayed as `NotReady` by `kubectl`) and adds `node.kubernetes.io/unreachable`.
  - Evidence (`release-1.35/pkg/controller/nodelifecycle/config/v1alpha1/defaults.go`):
    `obj.NodeMonitorGracePeriod = metav1.Duration{Duration: 50 * time.Second}`
  - Evidence (`kubernetes.io/docs/reference/command-line-tools-reference/kube-controller-manager/`):
    `--node-monitor-grace-period duration   Default: 50s`
  - Verified unchanged defaults (`release-1.35` source & `kubernetes.io` docs):
    - `kubelet` `NodeLeaseDurationSeconds: 40` with `nodeLeaseRenewIntervalFraction = 0.25` → **10 s** `Lease` renewal (`coordination.k8s.io/v1` in `kube-node-lease`).
    - `kube-apiserver` `--default-unreachable-toleration-seconds` → **300** s (`DefaultTolerationSeconds` admission plugin).
- **Step 2 (`Apply YAML`):** Fixed `kube-apiserver` request pipeline description from `"validates the schema, and runs admission rules"` to `"runs admission and validation"` (mutating admission runs before schema validation in `kube-apiserver`) and broadened `"sends HTTPS JSON"` to `"sends the manifest over HTTPS"` (covers both client-side JSON and server-side apply).
- **Step 6 (`Kubelet+CRI`):** Changed `"matches its own hostname"` to `"matches its own node name"` (`spec.nodeName` matches Node `metadata.name`, which may differ from OS hostname), and clarified `kubelet` reports both `Running` and `Ready` once health checks pass (matching the `Ready` tag in the diagram).
- **Step 9 (`API restarts`):** Refined `"cannot read or write cluster state"` to `"cannot read updates or write cluster state"` (controllers retain local informer caches briefly while disconnected from `kube-apiserver`).

## 2. Learnability, Terms & Diagram Polish

- **Goal 2:** Updated `"writes to etcd"` → `"talks to etcd"` to match Step 3 (`Only kube-apiserver ever talks to etcd`) and cover both reads and writes.
- **Terms & Glossary deduplication:**
  - Defined `<span class="term">node heartbeat</span>` on first mention in **Step 1** (alongside the `Lease` arrows visible on the Step 1 diagram) instead of leaving `heartbeats`/`Lease` unexplained until Step 7.
  - Removed duplicate `<span class="term">` tags on `desired state` (Step 2) and `reconciliation loops` (Step 4), both already defined in `k8s/why-k8s` (`desired state` step 6, `reconciliation loop` step 7; plural `reconciliation loops` would otherwise create a duplicate glossary row).
  - Tightened `<span class="term">Deployment</span>` (Step 2) and `<span class="term">Container Runtime Interface</span>` (Step 6) defining sentences for standalone glossary clarity.
- **Sentence length & `changes`:**
  - Trimmed Step 4 sentence 2 (`26 → 21` words), Step 5 sentence 2 (`24 → 18` words), and Step 10 recap bullet 3 (`25 → 21` words).
  - Step 3 `changes`: added `kubelets` to `'+ Watch streams from controllers, scheduler, and kubelets to kube-apiserver'` to match `k1` and `k2` in the Step 3 diagram.
  - Step 4 `changes`: changed `'~ kube-controller-manager reconciles 0 → 2 Pods'` to `'~ kube-controller-manager creates 2 Pending Pods'` so it is not misread against `Running pods: 0`.
- **Diagram geometry (visual inspection):**
  - Shifted `cpZone` (`x: 485, w: 598` → `x: 499, w: 570`), `etcd`/`apiserver` (`x: 282 → 310`), and `controller`/`scheduler` (`x: 628 → 640`), plus adjusted `apply` (`mid: 0.42`) in Step 2 and `outageScene` (`Step 9–10`), so the `apply` and `timeout` label pills sit cleanly outside the `Control Plane` zone border.
  - Adjusted `httpA` (`mid: 0.36, labelAt: 0.8`) and `httpC` (`mid: 0.28`) in `outageScene` (`Step 9–10`) so `httpC` clears `containerd1` by >20 px instead of 8.5 px.

## 3. Quiz Review

- Kept all 4 questions (`answer` positions `[1, 2, 0, 1]`, option length ratios `1.09–1.15`).
- **Quiz 2 `why`:** Clarified `"(and kubelet starts its containers)"` alongside `kube-scheduler` binding `spec.nodeName`, since in Kubernetes a Pod remains in `Pending` phase both before scheduling and during container image pull/creation.

## 4. Verification Commands & Output

```sh
npm run validate -- k8s/cluster-architecture
# ✓  k8s/cluster-architecture (10 steps)
# 1 lessons checked, 10 steps · 0 errors · 0 warnings

npm run facts -- k8s
# 190 mentions of known names · 0 names not in k8s/facts/k8s-reference.json

npm run content -- k8s/cluster-architecture --all
# 1 lesson · 0 likely mistakes (!) · 0 to review (·)
```

Screenshots inspected across Steps 1–10 desktop (`1440×900` default) and Step 8 phone (`390×844`) in `/tmp/shots-review-cluster-architecture`, re-verified on Steps 2, 5, 7, 8, 9 (and phone Step 8) after edits, then deleted.
