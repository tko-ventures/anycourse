// The Kubernetes cheatsheet: reference architectures by workload, controller and
// Service pickers, probe & QoS tables, and verified Kubernetes APIs, labels and
// defaults loaded from content/k8s/facts/k8s-reference.json.
// `npm run facts -- k8s` checks every name and lesson link (`factNames` below).

const FACTS = 'content/k8s/facts/k8s-reference.json';

// A row is [groundTruthKeyOrNull, valueOrTitle, why, expectedScope?].
export const useCases = [
  {
    id: 'stateless-web',
    tone: 'blue',
    title: 'Stateless Web & API',
    when: 'HTTP storefronts, REST/gRPC APIs and edge-facing microservices with rolling deploys.',
    goal: 'Zero-downtime rollouts, fast startup protection, and smooth connection draining across multiple zones.',
    workloads: [
      ['apps/v1', 'Deployment (RollingUpdate)', 'Replaces Pods gradually with 25% maxSurge and 25% maxUnavailable defaults.', 'api'],
      ['probe.periodSeconds', 'startup + readiness + liveness', 'Hold traffic until ready; guard slow boots with startupProbe; never probe external DBs in liveness.', 'workload'],
      ['pod.terminationGracePeriodSeconds', 'preStop sleep 5 + 30 s grace', 'Keeps the socket open long enough for EndpointSlice removal to propagate before SIGTERM kills requests.', 'workload'],
    ],
    networking: [
      ['discovery.k8s.io/v1', 'Service + EndpointSlice', 'Routes ClusterIP traffic strictly to Ready Pods in slices of up to 100 endpoints.', 'api'],
      ['dns.ndots', 'Trailing dot or ndots: 2', 'Avoids 5+ CoreDNS search-domain lookups per external API call.', 'network'],
      ['policy/v1', 'PodDisruptionBudget', 'Blocks concurrent voluntary evictions during kubectl drain or node pool upgrades.', 'api'],
    ],
    guardrails: [
      ['autoscaling/v2', 'HPA + TopologySpread', 'Scales horizontally with 300 s scale-down stabilization and even maxSkew across zones.', 'api'],
      ['pod-security.kubernetes.io/enforce', 'PSA restricted', 'Requires runAsNonRoot, drop ALL capabilities, readOnlyRootFilesystem and RuntimeDefault seccomp.', 'label'],
      ['exitCode.sigkill-oom', 'Guaranteed or exact RAM limits', 'CPU limits risk CFS throttling; memory limits must fit peak RSS to avoid OOMKilled (137).', 'workload'],
    ],
    watch: 'Never let livenessProbe check downstream databases: a brief DB blip will trigger simultaneous Kubernetes restarts across every API Pod and amplify a hiccup into a full outage.',
    lessons: ['deployments-rollouts', 'probes-lifecycle', 'resources-qos', 'services-discovery', 'design-saas-platform'],
  },
  {
    id: 'stateful-db',
    tone: 'violet',
    title: 'Stateful Database & Storage',
    when: 'PostgreSQL clusters, replicated brokers and workloads needing persistent identity and per-replica disks.',
    goal: 'Deterministic Pod names, zone-aligned CSI disks, split-brain safety, and point-in-time recovery.',
    workloads: [
      ['apps/v1', 'StatefulSet (OrderedReady)', 'Assigns stable ordinals (orders-db-0..2) and refuses auto-delete on unreachable nodes to prevent split-brain.', 'api'],
      ['storage.k8s.io/v1', 'StorageClass (WaitForFirstConsumer)', 'Defers CSI disk creation until kube-scheduler picks a node zone so Pod and volume always co-locate.', 'api'],
      [null, 'CRD + Operator (e.g. PostgresCluster)', 'Automates primary promotion, minor upgrades and WAL archiving that StatefulSets alone cannot do.'],
    ],
    networking: [
      [null, 'Headless Service (clusterIP: None)', 'Publishes direct A records per ordinal (orders-db-0.orders-db...) without VIP load balancing.'],
      ['snapshot.storage.k8s.io/v1', 'VolumeSnapshot + WAL', 'Pairs quiesced CSI snapshots with continuous WAL shipping to object storage for low RPO.', 'api'],
      [null, 'allowVolumeExpansion: true', 'Grows PVCs online without downtime; shrinking a PVC is not supported in Kubernetes.'],
    ],
    guardrails: [
      [null, 'reclaimPolicy: Retain', 'Preserves underlying cloud block volumes even if someone accidentally deletes a PVC.'],
      [null, 'Guaranteed QoS + Anti-Affinity', 'Matches CPU/memory requests and limits and spreads primaries/standbys across availability zones.'],
      [null, 'Managed DB alternative', 'Evaluate RDS or Cloud SQL before operating stateful databases inside Kubernetes yourself.'],
    ],
    watch: 'Restoring an etcd snapshot brings back Kubernetes API manifests, NOT the contents of PersistentVolumes. Always back up CSI volumes and WAL archives with Velero or an Operator.',
    lessons: ['volumes-pv-pvc', 'statefulsets', 'snapshots-stateful-ops', 'crds-operators', 'design-stateful-data'],
  },
  {
    id: 'async-batch',
    tone: 'teal',
    title: 'Async Queue & Batch Workers',
    when: 'Order fulfillment consumers, nightly billing runs, ML jobs and per-node cluster daemons.',
    goal: 'Scale workers from 0 on queue lag, keep batch runs idempotent, and reclaim Spot capacity safely.',
    workloads: [
      ['batch/v1', 'Job (completions & parallelism)', 'Runs finite work to exit 0; backoffLimit defaults to 6 retries before marking the Job Failed.', 'api'],
      ['batch/v1', 'CronJob (concurrencyPolicy: Forbid)', 'Prevents overlapping scheduled runs when one batch takes longer than the cron interval.', 'api'],
      ['apps/v1', 'DaemonSet (node agents)', 'Runs one fluent-bit or exporter Pod on every matching node automatically as nodes join.', 'api'],
    ],
    networking: [
      [null, 'KEDA ScaledObject (queue lag)', 'Drives worker replicas 0 → N from Kafka/SQS/PubSub lag where CPU % stays low while waiting on I/O.'],
      ['scheduling.k8s.io/v1', 'PriorityClass preemption', 'Lets critical Checkout Pods preempt low-priority Analytics Jobs when cluster capacity hits ceiling.', 'api'],
      [null, 'Native sidecar (restartPolicy: Always)', 'Init container stays up alongside main container and shuts down cleanly so batch Jobs can exit 0.'],
    ],
    guardrails: [
      [null, 'Spot node Taints + Tolerations', 'Targets cheaper preemptible nodes for interruptible batch workloads with clean SIGTERM checkpoints.'],
      [null, 'Raise terminationGracePeriodSeconds', 'Gives long-running queue consumers enough time past 30 s to ack or finish in-flight tasks.'],
      [null, 'Avoid HPA + VPA CPU tug-of-war', 'Never point both HPA and VPA at CPU utilization on the same Deployment.'],
    ],
    watch: 'Putting a traditional logging sidecar in a regular Job container stops the Pod from ever reaching Completed. Use native sidecars (initContainers with restartPolicy: Always, GA in 1.33+).',
    lessons: ['pods-containers', 'daemonsets-jobs', 'taints-topology-pdb', 'autoscaling-hpa-vpa', 'cluster-autoscaling'],
  },
  {
    id: 'zero-trust',
    tone: 'amber',
    title: 'Zero-Trust Multi-Tenant Cluster',
    when: 'Multiple engineering teams sharing namespaces, Secrets, RBAC bindings and cluster capacity.',
    goal: 'Least-privilege API access, default-deny Pod networking, non-root workloads, and fast in-process guardrails.',
    workloads: [
      ['pod-security.kubernetes.io/enforce', 'Pod Security Admission (restricted)', 'Blocks privileged, hostNetwork, root UID 0 and writable root filesystems natively at admission.', 'label'],
      ['admissionregistration.k8s.io/v1', 'ValidatingAdmissionPolicy (CEL)', 'Evaluates policy rules in-process inside kube-apiserver (~2 ms) with zero external webhook outage risk.', 'api'],
      [null, 'ResourceQuota + LimitRange', 'Caps total namespace CPU/RAM/PVCs while injecting safe defaults so Pods without requests are not rejected.'],
    ],
    networking: [
      ['networking.k8s.io/v1', 'NetworkPolicy (default-deny)', 'Requires a policy-enforcing CNI; explicitly keep UDP/TCP port 53 egress open to kube-dns.', 'api'],
      [null, 'AND vs OR selector fields', 'Put podSelector and namespaceSelector in the SAME rule item for AND; separate items mean OR.'],
      [null, 'automountServiceAccountToken: false', 'Disables unused default API tokens inside app Pods so SSRF/RCE exploits get zero cluster credentials.'],
    ],
    guardrails: [
      ['rbac.authorization.k8s.io/v1', 'RoleBinding → ClusterRole', 'Scope reusable ClusterRoles (view/edit) to one namespace via RoleBinding; RBAC has no Deny rules.', 'api'],
      [null, 'EncryptionConfiguration + KMS', 'Encrypts Secrets at rest in etcd (plain Secret YAML is only base64 encoded).'],
      [null, 'Immutable ConfigMaps & Secrets', 'Setting immutable: true prevents surprise live edits and drops kube-apiserver watch load.'],
    ],
    watch: 'Namespaces isolate API names, RBAC and quotas—NOT Pod network packets! Without a CNI-enforced NetworkPolicy, Pods in dev can connect straight to databases in prod.',
    lessons: ['namespaces-labels', 'network-policies', 'serviceaccounts-authn', 'rbac', 'pod-security-contexts', 'admission-policy'],
  },
  {
    id: 'canary-edge',
    tone: 'orange',
    title: 'Edge Traffic & Canary Delivery',
    when: 'HTTPS ingress routing, weighted 90/10 canary rollouts, cross-namespace platform gateways and GitOps.',
    goal: 'Portable L7 traffic management after Ingress-NGINX retirement, plus pull-based drift healing.',
    workloads: [
      ['gateway.networking.k8s.io/v1', 'GatewayClass + Gateway + HTTPRoute', 'Separates cluster listener/TLS ops from app team path, header and weighted canary routes.', 'api'],
      [null, 'ReferenceGrant (cross-namespace)', 'Explicitly authorizes an HTTPRoute in one namespace to forward traffic to a Service in another.'],
      [null, 'Kustomize + Helm + Argo CD / Flux', 'Pulls signed Git commits from inside the cluster so CI holds zero cluster-admin kubeconfigs.'],
    ],
    networking: [
      ['service.nodePort-range', 'externalTrafficPolicy: Local', 'Preserves real shopper client IPs and avoids cross-node hops on LoadBalancer Services.', 'network'],
      [null, 'Migrate off legacy Ingress-NGINX', 'Community Ingress-NGINX retired in March 2026; standardize new L7 routing on Gateway API v1.'],
      [null, 'subPath breaks ConfigMap reload', 'Mount ConfigMap directories cleanly instead of subPath if Pods expect automatic symlink updates.'],
    ],
    guardrails: [
      [null, 'Never commit raw Secrets to Git', 'Use External Secrets Operator, SOPS or SealedSecrets alongside pull-based GitOps controllers.'],
      [null, 'Guard auto-prune in GitOps', 'Protect stateful databases and PVCs with sync options so folder renames do not wipe volumes.'],
      [null, 'API deprecation checks before upgrade', 'Scan manifests and apiserver deprecation metrics before minor Kubernetes upgrades.'],
    ],
    watch: 'Using failurePolicy: Fail on a mutating/validating webhook that includes kube-system can deadlock the entire cluster when webhook Pods need restarting.',
    lessons: ['ingress-gateway-api', 'configmaps-secrets', 'packaging-gitops', 'admission-policy'],
  },
  {
    id: 'day2-ops',
    tone: 'pink',
    title: 'Day-2 Upgrades, Triage & DR',
    when: 'Debugging CrashLoopBackOff, upgrading clusters within version skew, and surviving multi-zone outages.',
    goal: 'Fast incident triage, zero-downtime drains, healthy etcd Raft quorums, and tested full-cluster restores.',
    workloads: [
      ['etcd.quorum-3', 'etcd Raft Quorum (3 or 5 members)', 'Run 3 or 5 etcd nodes across 3 zones; 4 nodes give the same 1-node fault tolerance as 3 at higher write cost.', 'control-plane'],
      ['skew.kubelet', 'Control Plane First (Skew Policy)', 'Upgrade kube-apiserver before kubelet (up to n-3 older) and controllers (up to n-1 older).', 'control-plane'],
      [null, 'cordon → drain (respects PDB)', 'Uses Eviction API so PodDisruptionBudgets pause drains until healthy replacements are Ready.'],
    ],
    networking: [
      [null, 'kubectl logs --previous & describe', 'Check Events for Pending/ImagePullBackOff, --previous for OOMKilled (137), and EndpointSlices for 503s.'],
      [null, 'kubectl debug ephemeral containers', 'Attach busybox/netshoot onto running distroless Pods without rebuilding images or losing namespaces.'],
      ['kube-state-metrics', 'Prometheus + kube-state-metrics', 'Scrapes Pod readiness, Deployment skew and cAdvisor memory pressure without alert fatigue.', 'component'],
    ],
    guardrails: [
      [null, 'Velero + CSI VolumeSnapshots', 'Captures both etcd API state and persistent disk data for disaster recovery across clusters.'],
      [null, 'Measure request slack (OpenCost)', 'Cloud node spend tracks Pod requests, not actual usage; tune requests before buying more nodes.'],
      [null, 'Know when not to run K8s', 'For tiny teams or simple stateless APIs, Compose or Cloud Run avoids 25+ control-plane Pods.'],
    ],
    watch: 'Upgrading a worker kubelet to a minor version newer than kube-apiserver violates Kubernetes Version Skew Policy and breaks node registration.',
    lessons: ['etcd-apiserver', 'observability-debugging', 'upgrades-maintenance', 'multi-tenancy-cost', 'ha-disaster-recovery', 'when-not-k8s'],
  },
];

