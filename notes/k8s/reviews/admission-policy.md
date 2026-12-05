# Review: `k8s/admission-policy`

Reviewed `content/k8s/lessons/admission-policy.js` independently against Kubernetes primary documentation (`extensible-admission-controllers`, `admission-webhooks-good-practices`, `validating-admission-policy`, `mutating-admission-policy` on kubernetes.io and on v1-35.docs.kubernetes.io), the writer's notes (`notes/k8s/admission-policy.md`), `content/k8s/facts/k8s-reference.json`, and my own lab: container `rv-adm-k3s` (`rancher/k3s:v1.35.11-k3s1`, 127.0.0.1:16541, kubectl v1.33.9), removed afterwards.

## 1. Facts & Arithmetic Verified (Kubernetes 1.35)

- **Phase order (docs + lab):** authentication → authorization → mutating admission → schema validation → validating admission → etcd. Docs: validating webhooks run “after all object modifications are complete, and after the incoming object is validated by the API server”; use validating admission to “see the final state of the object”. In the lab PodSecurity (built-in validating) rejected an unconfigured Pod in `prod` with HTTP 403 before the webhook was reached.
- **Webhook defaults (lab, ValidatingWebhookConfiguration created without them):** `failurePolicy: Fail`, `timeoutSeconds: 10`, `namespaceSelector: {}`, `objectSelector: {}`, `matchPolicy: Equivalent`. Patch to 31: “the timeout value must be between 1 and 30 seconds”.
- **Deadlock (lab):** Service `policy/policy-webhook` with no endpoints, defaults → deleting the CoreDNS Pod left none; ReplicaSet `FailedCreate` event verbatim: `Error creating: Internal error occurred: failed calling webhook "pods.policy.harbor.shop": failed to call webhook: Post "https://policy-webhook.policy.svc:443/validate?timeout=10s": no endpoints available for service "policy-webhook"` (step 5 card elides the middle with …). `kubectl run -v=6` → `500 Internal Server Error`, reason `InternalError`. Patching the ValidatingWebhookConfiguration still worked.
- **Scope fix (lab):** `namespaceSelector` NotIn [kube-system, policy] → CoreDNS Running, 3 s old, 6 s after the patch. `failurePolicy: Ignore` with webhook down → Pod created in 0.05 s wall time (writer saw 0.07 s; “0.07 s” kept as the writer's measurement, same order).
- **Good practices (docs, verbatim):** “Avoid matching objects in the `kube-system` namespace”; “Exclude the namespace where your webhook is running with a `namespaceSelector`”; “Use ValidatingAdmissionPolicies to avoid introducing dependencies”; “The Kubernetes project recommends that you use CEL-based admission control when possible.”
- **VAP (docs + lab):** stable since v1.30, `admissionregistration.k8s.io/v1`; policy default `failurePolicy: Fail` (`-o yaml`); `[Warn, Audit]` printed the step 7 warning verbatim; `[Deny, Warn]` refused (“must not contain both Deny and Warn”); `[Deny]` → `422 Unprocessable Entity`, message verbatim as in the step 8 card.
- **CEL details (lab, server dry-run):** `image: nginx` admitted by `!endsWith(':latest')`; `'team' in object.metadata.labels` on a label-less Pod → “resulted in error: no such key: labels”, denied. Tightened rule (prefix + `matches(':[^:/@]+$')` + not `:latest`, `has()` guard): `nginx`, `registry.harbor.shop/web`, `registry.harbor.shop:5000/web` denied; `registry.harbor.shop/web:v1` and `…/web@sha256:abc` admitted.
- **CEL timing:** `apiserver_validating_admission_policy_check_duration_seconds` deny sum/count = `0.000182543 / 16` = 0.011 ms in my lab (writer: 0.020 ms over 19). “about 0.02 ms” kept: same order, both well under 0.1 ms.
- **MutatingAdmissionPolicy:** lab `kubectl api-versions` shows only `admissionregistration.k8s.io/v1` (no MAP kind). v1-35 docs: “Kubernetes v1.34 [beta]”, `v1beta1`, feature gate off by default plus `--runtime-config`. Current docs: “Stable since Kubernetes v1.36; enabled by default”, API `v1`. Lesson matches.
- **Numbers:** 35 ms is illustrative (step 4 says so; step 10 now too); 0.02 ms, 10 s, 30 s, 300 s, HTTP 500/422 all checked above. Metrics agree with text and `changes` on every step.

## 2. Errors fixed

- **#1 (PSA restricted):** “runs as non-root, drops all capabilities and uses the default seccomp profile, so PodSecurity admits it” → “meets it: non-root, all capabilities dropped, no privilege escalation, the default seccomp profile. PodSecurity admits it.” (lab: without `allowPrivilegeEscalation: false` the Pod is forbidden: “allowPrivilegeEscalation != false”). Card line `+ runAsNonRoot, drop ALL, seccomp` → `…, seccomp, …`.
- **#10 changes:** `Policy call time 0.02 → 35 ms for image writes` → `… 35 ms (illustrative) for image writes`, so the reused 35 ms is marked where it reappears.
- **#7 callout:** “Audit adds it to the audit log” → “Audit adds it to the request’s audit event” (docs wording; an audit log exists only if auditing is configured).

## 3. Learnability & Diagram

- **#4 scene:** policy zone sub “Namespace” → “2 webhook Pods”, so step 5’s “both engine Pods” and `0 of 2 Pods` follow from something visible (the step 4 `changes` already claimed it).
- Terms defined on first use: admission control (2), admission webhooks (4), ValidatingAdmissionPolicy, CEL, Binding (7). PodSecurity, RBAC, authentication come from earlier lessons in Module 05. Next pointer “How the Scheduler Picks a Node” matches the outline.

## 4. Quiz

- Q4 option 3 “Denied: CEL fails on an image without a tag” → “Denied: CEL errors on an image string without a tag” (lengths 58/59/51 instead of 58/59/44).
- Answers at positions [1, 0, 2, 1, 1]; each has one defensible answer; `why` texts checked against the lab results above.

## 5. Open doubts

- “AuthN · RBAC” names the authorization stage by its usual mode; strictly it is any authorizer (Node, RBAC, webhook). Left as is: the course teaches RBAC.
- 35 ms webhook round trip never measured (no real webhook backend in either lab).
- Phone view (390×844) shows the diagram cropped, as the engine does for every wide scene; not lesson-specific.

## 6. Verification

```sh
npm run validate -- k8s/admission-policy   # 11 steps · 0 errors · 0 warnings
npm run content -- k8s/admission-policy --all   # 0 likely mistakes (!) · 0 to review (·)
npm run facts -- k8s                       # 578 mentions · 0 names not in k8s-reference.json
```

Desktop shots of all 11 steps and step 5 at 390×844 read in a scratch dir, then deleted.
