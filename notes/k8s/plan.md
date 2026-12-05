# Kubernetes — Course Plan & Shared World

## Scope & Audience
- **Version scope:** Kubernetes **1.35+ (2026)**, verified against local `kubectl` (`v1.33.9`), the local `k3s` Docker lab (`content/k8s/lab/`), OpenAPI schemas, and primary Kubernetes documentation (`kubernetes.io`). Includes modern GA features (`EndpointSlice` after v1.33 `Endpoints` deprecation, Gateway API after March 2026 community Ingress-NGINX retirement, native `restartPolicy: Always` sidecar containers, in-place Pod vertical resize, Pod Security Admission, `nftables` kube-proxy mode, and CEL `ValidatingAdmissionPolicy`).
- **Audience:** Engineers comfortable with Linux processes, containers (`docker run`), HTTP, DNS, and relational databases who want a rigorous, production-grade mental model of Kubernetes.
- **Structure:** 9 modules, 35 lessons (9–12 steps each), 1 interactive Cheatsheet (`content/k8s/pages/cheatsheet.js`), auto-generated Glossary, ground-truth reference (`content/k8s/facts/`), and local `k3s` Docker lab (`content/k8s/lab/`).

---

## One Shared World: Harbor Shop

Every lesson follows **Harbor Shop**, an online shop growing from 3 hand-managed Docker hosts into a multi-team, high-availability Kubernetes platform. Icons and tones stay fixed across all 35 lessons:

| Cast / Concept | Drawn as |
| --- | --- |
| Shoppers / External Clients | `icon: 'users'`, `tone: 'slate'` |
| Storefront (`storefront` web) | `icon: 'cart'`, `tone: 'orange'` |
| Checkout API (`checkout`) | `icon: 'service'`, `tone: 'blue'` |
| Billing (`billing`) | `icon: 'card'`, `tone: 'green'` |
| Fulfillment Workers (`fulfillment`) | `icon: 'truck'`, `tone: 'teal'` |
| Analytics / Batch Jobs (`analytics`) | `icon: 'chart'`, `tone: 'violet'` |
| Orders DB / Stateful Store / `etcd` | `icon: 'db'`, `tone: 'violet'` |
| Volumes / PVs / Disks / Snapshots | `icon: 'disk'`, `tone: 'teal'` |
| Control Plane (`kube-apiserver`, `kube-scheduler`, `kube-controller-manager`, Operators) | `icon: 'controller'`, `tone: 'blue'` |
| Edge / Gateway / Service / CoreDNS / CNI | `icon: 'globe'` or `icon: 'split'`, `tone: 'blue'` |
| RBAC / ServiceAccount / PSA / Secrets / Webhooks | `icon: 'shield'` / `icon: 'key'` / `icon: 'lock'`, `tone: 'amber'` |
| Prometheus / Logs / Alerts / Metrics Server | `icon: 'bell'` or `icon: 'chart'`, `tone: 'pink'` |
| Cluster / Namespace / Node / Zone | `zone(...)` in `slate`, `blue`, `orange`, or `teal` |
| Crash, `OOMKilled`, Evicted, Denied, Outage | `tone: 'red'` / `state: 'down'` (failure only) |

---

## Module & Lesson Map (9 Modules · 35 Lessons)

### Module 01 · Foundations (`foundations` · `slate`)
1. `why-k8s` — **Why Kubernetes Exists**
   - *Why here:* Establishes the pain of static hosts and hand-managed `docker run` containers (drift, dead hosts, zero self-healing) before introducing declarative desired state.
   - *Metrics:* Healthy replicas (`replicas`), Traffic dropped (`dropped`, `%`), Manual fixes (`fixes`), Placement (`placement`).
2. `cluster-architecture` — **Control Plane, Nodes & Desired State**
   - *Why here:* Maps the exact path of `kubectl apply` through `kube-apiserver`, `etcd`, `kube-scheduler`, `kube-controller-manager`, and `kubelet` + CRI so Kubernetes stops feeling like magic.
   - *Metrics:* Running pods (`pods`), Healthy nodes (`nodes`), Desired (`desired`), State match (`synced`).
3. `pods-containers` — **Pods, Containers & Sidecars**
   - *Why here:* Explains why Kubernetes wraps containers inside a Pod (shared network namespace + volumes), how `initContainers` prepare startup, and how native sidecars (`restartPolicy: Always`) fix log-shipper lifecycle bugs.
   - *Metrics:* Pod containers (`containers`), Shared IPs (`ips`), Sidecar ready (`sidecar`), Job exits cleanly (`exits`).
4. `namespaces-labels` — **Namespaces, Labels & Selectors**
   - *Why here:* Shows how teams organize `prod`, `staging`, and system namespaces, and how labels + selectors wire Services and controllers loosely without rigid naming—while clarifying that Namespaces do not block Pod network traffic by default.
   - *Metrics:* Namespaces (`namespaces`), Matched pods (`matched`), Name collisions (`collisions`), Network isolation (`isolated`).

### Module 02 · Workloads & Lifecycle (`workloads` · `orange`)
5. `deployments-rollouts` — **ReplicaSets, Deployments & Rollouts**
   - *Why here:* Explains why naked Pods vanish on node death, how ReplicaSets hold replica count, and how Deployments orchestrate rolling surges (`maxSurge`, `maxUnavailable` 25% defaults) and instant rollbacks.
   - *Metrics:* Ready v1 pods (`v1`), Ready v2 pods (`v2`), Total capacity (`cap`, `%`), Rollout state (`status`).
6. `probes-lifecycle` — **Probes & Graceful Shutdown**
   - *Why here:* Solves the two classic outage bugs: sending traffic to booting Pods (`startupProbe` + `readinessProbe`), cascading restarts from bad `livenessProbe` targets, and `502` drops during `SIGTERM` endpoint removal races.
   - *Metrics:* Ready endpoints (`endpoints`), Traffic errors (`errors`, `%`), Liveness restarts (`restarts`), Shutdown delay (`grace`, `s`).
7. `daemonsets-jobs` — **DaemonSets, Jobs & CronJobs**
   - *Why here:* Covers workloads that don’t fit long-running stateless Deployments: per-node log/metric agents (`DaemonSet`), finite batch invoices (`Job` `completions`/`parallelism`/`backoffLimit`), and scheduled runs (`CronJob` `concurrencyPolicy`).
   - *Metrics:* Node agents (`agents`), Jobs completed (`done`), Active batch pods (`active`), Failed runs (`failed`).
8. `resources-qos` — **Requests, Limits & Pod QoS**
   - *Why here:* Separates compressible CPU (CFS throttling latency spikes) from incompressible memory (`OOMKilled` exit code `137`), shows how requests/limits decide `Guaranteed`/`Burstable`/`BestEffort` eviction order, and introduces v1.35 GA in-place Pod resize.
   - *Metrics:* Pod restarts (`restarts`), p99 latency (`p99`, `ms`), Node RAM pressure (`pressure`, `%`), QoS class (`qos`).

### Module 03 · Networking & Traffic (`networking` · `blue`)
9. `pod-networking-cni` — **Pod Networking, CNI & CoreDNS**
   - *Why here:* Explains Kubernetes’ flat Pod-to-Pod IP model, CNI overlay vs native VPC routing, CoreDNS service FQDNs, and the default `ndots: 5` DNS amplification trap on external API calls.
   - *Metrics:* Pod IPs (`podIps`), DNS lookups/req (`dnsLookups`), East-west hops (`hops`), DNS latency (`dnsMs`, `ms`).
10. `services-discovery` — **Services, EndpointSlices & kube-proxy**
    - *Why here:* Replaces fragile Pod IPs with `ClusterIP`, `NodePort` (`30000–32767`), `LoadBalancer`, and Headless Services backed by `discovery.k8s.io/v1 EndpointSlice` (noting `v1 Endpoints` deprecation in v1.33) and `kube-proxy` `iptables`/`nftables`/eBPF rules.
    - *Metrics:* Ready backends (`backends`), EndpointSlices (`slices`), Packet loss (`loss`, `%`), Client IP kept (`clientIp`).
11. `ingress-gateway-api` — **Ingress & the Gateway API**
    - *Why here:* Shows why one cloud LB per Service doesn’t scale, why classic `Ingress` buckled under annotations (and community Ingress-NGINX retired March 2026), and how role-oriented `GatewayClass` / `Gateway` / `HTTPRoute` cleanly handle canary splits and cross-namespace routing.
    - *Metrics:* Public LBs (`lbs`), TLS cert routes (`routes`), Canary v2 split (`canary`, `%`), Gateway API (`api`).
12. `network-policies` — **NetworkPolicies & Zero-Trust Traffic**
    - *Why here:* Fixes the open flat cluster where Storefront can directly hit Orders DB; demonstrates CNI enforcement, default-deny isolation, preserving port 53 CoreDNS egress, and the AND-vs-OR selector pitfall.
    - *Metrics:* Allowed paths (`allowed`), Blocked probes (`blocked`), DNS reachable (`dnsOk`), Policy gaps (`gaps`).

### Module 04 · Configuration & Storage (`storage` · `violet`)
13. `configmaps-secrets` — **ConfigMaps, Secrets & Env Injection**
    - *Why here:* Separates image builds from config/secrets, explains base64 vs `etcd` encryption at rest, contrasts static env vars vs auto-reloaded volume mounts (and why `subPath` breaks live reload), and adds `immutable: true` + External Secrets.
    - *Metrics:* Env drift (`envDrift`), Secret sync (`sync`), API watch load (`watches`), At-rest safety (`encrypted`).
14. `volumes-pv-pvc` — **Volumes, PersistentVolumes & CSI**
    - *Why here:* Contrasts ephemeral `emptyDir` against durable `PersistentVolume` + `PersistentVolumeClaim`, CSI dynamic `StorageClass` provisioning, access modes (`RWO`/`RWX`), and `WaitForFirstConsumer` zone alignment.
    - *Metrics:* Data lost on restart (`dataLost`), Provisioned PVs (`pvs`), Zone mismatches (`zoneMismatch`), Bind state (`bound`).
15. `statefulsets` — **StatefulSets & Stable Identity**
    - *Why here:* Shows why a Deployment + single PVC fails for clustered databases, then introduces `StatefulSet` stable ordinals (`orders-db-0`, `-1`, `-2`), headless DNS, `volumeClaimTemplates`, and split-brain-safe `Terminating` non-deletion.
    - *Metrics:* DB replicas (`replicas`), Stable hostnames (`dnsNames`), Dedicated PVCs (`pvcs`), Split-brain risk (`splitRisk`).
16. `snapshots-stateful-ops` — **Volume Snapshots, Expansion & Stateful Trade-Offs**
    - *Why here:* Covers online PVC expansion (`allowVolumeExpansion: true`), CSI `VolumeSnapshot` cloning/restore, filesystem-freeze quiescing vs crash consistency, and when managed cloud DBs beat running DBs inside Kubernetes.
    - *Metrics:* PVC capacity (`capacityGb`, `GiB`), Restore RPO (`rpo`, `min`), Downtime (`downtime`, `min`), Ops burden (`ops`).

### Module 05 · Security & Access Control (`security` · `amber`)
17. `serviceaccounts-authn` — **Authentication & ServiceAccounts**
    - *Why here:* Clarifies that `kube-apiserver` stores no human user objects, introduces X.509/OIDC user auth, short-lived `TokenRequest` projected ServiceAccount JWTs, disabling `automountServiceAccountToken`, and Cloud Workload Identity.
    - *Metrics:* Active tokens (`tokens`), Token TTL (`ttlMin`, `min`), API blast radius (`blast`), Keyless cloud (`keyless`).
18. `rbac` — **RBAC: Roles, Bindings & Least Privilege**
    - *Why here:* Explains additive `Role`/`ClusterRole` authorization, scoping a reusable `ClusterRole` to one namespace via `RoleBinding`, avoiding cluster-wide `secrets` / `pods/exec` traps, and `bind`/`escalate` protections.
    - *Metrics:* Allowed verbs (`verbs`), Namespaces scoped (`nsScope`), Secret exposure (`secretRisk`), Verdict (`verdict`).
19. `pod-security-contexts` — **SecurityContexts & Pod Security Admission**
    - *Why here:* Closes UID 0 container root breakouts using `runAsNonRoot`, `drop: ['ALL']`, `readOnlyRootFilesystem`, and `seccompProfile`, enforced cluster-wide via Pod Security Admission (`baseline` / `restricted`).
    - *Metrics:* Root UID (`uid`), Linux caps (`caps`), Writable rootfs (`rwRoot`), PSA verdict (`psa`).
20. `admission-policy` — **Admission Webhooks & ValidatingAdmissionPolicy**
    - *Why here:* Walks the `kube-apiserver` request pipeline through mutating/validating webhooks, exposes the `failurePolicy: Fail` webhook deadlock on `kube-system`, and adopts in-process CEL `ValidatingAdmissionPolicy`.
    - *Metrics:* Admission latency (`admMs`, `ms`), Bad manifests blocked (`blocked`), Webhook outage (`outage`), Policy mode (`mode`).

