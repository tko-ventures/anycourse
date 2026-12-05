# Review: `k8s/crds-operators`

Reviewed `content/k8s/lessons/crds-operators.js` independently against a fresh `rancher/k3s:v1.35.11-k3s1` lab (own container `rv-crd-k3s`, 127.0.0.1:16473, removed with its volume; kubectl 1.33 client), kubernetes.io CRD / CRD versioning / operator pattern docs, Patroni `docs/dynamic_configuration.rst`, Zalando `docs/administrator.md` and `pkg/cluster/pod.go`, CloudNativePG `docs/src/rolling_update.md`, and continuity with `statefulsets.js` and `reconciliation-controllers.js`.

## 1. Facts verified (lab re-run, not copied from writer notes)

- **Step 3:** CR stored with schema default `storage: 20Gi`; `kubectl get all -n prod` → “No resources found”; `READY` printer column blank.
- **Step 4 (CEL transition rule):** `int(self.split('.')[0]) >= int(oldSelf.split('.')[0])` compiles on 1.35 (CEL strings `split`). Patch to `16.10` → `422 Unprocessable Entity`, message exactly as the panel: `The PostgresCluster "orders-db" is invalid: spec.version: Invalid value: "16.10": major version cannot go down`. Creating `old-db` at `16.4` accepted (transition rules skip create). `17.6 → 17.7` accepted.
- **Step 6 (status subresource):** main-resource patch of `.status` → `patched (no change)`; `--subresource=status` → patched, generation unchanged; spec patch → generation 1 → 2. Role with `get,list,patch,update` on `postgresclusters` → `Forbidden … cannot get resource "postgresclusters/status"`; `kubectl auth can-i patch … --subresource=status` → `no`.
- **Step 7:** Patroni `ttl` default 30 (min 20), `loop_wait` default 10. CNPG: operator initiates failover.
- **Step 8:** Zalando “The switch should usually take less than 5 seconds, still clients have to reconnect”; `recreatePods` recreates replicas, then switchover, then old master. CNPG rolls replicas highest serial first (its default `primaryUpdateMethod` is `restart`, so “switchover” is the Zalando / stand-in behaviour).
- **Step 9:** `kubectl delete crd` returned in 0.19 s; objects in `prod` and `analytics` gone; recreated CRD lists `items: []`.
- **Step 10 (`strategy: None`, storedVersions):** adding v2 as storage → `storedVersions ["v1","v2"]`, `conversion {"strategy":"None"}`; read via v2 → `{storage, version}` only; replace via v2 → v1 read lost `instances`. Dropping v2 from `spec.versions` refused with `…must remain in spec.versions until a storage migration ensures no data remains persisted in v2 and removes v2 from status.storedVersions` (the callout paraphrases this message). v1 storage + v2 `served: false` accepted.

## 2. Errors fixed

- **#10 / #11 / #12 generation:** the replace through v2 that erased `instances` did **not** bump `metadata.generation` (lab: 1 stayed 1 on a clean `test-db`; 2 stayed 2 on `orders-db`), because the old object read through v2 equals the new one. Re-applying the Git manifest then bumped it once. So the story is 1 → 2 → 3, not 4: `gen 4 = obs 4` → `gen 3 = obs 3` (step 11 metric + changes, step 12 metric). Step 10 body gains “`generation` did not even move.” — a sharp point: observedGeneration cannot reveal this loss.
- **#7 callout:** “~30 s here is Patroni’s default lock ttl plus promotion” → “an order of magnitude, not a measurement: the 30 s ttl, Patroni’s 10 s loop, then promotion” (ttl alone is already ~30 s; detection also depends on `loop_wait`).

## 3. Learnability / continuity

- **#1:** “Everything Postgres-specific is still a runbook” → “As the StatefulSets lesson warned, …” (that lesson’s last step named exactly these operator jobs).
- **#6:** generation/observedGeneration no longer re-explained; now “As in the Controllers lesson, the operator copies the `metadata.generation` it acted on into `status.observedGeneration` …”.

## 4. Quiz

All four checked against the lab; answers at positions [1, 2, 0, 2], one defensible answer each. No changes.

## 5. Open doubts

- `~30 s` failover remains illustrative (no operator run).
- Step 11 “re-applies from Git” works with client-side `kubectl apply` (lab: `instances` restored, generation +1). Server-side apply failed in the lab with `failed to convert new object: .spec.instances: field not declared in schema` while a v2 `managedFields` entry existed (after a merge patch it succeeded). Not claimed in the lesson; worth knowing if a later lesson uses SSA/GitOps here.
- Lab trap: kubectl’s discovery cache (`~/.kube/cache`) keyed by host:port kept a stale `v2` from the writer’s cluster on the same port; use `--cache-dir` per lab.

## 6. Verification

```sh
npm run validate -- k8s/crds-operators   # 12 steps · 0 errors · 0 warnings
npm run content -- k8s/crds-operators --all   # 0 likely mistakes (!) · 0 to review (·)
```

Desktop shots of all 12 steps (read 4, 7, 8, 10, 11) and phone `390x844` of steps 7 and 10, in a scratch dir, deleted after.
