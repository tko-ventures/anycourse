# Review: `k8s/resources-qos`

Reviewed `content/k8s/lessons/resources-qos.js` independently against Kubernetes 1.35 primary documentation (`kubernetes/website`: `node-pressure-eviction.md`, `taint-and-toleration.md`, `pod-qos.md`; the v1.35 in-place resize GA blog), a `rancher/k3s:v1.35.11-k3s1` lab, `content/k8s/subject.js`, `content/k8s/facts/k8s-reference.json`, `notes/k8s/plan.md`, `docs/REVIEW.md` and `docs/AUTHORING.md`.

## 1. Facts & Arithmetic Verified (Kubernetes 1.35)

- **QoS classes (k3s lab):** a Pod with no resources is `BestEffort`; `limits.cpu: 200m` alone defaults `requests.cpu: 200m` and gives `Burstable` (matches Step 2's scheduler sub `200m CPU req`); `requests == limits` for CPU and memory gives `Guaranteed`.
- **CFS quota (k3s lab):** `limits.cpu: 200m` → `cpu.max = 20000 100000` (20 ms per 100 ms period). BestEffort `cpu.weight = 1`.
- **OOMKilled (k3s lab):** a Python allocator under `limits.memory: 64Mi` → `lastState.terminated.reason: OOMKilled`, `exitCode: 137`, restart count climbing.
- **In-place resize (k3s lab + blog):** GA in v1.35 (alpha 1.27, beta 1.33). `kubectl patch pod guar --subresource resize` from 100m/64Mi to 150m/96Mi: `restartCount` stays 0, `cpu.max` → `15000 100000`, `memory.max` → `100663296`, QoS stays `Guaranteed`. `resizePolicy` is not written into the spec by default; behaviour defaults to `NotRequired`. Lowering only `requests.cpu` is rejected: `Pod QOS Class may not change as a result of resizing`. Patching resources without the subresource is rejected.
- **Eviction ranking (`node-pressure-eviction.md`):** kubelet ranks by (1) usage exceeds requests, (2) Priority, (3) usage relative to requests. "The kubelet does not use the pod's QoS class to determine the eviction order." Default hard threshold `memory.available<100Mi`.
- **Memory-pressure taint (`taint-and-toleration.md`):** the control plane (node controller), not kubelet, adds `node.kubernetes.io/memory-pressure`; non-BestEffort Pods get a toleration automatically, so the taint keeps only new **BestEffort** Pods off the node.
- **Arithmetic recomputed (`node -e`):** `2+2+1.12+1.04+1.20 = 7.36`, `7.36/8 = 92%`, free `0.64`; after Temp-Job `8-6.16 = 1.84 < 2` → evict Analytics; `5.12/8 = 64%`; freed `2.24`; `1.04-0.5 = 0.54`; Step 3 `2.5/8 = 31%`; Step 9 `0.3+0.5 = 0.8` vCPU used, `1-0.8/4 = 80%` idle.

## 2. Errors Fixed

- **#6 / #7 eviction order was wrong for the lesson's own numbers:** Analytics was 0.94 GiB over request and Temp-Job 0.80 GiB, so kubelet would evict **Analytics first**. Numbers swapped to Analytics 1.44 → 1.04 GiB (0.54 over) and Temp-Job 0.80 → 1.20 GiB; total 7.36 GiB and 2.24 GiB freed stay the same. Updated in body, panels, tags, link labels, changes.
- **#6 no threshold reached:** 0.64 GiB free does not cross the default `memory.available<100Mi`, and with any threshold ≤1.84 GiB kubelet would stop after one eviction. Added Harbor Shop's illustrative `memory.available<2Gi` (default `100Mi` stated); Step 7 now says free RAM is still 1.84 GiB < 2 GiB after the first eviction.
- **#6 taint:** "kubelet … sets the taint to block new scheduling" / panel "blocks new Pods" → kubelet reports `MemoryPressure`, the control plane adds the taint, which keeps new `BestEffort` Pods off.
- **#7 "evicts BestEffort first":** title, goal, body, callout, recap and quiz 3 `why` now say kubelet evicts Pods furthest over their requests first, and that QoS class only predicts the order.
- **#9 impossible packing:** two 2000m/4Gi Pods = 8 GiB requested on an 8 GiB node with 1.12 GiB of daemons. Now 2000m/3Gi; the scenario turns on CPU (4/4 vCPU requested). Panel said "actual 0.6 vCPU" but the Pods use 15% + 25% of 2000m = 0.8 vCPU; "60% idle" was RAM, not CPU → "0.8 / 4.0 vCPU used, 80% of CPU idle".
- **#2:** "starving unreserved Checkout threads": both BestEffort Pods have equal `cpu.weight`, so Checkout isn't starved. Changed to: Checkout must fight Analytics for every slice.

## 3. Learnability

- Metric label `QoS class` → `Checkout QoS`. The metric follows Checkout, which was confusing at Step 3, where Analytics is the Pod being OOMKilled.
- #4 changes now record Analytics' new 500m/512Mi request and 3Gi limit, which appeared in the scene without being listed.
- #8: names `NotRequired` as the default and marks 18 ms as illustrative.
- All bodies are 58–105 words and no sentence runs over 24 words.

## 4. Quiz

- Q3 `why` rewritten around the real ranking. The answer and its options are unchanged.
- Q1, Q2 and Q4 checked against the lab results above and left unchanged. Answer positions `[1, 2, 0, 1]`.

## 5. Open Doubts

- "Linux CFS" in Steps 2 and 10 and in Q1: kernels 6.6+ schedule with EEVDF, but the quota mechanism is still called CFS bandwidth control (`cpu.max`). I kept the wording.
- The `memory.available<2Gi` threshold is high for an 8 GiB node. It is there so that two evictions are needed. Under kubeadm-style allocatable it would also cut allocatable memory to about 6 GiB, which the lesson doesn't mention. Step 9's 6 GiB of requests still fits.
- Step 5's 60% RAM figure (4.8 GiB) is not broken down anywhere. It is illustrative.

## 6. Verification

```sh
npm run validate -- k8s/resources-qos   # 1 lessons checked, 10 steps · 0 errors · 0 warnings
npm run content -- k8s/resources-qos --all   # 0 likely mistakes (!) · 0 to review (·)
npm run facts -- k8s                     # 313 mentions · 0 names not in k8s-reference.json
```

Screenshots of all 10 steps at desktop size, and of Steps 6 and 7 at 390×844, were written to a scratch directory, checked, then deleted. The `review-rq-k3s` container was stopped and later removed by something outside this session partway through. The resize results above come from a short-lived container of my own (`rv-rq-own`), which has also been removed.
