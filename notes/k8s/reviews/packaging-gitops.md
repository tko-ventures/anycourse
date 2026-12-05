# Review: `k8s/packaging-gitops`

Reviewed `content/k8s/lessons/packaging-gitops.js` independently against Helm 4 docs (helm.sh: charts, CRD best practices, hooks), Argo CD stable docs (`auto_sync`, `sync-options`, `helm`), Flux Kustomization docs, opengitops.dev, kubernetes.io Server-Side Apply, `content/k8s/subject.js`, `content/k8s/facts/k8s-reference.json`, the writer's notes (`notes/k8s/packaging-gitops.md`), `docs/REVIEW.md` and `docs/AUTHORING.md`, plus an own k3s v1.35.11 lab with Helm v4.3.2.

## 1. Facts & Arithmetic Verified

- **Versions (GitHub API, 2026-12-05):** Helm v4.3.2, Argo CD v3.6.4, Flux v2.10.1, Kustomize v5.8.3 are the latest releases; the lesson's "Helm 4 (4.3)" and "Argo CD 3.6" are current.
- **Helm 4 SSA and drift as conflict (step 3 callout, step 5 callout, quiz 3 why), lab:** `helm install` → managedFields `["helm","Apply"]`. After `kubectl scale --replicas=9` → extra manager `["kubectl","Update","scale"]`. `helm upgrade` → `Error: UPGRADE FAILED: … Apply failed with 1 conflict: conflict with "kubectl" with subresource "scale" using apps/v1: .spec.replicas`, revision 2 recorded as `failed`; `--force-conflicts` → `deployed`, replicas 4. Matches the lesson word for word.
- **Release Secrets (step 3), lab:** `sh.helm.release.v1.pg.v1…v6`, type `helm.sh/release.v1`, labels `owner=helm,name=pg,status=…,version=N`, in the release namespace. A rollback added revision 6 "Rollback to 1". Decoded `.data.release` (base64 ×2 + gzip) has `config: {"replicas":4}` (the `-f` values) and `manifest`. `--history-max` default 10 per writer's `helm upgrade --help`.
- **Values precedence (step 3, quiz 1), lab:** values.yaml 2, `-f prod.yaml` 4, `--set replicas=6 -f prod.yaml` → 6.
- **CRDs in `crds/` (step 4, quiz 2), lab + docs:** added a field to the CRD in `crds/`, `helm upgrade` → `deployed`, live schema still `{"code":…}` only; `helm uninstall` left the CRD. helm.sh CRD best practices: "There is no support at this time for upgrading or deleting CRDs using Helm"; no Helm 4 change.
- **Hooks (step 4), lab:** `pre-upgrade` Job `migrate` Complete and still present after `helm uninstall`.
- **Argo CD defaults (steps 6–10, quizzes 4–5), `auto_sync` docs:** polling "defaults to `120s` with added jitter of `60s` for a maximum period of 3 minutes" (`timeout.reconciliation`); "changes that are made to the live cluster will not trigger automated sync" without selfHeal; prune off by default; `allowEmpty`; "Rollback cannot be performed against an application with automated sync enabled". Auto-sync itself is off unless `syncPolicy.automated` is set (the lesson sets it explicitly).
- **Prune=false (step 10, quiz 5), `sync-options` docs:** annotation `argocd.argoproj.io/sync-options: Prune=false` under `metadata.annotations`; sync status shows pruning skipped. Writer's lab: `PruneSkipped`, app `OutOfSync`.
- **Argo CD Helm (step 11), `helm` docs:** "Helm is only used to inflate charts with `helm template`"; `pre-install`/`pre-upgrade` → `PreSync`.
- **Flux (steps 6, 8, 10):** `.spec.prune` "is a required boolean field"; `kustomize.toolkit.fluxcd.io/prune: disabled`; "If you use kubectl to edit a Kubernetes resource managed by Flux, all changes will be reverted".
- **Numbers:** copies 3 → 1; replicas 1/2/4, 9, 6; drift 0/1/0/1/0/2/0; metrics, `changes` and diagrams agree on every step.

## 2. Fixes

- **#11 body:** "so `pg-operator` no longer shows in `helm list`" → "and applies the result: no Helm release, nothing in `helm list`" (an existing release moved to Argo CD keeps its `sh.helm.release.v1.*` Secrets and still shows in `helm list` until uninstalled; the general claim is what the docs support).
- **#2 callout:** "so a change rolls the Deployment, as the ConfigMaps lesson showed" → "A change makes a new name and rolls the Deployment, like the versioned names in the ConfigMaps lesson" (`configmaps-secrets` teaches versioned names such as `checkout-config-v2`, not Kustomize hashes; also splits a >25-word sentence).

## 3. Learnability & Quiz

- Terms defined on first use (base, overlay, Kustomize, Helm chart, release, field manager, drift, GitOps, Argo CD, prune, ApplicationSet). Pointers "last lesson" (crds-operators: Postgres operator, "Treat CRDs as cluster infrastructure") and next (Logs, Prometheus Metrics & Pod Debugging) match `subject.js`.
- Quiz unchanged: answers at `[1, 0, 2, 1, 2]`, balanced option lengths, each `why` correct.

## 4. Verification

```sh
npm run validate -- k8s/packaging-gitops   # 12 steps · 0 errors · 0 warnings
npm run content -- k8s/packaging-gitops --all   # 0 likely mistakes (!) · 0 to review (·)
npm run facts -- k8s   # 829 mentions · 0 names not in k8s-reference.json
```

Desktop shots of all 12 steps and phone (390×844) of steps 5 and 10, in a fresh `/tmp` dir, deleted after. A faded "checkout (old)" box seen in the step 11 shot of an `all` run was a transition artefact; a standalone step 11 shot is clean.

Lab: own compose project `rv-gitops` (container `rv-gitops-k3s`, 127.0.0.1:16571) from a fresh `/tmp` dir, Helm v4.3.2 darwin-arm64 (sha256 matched); removed with its volume afterwards. Argo CD and Flux behaviour not re-run (docs plus writer's lab).

## 5. Open Doubts

- Argo CD selfHeal timing ("< 2 s") rests on the writer's lab; docs give a 5 s self-heal timeout only for retries after a failed self-heal sync.
- Kustomize 5.6 vs Helm 4 (step 11 callout) not retested.
