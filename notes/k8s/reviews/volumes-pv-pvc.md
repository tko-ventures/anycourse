# Review: `k8s/volumes-pv-pvc`

Reviewed `content/k8s/lessons/volumes-pv-pvc.js` independently against kubernetes.io storage docs (`persistent-volumes.md`, `storage-classes.md`, fetched from `kubernetes/website` main on 2026-12-04), `aws-ebs-csi-driver/docs/parameters.md`, `content/k8s/facts/k8s-reference.json`, the writer's notes (`notes/k8s/volumes-pv-pvc.md`) and a private single-node k3s `rancher/k3s:v1.35.11-k3s1` container (`rv-pv-k3s`, port 26543, removed afterwards with its four anonymous volumes).

## 1. Factual errors fixed

- **#10 (the writer's open doubt):** "At the next rollout the old Pod goes, and the claim with it" → "A rollout cannot replace the Pod: the new one stays `Pending`, as the claim `is being deleted`. When a node drain evicts the old Pod, the claim goes." Lab: 1-replica Deployment on a `local-path` claim, `kubectl delete pvc invoices --wait=false`, then `kubectl rollout restart` → new Pod `FailedScheduling … persistentvolumeclaim "invoices" is being deleted`, old Pod kept `Running`, claim stayed `Terminating`, `rollout status` stuck on "1 old replicas are pending termination". Only `kubectl delete pod <old>` released the claim; the PV (Delete) vanished at once and the replacement Pods then showed `persistentvolumeclaim "invoices" not found`. (The pvc-protection controller ignores unscheduled Pods, so the Pending new Pod does not hold the claim.) Panel line, Billing `sub` (`rolled out` → `Pod evicted`) and `changes` updated to match.
- **#11:** "A recreated `invoices` claim does not bind … The platform team … clears the PV's `claimRef`, and the claim binds again" → adds that once a Pod uses the recreated claim, the class provisions a fresh, empty disk, and that the fix is: clear `claimRef` first and recreate the claim with `volumeName` set to the PV. Lab, class `local-retain` (Retain, WFFC): delete Pod + claim → PV `Released`; recreated claim + Pod → new PV `Bound`, `ls /invoices` empty; then `kubectl patch pv <old> --type=json -p '[{"op":"remove","path":"/spec/claimRef"}]'` → `Available`; claim with `volumeName: <old>` → `Bound` to it, `ls` printed `inv-1041.pdf`.
- **#8:** "sets `volumeBindingMode: WaitForFirstConsumer` on `fast-ssd`" → "recreates `fast-ssd` with … (the field cannot be edited in place)". Lab: `kubectl patch sc local-retain -p '{"volumeBindingMode":"Immediate"}'` → `volumeBindingMode: Invalid value: "Immediate": field is immutable`; `reclaimPolicy` → `Forbidden: updates to reclaimPolicy are forbidden`. `changes` line updated.
- **#6:** external-provisioner "creates a PV and binds it" → "creates a PV already bound to the claim" (it pre-sets `claimRef`; the PV controller completes the bind).

## 2. Verified unchanged

- **#5 / #6:** PVC with no class and no default class → `Normal FailedBinding persistentvolume-controller no persistent volumes available for this claim and no storage class is set` (lab, with the `is-default-class` annotation temporarily removed). Setting `storageClassName` on that Pending claim afterwards is allowed (patch from unset → `local-retain` succeeded; a second change was refused, `spec is immutable after creation`), so "`reports` now names `fast-ssd`" holds.
- **#6:** EBS CSI `type` default `gp3` (parameters.md table: `gp3*`). k3s `local-path`: `WaitForFirstConsumer`, `Delete`, default-class annotation (lab).
- **#10:** pvc-protection finalizer and `Terminating` (docs "Storage Object in Use Protection"; lab); StorageClass `reclaimPolicy` defaults to `Delete` (storage-classes.md: "it will default to `Delete`").
- Metrics (`pvs` 0,0,0,0,0,1,2,2,3,2,3,3; zone mismatches; claim state) agree with text, diagram and `changes` on every step. Quiz answers `[1,0,1,2,0]`, one defensible answer each; `why` texts correct.

## 3. Learnability

- **#7:** `node affinity` was used before any lesson defines it (scheduling module comes later) → marked as a term with a gloss: "only nodes in that zone may use it". Split the resulting 27-word sentence.

## 4. Verification

```sh
npm run validate -- k8s/volumes-pv-pvc   # 12 steps · 0 errors · 0 warnings
npm run content -- k8s/volumes-pv-pvc    # 0 likely mistakes (!) · 0 to review (·)  (existing ignore long-text@step 6 kept)
npm run facts -- k8s                      # 419 mentions of known names · 0 names not in k8s-reference.json
```

Desktop shots of all 12 steps and phone (390×844) of steps 10–11 read in a scratch dir, then deleted. Steps 10/11 text fits; panel line `new Pod Pending; old Pod evicted → claim gone` fits the 540-wide panel.

## 5. Open doubts

- EBS/EFS behaviour is still from AWS docs, not an AWS run (as the writer noted); the lab stands in with `local-path`.
- Step 10 uses "node drain" as the event that evicts the old Pod; drains are taught later (`upgrades-maintenance`). Any deletion of the old Pod has the same effect.
- At 390×844 the scene shows a pannable crop (engine behaviour, not specific to this lesson).
