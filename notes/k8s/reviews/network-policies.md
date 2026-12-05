# Review: `k8s/network-policies`

Reviewed `content/k8s/lessons/network-policies.js` independently against the Kubernetes docs
(`kubernetes/website` `content/en/docs/concepts/services-networking/network-policies.md`, main),
the writer's notes (`notes/k8s/network-policies.md`), `content/k8s/subject.js`, `docs/REVIEW.md`
and two throwaway `rancher/k3s:v1.35.11-k3s1` containers (`rv-netpol-k3s` with k3s's embedded
network-policy controller; `rv-netpol-k3s-nopol` with `--disable-network-policy`), removed afterwards.

## 1. Facts verified

Lab: `orders-db` (busybox `httpd -p 5432`) + Service in `prod`; clients `prod/checkout`,
`prod/storefront`, `prod/analytics`, `staging/storefront`; probe
`nc -z -w 3 orders-db.prod.svc.cluster.local 5432` (rc=0 open, rc=1 blocked).

| Step / quiz | Policy state | Result |
| --- | --- | --- |
| #1 | none | all 4 rc=0 |
| #2, quiz 1 | `orders-db-deny` on `--disable-network-policy` cluster | `kubectl get netpol` lists it; all 4 rc=0 |
| #3 | `orders-db-deny` (enforcing) | all 4 rc=1; `describe`: "`<none>` (Selected pods are isolated for ingress connectivity)" |
| #4 | + `orders-db-from-checkout` (lone podSelector, TCP 5432) | only Checkout rc=0 |
| #4 callout, quiz 4 | staging Pod relabelled `app=checkout` | still rc=1 |
| #5 | + `checkout-egress` (only orders-db:5432) | `nslookup`: ";; connection timed out; no servers could be reached"; Pod IP and ClusterIP `:5432` both rc=0; `describe` matches card |
| #6 | + egress rule kube-system AND `k8s-app=kube-dns`, UDP/TCP 53 | DNS rc=0, Checkout→DB rc=0, `example.com:80` rc=1 |
| #7, quiz 3 | two `from` items | 3 prod Pods rc=0, staging rc=1; `describe` shows two "From:" blocks |
| #8 | one item, both selectors | only Checkout rc=0; one "From:" with both selectors |

Docs quotes confirmed verbatim: "Creating a NetworkPolicy resource without a controller that
implements it will have no effect."; "A default deny-all egress policy also blocks DNS traffic.";
"Network policies do not conflict; they are additive."; "Anything TLS related …"; "The ability to
explicitly deny policies"; "The ability to log network security events"; layer 4 "TCP, UDP, and
optionally SCTP". Metrics recomputed per step (4 clients, 1 needed): gaps = open − 1 (min 0);
open + blocked = 4 on every step.

## 2. Errors fixed

- #8 body: "The fix is one character: delete the dash before `podSelector`" → "replace the dash
  before `podSelector` with a space, keeping its indentation". Evidence: deleting the dash alone
  out-dents `podSelector` to the rule level; `kubectl apply --dry-run=server` rejects it with
  `strict decoding error: unknown field "spec.ingress[0].podSelector"`.

## 3. Learnability / changes lists

- #3 `changes`: added "~ Orders DB tag: policy ignored → isolated for ingress" (tag changed, unlisted).
- #5 `changes`: added "~ Checkout tagged: egress isolated".
- Bodies 51–81 words (recap 113, list), no sentence over 25 words. Terms defined on first use
  (NetworkPolicy #2, isolated/default deny #3, egress #5). Next-lesson pointer matches outline.

## 4. Quiz

No changes. Answers at [0, 1, 2, 1]; option lengths balanced; each `why` matches the lab.

## 5. Verification

```sh
npm run validate -- k8s/network-policies   # 0 errors · 0 warnings
npm run content -- k8s/network-policies --all   # 0 likely mistakes (!) · 0 to review (·)
```

Desktop shots of steps 1, 3, 5, 7, 9 and phone (390x844) step 8 read; no overlaps. On phone the
diagram is cropped to Orders DB (engine behaviour). Shots deleted.

## Open doubts

- The lab enforcer is k3s's kube-router-based controller (rejects → fast rc=1); Calico/Cilium may
  silently drop instead (time-outs). The lesson does not claim either.
- Calico `Deny` action and Cilium deny rules taken from the writer's source reading, not run.