### Module 06 · Scheduling & Autoscaling (`scheduling` · `green`)
21. `scheduler-affinity` — **How the Scheduler Picks a Node**
    - *Why here:* Opens `kube-scheduler`’s Filter → Score → Bind pipeline and compares `nodeSelector`, `nodeAffinity`, `podAffinity`, and `podAntiAffinity`.
    - *Metrics:* Candidate nodes (`candidates`), Pending pods (`pending`), Score spread (`score`), Zones used (`zones`).
22. `taints-topology-pdb` — **Taints, Topology Spread & Disruption Budgets**
    - *Why here:* Protects dedicated GPU/DB nodes with Taints/Tolerations, achieves even multi-zone distribution with `topologySpreadConstraints` (`maxSkew`), and protects voluntary drains via `PodDisruptionBudget` (`policy/v1`).
    - *Metrics:* Max zone skew (`maxSkew`), Non-GPU pods on GPU (`intruders`), Min healthy (`minHealthy`), Voluntary safe (`drainSafe`).
23. `autoscaling-hpa-vpa` — **HPA, VPA & Event-Driven Scaling**
    - *Why here:* Covers `Metrics Server` (`metrics.k8s.io/v1beta1`), `autoscaling/v2` HPA desired replica formula, the 10% tolerance deadband, `300 s` scale-down `stabilizationWindowSeconds`, HPA+VPA conflicts, and `KEDA` queue-lag autoscaling.
    - *Metrics:* Checkout pods (`pods`), CPU usage (`cpuPct`, `%`), Queue lag (`lag`), Scale state (`state`).
24. `cluster-autoscaling` — **Cluster Autoscaler, Karpenter & Preemption**
    - *Why here:* Connects HPA `Pending` pods to node-level scaling (`Cluster Autoscaler` vs just-in-time `Karpenter` consolidation) and shows `PriorityClass` preemption evicting low-priority Analytics Jobs during capacity shortages.
    - *Metrics:* Pending pods (`pending`), Worker nodes (`nodes`), Node utilization (`util`, `%`), Preempted jobs (`preempted`).

### Module 07 · Control Plane & Ecosystem (`ecosystem` · `teal`)
25. `etcd-apiserver` — **etcd, Raft Quorum & the API Server**
    - *Why here:* Explains odd-numbered Raft quorum (`3` vs `4` vs `5` nodes), `resourceVersion` `409 Conflict` optimistic locking, Informer `List+Watch` caches, and API Priority & Fairness (`APF`).
    - *Metrics:* etcd members (`members`), Quorum needed (`quorum`), API 409 conflicts (`conflicts`), etcd read QPS (`etcdQps`).
26. `reconciliation-controllers` — **Controllers, Finalizers & Garbage Collection**
    - *Why here:* Contrasts brittle edge-triggered scripts with level-triggered reconciliation loops, `ownerReferences` cascade GC, and `metadata.finalizers` causing stuck `Terminating` resources when controllers stop.
    - *Metrics:* Drift gap (`drift`), Orphaned objects (`orphans`), Finalizer count (`finalizers`), State (`state`).
27. `crds-operators` — **Custom Resources & the Operator Pattern**
    - *Why here:* Shows how `CustomResourceDefinition` (`apiextensions.k8s.io/v1`) teaches Kubernetes new API nouns (`PostgresCluster`), how `/status` separates user intent from observed status, and how Operators automate Day-2 failovers/upgrades.
    - *Metrics:* CRD types (`crds`), DB failover time (`failoverSec`, `s`), Manual steps (`manual`), Spec vs status (`synced`).
28. `packaging-gitops` — **Helm, Kustomize & GitOps Controllers**
    - *Why here:* Compares template-based `Helm` vs overlay-based `Kustomize`, exposes push-CI credential risks and manual `kubectl edit` drift, and solves both with pull-based `Argo CD` / `Flux` GitOps reconciliation.
    - *Metrics:* Env duplication (`dups`), Config drift (`drift`), CI cluster creds (`ciCreds`), Sync status (`sync`).

### Module 08 · Operating Kubernetes (`operations` · `pink`)
29. `observability-debugging` — **Logs, Prometheus Metrics & Pod Debugging**
    - *Why here:* Gives a systematic triage playbook (`Pending`, `ImagePullBackOff`, `CrashLoopBackOff`, missing `EndpointSlice`), `kubectl debug` ephemeral containers for distroless images, and Prometheus + `kube-state-metrics`.
    - *Metrics:* Triage time (`triageMin`, `min`), Firing alerts (`alerts`), Failing pods (`failing`), Root cause (`cause`).
30. `upgrades-maintenance` — **Node Drains, Skew Policy & Zero-Downtime Upgrades**
    - *Why here:* Applies Kubernetes Version Skew Policy (`kube-apiserver` newest, `kubelet` up to `n-3`, `kube-scheduler`/`kube-controller-manager` `n-1`, `kubectl` `n±1`), rolling `cordon`/`drain` respecting PDBs, and checking removed APIs beforehand.
    - *Metrics:* Control plane (`cpVer`), Oldest node (`nodeVer`), Skew gap (`skew`), Dropped traffic (`dropped`, `%`).
31. `multi-tenancy-cost` — **Multi-Tenancy, Resource Quotas & Cost Allocation**
    - *Why here:* Prevents one noisy namespace from exhausting cluster capacity via `ResourceQuota` + `LimitRange`, explains why cloud bills follow `requests` rather than actual usage, and identifies when soft multi-tenancy requires separate clusters.
    - *Metrics:* Requested vCPU (`reqCpu`), Actual vCPU (`usedCpu`), Monthly waste (`wastePct`, `%`), Quota blocks (`blocked`).
32. `ha-disaster-recovery` — **High Availability, Velero Backups & Multi-Cluster**
    - *Why here:* Distinguishes multi-zone HA from cluster backup (`etcd` snapshots miss PV data; `Velero` pairs API objects with CSI snapshots) and weighs single-cluster simplicity against multi-cluster blast radius isolation.
    - *Metrics:* Recovery RPO (`rpoMin`, `min`), Recovery RTO (`rtoMin`, `min`), PV data backed up (`pvBacked`), Blast radius (`blast`).

### Module 09 · Whole Systems (`systems` · `red`)
33. `design-saas-platform` — **Design a Production SaaS Platform on Kubernetes**
    - *Why here:* Unifies Harbor Shop’s stateless web/API architecture end to end: Gateway API (`HTTPRoute` canary + TLS) → multi-zone Deployments (native sidecars, probes, `preStop`, `Guaranteed`/`Burstable`) → `TopologySpread` + `PDB` + `HPA` + `Karpenter` → `NetworkPolicy` + PSA `restricted` + `ValidatingAdmissionPolicy` → GitOps + Prometheus.
    - *Metrics:* Availability (`avail`, `%`), Global p99 (`p99`, `ms`), Zone tolerance (`zones`), Security gaps (`gaps`).
34. `design-stateful-data` — **Design Stateful Data & Queue Workers on Kubernetes**
    - *Why here:* Unifies Harbor Shop’s stateful and async pipeline: Postgres Operator (`StatefulSet` + `WaitForFirstConsumer` CSI + `VolumeSnapshot` + `PDB` + anti-affinity) + `KEDA` `Fulfillment` workers scaled 0→N from queue depth + Spot `Analytics` `CronJob`.
    - *Metrics:* DB RPO (`rpo`, `s`), Queue lag (`lag`), Spot savings (`savings`, `%`), Split-brain safety (`safe`).
35. `when-not-k8s` — **When Not to Use Kubernetes**
    - *Why here:* Ends with engineering judgment: compares Harbor Shop’s early 3-engineer app on Kubernetes (control-plane tax, CNI/RBAC/upgrade overhead, DB operator complexity) against Docker Compose, Cloud Run / PaaS, and managed databases.
    - *Metrics:* Platform Pods (`sysPods`), App Pods (`appPods`), Ops hours/wk (`opsHrs`, `h`), Best fit (`fit`).

---

## Step-by-Step Storyboards (All 35 Lessons)

### 01 · `why-k8s` (10 steps)
1. **Three hosts (`setup`):** Harbor Shop runs `Storefront`, `Checkout API`, and `Billing` via `docker run` across 3 static VMs (`vm-1`, `vm-2`, `vm-3`). All 3 replicas are up (`dropped: 0%`).
2. **Host crash (`problem`):** `vm-2` suffers a kernel panic; `Checkout API` drops to 2 replicas and `Storefront` hits connection-refused errors (`33%` dropped) while on-call sleeps.
3. **SSH rescue (`tradeoff`):** An engineer SSHs in at 3 AM, edits a runbook, and restarts the container on `vm-3` manually (`fixes: 1 → 2`). It scales poorly past 10 services.
4. **Port clash (`problem`):** Moving two replicas onto `vm-3` causes a static host-port `8080` bind conflict; containers crash on startup (`dropped: 33%`).
5. **Config drift (`problem`):** Emergency hotfixes leave `vm-1` running `v1.4` and `vm-3` on `v1.5` with mismatched env vars (`fixes: 3`).
6. **Desired state (`solution`):** Introduce Kubernetes: Harbor Shop declares `replicas: 3` of `Checkout API` (`v1.5`) as a desired-state manifest instead of imperative SSH commands.
7. **Reconcile (`technique`):** The control plane observes 3 healthy replicas across nodes, tracks `actual == desired`, and handles port isolation per Pod automatically.
8. **Self-heal (`solution`):** When `node-2` dies, Kubernetes detects the missing replica and reschedules a fresh `v1.5` `Checkout` Pod onto `node-3` in seconds (`dropped: 0%`, `fixes: 0`).
9. **Rollout & tax (`tradeoff`):** Rolling an upgrade and surviving failures becomes declarative, at the cost of running control-plane machinery instead of plain Docker hosts.
10. **Recap (`recap`):** Five takeaways + `next` callout to **Control Plane, Nodes & Desired State**.

### 02 · `cluster-architecture` (10 steps)
1. **Cluster map (`setup`):** Show Harbor Shop’s Kubernetes cluster split into two zones: **Control Plane** (`kube-apiserver`, `etcd`, `kube-scheduler`, `kube-controller-manager`) and 2 **Worker Nodes** (`kubelet`, `containerd`, `kube-proxy`).
2. **Apply (`technique`):** An engineer runs `kubectl apply -f checkout.yaml` (`replicas: 2`). `kube-apiserver` authenticates, authorizes, validates schema, and writes the Deployment to `etcd`.
3. **Why etcd matters (`insight`):** Only `kube-apiserver` talks directly to `etcd`; every other component watches changes via `kube-apiserver` rather than polling a database.
4. **Controller loop (`technique`):** `kube-controller-manager` watches the Deployment, sees `0` running Pods vs `2` desired, and creates two `Pending` Pod objects in `etcd`.
5. **Scheduling (`technique`):** `kube-scheduler` spots the unscheduled Pods (`nodeName == ""`), filters healthy nodes with free CPU/RAM, scores balance, and binds `pod-a → node-1`, `pod-b → node-2`.
6. **Kubelet & CRI (`technique`):** `kubelet` on each node notices a Pod bound to its name, instructs `containerd` (via the Container Runtime Interface, CRI) to pull the image and start containers, and reports `Running` back (`pods: 2`, `synced: 'yes'`).
7. **Node failure (`problem`):** `node-2` loses power. Its `kubelet` stops sending heartbeats (`node-2` turns `NotReady`); after eviction timeout, `pod-b` is gone (`pods: 1`, `synced: 'no'`).
8. **Auto-recovery (`solution`):** `kube-controller-manager` notices `1 < 2`, creates replacement `pod-c` (`Pending`), `kube-scheduler` binds `pod-c → node-1`, and `kubelet` starts it (`pods: 2`, `synced: 'yes'`).
9. **Control-plane separation (`tradeoff`):** Note that `kube-apiserver` going down freezes new changes and self-healing, while already-running Pods on worker nodes keep serving HTTP traffic.
10. **Recap (`recap`):** Five takeaways + `next` callout to **Pods, Containers & Sidecars**.

