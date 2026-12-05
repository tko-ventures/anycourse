# Writer notes: `k8s/packaging-gitops`

12 steps (plan had 10). Changes from the plan:
- Added step 4 (Helm limits: `crds/` never upgraded, hook resources not tracked), because the lab showed both.
- Split the plan's "drift & self-heal" into detection (7) and self-heal (8): the lab showed `automated: {}`
  alone detects but does not revert.
- Split prune into the problem (9, a rename leaves old objects) and the tradeoff (10, prune + `Prune=false`).
- Dropped the plan's separate "Secrets in Git" step: `configmaps-secrets` already teaches ExternalSecret /
  SealedSecrets / SOPS. Instead, step 3 says the Helm release Secret stores the values you pass.
- The plan's metric `dups: 36 → 2` became "Copies / manifest" 3 → 1 (one copy per environment), which
  is what the story counts.

Shared world: Checkout in `dev`/`staging`/`prod`, the Postgres operator from `crds-operators` (release name
`pg-operator` is illustrative), Orders DB. Replica counts (1/2/4, 9, 6), the 8080 → 9090 port change and the
ConfigMap/tag names in the overlay panel are illustrative; the hash `checkout-config-dfk4bdbtkk` is the
lab's real output for that overlay.

## How claims were checked

Lab: throwaway `rancher/k3s:v1.35.11-k3s1` container `w-gitops-k3s` (127.0.0.1:16492, own compose project
`w-gitops` in a fresh scratchpad dir), removed with its volume afterwards. Helm v4.3.2 (darwin-arm64 from
get.helm.sh, sha256 checked), kubectl 1.33.9 (bundled Kustomize v5.6.0), Kustomize v5.8.3, Argo CD v3.6.4
(`manifests/install.yaml` at that tag). Latest releases checked on the GitHub API (2026-12-05): Helm v4.3.2,
Argo CD v3.6.4, Flux v2.10.1, Kustomize v5.8.3.

