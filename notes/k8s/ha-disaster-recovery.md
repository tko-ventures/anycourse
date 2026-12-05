# ha-disaster-recovery — how claims were checked

Lab: own container `w-dr-k3s` (`rancher/k3s:v1.35.11-k3s1`, `server --cluster-init --disable=traefik`,
127.0.0.1:26443, volume `w-dr-lab_w-dr-data`), compose project `w-dr-lab` from a fresh `/tmp` directory.
Embedded etcd **3.6.14** (k3s log `"etcd-version":"3.6.14"`). Upstream tools from
`quay.io/coreos/etcd:v3.6.14` run with `--network container:w-dr-k3s` and k3s's etcd client certs.
Velero **v1.19.0** CLI from `velero/velero:v1.19.0`, server + `velero-plugin-for-aws:v1.15.0`
(compatibility matrix in the plugin README), node-agent, Kopia file system backup. Object storage:
SeaweedFS 4.01 S3 gateway as a Pod (MinIO images could no longer be pulled from Docker Hub or quay.io).
Workload: namespace `prod` with Deployment `checkout` (2× pause), Pod `orders-db-0` (busybox) writing
`/data/orders.txt` on PVC `data-orders-db-0` (local-path; `volumeType: local` annotation for the Velero run,
because Velero FSB does not support hostPath volumes). Everything (containers, network, volume, the two
pulled images, temp dirs) was removed afterwards. Docs read 2026-12-05.

## Verified in the lab

| Claim (step) | Evidence |
| --- | --- |
| `k3s etcd-snapshot save` exists; defaults: schedule `0 */12 * * *`, retention 5, dir `${data-dir}/server/db/snapshots` (5, not stated numerically in lesson) | `k3s etcd-snapshot --help`, `k3s server --help`; `save --name before-delete` → file 1 314 848 bytes, also listed as an `ETCDSnapshotFile` object |
| `etcdctl snapshot save` works against k3s's etcd; `etcdutl snapshot status` → rev 740, 417 keys, 1.4 MB (5 callout) | ran both |
| etcdctl 3.6.14 has **no** `snapshot restore` (only `save`); `etcdutl snapshot restore --data-dir` works (5 callout) | `etcdctl snapshot --help` lists only `save`; `etcdctl snapshot restore` prints help; etcdutl wrote `member/snap` + `member/wal` |
| Deleting namespace `prod` deleted the PVC and, with `reclaimPolicy: Delete`, the PV and its data dir (4) | `kubectl get pv` → none; `/var/lib/rancher/k3s/storage/` empty |
| Restore = stop server, run `server --cluster-reset --cluster-reset-restore-path=<snap>`, then start normally; k3s says "restart without --cluster-reset flag now" (5) | one-off container on the same volume, network and hostname (first try on another network failed: member peer URL mismatch, "this server is not a member of the etcd cluster") |
| After restore: `prod` Active, `deployment/checkout` 2/2, `pvc/data-orders-db-0` Bound to the old PV, `orders-db-0` stuck `ContainerCreating`, event `FailedMount … path "/var/lib/rancher/k3s/storage/pvc-408f…_prod_data-orders-db-0" does not exist` (5, panel) | `kubectl get`, `describe`, events; API answered 8 s after start |
| ConfigMap `promo-after-snapshot`, created after the snapshot, absent after restore (5) | `kubectl -n prod get cm` |
| Velero backup `prod-1 --include-namespaces prod --default-volumes-to-fs-backup` → Completed, 29/29 items, PodVolumeBackup 33 bytes via `kopia`, ~7 s (6) | `kubectl -n velero get backups.velero.io`, `podvolumebackups` |
| Default expiry 30 days: `prod-1` started 2026-12-05T00:04:01Z, expiration 2027-01-04T00:04:01Z (7 panel) | backup `.status.expiration` |
| Order written after backup lost; restore `--from-backup prod-1` Completed (10/10 items) in ~8 s, new PV name, data `order-1001 order-1002 order-1003`, init container `restore-wait` injected (6) | `velero restore create --wait`, `cat /data/orders.txt`, Pod spec |
| `--namespace-mappings prod:prod-drill` restored a second copy beside `prod` with the same 3 orders (11) | `kubectl -n prod-drill exec … cat` |
| `velero schedule create prod-hourly --schedule="0 * * * *" --include-namespaces prod --ttl 168h` valid; spec `ttl: 168h0m0s`; no backup created in the 13 min after creation (7) | `kubectl -n velero get schedules.velero.io -o jsonpath={.spec}`, `get backups` |
| Default Pod tolerations `node.kubernetes.io/not-ready` / `unreachable`, 300 s (not used in final text) | Pod spec in lab |

