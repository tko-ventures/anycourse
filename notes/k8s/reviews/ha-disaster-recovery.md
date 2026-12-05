# Review: `k8s/ha-disaster-recovery`

Reviewed `content/k8s/lessons/ha-disaster-recovery.js` independently against primary docs (read 2026-12-05): kubernetes.io `configure-upgrade-etcd.md` (raw, `main`), etcd `CHANGELOG-3.6.md`, Velero v1.19 `how-velero-works`, the Velero GitHub releases page, AWS Backup "Amazon EKS backups", EKS Best Practices "EKS Control Plane", Route 53 latency routing; plus `content/k8s/subject.js`, `content/k8s/facts/`, the writer's notes and the neighbouring lessons `etcd-apiserver`, `snapshots-stateful-ops`, `packaging-gitops`, `taints-topology-pdb`. The writer's k3s/Velero lab (notes/k8s/ha-disaster-recovery.md) was not re-run; its results agree with the docs below.

## 1. Facts verified

- **etcd 3.6:** CHANGELOG-3.6 "Removed etcdctl snapshot status / snapshot restore" (PR 13809) → step 5 callout "etcdctl of etcd 3.6 has no restore" holds. k8s docs: restore with `etcdutl --data-dir … snapshot restore`, stop *all* API server instances first → callout and recap correct.
- **Velero:** latest release v1.19.0 (23 Nov; v1.18.5 patch on 30 Nov) → "Velero v1.19" is current. how-velero-works: collects "by querying the API server"; "default TTL value of 30 days"; schedule's "first backup is then performed at the schedule's specified interval" → step 7 (no immediate backup) correct.
- **kubeadm external etcd ≥ 6 hosts**, EBS single-AZ by default, VolumeSnapshot `deletionPolicy: Delete`: as in the writer's notes, consistent with docs.
- **Continuity:** RPO defined in snapshots lesson (step 2 says so); hourly VolumeSnapshots and WAL archive (~1 min RPO) from snapshots lesson match steps 4 and 7; `maxSkew 1` / `maxUnavailable: 1` match taints lesson; Argo CD + `harbor-deploy` match packaging-gitops; Recap "Next up" matches `design-saas-platform`.
- **Arithmetic:** 2 of 3 majority; 3 h = 180 min; 60-min hourly RPO; 14:50 − 14:00 = 50 min (quiz 3). Metrics agree with text and `changes` on every step.

## 2. Errors fixed

- #5 callout (EKS): "On EKS, etcd is reachable only through the API, so you cannot snapshot it yourself" → "On EKS, AWS runs etcd in its own VPC, out of your reach: back up through the API instead, with Velero or AWS Backup." (EKS Best Practices: etcd servers run in an EKS-managed VPC, private subnet; AWS Backup for EKS (GA Nov 2025) backs up "cluster state" as Kubernetes manifests via access entries. No AWS doc says "only through the API"; the old source was a blog.)
- #9: RTO "about 15 minutes here, mostly health checks and DNS caching" → "…here. That covers health checks, DNS caching and restoring Orders DB from the bucket." (The step restores the DB from the bucket, and step 11 says that restore was planned at 15 min; Route 53 health checks + a short TTL are a couple of minutes, not most of 15.)
- #10/#12: active-active Checkout behind a Route 53 *failover* record (active-passive by definition) → body now says "Route 53 latency records now share the traffic instead of a failover pair"; Route 53 box sub "failover record" → "latency records" in steps 10–12; `changes` of step 10 adds "~ Route 53 failover record → latency records".
- #8: Pod network broken on every node, yet Orders DB shown healthy with replication flowing → DB boxes "offline · data safe" (down), replication links failed, repl flows removed; `changes` "Checkout in all three zones" → "Checkout and Orders DB in all three zones: no Pod network".
- #11: link to prod-central still labelled "secondary" (dashed) under latency records → "active", with shopper flows to both clusters as in steps 10 and 12.

## 3. Learnability

- #3: "a PodDisruptionBudget, as in the taints lesson: two Pods per zone" (the count read as belonging to the PDB) → "As in the taints lesson, Checkout gets topologySpreadConstraints on topology.kubernetes.io/zone, two Pods per zone, and a PodDisruptionBudget."
- #3: "the operator promotes" → "the Postgres operator promotes".
- Split two new sentences that went over 25 words (steps 9, 10).

## 4. Quiz

No changes. 5 questions, answers at [1, 0, 2, 1, 1], one defensible answer each, `why`s correct. Illustrative times are covered by step 2's "(Times and durations in this lesson are illustrative.)" and the "here"/"an estimate" markers.

## 5. Open doubts

- Step 4 says all orders are lost although the snapshots lesson archived WAL to S3: without a surviving base backup the archive alone cannot restore, so the claim stands, but a reader may ask.
- Step 9's 60-min RPO assumes the standby restores from Velero's hourly backup, while step 7's callout and the recap mention the ~1-min WAL archive. Consistent as a worst case; not changed.
- Route 53 health-check failover with latency records (active-active) is documented under "active-active failover"; the lesson does not state it explicitly.
- Step 8 desktop screenshot caught the outgoing "Ops engineer" box fading under "CNI upgrade" mid-transition; not present at rest.

## 6. Verification

```sh
npm run validate -- k8s/ha-disaster-recovery   # 12 steps · 0 errors · 0 warnings
npm run content -- k8s/ha-disaster-recovery --all   # 0 likely mistakes (!) · 0 to review (·)
npm run facts -- k8s   # 867 mentions · 0 names not in k8s-reference.json
curl -sL https://raw.githubusercontent.com/etcd-io/etcd/main/CHANGELOG/CHANGELOG-3.6.md | grep -n "Removed \[etcdctl snapshot"
# 414: Removed etcdctl snapshot status · 415: Removed etcdctl snapshot restore
```

Desktop shots of all 12 steps and phone (390×844) of steps 8, 9, 10 in a fresh `/tmp/rv-dr-shots.*` dir; edited steps 9, 11, 12 re-shot; all deleted. No containers used.