### 03 · `pods-containers` (10 steps)
1. **One container (`setup`):** `Storefront` runs inside a single-container Pod (`containers: 1`, IP `10.244.1.8`). Explain that Kubernetes schedules **Pods**, not raw containers.
2. **Need helper (`problem`):** Harbor Shop adds TLS/mTLS proxy (`envoy`) and log shipping (`fluent-bit`). Packing all three processes into one Dockerfile entangles upgrades and crashes (`exits: 'blocked'`).
3. **Separate Pods fail (`problem`):** Splitting `envoy` into its own Deployment across nodes sends unencrypted traffic over the network and loses shared `/var/log` disk access.
4. **Pod sandbox (`solution`):** Wrap `Storefront` and `envoy` in one **Pod**: they share one Linux network namespace (`localhost:8080`, one Pod IP `10.244.1.8`) and shared volumes while keeping separate images and cgroup limits (`containers: 2`).
5. **Startup race (`problem`):** `Storefront` boots faster than `Orders DB` migrations / schema check and immediately crashes on boot (`CrashLoopBackOff`).
6. **Init container (`solution`):** Add an `initContainer` (`db-migrate`) that runs to completion (`exit 0`) sequentially BEFORE main app containers even start (`containers: 3`).
7. **Legacy sidecar bug (`problem`):** Putting `fluent-bit` as a regular container inside a batch `Job` Pod keeps the Pod `NotReady`/`Running` forever after the main batch process exits (`exits: 'hung'`).
8. **Native sidecars (`solution`):** In Kubernetes 1.33+ GA, configure `fluent-bit` inside `initContainers` with `restartPolicy: Always`: it starts before `Storefront`, restarts independently if it crashes, and gracefully shuts down AFTER main containers finish so Jobs exit cleanly (`sidecar: 'native GA'`, `exits: 'clean'`).
9. **Scaling unit (`tradeoff`):** Pods scale together onto the same node: you cannot place `Storefront` on `node-1` and its sidecar on `node-2`, so keep pods cohesive rather than cramming unrelated services together.
10. **Recap (`recap`):** Five takeaways + `next` callout to **Namespaces, Labels & Selectors**.

### 04 · `namespaces-labels` (10 steps)
1. **Flat cluster (`setup`):** Harbor Shop runs `checkout`, `billing`, and `orders-db` in the `default` namespace alongside cluster system components in `kube-system` (`namespaces: 4`: `default`, `kube-system`, `kube-public`, `kube-node-lease`).
2. **Name collision (`problem`):** A developer deploys a staging `checkout` Deployment and overwrites production `checkout` in `default` (`collisions: 1`).
3. **Namespaces (`solution`):** Split into `prod` and `staging` Namespaces (`namespaces: 6`, `collisions: 0`). Names only have to be unique within a Namespace; RBAC and quotas attach cleanly.
4. **Open traffic surprise (`problem`):** An engineer assumes Namespaces block traffic, yet `staging` Storefront calls `orders-db.prod` right across Namespace lines (`isolated: 'no'`). Clarify: Namespaces isolate API scope, NOT L3/L4 Pod networking (that takes `NetworkPolicy`).
5. **Rigid names (`problem`):** Selecting Pods by exact name breaks as replicas rotate (`checkout-7f9b2`, `checkout-9k4m1`), and mixing canary vs stable Pods needs grouping.
6. **Labels (`solution`):** Attach arbitrary key-value **Labels** (`app.kubernetes.io/name: checkout`, `env: prod`, `track: stable`) to every Pod (`matched: 3`).
7. **Selectors (`technique`):** Show equality (`env=prod,track=stable`) vs set-based (`env in (prod, staging)`) **Selectors** matching `3` Checkout Pods dynamically while skipping `canary` (`matched: 1` when canary targeted).
8. **Annotations (`technique`):** Contrast Labels (indexed, max 63-char values, used for selection) against **Annotations** (non-identifying metadata: git SHA, build URL, Prometheus scrape flags).
9. **Namespace-less objects (`tradeoff`):** Note that `Node`, `PersistentVolume`, `ClusterRole`, and `Namespace` itself are cluster-scoped, living outside any Namespace.
10. **Recap (`recap`):** Five takeaways + `next` callout to **ReplicaSets, Deployments & Rollouts**.

### 05 · `deployments-rollouts` (10 steps)
1. **Naked Pod (`setup`):** Someone creates a bare `Pod` (`checkout:v1`) directly. When its node reboots, nothing brings it back (`v1: 0`).
2. **ReplicaSet (`solution`):** Wrap Pods in a `ReplicaSet` (`replicas: 4`): a loop watches `matchLabels` and maintains 4 `v1` Pods automatically (`v1: 4, v2: 0, cap: 100%`).
3. **Static ReplicaSet (`problem`):** Updating the image field on a ReplicaSet template does NOT replace existing `v1` Pods (`status: 'stuck'`).
4. **Deployment (`solution`):** Introduce `Deployment` (`apps/v1`) owning `rs-v1` (`v1: 4`). Changing the pod template creates a second `ReplicaSet` (`rs-v2`) and orchestrates migration.
5. **RollingUpdate (`technique`):** Show default `RollingUpdate` with `maxSurge: 25%` (`+1` max = `5` total) and `maxUnavailable: 25%` (`1` max unavailable = `3` min ready): `v2` scales up `0 → 1 → 2` as `v1` scales down `4 → 3 → 2` (`cap: 125%`).
6. **Halfway pause & complete (`technique`):** `rs-v2` reaches `4`, `rs-v1` hits `0` (kept at `0` for rollback history, `revisionHistoryLimit` default `10`) (`v1: 0, v2: 4, cap: 100%`).
7. **Bad v2 rollout (`problem`):** Harbor Shop pushes `v3` with a missing config key; new `v3` Pods crash (`CrashLoopBackOff`). Because `maxUnavailable` stops once `3` healthy `v2` Pods remain, the rollout halts automatically before killing the whole site!
8. **Rollback (`solution`):** Run `kubectl rollout undo deployment/checkout`: Deployment scales `rs-v2` back up (`4`) and `rs-v3` to `0` (`status: 'rolled back'`).
9. **Recreate strategy (`tradeoff`):** Contrast `RollingUpdate` (both `v1` and `v2` serve simultaneously — schema must be backward-compatible!) against `Recreate` (kills all `v1` before starting `v2`: downtime, zero overlap).
10. **Recap (`recap`):** Five takeaways + `next` callout to **Probes & Graceful Shutdown**.

### 06 · `probes-lifecycle` (10 steps)
1. **Premature traffic (`setup`):** A new `Checkout` Pod (`v2`) enters `Running` while its JVM/framework takes `20 s` to warm caches. `kubelet` sends no probe, so the Service adds it immediately (`errors: 18%`).
2. **Readiness probe (`solution`):** Add a `readinessProbe` (`/readyz`, `periodSeconds: 10`, `failureThreshold: 3`). Traffic is withheld until `/readyz` returns `200`, dropping errors (`errors: 0%`).
3. **Hung deadlock (`problem`):** Later, one `Checkout` Pod deadlocks internally: HTTP connections hang, yet the process never exits (`restarts: 0`, `errors: 12%`).
4. **Liveness probe (`solution`):** Add a `livenessProbe` (`/healthz`). After 3 consecutive failures (`failureThreshold: 3`), `kubelet` kills and restarts the deadlocked container (`restarts: 1`, `errors: 0%`).
5. **Liveness kill loop (`problem`):** During a slow cold boot (`45 s` > `3 × 10 s`), `livenessProbe` fires too early and kills `Checkout` in an infinite restart loop! Fix with a **`startupProbe`** (`failureThreshold: 12`, `periodSeconds: 5` = `60 s` budget), which holds back liveness/readiness checks until boot finishes.
6. **Cascading DB trap (`problem`):** An engineer makes `/healthz` query `Orders DB`. When `Orders DB` blips for 10 s, Kubernetes restarts ALL `Checkout` Pods simultaneously (`restarts: 4`), turning a DB hiccup into a full outage! Rule: liveness checks local process health only; readiness checks downstream dependencies if needed.
7. **Shutdown race (`problem`):** During a rollout/scale-down, `kubelet` sends `SIGTERM` to `Checkout` at the exact moment `EndpointSlice` / `kube-proxy` updates propagate across nodes—in-flight requests still arrive at a closed socket (`errors: 4%`).
8. **preStop + grace (`solution`):** Add `lifecycle.preStop: exec sleep 5` (keeps process listening while `EndpointSlice` updates clear cluster-wide) and drain active requests inside `terminationGracePeriodSeconds` (default `30 s`) (`errors: 0%`).
9. **SIGKILL ceiling (`tradeoff`):** If `preStop` + handler exceed `30 s`, `kubelet` sends `SIGKILL` (`exit 137`); raise `terminationGracePeriodSeconds` for long-lived WebSockets/batch jobs.
10. **Recap (`recap`):** Five takeaways + `next` callout to **DaemonSets, Jobs & CronJobs**.

### 07 · `daemonsets-jobs` (10 steps)
1. **Missing node logs (`setup`):** Harbor Shop has 3 worker nodes, each running `Storefront` and `Checkout` Pods. Ops deploys a `fluent-bit` `Deployment` (`replicas: 3`), but the scheduler puts 2 copies on `node-1` and 0 on `node-3`!
2. **DaemonSet (`solution`):** Replace it with a **`DaemonSet`** (`apps/v1`): schedules exactly 1 `fluent-bit` Pod on every matching node (`agents: 3`), automatically adding one when `node-4` joins (`agents: 4`).
3. **DaemonSet upgrades (`technique`):** Show `updateStrategy: RollingUpdate` (`maxUnavailable: 1`, `maxSurge: 0` default) and `tolerations` so monitoring agents can also run on tainted control-plane nodes if permitted.
4. **Batch invoice job (`problem`):** Harbor Shop needs a nightly invoice generator that runs once and exits (`exit 0`). Putting it in a `Deployment` restarts it endlessly after exit!
5. **Job (`solution`):** Use a **`Job`** (`batch/v1`): runs to `exit 0` and stays `Completed` without restarting (`done: 1, active: 0`).
6. **Parallelism & retries (`technique`):** Process 6 invoice shards with `completions: 6`, `parallelism: 2` (`active: 2`). One worker crashes (`exit 1`); `backoffLimit` (default `6`) retries with exponential backoff until `done: 6` or marked `Failed` (`failed: 1` when poison shard hits limit).
7. **CronJob (`solution`):** Schedule the nightly batch via **`CronJob`** (`0 2 * * *`).
8. **Overlap hazard (`problem`):** A slow invoice run takes `70 min` on an hourly `CronJob`. Under default `concurrencyPolicy: Allow`, two runs overlap and double-bill customers!
9. **Concurrency policies (`solution`):** Switch to `concurrencyPolicy: Forbid` (skips overlapping run) or `Replace` (cancels old run), and mention `startingDeadlineSeconds` + `successfulJobsHistoryLimit` (default `3`).
10. **Recap (`recap`):** Five takeaways + `next` callout to **Requests, Limits & Pod QoS**.

### 08 · `resources-qos` (10 steps)
1. **Unbounded Pod (`setup`):** `Checkout` and `Analytics` Pods share `node-1` (`4 vCPU`, `8 GiB` RAM) with no resource requests or limits (`qos: 'BestEffort'`).
2. **CPU contention & throttling (`problem`):** `Analytics` spikes CPU; first, without requests, it starves `Checkout`. Next, engineer caps `Checkout` with tight `limits.cpu: 200m` while average load is `150m` — bursty requests hit CFS quota throttling every `100 ms` period, spiking `p99` latency (`25 → 380 ms`)!
3. **Memory OOMKill (`problem`):** `Analytics` leaks memory past `limits.memory: 1Gi`. Because RAM is **incompressible**, the Linux kernel kills the container immediately: **`OOMKilled`** (`exit code 137`, `restarts: 1`).
4. **Requests vs Limits (`technique`):** Clarify **requests** (guaranteed minimum reserved by `kube-scheduler` for placement + CPU weights) vs **limits** (hard ceiling enforced on node by cgroups). Drop unnecessary `limits.cpu` or give headroom while always setting `limits.memory`.
5. **QoS classes (`technique`):** Show the 3 Pod QoS classes computed automatically:
   - `Guaranteed`: every container sets `requests == limits` for both CPU & memory.
   - `Burstable`: at least one container sets a request or limit, not meeting `Guaranteed`.
   - `BestEffort`: zero requests and zero limits anywhere.
6. **Node pressure eviction (`problem`):** Node memory hits 92% (`node.kubernetes.io/memory-pressure`, `pressure: 92%`). `kubelet` must reclaim RAM fast.
7. **Eviction order (`solution`):** `kubelet` evicts **`BestEffort`** Pods first, then **`Burstable`** Pods exceeding requests, and protects **`Guaranteed`** Pods last (`pressure: 64%`, `qos: 'Guaranteed'`).
8. **In-place Pod resize (`solution`):** In Kubernetes 1.35+ (GA), Harbor Shop raises `Checkout`’s CPU/memory requests in-place via `resize` subresource (`resizePolicy: NotRequired`) without restarting active checkout connections!
9. **Oversizing trade-off (`tradeoff`):** Setting huge `requests` prevents bin-packing and wastes cloud budget; setting tiny `requests` risks eviction and CPU starvation.
10. **Recap (`recap`):** Five takeaways + `next` callout to **Pod Networking, CNI & CoreDNS**.

