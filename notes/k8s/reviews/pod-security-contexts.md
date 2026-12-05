# Review: `k8s/pod-security-contexts`

Reviewed `content/k8s/lessons/pod-security-contexts.js` independently against a throwaway k3s lab
(`rancher/k3s:v1.35.11-k3s1`, container `rv-psc-k3s`, volume `rv-psc-k3s-data`, both removed),
upstream sources (`kubernetes/website` main: `user-namespaces.md`, feature gate
`UserNamespacesSupport.md`; `kubernetes/kubernetes` `staging/src/k8s.io/pod-security-admission/api/helpers.go`;
containerd `pkg/oci/spec.go`; CRI-O `docs/crio.conf.5.md`), `content/k8s/facts/k8s-reference.json`,
the writer's notes and `docs/REVIEW.md`.

## 1. Facts verified / fixed

- **14 default capabilities (steps 1, 2, 5):** re-run in the lab: `CapEff/CapBnd 00000000a80425fb`,
  decoded with `node -e` → 14 caps (CHOWN DAC_OVERRIDE FOWNER FSETID KILL SETGID SETUID SETPCAP
  NET_BIND_SERVICE NET_RAW SYS_CHROOT MKNOD AUDIT_WRITE SETFCAP). That is containerd's list
  (`pkg/oci/spec.go`, k3s ships containerd v2.2.10-k3s1). CRI-O's `default_capabilities` has 9 and no
  NET_RAW, MKNOD, SYS_CHROOT, AUDIT_WRITE.
  - **#1 fix:** "this is the container runtime’s default set" → "this is containerd’s default set
    (CRI-O grants 9)". The 14 is runtime-specific, not a Kubernetes default.
- **User namespaces (step 3 callout):** `UserNamespacesSupport` feature-gate page: beta off 1.30–1.32,
  beta **on by default 1.33–1.35**, stable (locked) 1.36. Lab metric
  `kubernetes_feature_enabled{name="UserNamespacesSupport",stage="BETA"} 1`; `hostUsers: false` Pod ran
  as uid 0 with `uid_map 0 3842899968 65536` (the host range differs per Pod/run; the lesson's
  3010985984 is the writer's run, labelled "In the lab"). Linux 6.3+, containerd 2.0+, CRI-O 1.25+
  match `user-namespaces.md`. Callout correct, unchanged.
- **Deployment warning with only `enforce` set (step 6 callout):** reproduced: `kubectl apply` of a root
  Deployment in `prod` (only `enforce=restricted`) printed `Warning: would violate PodSecurity
  "restricted:latest": …` and the ReplicaSet logged `FailedCreate … is forbidden`. Cause, from
  `PolicyToEvaluate` in `helpers.go`: "Default warn to the enforce level when explicitly set to a more
  restrictive level" (only when no warn label exists).
  - **#6 fix:** "In the lab, applying the Deployment also printed the violations as a warning." →
    "Applying the Deployment also printed them as a warning: an unset `warn` label defaults to the
    enforce level." (states the mechanism, not just the observation).
- **#7 fix (logic):** "Fulfillment adds the four fields the error named and its new Pods are admitted"
  → "…sets the four fields from the error plus `runAsUser: 1000`, and is admitted." Fulfillment runs
  the same root image as Storefront (writer's note); with only those four fields the Pod is admitted
  but the kubelet refuses it (`CreateContainerConfigError`, re-verified), exactly what step 3 and quiz 3
  teach. The scene already showed `uid 1000`. Baseline capability sentence shortened to fit:
  "It lets a Pod add only 13 capabilities, not NET_RAW or SYS_ADMIN" (13 = baseline allow-list).
- Re-verified in the lab, unchanged: `node:22-alpine` → `uid=0(root)`, `Seccomp: 0`, `NoNewPrivs: 0`,
  `touch /usr/bin/x` works; node `ps` shows `root sleep 3600` (hardened Pod `1000`); privileged +
  hostPID + hostPath `/` Pod admitted in `default`, `ls /host/var/lib/rancher/k3s/server/tls` →
  `client-admin.crt client-admin.key`; hardened Pod `uid=1000(node)`, CapEff 0, `NoNewPrivs: 1`,
  `Seccomp: 2`, read-only `/`, `/tmp` emptyDir writable; runAsNonRoot without runAsUser →
  "container has runAsNonRoot and image will run as root"; labelling prod → "existing pods … violate
  the new PodSecurity enforce level" and Pods left running; staging (enforce baseline, warn/audit
  restricted) root Pod created with a warning; `--dry-run=server` restricted on kube-system lists
  coredns (`unrestricted capabilities, runAsNonRoot != true, seccompProfile`), local-path-provisioner,
  metrics-server (`unrestricted capabilities, seccompProfile`) as the step 9 card says; kube-system
  has no PSA labels.
- Metrics vs text vs `changes` re-checked on every step: consistent.

## 2. Learnability

- Step 7 body was one line over the panel after the fix; trimmed (see above). Still scrolls by one
  line on desktop 1440×900, like steps with callouts.

## 3. Quiz

- Q5 option 1 "Its CNI agent needs hostNetwork and privileged or extra capabilities" (68 chars, longest,
  a giveaway) → "Its CNI agent needs hostNetwork and extra privileges" (52 vs 60/55). Answers `[1,0,2,1,0]`,
  each one defensible.

## 4. Open doubts

- k3s runs flannel in-process, so the lab has no CNI DaemonSet; Calico/Cilium claims are from their
  manifests/charts (writer's notes), not run here.
- Audit annotations not observed (no audit log in the lab); docs only.

## 5. Verification

```sh
npm run validate -- k8s/pod-security-contexts   # 10 steps · 0 errors · 0 warnings
npm run content -- k8s/pod-security-contexts --all   # 0 likely mistakes (!) · 0 to review (·)
npm run facts -- k8s                             # 578 mentions · 0 names not in facts
```

Desktop shots of all 10 steps (step 1 re-shot as asked; step 7 re-shot after each edit) and phone
390×844 of steps 1 and 7 in `/tmp/rv-psc-shots`, read, then deleted.
