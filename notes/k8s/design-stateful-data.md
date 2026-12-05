# Writer notes: `k8s/design-stateful-data`

Synthesis lesson 2 of Module 09. Harbor Shop's Orders DB, Fulfillment queue workers and nightly
Analytics batch are assembled one mechanism per step; each step names the lesson that taught the
mechanism (exact titles from `subject.js`) instead of re-teaching it. Mirrors
`design-saas-platform` (helpers at the top, a config card per step, a recap on the final scene).

## Deviations from the plan

- **Operator: CloudNativePG, not "an operator managing a StatefulSet".** CNPG (the plan's
  `orders-db-rw`, VolumeSnapshot backups and automatic PDBs are all CNPG features) does **not**
  use a StatefulSet: "CloudNativePG doesn't use `StatefulSet` … it manages PVCs directly"
  (docs/src/storage.md, controller.md @ v1.30.2). Step 3 turns this into a point: what the
  StatefulSets lesson gave, the operator now does itself; Pods/PVCs are `orders-db-1..3`
  (CNPG names instances `<cluster>-<n>` from 1), not `orders-db-0..2`.
- **PDB.** Plan said `minAvailable: 2`. CNPG creates two PDBs (pkg/specs/poddisruptionbudget.go
  @ v1.30.2): `<cluster>-primary` minAvailable 1, `<cluster>` on replicas minAvailable
  `instances − 2` = 1. The lesson states those.