| Claim (step) | Evidence |
| --- | --- |
| Kustomize built into kubectl since 1.14; `apply -k`; base/overlay definitions; patches; `images` (2) | kubernetes.io “Declarative Management of Kubernetes Objects Using Kustomize” (quoted); lab: base + `overlays/prod` with `namespace`, `images.newTag`, JSON6902 replicas patch, `configMapGenerator` `behavior: merge` rendered as stated |
| Generated ConfigMap hash name; old ConfigMap left after a change (2) | same page (“content hash suffix appended”); lab: `checkout-config-dfk4bdbtkk`; changing the literal and re-running `apply -k` → new `checkout-config-68d5cgcdf4` created, old one still listed, Deployment revision 2 |
| Chart layout (`Chart.yaml`, templates, `values.yaml`) (3) | helm.sh/docs/topics/charts |
| `-f` right-most wins; `--set` beats files even when typed first (3, quiz) | `helm install --help` (v4.3.2); lab `helm template … -f prod.yaml --set replicas=6` and `--set replicas=6 -f prod.yaml` both → 6; `-f` alone → 4 |
| Release revisions stored as Secrets `sh.helm.release.v1.<name>.v<N>`, type `helm.sh/release.v1`, labels `owner=helm` (3) | lab `kubectl get secrets --show-labels` after install/upgrade/rollback |
| Rollback writes a new revision; history keeps 10 by default (3) | lab `helm history`: rev 4 “Rollback to 1”; `helm upgrade --help`: `--history-max … (default 10)` |
| Helm 4 installs with server-side apply, manager `helm` (3, 5) | helm.sh/docs/overview (Helm 4 defaults new installs to SSA); lab managedFields: `helm Apply` |
| Release Secret holds the values passed and the manifest (3) | lab: decoded `.data.release` (base64 ×2 + gzip) → keys `config` (= user values), `manifest`, `hooks`, … |
| `crds/` installed on install only, never upgraded/deleted; manual CRD upgrades advised (4, quiz) | helm.sh/docs/topics/charts (“Limitations on CRDs”); lab: added `percent` to the CRD in `crds/`, `helm upgrade` deployed, live schema still only `code`; `helm uninstall` left the CRD |
| Hook resources not managed as part of the release; default delete policy (4) | helm.sh/docs/topics/charts_hooks (quoted); lab: `pre-upgrade` Job ran (Complete) and was still present after `helm uninstall` |
| Client-side `kubectl apply` silently resets a `kubectl scale` (5, quiz) | lab: `kubectl scale --replicas=9`, then `kubectl apply -k overlays/prod` → `deployment.apps/checkout configured`, replicas 4 |
| Helm 4 SSA conflict on scaled replicas; `--force-conflicts` (5) | lab: `helm upgrade` → `conflict with "kubectl" with subresource "scale" using apps/v1: .spec.replicas`, revision marked failed; with `--force-conflicts` → deployed, replicas 4. SSA conflict semantics: kubernetes.io “Server-Side Apply” |
| Argo CD Application, renders Kustomize/Helm, in-cluster (6, 11) | Argo CD docs “Tools”/application sources (YAML/Jsonnet dir, Kustomize, Helm, OCI, plugins); lab Application on `argocd-example-apps` |
| Git polling 120 s + up to 60 s jitter, `timeout.reconciliation`; webhooks (6) | Argo CD “Automated Sync Policy” page (quoted) |
| Flux equivalents: GitRepository + Kustomization / HelmRelease (6) | fluxcd.io Kustomization and HelmRelease docs |
| OpenGitOps principles (6) | opengitops.dev (four principles quoted) |
| OutOfSync within seconds; `automated: {}` does not revert live edits; selfHeal/prune off by default (7, quiz) | lab: `kubectl scale` → `OutOfSync` at the first 5 s check, replicas unchanged for 30 s; docs: automated sync doesn't act on live changes unless selfHeal; prune off by default |
| selfHeal reverts quickly (8) | lab: after `selfHeal: true`, a `kubectl scale` to 5 read back as 1 within 1–2 s |
| Flux reverts kubectl edits on reconcile (8) | fluxcd.io Kustomization docs (“all changes will be reverted when the controller reconciles”) |
| No rollback while automated sync is on (8) | Argo CD auto-sync docs (“Rollback cannot be performed against an application with automated sync enabled”) |
| Old objects left with `requiresPruning`, app OutOfSync without prune (9) | lab: Application path `guestbook` → `kustomize-guestbook`; old `guestbook-ui` Deployment and Service kept running, `status.resources[].requiresPruning: true` |
| `prune: true` deletes them; `Prune=false` → PruneSkipped, app stays OutOfSync (10, quiz) | lab: annotated old Service, enabled prune → Deployment deleted within 20 s, Service result `PruneSkipped` “ignored (no prune)”, app `OutOfSync`; Argo CD sync-options docs |
| `allowEmpty`; Flux `prune` required; `kustomize.toolkit.fluxcd.io/prune: disabled` (10) | Argo CD auto-sync docs; fluxcd.io Kustomization docs |
| Argo CD runs `helm template` only; hooks mapped (`pre-install` → `PreSync`) (11) | Argo CD Helm user guide (quoted) |
| ApplicationSet + list generator; sync-wave annotation, lowest first (11) | Argo CD ApplicationSet docs; sync-waves docs |
| Kustomize `helmCharts` needs `--enable-helm`; Kustomize 5.6 (kubectl 1.33) can't drive Helm 4, 5.8.3 can (11) | lab: without flag → “must specify --enable-helm”; kubectl 1.33 → `helm version -c --short` “unknown shorthand flag: 'c'”; kustomize v5.8.3 rendered the chart with Helm 4.3.2 |

## Doubts left open

- The lab ran Argo CD on its example repo (`argocd-example-apps`), not a Harbor Shop repo; the story's
  names stand in for the lab's `guestbook-ui` objects. The rename in step 9 was simulated by changing the
  Application's path to a folder with differently named objects.
- “First sync put prod back to 4” (6) follows from the client-side apply result in step 5 and Argo CD's
  selfHeal revert, not from a separate adoption test.
- Argo CD's default (client-side) apply was observed (`argocd-controller Update`); the lesson does not
  claim which apply mode Argo CD uses.
- Whether kubectl 1.35's bundled Kustomize can drive Helm 4 was not tested (only kubectl 1.33 here).
