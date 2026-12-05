# Writer notes: `k8s/observability-debugging`

Scenario: a bad release leaves three prod Pods in three states (Checkout `CrashLoopBackOff`,
Billing `ImagePullBackOff`, Fulfillment `Pending`). Triage order STATUS → Events → logs
`--previous` → EndpointSlice → `kubectl debug`, then a morning where Events and logs are gone,
then Prometheus + kube-state-metrics + node log agent, then alert noise vs sustained-state alerts.
Metrics: triage time (illustrative minutes, said so in step 1), firing alerts, failing Pods, root
cause. 12 steps (plan had 10): "evidence gone" and "alert noise → real alerts" got their own steps
so each problem precedes its fix. Pods get new names after each Deployment fix (a template change
creates a new Pod), so later commands use `checkout-7f9c`, `fulfillment-8d2q`, `fulfillment-9k2x`.

## How claims were checked

**Lab:** throwaway `rancher/k3s:v1.35.11-k3s1` container `w-obs-k3s` (own compose project,
port 16529), removed afterwards. kubectl client v1.33.9.

| Lesson claim | Observed |
| --- | --- |
| Pending, insufficient memory (step 2) | 64Gi request: `Warning FailedScheduling default-scheduler 0/1 nodes are available: 1 Insufficient memory. no new claims to deallocate, preemption: …` (lesson writes the 3-node form `0/3 … 3 Insufficient memory.`) |
| Node affinity wording | `0/1 nodes are available: 1 node(s) didn't match Pod's node affinity/selector.` |
| Unbound PVC wording | PVC with missing StorageClass: `0/1 nodes are available: pod has unbound immediate PersistentVolumeClaims. not found` |
| Bad tag (step 3) | `Failed to pull image "registry.k8s.io/pause:3.99-typo": … not found`, `Error: ErrImagePull`, `Back-off pulling image …`, `Error: ImagePullBackOff`; STATUS alternates ErrImagePull / ImagePullBackOff |
| Private repo without creds | `ghcr.io/<nonexistent>/checkout:1.4.2`: `… failed to authorize: failed to fetch anonymous …` |
| CrashLoopBackOff backoff 10 s doubling, 5 min cap (step 4) | kubelet log: `back-off 10s`, `20s`, `40s`, `1m20s`; later waiting message `back-off 5m0s restarting failed container=…`; STATUS shows `Error`/`OOMKilled` between restarts and `CrashLoopBackOff` while waiting |
| `kubectl logs` shows only the new container; `--previous` shows the crash (step 4) | Pod echoing `listening on :8080`, sleeping 8 s, printing a panic, exit 2: while Running after restart, `logs` = only the listening line, `logs --previous` = both lines; `describe`: `Last State: Terminated, Reason: Error, Exit Code: 2` |
| OOMKilled → 137 (step 4 callout) | busybox `tail /dev/zero` with 32Mi limit: `Reason: OOMKilled, Exit Code: 137` |
| Empty EndpointSlice + Connection refused (step 5) | Service selector `app: checkuot`: `checkout-btr52 IPv4 <unset> <unset>`; `wget` from a Pod: `can't connect to remote host (10.43.x.x): Connection refused` |
| `exec` into shell-less image fails (step 6) | `pause:3.10`: `OCI runtime exec failed: exec failed: unable to start container process: exec: "sh": executable file not found in $PATH` |
| `kubectl debug --target` (step 7) | busybox ephemeral container: `ps` showed `/pause` as PID 1 (process namespace shared); Pod restarts stayed 0; ephemeral containers stay listed in `spec.ephemeralContainers` |
| NetworkPolicy allowing only DNS egress → nslookup OK, connect refused (step 7) | `nslookup billing…` resolved; `wget billing:8080` → `Connection refused` (k3s's policy controller rejects; other CNIs may drop and time out); deleting the policy → `ok` |
| `pods/ephemeralcontainers` subresource | `/openapi/v3/api/v1` path list |
| Node debugging (step 7 callout) | `kubectl debug node/<n> --image=busybox:1.36`: Pod `node-debugger-…`, `hostNetwork: true`, `hostPID: true`, hostPath `/` at `/host` |
| Events gone / deleted Pod logs (step 8) | empty namespace: `No events found in prod namespace.`; deleted Pod: `error from server (NotFound): pods "…" not found` |
| cAdvisor metric names (step 9) | `kubectl get --raw /api/v1/nodes/<n>/proxy/metrics/cadvisor`: `container_memory_working_set_bytes`, `container_oom_events_total` |
| k3s does not override `--event-ttl` | apiserver args in container log contain no `event-ttl` |

**Docs** (kubernetes/website `release-1.35` branch):
- `pod-lifecycle.md`: backoff "(10s, 20s, 40s, …), that is capped at 300 seconds (5 minutes)",
  reset after 10 minutes. Feature gates: `ReduceDefaultCrashLoopBackOffDecay` alpha (default off,
  from 1.33); `KubeletCrashLoopBackOffMax` beta, default on in 1.35 (per-node
  `crashLoopBackOff.maxContainerRestartPeriod`, 1s–300s). So the default 10 s → 5 min stands in
  1.35; left the gates out of the lesson body.
- `kube-apiserver.md`: `--event-ttl` default `1h0m0s`, "Amount of time to retain events."
- `images.md`: ImagePullBackOff delay rises to "a compiled-in limit, which is 300 seconds".
- `logging.md`: `kubectl logs --previous`; `containerLogMaxSize` default 10Mi,
  `containerLogMaxFiles` 5; `/var/log/pods`; evicted Pod's logs go with it; node-level agent as a DaemonSet.
- `ephemeral-containers.md`: stable since v1.25; no ports/probes/resources; never restarted;
  cannot be changed or removed. `debug-running-pod.md`: `--target` shares process namespace
  (runtime must support it); node debug: `/host`, host IPC/Network/PID namespaces; `legacy`
  profile still default (kubectl 1.33 warns it is deprecated).
- `system-metrics.md`: kubelet `/metrics/cadvisor`.

**Other sources:** kube-state-metrics `docs/metrics/workload/pod-metrics.md` (metric names
`kube_pod_container_status_last_terminated_reason`, `..._waiting_reason`, `..._restarts_total`,
`kube_pod_status_ready{condition}`); kubernetes-mixin `alerts/apps_alerts.libsonnet`
(`KubePodCrashLooping`: waiting reason CrashLoopBackOff, `for: 15m`; `KubePodNotReady`: `for: 15m`;
both `severity: warning`); Prometheus `docs/storage.md` (retention defaults to `15d`) and
`alerting_rules.md` (`for` clause).

`npm run facts -- k8s`: 0 unknown names. `npm run content`: 0 likely mistakes; silenced
`term-before-definition@step 1` (CrashLoopBackOff appears in the step-1 status list, defined in
step 4) and `long-text@step 10` (the real metric name is one long token).

## Doubts

- Illustrative, marked as such: triage minutes, 9 pages a night, 12Gi request, 8 GiB nodes,
  512Mi limit, Pod/IP names.
- "Connection refused" from a NetworkPolicy is k3s/kube-router behaviour; the body says other
  CNIs may differ only in the notes, not in the lesson (the step text says the connection "is refused").
- SLO burn-rate alerting is described without numbers (no multiwindow factors quoted).
