# Writer notes: `k8s/crds-operators`

12 steps (plan had 10). Added: a validation step (4, schema + CEL transition rule) and split the plan's
"cluster-wide CRD risk" into scope (9) and versions/conversion (10), because the lab produced exact,
teachable failures for both.

Shared world: `orders-db` StatefulSet and Patroni/Zalando continuity from `statefulsets`. The
`PostgresCluster` kind in group `shop.harbor.io` is Harbor Shop's own stand-in (same group as the
`orders` CR in `rbac`); the lesson says real operators ship their own CRD (Zalando: `postgresqls.acid.zalan.do`,
kind `postgresql`). Pod roles/versions, `orders-db` Service name and the `~30 s` failover are illustrative
(the callout says so). Generation numbers in the story (1 → 2 → 4) follow the story's own spec edits.

## How claims were checked

Lab: throwaway `rancher/k3s:v1.35.11-k3s1` container `w-crd-k3s` (127.0.0.1:16473, own compose project
in scratchpad), removed with its volume. kubectl client 1.33.

| Claim (step) | Evidence |
| --- | --- |
| CRD `apiextensions.k8s.io/v1` creates `/apis/shop.harbor.io/v1`, `Established`, short name works (2) | `kubectl apply` CRD; conditions `NamesAccepted`, `Established`; `kubectl api-resources` lists `postgresclusters pgc shop.harbor.io/v1 true PostgresCluster` |
| CRD object cluster-scoped; kinds Namespaced or Cluster (2, 9) | `kubectl api-resources`: `customresourcedefinitions … false`; CRD `scope` field |
| CR stored, default `storage: 20Gi` filled, nothing created, READY blank (3) | `kubectl get pgc -o yaml`; `kubectl get all -n prod` → “No resources found”; printer column empty |
| Structural schema required in v1; unknown fields pruned (4) | kubernetes.io “Extend the Kubernetes API with CRDs” (structural schema, field pruning); lab: `--validate=false` with `replicaz` → stored spec without it; strict kubectl → `strict decoding error: unknown field "spec.replicaz"` |
| `minimum: 1`, `pattern`, CEL rule, transition rule, exact message, 422 (4) | lab: `instances: 0` → “should be greater than or equal to 1”; `16.10` → `The PostgresCluster "orders-db" is invalid: spec.version: Invalid value: "16.10": major version cannot go down`; `-v=6` showed `422 Unprocessable Entity`; `17.6 → 17.7` accepted |
| Validation rules GA 1.29; `oldSelf` = transition rule; never on create (4) | same docs page (“Stable since Kubernetes v1.29”; transition rules section); lab: creating `old-db` at `16.4` accepted |
| Operator = custom resource + controller; examples (5) | kubernetes.io “Operator pattern” and “Custom Resources” (custom controllers → declarative API); kubebuilder in the docs' list |
| `Reconcile(ctx, req)`; `RequeueAfter` (5) | controller-runtime `pkg/reconcile/reconcile.go` (main) |
| Zalando CRD name/kind, StatefulSets, Patroni, logical-backup CronJob, master + `-repl` Services (5, 7) | `zalando/postgres-operator` `manifests/postgresql.crd.yaml`, README, `docs/quickstart.md`, `docs/administrator.md` |
| Status subresource semantics; generation not bumped by status (6) | docs “Subresources” (quoted: main resource ignores status; /status ignores all but status; generation increments except metadata/status); lab: main patch with status → “patched (no change)”; `--subresource=status` → patched, generation unchanged; spec patch → generation +1 |
| RBAC `postgresclusters/status` separate (6) | lab: Role with patch/update on `postgresclusters` → `cannot get resource "postgresclusters/status"` (Forbidden) |
| `+kubebuilder:subresource:status` (6) | kubebuilder book `reference/generating-crd.md` |
| Patroni `ttl` default 30 s (7) | patroni `docs/dynamic_configuration.rst` (“Default value: 30”) |
| CloudNativePG operator drives failover (7) | cloudnative-pg `docs/src/failover.md` (controller initiates failover; `failoverDelay` default 0) |
| Rolling minor upgrade replicas first, switchover, primary last; Zalando switch “usually less than 5 seconds” (8) | Zalando `docs/administrator.md` “Minor and major version upgrade”; cloudnative-pg `docs/src/rolling_update.md` |
| Deleting CRD deletes all CRs; recreated CRD empty; returned in ~0.2 s (9) | docs (quoted); lab: `time kubectl delete crd` 0.157 s, then `/apis/shop.harbor.io/v1/postgresclusters` → `items: []` |
| `strategy: None` only rewrites apiVersion; renamed field lost via v2; storedVersions (10) | docs “Versions in CustomResourceDefinitions”; lab: added v2 (storage) renaming `instances → replicas`: `storedVersions ["v1","v2"]`; v2 read showed `{"storage","version"}` only; `kubectl replace` through v2 → v1 read lost `instances` |
| Can't drop a version still in storedVersions; can stop serving it (10, 11) | lab: re-applying v1-only CRD → `status.storedVersions[1]: Invalid value: "v2": missing from spec.versions; v2 was previously a storage version, and must remain in spec.versions until a storage migration …`; v1 storage + v2 `served: false` accepted, discovery lists only v1 |

## Doubts left open

- `~30 s` failover is Patroni's default ttl as an order of magnitude, not measured (no operator run in the lab).
- Replacing through v2 succeeded despite v2 `required: [replicas]` (likely validation ratcheting, GA 1.33); not
  claimed in the lesson.
- Whether Zalando sets ownerReferences by default is not claimed; ownerReferences are attributed to the
  lesson's stand-in operator only.
