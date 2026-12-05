# Review: `k8s/namespaces-labels`

Independent review of `content/k8s/lessons/namespaces-labels.js` against Kubernetes 1.35+ (`v1.35.11+k3s1` live lab and `kubectl v1.33.9` client + `kubernetes.io` docs and `kubernetes/kubernetes` `objectmeta.go`), `docs/REVIEW.md`, `docs/AUTHORING.md`, and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **Step 2 (`Collision`):** Changed `"kube-apiserver places it in default"` → **`"kubectl targets default"`** (`kubectl` resolves omitted `metadata.namespace` / `-n` from the active kubeconfig context to `default` before sending the namespaced REST request).
- **Step 5 (`Rigid names`):** Rephrased opening sentence (`"tries to route traffic by naming a specific Pod"`) to hypothetical **`"Suppose Harbor Shop’s checkout Service in prod tried to route traffic by naming a specific Pod"`**, avoiding the false impression that `Service` actually supports a Pod-name selector.
- **Step 6 (`Labels`) & Step 8 (`Annotations`):** Replaced `"indexed"` (`metadata.labels (indexed)` / `"non-indexed metadata"`) with **`"key-value pair ... used to identify and select objects"`**, **`metadata.labels (for selection)`**, and **`"non-identifying metadata"`**, matching Kubernetes terminology without implying `etcd` indexes label keys in storage.
- **Step 7 (`Selectors`):**
  - Added `exists` alongside `in, notin` in body prose and Recap bullet 4 so the prose matches the `Set-based (in, notin, exists)` diagram panel.
  - Updated `checkout-s1m4q` sublabel to `env:staging · track:stable` and `Set-based` comment line to `# of 5 shown; matchExpressions / -l` so the `5 Pods` (`4` prod + `1` staging) and `4 Pods` (`track notin (canary)`) counts unambiguously match the diagram (in a live cluster, `track notin (canary)` with `-A` also matches Pods lacking `track`, verified in lab).
- **Step 8 (`Annotations`):** Fixed `"Label keys have a strict syntax: values cap at 63 characters..."` (which conflated keys and values) to state both limits explicitly: **keys allow an optional `253`-character domain prefix and `63`-character name, while values cap at `63` characters** (`key ≤ 253/63, val ≤ 63` in panel), and clarified forbidden characters (`spaces, colons, or multi-line text`).
- **Step 9 (`Cluster scope`):** Fixed `"querying them with -n prod ignores the flag or returns nothing"` → **`"kubectl ignores -n prod and lists them cluster-wide"`**. Verified empirically against `v1.35.11+k3s1` (`kubectl -v=6 get nodes -n prod` sends `GET /api/v1/nodes?limit=500` and returns cluster nodes).
- **Empirical checks verified on `v1.35.11+k3s1` (`kubectl v1.33.9`):**
  - Fresh cluster initializes `default`, `kube-system` (`kube-dns`), `kube-public`, `kube-node-lease` with auto-label `kubernetes.io/metadata.name=<name>`.
  - Label validation accepts 253-byte prefix + 63-byte name + 63-byte value; rejects 64-byte value, 64-byte name, and 254-byte prefix.
  - Annotation total size (`TotalAnnotationSizeLimitB = 256 * 1024 = 262,144` bytes via `--server-side` apply) accepts `262,144` bytes and rejects `262,145` bytes (`metadata.annotations: Too long: may not be more than 262144 bytes`).
  - `Service.spec.selector` rejects `matchExpressions` (`ServiceSpec.spec.selector of type string`), while `apps/v1` `Deployment` accepts `matchExpressions` (`NotIn`).
  - `kubectl api-resources --namespaced=false` confirms `Namespace`, `Node`, `PersistentVolume`, `StorageClass`, and `ClusterRole` are cluster-scoped.

## 2. Learnability, Terms & Diagram Polish

- **Glossary (`engine/digest.js`):** Rewrote Step 8's `<span class="term">annotation</span>` sentence (`"An annotation stores non-identifying key-value metadata under metadata.annotations for tools and controllers rather than Pod selection."`) so the standalone glossary entry defines the term cleanly. Verified zero duplicate `<span class="term">` definitions against `why-k8s`, `cluster-architecture`, and `pods-containers`.
- **`changes` & prose:** Dropped unchanged `'~ Network isolation no (kept steady)'` from Step 5 `changes` and clarified `'+ Service · checkout targeting terminated checkout-4d2a1'`. Tightened Steps 3, 5, 6, 8, 9, and 10 (`56–91` body words per step, `0` sentences > 25 words, `0` em dashes, `0` straight quotes in prose).
- **Diagram colors (Step 9–10):** Changed `clusterPanel` (`Cluster-scoped (no -n flag)`) lines from `! ` (failure red) to `> ` (accent blue) so healthy cluster-scoped resources do not use failure-only red.
- **`next` callout (Step 10):** Verified exact match to next lesson title **`ReplicaSets, Deployments & Rollouts`**.

## 3. Quiz Changes

- **Q3:** Replaced `'Put track=canary in annotations so the Service ignores it'` (ambiguous because `app.kubernetes.io/name=checkout` would still match the canary Pod) with **`'Use set-based track notin (canary) in Service.spec.selector'`** and updated `why` to note `Service` does not support set-based `notin` selectors.
- **Q4:** Tightened stem (`"check which Nodes have free capacity"`), Option 0 (`"scope Node queries to -n prod"`), and `why` (`"forbid colons or slashes"` instead of `"restrict punctuation"`, and explaining `-n prod` cannot scope Nodes to one Namespace).
- Final quiz distribution: answer positions `[1, 2, 0, 1]`, option length ratios `1.03–1.08`.

## 4. Verification Commands & Output

```sh
npm run validate -- k8s/namespaces-labels
# ✓  k8s/namespaces-labels (10 steps)
# 1 lessons checked, 10 steps · 0 errors · 0 warnings

npm run facts -- k8s
# 238 mentions of known names · 0 names not in k8s/facts/k8s-reference.json

npm run content -- k8s/namespaces-labels --all
# 1 lesson · 0 likely mistakes (!) · 0 to review (·)
```

Visual inspection completed across Steps 1–10 desktop (`1440×900`) and Step 7 phone (`390×844`), including single-step re-verification on Steps 7, 8, 9, 10 and phone Step 7 after edits; temporary `/tmp/shots-review-namespaces-labels` directory deleted and local `k3s` lab torn down (`docker compose ... down -v`).
