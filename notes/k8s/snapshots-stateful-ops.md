# Writer notes: `k8s/snapshots-stateful-ops`

12 steps, not the plan's 10. Expansion takes 4 steps (setup at 95% full, the claim is refused without
`allowVolumeExpansion`, the online grow, shrink refused). Snapshots take 4 (bad SQL with only a
nightly dump, hourly VolumeSnapshots, restoring in place, a test copy). Then two volumes →
VolumeGroupSnapshot + WAL archive/PITR. The managed-DB and local-NVMe trade-offs share one step.

Continuity: `orders-db-0` / `data-orders-db-0` / replicas `-1, -2` and the Postgres Operator come from
`statefulsets`. `fast-ssd` + `ebs.csi.aws.com` + `gp3` come from `volumes-pv-pvc`. The plan's
`100 → 200 GiB` became `20 → 40 GiB` because the last lesson used `20Gi` claims. All sizes, times
(14:10 migration, 01:00 dump), downtimes (120 / 5 / 15 min) and the 7 s gap are illustrative, and
the lesson says so. The 48% is 19/40 = 47.5%, rounded.

## Lab

Throwaway `rancher/k3s:v1.35.11-k3s1` server `w-snap-k3s` (127.0.0.1:16477), removed afterwards
with its anonymous volume. k3s ships **no** snapshot CRDs (`kubectl get crd` / `api-resources`:
only `k3s.cattle.io` and `helm.cattle.io`). I installed external-snapshotter **v8.7.1** CRDs and
snapshot-controller, then `csi-driver-host-path` **v1.19.0** (`deploy/kubernetes-1.35`, sidecars
csi-resizer v2.3.0, csi-snapshotter v8.7.0, csi-provisioner v6.4.0). It needed
`mount --make-rshared /` inside the k3s container first. The test used StorageClass `fast-ssd`
(`hostpath.csi.k8s.io`, WaitForFirstConsumer), a namespace `prod`, and a busybox StatefulSet
`orders-db` that appends `date` to `/data/orders.log` every 2 s.

| Claim (step) | Evidence |
| --- | --- |
| Resize refused without `allowVolumeExpansion`, exact message (2, quiz 1) | `kubectl patch pvc data-orders-db-0` 1Gi→2Gi: `Forbidden: only dynamically provisioned pvc can be resized and the storageclass that provisions the pvc must support resize`. Same message for a `local-path` PVC |
| `allowVolumeExpansion` editable in place on an existing class; other fields not (3) | `kubectl patch sc fast-ssd` with `allowVolumeExpansion: true` succeeded. Patching `reclaimPolicy` gave `updates to reclaimPolicy are forbidden` |
| Online grow: conditions `Resizing`, `FileSystemResizePending`, event `FileSystemResizeSuccessful`, no restart (3) | Watched the PVC: `Resizing FileSystemResizePending`, `allocatedResourceStatuses: NodeResizePending`. Then the event `FileSystemResizeSuccessful` "MountVolume.NodeExpandVolume succeeded" about 78 s later (kubelet sync). Same Pod UID, `restartCount 0`, log lines kept coming. Event `Resizing`: "External resizer is resizing volume" |
| `volumeClaimTemplates` not editable (3 callout) | Patching the sts template storage → `updates to statefulset spec for fields other than 'replicas', 'ordinals', 'template', 'updateStrategy', 'revisionHistoryLimit', 'persistentVolumeClaimRetentionPolicy' and 'minReadySeconds' are forbidden` |
| Shrink refused, exact message (4, quiz 2) | Patching 2Gi→1Gi and 2Gi→1500Mi: `spec.resources.requests.storage: Forbidden: field can not be less than status.capacity`. kubernetes.io PV docs: "Kubernetes does not support shrinking a PVC to less than its current size", and the warning that editing PV capacity can prevent resize |
| `deletionPolicy` required on VolumeSnapshotClass (6) | Applying a class without it: `deletionPolicy: Required value`. Docs: "This field must be specified"; Delete vs Retain semantics quoted from volume-snapshot-classes |
| VolumeSnapshot flow: readyToUse, restoreSize, cluster-scoped VolumeSnapshotContent (6) | `orders-1300` → `readyToUse: true`, `restoreSize: 2Gi`, bound to `snapcontent-…`. `api-resources`: VolumeSnapshot namespaced, VolumeSnapshotContent/Class not |
| CRDs + controller are the distribution's job; csi-snapshotter calls CreateSnapshot (6) | kubernetes.io volume-snapshots.md (raw source from kubernetes/website main) |
| Restore by recreating a StatefulSet claim with `dataSource` (7) | PV patched to `Retain`, sts scaled to 0, PVC deleted, recreated with `dataSource: VolumeSnapshot orders-1300`, scaled to 1. `/data/orders.log` ended at the snapshot time (21:36:31), had no line from the later "migration", and then resumed (21:42:39). Old PV went `Released` |
| Request below `restoreSize` fails (7 callout) | `ProvisioningFailed … requested volume size 1073741824 is less than the size 2147483648 for the source snapshot orders-1300` |
| Clone with `kind: PersistentVolumeClaim` works and copies current data (8) | `orders-staging` clone of `data-orders-db-0` held the "migration" line. Restore from the snapshot did not |
| Clone rules: same namespace, size ≥ source, CSI driver, source "not in use" (8) | kubernetes.io volume-pvc-datasource.md, quoted. Note: hostpath cloned an in-use claim fine, so "not in use" is the docs' rule and drivers vary. The lesson says "the docs want…" |
| `CrossNamespaceVolumeDataSource` alpha since 1.26 (8 callout) | volume-populators-and-data-sources.md feature-state |
| Snapshot of a non-CSI (local-path) PVC fails (11, quiz 5) | VolumeSnapshot `nvme-snap` status: `Failed to set default snapshot class with error snapshotting non-CSI volumes is not supported` |

