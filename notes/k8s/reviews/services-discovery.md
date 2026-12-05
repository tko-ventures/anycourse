# Review: `k8s/services-discovery`

Reviewed `content/k8s/lessons/services-discovery.js` independently against Kubernetes primary sources (`kubernetes/website` main: `docs/reference/networking/virtual-ips.md`, blog `2025/nftables-kube-proxy`, blog `2026/ipvs-removal`), `content/k8s/facts/k8s-reference.json`, `content/k8s/subject.js`, the writer's notes, and my own throwaway `rancher/k3s:v1.35.11-k3s1` container (`rv-svc-k3s`, removed afterwards).

## 1. Facts & Arithmetic Verified

- **Lab (`v1.35.11+k3s1`), my own runs:**
  - `externalTrafficPolicy: Cluster` LoadBalancer: `KUBE-EXT-…` → `"masquerade traffic for prod/sf-cluster external destinations" -j KUBE-MARK-MASQ` unconditionally, then `KUBE-SVC-…` (Step 7 text and callout hold).
  - `Local` LoadBalancer: `KUBE-EXT-…` masquerades only `--src-type LOCAL`, then `KUBE-SVL-…`; `healthCheckNodePort` (`31249`) `/healthz` → JSON 200 with 2 local Pods, `HTTP/1.1 503 Service Unavailable` after scaling to 0 (Step 8, Quiz 4).
  - 2-endpoint Service: `--probability 0.50000000000` then unconditional last rule (consistent with Step 5's 1/3, 1/2, rest for 3).
  - Headless StatefulSet `orders-db` with `orders-db-1` made not ready: slice keeps it as `ready:false serving:false`; `nslookup orders-db.prod.svc.cluster.local` → only `orders-db-0`'s IP; `orders-db-1.orders-db` → NXDOMAIN; `ping orders-db-0.orders-db` resolves via the search path (`prod.svc.cluster.local …`, `ndots:5`). Quiz 5 "one A record per ready Pod" holds. (busybox `nslookup` ignores the search path; use the full name or `ping`.)
- **Docs:** default mode `iptables` (still so in the 1.37 docs); nftables GA in 1.33 and needs kernel 5.13+; IPVS `feature-state v1.35 deprecated`, removal planned for 1.40; nftables data-plane difference "only becomes noticeable in clusters with tens of thousands of services".
- **Arithmetic (`node -e`):** `1/3 ≈ 33%`; `ceil(250/100) = 3`; metrics, `changes` and diagrams agree on every step.

## 2. Errors Fixed

- **#10 body:** "Every update resends rules for all of them." → "Each rule update is also `O(n)`, even if one Service changed." (virtual-ips.md: since v1.28 iptables mode only updates changed Services/EndpointSlices; nftables blog: the `iptables-restore` update is still O(n) in Services, with a smaller constant.)
- **#10/#11 panel:** `'! iptables: resend all Services'` → `'! iptables: each update O(n) Services'` (same evidence).

## 3. Learnability & Diagram

- **#9:** StatefulSet was used without definition (its lesson comes later; no earlier lesson mentions it). Last paragraph now defines it: "`Orders DB` is a StatefulSet, a workload whose Pods keep fixed names (its own lesson comes later)." Body 73 words.
- **#9 diagram:** the dashed `selects` link went to `orders-db-1` only, implying the Service selected one Pod. Added `sel0` (headless → `orders-db-0`, dashed, top → bottom); no crossings.
- Other terms (Service, ClusterIP, EndpointSlice, kube-proxy, DNAT, NodePort, LoadBalancer, externalTrafficPolicy, SNAT, headless Service) are defined on first use; pointers (previous lesson's hardcoded Pod IP; next: Ingress & the Gateway API) match `subject.js`.

## 4. Quiz

No changes. 5 questions, answers at `[1, 0, 2, 1, 0]`, one defensible answer each, similar option lengths; `why` texts checked against the lab results above.

## 5. Open Doubts

- Step 2 metric "Ready backends 3 → 2" counts reachable list entries rather than ready Pods (3 Pods are ready); the body explains it, left as is.
- "Ghost" dimmed nodes/tags in `shot … all` runs (Steps 7, 9, 10) are an engine timing artefact the writer already noted; single-step shots are clean.
- On phone size the diagram shows a zoomed crop (engine behaviour, same as other lessons).

## 6. Verification

```sh
npm run validate -- k8s/services-discovery   # 11 steps · 0 errors · 0 warnings
npm run content -- k8s/services-discovery --all   # 0 likely mistakes (!) · 0 to review (·)
npm run facts -- k8s   # 0 names not in k8s/facts/k8s-reference.json
```

Desktop shots of all 11 steps read; edited Steps 9 and 7 reshot singly; phone (`390x844`) Steps 9 and 10. All temporary shots deleted.