### 09 · `pod-networking-cni` (10 steps)
1. **Flat network rule (`setup`):** State Kubernetes’ core networking invariant: every Pod gets its own cluster-unique IP, and any Pod can reach any other Pod’s IP directly without NAT (`podIps: 4, hops: 1`).
2. **Same-node wiring (`technique`):** Inside `node-1`, `Storefront` (`10.244.1.5`) talks to `Checkout` (`10.244.1.9`) through virtual Ethernet (`veth`) pairs attached to the node’s **CNI** bridge/eBPF datapath (`hops: 1`).
3. **Cross-node CNI (`technique`):** When `Checkout` moves to `node-2` (`10.244.2.4`), the **CNI plugin** routes packets between node Pod CIDRs (`10.244.1.0/24` ↔ `10.244.2.0/24`), either via VXLAN/Geneve overlay encapsulation (`hops: 2`) or native VPC/BGP routing (`hops: 1`).
4. **Hardcoded Pod IPs (`problem`):** Hardcoding `10.244.2.4` inside `Storefront` breaks as soon as `Checkout` restarts and gets `10.244.2.19`.
5. **CoreDNS discovery (`solution`):** **`CoreDNS`** (`kube-dns` Service in `kube-system`) maps Service names to stable DNS records: `checkout.prod.svc.cluster.local`.
6. **Search domains (`technique`):** Inside a Pod in `prod`, `/etc/resolv.conf` lists `search prod.svc.cluster.local svc.cluster.local cluster.local`, so short name `checkout` resolves in 1 query (`dnsLookups: 1, dnsMs: 2`).
7. **The ndots: 5 trap (`problem`):** `Checkout` calls external `api.stripe.com` (only 2 dots!). Because Kubernetes defaults to **`ndots: 5`**, glibc tries `api.stripe.com.prod.svc.cluster.local`, `.svc.cluster.local`, `.cluster.local`, and node search domains BEFORE finally querying `api.stripe.com.` (`dnsLookups: 8`, `dnsMs: 18`)!
8. **Fixing external DNS (`solution`):** Append a trailing dot (`api.stripe.com.`) or tune `dnsConfig: options: [{ name: ndots, value: "2" }]` on the Pod (`dnsLookups: 2`, `dnsMs: 4`).
9. **CNI trade-off (`tradeoff`):** Overlay CNI works on any infrastructure (small MTU/encap tax); native VPC/BGP CNI eliminates encapsulation overhead and improves throughput at the cost of IP address space exhaustion on cloud subnets.
10. **Recap (`recap`):** Five takeaways + `next` callout to **Services, EndpointSlices & kube-proxy**.

### 10 · `services-discovery` (10 steps)
1. **Ephemeral pods (`setup`):** `Checkout` scales to 3 replicas (`10.244.1.5`, `10.244.2.8`, `10.244.2.9`). When one Pod crashes and gets a new IP, `Storefront` drops requests (`loss: 33%`).
2. **ClusterIP Service (`solution`):** Create a **`ClusterIP`** Service (`checkout` at virtual VIP `10.96.42.10:80`). `Storefront` connects to `10.96.42.10` / `checkout.prod`, never individual Pod IPs (`loss: 0%`).
3. **EndpointSlice (`technique`):** The **`EndpointSlice`** controller (`discovery.k8s.io/v1`) watches `readinessProbe` status on matching `app: checkout` Pods and publishes ready IPs in chunks (default `100` endpoints/slice — replacing legacy `v1 Endpoints` deprecated in Kubernetes 1.33!).
4. **kube-proxy datapath (`technique`):** `kube-proxy` watches `EndpointSlice`s on every node and programs kernel rules (`iptables`, `IPVS`, or `nftables` GA in 1.33+)—or eBPF CNI replaces `kube-proxy`—rewriting `10.96.42.10` (DNAT) to a live Pod IP.
5. **External access: NodePort & LoadBalancer (`solution`):** Expose `Storefront` outside the cluster via **`NodePort`** (`30000–32767` on every node) wrapped by **`LoadBalancer`** provisioning a cloud L4 LB.
6. **Cross-node bounce & SNAT (`problem`):** Under default `externalTrafficPolicy: Cluster`, traffic landing on `node-1` bounces to `Checkout` on `node-2` (`hops` extra) and undergoes SNAT, hiding the shopper’s real client IP (`clientIp: 'lost'`).
7. **Local traffic policy (`solution`):** Set `externalTrafficPolicy: Local` on the `LoadBalancer` Service: nodes without local Pods fail the LB health check, traffic goes straight to nodes WITH local Pods, and the real client IP is preserved (`clientIp: 'kept'`)—watch out for uneven load if replicas aren’t spread evenly!
8. **Headless Service (`technique`):** Set `clusterIP: None` (**Headless Service**) for `Orders DB`: CoreDNS returns all individual Pod A records directly (`orders-db-0`, `orders-db-1`) instead of a single VIP.
9. **Scale trade-off (`tradeoff`):** Explain why `iptables` (`O(n)` sequential rules) slows at thousands of Services while `nftables` / eBPF / `EndpointSlice` keep updates `O(1)` / incremental.
10. **Recap (`recap`):** Five takeaways + `next` callout to **Ingress & the Gateway API**.

### 11 · `ingress-gateway-api` (10 steps)
1. **LB sprawl (`setup`):** Harbor Shop exposes `Storefront`, `Checkout`, and `Admin` via 3 separate `LoadBalancer` Services, paying for 3 cloud L4 LBs and 3 TLS setups (`lbs: 3`).
2. **Ingress (`solution`):** Introduce **`Ingress`** (`networking.k8s.io/v1`): one shared HTTP/HTTPS reverse proxy routes `harbor.shop/` → `Storefront` and `harbor.shop/api` → `Checkout` behind 1 LB (`lbs: 1`).
3. **Annotation soup (`problem`):** Harbor Shop needs 90/10 canary splits, header matching, and timeouts. `Ingress` lacks standard fields, forcing vendor-specific `nginx.ingress.kubernetes.io/*` annotations—and community **Ingress-NGINX retired in March 2026** (`api: 'legacy'`).
4. **Gateway API roles (`solution`):** Adopt **`Gateway API`** (`gateway.networking.k8s.io/v1`), splitting ownership cleanly across three resources (`api: 'Gateway v1'`):
   - `GatewayClass` (infrastructure provider: Envoy Gateway, Cilium, GKE)
   - `Gateway` (platform ops: ports, TLS listeners, shared IP)
   - `HTTPRoute` (app teams: paths, headers, traffic weights)
5. **Canary split (`technique`):** `Checkout` team updates its `HTTPRoute` with native `weight: 90` (`checkout-v1`) and `weight: 10` (`checkout-v2`) plus header override `x-canary: true` (`canary: 10%`).
6. **Cross-namespace boundary (`problem`):** `Gateway` lives in `infra` namespace, while `Checkout` Service lives in `prod`. By default, `HTTPRoute` cannot cross namespaces into another team’s Service!
7. **ReferenceGrant (`solution`):** `prod` team creates a **`ReferenceGrant`** explicitly permitting `HTTPRoute` in `infra` (or `Gateway` attachment) to target `checkout` in `prod`, preserving zero-trust boundaries.
8. **L4 vs L7 (`insight`):** Compare `Service LoadBalancer` (L4 TCP/UDP pass-through) vs `Gateway` (L7 HTTP/gRPC inspection, TLS termination, URL/header routing, shared IP).
9. **Migration trade-off (`tradeoff`):** Gateway API adds CRD installation and one extra `Gateway`/`HTTPRoute` hop compared to simple Ingress, paying off immediately in portability and role separation.
10. **Recap (`recap`):** Five takeaways + `next` callout to **NetworkPolicies & Zero-Trust Traffic**.

### 12 · `network-policies` (10 steps)
1. **Open flat mesh (`setup`):** By default, Harbor Shop’s flat CNI allows `Storefront`, `Analytics`, and even a compromised `staging` Pod to connect directly to `Orders DB:5432` and `Billing` (`gaps: 3`).
2. **Missing enforcement trap (`problem`):** An admin applies a `NetworkPolicy` blocking `staging`, yet packets still get through on a cluster whose CNI only handles basic routing (`blocked: 0`)! Note: the CNI plugin must enforce `NetworkPolicy` (e.g., Cilium, Calico).
3. **Default deny (`solution`):** On a policy-enforcing CNI, selecting `orders-db` with an empty `ingress: []` `NetworkPolicy` (`policyTypes: [Ingress]`) drops ALL unmatched incoming connections to `Orders DB` (`gaps: 1`, `blocked: 2`).
4. **Allowlist Checkout (`solution`):** Add an ingress rule allowing TCP `5432` strictly from Pods matching `app: checkout` in `namespaceSelector: prod` (`allowed: 1`, `gaps: 0`).
5. **Egress locks out DNS (`problem`):** Harbor Shop adds `egress: [to Orders DB]` on `Checkout`. Suddenly `Checkout` cannot resolve ANY hostname (`dnsOk: 'no'`) because CoreDNS traffic on UDP/TCP `53` was implicitly denied too!
6. **Allow CoreDNS egress (`solution`):** Add an explicit egress rule permitting UDP/TCP port `53` to `kube-system` (`k8s-app: kube-dns`) (`dnsOk: 'yes'`).
7. **AND vs OR pitfall (`problem`):** An engineer writes two `from:` array items (`- podSelector` and `- namespaceSelector`) expecting AND—in YAML, separate list items are **OR**, accidentally allowing EVERY Pod in `prod`!
8. **Fix selector logic (`solution`):** Put `podSelector` and `namespaceSelector` in the **same** list entry so Kubernetes evaluates them as **AND** (`allowed: 1`, `gaps: 0`).
9. **L4 vs L7 trade-off (`tradeoff`):** Standard `NetworkPolicy` filters L3/L4 (IPs, namespaces, ports); inspecting HTTP paths/methods or mutual TLS identities requires a service mesh or L7-aware CNI policy (`CiliumNetworkPolicy`).
10. **Recap (`recap`):** Five takeaways + `next` callout to **ConfigMaps, Secrets & Env Injection**.

### 13 · `configmaps-secrets` (10 steps)
1. **Baked config (`setup`):** `Checkout` hardcodes `TAX_RATE=0.08` and payment endpoint inside its container image; changing a feature flag requires rebuilding and pushing an image (`envDrift: 1`).
2. **ConfigMap & Secret (`solution`):** Externalize non-sensitive settings into a **`ConfigMap`** and credentials (`STRIPE_KEY`) into a **`Secret`** (`envDrift: 0`).
3. **Base64 myth (`problem`):** Show `Secret` YAML: `data` is only **base64-encoded**, NOT encrypted! Anyone with `kubectl get secret` or raw `etcd` access reads plaintext unless **`EncryptionConfiguration`** (KMS/AES-CBC at rest) is configured on `kube-apiserver` (`encrypted: 'no' → 'etcd KMS'`).
4. **Env vars never hot-reload (`problem`):** `Checkout` injects `ConfigMap` keys via `envFrom`. When an operator edits the `ConfigMap`, running Pods STILL see the old values until restarted (`sync: 'stale'`).
5. **Volume symlink swap (`solution`):** Mount the `ConfigMap` as a directory volume (`/etc/config`). `kubelet` updates files atomically via `..data` symlink swap within ~1 minute (`kubelet` sync period) without Pod restart (`sync: 'auto'`).
6. **subPath freeze trap (`problem`):** An engineer mounts one file with `subPath: app.yaml` to avoid hiding `/etc/checkout`. `subPath` bind-mounts bypass `..data` symlinks and NEVER update!
7. **API watch pressure (`problem`):** A cluster with 5,000 Pods watches hundreds of Secrets/ConfigMaps continuously (`watches: 5000`), overloading `kube-apiserver`.
8. **Immutable & External Secrets (`solution`):** Mark prod configs **`immutable: true`** (stops kubelet watches, cuts apiserver load `watches: 200`, prevents accidental mutations—updates use versioned names) and sync cloud Vault/KMS credentials via **External Secrets Operator**.
9. **Git safety (`tradeoff`):** Never commit raw `Secret` YAML to Git; commit `ExternalSecret` references or encrypted manifests (`SealedSecrets`/`SOPS`) instead.
10. **Recap (`recap`):** Five takeaways + `next` callout to **Volumes, PersistentVolumes & CSI**.

