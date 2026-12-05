# Writer notes: `k8s/statefulsets`

12 steps. The plan had 10: a partitioned-rolling-update step (7) was added, the plan's “node partition
hazard” and “no auto-delete” steps became one problem step (8) plus a recovery step (9), and step 1
became a true `setup` (one Pod, one disk) before the 3-replica `problem`.

Shared world: `orders-db-0` at `10.244.2.12` on `node-2` and the `orders-db` headless Service continue
`services-discovery`. Pod/node IPs, `20Gi` sizes, Deployment Pod hashes and `postgres:17.6 → 17.7` are
illustrative (both tags exist on Docker Hub). k3s itself used `10.42/16` Pods.

## How claims were checked

Lab: throwaway `rancher/k3s:v1.35.11-k3s1` server `w-sts-k3s` (127.0.0.1:16463) plus agent
`w-sts-k3s-agent` (hostname `node-2`), both removed with their anonymous volumes. Namespace `prod`,
headless Service `orders-db`, StatefulSet `orders-db` (3 × busybox, exec readiness on `/tmp/ready`
after `sleep 5`, `volumeClaimTemplates: data` on `local-path`).

| Claim (step) | Evidence |
| --- | --- |
| RWO attach conflict → `FailedAttachVolume`, “Volume is already used by pod(s)” (2) | k8s source `release-1.35` `pkg/controller/volume/attachdetach/reconciler/reconciler.go` (event reason `FailedAttachVolume`, message text; comment names “a ReplicaSet uses a PVC and has >1 replicas”). Not reproduced: local-path is node-local, so the lab has no multi-attach |
| Pod names `orders-db-N`, hostname = Pod name, label `apps.kubernetes.io/pod-index` (3) | `kubectl get pods --show-labels`; `hostname` / `hostname -f` in `orders-db-1` → `orders-db-1.orders-db.prod.svc.cluster.local` |
| PVC name `data-orders-db-N`; replacement keeps name and PVC, new IP, data kept (4) | `kubectl get pvc`; deleted `orders-db-1`: back with same name, claim `data-orders-db-1`, IP `10.42.0.8 → 10.42.0.12`, `/data/log` had both start lines |
| `volumeClaimTemplates` / `podManagementPolicy` immutable (4, 6) | patching `podManagementPolicy` → “updates to statefulset spec for fields other than 'replicas', 'ordinals', 'template', 'updateStrategy', 'revisionHistoryLimit', 'persistentVolumeClaimRetentionPolicy' and 'minReadySeconds' are forbidden” |
| Governing headless Service, you create it; per-Pod DNS `<pod>.<service>.<ns>.svc.cluster.local` (5) | kubernetes.io StatefulSet docs (Limitations; Stable Network ID); lab `nslookup orders-db-1.orders-db.prod.svc.cluster.local` and short name `orders-db-1.orders-db` followed the new IP |
| CoreDNS caches 30 s; negative caching (5) | StatefulSet docs; k3s Corefile `cache 30` |
| Defaults `OrderedReady`, `RollingUpdate` `partition: 0`, retention `Retain/Retain` | `kubectl get sts -o yaml` after apply without those fields |
| Ordered creation, reverse scale-down (6) | creation timestamps: `-0` 20:54:45 Ready 20:55:00, `-1` 20:55:00 Ready :10, `-2` :10 Ready :20 (panel shows 0/15/25/35 s); scale 3→1 watch: `-2` DELETED before `-1` got a deletionTimestamp |
| `Parallel` creates all at once (6) | re-created set with `Parallel`: all three `creationTimestamp` 21:03:07 |
| Rolling update highest ordinal first, delete-then-create, one at a time; `partition: 2` updates only `-2` (7) | `set image` with partition 2 → only `orders-db-2` on new image (`updatedReplicas: 1`); partition 0 → watch `DELETED -1, ADDED -1, DELETED -0, ADDED -0` |
| Forced rollback (7) | StatefulSet docs, “Forced rollback” |
| Default 300 s `not-ready`/`unreachable` tolerations; StatefulSet Pod stuck `Terminating`, Deployment Pod replaced (8) | Pod spec tolerations `tolerationSeconds: 300`; froze agent (`docker pause`) with 20 s tolerations on test Pods: Deployment Pod replaced on the server node at once, StatefulSet `pg-0` stayed `Terminating` 2+ min with no replacement |
| At-most-one semantics, force delete risk, delete Node / `--grace-period=0 --force` (8, 9) | kubernetes.io “Force Delete StatefulSet Pods” (quoted) |
| `out-of-service` taint, GA 1.28, force-deletes and detaches; remove it yourself; check node is off (9) | kubernetes.io “Node Shutdowns”, non-graceful section; lab: tainting frozen `node-2` `NoExecute` → `pg-0` Running on the other node within 20 s |
| Retention policy GA 1.32, defaults `Retain`; delete keeps PVCs; re-apply reattaches; `whenScaled: Delete` deletes (10) | docs feature state; lab: `kubectl delete sts` left 3 Bound PVCs; re-created set’s `orders-db-2` showed older `/data/log` lines; `whenScaled: Delete` + scale 3→2 removed `data-orders-db-2` within 15 s |
| Zalando postgres-operator drives StatefulSets (11) | its docs/README (manages StatefulSets, Patroni). CloudNativePG deliberately not used as the example (it manages Pods directly, unverified here) |

## Doubts left open

- The full taint key `node.kubernetes.io/out-of-service` is not in `content/k8s/facts/k8s-reference.json`,
  so the lesson says “the `out-of-service` taint” to keep `npm run facts` clean. Adding the key (and
  `statefulset.kubernetes.io/pod-name`) to the facts dump would allow naming it in full.
- `maxUnavailable` for StatefulSet rolling updates is left out: docs say beta only since 1.37.
- The lab froze the node with `docker pause`; it went `NotReady` (taint `not-ready`, not `unreachable`)
  after about 2 minutes, so no timing for NotReady detection is given in the lesson.
