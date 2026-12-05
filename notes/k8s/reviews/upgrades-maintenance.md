# Review: `k8s/upgrades-maintenance`

Reviewed `content/k8s/lessons/upgrades-maintenance.js` independently on 2026-12-05 against
`kubernetes/website` main (`data/releases/eol.yaml`, `data/releases/schedule.yaml`,
`releases/version-skew-policy.md`, `deprecation-guide.md`, kube-controller-manager reference),
`kubernetes/sig-release` `release-1.38/README.md`, `kubernetes/kubernetes` v1.34.0/v1.35.0 kubelet
`defaults.go` and apiserver `endpoints/metrics/metrics.go`, `kubernetes/kubectl` drain sources,
docs.aws.amazon.com EKS `kubernetes-versions`, aws.amazon.com/eks/pricing, docs.cloud.google.com
`node-pool-upgrade-strategies`, `content/k8s/facts/`, and a k3s v1.35.11 lab.

## 1. Facts verified

- **Releases (`eol.yaml`, `schedule.yaml`):** 1.34 EOL 2026-10-27, final patch 1.34.13. 1.35 maintenance
  2026-12-28, EOL 2027-02-28; 1.36 EOL 2027-06-28; 1.37 (released 2026-08-26) EOL 2027-10-28.
  Supported on 2026-12-05: 1.35, 1.36, 1.37. 1.38.0 planned Wednesday 16 December 2026 (sig-release).
- **Skew policy:** kubelet and kube-proxy never newer than kube-apiserver, up to three minors older;
  kube-proxy within three of its kubelet; controller-manager/scheduler same or one older; kubectl ±1;
  HA API servers within one; no minor skipping even single-instance; drain before a minor kubelet
  upgrade ("in-place minor version kubelet upgrades are not supported"); three-behind warning. Step 6
  panel (1.32–1.35, 1.34–1.36) and quizzes 1–2 are right.
- **APIs:** deprecation guide's newest removal section is v1.32; extensions/v1beta1 Ingress removed in
  1.22. `failCgroupV1` default `false` at v1.34.0, `true` at v1.35.0 (`defaults.go` line 292).
- **Metric:** label set is `group, version, resource, subresource, removed_release` (source + lab).
- **Node lifecycle / drain:** `--node-monitor-grace-period` default 50s; drain error
  "cannot delete Pods with local storage (use --delete-emptydir-data to override)"; DaemonSet
  controller "ignores unschedulable markings".
- **GKE:** surge default maxSurge 1 / maxUnavailable 0; PDBs respected up to one hour; blue-green
  phases create → cordon → drain in batches → soak (node pool soak default 3600 s) → delete;
  rollback in the drain phase stops draining and uncordons the blue pool.
- **EKS:** 14 months standard + 12 extended, $0.10 vs $0.60 per cluster-hour; at end of extended
  support only the control plane is auto-upgraded (managed/self-managed nodes stay; Auto Mode nodes
  may update). `node -e 'console.log(0.5*8760)'` → 4380. 28/115 → 24.3%.

## 2. Errors fixed

- #3 body: "Last, the kubectl on everyone’s laptop." → "kubectl may be one minor older or newer than
  the API server, so upgrade it alongside." Ops tag `4th` → `±1 minor`. (The policy gives no upgrade
  slot for kubectl; it is supported ±1, so a 1.35 kubectl against a 1.34 server is fine and avoids
  step 6's warning.) #12 recap "then kubectl" → "kubectl alongside".
- #5 panel: metric line lacked the `subresource=""` label → added (lab output:
  `apiserver_requested_deprecated_apis{group="",removed_release="",resource="endpoints",subresource="",version="v1"} 1`).
- #6: "Ops’ kubectl 1.33 … warns" → "`kubectl version` warns" (only `kubectl version` prints the skew
  warning; ordinary commands do not).
- #9: `checkout-pdb` tag `allowed: 1` (green) contradicted "3 ready endpoints" (4 desired,
  maxUnavailable 1 → 3 − 3 = 0 allowed) → `allowed: 0` (red), which is what brakes the next eviction.
  `changes` line reworded to "checked by kube-apiserver before each eviction (3 ready: 0 allowed)".
- #11 title "Done until the next one, in about four months" → "Done, and the next round is already
  due" (1.35 loses patches 2027-02-28, under three months away; the body already says so).

## 3. Learnability

- #8 first paragraph now refers back to the taints lesson ("As in the taints lesson, kubectl drain
  cordons … then evicts its Pods through the Eviction API") instead of re-teaching cordon/evict;
  dropped the `spec.unschedulable` detail. #9 already points to the taints lesson's PDB.
- #5 "reports each request to one in three places" → "reports each call to one in three ways".
- Body lengths 70–109 words.

## 4. Quiz

Unchanged. Answers [1, 2, 0, 1, 1]; each has one defensible answer. Quiz 1 note: the policy's
kube-apiserver "pre-requisites" bullet still says kubelets at N-1 or N-2 before upgrading to N
(left over from the n-2 era), while the kubelet section allows N-3; the quiz follows the kubelet
section ("1.33 or newer"), which is consistent with the warning box.

## 5. Verify

```sh
npm run validate -- k8s/upgrades-maintenance   # 12 steps · 0 errors · 0 warnings
npm run content -- k8s/upgrades-maintenance    # 0 likely mistakes (!) · 0 to review (·)
npm run facts -- k8s                           # 0 names not in k8s-reference.json
```

Screenshots: all 12 steps at 1440×900 plus steps 5 and 9 at 390×844, in a fresh `/tmp` dir, read
and deleted. No overlaps; step 9's red `allowed: 0` tag reads clearly.

## 6. Lab (kept)

Compose project `rv-upg` from a fresh `/tmp/rv-upg-lab`, one `rancher/k3s:v1.35.11-k3s1` server
(`rv-upg-k3s`, 127.0.0.1:16671). `kubectl get endpoints -A` → "Warning: v1 Endpoints is deprecated in
v1.33+; use discovery.k8s.io/v1 EndpointSlice"; `/metrics` line above. Removed with
`docker compose down -v`; directory deleted.

## 7. Open doubts

- Writer's lab timings (6 s API gap, 0/146, 28/115 over 52 s, 17 s drains, newer kubelet joining
  Ready) were not re-run; the arithmetic is consistent.
- 1.38's date is the planned date; recheck after 16 December 2026. EKS/GKE prices and defaults
  change; checked 2026-12-05.