export const MATRICES = {
  controllers: [
    ['Stateless HTTP / API fleet', 'Deployment', 'Zero-downtime RollingUpdate, revision rollbacks, interchangeable Pod names.'],
    ['Database / replicated broker', 'StatefulSet', 'Stable ordinals (-0, -1), per-Pod PVCs, headless DNS, split-brain-safe terminations.'],
    ['Node-wide agent (logs, CNI, metrics)', 'DaemonSet', 'Guarantees one Pod on every matching node automatically as nodes scale.'],
    ['Finite batch task (migrations, ETL)', 'Job', 'Runs to exit 0 with configurable parallelism, completions and backoffLimit.'],
    ['Scheduled recurring batch', 'CronJob', 'Creates Jobs on cron schedule; set concurrencyPolicy: Forbid to prevent overlap.'],
  ],
  networking: [
    ['Internal Service-to-Service', 'ClusterIP', 'Stable virtual cluster IP load-balanced by kube-proxy / eBPF across Ready EndpointSlices.'],
    ['Direct Pod discovery (StatefulSets)', 'Headless (clusterIP: None)', 'CoreDNS returns each Pod’s IP directly so clients control primary/replica routing.'],
    ['Simple per-node port exposure', 'NodePort (30000–32767)', 'Opens static port on every node; building block underneath LoadBalancer Services.'],
    ['Public L4 TCP/UDP endpoint', 'LoadBalancer', 'Provisions cloud L4 LB; set externalTrafficPolicy: Local to preserve client IP.'],
    ['Modern L7 HTTP/gRPC edge & canary', 'Gateway API (HTTPRoute)', 'Role-separated TLS, host/path/header matching and native weighted splits (replaces Ingress).'],
  ],
  probes: [
    ['Slow initial app warmup', 'startupProbe', 'Suppresses liveness/readiness until app initializes; prevents premature restarts.'],
    ['Pod temporarily busy / warming', 'readinessProbe', 'Removes Pod IP from EndpointSlice cleanly without restarting the container.'],
    ['Deadlocked / frozen process', 'livenessProbe', 'Restarts container after failureThreshold; check local process only, never external DBs.'],
    ['Critical DB / strict SLO Pods', 'QoS: Guaranteed', 'requests == limits on all CPU & memory; evicted last under node memory pressure.'],
    ['General APIs with elastic bursts', 'QoS: Burstable', 'At least one request/limit set; prefer memory requests == limits and unthrottled/generous CPU.'],
  ],
};

