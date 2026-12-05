# Writer notes: `k8s/serviceaccounts-authn`

Scenario: alice (OIDC) and the admin certificate show how people authenticate; Harbor Shop's
metrics **Collector** (lists Pods in `prod`, uploads snapshots to S3) moves from a mounted admin
kubeconfig → own ServiceAccount `metrics-reader` → a legacy token Secret (old Helm chart) →
projected TokenRequest token (3600 s) → IRSA for AWS. Checkout shows the default automount and
`automountServiceAccountToken: false`. 10 steps as planned.

Deviations from the plan:
- Metrics: `ttl` (Collector TTL, string), `blast` (Reach if stolen), `idle` (Unused API tokens),
  `cloudKeys` (Static cloud keys). The plan's `tokens`/`ttlMin`/`keyless` did not tell one story;
  `ttlMin: 60` for the default mount would have been **wrong** (see below).
- Plan step 5 said the default mount is 60 min. Measured: the injected volume asks for 3607 s,
  but the token's `exp − iat` is 31,536,000 s (1 year) with a `warnafter` claim at iat+3607,
  because `--service-account-extend-token-expiration` defaults to true. The lesson says so (step 5
  callout, step 6, quiz 3) and has the Collector set `expirationSeconds: 3600` explicitly.
- Plan step 6 implied the default token gives an attacker namespace rights. Measured: `default`
  gets `403` on list pods; it authenticates and gets only discovery/self-review. The lesson says
  that and frames the risk as "whatever anyone binds to `default`".
- `blast: 'Pods in prod'` from step 3 assumes the RoleBinding the next lesson teaches (stated in
  the step text).
- Workload identity is shown with EKS IRSA only; GKE/AKS mentioned without product details
  (not verified here).

## How claims were checked

**Lab:** throwaway `rancher/k3s:v1.35.11-k3s1` container `w-sa-k3s` (API on 127.0.0.1:16481),
removed with its volumes afterwards. JWT payloads decoded with a small python base64url script.

