# Review: `k8s/deployments-rollouts`

Reviewed `content/k8s/lessons/deployments-rollouts.js` against Kubernetes 1.35+ primary documentation (`kubernetes.io/docs/concepts/workloads/controllers/deployment/` and `.../replicaset/`), `content/k8s/subject.js`, `content/k8s/facts/k8s-reference.json`, `notes/k8s/plan.md`, `docs/REVIEW.md`, and `docs/AUTHORING.md`.

## 1. Factual & Metric Fixes

- **Step 1 (`Bare Pod`) & Step 2 (`ReplicaSet`):**
  - Narrowed `"when its node reboots"` → **`"when its node fails"`** (and `node1` `sub: 'rebooted'` → `'failed'`, `barePanel` `'! node-1 rebooted'` → `'! node-1 failed'`, Step 2 `"If a node reboots and drops a Pod, the ReplicaSet controller creates a fresh v1 replacement immediately"` → **`"If a node fails or drains a Pod, the ReplicaSet controller creates a fresh v1 replacement automatically"`**). Reason: a quick node reboot leaves the Pod object bound to `node-1` so `kubelet` restarts containers with default `restartPolicy: Always`; permanent Pod loss occurs on node removal/eviction, and full node loss waits on node-lifecycle eviction rather than happening instantaneously.
  - Changed Step 1 callout `"not a self-healing replica set"` → **`"not a self-healing controller"`** so "replica set" does not appear ahead of Step 2's `<span class="term">ReplicaSet</span>` definition.
- **Step 5 (`RollingUpdate`):**
  - Verified `RollingUpdate` defaults (`maxSurge: 25%`, `maxUnavailable: 25%`) and Kubernetes rounding rules (`maxSurge` rounds **up**, `maxUnavailable` rounds **down**) against `kubernetes.io/docs/concepts/workloads/controllers/deployment/`.
  - Expanded callout to note small-replica behavior: `"Percentages round up for maxSurge and down for maxUnavailable, so replicas: 1 surges +1 instead of dropping to 0. Integer values set exact Pod counts."`
  - Fixed `own2` link label `'surge +2'` → **`'scale +2'`** (paired with `'scale −1'` on `own1`): `maxSurge` is `+1` (`4 + 1 = 5`), not `+2`; `rs-v2` scales to `2` via 1 replacement slot plus 1 surge slot (`v1: 3 + v2: 2 = 5`, `cap: 125%`).
- **Step 6 (`Complete`):**
  - Verified `spec.revisionHistoryLimit` default (`10`).
  - Clarified traffic routing vs ReplicaSet scaling: `"the Deployment shifts traffic and scales rs-v2"` → **`"the Service shifts traffic while the Deployment scales rs-v2 to 4 and rs-v1 to 0."`**
- **Step 7 (`Bad v3 halts`):**
  - Verified `v2: 3` Ready (`cap: 75%` of 4 desired) + `v3: 2` crashing (`0` Ready) = `5` total Pods hits both `maxTotal (5)` and `minAvailable (3)` simultaneously.
  - Added `progressDeadlineSeconds` (`600 s` default) to the callout and clarified that Kubernetes marks the rollout stalled without auto-rolling back.
  - Refined `badPanel` line `'+ maxUnavailable blocks deleting last 3 v2 Pods'` → **`'+ maxUnavailable protects remaining 3 v2 Pods'`**.
- **Step 8 (`Rollback`) & Step 10 (`Recap`):**
  - Replaced `"triggers an instant rollback, pointing the Deployment back"` with **`"triggers a rollback, reverting the Deployment template back"`** (`undoPanel`: `'Rollback via kept ReplicaSet'`; Step 10 & Quiz 3 `why`: `'fast rollback'`), because `kubectl rollout undo` updates `Deployment.spec.template` and reconciles via the rollout strategy rather than bypassing controller loops.
  - Separated `RollingUpdate` defaults (`maxSurge: 25%`, `maxUnavailable: 25%`) from Deployment `revisionHistoryLimit: 10` in Step 10 bullet 3.
- **Step 9 (`Recreate`) & Step 10 (`Recap`):**
  - Verified `Recreate` kills all existing Pods (`0` remaining) before creating new ones, preventing version overlap at the cost of a `0%` capacity gap.
  - Removed `tone: 'good'` from `cap: 100` and updated `status: 'overlap vs gap'` → **`'overlap vs 0% gap'`** so the top metric bar reflects both `RollingUpdate` (`2 + 2 = 100%`) and `Recreate`'s `0%` outage instead of highlighting the trade-off green.

## 2. Learnability, Voice & `changes`

- **Em dash & sentence length:** Replaced `—` in Step 4 `rs2Note` (`'0 Pods yet · template: checkout:v2'`); trimmed Step 5's `maxUnavailable` sentence to ≤25 words (all steps now ≤25 words per sentence, body 42–73 words).
- **Terms & cross-references:** Verified `<span class="term">` terms (`ReplicaSet`, `RollingUpdate`, `maxSurge`, `maxUnavailable`, `rollback`, `Recreate`) are defined at first use without duplicating Module 01 glossary entries (`Deployment`, `Pod`, `CrashLoopBackOff`, `controllers`, `matchLabels` / `label selector`). Verified Step 10 `next` callout targets **Probes & Graceful Shutdown** (`probes-lifecycle`).
- **`changes` accuracy:** Updated Steps 6–9 `changes` lines to reflect `rs1Note` addition/removal, `rs3Note` addition, and the renamed `Rollback via kept ReplicaSet` panel.

## 3. Quiz Review

- Kept all 4 scenario-based questions (`answer` positions `[1, 2, 0, 1]`).
- **Quiz 1:** Completed truncated option 1 (`'A ReplicaSet only reconciles Pod count and leaves matching Pods'` → **`'A ReplicaSet only checks Pod count and leaves running Pods alone'`**; option lengths `61/61/65`).
- **Quiz 3:** Updated `why` (`"instant"` → **`"fast"`**) for consistency with Step 8.

## 4. Verification Commands & Output

```sh
npm run validate -- k8s/deployments-rollouts
# ✓  k8s/deployments-rollouts (10 steps)
# 1 lessons checked, 10 steps · 0 errors · 0 warnings

npm run facts -- k8s
# 238 mentions of known names · 0 names not in k8s/facts/k8s-reference.json

npm run content -- k8s/deployments-rollouts --all
# 1 lesson · 0 likely mistakes (!) · 0 to review (·)
```

Visual inspection: inspected desktop (`1440×900`) shots of Steps 1–10 and mobile (`390×844`) Step 5, re-verified edited Steps 1, 4, 5, 7, 8, 9, 10 (and mobile Step 5) in `/tmp/shots-review-deployments-rollouts`, then deleted the temporary directory. Note: taking `all` sequentially in one browser session can catch `.is-exit` DOM nodes mid-260 ms removal between rapid step jumps; individual step shots confirmed clean SVGs with zero overlap or stray elements.