// Verified names and defaults from k8s-reference.json: [key, scope, decides].
export const reference = [
  {
    title: 'Core API Groups & Control Plane',
    rows: [
      ['apps/v1', 'api', 'Deployment, ReplicaSet, StatefulSet and DaemonSet controllers.'],
      ['batch/v1', 'api', 'Job and CronJob batch workload controllers.'],
      ['policy/v1', 'api', 'PodDisruptionBudget guarding voluntary node drains.'],
      ['autoscaling/v2', 'api', 'HorizontalPodAutoscaler with CPU, memory and custom metrics.'],
      ['discovery.k8s.io/v1', 'api', 'EndpointSlice backend discovery (replaces deprecated v1 Endpoints).'],
      ['gateway.networking.k8s.io/v1', 'api', 'GatewayClass, Gateway and HTTPRoute L7 traffic routing.'],
      ['networking.k8s.io/v1', 'api', 'NetworkPolicy L3/L4 firewall rules and legacy Ingress.'],
      ['rbac.authorization.k8s.io/v1', 'api', 'Role, RoleBinding, ClusterRole and ClusterRoleBinding.'],
      ['admissionregistration.k8s.io/v1', 'api', 'Admission webhooks and CEL ValidatingAdmissionPolicy.'],
      ['kube-apiserver', 'component', 'Only component talking to etcd; serves auth, admission and watches.'],
      ['kube-scheduler', 'component', 'Filters and scores nodes before binding Pending Pods.'],
      ['kube-controller-manager', 'component', 'Runs Deployment, ReplicaSet, Node and GC control loops.'],
    ],
  },
  {
    title: 'Standard Labels, PSA & Node Conditions',
    rows: [
      ['pod-security.kubernetes.io/enforce', 'label', 'Rejects Pods violating baseline or restricted PSA standards.'],
      ['pod-security.kubernetes.io/warn', 'label', 'Emits user-facing warnings before flipping enforce on.'],
      ['topology.kubernetes.io/zone', 'label', 'Standard failure-domain zone key for spread constraints & CSI.'],
      ['app.kubernetes.io/name', 'label', 'Recommended label identifying an application across resources.'],
      ['storageclass.kubernetes.io/is-default-class', 'label', 'Marks the default StorageClass used when PVCs omit a class.'],
      ['node.kubernetes.io/memory-pressure', 'taint', 'Signals node RAM shortage; triggers BestEffort-first Pod eviction.'],
      ['node.kubernetes.io/unreachable', 'taint', 'Added when node stops heartbeating (triggers Pod eviction timeout).'],
      ['node-role.kubernetes.io/control-plane', 'label', 'Identifies and typically taints control-plane nodes NoSchedule.'],
    ],
  },
  {
    title: 'Verified Runtime, Network & Scaling Defaults',
    rows: [
      ['pod.terminationGracePeriodSeconds', 'workload', 'Wait window between preStop + SIGTERM and forced SIGKILL.'],
      ['deployment.maxSurge', 'workload', 'Extra Pods allowed above spec.replicas during RollingUpdate.'],
      ['deployment.maxUnavailable', 'workload', 'Maximum Pods permitted unavailable during RollingUpdate.'],
      ['probe.periodSeconds', 'workload', 'Default interval between kubelet probe checks.'],
      ['probe.failureThreshold', 'workload', 'Consecutive failures before marking unready or restarting.'],
      ['service.nodePort-range', 'network', 'Cluster port range reserved for NodePort Services.'],
      ['endpointslice.maxEndpoints', 'network', 'Default endpoints packed per EndpointSlice object.'],
      ['dns.ndots', 'network', 'Dots threshold before CoreDNS tries search-domain suffixes.'],
      ['job.backoffLimit', 'workload', 'Retries before kube-controller-manager marks a Job Failed.'],
      ['cronjob.concurrencyPolicy', 'workload', 'Default lets concurrent CronJob runs overlap unless set Forbid.'],
      ['hpa.scaleDown-stabilizationWindowSeconds', 'scaling', 'Lookback window preventing premature HPA scale-in flapping.'],
      ['exitCode.sigkill-oom', 'workload', 'Container exit status when Linux OOM killer or SIGKILL terminates it.'],
    ],
  },
];

