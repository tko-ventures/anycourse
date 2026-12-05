# Review: `k8s/pods-containers`

Reviewed `content/k8s/lessons/pods-containers.js` against Kubernetes 1.35+ primary documentation (`kubernetes.io/docs`), `content/k8s/subject.js`, `content/k8s/facts/k8s-reference.json`, `notes/k8s/plan.md`, `docs/REVIEW.md`, and `docs/AUTHORING.md`.

## 1. Factual & Metric Fixes

- **Step 2 (`Fat image`):** `"Both helpers also share one PID 1 process supervisor"` → `"All three processes also share one container lifecycle (PID 1)"` (in a single-container image, `Storefront`, `envoy`, and `fluent-bit` all share one PID 1 supervisor / container lifecycle).
- **Step 3 (`Split Pods`):**
  - Metrics & panel arithmetic: `ips: 2` → **`3`** (`~ Shared IPs 1 → 3`, `splitPanel` `'! 2 Pod IPs...'` → `'! 3 Pod IPs instead of 1 shared IP'`, Step 4 `changes` `'~ Shared IPs 3 → 1'`) so the IP count matches the 3 separate Pods drawn (`envoy-4k2p`, `storefront-7b9d`, `fluent-bit`).
  - IP/subnet consistency: `fluentPod` sub `'10.244.2.19'` → **`'10.244.3.5'`** (`node-2` owns `10.244.2.0/24` and `10.244.2.19` collided with `pod2` in Step 9 while `fluentPod` sits outside `node-2`).
  - Callout accuracy (`kubernetes.io/docs/concepts/workloads/pods/`): narrowed `"Separate Pods cannot share memory, loopback sockets, or node-local scratch files."` → `"By default, each Pod has its own IP and isolated disks. Separate Pods cannot share Pod localhost sockets or an emptyDir scratch disk."` (avoids overclaiming against explicit `hostIPC`/`hostNetwork`/`hostPath` opt-outs while keeping `volumes` defined at Step 4).
- **Step 4 (`Pod sandbox`):**
  - Added IPC namespace sharing and default PID isolation (`shareProcessNamespace: true`) in the callout (`kubernetes.io/docs/concepts/workloads/pods/` and `.../share-process-namespace/`): `"Containers in a Pod also share an IPC namespace. Each keeps its own root filesystem, cgroups, and PID namespace unless shareProcessNamespace: true is set."`
  - Explained why `Sidecar ready` turns `unordered` by noting both containers run in regular `spec.containers` with no startup order yet.
- **Step 5 (`Startup race`):** Clarified paragraph 1 so the migration race does not presuppose an unintroduced migration container (`"Even if you add a migration container to spec.containers, Kubernetes starts all entries concurrently, so Storefront boots first."`). Verified `CrashLoopBackOff` backoff (`10 s, 20 s, 40 s…` capped at `300 s` / `5 min`, reset after `10 min` healthy run) against `kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/`.
- **Step 6 (`Init order`):** Verified sequential `initContainers` exit `0` gate and retry rule (`restartPolicy: Never` marks the Pod failed instead of retrying) against `kubernetes.io/docs/concepts/workloads/pods/init-containers/`.
- **Step 7 (`Job hangs`):** Removed inaccurate back-reference (`"Remember earlier fluent-bit lived in regular spec.containers"` — Steps 4–6 showed only `envoy` and `Storefront`) and strengthened `<span class="term">Job</span>` definition in place (`"a finite workload meant to finish and exit"`).
- **Step 8 (`Native GA`):** Verified native sidecars (`spec.initContainers` with `restartPolicy: Always`: alpha 1.28, beta 1.29, GA 1.33+) against `kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/`: sequential start gated on process start / `startupProbe` (while `readinessProbe` gates Pod `Ready` status), independent restarts even on `Job` Pods, and reverse-order teardown after all main containers stop. Refined `"passes startup checks"` → `"passes its startupProbe (if set)"`.
- **Step 9 (`Co-schedule`):** Clarified callout to `"separate Deployment or per-node DaemonSet"` (since `DaemonSet` is taught in Module 2) and split sentence boundaries cleanly under 25 words.
- **Step 10 (`Recap`):** Added `IPC namespace` alongside `network namespace` in takeaway 1; verified `next` callout matches `Namespaces, Labels & Selectors` in `content/k8s/subject.js`.

## 2. Learnability, `changes` & Diagram Polish

- **Step 4 & Step 9 `changes`:** Removed meta-comment `'(saved for Job steps)'` from `'− Pod · fluent-bit'` in Step 4, and clarified `'− Job loop, analytics-export, Job fluent-bit, /var/log volume'` in Step 9.
- **Diagram geometry (visual inspection):**
  - Step 3 (`logFail`): adjusted `mid: 0.56, labelAt: 0.67` so `no /var/log` sits clearly above `SQL` and away from `node-2`'s border.
  - Steps 4–6: shifted `pod` (`x: 362, w: 404`), `envoy` (`250`), `storefront` (`466`), `vol`/`init`, and Step 5 `dbLink` (`label: 'err', labelAt: 0.78`) so the failed SQL label clears both `Storefront`'s `✗` badge and `dbLink`'s `✗` marker without touching `Orders DB`.

## 3. Quiz Review

- Kept all 4 scenario-based questions (`answer` positions `[1, 2, 0, 1]`, option lengths `67/66/63`, `63/61/63`, `84/79/80`, `67/65/63`). Each question has one unambiguous answer, plausible distractors, and accurate `why` explanations aligned with Kubernetes 1.35+.

## 4. Verification Commands & Output

```sh
npm run validate -- k8s/pods-containers
# ✓  k8s/pods-containers (10 steps)
# 1 lessons checked, 10 steps · 0 errors · 0 warnings

npm run facts -- k8s
# 232 mentions of known names · 0 names not in k8s/facts/k8s-reference.json

npm run content -- k8s/pods-containers --all
# 1 lesson · 0 likely mistakes (!) · 0 to review (·)
```

Screenshots inspected across Steps 1–10 desktop (`1440×900`) and Step 8 mobile (`390×844`) in `/tmp/shots-review-pods-containers`, re-verified on Steps 3, 4, 5, 6, 8, 9 (and phone Step 8) after edits, then deleted.
