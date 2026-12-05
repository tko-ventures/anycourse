# Writer notes: `k8s/volumes-pv-pvc`

12 steps. The plan had 10; changes:
- added a `setup` step (container writable layer, nothing wrong yet) before the restart problem, like
  the other k8s lessons do;
- split plan step 8 (access modes + reclaimPolicy) into access modes (9), `Delete` as a tradeoff (10)
  and `Retain` as the fix (11);
- dropped plan step 9 (network block storage vs local NVMe latency): no measured number, and
  `snapshots-stateful-ops` covers local NVMe. Step 8's callout notes the zonal-pinning cost instead.
- Plan step 6 said the scheduler "places the Pod in zone-b" after the disk lands in zone-a. That is not
  how it works (the scheduler honours the PV's node affinity). The lesson uses the real failure: the
  disk's zone has no room, so the Pod is Pending although another zone has room.

Metric `pvs` is labelled "Dynamic PVs" (PVs made by a StorageClass); the hand-made PV of step 4 is not
counted. Names (`billing-7d4f9`, `pvc-4f1c…`, `pvc-7b2e41c9…`, invoice numbers) are illustrative;
`pvc-0965630d…` is the prefix of a real lab PV name (`pvc-<claim uid>`).

## How claims were checked

Lab: throwaway two-node k3s `rancher/k3s:v1.35.11-k3s1` (`w-pv-k3s` server labelled
`topology.kubernetes.io/zone=zone-a`, `w-pv-k3s-agent` labelled `zone-b`, network `w-pv-net`), all
removed afterwards together with their anonymous volumes. Namespace `prod`, busybox Pods.

| Claim (step) | Evidence |
| --- | --- |
| Files outside a volume are lost on container restart (1–2) | Pod writing `/tmp/invoices/inv-1.pdf`; `crictl stop` → `RESTARTS 1`; new container's `ls /tmp/invoices` printed nothing |
| emptyDir survives restart, deleted with the Pod (3) | same test with `emptyDir` at `/invoices`: old PDF listed after restart; `/var/lib/kubelet/pods/<uid>/volumes/kubernetes.io~empty-dir/scratch` held it; recreated Pod listed nothing. Docs (volume-types, emptyDir): "safe across container crashes", "deleted permanently" on Pod removal, all containers share it |
| `medium: Memory` counts against the writing container's memory limit (3) | volume-types: "files you write count against the memory limit of the container that wrote them" |
| Static PV + PVC bind 1:1; hand-made PV reclaim policy Retain (4) | `invoices-pv-01` (10Gi RWO, `storageClassName: ""`) → `Bound prod/invoices`, `RECLAIM POLICY Retain`; PV docs (ClaimRef one-to-one) |
| New Pod on the same claim sees old files (4) | `billing-wffc` wrote a PDF, deleted; `billing-wffc2` on the same PVC listed it |
| Unmatched claim stays Pending with that event text (5) | 20Gi PVC → `FailedBinding persistentvolume-controller no persistent volumes available for this claim and no storage class is set`; PV docs "Claims will remain unbound indefinitely…" |
| A claim never binds to a smaller PV; bigger PV is wholly used (5 callout) | PV docs: "the user will always get at least what they asked for, but the volume may be in excess"; binds are exclusive |
| StorageClass provisioner, external-provisioner calls CreateVolume then creates PV (6) | storage-classes docs (EBS example `provisioner: ebs.csi.aws.com`); kubernetes-csi.github.io external-provisioner page; lab events `ExternalProvisioning` → `Provisioning` → `ProvisioningSucceeded` |
| EBS CSI default `type` is gp3 (6) | aws-ebs-csi-driver docs/parameters.md: `type` default `gp3` |
| `is-default-class` annotation (6) | storage-classes docs; k3s `local-path` carries it; in facts |
| `volumeBindingMode` unset → Immediate; Immediate may give unschedulable Pods (7) | storage-classes docs, quoted wording |
| EBS volume attaches only in its own AZ (7) | AWS EBS user guide "You can attach volumes to instances that are in the same Availability Zone only" |
| Scheduler message when the disk's zone is full (7 callout, panel) | PV pinned to zone-a (`nodeAffinity` on `topology.kubernetes.io/zone`), zone-a filled with a 9500m-CPU Pod, Billing requests 1 CPU → `0/2 nodes are available: 1 Insufficient cpu, 1 node(s) didn't match PersistentVolume's node affinity` (quoted) |
| WFFC event text, provisioning follows the scheduler's node (8) | `local-path` PVC → `WaitForFirstConsumer waiting for first consumer to be created before binding`; with zone-a full the Pod went to the agent and the PV got `nodeAffinity` for `w-pv-k3s-agent`; scheduler wrote `volume.kubernetes.io/selected-node` on the PVC (name left out of the lesson: not in facts) |
| k3s `local-path` ships with WaitForFirstConsumer (8) | `kubectl get sc local-path -o yaml`: `volumeBindingMode: WaitForFirstConsumer`, `reclaimPolicy: Delete` |
| RWO allows several Pods on one node (9) | second Pod on the same node mounted the RWO claim and listed the PDF; PV docs say the same |
| ROX/RWX/RWOP meanings, RWOP GA 1.29 (9) | PV docs access-modes section |
| RWOP second Pod Pending (9) | `rwop-b` → `1 node(s) unavailable due to PersistentVolumeClaim with ReadWriteOncePod access mode already in-use by another pod` |
| local-path refuses RWX (9 callout) | `ProvisioningFailed … NodePath only supports ReadWriteOnce and ReadWriteOncePod (1.22+) access modes` (quoted shortened) |
| EFS CSI `efs.csi.aws.com` gives RWX (9) | storage-classes docs EFS example; EKS EFS guide "shared read-write access across pods"; driver repo example `efs/multiple_pods` uses ReadWriteMany |
| pvc-protection holds an in-use claim in Terminating (10) | `kubectl delete pvc invoices-dyn --wait=false` → `Terminating` until Pods deleted; finalizer `kubernetes.io/pvc-protection` (also in facts) |
| StorageClass reclaimPolicy defaults to Delete; Delete removes PV and storage (10) | storage-classes docs "it will default to Delete"; lab: PV and node directory gone after last Pod; external-provisioner docs (DeleteVolume) |
| Retain → Released, not reused by a new claim; Recycle deprecated (11, quiz) | lab: `invoices-pv-01` → `Released`, recreated `invoices` claim stayed `Pending`, PV `claimRef.uid` still the old claim; PV docs Retain/Recycle sections |

`npm run facts -- k8s`: 0 unknown names. `npm run content`: 0 likely mistakes, 0 review items
(one deliberate ignore: `long-text@step 6`, the annotation name is one long token).

## Doubts left open

- The lab used k3s `local-path` (an external provisioner, not CSI) and pinned `local` PVs to stand in for
  zonal EBS volumes. The EBS-specific behaviour (zonal attach, gp3 default, CSI sidecars) comes from AWS
  and kubernetes-csi docs, not from a run against AWS.
- Step 2's cause is `OOMKilled`; the lab restarted the container with `crictl stop` instead. The effect
  on the writable layer is the same (new container instance).
- Step 10 says the claim goes "at the next rollout": with a Deployment the replacement Pod also
  references the deleted claim; its exact error was not reproduced.
- kubernetes.io docs fetched on 2026-12-04 describe v1.37; the quoted behaviour is unchanged from 1.35.