| Lesson claim | Result |
| --- | --- |
| No User objects (step 1) | `kubectl get users` → `error: the server doesn't have a resource type "users"`; `api-resources` lists only `serviceaccounts`, `tokenreviews`, `selfsubjectreviews` etc. |
| Admin cert O=system:masters, CN=system:admin, 1 year (step 2) | `openssl x509 -subject -dates` on the k3s kubeconfig cert: notAfter = notBefore + 1 year; `kubectl auth whoami` → `system:admin`, groups `[system:masters system:authenticated]` |
| `default` SA exists in every new Namespace; no token Secret auto-created (step 3) | `kubectl create ns prod` → `kubectl get sa` shows `default`; `get secrets` empty after creating `metrics-reader` |
| SA user name and groups (step 3 card) | `kubectl auth whoami --token <pod token>` → `system:serviceaccount:prod:metrics-reader`, `[system:serviceaccounts system:serviceaccounts:prod system:authenticated]` |
| New SA can do almost nothing (step 3) | `kubectl auth can-i --list --as=system:serviceaccount:prod:metrics-reader`: only self-reviews and non-resource discovery URLs |
| Legacy token: no exp, no Pod, `iss: kubernetes/serviceaccount`, still issued on v1.35 (step 4) | Secret with `kubernetes.io/service-account.name` annotation got `data.token`; decoded claims: iss, sub, namespace, secret name, SA name/uid, no `exp`/`aud` |
| Legacy token survives Pod deletion, dies with Secret (step 4, quiz 2) | whoami OK after deleting the Pod; `Unauthorized` 15 s after deleting the Secret (an immediate retry still passed, presumably the API server's token cache) |
| Hand-made token Secret not cleaned up (step 4 callout) | service-accounts-admin.md: cleaner only marks *auto-generated* (bidirectionally referenced) Secrets; `metrics-reader` `.secrets` stayed empty, so ours is not referenced. Cleanup GA v1.30 (feature-gate page) |
| Projected token claims: Pod, node, aud, exp (step 5) | decoded Pod token: `kubernetes.io.pod`, `.node`, `aud`, `exp`, `nbf`, `jti` |
| 3600 s explicit volume not extended (step 5) | Pod with `automountServiceAccountToken: false` + own projected volume `expirationSeconds: 3600` → `exp − iat = 3600` |
| Kubelet refresh at 80% (step 5) | docs (configure-service-account.md: "older than 80% of its total time-to-live (TTL), or ... older than 24 hours"). Lab: 600 s token polled every 30 s; still the original at 486 s, replaced by 546 s (new iat at +524 s). Consistent with 80% plus sync delay; the lesson gives no measured second |
| Pod deletion kills token immediately (step 5) | whoami with Checkout's token OK → delete Pod → `You must be logged in to the server (Unauthorized)` |
| `kubectl create token`: 1 h default, ≥10 min (step 5) | default `exp − iat = 3600`; `--duration=5m`/`9m` → `may not specify a duration less than 10 minutes`; `10m` → 600, `48h` → 172800 |
| Default mount 3607 s stretched to 1 year (step 5 callout, step 6, quiz 3) | injected volume spec `expirationSeconds: 3607`; token `exp − iat = 31536000`, `warnafter` = iat+3607. Flag name/semantics: service-accounts-admin.md ("extended expiration is min(1 year, max_token_expiration_seconds)") |
| Default mount contents and path (step 6) | `ls /var/run/secrets/kubernetes.io/serviceaccount/` → `ca.crt namespace token`; volume = serviceAccountToken + `kube-root-ca.crt` + downwardAPI namespace |
| `default` authenticates but 403 on list pods (step 6) | whoami OK; `get pods` → `Forbidden` |
| automount false on SA removes mount; Pod `true` overrides (step 7) | patched `default` SA → new Pod has no volumes, `ls` fails; Pod with `automountServiceAccountToken: true` still got the projected volume |
| API token audiences on k3s; STS-audience token → 401 (step 9) | `aud: ["https://kubernetes.default.svc.cluster.local","k3s"]`; `kubectl create token --audience=sts.amazonaws.com` → whoami `Unauthorized` |
| `/openid/v1/jwks` published (step 8) | `kubectl get --raw /.well-known/openid-configuration` → `jwks_uri .../openid/v1/jwks`; JWKS fetched |
| TokenReview catches deleted Pods, OIDC validation trusts exp (step 9) | service-accounts.md, "Authenticating service account credentials in your own code" |

**Docs** (kubernetes/website `main`, raw markdown): `authentication.md` (no objects for normal users;
CN/O mapping; "does not support certificate revocation"; `--oidc-*`; `--authentication-config`),
`StructuredAuthenticationConfiguration` feature gate (stable from 1.34), `rbac-good-practices.md`
(`system:masters` bypasses RBAC), `service-accounts.md` (legacy tokens don't expire, pre-v1.24
auto-creation; audience advice quote), `service-accounts-admin.md` (legacy cleaner),
`configure-service-account.md` (80%/24 h). AWS: EKS "Configure Pods to use a Kubernetes service
account" (env vars, token path, `eks.amazonaws.com/role-arn`), "Use IRSA with the AWS SDK"
(`AssumeRoleWithWebIdentity`, SDK renews), amazon-eks-pod-identity-webhook README (default
audience `sts.amazonaws.com`, default expiration 86400).

`npm run facts -- k8s`: 0 unknown names. The SA mount path is written in full
(`/var/run/secrets/kubernetes.io/serviceaccount`), which the facts pattern skips; the injected
volume's `kube-api-access-…` name is deliberately not used.

## Doubts

- IRSA not run (no EKS); everything in step 8 is from AWS docs and the webhook README.
- The "Collector's Helm chart predates v1.24" is story, not a specific chart.
- k3s API audiences include `k3s`; upstream clusters default to the issuer URL only (docs), so the
  lesson labels the audience list as the lab's.