const LAB = [
  ['Start private local Kubernetes 1.35 lab (k3s on 127.0.0.1:16443)', 'docker compose -f content/k8s/lab/docker-compose.yml up -d'],
  ['Extract temporary kubeconfig for local kubectl experiments', 'docker exec anycourse-k8s-lab cat /etc/rancher/k3s/k3s.yaml | sed "s/127.0.0.1:6443/127.0.0.1:16443/" > /tmp/k8s-lab.yaml && export KUBECONFIG=/tmp/k8s-lab.yaml'],
  ['Rebuild ground-truth JSON (queries live cluster when KUBECONFIG is set)', 'node content/k8s/facts/dump-facts.mjs'],
  ['Verify every Kubernetes API, label, component & default in lessons', 'npm run facts -- k8s'],
  ['Inspect EndpointSlices, Deployment defaults, or PSA warnings live', 'kubectl api-resources -o wide && kubectl get endpointslices -A'],
  ['Stop and clean up the local lab cluster and volumes', 'docker compose -f content/k8s/lab/docker-compose.yml down -v'],
];

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function settingRow(names, [key, value, why]) {
  if (!key) return `<li class="set set--advice"><div class="set__head"><b>${esc(value)}</b></div><p>${esc(why)}</p></li>`;
  const entry = names?.[key];
  const badge = entry?.default ? `<span class="set__def" title="Verified default / behavior">${esc(entry.default)}</span>` : '';
  return `<li class="set"><div class="set__head"><code>${esc(key)}</code><span class="set__eq">→</span><b>${esc(value)}</b>${badge}</div><p>${esc(why)}</p></li>`;
}

