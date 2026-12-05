# admission-policy — how claims were checked

Lab: own container `w-adm-k3s` (`rancher/k3s:v1.35.11-k3s1`, 127.0.0.1:16520), kubectl v1.33.9.
Container and kubeconfig removed afterwards. Docs read 2026-12-04 (kubernetes.io now shows 1.37;
the 1.35 versioned site was used for MutatingAdmissionPolicy status).

## Verified in the lab

| Claim (step) | Evidence |
| --- | --- |
| `admissionregistration.k8s.io` serves only `v1` in 1.35; kinds MutatingWebhookConfiguration, ValidatingAdmissionPolicy(+Binding), ValidatingWebhookConfiguration; no MutatingAdmissionPolicy (10) | `kubectl api-resources --api-group=admissionregistration.k8s.io`, `kubectl api-versions` |
| PSA `restricted` admits a non-root, drop-ALL, RuntimeDefault Pod with `docker.io/library/nginx:latest` and no labels (1) | applied to `prod` labelled `enforce=restricted` |
| ServiceAccount plugin sets `serviceAccountName: default` + `kube-api-access-*` projected volume; DefaultTolerationSeconds adds not-ready/unreachable NoExecute tolerations 300 s (3) | `kubectl run t` then jsonpath on the stored Pod |
| Webhook defaults filled by server: `failurePolicy: Fail`, `timeoutSeconds: 10`, `namespaceSelector: {}`, `matchPolicy: Equivalent` (4) | created a ValidatingWebhookConfiguration without them, `-o yaml` |
| timeoutSeconds max 30 (4) | patch to 31: “the timeout value must be between 1 and 30 seconds” |
| Deadlock: webhook Service with no endpoints + Fail + all Namespaces → CoreDNS Pod deleted, replacement never created; event text in step 5 card is verbatim; HTTP 500 (5) | `kubectl delete pod -l k8s-app=kube-dns`, events `reason=FailedCreate`, `-v=6` |
| Patching the ValidatingWebhookConfiguration still worked during the outage (5) | `kubectl patch` succeeded while every Pod create failed |
| `namespaceSelector` NotIn [kube-system, policy] → CoreDNS Running within seconds (6) | `kubectl get pods -n kube-system` 6 s after patch showed a 3 s-old Running Pod |
| `failurePolicy: Ignore` with webhook down → Pod created, 0.07 s wall time (6) | `time kubectl run` |
| VAP denial text and HTTP 422 (8 card) | verbatim from `kubectl apply`, status from `-v=6` |
| Warn text, Deny+Warn rejected (7) | binding patched to [Warn, Audit] and [Deny, Warn]; quoted messages verbatim (callout elides the binding name with …) |
| VAP default `failurePolicy: Fail` | `-o yaml` on a policy that did not set it |
| CEL check time ≈ 0.02 ms (8) | `apiserver_validating_admission_policy_check_duration_seconds` sum/count over 19 checks = 0.0202 ms |
| `image: nginx` passes `!endsWith(':latest')` (9) | server dry-run admitted it |
| `'team' in object.metadata.labels` without `has()` → “no such key: labels”, request denied (9) | server dry-run |
| Deployment Pods denied by VAP show as ReplicaSet FailedCreate events (9) | Deployment `web2` with `:latest` image |
| `reason: Forbidden` on a validation turns 422 into 403 | tested, not used in the lesson text |

## Verified in docs

- Two phases, mutating then validating; validating webhooks run “after the incoming object is validated by the API server” and must be used to “see the final state of the object” (extensible-admission-controllers; admission-controllers).
- Webhook default timeout 10 s, range 1–30; default failurePolicy Fail (extensible-admission-controllers).
- VAP stable since v1.30, in-process; validationActions Deny/Warn/Audit, Deny+Warn disallowed (validating-admission-policy).
- “Avoid matching objects in the kube-system namespace”, exclude the webhook’s own Namespace, use VAPs to avoid dependency loops, CEL recommended “when possible” (admission-webhooks-good-practices).
- MutatingAdmissionPolicy: v1.34 beta, `admissionregistration.k8s.io/v1beta1`, feature gate off by default plus `--runtime-config` (v1-35.docs.kubernetes.io); “Stable since Kubernetes v1.36” (current docs).
- Kyverno: “receives validating and mutating admission webhook HTTP callbacks” (kyverno.io how-kyverno-works). Gatekeeper: “a validating and mutating webhook” (gatekeeper docs).

## Illustrative / doubts

- The 35 ms webhook call time is illustrative and labelled so in step 4; the lab webhook never answered (no endpoints), so no real round trip was measured.
- “CEL sees request, object, oldObject, Namespace, params, authorizer” is the VAP docs’ variable list (Validation Expression section); that CEL cannot do network calls follows from that (no I/O functions), not from a direct quote.
- Cosign signature verification via webhook is stated generally; no specific Kyverno/Gatekeeper rule was tested.
