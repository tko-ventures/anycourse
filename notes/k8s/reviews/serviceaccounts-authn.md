# Review: `k8s/serviceaccounts-authn`

Reviewed `content/k8s/lessons/serviceaccounts-authn.js` independently against Kubernetes 1.35 primary sources (`kubernetes/website` `service-accounts-admin.md`, `StructuredAuthenticationConfiguration` feature-gate page, kube-apiserver flag reference), Kubernetes source (`pkg/registry/core/serviceaccount/storage/token.go`, `pkg/serviceaccount/claims.go`, `pkg/kubelet/token/token_manager.go`), AWS EKS docs (`service-accounts.html` incl. the IRSA vs EKS Pod Identity comparison, `pod-id-how-it-works.html`), `content/k8s/facts/k8s-reference.json`, the writer's notes and a throwaway k3s `v1.35.11-k3s1` container (`rv-sa-k3s`, 127.0.0.1:16491, removed with its volumes).

## 1. Facts & Arithmetic Verified

- **Extended default-mount expiry (step 5 callout, step 6, quiz 3, recap):** the claim is true but was framed as a plain "stretch". Source: `token.go` extends only when `--service-account-extend-token-expiration` is on, the request is Pod-bound, `expirationSeconds == 3607` (`WarnOnlyBoundTokenExpirationSeconds = 60*60 + 7`) and the audiences are the API server's; then `warnAfter = 3607`, `exp = 1 year` (`ExpirationExtensionSeconds = 24*365*60*60` = 31,536,000). `TokenRequest.status.expirationTimestamp` still uses the 3607 s spec, so the kubelet (`requiresRefresh`: refresh when within 20% of TTL or older than 24 h) swaps the file at ~80% of 3607 s. `claims.go`: a token used after `warnafter` is still accepted; it only adds audit annotation `authentication.k8s.io/stale-token` and increments the stale-token metric. Flag help: "helps safe transition from legacy token…, admission injected tokens would be extended up to 1 year". EKS caps the extension at 90 days (AWS docs); not in the lesson.
- **Lab:** default mount spec `expirationSeconds: 3607`; decoded token `exp − iat = 31536000`, `warnafter − iat = 3607`, aud `[https://kubernetes.default.svc.cluster.local, k3s]`, Pod + node claims. `kubectl create token default --bound-object-kind Pod --bound-object-name checkout --duration 3607s` → JWT also extended to 1 year, while `status.expirationTimestamp` = now + 3607 s (so the extension is not limited to the admission-injected volume; any Pod-bound 3607 s request gets it).
- **Lab re-checks of writer claims:** legacy Secret token has `iss: kubernetes/serviceaccount`, no `exp`/`aud`; `kubectl create token --audience=sts.amazonaws.com` → `Unauthorized`; `--duration=9m` → "may not specify a duration less than 10 minutes"; default `create token` = 3600 s; default SA token authenticates, `get pods` → Forbidden; `kubectl get users` → no such resource type.
- **`--authentication-config` stable since v1.34:** feature-gate page (alpha 1.29, beta 1.30–1.33, GA 1.34). ✓
- **IRSA vs EKS Pod Identity:** AWS docs: "AWS recommends using EKS Pod Identities to grant access to AWS resources to your pods whenever possible"; Pod Identity uses a node agent, the EKS Auth `AssumeRoleForPodIdentity` API, a projected token with audience `pods.eks.amazonaws.com`, and no IAM OIDC provider; IRSA works on EKS, EKS Anywhere, ROSA and self-managed clusters.
- Arithmetic: `24*365*3600 = 31,536,000`; `0.8*3607 ≈ 2886 s` (~48 min). Metrics unchanged and consistent with text on every step.

## 2. Errors fixed

- **#5 callout:** "the API server stretches those tokens to a year for old clients" → says 3607 s is a signal, the token is signed for a year so old clients that never reread the file keep working, the kubelet still swaps the file within the hour, and use after `warnafter` is only flagged in audit logs (token.go, claims.go, token_manager.go, lab).
- **#6 body:** "that token was valid for a year" → "its `exp` was a year away …, so a stolen copy outlives the file the kubelet refreshes" (the real risk; the file itself rotates).
- **Quiz 3 why:** "tokens for the injected 3607 s volume… `warnafter` near one hour" → "a Pod token requested for exactly 3607 s is signed for a year, with `warnafter` at 3607 s; the kubelet still refreshes the file within the hour and later use is only logged, so a stolen copy works for a year".
- **#10 recap:** "The default mount is stretched to a year" → "A copy of the default-mount token stays valid for a year".
- **#8 body:** "On EKS, workload identity (IRSA) replaces it" equated the generic term with one product → "Workload identity replaces it; on EKS the classic form is IRSA (IAM roles for service accounts)".
- **#8 body:** "AWS checks the signature with the keys the cluster publishes at `/openid/v1/jwks`" → "against the public keys at the cluster's OIDC issuer URL" (on EKS, IAM fetches keys from the public `oidc.eks.<region>.amazonaws.com` issuer, not the in-cluster path).
- **#8 callout:** now says AWS recommends EKS Pod Identity on EKS (node agent, audience `pods.eks.amazonaws.com`, no IAM OIDC provider) and that IRSA also runs outside EKS (AWS comparison table).
- **#9 body:** "outside verifiers such as AWS" → "such as AWS STS" (Pod Identity verifies via EKS Auth, not STS web identity; not checked whether it consults Pod existence).
- **Quiz 2 why:** "only deleting the Secret revokes it" → "only deleting the Secret (or its ServiceAccount) revokes it".

## 3. Learnability & Quiz

- Terms defined on first use; step order and pointer to the next lesson (RBAC) correct. Body text panels on steps 5/8/9 need scrolling at desktop, as before.
- Quiz: 5 questions, answers at `[2, 0, 1, 0, 2]`, one defensible answer each; no option changes needed.

## 4. Verification

```sh
npm run validate -- k8s/serviceaccounts-authn   # 10 steps · 0 errors · 0 warnings
npm run content -- k8s/serviceaccounts-authn --all   # 0 likely mistakes (!) · 0 to review (·)
npm run facts -- k8s   # 463 mentions · 0 names not in k8s-reference.json
```

Screenshots: all 10 steps desktop (1440×900) and steps 5, 8 at 390×844 in a scratch dir; read steps 5, 6, 8, 9 and phone 5 closely; no overlaps; deleted afterwards.

## Open doubts

- Stale-token behaviour after `warnafter` taken from source, not observed (would need >1 h wait).
- IRSA and EKS Pod Identity not run (no EKS); from AWS docs only.
