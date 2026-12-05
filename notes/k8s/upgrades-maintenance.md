# Writer notes: `k8s/upgrades-maintenance`

12 steps (plan had 10). Order: out of support → newer kubelet joins → upgrade order → removed API →
finding deprecated calls → control plane upgrade + skew windows → hard reboot → drain → node by node
with a PDB → in place vs surge vs blue-green → the treadmill → recap. The plan's deprecated-API step
was split into problem + solution, and the plan's "emptyDir warning" step folded into the drain step
(flags) and callout. Drain/PDB mechanics are referred back to `taints-topology-pdb`, not re-taught.

World: Harbor Shop control plane, Ops terminal, Shoppers → checkout Service → one Checkout Pod per
node, plus a `log-agent` DaemonSet Pod per node (makes `--ignore-daemonsets` visible). node-5 is a
newer-kubelet node (step 2) and a surge node (step 10). Step 11 draws the surge-replaced nodes in the
old slots and says so in `changes`.

## Corrections to the plan

- Plan step 2 said a newer kubelet makes "node registration break". False in the lab: a 1.35 k3s
  agent joined a 1.34 server and was Ready with no skew error. The lesson says it works but is
  unsupported/untested, and that nothing enforces the policy.
- Plan step 4's examples (`v1 Endpoints` removal, kubent/pluto) were not used. `v1 Endpoints` is
  deprecated but has no removal (`removed_release=""`); kubent/pluto were not verified, so only
  Kubernetes-native tools are named.
- Plan's "dropped 14%" replaced by a measured 24%.

## How claims were checked

Lab: own compose project `w-upg` in the scratchpad: `w-upg-k3s` (hostname control-plane,
127.0.0.1:16611, traefik/servicelb/metrics-server off, control-plane taint) + agents `w-upg-a1..a4`
(node-1..4), all `rancher/k3s:v1.34.13-k3s1` at first; an extra `w-upg-new` (v1.35.11) for step 2.
Workload: Checkout ×4 = `agnhost:2.53 netexec --delay-shutdown=10` with a readiness probe and an
emptyDir, Service, PDB `maxUnavailable: 1`, DaemonSet `log-agent` (busybox). Client Pod on node-4
calling the ClusterIP every 0.2 s with a 1 s timeout, logging ok/FAIL per second. Removed with
`docker compose down -v`; no other containers touched.

| Claim (step) | Evidence |
| --- | --- |
| ~3 minors/year; ~14 months patches (12 + 2 maintenance) (1, 11) | kubernetes/website `releases/release.md` (“approximately three times per year”), `releases/patch-releases.md` |
| 1.34 EOL 2026-10-27, last 1.34.13; 1.35/1.36/1.37 EOL 2027-02-28 / 06-28 / 10-28; 1.35 maintenance 2026-12-28 (1, 11) | kubernetes/website `data/releases/eol.yaml`, `schedule.yaml` (main, fetched 2026-12-05) |
| 1.38 due 2026-12-16 (1) | kubernetes/sig-release `releases/release-1.38/README.md` |
| kubelet newer than API server: joins Ready, no error (2) | lab: 1.35.11 agent on 1.34.13 server → `node-new Ready v1.35.11+k3s1`; agent logs had no skew error (renamed node-5 in the lesson) |
| Skew rules, order, no minor skipping, latest-patch recommendation, drain before minor kubelet upgrade, 3-behind warning, HA within one minor (2, 3, 6, 7, quiz 1–2) | kubernetes/website `releases/version-skew-policy.md` |
| No built-in API removed after 1.32 (4) | `docs/reference/using-api/deprecation-guide.md` (latest section: v1.32) |
| Removed version fails: `no matches for kind "Ingress" in version "extensions/v1beta1"` (4) | lab (`apply --dry-run=server`, also with `policy/v1beta1` PDB); 1.22 removal from the deprecation guide |
| kubelet 1.35 `failCgroupV1` default true, 1.34 false (4) | kubernetes/kubernetes `pkg/kubelet/apis/config/v1beta1/defaults.go` at v1.35.0 vs v1.34.0; cgroups concept page |
| Warning text, metric + labels, `removed_release=""` (5) | lab on 1.34 and 1.35: `kubectl get endpoints`; `/metrics` |
| Three channels (warning, metric, audit annotation) (5) | kubernetes.io blog 2020-09-03 “Warnings”; deprecation guide “Locate use of deprecated APIs” |
| Metric set again right after restart (5 callout) | lab: restarted server, metric already present before any client call |
| `kubectl convert` is a separate plugin (5) | deprecation guide note |
| CP upgrade: API back ~6 s, 0/146 failures (6) | lab: server image swapped 1.34.13 → 1.35.11 on the same volume; client log |
| kubectl 1.33 vs 1.35 warning text (6) | lab: `kubectl version` with local v1.33.9 client; no warning against 1.34 |
| Hard reboot: 28/115 failed (24%) over 52 s; NotReady at ~50 s (7) | lab: `docker kill w-upg-a1`; EndpointSlice ready=true until ~54 s poll; client log buckets |
| `--node-monitor-grace-period` default 50 s (7) | kube-controller-manager reference (website main) |
| Drain errors, flags, `SchedulingDisabled`, unschedulable taint, 17 s, 0 failures (8) | lab with k3s kubectl v1.35.11 (`kubectl drain node-1` without and with flags); `kubectl drain --help` |
| DaemonSet controller ignores cordons; emptyDir deleted with the Pod (8) | `kubectl drain --help`; volumes concept page |
| Pods not moved back after uncordon (9) | lab: node-1 uncordoned, no Checkout Pod returned |
| 429 + retry after 5 s with two Pods on one node (9) | lab drain output “error when evicting … (will retry after 5s): Cannot evict pod …” |
| GKE surge default maxSurge 1 / maxUnavailable 0, blue-green phases, soak 1 h, rollback during drain, PDB up to 1 h (10) | docs.cloud.google.com node-pool-upgrade-strategies (fetched 2026-12-05) |
| EKS 14 + 12 months, $0.10 vs $0.60 per cluster-hour, auto-upgrade of control plane only (11) | docs.aws.amazon.com EKS kubernetes-versions; aws.amazon.com/eks/pricing. 0.5 × 8760 = $4,380 (node -e) |

## Doubts left open

- Step 2: the lesson does not claim a specific breakage from a newer kubelet; none was observed.
- Step 6's 6 s / 0 failures is a single-server k3s restart; managed or HA control planes behave
  differently (no claim made about them).
- Step 8's 0 failures relied on Checkout delaying shutdown 10 s after SIGTERM (stated in the panel).
- Step 9 quotes a run where node-1 held two Checkout Pods; the diagram drains node-2 with one. The
  panel title says “two Pods on one node”.
- EKS/GKE dates and prices change; checked 2026-12-05.