- **Metrics.** Plan: `rpo` (s), `lag`, `savings` (%), `safe`. Used: Restore RPO (min:
  1440 → 1, matching the snapshots/HA lessons' "about a minute" and their minute units), Zone
  failure (DB down → fails over → loses orders → no loss; split-brain safety is told in step 6
  rather than as its own metric), Orders waiting (1,200 → 40), Batch saving (0 → 65 %).
- **RPO 5 s → about a minute.** No source supports 5 s for WAL archiving; CNPG's default
  `archive_timeout` is 5min ("RPO ≤ 5 minutes"), and the snapshots lesson already used 60s.
- **Steps.** 12, not 10: added async-loss problem (4), partition/split-brain technique (6) and
  scale-in technique (9); "managed DB" kept as the tradeoff (11). Plan's `PrivateLink/PSC`
  dropped (RDS in the same VPC needs neither; not checked).
- `terminationGracePeriodSeconds: 120`, `maxReplicaCount: 12`, 8 → 2 workers, 40 orders left,
  35 % Spot price, times (21:00, 01:00, 02:00) are illustrative; step 1 says so.

## How claims were checked

**Consistency with earlier lessons** (text dumped from each lesson module):

| Claim here | Source lesson |
| --- | --- |
| 1 Pod Deployment, 20Gi gp3, `pg_dump` nightly, RPO up to 24 h | StatefulSets (step 1), Volume Snapshots (step 5) |
| fast-ssd-retain: ebs.csi.aws.com, WaitForFirstConsumer, Retain; zonal disk cannot follow Pod | Volumes, PersistentVolumes & CSI (8, 11); HA (2, 3) |
| `allowVolumeExpansion: true`; volumeClaimTemplates fixed; replicas copy mistakes; archive_timeout 60s ≈ 1 min RPO; pg_backup_start/stop | Volume Snapshots, Expansion & Stateful Trade-Offs (3, 5, 10) |
| required zone anti-affinity caps at one per zone | Taints, Topology Spread & Disruption Budgets (6) |
| StatefulSet refuses a second orders-db-0 on an unreachable node | StatefulSets & Stable Identity (8) |
| deleted namespace took VolumeSnapshots (deletionPolicy Delete); bucket in eu-central-1 | High Availability, Velero Backups & Multi-Cluster (4, 7) |
| KEDA ScaledObject, 150 per worker, ceil(1200/150)=8, minReplicaCount 0, cooldownPeriod 300 s | HPA, VPA & Event-Driven Scaling (9, 10) |
| grace period default 30 s, then SIGKILL | Probes & Graceful Shutdown (7, 9) |
| CronJob 02:00, `concurrencyPolicy: Forbid`, backoffLimit | DaemonSets, Jobs & CronJobs (7–9) |
| Karpenter NodePool, `karpenter.sh/capacity-type` spot | Cluster Autoscaler, Karpenter & Preemption (6) |
| CRDs cluster-wide, operator cluster-wide rights | Custom Resources & the Operator Pattern (9) |
| egress rules, ipBlock (CIDR) | NetworkPolicies & Zero-Trust Traffic (9) |

**New facts, against primary sources** (CNPG docs fetched raw from GitHub at tag v1.30.2, the
latest release on 2026-12-05; 1.31 is at rc):

- No StatefulSet; PVC resize; replicas before primary — storage.md, controller.md.
- Anti-affinity fields `enablePodAntiAffinity`, `topologyKey`, `podAntiAffinityType: required` — scheduling.md.
- Services `<cluster>-rw/-ro/-r`, rw always the primary — service_management.md.
- Two PDBs and values — poddisruptionbudget.go; switchover before draining the primary's node — kubernetes_upgrade.md.
- Sync replication off by default; `synchronous: {method: any, number: 1}`; `dataDurability` default `required` pauses writes; `ANY 1 (…)` — replication.md.
- Failover: former primary restarts and rejoins as replica — failover.md.
- Primary Lease, `leaseDurationSeconds` 15 default; isolation check (API server AND all peers unreachable → liveness fails, enabled by default since 1.27); smart shutdown up to `smartShutdownTimeout` 180 s — failover.md, instance_manager.md.
- Backups: Barman Cloud plugin (`isWALArchiver`), native volumeSnapshot online by default via low-level backup API, target `prefer-standby` default, ScheduledBackup six-field cron, `method: plugin|volumeSnapshot`, "WAL archive alone is useless", weekly base backup usually enough — backup.md, backup_volumesnapshot.md, plugin-barman-cloud v0.16.0 usage.md.
- `archive_timeout` default 5min, user-settable (not in the fixed-parameter list) — wal_archiving.md, postgresql_conf.md.
- PostgreSQL 17 docs (warm-standby.html): sync commit waits for standby flush; ANY = quorum; commits may never complete if standbys are gone.
- KEDA 2.21 docs (keda-docs repo): defaults (minReplicaCount 0, maxReplicaCount 100, cooldownPeriod 300); "no way to control which … replicas get terminated"; SIGTERM / terminationGracePeriodSeconds or ScaledJob.
- SQS visibility timeout doc: undeleted message becomes visible again; at-least-once delivery.
- AWS: Spot "up to 90%" discount (aws.amazon.com/ec2/spot); two-minute interruption notice (EC2 user guide). Karpenter disruption docs: interruption handling needs `--interruption-queue`, taints/drains ahead of the event.
- Kubernetes Job docs (website main): `podFailurePolicy` (GA 1.31), `Ignore` + `DisruptionTarget`, requires `restartPolicy: Never`; `activeDeadlineSeconds`; disruptions.md: DisruptionTarget reasons include Eviction API and PodGC.
- RDS Multi-AZ DB cluster doc: writer + two readable standbys in three AZs, semisynchronous (one reader ack), RDS manages failover, PITR restores.
- Arithmetic (`node -e`): ceil(1200/150) = 8; 1 − 0.35 = 0.65; 24 × 60 = 1440.

No lab run: CNPG was not installed in k3s; names/defaults rest on docs and source at v1.30.2.

`npm run validate -- k8s/design-stateful-data`: 0 / 0. `npm run content -- k8s/design-stateful-data`:
0 likely, 0 review. `npm run facts -- k8s`: 0 unknown names. Screenshots read: all 12 at
1440×900, steps 6 and 12 (dark) at 390×844; deleted afterwards.

## Doubts

- Step 6 simplifies the partition timeline (operator marks failover pending, lease must stay
  unrenewed 15 s; node NotReady detection time comes first and is not stated).
- The DB link to replicas across a zone uses a 1 px y-offset on orders-db-3 to draw a bridge
  over orders-db-2 (comment in the file).
- "Karpenter … drains it" → `DisruptionTarget` assumes Karpenter evicts via the Eviction API
  (as the cluster-autoscaling lesson says); not run.
- RDS upgrade behaviour was not verified, so the lesson does not claim AWS upgrades the engine.
