# Writer notes: `k8s/reconciliation-controllers`

12 steps. The plan had 10. Two technique steps were added because the brief asked for them:
`generation` / `observedGeneration` (4) and leader election through a Lease (5). The plan’s
“orphaned Pods” problem became a technique step (6, ownerReferences + background GC) and a tradeoff
step (7, `--cascade=orphan` / foreground), both seen in the lab instead of a hypothetical.

Shared world: Checkout Deployment → ReplicaSet → Pods (`checkout-a…e`, names follow
`cluster-architecture`), a `LoadBalancer` Service, and a backup operator’s `DbBackup` in `staging`.
Illustrative: the LB IP `203.0.113.10` (documentation range), the `harbor.shop/bucket-cleanup`
finalizer and `DbBackup` CRD, holder identity `cp-1_9dd6…`, and the `pod-restarter` script.
Metric “Left behind” counts things still existing after their owner went (step 7: RS + 4 Pods = 5;
steps 8 and 11: one cloud resource).

## How claims were checked

Lab: throwaway `rancher/k3s:v1.35.11-k3s1` server `w-ctrl-k3s` (127.0.0.1:16481), plus a second
one `w-ctrl-k3s-ha` (127.0.0.1:16482) started with `--cluster-init`, both removed with volumes.
Namespace `prod`, `kubectl create deployment checkout --image=registry.k8s.io/pause:3.10 --replicas=3`.

| Claim (step) | Evidence |
| --- | --- |
| Controllers are control loops that move current state toward desired; act via the API server; run in kube-controller-manager (1) | kubernetes.io “Controllers” (quoted: “controllers are control loops that watch the state of your cluster…”, “Built-in controllers manage state by interacting with the cluster API server”) |
| Level-based, edge-triggered only an optimisation (2, 3) | design principles (kubernetes/design-proposals-archive `architecture/principles.md`: “Functionality must be level-based… Edge-triggered behavior must be just an optimization”); API conventions: “level-based rather than edge-triggered” |
| Informer = list then watch, local cache; resume from last resourceVersion; `410 Gone` → clear cache and re-list; client-go Reflector (3) | kubernetes.io “API Concepts”, Efficient detection of changes and 410 Gone sections; sample-controller `docs/controller-client-go.md` |
| Resync every 12–24 h, `--min-resync-period` default `12h0m0s` (3) | kube-controller-manager reference: “resync period in reflectors will be random between MinResyncPeriod and 2*MinResyncPeriod” |
| Spec change bumps `metadata.generation`; status writes do not; controller writes `observedGeneration` (4) | lab: new Deployment `1 1`; `kubectl scale` → `3 3` (generation and observed); API conventions definitions. Note: an annotation change also bumped the Deployment’s generation (1 → 2 after `kubectl annotate`), so the lesson does not claim metadata edits leave it alone |
| `kubectl rollout status` compares generation with observedGeneration, message “Waiting for deployment spec update to be observed” (4) | kubectl source `pkg/polymorphichelpers/rollout_status.go` lines 75 and 91 |
| Lease `kube-controller-manager` in `kube-system`, `coordination.k8s.io/v1`, `leaseDurationSeconds: 15`, renewed about every 2 s (5) | HA lab: `kubectl -n kube-system get lease kube-controller-manager -o yaml`; `renewTime` sampled 22:57:45.85, :49.86, :53.87, :55.87, :57.88, :59.88. Flags from kube-controller-manager reference: `--leader-elect` true, lease 15s, renew deadline 10s, retry 2s, resource name/namespace. Single-server k3s runs with `--leader-elect=false` (no such Lease), which is why the HA container was needed |
| ownerReferences Pod → ReplicaSet → Deployment, `controller: true`, `blockOwnerDeletion: true` (6) | lab: `kubectl get rs,pods -o jsonpath='{..ownerReferences}'` |
| Background is the default; owner gone at once, GC deletes dependents (6, 7) | kubernetes.io “Garbage Collection” and “Use Cascading Deletion”; `kubectl delete --help`: “Defaults to background”; lab: right after `kubectl delete deploy checkout --wait=false` the Deployment and RS were gone and 3 Pods showed `Terminating` |
| `--cascade=orphan` keeps RS + Pods, strips RS ownerReference, Pods keep theirs; re-create adopts RS (7) | lab: RS `owners=` empty, Pods still name the RS; re-created Deployment, same RS (48 s old) owned by Deployment again |
| Foreground sets `foregroundDeletion` finalizer and deletionTimestamp on owner (7) | lab `--cascade=foreground --wait=false`: Deployment and RS both `["foregroundDeletion"]`; docs |
| LoadBalancer Service gets `service.kubernetes.io/load-balancer-cleanup` (8, 9) | lab: `kubectl get svc checkout -o jsonpath='{.metadata.finalizers}'`. In k3s the LB is a `svclb-*` DaemonSet in `kube-system` with no ownerReferences (deleted with the Service) |
| Delete with finalizers sets `deletionTimestamp`, object stays until list empty; cannot add finalizers after (9) | docs “Finalizers”; lab ConfigMap with `harbor.shop/cloud-lb`: deletionTimestamp set, object kept; adding a finalizer → “Forbidden: no new finalizers can be added if the object is being deleted”; patching finalizers to null → object gone |
| kubectl prints “deleted” then waits for finalizers by default (9) | lab: `kubectl delete cm w2 --timeout=5s` printed `configmap "w2" deleted` then `timed out waiting for the condition`; `--wait=true` help text “This waits for finalizers” |
| Namespace stuck `Terminating`, condition `NamespaceFinalizersRemaining` naming the finalizer (10) | lab: CRD `dbbackups.harbor.shop`, CR with `harbor.shop/bucket-cleanup` in `team-a`, `kubectl delete ns`: `Terminating`, condition message “Some content in the namespace has finalizers remaining: harbor.shop/bucket-cleanup in 1 resource instances”; removing the finalizer → namespace gone |
| Remove finalizers by hand only when their purpose is done another way (11) | docs “Finalizers”, quoted warning |

## Doubts left open

- The docs say a DELETE on an object with finalizers returns `202 Accepted`; the lab’s ConfigMap
  delete logged `200 OK`. The lesson does not state a status code.
- “A standby takes over after 15 s” simplifies: candidates wait `leaseDurationSeconds` after the last
  renewal they observed, so takeover is up to about 15 s plus a retry period.
- The service controller that adds the LB finalizer is described as part of `cloud-controller-manager`
  (k3s: `k3s-cloud-controller-manager`, with `-service` disabled in kube-controller-manager). Managed
  clouds may differ in where it runs; not checked per provider.
- No LB cost is given (the plan’s “$20/month” was not verified).
