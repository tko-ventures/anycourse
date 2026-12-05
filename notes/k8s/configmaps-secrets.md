# Writer notes: `k8s/configmaps-secrets`

Scenario: Checkout's `TAX_RATE`, `PAYMENT_URL` and `STRIPE_KEY` move from Dockerfile `ENV` lines
into `checkout-config` (ConfigMap) and `checkout-secrets` (Secret), then through base64, encryption
at rest, env vs volume reload, the subPath trap, kubelet watch load, `immutable: true`, and
External Secrets. 11 steps (plan had 10): encryption at rest got its own solution step after the
base64 problem.

Metrics: Config reload, Secret at rest, Kubelet watches, Keys in Git. Deviations from the plan:
- `envDrift` dropped (only moved once; a 5th chip collided with Replay/Pause at desktop width).
- Watches are **per (node, distinct object)**, not per Pod, as measured below. So the plan's
  "5,000 Pods → 5,000 watches" became an illustrative 200 nodes × 25 objects = 5,000, and
  200 × 1 (only `feature-flags` mutable) = 200 after `immutable`. Step 10 adds 10 watches
  (illustrative: 10 nodes run Checkout) because the ESO-managed Secret is rewritten in place
  and so stays mutable. Steps 2–7 show `2` = the two objects node-1's kubelet watches for Checkout.

## How claims were checked

**Lab:** throwaway `rancher/k3s:v1.35.11-k3s1` containers `w-cm-k3s` and `w-cm-k3s-enc`
(`--secrets-encryption`), both removed with their volumes. busybox Pod `checkout` in `prod` with
`envFrom` (ConfigMap + Secret), a directory mount `/etc/config`, a `subPath: app.yaml` mount at
`/etc/checkout/app.yaml`, and a Secret volume.

| Lesson claim | Result |
| --- | --- |
| `data` is base64 (step 3) | `kubectl get secret -o yaml` → `STRIPE_KEY: c2tfdGVzdF9oYXJib3IxMjM=`; `base64` of `sk_test_harbor123` recomputed locally |
| Stored unencrypted, plain bytes not base64 (step 3) | Secret created with `kubectl create secret`; `grep` of k3s `state.db-wal` found `plainvalue987` once, base64 form 0 times. k3s uses kine/SQLite, not etcd, but stores the same API-server-encoded bytes |
| `kubectl apply` + `stringData` leaks into last-applied annotation (step 3 callout) | annotation held `"stringData":{"STRIPE_KEY":"sk_test_harbor123"}` |
| Encrypted values get a `k8s:enc:<provider>:v1:` prefix; API still returns plaintext (step 4) | `--secrets-encryption` lab: `k8s:enc:aescbc:v1:` in datastore, plain value absent, `kubectl get` + `base64 -d` returned it. KMS v2 prefix `k8s:enc:kms:v2:` from docs (kms-provider.md), not run |
| Env vars stale after ConfigMap patch (step 5) | `$TAX_RATE` 0.08 ~4.4 min after first patch (two patches, 0.09 then 0.10) |
| Container restart picks up new env and subPath (steps 5, 7) | `crictl stop` → restart count 1 → env `0.10`, subPath `taxRate: 0.10` |
| Volume update via `..data` symlink swap, timestamped dir (step 6) | `ls -la /etc/config` before/after; new `..2026_12_04_20_56_02.…` dir, `..data` retargeted, key symlinks untouched |
| Measured delay 70 s and 74 s (steps 6, 7) | polling `cat` from patch to new value, two runs (includes `kubectl exec` overhead) |
| `syncFrequency` default 1m, strategy `Watch` | `/api/v1/nodes/<n>/proxy/configz`: `1m0s`, `Watch` |
| Secret volume on tmpfs (step 6 callout) | `mount`: `tmpfs on /etc/secrets`; ConfigMap volume was ext4 |
| subPath never updates (step 7) | subPath file still `0.08` 120 s after the directory copy showed the new value |
| 1 watch per object per node; env-only counts; 2nd Pod adds 0; immutable adds 0 (steps 2, 8, 9) | `apiserver_longrunning_requests{resource="configmaps",scope="resource",verb="WATCH"}`: 17 → 20 (3 mutable CMs) → 20 (2nd Pod, same CMs) → 20 (3 immutable CMs) → 21 (1 env-only CM) |
| Immutable rejects `data` edits and flipping the flag; labels and delete allowed (step 9) | exact messages: `data: Forbidden: field is immutable when \`immutable\` is set`, `immutable: Forbidden: …` |

**Docs** (kubernetes/website `main`, raw markdown): `configmap.md` (1 MiB; mounted ConfigMaps
updated, delay = kubelet sync period + cache propagation delay; env needs restart; subPath gets no
updates; immutable stable v1.21, "closing watches", "tens of thousands of unique ConfigMap to Pod
mounts", cannot revert, delete and recreate). `secret.md` (stored unencrypted in etcd by default;
anyone who can create a Pod in the namespace can read Secrets; tmpfs; `stringData`; immutable,
kubelet does not maintain a watch). `encrypt-data.md` (`--encryption-provider-config`, first
provider encrypts writes, `identity` default, aescbc "Weak … Not recommended", rewrite with
`kubectl get secrets --all-namespaces -o json | kubectl replace -f -`). `kms-provider.md` (KMS v2
stable v1.29, new DEK per encryption, v1 deprecated). `secrets-good-practices.md` (base64 is not
encryption; avoid sharing manifests). external-secrets.io ExternalSecret API page (`external-secrets.io/v1`,
`refreshInterval`, `secretStoreRef` kinds, writes a `Kind=Secret`).

`npm run facts -- k8s`: 0 unknown names. `kubectl.kubernetes.io/...` and the
EncryptionConfiguration apiVersion are deliberately not named (not in the facts file).

## Doubts

- KMS v2 not run in the lab; the prefix and per-write DEK come from docs only.
- `refreshInterval: 1h` is a value Harbor Shop sets, not a claimed default (ESO docs give none).
- SealedSecrets / SOPS described from general knowledge (controller decrypts / file-level
  encryption), not tested.
- Kustomize `configMapGenerator` hash suffix: well-known behaviour, not run here.
- Phone view (390×844) crops the diagram to a focus region as in every other lesson.
