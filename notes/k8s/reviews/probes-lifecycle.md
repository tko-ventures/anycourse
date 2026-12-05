# Review: `k8s/probes-lifecycle`

Reviewed `content/k8s/lessons/probes-lifecycle.js` independently against Kubernetes 1.35+ primary documentation (`kubernetes/website`: `pod-lifecycle.md`, `pod-termination.md`, `probes.md`, `container-lifecycle-hooks.md`, `pods-and-endpoint-termination-flow.md`), `content/k8s/subject.js`, `content/k8s/facts/k8s-reference.json`, `notes/k8s/plan.md`, `docs/REVIEW.md`, and `docs/AUTHORING.md`.

## 1. Facts & Arithmetic Verified (Kubernetes 1.35+)

- **Probe defaults (`probes.md` / `k8s-reference.json`):** `periodSeconds: 10`, `timeoutSeconds: 1`, `failureThreshold: 3`, `successThreshold: 1` (mandatory `1` for `livenessProbe` and `startupProbe`), `initialDelaySeconds: 0`.
- **Probe semantics (`probes.md`):** `readinessProbe` `503` removes/withholds the Pod IP from `EndpointSlice` without killing or restarting the container; `startupProbe` disables both `livenessProbe` and `readinessProbe` until it succeeds once (`successThreshold: 1`).
- **Pod termination (`pod-termination.md` / `container-lifecycle-hooks.md`):**
  - Deletion starts the `terminationGracePeriodSeconds` countdown (default `30 s`) at `t = 0` in parallel with `EndpointSlice` (`ready: false`, `terminating: true`) propagation to `kube-proxy`.
  - `preStop` runs immediately at `t = 0`; `SIGTERM` is sent only **after** `preStop` completes, sharing the same `30 s` budget (`5 s` `preStop` leaves `25 s` for draining).
  - If a `preStop` hook itself is still running when `terminationGracePeriodSeconds` expires, `kubelet` requests a one-off `2 s` extension before `SIGKILL`. In Step 9 (`5 s` `preStop` + `45 s` drain), `preStop` finishes well inside `30 s`, so `SIGKILL` fires at `30 s` with exit code `137` (`128 + 9`).
- **Arithmetic recomputed (`node -e`):** `3 * 10 = 30`, `12 * 5 = 60`, `30 - 5 = 25`, `5 + 40 = 45`, `5 + 45 = 50`, `128 + 9 = 137`, `1 + 3 = 4`. Metrics match text, `changes`, and diagrams on every step.
- **Step 7 (`SIGTERM race`) fix:** `"wasting terminationGracePeriodSeconds (default 30 s)"` → `"closes its port on SIGTERM at once instead of using terminationGracePeriodSeconds (default 30 s)"` (accurate: closing the port immediately fails to use the grace window while `EndpointSlice` propagates).
- **Step 8 (`preStop`) & Step 10 (`Recap`) terminology fixes:**
  - Step 8 `preStopPanel`: `"+ t=2s  EndpointSlice clears all nodes"` → `"+ t=2s  EndpointSlice updates all nodes"`.
  - Step 8 `changes`: `"~ EndpointSlice finishes draining checkout-3 IP everywhere"` → `"~ EndpointSlice propagation drops checkout-3 IP on all nodes"`.
  - Step 10 takeaway 4: `"while EndpointSlice and kube-proxy drain across nodes"` → `"while EndpointSlice and kube-proxy update across nodes"`.

## 2. Learnability & Diagram Polish

- **Terms (`<span class="term">`):** `readinessProbe` (Step 2), `livenessProbe` (Step 4), `startupProbe` (Step 5), `SIGTERM` (Step 7), `graceful shutdown` and `preStop` (Step 8), `SIGKILL` (Step 9) — all defined on first use, never referenced undefined earlier.
- **Voice & layout:** All prose sentences ≤ 25 words; body lengths 58–84 words; typographic quotes/apostrophes (`’`) and `→`, zero em dashes. `next` callout in Step 10 matches `DaemonSets, Jobs & CronJobs` in `content/k8s/subject.js`.
- **Step 5 (`Startup`) link clarity:** `toP3` label `'paused'` → `'withheld'` so Service traffic gating matches Step 2 while `startupProbe` holds back readiness/liveness checks.

## 3. Quiz Review

- **Quiz 4 option 1 fix:** `"After 30 s total, kubelet sends SIGKILL and exits with 137"` → `"At 30 s total, SIGKILL kills the container (exit code 137)"` (fixes subject grammar so the container, not `kubelet`, exits with `137`; length stays 57 chars vs 59/58).
- All 4 questions test scenario understanding with unambiguous answers at varied positions (`[1, 0, 2, 1]`), balanced option lengths (`[54,62,56]`, `[61,56,51]`, `[59,59,59]`, `[59,57,58]`), and clear `why` explanations.

## 4. Verification Commands & Output

```sh
npm run validate -- k8s/probes-lifecycle
# ✓  k8s/probes-lifecycle (10 steps)
# 1 lessons checked, 10 steps · 0 errors · 0 warnings

npm run facts -- k8s
# 269 mentions of known names · 0 names not in k8s/facts/k8s-reference.json

npm run content -- k8s/probes-lifecycle --all
# 1 lesson · 0 likely mistakes (!) · 0 to review (·)
```

Inspected desktop screenshots (`1440×900`) for Steps 1–10 and mobile (`390×844`) for Step 8 in `/tmp/shots-review-probes-lifecycle`; re-shot and verified edited Steps 5, 7, 8, 10 desktop and Step 8 mobile, then deleted all temporary screenshot folders.
