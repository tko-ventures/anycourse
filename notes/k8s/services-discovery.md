# Writer notes: `k8s/services-discovery`

11 steps (plan had 10: a `setup` step was added before the "Pod replaced" problem so the lesson opens
like the other k8s lessons). IPs continue `pod-networking-cni`: Storefront `10.244.1.5`, Checkout
`10.244.1.9` / `10.244.2.8` / `10.244.2.9 → 10.244.2.19`, VIP `10.96.42.10`, Orders DB `10.244.2.12`.
VIP, Pod, node, shopper (`198.51.100.7`) and LB (`203.0.113.10`) addresses are illustrative
(documentation ranges for public ones); k3s itself uses `10.42/16` Pods and `10.43/16` Services.

## How claims were checked

Lab: throwaway `rancher/k3s:v1.35.11-k3s1` container `w-svc-k3s` (removed afterwards), Namespace `prod`,
`checkout` Deployment (3 × busybox httpd, exec readinessProbe on `/tmp/ready`), Services below.

| Claim (step) | Evidence |
| --- | --- |
| Omitting `type` gives `ClusterIP` (3) | `kubectl get svc checkout -o yaml` → `type: ClusterIP`; `nslookup checkout.prod.svc.cluster.local` → the ClusterIP |
| EndpointSlice `discovery.k8s.io/v1`, label `kubernetes.io/service-name`, controller in kube-controller-manager (4) | slice YAML: `kubernetes.io/service-name: checkout`, `endpointslice.kubernetes.io/managed-by: endpointslice-controller.k8s.io`, ownerRef Service |
| Not-ready Pod stays in the slice with `ready: false` and gets no traffic (4) | `rm /tmp/ready` → slice `ready=false serving=false`; its `KUBE-SEP` jump vanished from `KUBE-SVC-…` |
| 100 endpoints per slice by default (4, 10) | kubernetes.io EndpointSlice docs (`--max-endpoints-per-slice`, max 1000); facts `endpointslice.maxEndpoints` |
| `v1 Endpoints` deprecated since 1.33 (4) | `kubectl get endpoints` → `Warning: v1 Endpoints is deprecated in v1.33+; use discovery.k8s.io/v1 EndpointSlice` |
| kube-proxy random pick + DNAT; probabilities 1/3, 1/2, rest (5) | `iptables-save`: `--probability 0.33333333349`, `0.50000000000`, last unconditional; `KUBE-SEP-* -j DNAT --to-destination <pod>:8080`; 6 `wget`s from a client Pod hit different Pods |
| iptables default; nftables GA 1.33; ipvs deprecated 1.35 (5, 10) | kubernetes.io "Virtual IPs and Service Proxies" (default iptables, IPVS "Deprecated since v1.35", nftables needs kernel 5.13+); nftables blog 2025-02-28 (GA in 1.33); KEP-5495 |
| NodePort range `30000–32767` (6) | `kubectl create service nodeport bad --node-port=29999` → "The range of valid ports is 30000-32767" (quoted in callout) |
| LoadBalancer also gets a ClusterIP and NodePort (6) | `storefront-lb`: `10.43.121.190`, `8081:30929/TCP` |
| Default `externalTrafficPolicy: Cluster`, SNAT of all external traffic (7) | `spec.externalTrafficPolicy: Cluster`; `KUBE-EXT-…` for the Cluster Service jumps to `KUBE-MARK-MASQ` unconditionally; conntrack: Pod saw `10.42.0.1` (node's cni0) as source, not the client `172.17.0.4` |
| `Local`: no SNAT, `healthCheckNodePort` 200/503 (8) | Local Service got `healthCheckNodePort: 30399`; `/healthz` → `{"localEndpoints": 3, …}` 200; scaled to 0 → `503 Service Unavailable`; conntrack: Pod saw client `172.17.0.4`; `KUBE-SVL-…` lists only local endpoints |
| Headless: no VIP, no kube-proxy rules, DNS returns Pod IPs, StatefulSet Pod names, still has an EndpointSlice (9) | `clusterIP: None`; `iptables-save` has no `KUBE-SVC/SEP` for `prod/orders-db`; `nslookup orders-db.prod…` → both Pod IPs; `orders-db-0.orders-db.prod.svc.cluster.local` → Pod 0; `kubectl get endpointslice -l kubernetes.io/service-name=orders-db` → 2 endpoints |
| iptables O(n) per first packet and O(n) updates; nftables verdict map ~O(1) and incremental updates; noticeable at tens of thousands of Services (10) | nftables blog 2025-02-28 and virtual-ips docs (quoted wording) |

Arithmetic: `1/3 ≈ 33%` failed requests; `ceil(250 / 100) = 3` slices (100 + 100 + 50 is an illustrative packing).

## Doubts left open

- Step 10's slice names and the 100/100/50 split are illustrative; the controller may pack differently over time.
- Step 7 says the source becomes "one of the node’s own addresses": on k3s/flannel it was the cni0 bridge IP, not the node's primary IP; the lesson avoids naming which.
- Screenshots of `all` steps show a ghost of a `dim` node after it leaves (steps 6–7: dimmed Service box;
  9–10: a tag of dimmed kube-proxy). Single-step shots are clean. Cause looks like `.node.is-dim { opacity: 0.4 }`
  coming after `.node.is-exit { opacity: 0 }` in styles.css, so a dim node stays visible until its 260 ms
  removal timer fires (which the headless shot apparently does not let run). Engine issue, not touched here.
