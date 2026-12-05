# Review: `k8s/observability-debugging`

Reviewed `content/k8s/lessons/observability-debugging.js` independently against a throwaway
`rancher/k3s:v1.35.11-k3s1` container (`rv-obs-k3s`, own compose project in a fresh `/tmp` dir,
port 16593, kubectl client v1.33.9, removed afterwards), kubernetes/website `release-1.35`
(`pod-lifecycle.md`, feature gate `KubeletCrashLoopBackOffMax.md`), kubernetes-mixin `master`
`alerts/apps_alerts.libsonnet`, the writer's notes, `content/k8s/subject.js`, and the overlapping
lessons `probes-lifecycle.js` and `resources-qos.js`.

## 1. Facts: errors fixed

- **#3 auth error:** "`failed to authorize` means a private registry …" → "An auth error (`failed to authorize`, or Docker Hub's `pull access denied`) means …". Lab: ghcr.io gives `failed to authorize: failed to fetch anonymous token … 403 Forbidden`; docker.io gives `pull access denied, repository does not exist or may require authorization: server message: insufficient_scope: authorization failed`. The string is registry-specific.
- **#4 plain `kubectl logs`:** "reads the current container, which just restarted and looks fine" → "Once a restarted container is up, plain `kubectl logs` reads it, and it looks fine." Lab: during the back-off wait (container terminated/waiting), plain `logs` **also** prints the panic; only while the new container is Running does it show just `listening on :8080` (`--previous` then shows both lines). Quiz 1 already says `Running`, so it stands.
- **#4 story:** "dies on its first payment" → "panics seconds later". The checkout Service had an empty EndpointSlice (step 5) the whole time, so no payment could reach it.
- **#4 backoff:** added "by default": `KubeletCrashLoopBackOffMax` is beta, **on by default in 1.35**, so `crashLoopBackOff.maxContainerRestartPeriod` can lower the 300 s cap per node. Lab kubelet log: `back-off 10s`, `20s`, `40s`, `1m20s`, `2m40s`.
- **#6 logic:** "Is it DNS, a policy, or Billing itself?" → "Is it a policy, the billing Service, or Billing itself?". The log line already carries the resolved IP, so DNS had worked.
- **#7 CNI behaviour:** "is refused" → "fails … (k3s rejects it; many CNIs drop it, so it times out.)". Refused is k3s/kube-router behaviour (writer's lab); Calico and Cilium drop denied packets by default.
- **#8 story:** "crashed repeatedly, then its Pod was replaced on another node" → "crashed repeatedly. At 04:00 its node was drained, and a new Pod started on another node." A crash loop or OOM kill restarts the container in the same Pod; something has to replace the Pod.
- **#11 burn rate:** "It checks a short and a long window, so brief blips do not page" → "It needs a long and a short window both burning: brief blips do not page, and it clears soon after a fix." (SRE workbook multiwindow: the long window gives significance, the short one quick reset.) Panel "(fast + slow window)" → "(long + short window)".
- **#1 illustrative marking:** "(all triage times … are illustrative)" → "(times, sizes and counts … are illustrative)", covering 12Gi / 8 GiB / 512Mi / 9 pages.

## Verified as written (lab, k3s v1.35.11)

- `Failed to pull image "registry.k8s.io/pause:3.99-typo": … not found`, `Error: ErrImagePull`, `Error: ImagePullBackOff` (reason `Failed`).
- STATUS during back-off: `Error` until the kubelet re-syncs, then `CrashLoopBackOff` with `back-off 1m20s restarting failed container=…`; `Last State: Terminated, Reason: Error, Exit Code: 2`.
- Empty slice: `checkout-8prcb IPv4 <unset> <unset>`; `wget checkout:8080` → `Connection refused` (kube-proxy REJECT).
- `kubectl events -n empty` → `No events found in empty namespace.`; deleted Pod → `error: error from server (NotFound): pods "fulfillment-8d2q" not found in namespace "prod"` (panel abbreviates with `…`).
- `exec -- sh` into `pause:3.10` → `OCI runtime exec failed: … exec: "sh": executable file not found in $PATH`.
- `kubectl debug --image=busybox:1.36 --target=app`: `ps` shows `/pause` as PID 1; restartCount stays 0; ephemeral container listed in `spec.ephemeralContainers`. kubectl 1.33 warns `--profile=legacy is deprecated`.
- kubernetes-mixin: `KubePodCrashLooping` = `max_over_time(kube_pod_container_status_waiting_reason{reason="CrashLoopBackOff"}[5m]) >= 1`, `for: 15m`; `KubePodNotReady` = phase Pending/Unknown **or** Running with `kube_pod_status_ready{condition="true"} == 0`, `for: 15m`. So the panel's "Ready condition false" is right for current master (older mixin versions were phase-only).
- Event TTL 1h, Prometheus 15d retention, `containerLogMaxSize` 10Mi: as in writer's notes.

## 2. Learnability

- Overlap: OOMKilled/137 points back to **Requests, Limits & Pod QoS** rather than re-teaching; readiness is one parenthetical. No re-teaching of probes.
- Bodies 52–88 words, no sentence over 25 words.

## 3. Quiz

Unchanged. Five questions, answers at [1, 2, 0, 1, 1], one defensible answer each; `why`s are correct.

## 4. Verification

```
npm run validate -- k8s/observability-debugging   # 12 steps · 0 errors · 0 warnings
npm run content -- k8s/observability-debugging --all   # 0 likely mistakes · 0 to review
npm run facts -- k8s                               # 0 names not in k8s-reference.json
```

Desktop shots of all 12 steps and 390x844 shots of steps 4, 7, 9 in a temporary `/tmp` dir: no overlaps; phone diagram pans as elsewhere in the course. Deleted afterwards.

## Open doubts

- Step 2 shows only the first sentence of `FailedScheduling`; 1.35 appends `preemption: …` text.
- `kubectl debug` profile default: still `legacy` (deprecated) in kubectl 1.33; not checked against a 1.35 client. The lesson does not name a profile.
