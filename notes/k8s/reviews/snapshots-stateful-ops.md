# Review: `k8s/snapshots-stateful-ops`

Reviewed `content/k8s/lessons/snapshots-stateful-ops.js` independently against kubernetes/website `main`
(`volume-snapshots.md`, `volume-pvc-datasource.md`, feature gate `CrossNamespaceVolumeDataSource.md`,
blog `2026/volume-group-snapshot-ga.md`), kubernetes-sigs/aws-ebs-csi-driver (README, CHANGELOG to v1.69.0,
issue #2350), PostgreSQL 17 docs (`backup-file`, `continuous-archiving`, `diskusage`, `runtime-config-wal`),
AWS docs (`ebs-modify-volume`, What's New 2026-01-15, RDS `USER_PIT`), `content/k8s/facts/k8s-reference.json`,
and the writer's lab notes (`notes/k8s/snapshots-stateful-ops.md`). No new lab run: every lab claim in the
lesson is already backed by the writer's k3s v1.35.11 + csi-driver-host-path experiment, and the open points
were documentation questions.

## 1. Factual errors fixed

- **#10 (main fix): VolumeGroupSnapshot on EBS.** Before: Harbor Shop, on `ebs.csi.aws.com`, fixes the two-disk
  problem with "One VolumeGroupSnapshot orders-1400". The EBS CSI driver does not implement the CSI
  GroupController: kubernetes-sigs/aws-ebs-csi-driver issue #2350 ("Add support for VolumeGroupSnapshot",
  open, last comment 2026-10-12) shows `rpc error: code = Unimplemented desc = unknown service
  csi.v1.GroupController`; the CHANGELOG has no group snapshot entry up to v1.69.0. After: the step says
  VolumeGroupSnapshot is beta in 1.35 / GA in 1.36 but needs driver support, which EBS lacks; Harbor Shop
  instead takes both VolumeSnapshots between `pg_backup_start` and `pg_backup_stop` and keeps the returned
  `backup_label` (a base backup), plus archived WAL for PITR. Evidence: PG 17 `backup-file.html`, "If
  simultaneous snapshots are not possible ... Another option is to perform a continuous archiving base backup
  ... because such backups are immune to file system changes during the backup"; `continuous-archiving.html`,
  "Perform the backup, using any convenient file-system-backup tool", and pg_backup_stop's label file
  "should be written to a file named backup_label in the root directory of the backup". Title
  `Group snapshots plus archived WAL` → `Backup mode plus archived WAL`; scene: the `group` node replaced
  by the two snapshots tagged `backup mode`; panel and `changes` updated; step 11 `changes` follows.
- **#4: EBS limit.** "up to four size or type changes in 24 hours" → "at most four changes (size, type, IOPS
  or throughput) in 24 hours". AWS `ebs-modify-volume.html`: "You can modify a volume up to four times within
  a rolling 24-hour period ... and all previous modifications for that volume are `completed`"; Elastic
  Volumes covers size, type, IOPS and throughput. The January 2026 date is right (What's New 2026-01-15).
- **#5: RPO definition.** "the most recent data a restore can lose" → "how much recent data, counted in
  time, a restore may lose".
- **Quiz 1 why:** "The StatefulSet template cannot be edited at all" → "The StatefulSet's
  `volumeClaimTemplates` cannot be edited" (the Pod template can; the writer's lab error lists `template` as
  editable).
- **Quiz 3 why:** "Replay on start only finishes transactions on that disk" → "only uses the WAL on that disk".
- **Quiz 4 why / recap 4:** group snapshot qualified with "(if the driver supports it / has one)".

## 2. Checked and kept

- VolumeGroupSnapshot: alpha 1.27, beta 1.32, second beta (v1beta2) 1.34, GA 1.36, crash-consistent "without
  the need for application quiescence", PVCs chosen by label selector, CSI only (GA blog source).
- Shrink refused below `status.capacity`; EBS itself "can't decrease the volume size" (AWS doc).
- Clone rules: "The source PVC must be bound and available (not in use)", same namespace, CSI only
  (`volume-pvc-datasource.md`). `CrossNamespaceVolumeDataSource`: alpha, default false, from 1.26, no later stage.
- CRDs + snapshot-controller "are the responsibility of the Kubernetes distribution" (`volume-snapshots.md`).
- PG 17 quotes: full WAL disk "panic and consequent shutdown might occur"; full data disk "will not result in
  data corruption"; snapshots "must be simultaneous" (panel text matches); `archive_timeout` "a minute or so".
- Crash-consistent presentation for Postgres: #7 (one volume, WAL on it, crash recovery) and #9 (two volumes,
  different moments) are accurate. PITR target 14:09 is after the 14:00 base backup, as it must be.
- RDS: PITR creates a new instance; "RDS uploads transaction logs ... every five minutes" (`USER_PIT`).
- Arithmetic: 19/20 = 95%, 19/40 = 47.5% → 48%, 01:00 → 14:10 = 13 h 10 min ("13 hours"), 24 h = 1440 min,
  14:00:07 − 14:00:00 = 7 s. Metrics match text and the previous step on every step.

## 3. Learnability

- #10 rewritten in three short paragraphs; `base backup` now marked as a term where it is introduced.
- #4 long sentence split (content check `long-text`).

## 4. Quiz

Unchanged questions and answers (positions 0, 2, 1, 1, 2); only `why` texts corrected as above.

## 5. Open doubts

- If aws-ebs-csi-driver ships GroupController support (#2350), #10 can mention it as the simpler path.
- Downtimes (120 / 5 / 15 min) remain illustrative, as the lesson says.
- The phone layout crops the diagram to its left part (engine behaviour, same as other lessons).

## 6. Verification

```sh
npm run validate -- k8s/snapshots-stateful-ops   # 12 steps · 0 errors · 0 warnings
npm run content -- k8s/snapshots-stateful-ops --all   # 0 likely mistakes (!) · 0 to review (·)
npm run facts -- k8s                             # 463 mentions · 0 names not in k8s-reference.json
```

Screenshots of steps 4, 10, 12 (desktop 1440×900) and step 10 at 390×844 read in a private scratch dir,
then deleted.
