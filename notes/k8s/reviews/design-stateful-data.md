# Review: `k8s/design-stateful-data`

Reviewed `content/k8s/lessons/design-stateful-data.js` independently against the earlier k8s lessons it reuses (step text dumped from each module), `content/k8s/subject.js`, and primary sources: CloudNativePG docs and source at tag **v1.30.2** (latest release on 2026-12-05; 1.31.0-rc2 is a pre-release), KEDA 2.21 docs (`keda-docs`), the Kubernetes Job docs and `pkg/controller/job/job_controller.go` (master), and AWS Spot/RDS docs.

## 1. Facts & Arithmetic Verified

- **Cited titles:** every `<b>…</b>` lesson title exists in `subject.js` and points to an earlier lesson; the `next` callout matches `When Not to Use Kubernetes`.
- **Reused mechanisms vs earlier lessons:** 20Gi disk, `pg_dump` 01:00, RPO up to 24 h (`statefulsets` #1, `snapshots-stateful-ops` #5); `WaitForFirstConsumer`, `fast-ssd-retain` with `Retain` (`volumes-pv-pvc` #8, #11); required zone anti-affinity caps one per zone (`taints-topology-pdb` #6); StatefulSet refuses a second `orders-db-0` (`statefulsets` #8); `volumeClaimTemplates` not editable, `archive_timeout = 60s`, `pg_backup_start/stop` (`snapshots-stateful-ops` #3, #10); deleted namespace took its snapshots, bucket in eu-central-1 (`ha-disaster-recovery` #4, #7); KEDA 150/worker, `ceil(1200/150) = 8`, `minReplicaCount 0`, `cooldownPeriod 300` (`autoscaling-hpa-vpa` #10); grace default 30 s (`probes-lifecycle`); CronJob 02:00, `Forbid` (`daemonsets-jobs` #7, #9); Karpenter NodePool, `capacity-type`, Eviction API (`cluster-autoscaling` #6, #7). All consistent.
- **CNPG v1.30.2:** no StatefulSet (`storage.md`, `controller.md`); Pods/PVCs `<cluster>-<n>` from 1; Services `-rw` (primary), `-ro` (replicas), `-r` (any) (`service_management.md`); PDBs `<cluster>-primary` minAvailable 1 and `<cluster>` on replicas minAvailable `instances − 2` = 1 (`pkg/specs/poddisruptionbudget.go`); switchover before draining the primary's node (`kubernetes_upgrade.md`); sync replication off by default, `synchronous: {method: any, number: 1}` → `ANY 1 (…)`, `dataDurability` default `required` pauses writes (`replication.md`; `minSyncReplicas` is the legacy API, correctly not used); former primary restarts and rejoins as replica (`failover.md`); Lease `leaseDurationSeconds` 15, isolation check (API **and** all peers unreachable → liveness fails, on by default since 1.27), smart shutdown up to `smartShutdownTimeout` 180 s (`failover.md`, `instance_manager.md`); `archive_timeout` default `5min` (`wal_archiving.md`, `postgresql_conf.md`); volume snapshots online by default via low-level API (`appendixes/backup_volumesnapshot.md`); `prefer-standby` default target, six-field cron (`"0 0 1 * * *"` = 01:00:00), weekly base backup usually enough, "WAL archive alone is useless" (`backup.md`).
- **KEDA 2.21:** `minReplicaCount` 0, `maxReplicaCount` 100, `cooldownPeriod` 300 (`scaledobject-spec.md`); "There is no way to control which of the … replicas get terminated" and the SIGTERM / `terminationGracePeriodSeconds` advice (`scaling-deployments.md`).
- **Job:** `exceedsBackoffLimit := jobCtx.failed > *job.Spec.BackoffLimit` (job_controller.go:1087), so `backoffLimit: 3` fails the Job on the 4th failed Pod (matches `daemonsets-jobs` #6: limit 6 → 7 failed Pods).
- **Arithmetic (`node -e`):** `ceil(1200/150) = 8`, `ceil(40/150) = 1`, `24 × 60 = 1440`, `100 − 35 = 65`, `3 − 2 = 1`. Metrics match text and `changes`. Illustrative numbers are flagged in step 1 and the 35 % Spot price in step 10.

## 2. Errors Fixed

- **#9 scale-in:** "drops Fulfillment from 8 workers to 2" → "from 8 workers to ceil(40 ÷ 150) = 1" (40 left at 150/worker gives 1, by the rule step 8 just taught); "a second worker bought a second label" → "the remaining worker…"; tag `2 workers` → `1 worker`; `changes` `8 → 2 workers` → `8 → 1 worker`.
- **Quiz 4:** "Three Spot reclaims … mark the Job Failed with `backoffLimit: 3`" → "Four Spot reclaims" (failed > backoffLimit, source above); why "A bug still fails the Job after 3 tries" → "once its 3 retries are used up".
- **Quiz 3 why:** "The HPA picks which workers to remove" → "You cannot choose which workers scale-in removes" (the ReplicaSet controller picks, not the HPA; KEDA docs).
- **#6 partition:** the lease was presented as a guard that fences the old primary. CNPG says the lease only prevents premature promotion and "cannot prevent split-brain when the former primary cannot reach the API server"; rewritten to "Only the holder of the primary lease … may promote", and the isolation check is now named and defined (it was used in the goals and recap but never in the body). Body trimmed to under 110 words.

## 3. Learnability

- **#3:** added "numbered from 1 where a StatefulSet starts at -0" so readers of `statefulsets` (orders-db-0..2) see why the names changed; callout "switches the role to a replica" → "switches over: a replica is promoted first" (`kubernetes_upgrade.md`).
- **#10:** "keeps its 02:00 schedule and `Forbid`" → "keeps its 02:00 schedule, now with `Forbid`" (step 1 never gave it `Forbid`).
- **#11:** `ipBlock` was never named in `network-policies` (only "CIDR blocks"); now "an `ipBlock` for the database subnets' CIDR", split into two sentences (<25 words).

## 4. Quiz

- Q3 right option shortened from 89 to 66 characters to match its distractors (57, 55). Answer positions `[0, 1, 2, 1]`. All four test the scenario.

## 5. Open Doubts

- Step 1 starts Orders DB as a one-Pod Deployment, though `ha-disaster-recovery` #3 already had three instances with an operator; read as a fresh design exercise, left.
- Step 6 still compresses the timeline (node NotReady detection and the operator marking failover pending come before the 15 s lease expiry).
- `volumeClaimTemplates` immutability on 1.35 (KEP-4650 status) not re-checked; it rests on the `snapshots-stateful-ops` review.
- No CNPG lab run; names/defaults rest on v1.30.2 docs and source.

## 6. Verification

```sh
npm run validate -- k8s/design-stateful-data   # 12 steps · 0 errors · 0 warnings
npm run content -- k8s/design-stateful-data --all   # 0 likely mistakes (!) · 0 to review (·)
npm run facts -- k8s                            # 877 mentions · 0 names not in k8s-reference.json
```

Screenshots in a fresh `/tmp/shots-review-dsd.*`: all 12 steps at 1440×900, step 6 at 390×844 and step 9 dark at 390×844; read edited steps 3, 6, 9, 10, 11 plus 7; no overlaps. Folder deleted.
