# autoscaling-hpa-vpa: how the claims were checked

Lesson: `content/k8s/lessons/autoscaling-hpa-vpa.js` (11 steps). Traffic and req/s numbers,
the 500m request, the VPA's 300m target, 150 msgs per worker and 1,200 backlog are
illustrative (said so in step 1, step 7 panel). Everything below was checked in Dec 2026.

## Lab (private k3s, removed afterwards)

```sh
docker run -d --name w-hpa-k3s --privileged --cgroupns=host --tmpfs /run --tmpfs /var/run \
  -p 127.0.0.1:16473:6443 rancher/k3s:v1.35.11-k3s1 server --https-listen-port=6443 --tls-san=127.0.0.1 --disable=traefik
# kubectl run inside the container (v1.35 client, no skew): docker exec -i w-hpa-k3s kubectl ...
```

- Deployment `checkout` (`registry.k8s.io/hpa-example`, requests.cpu 200m, limits.cpu 500m,
  2 replicas) + HPA `autoscaling/v2`, cpu averageUtilization 50, min 2, max 10.
  Load: 3 busybox Pods looping `wget http://checkout`.
- metrics-server: `rancher/mirrored-metrics-server:v0.9.1`, args include `--metric-resolution=15s`;
  APIService `v1beta1.metrics.k8s.io` Available; `api-resources` lists `pods`/`nodes` in
  `metrics.k8s.io/v1beta1`, `horizontalpodautoscalers` in `autoscaling/v2`.
- First HPA events before the first scrape: `FailedGetResourceMetric ... no metrics returned
  from resource metrics API` (step 2 callout).
- Scale-up events (step 4 panel), 15 s apart: `22:18:57 New size: 3`, `22:19:12 New size: 6`,
  `22:19:27 New size: 10`; condition `ScalingLimited True TooManyReplicas`.
- Default window (step 6): load deleted 22:21:24; CPU 63% at 22:21:44, 0% from 22:22:44; HPA held
  10 until `22:26:42 New size: 4`, `22:26:57 New size: 2` (318 s after load stopped,
  `node -e`). Reason `All metrics below target`; condition `ScaleDownStabilized` seen.
- `scaleDown.stabilizationWindowSeconds: 0` (step 5): load stopped 22:30:56, `New size: 7`
  22:31:27, `New size: 2` 22:31:42 → 46 s.
- Defaults: `kubectl apply --dry-run=server` with `behavior: {scaleDown: {}}` filled
  scaleUp policies Pods 4/15 s + Percent 100/15 s, selectPolicy Max, window 0; scaleDown
  Percent 100/15 s. `kubectl explain hpa.spec.behavior.scaleDown.stabilizationWindowSeconds`:
  scale-down default 300, scale-up 0.
- Deployment without CPU requests + HPA: `ScalingActive False FailedGetResourceMetric ...
  missing request for cpu in container ...` (step 3 callout, quiz 2).
- `minReplicas: 0` with an External metric: rejected, `spec.minReplicas: Invalid value: 0:
  must be greater than or equal to 1` (step 10 callout). Per-rule `behavior.scaleUp.tolerance`
  was accepted on v1.35 (feature gate beta there; not mentioned in the lesson).
- `/apis/custom.metrics.k8s.io` → NotFound: no custom metrics adapter by default (step 9 callout).
- VPA 1.8.1 CRD + RBAC + recommender only (`deploy/` manifests at tag
  `vertical-pod-autoscaler-1.8.1`), VPA `updateMode: "Off"` on checkout: after ~1 min
  `RecommendationProvided True`, target cpu 271m / memory 250Mi; Pods untouched (step 7 callout).
  `kubectl explain` enum: Off, Initial, Recreate, InPlaceOrRecreate, InPlace, Auto; "The default
  is 'Recreate'"; `controlledResources` default `[cpu, memory]`.
- Cleanup: `docker rm -f -v w-hpa-k3s`.

## Docs

- kubernetes.io HPA concept page (docs show v1.37 as current): formula
  `ceil[currentReplicas × (currentMetricValue / desiredMetricValue)]`; utilization as a
  percentage of the request, no request → no action; 15 s `--horizontal-pod-autoscaler-sync-period`;
  tolerance 0.1 via `--horizontal-pod-autoscaler-tolerance`; scale-down window 300 s /
  `--horizontal-pod-autoscaler-downscale-stabilization`; default behavior YAML; not-ready Pods
  and missing metrics treated conservatively; custom/external metrics via aggregated APIs;
  scale to zero (`HPAScaleToZero`) only for object/external metrics, beta in v1.37 (v1.35 lab
  rejected it, consistent).
- kubernetes.io VPA page: CRD, installed separately, `autoscaling.k8s.io/v1`; recommender,
  updater, admission controller; mode descriptions; InPlaceOrRecreate falls back to eviction.
- autoscaler `vertical-pod-autoscaler/docs/known-limitations.md`: "should not be used with the
  HPA on the same resource metric (CPU or memory)"; OK on separate resources or custom/external
  metrics (step 8 callout, quiz 4).
- VPA 1.6.0 release notes (`gh release view vertical-pod-autoscaler-1.6.0`): "Promote
  InPlaceOrRecreate feature to GA, defaulted to enabled"; `Auto` deprecated since 1.5.
- In-place Pod resize GA in Kubernetes 1.35 (kubernetes.io blog 2025-12-19, and the
  `pods/{name}/resize` subresource in the lab README).
- KEDA 2.21 docs: KEDA handles 0↔1 (activation), HPA 1↔N; ScaledObject `keda.sh/v1alpha1`;
  defaults pollingInterval 30 s, cooldownPeriod 300 s (only for scaling to 0),
  minReplicaCount 0, maxReplicaCount 100; created HPA named `keda-hpa-{scaled-object-name}`.

## Arithmetic (node -e)

ceil(2×100/50)=4; 54/50=1.08, 56/50=1.12, ceil(4×1.12)=5; max(4+4, 4×2)=8, 2000/8=250 req/s
=62.5%, ceil(8×62.5/50)=10; lull 800/10=80 req/s=20%, ceil(10×20/50)=4; 2000/4=500 req/s=125%;
250/300=83.3%, ceil(4×83.3/50)=7, 1000/7≈143m; ceil(1×10/50)=1; ceil(1200/150)=8;
quiz 1 ceil(6×80/50)=10.

## Open doubts

- The tug-of-war numbers (step 8) are a reasoned illustration, not run: the lab had only the VPA
  recommender, not the updater/admission webhook.
- `custom.metrics.k8s.io` / `external.metrics.k8s.io` are deliberately not named in the text
  (not in `facts/k8s-reference.json`); the step 9 callout says an adapter (e.g. for Prometheus) has to serve them.
