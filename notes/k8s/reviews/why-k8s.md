# Review: `k8s/why-k8s`

Independent review of `content/k8s/lessons/why-k8s.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `content/k8s/facts/k8s-reference.json`, `content/k8s/lessons/cluster-architecture.js`, and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **#2 (Host crash): `connection-refused` / `refused` → `fails to connect` / `unreachable`**. A kernel-panicked VM stops responding rather than sending TCP RST (`ECONNREFUSED`), matching the `unreachable` box sublabel and `10.0.1.2` dead-IP quiz explanation.
- **#3 (SSH rescue): clarify why `vm-3` was touched and drop arbitrary threshold**. Explained that on-call tuned `vm-3`’s workers for the extra load and updated the runbook; replaced `"past ten services"` (unmeasured rule of thumb) with `"as services multiply"`.
- **#4 (Port clash): `crashes on startup` → `fails to start`**. With `docker run -p 8080:8080`, Docker’s host port binder rejects the second container before its process starts (`only one listener can bind vm-3:8080`). Added the missing `Storefront targets 3 backend slots` entry in `changes`.
- **#6 (Desired state): `Cluster API` → `Kubernetes API`**. Avoided naming collision with the unrelated Cluster API (CAPI) project while matching step 7’s opening (`"Behind the API sits the control plane"`).
- **#7 (Reconcile): explicit Pod network namespace isolation**. Stated that each Pod receives its own IP and isolated network namespace (kept un-termed so `k8s/pods-containers` retains the `network namespace` Glossary entry), aligning step 7 directly with quiz question 2.
- **#8 (Self-heal): `Self-healing in seconds` → `Automatic self-healing`**. Default Kubernetes node failure handling waits `50 s` (`--node-monitor-grace-period`, `Ready: Unknown` / `NotReady`) plus `300 s` (`unreachable` taint toleration) before evicting Pods (verified in `k8s/cluster-architecture` step 7 and `kubernetes.io` defaults). Updated step 8 body, panel title, callout (`once node heartbeats fail and endpoints update`), and steps 8–9 `changes` so lesson 1 does not contradict lesson 2.

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **Glossary sentence self-containment (`engine/digest.js`)**: Rewrote `<span class="term">` sentences for `replicas` (#1), `configuration drift` (#5), `Kubernetes`, `manifest`, `desired state` (#6), and `reconciliation loop` (#7) so each standalone glossary sentence defines the term while keeping every sentence ≤ 25 words and body lengths at 47–79 words.
- **Steps 4, 5, 8 diagram link routing (visual inspection)**: `s3b` and `b3` previously crossed straight through the dead `vm-2` / `node-2` zone (leaving `crashed`, `:8081`, and `new Pod` labels inside the dead zone). Tightened `vm` (`h: 90` at `y = 75, 182, 291`) and `kNode` (`h: 88` at `y = 79, 181, 289` inside `cluster` `h: 336`) to open a 19–20 px aisle between host 2 and host 3, routed `s3b` (`fromSide: 'b', toSide: 't', mid: 0.32, labelAt: 0.22–0.24`) and `b3` (`fromSide: 't', toSide: 'b', mid: 0.78`) cleanly through the aisle, and set `s1`/`s3`/`b1`/`b3` `mid` outside the cluster/VM borders.

## 3. Quiz Changes

- **Q1**: Replaced optimistic distractors (`Docker automatically drains traffic…`, `Storefront queues failed orders…`) with realistic cross-host misconceptions (`Docker takes several minutes to migrate containers…`, `Docker pauses healthy replicas…`) at balanced lengths (66 / 65 / 67 chars).
- **Q2**: Updated stem (`crashed there` → `clashed there`) and replaced the self-contradictory option (`forbids two Pods from sharing the same worker node`) with `'Each Pod joins a shared host network and shares one socket on 8080'` (69 / 67 / 71 chars).
- **Q3 & Q4**: Verified unambiguous single right answers, similar option lengths, varied positions (`1, 2, 0, 1`), and accurate `why` explanations.

## 4. Verification

- `npm run validate -- k8s/why-k8s` → `1 lessons checked, 10 steps · 0 errors · 0 warnings`
- `npm run facts -- k8s` → `190 mentions of known names · 0 names not in k8s/facts/k8s-reference.json`
- `npm run content -- k8s/why-k8s --all` → `1 lesson · 0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore` needed)
- `engine/digest.js` check → all 10 steps 47–79 words, 0 sentences > 25 words, 0 em dashes, 0 straight quotes, all 14 `<span class="term">` glossary definitions verified.
- Screenshots inspected across steps 1–10 (`1440x900`) and step 8 (`390x844` phone), including re-verification after the final edit; `/tmp/shots-review-why-k8s` deleted afterwards.
