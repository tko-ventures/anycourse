# Review: `k8s/multi-tenancy-cost`

Reviewed `content/k8s/lessons/multi-tenancy-cost.js` independently against kubernetes.io `multi-tenancy.md` (raw source from `kubernetes/website` main), the OpenCost specification (opencost.io/docs/specification), gvisor.dev/docs, katacontainers.io, `content/k8s/subject.js`, the writer's notes, and a private k3s `v1.35.11+k3s1` container (`rv-mt-k3s`, 127.0.0.1:16473, removed after).

## 1. Facts & Arithmetic Verified

- **Lab, re-run exactly as the lesson shows it** (quota `requests.cpu 8, limits.cpu 12, requests.memory 16Gi, limits.memory 24Gi, persistentvolumeclaims 5`):
  - Bare `notebook-1` Pod → `Error from server (Forbidden): error when creating "STDIN": pods "notebook-1" is forbidden: failed quota: analytics-quota: must specify limits.cpu for: notebook; limits.memory for: notebook; requests.cpu for: notebook; requests.memory for: notebook` (step 4 panel matches, minus kubectl's `error when creating` prefix).
  - Job `backfill`, parallelism/completions 40, 500m/512Mi request = limit → exactly 16 Pods; `FailedCreate`: `exceeded quota: analytics-quota, requested: requests.cpu=500m, used: requests.cpu=8, limited: requests.cpu=8` (step 3 panel verbatim). `describe quota`: `limits.cpu 8/12`, `limits.memory 8Gi/24Gi`, `requests.memory 8Gi/16Gi`: only `requests.cpu` binds, as the writer claimed.
  - LimitRange `analytics-defaults` → bare Pod admitted with `requests 250m/256Mi, limits 500m/512Mi`, `qosClass: Burstable`; 3-CPU container → `maximum cpu usage per Container is 2, but limit is 3` (step 5).
  - Quota added over 3 running Pods (`used 30m / hard 10m`): all 3 kept running; scaling to 4 created no Pod (step 3 callout, quiz 1).
- **OpenCost spec:** CPU = “The greater of requested and used CPU”, memory likewise; idle = asset cost − workload cost. `max(request, usage)` claim is correct; the lesson prices CPU only (simplification, now marked illustrative in the step 7 panel).
- **gVisor** (“an application kernel … runs in userspace”) and **Kata** (“secure container runtime with lightweight virtual machines”, “dedicated kernel”) match step 10's “userspace kernel” / “lightweight VMs”.
- **Multi-tenancy doc:** soft/hard wording, “Quotas cannot protect against all kinds of resource sharing, such as network traffic. Node isolation … may be a better solution” (step 9 callout), CRDs/StorageClasses/webhooks not namespaced, virtual control plane = API server + controller manager + etcd, and “per-tenant control planes do not solve isolation problems in the data plane”.
- **Arithmetic (`node -e`):** 4×8=32, 32×30=960, 8×30=240, 5×240=1200; idle 25/15/13 (12.5)/50/83 (83.3)/50 %; 40×0.5=20, 16×0.5=8, 40−16=24, 4×0.25=1, 8×3=24; $720/$120/$600; OpenCost before 720+420+60=1200, after 240+420+300=960; booked 16, 32, 22, 14, 15, 38/40, 22. All match metrics, panels and `changes`.

## 2. Errors Fixed

- **#1/#2/#3 Checkout sizing:** `Checkout ×4 · requests 12 vCPU` then “HPA adds two replicas of 1 vCPU each” → `×6 · requests 14 vCPU` read as 3 vCPU per replica, then 1. → body “Storefront and Checkout request 12 vCPU together, 1 vCPU per Checkout replica”; box subs `requests 12/14 vCPU` → `team total 12/14 vCPU` (steps 1, 3–10).
- **#11 recap:** “Untrusted code needs its own kernel … or cluster, or at least its own control plane” → “…or cluster; a virtual control plane alone still shares the nodes” (doc: virtual control planes do not solve data-plane threats).
- **#7 panel:** `max(request, usage) × price` → `… × price ($30/vCPU, illustrative)`.

## 3. Quiz

- **Q1 option 0:** “until usage drops below 8” → “until requests fall below 8” (quota counts requests; the lesson contrasts usage with requests). Answers stay at `[0, 1, 2, 1]`.

## 4. Verification

```sh
npm run validate -- k8s/multi-tenancy-cost   # 11 steps · 0 errors · 0 warnings
npm run content -- k8s/multi-tenancy-cost    # 0 likely mistakes (!) · 0 to review (·)
npm run facts -- k8s                         # 0 names not in k8s-reference.json
```

Desktop shots of all 11 steps and 390×844 of steps 1 and 7 in a fresh /tmp dir: no overlaps; step 1 body is now longer and the callout scrolls (acceptable). Shots and container deleted.

## 5. Open Doubts

- Step 8 says soft tenancy “suits tenants who trust each other”; the doc defines hard as for tenants that do not trust each other and soft only as “weaker isolation”. A fair reading, left.
- Real FailedScheduling messages add a `preemption: …` clause; step 2 shows the short form.