## Docs and other sources

| Claim (step) | Source |
| --- | --- |
| Full WAL disk can panic the server; full data disk does not corrupt (1) | PostgreSQL 17 docs, "Disk Full Failure" (`diskusage.html`) |
| EBS: incremental, stored in S3, replicated across AZs (6) | AWS EBS user guide, `ebs-snapshots.html` |
| Restored EBS volumes lazy-load from S3; FSR / initialization rate avoid it (7) | AWS EBS user guide, `initalize-volume.html` |
| Up to four Elastic Volumes modifications per volume per rolling 24 h, since 15 Jan 2026 (4) | AWS What's New, 2026-01-15 |
| EBS CSI driver supports snapshots and resizing (and newer clone support) | aws-ebs-csi-driver README + CHANGELOG (v1.66.0 "Support new encrypted EBS clones"). The lesson doesn't claim EBS cloning either way |
| Single-volume snapshot = as after a crash, WAL replay; multiple file systems: snapshots must be simultaneous (7, 9) | PostgreSQL 17 docs, `backup-file.html`, quoted in the panel (shortened) |
| VolumeGroupSnapshot: alpha 1.27, beta 1.32, v1beta2 1.34, GA 1.36 (`groupsnapshot.storage.k8s.io/v1`); crash-consistent across volumes without quiescing; label selector (10) | kubernetes.io blog posts 2024 beta and 2026 GA (raw markdown). The lab CRDs v8.7.1 serve v1beta1, v1beta2 and v1 |
| `archive_mode`, `archive_timeout` (a minute or so is reasonable), PITR, `recovery_target_time` (10) | PostgreSQL 17 docs, `continuous-archiving.html`, `runtime-config-wal.html` |
| Zalando operator uses WAL-E/WAL-G | its `docs/administrator.md`. The lesson names only "pgBackRest or WAL-G" as example tools |
| RDS PITR creates a new instance; logs to S3 every five minutes (11) | AWS RDS user guide, `USER_PIT.html` |
| Velero creates CSI VolumeSnapshots and offers pre/post hooks (e.g. fsfreeze) | velero.io docs (csi, backup-hooks). Not used in the lesson: Velero belongs to `ha-disaster-recovery` |

## What I could not test

- A real crash-consistent block snapshot of a running Postgres. hostpath snapshots are a `tar` of
  the directory, not atomic, so no Postgres recovery claim rests on the lab. They rest on the
  Postgres docs.
- Real EBS: expansion through `ModifyVolume`, lazy loading, the four-changes limit, snapshot timing.
  Docs only.
- VolumeGroupSnapshot (hostpath's group snapshot support was not enabled) and WAL archiving/PITR.
  Docs only.
- `local-path` (the k3s default) supports neither snapshots nor expansion, as observed.

## Doubts

- Restore downtimes (5, 15 min) and the dump restore (2 h) are illustrative.
- The step 11 table simplifies: RDS "Snapshots: automatic" means automated backups. Local-NVMe
  "Survives node loss: via replicas" assumes replicas on other nodes.