### 14 · `volumes-pv-pvc` (10 steps)
1. **Container disk vanishes (`setup`):** `Billing` writes PDF invoices to `/tmp/invoices` inside the container writable layer. When the container crashes (`OOMKilled`), the new container starts empty (`dataLost: 'yes'`).
2. **emptyDir (`technique`):** Add an **`emptyDir`** volume: files survive a container restart inside the same Pod and share across containers, (`emptyDir: tmpfs` shares Pod RAM limits!), yet still disappear when the Pod is deleted or rescheduled (`dataLost: 'on Pod delete'`).
3. **PV & PVC (`solution`):** Request durable storage via a **`PersistentVolumeClaim`** (`PVC`, dev intent: `10Gi`, `ReadWriteOnce`) bound to a **`PersistentVolume`** (`PV`, cluster disk resource) (`bound: 'Bound'`, `dataLost: 'no'`).
4. **Manual PV backlog (`problem`):** Pre-provisioning static PVs by hand leaves PVCs stuck `Pending` whenever sizes or counts miss.
5. **StorageClass & CSI (`solution`):** Define a **`StorageClass`** (`fast-ssd`, CSI driver `ebs.csi.aws.com` / `pd.csi.storage.gke.io`). Creating a PVC dynamically provisions a cloud disk via **Container Storage Interface (CSI)** (`pvs: 1`).
6. **Zone deadlock (`problem`):** Under `volumeBindingMode: Immediate`, CSI creates the disk in `zone-a`, then `kube-scheduler` places the Pod in `zone-b` (which has free GPU/CPU). The Pod sticks `Pending` forever because block disks cannot cross zones (`zoneMismatch: 1`)!
7. **WaitForFirstConsumer (`solution`):** Switch the `StorageClass` to **`volumeBindingMode: WaitForFirstConsumer`**: CSI waits for `kube-scheduler` to pick a node (`zone-b`) FIRST, then provisions the disk in `zone-b` (`zoneMismatch: 0`).
8. **AccessModes & ReclaimPolicy (`technique`):** Contrast `ReadWriteOnce` (`RWO`, single-node block CSI), `ReadOnlyMany` (`ROX`), `ReadWriteMany` (`RWX`, shared NFS/EFS/Filestore), and `ReadWriteOncePod` (`RWOP`, strict single-Pod lock); explain `reclaimPolicy: Delete` vs **`Retain`** (protects prod data on accidental `kubectl delete pvc`).
9. **CSI trade-off (`tradeoff`):** Network block storage lets Pods migrate across nodes within a zone in seconds at the cost of network IOPS latency compared to local ephemeral NVMe.
10. **Recap (`recap`):** Five takeaways + `next` callout to **StatefulSets & Stable Identity**.

### 15 · `statefulsets` (10 steps)
1. **Deployment DB failure (`setup`):** Someone runs `Orders DB` as a 3-replica `Deployment` pointing at one `RWO` `PVC`. Two replicas cannot attach the disk on different nodes, and Pods get random names (`orders-db-7b9d`) (`splitRisk: 'high'`).
2. **StatefulSet (`solution`):** Move `Orders DB` to a **`StatefulSet`** (`apps/v1`): Pods receive deterministic ordinals (`orders-db-0`, `orders-db-1`, `orders-db-2`, `replicas: 3`).
3. **volumeClaimTemplates (`solution`):** Each ordinal gets its own private PVC (`data-orders-db-0`, `data-orders-db-1`, `data-orders-db-2`, `pvcs: 3`). When `orders-db-1` reschedules, it reattaches `data-orders-db-1`, never another replica’s disk!
4. **Headless DNS (`technique`):** Pair the StatefulSet with a **Headless Service** (`clusterIP: None`): CoreDNS gives every ordinal a stable hostname (`orders-db-0.orders-db.prod.svc.cluster.local`), letting replicas find the primary cleanly (`dnsNames: 3`).
5. **Ordered lifecycle (`technique`):** By default (`OrderedReady`), StatefulSet creates `0` → waits `Ready` → creates `1` → waits `Ready` → `2`, and scales down in reverse (`2 → 1 → 0`). Contrast with `podManagementPolicy: Parallel`.
6. **Node partition hazard (`problem`):** `node-2` (holding primary `orders-db-0`) loses network contact with the control plane (`NotReady`/`Unknown`). Should Kubernetes immediately spin up a second `orders-db-0` on `node-3`?
7. **No auto-delete (`insight`):** Reveal: Kubernetes **refuses** to delete a StatefulSet Pod on an unreachable node! If `orders-db-0` were still alive writing on `node-2`, starting another `orders-db-0` would corrupt data (**split-brain**, `splitRisk: 'prevented'`). Admin/Operator must confirm node death before force-deleting.
8. **Deleting StatefulSet keeps PVCs (`technique`):** Scaling down or deleting a StatefulSet intentionally keeps PVCs (`persistentVolumeClaimRetentionPolicy` defaults to `Retain`) so data survives accidental commands.
9. **StatefulSet is not an Operator (`tradeoff`):** StatefulSet gives stable identity and storage, NOT Postgres `PROMOTE` / replication / backup logic—that requires an Operator or managed DB.
10. **Recap (`recap`):** Five takeaways + `next` callout to **Volume Snapshots, Expansion & Stateful Trade-Offs**.

### 16 · `snapshots-stateful-ops` (10 steps)
1. **Disk fills (`setup`):** Harbor Shop’s `Orders DB` PVC (`data-orders-db-0`, `capacityGb: 100`) hits 95% full during holiday sales.
2. **Online expansion (`solution`):** Provided the `StorageClass` sets `allowVolumeExpansion: true`, edit the PVC `spec.resources.requests.storage: 200Gi`. CSI resizes the cloud volume and filesystem online (`capacityGb: 200`, `downtime: 0`).
3. **Cannot shrink (`problem`):** Ops later tries shrinking `200Gi → 100Gi` to cut cloud spend—Kubernetes rejects the patch! Filesystems/PVCs only expand; shrinking requires a new PVC and data copy.
4. **Bad migration (`problem`):** A buggy schema migration corrupts `orders` table rows; expanding the disk doesn’t undo bad SQL (`rpo: 60 min` on nightly dump).
5. **CSI VolumeSnapshot (`solution`):** Take periodic CSI **`VolumeSnapshot`**s (`snapshot.storage.k8s.io/v1`, `rpo: 5 min`) backed by a `VolumeSnapshotClass`, enabling instant clone PVCs (`dataSource`) for recovery or staging (`downtime: 4 min`).
6. **Crash consistency trap (`problem`):** Snapshotting an active PostgreSQL disk mid-write without flushing WAL/buffers risks an inconsistent backup or torn pages across multi-volume setups.
7. **Quiesced / WAL backups (`solution`):** Pair CSI snapshots with `CHECKPOINT` / continuous WAL archiving (`Barman` / `pgBackRest` to object storage) for true point-in-time recovery (`rpo: 0.5 min`).
8. **In-cluster vs Managed DB (`tradeoff`):** Side-by-side comparison: In-cluster Kubernetes DB (cloud portability, shared VPC/GitOps, high Day-2 `ops: 'high'`) vs Managed RDS/Cloud SQL (automated patching/HA/PITR, `ops: 'low'`).
9. **Local NVMe trade-off (`tradeoff`):** Ultra-low-latency local NVMe (`emptyDir`/local PV) lacks CSI snapshots and node portability—application replication must handle durability.
10. **Recap (`recap`):** Five takeaways + `next` callout to **Authentication & ServiceAccounts**.

### 17 · `serviceaccounts-authn` (10 steps)
1. **No user objects (`setup`):** Clarify how `kube-apiserver` handles identity: Kubernetes stores **no** human `User` objects in `etcd`! Humans arrive via client X.509 certificates or OIDC JWT tokens verified on each request (`keyless: 'OIDC'`).
2. **Workloads need API identity (`problem`):** Harbor Shop’s `Argo/Metrics` collector Pod needs to list Pods via `kube-apiserver`. Sharing an admin human kubeconfig inside a Pod leaks total cluster control (`blast: 'cluster'`).
3. **ServiceAccount (`solution`):** Create a namespaced **`ServiceAccount`** (`metrics-reader`, `tokens: 1`). Every namespace also starts with a `default` ServiceAccount.
4. **Legacy static secret tokens (`problem`):** Old Kubernetes (pre-v1.24) stored non-expiring ServiceAccount JWTs inside `Secret` objects; a stolen token worked forever (`ttlMin: 525600+`).
5. **Projected TokenRequest (`solution`):** Modern Kubernetes mounts short-lived, audience-bound, Pod-bound JWTs generated via the **`TokenRequest`** API (`projected` volume, default **`3600 s` / `60 min`**, auto-rotated by `kubelet`, `ttlMin: 60`).
6. **Automount exposure (`problem`):** `Checkout` never calls `kube-apiserver`, yet by default every Pod mounts the `default` ServiceAccount token at `/var/run/secrets/kubernetes.io/serviceaccount/token`—giving an SSRF/RCE exploit free API credentials (`blast: 'ns'`).
7. **Disable automount (`solution`):** Set `automountServiceAccountToken: false` on the `ServiceAccount` and/or Pod spec for apps that don’t call Kubernetes APIs (`tokens: 0`, `blast: 'none'`).
8. **Cloud Workload Identity (`technique`):** Show Pods exchanging their projected Kubernetes OIDC JWT (e.g., audience `sts.amazonaws.com` / `iam.googleapis.com`) for short-lived cloud IAM tokens—zero static AWS/GCP keys!
9. **Token audience check (`tradeoff`):** Always scope projected tokens with a specific `audience` (`sts.googleapis.com` vs `https://kubernetes.default.svc`) so a cloud token cannot replay against `kube-apiserver` and vice versa.
10. **Recap (`recap`):** Five takeaways + `next` callout to **RBAC: Roles, Bindings & Least Privilege**.

### 18 · `rbac` (10 steps)
1. **Authenticated != Authorized (`setup`):** After AuthN identifies `alice` or `sa:checkout`, `kube-apiserver` checks **RBAC** (`rbac.authorization.k8s.io/v1`). By default, a new identity has zero permissions (`verdict: '403 Forbidden'`, `verbs: 0`).
2. **Role + RoleBinding (`solution`):** Grant read-only Pod access in `prod` via a namespaced **`Role`** (`get`, `list`, `watch` on `pods`) + **`RoleBinding`** (`nsScope: 'prod'`, `verdict: '200 OK'`, `verbs: 3`).
3. **Cluster-wide blast (`problem`):** A dev asks to inspect `Node` metrics and `Namespace` lists; an admin carelessly grants `ClusterRole` `cluster-admin` via a `ClusterRoleBinding`, handing over full `etcd`/Secret keys (`secretRisk: 'all namespaces'`).
4. **ClusterRole scoped by RoleBinding (`solution`):** Explain the pro RBAC pattern: define one reusable **`ClusterRole`** (e.g. built-in `view` or `edit`), and bind it inside ONE namespace using a **`RoleBinding`** (`nsScope: 'staging'`, `secretRisk: 'none'`). Reserve `ClusterRoleBinding` strictly for cluster-wide resources (`nodes`, `pv`).
5. **Additive only (`insight`):** RBAC is strictly **additive**—there are NO `Deny` rules in Kubernetes RBAC! You cannot grant `*` and subtract `secrets`.
6. **Secret escalation trap (`problem`):** Granting `get`/`list` on `secrets` in a namespace lets any reader fetch legacy tokens or DB passwords; granting `pods/exec` lets a user step inside privileged Pods (`secretRisk: 'high'`).
7. **Wildcard & privilege escalation (`technique`):** Show how Kubernetes blocks privilege escalation automatically: a user cannot bind or create a Role with more permissions than they already hold unless granted explicit `bind` / `escalate` / `impersonate` verbs!
8. **Built-in roles (`technique`):** Contrast `cluster-admin` vs `admin` (namespace admin including RBAC) vs `edit` (workloads + Secrets, no RBAC edits) vs `view` (read-only, **omits Secrets** intentionally!).
9. **Audit & review (`tradeoff`):** Check permissions empirically with `kubectl auth can-i <verb> <resource> --as=...` rather than reading bindings by eye.
10. **Recap (`recap`):** Five takeaways + `next` callout to **SecurityContexts & Pod Security Admission**.

### 19 · `pod-security-contexts` (10 steps)
1. **Root in container (`setup`):** `Storefront` runs Node.js without a `USER` directive or `securityContext`. Inside the container, `id` reports `uid=0(root)` (`uid: 0`, `psa: 'privileged'`).
2. **Host breakout risk (`problem`):** Paired with default Linux capabilities (`NET_RAW`, `CHOWN`, `DAC_OVERRIDE`), writable root `/` and hostPath/privileged flags turn an app RCE into node compromise (`rwRoot: 'yes'`, `caps: 14`).
3. **Non-root & drop caps (`solution`):** Configure Pod & container **`securityContext`**: `runAsNonRoot: true`, `runAsUser: 1000`, `allowPrivilegeEscalation: false`, `capabilities: { drop: ['ALL'] }` (`uid: 1000`, `caps: 0`).
4. **Read-only rootfs (`technique`):** Add `readOnlyRootFilesystem: true` + an `emptyDir` mounted at `/tmp` for transient scratch files, plus `seccompProfile: { type: 'RuntimeDefault' }` (`rwRoot: 'no'`).
5. **One forgotten manifest (`problem`):** A new microservice ships without `securityContext`, slipping past code review back into `prod` (`uid: 0`, `caps: 14`).
6. **Pod Security Admission (`solution`):** Enable built-in **Pod Security Admission (PSA)** (replacing `PodSecurityPolicy` removed in v1.25) by labeling `prod` namespace `pod-security.kubernetes.io/enforce: restricted` (`psa: 'restricted'`).
7. **Three PSA levels (`technique`):** Compare `privileged` (unrestricted) → `baseline` (blocks `hostNetwork`, `hostPID`, `privileged: true`, hostPorts) → `restricted` (requires `runAsNonRoot`, `drop: ['ALL']`, `seccompProfile: RuntimeDefault`, forbids privilege escalation).
8. **Safe rollout with audit & warn (`solution`):** Before flipping `enforce: restricted` on live namespaces, set `pod-security.kubernetes.io/warn: restricted` and `audit: restricted` first so existing Deployments aren’t blocked mid-incident.
9. **Legacy system exceptions (`tradeoff`):** CNI and node-exporter `DaemonSet`s in `kube-system` legitimately require host namespaces/capabilities—keep `kube-system` at `privileged` while enforcing `restricted` on app namespaces.
10. **Recap (`recap`):** Five takeaways + `next` callout to **Admission Webhooks & ValidatingAdmissionPolicy**.