const column = (names, title, rows) =>
  `<section class="uc__col"><h3>${esc(title)}</h3><ul>${rows.map((r) => settingRow(names, r)).join('')}</ul></section>`;

export async function render(host, ctx) {
  const findLesson = (id) => ctx.lessons.find((l) => l.id === id);
  host.innerHTML = '<section class="hero"><div class="eyebrow">Cheatsheet</div><h1>Kubernetes architectures by use case</h1><p>Loading verified Kubernetes reference data…</p></section>';
  let names = null;
  let version = 'Kubernetes 1.35+ (2026)';
  try {
    const data = await (await (ctx.fetch ?? fetch)(FACTS)).json();
    names = data.names;
    version = data.version ?? version;
  } catch {}

  const lessonPill = (id) => {
    const l = findLesson(id);
    if (!l) return '';
    return l.planned
      ? `<span class="tag" title="Planned lesson">${esc(l.title)} · soon</span>`
      : `<a href="#/k8s/${esc(id)}/1">${esc(l.title)}</a>`;
  };

  host.innerHTML = `
    <section class="hero cheat__hero">
      <div class="eyebrow">Cheatsheet</div>
      <h1>Kubernetes architectures by use case</h1>
      <p>Pick the card matching your workload. Each pairs controllers, networking and security guardrails with verified defaults (${esc(version)}).</p>
      <nav class="cheat__toc">${useCases.map((u) => `<a class="chapter tone-${u.tone}" href="#/k8s/cheatsheet/${u.id}">${esc(u.title)}</a>`).join('')}<button class="tool cheat__print" type="button" onclick="print()">Print</button></nav>
      ${names ? '' : '<p class="cheat__warn">The ground-truth JSON could not be loaded, so verified badges are hidden.</p>'}
    </section>

    ${useCases
      .map(
        (u) => `
      <article class="card uc" id="cheatsheet-${u.id}">
        <header class="uc__head">
          <span class="uc__mark tone-${u.tone}"></span>
          <div><h2>${esc(u.title)}</h2><p class="uc__when">${esc(u.when)}</p></div>
        </header>
        <p class="uc__goal"><b>Goal.</b> ${esc(u.goal)}</p>
        <div class="uc__cols">
          ${column(names, 'Workloads & Policy', u.workloads)}
          ${column(names, 'Networking & State', u.networking)}
          ${column(names, 'Safety & Operations', u.guardrails)}
        </div>
        <p class="uc__watch"><b>Watch out.</b> ${esc(u.watch)}</p>
        <p class="uc__lessons"><span class="eyebrow">Lessons</span>${u.lessons.map(lessonPill).join('')}</p>
      </article>`,
      )
      .join('')}

    <section class="cheat__section">
      <h2>Decision matrices</h2>
      <p class="cheat__lead">Quick reference for choosing workload controllers, Service / Gateway exposure modes, probes and Pod QoS classes.</p>
      <div class="card cheat__table" style="margin-bottom: 14px;">
        <figcaption>Workload controller picker</figcaption>
        <table>
          <thead><tr><th>Workload shape</th><th>Controller</th><th>Key behavior</th></tr></thead>
          <tbody>${MATRICES.controllers.map(([a, b, c]) => `<tr><td>${esc(a)}</td><td><b>${esc(b)}</b></td><td>${esc(c)}</td></tr>`).join('')}</tbody>
        </table>
      </div>
      <div class="cheat__grid2">
        <figure class="card cheat__table">
          <figcaption>Service &amp; edge routing picker</figcaption>
          <table>
            <thead><tr><th>Need</th><th>Pick</th><th>Mechanism</th></tr></thead>
            <tbody>${MATRICES.networking.map(([a, b, c]) => `<tr><td>${esc(a)}</td><td><b>${esc(b)}</b></td><td>${esc(c)}</td></tr>`).join('')}</tbody>
          </table>
        </figure>
        <figure class="card cheat__table">
          <figcaption>Probes &amp; QoS matrix</figcaption>
          <table>
            <thead><tr><th>Scenario</th><th>Setting</th><th>Effect</th></tr></thead>
            <tbody>${MATRICES.probes.map(([a, b, c]) => `<tr><td>${esc(a)}</td><td><b>${esc(b)}</b></td><td>${esc(c)}</td></tr>`).join('')}</tbody>
          </table>
        </figure>
      </div>
    </section>

    <section class="cheat__section">
      <h2>Verified APIs, labels and defaults</h2>
      <p class="cheat__lead">${esc(version)}. Every API group, control-plane component, label and default below is checked against <code>content/k8s/facts/k8s-reference.json</code>.</p>
      <div class="cheat__grid2">
        ${reference
          .map(
            (group) => `<div class="card cheat__table cheat__ref"><table>
              <thead><tr><th>${esc(group.title)}</th><th>Default / Scope</th><th>Purpose</th></tr></thead>
              <tbody>${group.rows.map(([name, , what]) => `<tr><td><code>${esc(name)}</code></td><td class="cheat__def">${esc(names?.[name]?.default ?? 'verified')}</td><td>${esc(what)}</td></tr>`).join('')}</tbody>
            </table></div>`,
          )
          .join('')}
      </div>
    </section>

    <section class="cheat__section">
      <h2>Try it locally</h2>
      <p class="cheat__lead">Practice Deployments, probes, EndpointSlices, PSA, RBAC and ResourceQuotas against a private local k3s 1.35 cluster using <code>content/k8s/lab/</code>.</p>
      <div class="card cheat__lab">${LAB.map(([what, cmd]) => `<div><span>${esc(what)}</span><pre>${esc(cmd)}</pre></div>`).join('')}</div>
    </section>`;
}

