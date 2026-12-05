# The Kubernetes Local Lab

Private local Kubernetes `v1.35.11` (`rancher/k3s`) cluster for empirically testing manifests, API defaults, Pod Security Admission, `ValidatingAdmissionPolicy`, `EndpointSlice` discovery, `ResourceQuota`, and `kubectl` version skew without touching production clusters.

```sh
docker compose -f content/k8s/lab/docker-compose.yml up -d
docker exec anycourse-k8s-lab cat /etc/rancher/k3s/k3s.yaml | sed 's/127.0.0.1:6443/127.0.0.1:16443/' > /tmp/anycourse-k8s-lab.yaml
export KUBECONFIG=/tmp/anycourse-k8s-lab.yaml
kubectl get nodes
```

Clean up when done:

```sh
docker compose -f content/k8s/lab/docker-compose.yml down -v
rm -f /tmp/anycourse-k8s-lab.yaml
```

The API server binds strictly to `127.0.0.1:16443`.

## Ground Truth & Provenance

`content/k8s/facts/k8s-reference.json` backs `npm run facts -- k8s` and the Cheatsheet's verified API groups, components, labels, taints and defaults. Rebuild it from the running cluster (or offline from `kubectl` metadata + verified defaults):

```sh
node content/k8s/facts/dump-facts.mjs
npm run facts -- k8s
```

## Experiments Verified on `v1.35.11+k3s1`

| Claim | How to observe locally |
| --- | --- |
| `v1 Endpoints` is deprecated since v1.33 in favor of `EndpointSlice` | `kubectl get endpoints -n kube-system` prints `Warning: v1 Endpoints is deprecated in v1.33+; use discovery.k8s.io/v1 EndpointSlice` |
| Deployment defaults to `RollingUpdate` (`25%` surge/unavailable) and `revisionHistoryLimit: 10` | `kubectl create deployment web --image=registry.k8s.io/pause:3.10 -o yaml --dry-run=server` |
| Pod defaults to `terminationGracePeriodSeconds: 30`, `restartPolicy: Always`, `BestEffort` QoS, and `/etc/resolv.conf` `ndots:5` | Create a bare Pod without requests/limits and inspect JSONPath + `cat /etc/resolv.conf` |
| In-place Pod resize subresource exists in v1.35 GA | `kubectl get --raw /openapi/v3/api/v1` contains `/api/v1/namespaces/{namespace}/pods/{name}/resize` |
| PSA `restricted` blocks root / missing `seccompProfile` / missing `drop: ["ALL"]` | Label a namespace `pod-security.kubernetes.io/enforce=restricted` and apply a plain Pod |
| `ValidatingAdmissionPolicy` evaluates CEL rules in-process without external webhooks | Apply a `ValidatingAdmissionPolicy` rejecting `:latest` image tags + `ValidatingAdmissionPolicyBinding` and test a Pod with `nginx:latest` |
| `ResourceQuota` rejects Pods without explicit requests/limits unless a `LimitRange` injects defaults | Create `kubectl create quota rq-test --hard=requests.cpu=1,limits.cpu=2` and apply a Pod with empty `resources` |
| `kubectl` v1.33 vs v1.35 server emits Version Skew warning (`±1` minor version) | Run `kubectl version` against `v1.35.11+k3s1` using a `v1.33.x` client binary |
