# Review: `k8s/rbac`

Reviewed `content/k8s/lessons/rbac.js` independently against a throwaway `rancher/k3s:v1.35.11-k3s1` container (`rv-rbac-k3s`, 127.0.0.1:16473, in-container `kubectl`, identities via `--as`; removed with its volumes afterwards), kubernetes.io `reference/access-authn-authz/rbac` and `concepts/security/rbac-good-practices`, `content/k8s/facts/k8s-reference.json`, the writer's notes (`notes/k8s/rbac.md`), `docs/REVIEW.md` and `docs/AUTHORING.md`.

## 1. Facts fixed

- **#10, #11 Orders (CRD) row:** `alice: all verbs (admin)` → `alice: get · list · watch`. `harbor-orders-view` grants only get/list/watch; aggregation copies exactly that rule into view, edit and admin, so an `admin` holder can list orders but not create or delete them (lab: `can-i list orders.shop.harbor.io -n staging --as=bob` (admin) yes; `create` no; `delete` no; `kubectl get clusterrole admin -o yaml` shows only get/list/watch for `shop.harbor.io/orders`).
- **#5 body:** “Nodes, Namespaces and PersistentVolumes … no RoleBinding can grant them” → “Nodes and PersistentVolumes …”. A request for a Namespace object carries that Namespace as its namespace attribute, so a RoleBinding to `view` in `staging` does grant it (lab: `kubectl get ns staging --as=alice` succeeded; `get ns prod` → Forbidden “… in the namespace "prod"”).
- **Quiz 1 option b** (the answer): “Forbidden: a RoleBinding never grants cluster-scoped resources” → “Forbidden: a RoleBinding cannot grant access to Nodes” (same reason; the `why` already speaks of Nodes only).
- **#10 body, full aggregation label:** `aggregate-to-view` → `rbac.authorization.k8s.io/aggregate-to-view: "true"`; reworded to “carries `aggregate-to-edit` … so all three gain the read rule”. Lab: `kubectl get clusterrole view edit admin` labels/aggregationRule: view `{rbac.authorization.k8s.io/aggregate-to-edit: "true"}` selecting `aggregate-to-view`; edit labelled `aggregate-to-admin` selecting `aggregate-to-edit`; admin selecting `aggregate-to-admin`. The card keeps `…/aggregate-to-view`: the full line (55+ chars) does not fit the 370 px panel (AUTHORING: lines ≲ 34 chars), and the body now states it in full.
- **Facts:** added `rbac.authorization.k8s.io/aggregate-to-view`, `-to-edit` and `-to-admin` (scope `label`) to `LABELS_ANNOTATIONS_TAINTS` in `content/k8s/facts/dump-facts.mjs` and hand-inserted the same three entries into `k8s-reference.json` (before `service.kubernetes.io/load-balancer-cleanup`, as the script orders them; not regenerated, so nothing else in the JSON changed). Their `provenance` is the map's generic `labels-annotations-taints` string; the real evidence is the RBAC doc's “Aggregated ClusterRoles” section plus the live labels above.

## 2. Confirmed in the lab (no change needed)

- #1: `can-i --list --as=newbie` → only selfsubject{reviews,accessreviews,rulesreviews} create and get on `/api`, `/apis`, `/healthz`, `/livez`, `/readyz`, `/version`, `/openapi`.
- #2: Role pod-reader + RoleBinding → `can-i list pods -n prod --as=alice` yes.
- #3: only ClusterRoleBinding to `cluster-admin` on k3s is `cluster-admin` → group `system:masters`.
- #6: list-only Role: `get secret orders-db` Forbidden; `get secrets -o jsonpath={.items[0].data}` → `{"password":"czNjcjN0LXB3"}`; `base64 -d` → `s3cr3t-pw`. Docs quote in the callout is verbatim (rbac-good-practices, “Listing secrets”).
- #7: “Permissions are purely additive (there are no "deny" rules).” verbatim (rbac.md).
- #8: patch roleRef → “cannot change roleRef”; edit holder: get secrets, create pods/exec, create serviceaccounts/token, impersonate serviceaccounts yes; get roles no.
- #9 / quiz 4: admin-in-staging user binding cluster-admin → `attempting to grant RBAC permissions not currently held: {APIGroups:["*"], Resources:["*"], Verbs:["*"]} {NonResourceURLs:["*"], Verbs:["*"]}`; binding `edit` to another user allowed; admin cannot `update resourcequotas`. The card abridges the message (omits `(groups=[...])` and the NonResourceURLs line); acceptable as an excerpt.
- #10 callout: a rule patched into `view` was gone before the next `get` (< 1 s).
- #11: SA token without impersonate, `can-i list pods --as=alice` → “cannot impersonate resource "users" in API group "" at the cluster scope”; admin has `create pods/exec` yes.
- Metrics recomputed per step: bindings 0,1,2,2,3,4,3,3,3,3,3,3; Namespaces 0,1,all,2…; Secrets none/all/none/none/prod/none/staging…; match text, `changes` and diagram.

## 3. `checks.ignore` (long-text)

- `long-text@step 8`: the HTML table has no sentence punctuation, so the checker merges its ~30 words with the next 22-word sentence; no real sentence exceeds 25 words. Justified.
- `long-text@step 10` (added): the token is the full label `rbac.authorization.k8s.io/aggregate-to-view: "true"`, which cannot be shortened without becoming inexact. Justified.
- `long-text@step 11`: the token is `--as=system:serviceaccount:prod:checkout`, a literal flag value. Justified. Both long tokens wrap at hyphens in the desktop text panel.

## 4. Quiz

Only option b of Q1 changed (lengths 49/53/45). Answers at positions [1, 0, 2, 2, 0]; one defensible answer each.

## 5. Verification

```sh
npm run validate -- k8s/rbac     # 12 steps · 0 errors · 0 warnings
npm run content -- k8s/rbac --all # 0 likely mistakes (!) · 0 to review (·)
npm run facts -- k8s             # 463 mentions of known names · 0 names not in k8s-reference.json
```

Screenshots: all 12 steps at 1440×900 and steps 10–11 at 390×844 (scratchpad dir, deleted). Orders row and the card read cleanly; on phone the engine opens on the left (card) side as the writer noted.

## Open doubts

- Card #9's error text is abridged (see above).
- #11 says “only admins can check other identities”; strictly, anyone with `impersonate` can. The next sentence names the verb, so left as is.
