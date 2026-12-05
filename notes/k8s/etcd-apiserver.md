# etcd-apiserver — how claims were checked

Lab: own container `w-etcd-k3s` (`rancher/k3s:v1.35.11-k3s1`, `server --cluster-init`, 127.0.0.1:26443),
embedded etcd **3.6.14** (from k3s logs: `"etcd-version":"3.6.14"`). Separate throwaway etcd clusters
from `quay.io/coreos/etcd:v3.6.6` (containers `w-etcd-m1..m5`, network `w-etcd-net`), driven by
`etcdctl`. All containers, the volume, the network and the pulled image were removed afterwards.
Docs read 2026-12-04/05 from kubernetes/website `main` (raw markdown) and etcd.io v3.6.

## Verified in the lab

| Claim (step) | Evidence |
| --- | --- |
| Objects live under `/registry/<resource>/<ns>/<name>`; 402 keys after one Deployment (1) | `etcdctl get /registry --prefix --keys-only` against k3s’s etcd (client certs from `/var/lib/rancher/k3s/server/tls/etcd/`, `--network container:w-etcd-k3s`) |
| resourceVersion = etcd mod_revision (5) | Deployment `checkout` `.metadata.resourceVersion` 661; `etcdctl get /registry/deployments/default/checkout -w json` → `mod_revision: 661` |
| 3 members: 1 stopped → put OK; 2 stopped → `etcdserver: request timed out`, linearizable get → `context deadline exceeded` (3) | stopped containers one by one; quoted errors verbatim (serializable get still returned the stale value; not used) |
| 4 members, 2 stopped → write fails; 5 members, 2 stopped → write OK, 3 stopped → fails (4) | same harness with 4 and 5 members |
| majority = floor(n/2)+1 table (4) | `node -e` for n = 1…7; matches etcd FAQ table |
| 409 Conflict on a stale PUT, message text (5) | `kubectl scale --resource-version=596` (moved to 618), then `kubectl replace` of the rv-596 copy → `-v=6` shows `PUT … status="409 Conflict"`; message verbatim |
| Watch events + BOOKMARK (7) | `GET /apis/apps/v1/namespaces/default/deployments?watch=1&resourceVersion=632&allowWatchBookmarks=true&timeoutSeconds=7` → MODIFIED rv 647, 651, 657, 661, then `BOOKMARK` rv 661 (card shows a subset) |
| List chunking returns `continue` + `remainingItemCount` | `GET /api/v1/pods?limit=2`; mentioned only implicitly |
| APF objects in `flowcontrol.apiserver.k8s.io/v1`; 8 priority levels; FlowSchemas and their levels (9) | `kubectl api-resources --api-group=flowcontrol.apiserver.k8s.io`, `kubectl get prioritylevelconfigurations,flowschemas` |
| node Leases → `system-node-high` → `node-high` (9) | FlowSchema rules: `coordination.k8s.io` `leases` + `nodes/status` for group `system:nodes` |
| ServiceAccount request → FlowSchema `service-accounts`, level `workload-low`; admin (system:masters) → `exempt` (9) | `X-Kubernetes-PF-FlowSchema-UID` / `-PriorityLevel-UID` response headers (`-v=8`) mapped to object UIDs; `kubectl auth whoami` showed `system:masters` for k3s admin |
| Nominal seats 98/98/245/49 (card), sum 602 ≈ 400+200 (9) | `apiserver_flowcontrol_nominal_limit_seats` metric |
| Default quota 2 GiB = 2147483648 bytes (10) | k3s log `"quota-backend-bytes":2147483648`; `etcdctl endpoint status` QUOTA 2.1 GB on both etcd builds |
| NOSPACE: with 16 MiB quota, 34th put of a ~400 KB value to one key → `mvcc: database space exceeded`; `alarm list` → `alarm:NOSPACE`; get still works (10) | loop of `etcdctl put` (300 000 random bytes, base64 ≈ 405 KB) |
| compact 34 → defrag: dbSize 16 474 112 → 421 888 bytes; alarm stays until `alarm disarm`; then put OK (11) | `endpoint status -w json` before/after; `alarm list` after defrag still listed NOSPACE |

## Verified in docs

- “Clusters using etcd 3 preserve changes in the last 5 minutes by default”; 410 Gone → clear cache, LIST, watch again; Reflector does list-then-watch; bookmarks via `allowWatchBookmarks=true`, not guaranteed at any interval (api-concepts).
- PUT with stale resourceVersion → `409 Conflict` (api-concepts, “Updates to existing resources”).
- Consistent (“most recent”) LISTs served from the watch cache with etcd ≥ 3.4.31/3.5.13; feature gate `ConsistentListFromCache` beta on 1.31, GA 1.34 (feature-gates/ConsistentListFromCache.md).
- ~2 KiB of JSON per Pod (api-concepts, chunking section) → used for the illustrative 6 MB LIST.
- `--etcd-compaction-interval` default 5m0s; `--max-requests-inflight` 400, `--max-mutating-requests-inflight` 200, summed under APF (kube-apiserver reference).
- APF GA v1.29; priority levels isolate, fair queuing within a level, `Reject` → HTTP 429; mandatory `exempt` FlowSchema covers `system:masters`; `global-default` is for e.g. non-privileged kubectl users; `workload-low` for other ServiceAccounts (flow-control).
- Odd member count; five-member cluster recommended in production (configure-upgrade-etcd). etcd FAQ: odd sizes, “probably should have no more than seven”, larger clusters write slower.
- etcd: default quota 2 GiB, 8 GiB suggested maximum (dev-guide/limit); NOSPACE → only reads and deletes; recovery = compact, defrag, `alarm disarm`; defrag blocks the member and is per member (op-guide/maintenance).
- HA: each control-plane node runs kube-apiserver, exposed via a load balancer (kubeadm ha-topology).

## Illustrative / doubts

- Labelled illustrative in the lesson: 60 agents / 3 000 Pods / 30 LISTs/s / ~175 MB/s (step 6), the 500-worker report job (steps 8–9), Harbor Shop’s zones.
- Step 8 describes the pre-APF behaviour (two in-flight limits, no isolation) as a hypothetical; APF is on by default in 1.35. Real 429s were not reproduced in the lab.
- “The watch cache is kept current by its own etcd watch” is from the docs’ description of the watch cache mirroring etcd plus progress notifications; the exact number of etcd watches per apiserver was not measured.
- The 409 lab used `kubectl scale --resource-version` for the first writer (client-side precondition, then a PUT); the 409 itself was the server’s answer to `kubectl replace`.
