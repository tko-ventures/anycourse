# Writer notes: `k8s/pod-security-contexts`

Scenario: Storefront (official `node:22-alpine`, no securityContext) runs as root → what root
reaches → Pod/container securityContext (non-root, no escalation, drop ALL) → read-only root +
`/tmp` emptyDir + RuntimeDefault seccomp → Fulfillment ships with no securityContext → `prod`
labelled `enforce: restricted` (new Pods rejected, old one keeps running) → the three levels,
Fulfillment fixed (still writable root) → `staging` with enforce baseline + warn/audit restricted
→ `kube-system` stays privileged for the CNI agent → recap.
Metrics: worst UID in prod, most capabilities in prod, writable root fs in prod, and the PSA
verdict on this step's Pod.

Deviations from plan.md: plan step 2 said "caps: 14" with "hostPath/privileged flags": kept, and
backed by a lab Pod. Plan step 9 named node-exporter in `kube-system`; the node-exporter chart
installs wherever you put it, so the lesson keeps the CNI agent in kube-system and sends host agents
like node-exporter to their own privileged Namespace. User namespaces went into a step 3 callout.

## How claims were checked

**Lab:** throwaway `rancher/k3s:v1.35.11-k3s1` container `w-psc-k3s` (127.0.0.1:16497, volume
`w-psc-k3s-data`), in-container kubectl. Removed afterwards with its volume.

| Lesson claim | Result |
| --- | --- |
| node:22-alpine runs as root, has a `node` user, no USER (step 1) | `id` → `uid=0(root)`; `crictl inspecti` config has no `User`; `id` with runAsUser 1000 → `uid=1000(node)` |
| 14 default capabilities (step 1, 2) | `CapEff 00000000a80425fb`, decoded with node: CHOWN DAC_OVERRIDE FOWNER FSETID KILL SETGID SETUID SETPCAP NET_BIND_SERVICE NET_RAW SYS_CHROOT MKNOD AUDIT_WRITE SETFCAP |
| No seccomp by default, rootfs writable (step 1, 4) | `Seccomp: 0`, `NoNewPrivs: 0`; `touch /usr/bin/x` worked |
| Node sees the process as root (step 2) | `ps` in the k3s node: `root … sleep 3600` for Storefront, `1000` for hardened Pods |
| Privileged + hostPID + hostPath `/` admitted in unlabelled `default`, reads admin key (step 2) | Pod created; `ls /host/var/lib/rancher/k3s/server/tls` → `client-admin.crt client-admin.key …`; `server/token` readable |
| Hardened Pod (step 3, 4) | `uid=1000`, CapEff/CapBnd 0, `NoNewPrivs: 1`, `Seccomp: 2`; `touch /usr/bin/x` → "Read-only file system"; `touch /tmp/ok` works on emptyDir |
| runAsNonRoot without runAsUser on root image (step 3, quiz 3) | `CreateContainerConfigError`, event "container has runAsNonRoot and image will run as root" |
| hostUsers: false (step 3 callout) | Pod ran; `id` uid 0, `/proc/self/uid_map` `0 3010985984 65536`; node `ps` shows UID 3010985984 (truncated). `kubernetes_feature_enabled{name="UserNamespacesSupport",stage="BETA"} 1` |
| Labelling warns, leaves running Pods (step 6, quiz 2) | `kubectl label ns prod …enforce=restricted` → "Warning: existing pods in namespace "prod" violate the new PodSecurity enforce level "restricted:latest"", Pod stayed Running |
| Rejection text (step 6 card) | Pod: `pods "inventory" is forbidden: violates PodSecurity "restricted:latest": allowPrivilegeEscalation != false (container "web" must set securityContext.allowPrivilegeEscalation=false), unrestricted capabilities (… capabilities.drop=["ALL"]), runAsNonRoot != true (…), seccompProfile (…)`. Deployment: created, with the same list as `Warning: would violate PodSecurity …` (only enforce label set); ReplicaSet event `FailedCreate`, `Error creating: pods "recs-…" is forbidden: …` |
| restricted: runAsUser 0 and NET_RAW refused, NET_BIND_SERVICE allowed, no readOnlyRootFilesystem needed (step 7, quiz 1) | r2 rejected: `must not include "NET_RAW" in securityContext.capabilities.add`, `runAsUser=0 (pod must not set runAsUser=0)`; r3 (add NET_BIND_SERVICE, no readOnlyRootFilesystem) admitted (server dry run) |
| baseline rejects host namespaces, hostPath, hostPort, privileged (step 7) | `violates PodSecurity "baseline:latest": host namespaces (hostNetwork=true, hostPID=true), hostPath volumes (volume "root"), hostPort (container "a" uses hostPort 9100), privileged (…)` |
| enforce baseline + warn/audit restricted (step 8) | root Pod in staging created with `Warning: would violate PodSecurity "restricted:latest": …` |
| `enforce-version: v1.35` accepted (step 8 callout) | label applied |
| dry run on kube-system (step 9 card, quiz 5) | baseline: no warnings (k3s runs flannel in-process). restricted: coredns "unrestricted capabilities, runAsNonRoot != true, seccompProfile"; local-path-provisioner also; metrics-server "unrestricted capabilities, seccompProfile". kube-system had no PSA labels |

**Docs** (kubernetes/website main, fetched 2026-12):
- `pod-security-standards.md`: level descriptions; baseline capability allow-list (13 names, no
  NET_RAW/SYS_ADMIN); restricted volume types (8: configMap, csi, downwardAPI, emptyDir, ephemeral,
  persistentVolumeClaim, projected, secret), runAsNonRoot, runAsUser ≠ 0, seccomp RuntimeDefault or
  Localhost, drop ALL + only NET_BIND_SERVICE. No readOnlyRootFilesystem control.
- `pod-security-admission.md`: stable v1.25; enforce/audit/warn semantics; "audit and warning modes
  are applied to the workload resources … enforce … only to the resulting pod objects"; exemptions
  (usernames, runtimeClassNames, namespaces) and the warning not to exempt controller SAs.
- `pod-security-policy.md`: PSP deprecated v1.21, removed v1.25.
- `admission-controllers.md`: PodSecurity in the default-enabled plugin list.
- `enforce-standards-namespace-labels.md`: the baseline + warn/audit restricted example; `--dry-run=server`.
- `tutorials/security/seccomp.md`: `--seccomp-default` stable v1.27; default otherwise Unconfined.
- `user-namespaces.md`: "Stable since Kubernetes v1.36" (so beta in 1.35, gate on in the lab);
  Linux 6.3+, containerd 2.0+, CRI-O 1.25+.
- Calico manifest: calico-node `hostNetwork: true`, `privileged: true`. Cilium chart: agent adds
  NET_ADMIN, SYS_MODULE, … (privileged off by default). node-exporter chart: `hostNetwork: true`,
  `hostPID: true`, `hostRootFsMount.enabled: true`.

`npm run facts -- k8s`: 0 unknown names.

## Doubts / choices

- `checks.ignore`: `goal-step@goal 1` (shown in step 2), `long-text@step 6` (the full label key and
  the error's `capabilities.drop=["ALL"]` token).
- Fulfillment's outputs (step 5 card) are the same image/spec as Storefront's measured ones, not a
  separate run.
- With only `enforce` set, kubectl still printed a warning for the Deployment; the docs describe
  warn/audit for workload resources. The lesson states only what was observed.
- Audit-mode annotations were not observed (k3s lab has no audit log configured); docs only.
- Phone (390x844): the engine pans to the changed card at bottom left; reader pans for the rest.
