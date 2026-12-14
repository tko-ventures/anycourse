// Kubernetes, from hand-run containers and control-plane loops to whole systems:
// 9 modules, 35 lessons + Cheatsheet + Ground Truth + Lab (Kubernetes 1.35+).
// Everything about the subject lives in this folder: lessons/<id>.js, pages/*.js,
// facts/*, and lab/*.

export const meta = {
  id: 'k8s', // the folder's name and the URL (#/k8s); keep it stable once published (it keys saved progress)
  title: 'Kubernetes',
  level: 'beginner', // where the subject starts: beginner, intermediate or advanced
  tone: 'blue',
  blurb: 'Pods, Deployments and probes; Services, Gateway API and NetworkPolicies; ConfigMaps, CSI storage and StatefulSets; RBAC, Pod Security, autoscaling, etcd, Operators and running Kubernetes 1.35+ in production, and when not to.',
  logo: `<svg class="logo" width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
  <circle cx="16" cy="16" r="8.5" fill="var(--blue-f)" stroke="currentColor" stroke-width="1.8"/>
  <path d="M16 13V3.5M18.3 14.1l7.5-5.9M18.9 16.7l9.3 2.1M17.3 18.7l4.1 8.6M14.7 18.7l-4.1 8.6M13.1 16.7l-9.3 2.1M13.7 14.1L6.2 8.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
  <circle cx="16" cy="16" r="3.2" fill="var(--accent)" stroke="currentColor" stroke-width="1.4"/>
  <circle cx="16" cy="3.5" r="1.4" fill="var(--green-s)"/>
</svg>`,
  sources: [
    {
      title: 'Kubernetes 1.35+ Documentation & OpenAPI Schemas',
      detail: 'API groups, control-plane components, and defaults verified via kubectl and a k3s v1.35 lab',
      url: 'https://kubernetes.io/docs/',
    },
  ],
};

// Modules, in the order a learner should take them. Lesson, module and page ids are
// unique within this subject (they are URLs: #/k8s/<lesson>/<step>, #/k8s/<page>).
export const modules = [
  {
    id: 'foundations',
    title: 'Foundations',
    tone: 'slate',
    blurb: 'Why orchestrators exist, how the control plane reconciles desired state, and the core Pod and Namespace primitives.',
    lessons: [
      { id: 'why-k8s', title: 'Why Kubernetes Exists' },
      { id: 'cluster-architecture', title: 'Control Plane, Nodes & Desired State' },
      { id: 'pods-containers', title: 'Pods, Containers & Sidecars' },
      { id: 'namespaces-labels', title: 'Namespaces, Labels & Selectors' },
    ],
  },
  {
    id: 'workloads',
    title: 'Workloads & Lifecycle',
    tone: 'orange',
    blurb: 'Rolling out stateless services without dropped requests, running node daemons and batch jobs, and sizing CPU and memory.',
    lessons: [
      { id: 'deployments-rollouts', title: 'ReplicaSets, Deployments & Rollouts' },
      { id: 'probes-lifecycle', title: 'Probes & Graceful Shutdown' },
      { id: 'daemonsets-jobs', title: 'DaemonSets, Jobs & CronJobs' },
      { id: 'resources-qos', title: 'Requests, Limits & Pod QoS' },
    ],
  },
  {
    id: 'networking',
    title: 'Networking & Traffic',
    tone: 'blue',
    blurb: 'How Pods get flat routable IPs, find each other through Services and CoreDNS, accept edge traffic via Gateway API, and lock down east-west flows.',
    lessons: [
      { id: 'pod-networking-cni', title: 'Pod Networking, CNI & CoreDNS' },
      { id: 'services-discovery', title: 'Services, EndpointSlices & kube-proxy' },
      { id: 'ingress-gateway-api', title: 'Ingress & the Gateway API' },
      { id: 'network-policies', title: 'NetworkPolicies & Zero-Trust Traffic' },
    ],
  },
  {
    id: 'storage',
    title: 'Configuration & Storage',
    tone: 'violet',
    blurb: 'Injecting config and secrets safely, provisioning durable CSI block and file volumes, and running stateful workloads with stable identity.',
    lessons: [
      { id: 'configmaps-secrets', title: 'ConfigMaps, Secrets & Env Injection' },
      { id: 'volumes-pv-pvc', title: 'Volumes, PersistentVolumes & CSI' },
      { id: 'statefulsets', title: 'StatefulSets & Stable Identity' },
      { id: 'snapshots-stateful-ops', title: 'Volume Snapshots, Expansion & Stateful Trade-Offs' },
    ],
  },
  {
    id: 'security',
    title: 'Security & Access Control',
    tone: 'amber',
    blurb: 'How users and Pods authenticate, how RBAC authorizes API calls, how containers drop root privileges, and how admission policies block bad YAML.',
    lessons: [
      { id: 'serviceaccounts-authn', title: 'Authentication & ServiceAccounts' },
      { id: 'rbac', title: 'RBAC: Roles, Bindings & Least Privilege' },
      { id: 'pod-security-contexts', title: 'SecurityContexts & Pod Security Admission' },
      { id: 'admission-policy', title: 'Admission Webhooks & ValidatingAdmissionPolicy' },
    ],
  },
  {
    id: 'scheduling',
    title: 'Scheduling & Autoscaling',
    tone: 'green',
    blurb: 'Placing Pods across nodes and zones, surviving voluntary node drains, and scaling workloads and worker pools automatically.',
    lessons: [
      { id: 'scheduler-affinity', title: 'How the Scheduler Picks a Node' },
      { id: 'taints-topology-pdb', title: 'Taints, Topology Spread & Disruption Budgets' },
      { id: 'autoscaling-hpa-vpa', title: 'HPA, VPA & Event-Driven Scaling' },
      { id: 'cluster-autoscaling', title: 'Cluster Autoscaler, Karpenter & Preemption' },
    ],
  },
  {
    id: 'ecosystem',
    title: 'Control Plane & Ecosystem',
    tone: 'teal',
    blurb: 'Inside etcd quorum and watch caches, level-triggered controllers and finalizers, Custom Resources and Operators, and GitOps delivery.',
    lessons: [
      { id: 'etcd-apiserver', title: 'etcd, Raft Quorum & the API Server' },
      { id: 'reconciliation-controllers', title: 'Controllers, Finalizers & Garbage Collection' },
      { id: 'crds-operators', title: 'Custom Resources & the Operator Pattern' },
      { id: 'packaging-gitops', title: 'Helm, Kustomize & GitOps Controllers' },
    ],
  },
  {
    id: 'operations',
    title: 'Operating Kubernetes',
    tone: 'pink',
    blurb: 'Debugging crashing Pods, upgrading clusters within version skew, isolating multi-team namespaces, and recovering from disasters.',
    lessons: [
      { id: 'observability-debugging', title: 'Logs, Prometheus Metrics & Pod Debugging' },
      { id: 'upgrades-maintenance', title: 'Node Drains, Skew Policy & Zero-Downtime Upgrades' },
      { id: 'multi-tenancy-cost', title: 'Multi-Tenancy, Resource Quotas & Cost Allocation' },
      { id: 'ha-disaster-recovery', title: 'High Availability, Velero Backups & Multi-Cluster' },
    ],
  },
  {
    id: 'systems',
    title: 'Whole Systems',
    tone: 'red',
    blurb: 'Everything together: two production architectures end to end, and when a simpler runtime beats Kubernetes.',
    lessons: [
      { id: 'design-saas-platform', title: 'Design a Production SaaS Platform on Kubernetes' },
      { id: 'design-stateful-data', title: 'Design Stateful Data & Queue Workers on Kubernetes' },
      { id: 'when-not-k8s', title: 'When Not to Use Kubernetes' },
    ],
  },
];

