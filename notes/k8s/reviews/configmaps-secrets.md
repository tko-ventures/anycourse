# Review: `k8s/configmaps-secrets`

Reviewed `content/k8s/lessons/configmaps-secrets.js` independently against kubernetes.io (`kms-provider`, `configmap`, `secret`, `encrypt-data`), external-secrets.io (ExternalSecret API), the bitnami-labs/sealed-secrets README, getsops/sops, `content/k8s/facts/k8s-reference.json`, a throwaway `rancher/k3s:v1.35.11-k3s1` container (`rv-cm-k3s`, `--secrets-encryption`, removed with its volume) and local `kubectl kustomize` (v5.6.0).

## 1. Facts & Arithmetic Verified

- **KMS v2 (kms-provider.md):** stable since v1.29; KMS v1 deprecated since v1.28 and disabled by default from v1.29; stored prefix `k8s:enc:kms:v2:`; rewrite command `kubectl get secrets --all-namespaces -o json | kubectl replace -f -`; "a new DEK is generated per encryption … from a secret seed combined with some random data", DEKs/seed encrypted by a KEK "stored and managed in a remote KMS". Not run in the lab (no KMS plugin).
- **Step 4 fix:** `"a fresh data key per write, wrapped by a key that never leaves a cloud KMS"` → `"Each write gets a fresh data key, derived from a seed that a cloud KMS key encrypts."` (KMS v2 wraps the seed, not each DEK; the docs do not say "never leaves"). Split into two sentences (content check flagged > 25 words).
- **Lab re-checks (v1.35.11+k3s1):**
  - `aescbc` encryption: datastore holds `k8s:enc:aescbc:v1` prefixes, `grep -c sk_test_harbor123` → 0 in `state.db*`.
  - Watches (`apiserver_longrunning_requests{scope="resource",verb="WATCH"}`): one Pod with `envFrom` on mutable Secret + mutable ConfigMap + immutable Secret → secrets 1 → 2, configmaps 18 → 20 (the second is `kube-root-ca.crt`, from the default projected service-account volume). Immutable Secret added 0. Env-only references count.
  - Immutable Secret: `data: Forbidden: field is immutable when \`immutable\` is set` and `immutable: Forbidden: …` (matches step 9 text).
- **Kustomize (step 9 callout):** `configMapGenerator` gave `checkout-config-d42fhht682`, then `checkout-config-g952299hf9` after changing one literal; the Deployment's `configMapRef` was rewritten to match; `options: {immutable: true}` emitted `immutable: true`.
- **ESO (step 10):** `external-secrets.io/v1`; writes a `Kind=Secret`; periodic refresh overwrites it; `spec.target.immutable: true` exists but stops updates, so "stays mutable" is right for a refreshing secret. Docs give no `refreshInterval` default; lesson presents `1h` as Harbor Shop's choice.
- **SealedSecrets:** "can be decrypted only by the controller running in the target cluster"; safe in a public repo; produces an ordinary Secret. **SOPS:** file encryption with AWS/GCP KMS, Azure Key Vault, age, PGP. Both match the lesson's one-line descriptions.
- **Arithmetic (`node -e`):** `200 × 25 = 5,000`, `200 × 1 = 200`, `200 + 10 = 210`; base64 of `sk_test_harbor123` = `c2tfdGVzdF9oYXJib3IxMjM=`. Metrics agree with text on every step.

## 2. Learnability & Consistency

- **Step 9:** `"marks release config immutable: true"` → `"marks release ConfigMaps and Secrets immutable: true"` (and `it` → `them`). Before, the count `25 → 1` silently required `checkout-secrets` to be immutable, and step 10's "stays mutable … adds a watch" had no antecedent. Diagram: `checkout-secrets` sub `Secret · immutable`; `changes` gains `~ checkout-secrets marked immutable`.
- **Step 10 `changes`:** added `~ checkout-secrets: immutable → rewritten by ESO` (the box's sub changes too).

## 3. Quiz

No changes. 5 questions, answers at `[1, 1, 0, 2, 1]`, one defensible answer each, `why` correct (Q3 matches kms-provider: API decrypts for any RBAC-allowed reader).

## 4. Open Doubts

- Watch counts are illustrative and count only Harbor Shop's objects; each node also watches the mutable `kube-root-ca.crt` per namespace with Pods (lab: +1), so real numbers would be slightly higher.
- KMS v2 still untested in a lab; claims rest on kms-provider.md.

## 5. Verification

```sh
npm run validate -- k8s/configmaps-secrets      # 11 steps · 0 errors · 0 warnings
npm run content -- k8s/configmaps-secrets --all # 0 likely mistakes (!) · 0 to review (·)
npm run facts -- k8s                            # 419 mentions · 0 names not in facts
```

Desktop shots of all 11 steps and phone (390×844) shots of steps 4, 8, 9 read in a scratch dir; step 9 re-shot after edits; all deleted.