### 20 · `admission-policy` (10 steps)
1. **PSA stops at pod security (`setup`):** Harbor Shop enforces PSA `restricted`, yet a dev deploys an unapproved `latest` image tag from an external DockerHub repo without team owner labels (`blocked: 0`).
2. **API request pipeline (`technique`):** Trace `kube-apiserver`’s pipeline before writing to `etcd`: AuthN → RBAC AuthZ → **Mutating Admission** → Schema Validation → **Validating Admission** → `etcd`.
3. **Mutating vs Validating (`technique`):** Mutating admission rewrites objects (e.g. injecting default `ServiceAccount` or Istio sidecar); Validating admission approves or rejects (`403`/`422`) after all mutations finish (`mode: 'webhook'`).
4. **Dynamic Admission Webhooks (`solution`):** Deploy a webhook engine (`Kyverno` / `OPA Gatekeeper`) via `ValidatingWebhookConfiguration`: rejects `:latest` images (`blocked: 1`, `admMs: 35 ms`).
5. **Webhook deadlock (`problem`):** Webhook Pods crash or lose nodes while `failurePolicy: Fail` and a broad `namespaceSelector` include `kube-system`. Now `kube-apiserver` blocks `kube-system` from starting replacement webhook or CoreDNS Pods (**deadlock**! `outage: 'cluster frozen'`).
6. **Exclude kube-system & failPolicy (`solution`):** Always exclude `kube-system` via `namespaceSelector` on webhooks and understand `failurePolicy: Fail` vs `Ignore` (`outage: 'none'`).
7. **ValidatingAdmissionPolicy (`solution`):** Adopt Kubernetes’ built-in **`ValidatingAdmissionPolicy`** + `ValidatingAdmissionPolicyBinding` (`admissionregistration.k8s.io/v1`, GA in v1.30+): write **CEL** expressions (`!object.spec.containers.exists(c, c.image.endsWith(':latest'))`) evaluated **in-process** inside `kube-apiserver`!
8. **Zero external hop (`insight`):** In-process CEL cuts admission latency (`35 → 2 ms`), removes webhook TLS cert rotation, and can never suffer a webhook Pod crash (`mode: 'CEL GA'`, `admMs: 2 ms`).
9. **Complex external lookups (`tradeoff`):** CEL runs fast self-contained checks (image tags, labels, replica limits), whereas mutations or external signature/inventory lookups (`Cosign`, DB queries) still need mutating admission / `MutatingAdmissionPolicy` or external webhooks.
10. **Recap (`recap`):** Five takeaways + `next` callout to **How the Scheduler Picks a Node**.

### 21 · `scheduler-affinity` (10 steps)
1. **Pending Pod (`setup`):** Harbor Shop submits 3 `Checkout` Pods (`requests: 1 vCPU`). `kube-scheduler` holds them in its scheduling queue (`pending: 3`, `candidates: 4`).
2. **Filter phase (`technique`):** `kube-scheduler` runs **Filtering** plugins across all 4 nodes: `node-4` lacks 1 vCPU (`filtered out`), `node-3` is `NotReady` (`filtered out`) → `candidates: 2` (`node-1`, `node-2`).
3. **Score & Bind (`technique`):** **Scoring** plugins rank `node-1` and `node-2` (balancing resource utilization & image locality) and **Bind** sets `spec.nodeName` via `kube-apiserver` (`pending: 0`).
4. **nodeSelector (`solution`):** `Analytics` needs NVMe SSD disks on `disktype: ssd` nodes (`candidates: 1`). Set `nodeSelector: { disktype: ssd }`.
5. **Rigid nodeSelector (`problem`):** `nodeSelector` supports only exact key=value equality; Harbor Shop wants `zone-a OR zone-b` with a preference for `spot: false`.
6. **nodeAffinity (`solution`):** Introduce **`nodeAffinity`**: `requiredDuringSchedulingIgnoredDuringExecution` (hard filter: `zone in [zone-a, zone-b]`) + `preferredDuringSchedulingIgnoredDuringExecution` (soft score weight: `spot: false`). Note `IgnoredDuringExecution`: changing node labels later does NOT evict running Pods!
7. **Single-node SPOF (`problem`):** Scoring packs both `Checkout` replicas onto `node-1` because `node-1` already cached the image; when `node-1` reboots, all `Checkout` Pods drop (`zones: 1`)!
8. **podAffinity & podAntiAffinity (`solution`):** Add **`podAntiAffinity`** (`topologyKey: kubernetes.io/hostname`) so `Checkout` replicas avoid each other (`zones: 2`), and **`podAffinity`** to co-locate `Checkout` in the same zone as `Redis` cache.
9. **Scheduling scale cost (`tradeoff`):** Complex inter-pod affinity rules scan every running Pod across big clusters (`O(N×P)`), slowing `kube-scheduler`; prefer `topologySpreadConstraints` for multi-replica spreading.
10. **Recap (`recap`):** Five takeaways + `next` callout to **Taints, Topology Spread & Disruption Budgets**.

### 22 · `taints-topology-pdb` (10 steps)
1. **Expensive GPU hijacked (`setup`):** Harbor Shop adds an expensive GPU node (`node-gpu`). Because it has free CPU/RAM, regular `Storefront` Pods land on it (`intruders: 3`).
2. **Taints & Tolerations (`solution`):** Apply a **Taint** `gpu=true:NoSchedule` on `node-gpu`. Only `Analytics ML` Pods with a matching **Toleration** can schedule there (`intruders: 0`). Contrast `NoSchedule` (blocks new), `PreferNoSchedule` (soft), and `NoExecute` (evicts existing Pods unless tolerated with `tolerationSeconds`).
3. **Key asymmetry (`insight`):** A Toleration **permits** a Pod onto a tainted node—it does NOT attract it there! Combine Taints + `nodeAffinity` for dedicated exclusive nodes.
4. **Zone clustering & antiAffinity trap (`problem`):** Using hard `podAntiAffinity` (`topologyKey: topology.kubernetes.io/zone`) across 3 zones stops the 4th `Checkout` replica from scheduling at all (`Pending`!)!
5. **topologySpreadConstraints (`solution`):** Replace it with **`topologySpreadConstraints`** (`maxSkew: 1`, `topologyKey: topology.kubernetes.io/zone`, `whenUnsatisfiable: DoNotSchedule`): spreads `6` replicas as `2-2-2` across 3 zones (`maxSkew: 0`).
6. **Draining knocks out Checkout (`problem`):** During kernel patching, an engineer runs `kubectl drain` on `node-1` and `node-2` simultaneously, evicting all `Checkout` Pods at once (`minHealthy: 0`, `drainSafe: 'no'`).
7. **PodDisruptionBudget (`solution`):** Add a **`PodDisruptionBudget` (`PDB`, `policy/v1`)** (`minAvailable: 2` or `maxUnavailable: 1`): `kubectl drain` blocks node eviction until replacement Pods become `Ready` (`minHealthy: 2`, `drainSafe: 'yes'`).
8. **Voluntary vs involuntary (`insight`):** Clarify: a PDB protects ONLY against **voluntary** disruptions (`kubectl drain`, cluster autoscaler downscale, upgrades)—it CANNOT stop a hardware power loss or `OOMKill`!
9. **Deadlock PDB warning (`tradeoff`):** Setting `maxUnavailable: 0` or `minAvailable: 100%` blocks node drains indefinitely during security patching (`drainSafe: 'blocked'`).
10. **Recap (`recap`):** Five takeaways + `next` callout to **HPA, VPA & Event-Driven Scaling**.

### 23 · `autoscaling-hpa-vpa` (10 steps)
1. **Fixed replicas (`setup`):** `Checkout` runs with `replicas: 2` (`cpu: 500m` request). Traffic doubles from `400 → 800 req/s`; CPU climbs to `100%` (`cpuPct: 100%`, `pods: 2`, `state: 'saturated'`).
2. **Metrics Server + HPA (`solution`):** Deploy **`Metrics Server`** (`metrics.k8s.io/v1beta1`, polling `kubelet` CPU/RAM into memory) + **`HorizontalPodAutoscaler` (`autoscaling/v2`)** targeting `averageUtilization: 50%` (`minReplicas: 2`, `maxReplicas: 10`).
3. **HPA math (`technique`):** Show exact formula: `desiredReplicas = ceil[2 * (100 / 50)] = 4` (`pods: 4`, `cpuPct: 50%`, `state: 'scaled up'`). Note the **10% tolerance** deadband (`0.9–1.1` ratio triggers no churn).
4. **Flapping scale-down (`problem`):** When traffic dips for 20 seconds, an aggressive scale-down deletes Pods right before the next burst, causing repeated cold starts (`state: 'thrashing'`).
5. **Stabilization window (`solution`):** Explain `behavior.scaleDown.stabilizationWindowSeconds` (default **`300 s`** / `5 min`): HPA keeps the highest recommended replica count seen across the last 5 minutes before scaling down (`pods: 4 → 3` smoothly).
6. **Vertical Pod Autoscaler (`technique`):** For stateful/singleton workers that can’t scale horizontally, **`VPA`** tunes container `requests` up or down (`Off` advisory vs `InPlaceOrRecreate` applying v1.35 in-place resize!).
7. **HPA + VPA conflict (`problem`):** Running HPA and VPA both targeting **CPU** causes a tug-of-war: VPA shrinks `requests.cpu`, pushing utilization `%` up, making HPA add more Pods! Rule: never run both on CPU/memory together (use VPA only in `Off` mode or scale HPA on custom/queue metrics).
8. **Queue lag blind spot (`problem`):** `Fulfillment` workers sit at `10%` CPU waiting on `Orders` queue (`lag: 1200`), so CPU-based HPA never scales up (`pods: 1`)!
9. **KEDA event scaling (`solution`):** Add **`KEDA`** (`ScaledObject`) watching queue depth (`lag: 1200 → 0`), scaling `Fulfillment` `0 → 8` workers and back to `0` when idle (`pods: 8`).
10. **Recap (`recap`):** Five takeaways + `next` callout to **Cluster Autoscaler, Karpenter & Preemption**.

### 24 · `cluster-autoscaling` (10 steps)
1. **Cluster ceiling (`setup`):** Harbor Shop’s cluster has `3` worker nodes (`4 vCPU` each, `util: 85%`). HPA tries scaling `Checkout` from `4 → 10` Pods (`pending: 6`, `nodes: 3`).
2. **HPA hits a wall (`problem`):** All 3 nodes lack free CPU requests (`Insufficient cpu`). The 6 new `Checkout` Pods freeze in `Pending` (`util: 95%`, `pending: 6`).
3. **Cluster Autoscaler (`solution`):** **`Cluster Autoscaler`** watches unschedulable `Pending` Pods (NOT CPU %!), calls the cloud node-group API to add nodes (`nodes: 3 → 5`), and `kube-scheduler` binds the 6 Pods (`pending: 0`, `util: 72%`).
4. **Fixed node-group waste (`tradeoff`):** Traditional `Cluster Autoscaler` provisions from pre-defined, rigid instance groups (often oversizing an 8-vCPU VM for one tiny 0.5-vCPU Pod, plus ~10 min scale-down delay).
5. **Karpenter (`solution`):** Introduce **`Karpenter`** (node-group-less provisioning): inspects aggregate `Pending` Pod requests (`CPU`, `RAM`, `arch`, `zone`) and launches the exact best-fit VM SKU (`nodes: 5 → 4`, `util: 86%`), consolidating fragmented nodes later.
6. **Provisioning lag (`problem`):** Even fast VM boot takes `45–90 s`, and cloud account quotas or Spot capacity temporarily block new node creation (`pending: 4`).
7. **PriorityClass & Preemption (`solution`):** Assign `PriorityClass` (`scheduling.k8s.io/v1`): `checkout-critical` (`value: 100000`) vs `analytics-batch` (`value: 100`). `kube-scheduler` immediately **preempts** (evicts) `analytics-batch` Pods (`preempted: 2`) to land `Checkout` (`pending: 0`).
8. **Graceful preemption + PDB (`technique`):** Preemption respects `terminationGracePeriodSeconds` and best-effort `PDB` checks, though critical Pods still win over non-critical PDBs if necessary.
9. **Headroom pods (`tradeoff`):** To get sub-second failover before a node finishes booting, teams run low-priority **placeholder/pause Pods** that absorb preemption instantaneously when `Checkout` spikes.
10. **Recap (`recap`):** Five takeaways + `next` callout to **etcd, Raft Quorum & the API Server**.