/** Extra pages of this subject, in the top bar and on its map: #/k8s/<id>. */
export const pages = [
  {
    id: 'cheatsheet',
    title: 'Cheatsheet',
    icon: 'table',
    blurb: 'Architectures by workload, controller and Service pickers, probe & QoS tables, and verified Kubernetes APIs, labels and defaults.',
    nav: true,
    card: true,
    load: () => import('./pages/cheatsheet.js'),
  },
  { builtin: 'glossary' },
];

/** Packet kinds this subject adds to (or relabels in) engine/kinds.js. */
export const kinds = {
  http: { shape: 'sq', tone: 'blue', label: 'HTTP / Pod traffic' },
  probe: { shape: 'ring', tone: 'green', label: 'health probe' },
  token: { shape: 'diamond', tone: 'amber', label: 'token / RBAC' },
  watch: { shape: 'dot', tone: 'teal', label: 'watch / reconcile' },
  denied: { shape: 'sq', tone: 'red', label: 'denied / OOM / evicted' },
};

/**
 * Ground truth for `npm run facts` and `npm run content`: Kubernetes API groups,
 * built-in control plane components, admission/topology labels, and verified defaults
 * extracted from kubectl / OpenAPI schemas and primary Kubernetes 1.35+ docs
 * (content/k8s/facts/dump-facts.mjs).
 */
export const facts = {
  source: 'facts/k8s-reference.json',
  pattern: 'kube-[a-z0-9-]+|(?:apps|batch|policy|autoscaling)/v[12](?:beta[12])?|(?:[a-z0-9-]+(?:\\.[a-z0-9-]+)*\\.)?(?:k8s|kubernetes)\\.io(?:/[a-zA-Z0-9._-]+)?',
  allow: [],
  ignore: '^(?:kubernetes\\.io|k8s\\.io|dl\\.k8s\\.io|pkgs\\.k8s\\.io|registry\\.k8s\\.io(?:/[a-zA-Z0-9._-]+)?|kubernetes\\.io/docs(?:/[a-zA-Z0-9._-]+)?)$',
};

/** Facts several lessons state, written once so lessons cannot drift apart (npm run content). */
export const claims = [
  { id: 'nodeport-max', pattern: 'NodePort[^.\\n]{0,40}\\b30000\\D{1,4}(\\d+)', value: '32767' },
  { id: 'termination-grace', pattern: 'terminationGracePeriodSeconds[^.\\n]{0,35}default[^.\\n]{0,15}\\b(\\d+)', value: '30' },
  { id: 'oom-exit-code', pattern: 'OOMKilled[^.\\n]{0,35}exit code\\s+(\\d+)', value: '137' },
  { id: 'ndots-default', pattern: 'ndots[^.\\n]{0,25}default[^.\\n]{0,15}\\b(\\d+)', value: '5' },
  { id: 'hpa-scale-down-window', pattern: 'stabilizationWindowSeconds[^.\\n]{0,35}default[^.\\n]{0,15}\\b(\\d+)', value: '300' },
];
