# Writer notes: `k8s/rbac`

Scenario: alice, a Checkout developer already authenticated (previous lesson), gains access
step by step: Role + RoleBinding in `prod` → careless cluster-admin ClusterRoleBinding →
`view` scoped to `staging` by a RoleBinding → `node-reader` ClusterRoleBinding → a `list`-only
Secrets Role that leaks values → removed (no deny) → `edit` → `admin` (escalation refused) →
aggregated ClusterRole for an `orders` CRD → `kubectl auth can-i`.
Metrics: this step's request verdict, Namespaces open, Secrets readable, alice's bindings
(count of bindings naming her; recomputed per step).

Deviations from plan.md: 12 steps instead of 10 (nodes/ClusterRoleBinding and aggregation got
their own steps). Plan's `verbs` metric replaced by a binding count, which moves with the story
and shows additivity. Plan step 3 said cluster-admin hands over "etcd keys": dropped (not true
as stated). Plan said `edit` = "workloads + Secrets, no RBAC edits": confirmed and extended
(impersonate serviceaccounts, serviceaccounts/token).

## How claims were checked

**Lab:** throwaway `rancher/k3s:v1.35.11-k3s1` container `w-rbac-k3s` (127.0.0.1:16493),
in-container `kubectl` v1.35, identities via `--as`. Removed afterwards with its volumes.

| Lesson claim | Result |
| --- | --- |
| New user / new SA can do nothing (step 1) | `can-i list pods -n prod --as=alice` and `--as=system:serviceaccount:prod:checkout`: no. `can-i --list` shows only selfsubject*reviews create + `/api`, `/apis`, `/healthz`, `/livez`, `/readyz`, `/version`, `/openapi` get |
| 403 wording (step 1 panel) | `-v=6`: status "403 Forbidden"; message `pods is forbidden: User "alice" cannot list resource "pods" in API group "" in the namespace "prod"` |
| Role pod-reader + RoleBinding (step 2) | list pods prod yes; staging no; delete pods prod no |
| cluster-admin via CRB (step 3) | `get secrets -A` yes, `'*' '*'` yes; rules `*`/`*`/`*` + nonResourceURLs `*`; default CRB `cluster-admin` → group `system:masters` |
| RoleBinding → ClusterRole view (step 4) | list deployments staging yes, prod no; get secrets staging no |
| Cluster-scoped needs CRB (step 5) | RoleBinding to ClusterRole node-reader: list nodes no; ClusterRoleBinding: yes |
| list leaks Secret values (step 6) | Role with only `list secrets`: `get secret orders-db` Forbidden; `get secrets -o jsonpath={.items[0].data.password}` → `czNjcjN0LXB3` (base64 of `s3cr3t-pw`) |
| PolicyRule fields (step 7) | `kubectl explain role.rules`: apiGroups, nonResourceURLs, resourceNames, resources, verbs; no deny field |
| roleRef immutable (step 8) | patch roleRef → "cannot change roleRef" |
| edit / admin / view contents (step 8, quiz) | edit: get/create secrets, create pods/exec, create serviceaccounts/token, impersonate serviceaccounts yes; get/create roles, rolebindings no; update resourcequotas no. admin: + create roles/rolebindings; update resourcequotas, patch/delete namespaces no. view: secrets no, roles no, pods/log yes |
| Escalation prevention (step 9, quiz 4) | user with create roles/rolebindings but no secrets: creating Role with secrets get → "attempting to grant RBAC permissions not currently held"; after `escalate` on roles: allowed. With `bind` on clusterroles resourceNames [view]: binding view allowed, edit refused. admin-in-staging user: RoleBinding to cluster-admin refused; binding edit to another user allowed; rolebindings in prod / clusterrolebindings refused |
| Aggregation (step 10, quiz 5) | ClusterRole with `rbac.authorization.k8s.io/aggregate-to-view: "true"` on `orders.shop.harbor.io`: appeared in view, edit and admin, not cluster-admin; with the CRD installed, view holder could list orders, edit holder could create. view labelled aggregate-to-edit, edit labelled aggregate-to-admin. Hand-added rule in view gone after 3 s |
| can-i final state (step 11 panel) | alice: list pods prod yes, get secrets prod no, list nodes yes, create pods/exec staging yes, create rolebindings prod no |
| `--as` needs impersonate (step 11) | SA token without impersonate: "cannot impersonate resource "users" in API group "" at the cluster scope" |

**Docs** (kubernetes/website main, `reference/access-authn-authz/rbac.md`): "Permissions are
purely additive (there are no "deny" rules)"; default roles table (view no Secrets, edit can
"gain the API access levels of any ServiceAccount", admin no quota/namespace write);
control plane overwrites aggregated `rules`; escalation/bind restrictions.
`concepts/security/rbac-good-practices.md`: "`list` and `watch` access also effectively allow
for users to reveal the Secret contents"; escalate/bind/impersonate as escalation risks.

`npm run facts -- k8s`: 0 unknown names. The full aggregation label is written as
`…/aggregate-to-view` because `rbac.authorization.k8s.io/aggregate-to-*` is not in the facts dump.

## Doubts / choices

- `checks.ignore`: `long-text@step 8` (the table counts as one long sentence) and
  `long-text@step 11` (the `--as=system:serviceaccount:prod:checkout` token).
- Phone (390x844): the engine pans to the changed span; because the card (bottom left) changes
  every step, it opens at the left edge (alice → API → RBAC) and the reader pans for the
  namespaces. Engine behaviour, not changed.
- "Checkout dev" alice using OIDC is assumed from the previous lesson; no wording depends on it.