### 25 · `etcd-apiserver` (10 steps)
1. **Single etcd SPOF (`setup`):** Harbor Shop’s early cluster runs `1` `etcd` node (`members: 1`, `quorum: 1`). All cluster state lives inside this single Raft key-value store fronted strictly by `kube-apiserver`.
2. **Lost state (`problem`):** That single `etcd` disk fails: the entire control plane freezes (`quorum: 0` of `1` — reads and writes stall).
3. **Odd quorum math (`solution`):** Move to **`3` `etcd` members** across 3 AZs (`members: 3`, `quorum: 2`). Losing 1 member leaves 2/3 majority alive (`quorum: '2/3 OK'`). Explain why **`4` members is worse than `3`**: quorum is `floor(4/2)+1 = 3`, so losing just 2 still breaks quorum while replicating to 4! Compare `5` members (`quorum: 3`, tolerates 2 failures).
4. **Optimistic concurrency (`technique`):** Two controllers edit `Checkout`’s Deployment concurrently. `kube-apiserver` checks `metadata.resourceVersion` against `etcd`’s MVCC revision; the second write receives **`409 Conflict`**, refreshes, and retries (`conflicts: 1`).
5. **List storms (`problem`):** 40 controllers and 500 `kubelet`s polling `GET /api/v1/pods` every 2 seconds hammer `etcd` (`etcdQps: 900`, latency climbs).
6. **Informer List+Watch cache (`solution`):** Controllers use client-go **Informers**: one initial `List` + long-lived **`Watch`** stream (with `Watch` bookmarks + in-memory cache inside `kube-apiserver`), slashing `etcd` reads (`etcdQps: 35`).
7. **Runaway client (`problem`):** A buggy script runs tight `kubectl get pods` loops or giant unpaged `List` calls, threatening to starve `kubelet` heartbeats (`etcdQps: 600`).
8. **API Priority & Fairness (`solution`):** **`API Priority and Fairness` (`APF`, `flowcontrol.apiserver.k8s.io/v1`)** classifies requests into isolated queues (`system`, `leader-election`, `workload-low`), preventing noisy scripts from starving cluster control traffic.
9. **Stateless apiserver scaling (`insight`):** `kube-apiserver` is stateless—scale it horizontally behind a load balancer while keeping `etcd` small (`3` or `5` fast NVMe SSD nodes).
10. **Recap (`recap`):** Five takeaways + `next` callout to **Controllers, Finalizers & Garbage Collection**.

### 26 · `reconciliation-controllers` (10 steps)
1. **Desired vs Observed (`setup`):** A controller constantly runs a three-step **Control Loop**: **Observe** actual state → **Diff** against desired `spec` → **Act** to close the gap (`drift: 0`).
2. **Edge-triggered script bug (`problem`):** An imperative webhook script fires only on `"Pod deleted"` events; a brief network drop loses the event, leaving `Checkout` permanently down by 1 Pod (`drift: 1`)!
3. **Level-triggered healing (`solution`):** Kubernetes controllers are **level-triggered**: on every resync or watch reconnect, the ReplicaSet controller observes `2 != 3` directly and heals the missing Pod regardless of missed past events (`drift: 0`).
4. **Orphaned Pods (`problem`):** Without ownership links, deleting a `Deployment` would leave orphan `ReplicaSet`s and `Pod`s running silently (`orphans: 4`).
5. **ownerReferences & GC (`solution`):** `Deployment` stamps `metadata.ownerReferences` on its `ReplicaSet`, which stamps its `Pod`s. The Garbage Collector cascades deletion automatically (`Background` default vs `Foreground` vs `Orphan`) (`orphans: 0`).
6. **Cloud leak on delete (`problem`):** Deleting a `LoadBalancer` Service removes the Kubernetes object immediately while leaving an orphaned $20/month cloud LB running forever!
7. **Finalizers (`solution`):** Controllers attach **`metadata.finalizers`** (`service.kubernetes.io/load-balancer-cleanup`, `finalizers: 1`). `kubectl delete` sets `deletionTimestamp` and moves the object to **`Terminating`** (`state: 'Terminating'`), waiting until the controller deletes the cloud LB and removes its finalizer (`finalizers: 0`).
8. **Stuck Terminating (`problem`):** Someone uninstalls an Ingress/Operator controller BEFORE deleting its custom resources. Objects wait forever in `Terminating` because nobody remains to remove the finalizer (`state: 'stuck'`).
9. **Manual cleanup caution (`tradeoff`):** Patching `finalizers: []` forcefully frees the etcd object at the risk of leaking the underlying cloud resource—always clean up external resources first!
10. **Recap (`recap`):** Five takeaways + `next` callout to **Custom Resources & the Operator Pattern**.

### 27 · `crds-operators` (10 steps)
1. **Vanilla limits (`setup`):** A `StatefulSet` keeps 3 `Orders DB` Pods and PVCs alive, yet cannot run `pg_basebackup`, switch primary roles, or apply minor Postgres upgrades cleanly (`manual: 4`).
2. **CRD (`solution`):** Register a **`CustomResourceDefinition` (`CRD`, `apiextensions.k8s.io/v1`)** teaching `kube-apiserver` a new resource kind: `PostgresCluster` (`crds: 1`, validated via OpenAPI v3 schema).
3. **CRD without controller (`problem`):** Creating a `PostgresCluster` YAML stores it in `etcd` and nothing else happens (`synced: 'no'`). A CRD is just an API noun!
4. **The Operator (`solution`):** Pair the CRD with a custom controller (**`Operator`**) watching `PostgresCluster`: it spawns the primary/replica `StatefulSet`s, Services, and backup `CronJob`s (`synced: 'yes'`, `manual: 0`).
5. **Spec vs /status (`technique`):** Show why CRDs enable the **`/status` subresource**: users and GitOps write `.spec` (`instances: 3, version: "17"`), while ONLY the Operator updates `.status` (`readyInstances: 3, primaryPod: orders-db-0`), avoiding `409` edit conflicts!
6. **Day-2 failover (`solution`):** Primary `orders-db-0` dies; the Operator promotes replica `orders-db-1`, updates the `orders-db-rw` Service selector, and repairs fencing (`failoverSec: 12`).
7. **Day-2 rolling upgrade (`technique`):** Updating `.spec.version` makes the Operator upgrade standbys first, switchover primary gracefully, then upgrade the old primary.
8. **Cluster-wide CRD risk (`tradeoff`):** CRDs are **cluster-scoped**! Two teams cannot install incompatible v1 vs v2 schemas of the same CRD in one cluster, and Operator bugs have cluster-wide impact.
9. **When an Operator is overkill (`tradeoff`):** Don’t write a custom Operator for simple stateless apps or tasks a `Helm` chart + `Deployment` handles cleanly.
10. **Recap (`recap`):** Five takeaways + `next` callout to **Helm, Kustomize & GitOps Controllers**.

### 28 · `packaging-gitops` (10 steps)
1. **Copy-paste YAML (`setup`):** Harbor Shop duplicates 12 YAML files across `dev`, `staging`, and `prod` folders (`dups: 36`). Changing a port edits 3 files by hand.
2. **Kustomize (`solution`):** Adopt **`Kustomize`** (`kubectl apply -k`, built into `kubectl`): one shared `base/` plus thin `overlays/dev` and `overlays/prod` patches (`dups: 2`). Template-free!
3. **Helm (`technique`):** Compare **`Helm`** for third-party / parameterized charts (`Chart.yaml`, Go templates, `values.yaml`, release tracking Secrets, `helm rollback`).
4. **Push CI dangers (`problem`):** GitHub Actions runs `kubectl apply` directly—requiring long-lived `cluster-admin` credentials outside the cluster (`ciCreds: 1`) and failing to detect when someone runs `kubectl edit` in prod (**drift**, `drift: 2`).
5. **Pull-based GitOps (`solution`):** Deploy **`Argo CD` / `Flux`** inside the cluster (`ciCreds: 0`). CI only builds images and opens a Git PR; the in-cluster controller pulls signed commits and syncs the cluster (`sync: 'Synced'`).
6. **Drift detection & self-heal (`solution`):** An engineer edits replicas manually during an incident (`drift: 1`). GitOps detects `Git != Cluster` (`OutOfSync`) and optionally **self-heals** back to Git (`drift: 0`, `sync: 'Synced'`).
7. **Secrets in Git trap (`problem`):** Never commit plaintext Kubernetes `Secret` manifests into GitOps repos! Pair GitOps with `ExternalSecret` / `SOPS` / `SealedSecrets`.
8. **Auto-prune warning (`tradeoff`):** Enabling automatic `prune` deletes live cluster resources if a folder is renamed in Git—protect critical databases with sync waves/prune-off annotations.
9. **Tool pairing (`insight`):** Show real-world combination: render a third-party `Helm` chart through `Kustomize` / `Argo CD` ApplicationSets without choosing only one.
10. **Recap (`recap`):** Five takeaways + `next` callout to **Logs, Prometheus Metrics & Pod Debugging**.

### 29 · `observability-debugging` (10 steps)
1. **Silent failure (`setup`):** Shoppers report checkout failures (`failing: 3`, `triageMin: 40`, `cause: 'unknown'`). Build a systematic Kubernetes triage path: Events → Pods → Logs → Endpoints.
2. **Pending triage (`technique`):** Step 1: Pod stuck `Pending` → `kubectl describe pod` reveals `Events`: `Insufficient memory` or `0/3 nodes match nodeAffinity` or unbound `PVC`.
3. **ImagePullBackOff (`technique`):** Step 2: `ImagePullBackOff` → check exact tag typo, private registry `imagePullSecrets`, or node IAM registry role.
4. **CrashLoopBackOff (`problem`):** `Checkout` shows `CrashLoopBackOff` (`failing: 2`). Checking `kubectl logs` only shows the new restarting container! Run `kubectl logs --previous` + `describe` `Last State`: reveals **`OOMKilled` (`exit code 137`)** vs `exit 1` app config panic (`cause: 'OOM 137'`).
5. **Missing EndpointSlice (`problem`):** All Pods are `Running`, yet `Storefront` gets `Connection refused`! `kubectl get endpointslices -l kubernetes.io/service-name=checkout` shows empty endpoints—either Service `selector` mistyped `app: checkuot` or `readinessProbe` is failing (`cause: 'empty slice'`).
6. **Distroless shell missing (`problem`):** `Checkout` runs a minimal `distroless` image with NO `sh`, `curl`, or `ss`, so `kubectl exec` fails (`cause: 'no shell'`).
7. **Ephemeral debug container (`solution`):** Run `kubectl debug -it checkout-xyz --image=busybox --target=checkout`: attaches an ephemeral debug container sharing `Checkout`’s process & network namespace without restarting or changing the image (`triageMin: 5`, `cause: 'found'`).
8. **Logs & Prometheus (`technique`):** Emit structured JSON to `stdout`/`stderr` (collected by node `DaemonSet` — never write inside container files!), and pair **Prometheus** scraping app `/metrics` + **`kube-state-metrics`** (Deployment/Pod state) + `cAdvisor` (`alerts: 1`).
9. **Probe noise vs real alerts (`tradeoff`):** Alert on SLO burn rate and `kube_pod_status_ready == 0` duration rather than single transient container restarts.
10. **Recap (`recap`):** Five takeaways + `next` callout to **Node Drains, Skew Policy & Zero-Downtime Upgrades**.

### 30 · `upgrades-maintenance` (10 steps)
1. **Aging cluster (`setup`):** Harbor Shop runs Kubernetes `1.34` (`cpVer: '1.34'`, `nodeVer: '1.34'`, `skew: 0`). Security patches require moving to `1.35`, and a node kernel upgrade is due.
2. **Wrong upgrade order (`problem`):** Someone upgrades worker `kubelet` to `1.35` BEFORE `kube-apiserver` (`1.34`). Node registration breaks! Rule: **`kubelet` must NEVER be newer than `kube-apiserver`**.
3. **Version Skew Policy (`solution`):** Upgrade control plane FIRST (`kube-apiserver` → `1.35` `cpVer: '1.35'`), remembering exact skew limits:
   - `kube-scheduler` / `kube-controller-manager`: `n` or `n-1` (`1.34` OK)
   - `kubelet`: `n` down to `n-3` (`1.32–1.35` OK, `skew: 1`)
   - `kubectl`: `n±1` (`1.34–1.36`)
4. **Deprecated API check (`problem`):** Upgrading past a major API removal (e.g., legacy `v1 Endpoints` warnings in v1.33+ or removed beta CRDs) breaks manifests or GitOps syncs if unchecked beforehand. Run schema/API deprecation scans (`kubent`/`pluto` + `apiserver_requested_deprecated_apis` metric) BEFORE upgrading!
5. **Naive VM shutdown (`problem`):** Rebooting `node-1` directly kills active `Checkout` connections mid-request (`dropped: 14%`).
6. **Cordon & Drain (`solution`):** Run `kubectl cordon node-1` (marks `SchedulingDisabled` / taint `unschedulable` so no new Pods land) followed by `kubectl drain node-1 --ignore-daemonsets --delete-emptydir-data` (`dropped: 0%`).
7. **Drain respects PDB (`technique`):** `drain` uses the Eviction API (unlike `kubectl delete pod`!), pausing cleanly whenever `Checkout`’s `PodDisruptionBudget` (`minAvailable: 2`) waits for replacements to become `Ready` on `node-2` (`nodeVer: '1.35'`, `skew: 0`).
8. **emptyDir warning (`tradeoff`):** Highlight `--delete-emptydir-data`: Pods using `emptyDir` scratch caches lose that data on drain, and stuck PDBs block `drain` indefinitely until fixed.
9. **In-place vs blue-green nodes (`tradeoff`):** Compare replacing node pools cleanly (surge new `1.35` nodes, drain old `1.34` nodes) vs upgrading OS/kubelet in-place.
10. **Recap (`recap`):** Five takeaways + `next` callout to **Multi-Tenancy, Resource Quotas & Cost Allocation**.