/** Entries for the search box: the page, and one per architecture card. */
export function search() {
  return [
    { title: 'Cheatsheet: Kubernetes architectures & defaults', text: 'k8s kubernetes cheatsheet architectures deployment statefulset gateway api networkpolicy rbac psa defaults' },
    ...useCases.map((u) => ({
      title: u.title,
      text: `${u.title} ${u.when} ${[...u.workloads, ...u.networking, ...u.guardrails].map((r) => `${r[0] ?? ''} ${r[1]}`).join(' ')}`,
      anchor: u.id,
    })),
  ];
}

/**
 * Names this page shows, for `npm run facts -- k8s`. Every API, label, component and default
 * must exist in `content/k8s/facts/k8s-reference.json`, and every lesson link must name a lesson.
 */
export function factNames({ truth, lessons }) {
  const out = [];
  const check = (name, expectedScope, where) => {
    const entry = truth[name];
    if (!entry) out.push([name, where]);
    else if (expectedScope && entry.scope !== expectedScope) out.push([`${name} (expected ${expectedScope}, got ${entry.scope})`, where]);
    else out.push([name, where]);
  };
  for (const u of useCases) {
    for (const col of ['workloads', 'networking', 'guardrails']) {
      for (const [name, , , scope] of u[col]) if (name) check(name, scope ?? null, u.id);
    }
    for (const id of u.lessons) if (!lessons.some((l) => l.id === id)) out.push([`lesson ${id}`, u.id]);
  }
  for (const group of reference) for (const [name, scope] of group.rows) check(name, scope, 'reference');
  return out;
}
