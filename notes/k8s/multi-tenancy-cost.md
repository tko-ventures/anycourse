# Writer notes: `k8s/multi-tenancy-cost`

11 steps (plan: 10). Changes from the plan's storyboard:

- Step 1 is a calm setup and step 2 the noisy neighbor. The plan had analytics' 40 Pods "unrequested"
  (BestEffort) starving the nodes. That is the wrong mechanism: BestEffort Pods book nothing, so they
  never block Checkout's scheduling, and Checkout's requests protect its CPU share. The lesson uses
  40 Pods *with* requests (500m each) that book the cluster, so Checkout's HPA replicas go Pending.
- The plan's "LimitRange" step 4 became step 5; the 403-for-missing-requests problem is step 4.
- Metrics follow `team-analytics` only. "Idle of requested" = (requested − used) ÷ requested.
- Step 9's plan wording ("shares … etcd") kept; the vCluster / sandbox / dedicated nodes middle ground
  is in step 10's body, callout and panel.

## Illustrative numbers (all computed with `node -e`)

4 nodes × 8 vCPU = 32; $30 per vCPU-month → $240 per node, $960 for 4, $1,200 for 5.
Idle: (4−3)/4 = 25 · (20−17)/20 = 15 · (8−7)/8 = 12.5 → 13 · (1−0.5)/1 = 50 · (24−4)/24 = 83.3 → 83 ·
(8−4)/8 = 50. 40 × 0.5 = 20; 16 × 0.5 = 8; 40 − 16 = 24 rejected; 4 × 250m = 1 vCPU; 8 × 3 = 24.
Booked: 12+4 = 16, 12+20 = 32, 14+8 = 22, 14+0 = 14, 14+1 = 15, 14+24 = 38 of 40, 14+8 = 22.
OpenCost before: analytics 24 × 30 = 720, checkout 14 × 30 = 420, idle 1,200 − 1,140 = 60.
After: 240, 420, idle 960 − 660 = 300. Batch Pods: request = limit = 500m CPU, 512Mi, so only
`requests.cpu` binds (16 × 0.5 = 8 ≤ 12 limits.cpu; 8Gi ≤ 16Gi).

## Lab (k3s v1.35.11+k3s1, private container, 2026-12-05)

| Claim (step) | How observed |
| --- | --- |
| No-resources Pod under a cpu+memory quota → 403 with “failed quota: analytics-quota: must specify limits.cpu for: job; limits.memory for: job; requests.cpu for: job; requests.memory for: job” (4) | `kubectl apply` of a bare Pod; `-v=6` showed `status="403 Forbidden"`. The panel swaps the Pod/container names (`notebook-1`, `notebook`) |
| Requests-only Pod still rejected when the quota lists limits: “must specify limits.cpu for: job; limits.memory for: job” (4 callout) | Pod with requests only |
| Over-quota creation by a controller: kubectl apply succeeds; `FailedCreate` events with “exceeded quota: analytics-quota, requested: requests.cpu=2, used: requests.cpu=8, limited: requests.cpu=8”; Deployment 4/6 with `ReplicaFailure` (3) | Deployment ×6 at 2 vCPU under `requests.cpu: 8`. Panel uses 500m (format `requests.cpu=250m` seen in another run) |
| Job under quota retries and completes (3) | Job completions/parallelism 6 at 2 vCPU, quota 8: 4 ran, `FailedCreate` events on the Job, then `Complete 6/6` |
| Quota never evicts: added over running Pods it showed used 12 / hard 4, new Pods rejected (3 callout, quiz 1) | Deployment ×6 at 2 vCPU, then `kubectl create quota small --hard=requests.cpu=4,limits.cpu=6`, then scale to 7 |
| LimitRange injects `defaultRequest` 250m/256Mi and `default` 500m/512Mi before the quota check; Pod is `Burstable` (5) | Bare Pod admitted under the quota after the LimitRange was added; `qosClass: Burstable` |
| “maximum cpu usage per Container is 2, but limit is 3” → Forbidden (5) | Pod with 3-CPU request and limit against `max.cpu: 2` |
| `persistentvolumeclaims: 5` is a valid quota item (3 panel) | Accepted in the applied ResourceQuota, shown by `describe quota` |

Quota usage lags deletions by a moment: right after deleting a Deployment, a new Pod was still rejected
against the old `used`. Not in the lesson.

## Docs (fetched 2026-12-05)

- kubernetes.io Resource Quotas: compute quota requires every new Pod to set requests or limits
  for that resource; 403 Forbidden on violation; changes don't affect existing resources;
  first-come-first-served when quotas exceed capacity.
- kubernetes.io Limit Ranges: defaults injected at admission; validation only at admission; 403 on violation.
- kubernetes.io Multi-tenancy: soft vs hard wording, namespaces don't cover CRDs, StorageClasses,
  webhooks; quotas can't cover network traffic (node isolation suggested); virtual control plane
  (API server, controller manager, etcd) leaves the data plane shared; sandboxing via VM or
  userspace kernel for untrusted code; node isolation with taints/tolerations; cluster per tenant.
- vcluster.com: control plane runs as a Pod in a host namespace; shared nodes are the OSS default.
- OpenCost spec: workload cost = max(request, usage); cluster idle = asset cost − workload cost.
  OpenCost API docs: `/allocation`, `aggregate=namespace`, `includeIdle` → `__idle__`.
- VPA `Off` mode and Karpenter consolidation / NodePool `limits`: as verified in
  `autoscaling-hpa-vpa` and `cluster-autoscaling` notes; not re-run here.

## Doubts

- gVisor = userspace kernel, Kata = lightweight VMs: from general knowledge of the projects; the
  k8s docs only say “virtual machine or userspace kernel”. `RuntimeClass` in `node.k8s.io/v1` seen
  in the lab's `kubectl api-resources`.
- OpenCost's per-node pricing and the exact $ split are a simplification (it also prices memory).
