# Review: k8s/autoscaling-hpa-vpa

Reviewer pass, Dec 2026. Lesson `content/k8s/lessons/autoscaling-hpa-vpa.js` (11 steps, 5 quiz
questions). Checked against the kubernetes.io HPA concept page (source markdown, `kubernetes/website`
main) and feature-gate pages, VPA 1.5.0–1.8.1 release notes and docs at tag
`vertical-pod-autoscaler-1.8.1`, KEDA 2.21 ScaledObject spec, `content/k8s/facts/`, and a private
k3s v1.35.11 container (`rv-hpa-k3s`, removed afterwards).

## 1. Factual Fixes

- **#7 InPlaceOrRecreate:** `resizes Pods in place (GA in Kubernetes 1.35)` → `(GA in Kubernetes 1.35 and VPA 1.6)`.
  The old text read as if the VPA mode was a Kubernetes feature. In-place Pod resize
  (`InPlacePodVerticalScaling`) is stable from 1.35 (feature-gate page). The VPA mode went alpha 1.4, beta 1.5, GA 1.6
  (`docs/features.md` at 1.8.1; 1.6.0 notes: "Promote InPlaceOrRecreate feature to GA, defaulted to enabled").
- **#7 callout:** `Auto is deprecated` → `Auto is deprecated since VPA 1.5` (1.5.0 notes: "deprecate UpdateMode `Auto`";
  1.6.0 notes: "Correctly mark ... Auto as deprecated, that was deprecated in VPA 1.5"; quickstart: "currently equivalent to Recreate").
- **#10 callout:** added the gate's state: `HPAScaleToZero` alpha (off) 1.16–1.36, beta (on) from 1.37
  (feature-gate page). The v1.35 lab rejection stays correct.

Confirmed, no change: VPA v1 CRD at 1.8.1 says "The default is 'Recreate'", enum also has `InPlace`
(alpha since VPA 1.7, behind `--feature-gates=InPlace=true`; left out on purpose). known-limitations.md:
not with the HPA "on the same resource metric (CPU or memory)", fine on separate resources or custom/external metrics.
The default HPA behavior matches the lab (below). KEDA defaults: polling 30 s, cooldown 300 s (scale to 0 only),
min 0, max 100, HPA `keda-hpa-{name}`, metricType `AverageValue`.

## 2. Learnability & Clarity

- **#3:** `within the tolerance of 1.0 (0.1 by default)` → `within the tolerance (0.1 by default) of 1.0`.
  The old wording read as if the tolerance were 1.0.
- **#6:** `dropped to 4, then 2, 318 s later` → `dropped to 4 at 318 s and to 2 at 333 s`
  (22:21:24 → 22:26:42 / 22:26:57).
- **#8 marked illustrative:** body now opens `Suppose ... (an illustration, not a lab run)`; bottom panel
  title `Two controllers, one signal (illustrative numbers)`. The lab had only the VPA recommender.
- **#9 callout:** names `custom.metrics.k8s.io` and `external.metrics.k8s.io`. Added to
  `facts/k8s-reference.json` and `API_GROUPS` in `dump-facts.mjs`, with docs provenance because the lab does not serve them.
- **#10:** `... external metric. ceil(...)` → `... external metric. Then ceil(...)`. The changes list now also has
  `− CPU-based HPA on Fulfillment`, because the HPA box and the `watchF` link change.

## 3. Quiz Review

No changes. Answers at positions `[1, 2, 0, 1, 2]`. Q1 `ceil(6×80/50)=ceil(9.6)=10`, and the policy allows
max(6+4, 12) = 12, so 10 is reached in one step. Q2 was reproduced in the lab (below). Q5's tempting
"lower the target to 10%" gives `ceil(1×10/10)=1`, so it rightly does not help.

## 4. Verification Commands & Output

```sh
docker run -d --name rv-hpa-k3s --privileged --cgroupns=host --tmpfs /run --tmpfs /var/run \
  -p 127.0.0.1:16481:6443 rancher/k3s:v1.35.11-k3s1 server --https-listen-port=6443 --tls-san=127.0.0.1 --disable=traefik
# metrics-server rancher/mirrored-metrics-server:v0.9.1, args include --metric-resolution=15s
kubectl get --raw /apis/custom.metrics.k8s.io     # Error from server (NotFound)
kubectl get --raw /apis/external.metrics.k8s.io   # Error from server (NotFound)
# HPA autoscaling/v2 with behavior: {scaleDown: {}} → stored behavior:
# scaleUp {policies:[Pods 4/15s, Percent 100/15s], selectPolicy: Max, stabilizationWindowSeconds: 0}
# scaleDown {policies:[Percent 100/15s], selectPolicy: Max}   (window unset → 300 per kubectl explain)
# first events: FailedGetResourceMetric "... no metrics returned from resource metrics API"
# Deployment without requests: ScalingActive False FailedGetResourceMetric "missing request for cpu in container billing ..."
# External-metric HPA with minReplicas: 0 (dry-run=server): spec.minReplicas: Invalid value: 0: must be greater than or equal to 1
docker rm -f -v rv-hpa-k3s
```

Not re-run: the timed scale-up (2→3→6→10) and scale-down (318 s / 46 s) sequences in the writer's notes.
They match the defaults above.

```sh
node -e '...'   # all lesson arithmetic
# 800/2=400 → 100%; ceil(2×100/50)=4; 54/50=1.08, ceil(4×56/50)=5; ceil(4×100/50)=8 = max(4+4, 4×2);
# 2000/8=250 → 62.5%, ceil(8×62.5/50)=10; lull 800/10=80 → 20%, ceil(10×20/50)=4; 2000/4=500 → 125%;
# 250/300=83.3%, ceil(4×83.3/50)=7, 1000/7=142.9 → 143m, 143/300=47.6 → 48%; ceil(1×10/50)=1; ceil(1200/150)=8
npm run validate -- k8s/autoscaling-hpa-vpa       # 0 errors · 0 warnings
npm run content -- k8s/autoscaling-hpa-vpa --all  # 0 likely mistakes (!) · 0 to review (·)
npm run facts -- k8s                              # 654 mentions · 0 names not in k8s-reference.json
```

I looked at desktop shots of all 11 steps and phone shots (390x844) of steps 8 and 10. The diagrams are clean.
The step 7–8 text panels scroll before the callout, as other dense steps do. All shots were deleted.

## Open doubts

- The step 8 loop is reasoned, not measured. A real VPA recommender uses usage percentiles plus a safety margin,
  so the exact 300m and the next shrink are only indicative.
- KEDA "latest" was 2.21 when checked. The lesson says "KEDA 2.x defaults".