### 31 · `multi-tenancy-cost` (10 steps)
1. **Noisy neighbor (`setup`):** Harbor Shop shares one cluster across `team-checkout` and `team-analytics` namespaces. `team-analytics` deploys 40 unrequested batch Pods, consuming all node CPU/RAM (`reqCpu: 24`, `blocked: 0`, `wastePct: 10%`).
2. **ResourceQuota (`solution`):** Attach a **`ResourceQuota`** to `analytics` namespace (`requests.cpu: 8, limits.cpu: 12, persistentvolumeclaims: 5`). Excess Pods are rejected cleanly at admission (`blocked: 4`).
3. **Missing request rejection (`problem`):** Once a CPU/RAM `ResourceQuota` is active in a namespace, ANY Pod submitted without explicit `requests`/`limits` is **rejected** (`403 Forbidden`, `blocked: 2`)!
4. **LimitRange (`solution`):** Add a **`LimitRange`** in the namespace: automatically injects default `requests`/`limits` (e.g. `250m`/`500Mi`) on containers that omit them, and enforces per-container min/max bounds (`blocked: 0`).
5. **Request bloat = bill shock (`problem`):** Teams pad `requests.cpu: 2000m` “just to be safe” while actually using `200m` (`reqCpu: 24`, `usedCpu: 4`, `wastePct: 83%`). Cloud node bills track **requests** (reserved slots), NOT actual usage!
6. **Right-sizing & OpenCost (`solution`):** Measure `requests - usage` slack per namespace (`OpenCost` / `Kubecost`), use VPA recommendations (`Off` mode) + Karpenter consolidation to reclaim idle nodes (`reqCpu: 8`, `usedCpu: 4`, `wastePct: 50%`).
7. **Namespace isolation limits (`tradeoff`):** Pair `Namespace` + `RBAC` + `NetworkPolicy` + `PSA` + `ResourceQuota` for **soft multi-tenancy** (internal teams sharing one trusted org).
8. **Shared kernel boundary (`problem`):** Untrusted third-party tenant code still shares the Linux kernel, `kube-apiserver`, cluster-scoped CRDs, and `etcd`!
9. **Hard multi-tenancy (`solution`):** For hostile/regulated tenants, split into separate clusters (or `vcluster` control planes + sandboxed runtimes like Kata/gVisor).
10. **Recap (`recap`):** Five takeaways + `next` callout to **High Availability, Velero Backups & Multi-Cluster**.

### 32 · `ha-disaster-recovery` (10 steps)
1. **Single-zone fragility (`setup`):** Harbor Shop runs 3 control-plane replicas and 4 worker nodes, ALL placed in `zone-a` (`rpoMin: 60`, `rtoMin: 120`, `blast: 'zone = cluster'`).
2. **Multi-zone HA (`solution`):** Spread `etcd` (3 members), `kube-apiserver`, and worker nodes across `zone-a`, `zone-b`, and `zone-c`, paired with `topologySpreadConstraints` and PDBs. Zone-a loss leaves 2/3 etcd quorum and 2/3 app capacity serving (`rtoMin: 1`).
3. **False security of etcd snapshot (`problem`):** An operator accidentally deletes `prod` namespace (or runs `helm uninstall` wiping PVCs). An engineer restores an **`etcd` snapshot** (`etcdctl snapshot save`)—API manifests come back, yet `Orders DB` PVC data is GONE (`pvBacked: 'no'`, `rpoMin: 1440`)!
4. **Velero + CSI backups (`solution`):** Pair **`Velero`** (backing up Kubernetes API resources to object storage) with **`CSI VolumeSnapshot`s** (or `Barman` WAL logs), restoring both namespaces AND durable PV volumes (`pvBacked: 'yes'`, `rpoMin: 5`, `rtoMin: 15`).
5. **Control plane upgrade blast radius (`problem`):** Upgrading one shared cluster’s CNI or CRD version can still take down all environments inside that cluster simultaneously (`blast: '1 cluster'`).
6. **Multi-cluster active-passive (`solution`):** Run two smaller independent clusters (`eu-west-1` + `eu-central-1`) synced from one GitOps repo behind global DNS/anycast failover (`blast: '1 region'`, `rtoMin: 5`).
7. **Active-active state hurdle (`tradeoff`):** Stateless Pods run active-active trivially across clusters; stateful databases (`Orders DB`) still require multi-region replication and split-brain governance outside Kubernetes itself.
8. **Test restores (`insight`):** Unverified backups aren’t backups: rehearse restoring into a fresh cluster quarterly (`game days`) because `StorageClass` / UID mappings often shift!
9. **Complexity cost (`tradeoff`):** Two clusters double control-plane ops, cross-cluster ingress, and observability plumbing—only split clusters when blast-radius or residency requirements demand it.
10. **Recap (`recap`):** Five takeaways + `next` callout to **Design a Production SaaS Platform on Kubernetes**.

### 33 · `design-saas-platform` (10 steps)
1. **Bare cluster (`setup`):** Assemble Harbor Shop’s full stateless SaaS platform from scratch on Kubernetes 1.35+ (`avail: 99.0%`, `p99: 180 ms`, `zones: 1`, `gaps: 4`).
2. **Edge & Gateway API (`solution`):** Place **`Gateway` + `HTTPRoute`** (`gateway.networking.k8s.io/v1`) at the edge with TLS termination and 90/10 canary splits (`p99: 110 ms`, `gaps: 3`).
3. **Resilient stateless Deployments (`solution`):** Run `Storefront` and `Checkout` across 3 zones with `startupProbe` + `readinessProbe` + `livenessProbe`, `preStop: sleep 5`, `terminationGracePeriodSeconds: 30`, and native `envoy`/`otel` sidecar (`restartPolicy: Always`) (`p99: 45 ms`).
4. **Multi-zone spread & PDB (`solution`):** Add `topologySpreadConstraints` (`maxSkew: 1` per zone, `zones: 3`), `PodDisruptionBudget` (`maxUnavailable: 1`), and `EndpointSlice` discovery (`avail: 99.95%`).
5. **Dual-layer autoscaling (`solution`):** Wire `HPA` (`autoscaling/v2`, `300 s` scale-down stabilization) + `Karpenter` consolidating right-sized nodes + `Guaranteed`/`Burstable` resource requests (`p99: 38 ms`).
6. **Zero-trust network (`solution`):** Apply default-deny **`NetworkPolicy`** (keeping port 53 CoreDNS egress + explicit `Storefront → Checkout → Orders DB` ports) (`gaps: 2`).
7. **Identity & Admission guardrails (`solution`):** Disable unused `automountServiceAccountToken`, apply narrow `RoleBinding`s, enforce **`Pod Security Admission` `restricted`**, and block `:latest` tags via in-process CEL **`ValidatingAdmissionPolicy`** (`gaps: 0`).
8. **Immutable config (`solution`):** Mount `immutable: true` ConfigMaps and sync Vault/cloud KMS secrets via `ExternalSecret` + `etcd` encryption at rest.
9. **GitOps & observability (`technique`):** Manage every manifest declaratively with `Argo CD`/`Flux` + `Kustomize`, feeding `stdout` logs and Prometheus + `kube-state-metrics` alerts (`avail: 99.99%`).
10. **Recap (`recap`):** Five takeaways + `next` callout to **Design Stateful Data & Queue Workers on Kubernetes**.

### 34 · `design-stateful-data` (10 steps)
1. **Mixed workload needs (`setup`):** Harbor Shop’s transactional orders, async fulfillment queue, and nightly analytics shouldn’t share one `Deployment` pattern (`rpo: 600 s`, `lag: 800`, `savings: 0%`, `safe: 'no'`).
2. **Managed StorageClass (`solution`):** Define an SSD `StorageClass` with `volumeBindingMode: WaitForFirstConsumer`, `allowVolumeExpansion: true`, and `reclaimPolicy: Retain` so block disks match Pod zones and never auto-wipe.
3. **Orders DB via Operator (`solution`):** Deploy a Postgres Operator managing a 3-replica **`StatefulSet`** (`orders-db-0..2`) with dedicated `volumeClaimTemplates`, headless DNS, `Guaranteed` QoS, and anti-affinity across zones (`safe: 'yes'`).
4. **Point-in-time recovery (`solution`):** Pair scheduled CSI **`VolumeSnapshot`**s + continuous WAL archiving to object storage + `PDB` (`minAvailable: 2`), cutting database data-loss window (`rpo: 5 s`).
5. **External failover (`technique`):** Show primary `orders-db-0` failing: Operator promotes `orders-db-1`, updates `orders-db-rw` Service, and shields against split-brain while old node is unreachable.
6. **Event-driven Fulfillment (`solution`):** Deploy `Fulfillment` workers with **`KEDA`** `ScaledObject` scaling `0 → 12` replicas from queue depth rather than idle CPU (`lag: 800 → 15`).
7. **Graceful worker shutdown (`technique`):** Give `Fulfillment` workers `terminationGracePeriodSeconds: 120` so in-flight jobs finish before `SIGKILL` during scale-in.
8. **Spot Analytics CronJob (`solution`):** Run nightly `Analytics` as a **`CronJob`** (`concurrencyPolicy: Forbid`, `backoffLimit: 3`) targeting cheaper **Spot/preemptible** tainted nodes via tolerations (`savings: 65%`).
9. **Managed DB alternative (`tradeoff`):** Note clearly when swapping the in-cluster DB Operator for managed RDS/Cloud SQL via `PrivateLink`/PSC cuts Day-2 risk even further.
10. **Recap (`recap`):** Five takeaways + `next` callout to **When Not to Use Kubernetes**.

### 35 · `when-not-k8s` (10 steps)
1. **Overbuilt startup (`setup`):** A 3-person Harbor Shop prototype deploys a full HA Kubernetes cluster (`etcd`, `kube-apiserver`, CNI, CoreDNS, Metrics Server, Ingress/Gateway, cert-manager, External Secrets, Prometheus: `sysPods: 28`) just to serve `Storefront` and `Checkout` (`appPods: 2`, `opsHrs: 18 h`).
2. **Control-plane tax (`problem`):** Every 4 months Kubernetes ships a minor release; upgrading CNI, Gateway API CRDs, and kubelets consumes half the small team’s engineering week (`opsHrs: 18 h`).
3. **Hidden networking & RBAC friction (`problem`):** A missed `ndots: 5`, `NetworkPolicy` blocking DNS, or stuck finalizer costs hours to diagnose versus a single Compose/PaaS deploy.
4. **Single host: Docker Compose (`solution`):** For <10k daily users, internal tools, or MVPs, one VM running **`Docker Compose`** + systemd + Caddy serves `Storefront` + `Checkout` with zero control-plane pods (`sysPods: 0`, `opsHrs: 2 h`, `fit: 'Compose'`).
5. **Stateless elastic web: Cloud Run / PaaS (`solution`):** When scaling 0→N stateless HTTP containers matters without multi-container Pod sidecars or custom CNI policies, **Cloud Run / Fly / ECS** gives container elasticity with zero cluster upgrades (`sysPods: 0`, `opsHrs: 3 h`, `fit: 'PaaS'`).
6. **Databases almost always stay managed (`insight`):** Even teams happily running Kubernetes often keep PostgreSQL on managed Cloud SQL / RDS rather than babysitting `StatefulSet` split-brain and WAL restores.
7. **When Kubernetes DOES win (`insight`):** Show the inflection point: 15+ microservices across multiple autonomous teams, standardized self-service namespaces/RBAC/quotas, hybrid/multi-cloud portability, custom Operators, or GPU/batch + web mixed workloads (`appPods: 60`, `fit: 'Kubernetes'`).
8. **Managed K8s middle ground (`technique`):** When you do need Kubernetes, managed control planes (EKS/GKE/AKS, especially Autopilot) eliminate `etcd` and node OS patching while keeping the Kubernetes API (`opsHrs: 6 h`).
9. **Migration path (`technique`):** Start with container images + 12-factor env/health endpoints (`/healthz`, `/readyz`, `SIGTERM`): your app already runs on Compose, Cloud Run, and later Kubernetes unchanged!
10. **Recap (`recap`):** Five takeaways summarizing when simplicity beats orchestration and how to grow into Kubernetes only when its payoff exceeds its tax. (**No `next` callout** — final lesson of the subject.)