## Verified in docs

- kubernetes.io configure-upgrade-etcd (raw markdown, `main`): built-in snapshot via `etcdctl snapshot save`; restore with `etcdutl --data-dir … snapshot restore`; etcdctl restore/status "deprecated since etcd v3.5.x and slated for removal from etcd v3.6"; caution: stop *all* API servers, restore all etcd instances, restart API servers; recommends restarting scheduler, controller-manager, kubelet; five-member cluster recommended (not repeated here).
- kubeadm ha-topology: stacked (default, each control-plane node has a local etcd member, ≥3 nodes) vs external etcd (≥3 control-plane + ≥3 etcd hosts) → "at least six hosts" (3 callout).
- best-practices/multiple-zones: spread control-plane components over ≥3 zones; zone labels on PVs + scheduler keeps Pods in the volume's zone; Kubernetes has no zone-aware networking by itself.
- AWS EBS docs: "By default, an Amazon EBS volume stores your data in a single Availability Zone" (multi-AZ volumes now exist, hence "by default" in step 2); volume and instance must be in the same AZ.
- Route 53 docs: failover routing policy = active-passive; primary while healthy, secondary when all primaries unhealthy (9).
- volume-snapshots: deleting a VolumeSnapshot with `deletionPolicy: Delete` deletes the storage snapshot with the VolumeSnapshotContent (4).
- taint-and-toleration: automatic 300 s tolerations (checked, not used).
- Velero v1.19 docs: how-velero-works (backups via API server → tarball in object storage; default TTL 30 days; schedule's first backup at the next interval; restore skips existing resources by default); file-system-backup (Kopia; hostPath unsupported; `restore-wait` init container); csi (VolumeSnapshot via VolumeSnapshotClass labelled `velero.io/csi-volumesnapshot-class`; "only Kubernetes objects are uploaded"; some drivers' snapshots not durable / same storage location) → step 6 callout; csi-snapshot-data-movement (`--snapshot-move-data` moves snapshot data to the backup storage location); restore-reference (`--namespace-mappings`, change-storage-class ConfigMap labelled `velero.io/change-storage-class: RestoreItemAction`, `--existing-resource-policy none|update`).
- EKS: AWS containers blog "Backup and restore your Amazon EKS cluster resources using Velero" — etcd managed by AWS and only accessible through the API server (5 callout; GKE/AKS deliberately not named).

## Illustrative / doubts

- Illustrative and labelled so: zone-a outage time and 3 h duration, 1 min DB failover, CNI incident and 2 h rollback, 15 min DNS failover, 15 min planned vs 40 min measured restore of the 40 GiB DB, the drill findings (missing StorageClass, registry), RPO "< 1" for async cross-region replication.
- Lab times (8 s API back after restore, 7–8 s Velero backup/restore) are for a tiny single-node cluster and are presented as lab facts only.
- The Velero docs page for CSI still says the `EnableCSI` feature flag is required in v1.19; not mentioned in the lesson. CSI snapshots and data movement were not run (local-path is not CSI); only file system backup was exercised.
- The zone-outage step avoids claiming Pods are evicted/recreated on schedule (node-lifecycle zone-disruption rate limits are subtle); it only says replacements would have nowhere to run.
- Harbor Shop's control plane is self-managed (consistent with the etcd lesson); the EKS remark is a side note.
