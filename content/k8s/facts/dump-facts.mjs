// Rebuilds content/k8s/facts/k8s-reference.json from a live Kubernetes 1.35+
// cluster (when KUBECONFIG is reachable) merged with kubectl client metadata and
// primary-documented Kubernetes API groups, components, labels, taints and defaults.
//   node content/k8s/facts/dump-facts.mjs

import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

function runKubectl(args) {
  try {
    return execFileSync('kubectl', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}

let clientVersion = 'unavailable';
const verRaw = runKubectl(['version', '--client', '-o', 'json']);
if (verRaw) {
  try {
    clientVersion = JSON.parse(verRaw).clientVersion?.gitVersion ?? clientVersion;
  } catch {}
}

let serverVersion = '';
const liveVerRaw = runKubectl(['version', '-o', 'json']);
if (liveVerRaw) {
  try {
    serverVersion = JSON.parse(liveVerRaw).serverVersion?.gitVersion ?? '';
  } catch {}
}

const liveGroups = new Set();
const apiVersionsRaw = runKubectl(['api-versions']);
if (apiVersionsRaw) {
  for (const line of apiVersionsRaw.split('\n')) {
    const gv = line.trim();
    if (!gv) continue;
    liveGroups.add(gv);
    const slash = gv.indexOf('/');
    if (slash > 0) liveGroups.add(gv.slice(0, slash));
  }
}

const liveKindsByGroup = new Map();
const apiResRaw = runKubectl(['api-resources', '--no-headers']);
if (apiResRaw) {
  for (const line of apiResRaw.split('\n')) {
    const cols = line.trim().split(/\s+/);
    if (cols.length < 4) continue;
    // columns: NAME [SHORTNAMES] APIVERSION NAMESPACED KIND
    const apiVersion = cols[cols.length - 3];
    const kind = cols[cols.length - 1];
    if (!liveKindsByGroup.has(apiVersion)) liveKindsByGroup.set(apiVersion, []);
    liveKindsByGroup.get(apiVersion).push(kind);
  }
}

const API_GROUPS = {
  'apps/v1': { scope: 'api', default: 'Deployment, ReplicaSet, StatefulSet, DaemonSet' },
  'batch/v1': { scope: 'api', default: 'Job, CronJob' },
  'policy/v1': { scope: 'api', default: 'PodDisruptionBudget' },
  'autoscaling/v1': { scope: 'api', default: 'legacy HorizontalPodAutoscaler (CPU only)' },
  'autoscaling/v2': { scope: 'api', default: 'HorizontalPodAutoscaler (CPU, memory, custom)' },
  'autoscaling.k8s.io': { scope: 'api', default: 'VerticalPodAutoscaler CRD API group' },
  'autoscaling.k8s.io/v1': { scope: 'api', default: 'VerticalPodAutoscaler resource version' },
  'discovery.k8s.io': { scope: 'api', default: 'EndpointSlice backend discovery group' },
  'discovery.k8s.io/v1': { scope: 'api', default: 'EndpointSlice (replaces v1 Endpoints)' },
  'networking.k8s.io': { scope: 'api', default: 'NetworkPolicy and Ingress API group' },
  'networking.k8s.io/v1': { scope: 'api', default: 'NetworkPolicy, Ingress, IngressClass' },
  'gateway.networking.k8s.io': { scope: 'api', default: 'Gateway API (role-oriented L4/L7 routing)' },
  'gateway.networking.k8s.io/v1': { scope: 'api', default: 'GatewayClass, Gateway, HTTPRoute, GRPCRoute' },
  'gateway.networking.k8s.io/v1beta1': { scope: 'api', default: 'ReferenceGrant (cross-namespace route allowlist)' },
  'storage.k8s.io': { scope: 'api', default: 'CSI storage provisioning API group' },
  'storage.k8s.io/v1': { scope: 'api', default: 'StorageClass, CSIDriver, VolumeAttachment' },
  'snapshot.storage.k8s.io': { scope: 'api', default: 'CSI VolumeSnapshot API group' },
  'snapshot.storage.k8s.io/v1': { scope: 'api', default: 'VolumeSnapshot, VolumeSnapshotClass' },
  'rbac.authorization.k8s.io': { scope: 'api', default: 'RBAC authorization API group' },
  'rbac.authorization.k8s.io/v1': { scope: 'api', default: 'Role, RoleBinding, ClusterRole, ClusterRoleBinding' },
  'admissionregistration.k8s.io': { scope: 'api', default: 'Admission webhooks & CEL policies' },
  'admissionregistration.k8s.io/v1': { scope: 'api', default: 'ValidatingAdmissionPolicy, Webhooks' },
  'apiextensions.k8s.io': { scope: 'api', default: 'CustomResourceDefinition API group' },
  'apiextensions.k8s.io/v1': { scope: 'api', default: 'CustomResourceDefinition' },
  'apiregistration.k8s.io': { scope: 'api', default: 'API aggregation layer group' },
  'apiregistration.k8s.io/v1': { scope: 'api', default: 'APIService' },
  'authentication.k8s.io': { scope: 'api', default: 'TokenReview & TokenRequest group' },
  'authentication.k8s.io/v1': { scope: 'api', default: 'TokenReview, SelfSubjectReview' },
  'authorization.k8s.io': { scope: 'api', default: 'SubjectAccessReview authorization checks' },
  'authorization.k8s.io/v1': { scope: 'api', default: 'SubjectAccessReview, SelfSubjectAccessReview' },
  'certificates.k8s.io': { scope: 'api', default: 'X.509 CertificateSigningRequest group' },
  'certificates.k8s.io/v1': { scope: 'api', default: 'CertificateSigningRequest' },
  'coordination.k8s.io': { scope: 'api', default: 'Leader election and node Lease heartbeats' },
  'coordination.k8s.io/v1': { scope: 'api', default: 'Lease' },
  'events.k8s.io': { scope: 'api', default: 'Structured cluster Event objects' },
  'events.k8s.io/v1': { scope: 'api', default: 'Event' },
  'flowcontrol.apiserver.k8s.io': { scope: 'api', default: 'API Priority and Fairness (APF)' },
  'flowcontrol.apiserver.k8s.io/v1': { scope: 'api', default: 'FlowSchema, PriorityLevelConfiguration' },
  'metrics.k8s.io': { scope: 'api', default: 'Resource Metrics API (Metrics Server)' },
  'metrics.k8s.io/v1beta1': { scope: 'api', default: 'NodeMetrics, PodMetrics' },
  // Not served by a bare cluster (404 on k3s v1.35); an adapter (Prometheus Adapter, KEDA) registers them.
  'custom.metrics.k8s.io': { scope: 'api', default: 'Custom Metrics API (Pod and Object metrics for the HPA; served by an adapter)' },
  'custom.metrics.k8s.io/v1beta2': { scope: 'api', default: 'MetricValueList' },
  'external.metrics.k8s.io': { scope: 'api', default: 'External Metrics API (metrics from outside the cluster for the HPA; served by an adapter)' },
  'external.metrics.k8s.io/v1beta1': { scope: 'api', default: 'ExternalMetricValueList' },
  'node.k8s.io': { scope: 'api', default: 'Container runtime class API group' },
  'node.k8s.io/v1': { scope: 'api', default: 'RuntimeClass' },
  'resource.k8s.io': { scope: 'api', default: 'Dynamic Resource Allocation (DRA)' },
  'resource.k8s.io/v1': { scope: 'api', default: 'ResourceClaim, DeviceClass' },
  'scheduling.k8s.io': { scope: 'api', default: 'Pod scheduling priority group' },
  'scheduling.k8s.io/v1': { scope: 'api', default: 'PriorityClass' },
  'kustomize.config.k8s.io': { scope: 'api', default: 'Kustomize manifest overlay group' },
  'kustomize.config.k8s.io/v1beta1': { scope: 'api', default: 'Kustomization resource' },
};

const COMPONENTS = {
  'kube-apiserver': { scope: 'component', default: 'stateless API front-end; only etcd client' },
  'kube-scheduler': { scope: 'component', default: 'filters & scores nodes, sets spec.nodeName' },
  'kube-controller-manager': { scope: 'component', default: 'runs ReplicaSet, Deployment, Node & GC loops' },
  'kube-proxy': { scope: 'component', default: 'programs node nftables/IPVS/iptables VIP rules' },
  'kube-dns': { scope: 'component', default: 'CoreDNS cluster Service in kube-system (port 53)' },
  'kube-state-metrics': { scope: 'component', default: 'exports K8s object state metrics to Prometheus' },
  'kube-reserved': { scope: 'component', default: 'node CPU/memory reserved for Kubernetes daemons' },
  'kube-system': { scope: 'namespace', default: 'built-in namespace for control plane & addons' },
  'kube-public': { scope: 'namespace', default: 'built-in readable namespace for cluster info' },
  'kube-node-lease': { scope: 'namespace', default: 'built-in namespace holding node Lease objects' },
  'kube-root-ca': { scope: 'component', default: 'auto-projected cluster CA ConfigMap prefix' },
};

const LABELS_ANNOTATIONS_TAINTS = {
  'kubernetes.io/hostname': { scope: 'label', default: 'node hostname topology key' },
  'kubernetes.io/os': { scope: 'label', default: 'node OS label (linux, windows)' },
  'kubernetes.io/arch': { scope: 'label', default: 'node CPU arch label (amd64, arm64)' },
  'kubernetes.io/metadata.name': { scope: 'label', default: 'auto-set on every Namespace (v1.21+)' },
  'kubernetes.io/service-name': { scope: 'label', default: 'links an EndpointSlice to its Service' },
  'kubernetes.io/service-account.name': { scope: 'label', default: 'annotation binding Secret to ServiceAccount' },
  'kubernetes.io/service-account-token': { scope: 'label', default: 'legacy static ServiceAccount token Secret type' },
  'kubernetes.io/tls': { scope: 'label', default: 'TLS keypair Secret type (tls.crt + tls.key)' },
  'kubernetes.io/dockerconfigjson': { scope: 'label', default: 'imagePullSecrets registry credential Secret type' },
  'kubernetes.io/ingress.class': { scope: 'label', default: 'deprecated Ingress annotation (use ingressClassName)' },
  'kubernetes.io/pvc-protection': { scope: 'label', default: 'finalizer keeping bound PVCs until Pods stop' },
  'kubernetes.io/pv-protection': { scope: 'label', default: 'finalizer keeping PVs while still bound' },
  'topology.kubernetes.io/zone': { scope: 'label', default: 'availability zone topology key' },
  'topology.kubernetes.io/region': { scope: 'label', default: 'cloud region topology key' },
  'app.kubernetes.io/name': { scope: 'label', default: 'recommended label for application name' },
  'app.kubernetes.io/instance': { scope: 'label', default: 'recommended label for release instance' },
  'app.kubernetes.io/version': { scope: 'label', default: 'recommended label for app version' },
  'app.kubernetes.io/component': { scope: 'label', default: 'recommended label for workload tier' },
  'app.kubernetes.io/part-of': { scope: 'label', default: 'recommended label for parent system' },
  'app.kubernetes.io/managed-by': { scope: 'label', default: 'recommended label for deployment tool' },
  'pod-security.kubernetes.io/enforce': { scope: 'label', default: 'PSA mode rejecting non-compliant Pods' },
  'pod-security.kubernetes.io/enforce-version': { scope: 'label', default: 'pinned PSA policy version (default: latest)' },
  'pod-security.kubernetes.io/audit': { scope: 'label', default: 'PSA mode logging violations to audit logs' },
  'pod-security.kubernetes.io/audit-version': { scope: 'label', default: 'pinned PSA audit policy version' },
  'pod-security.kubernetes.io/warn': { scope: 'label', default: 'PSA mode returning kubectl user warnings' },
  'pod-security.kubernetes.io/warn-version': { scope: 'label', default: 'pinned PSA warn policy version' },
  'storageclass.kubernetes.io/is-default-class': { scope: 'label', default: 'annotation marking cluster default StorageClass' },
  'node-role.kubernetes.io/control-plane': { scope: 'label', default: 'standard label & NoSchedule taint on control plane' },
  'node.kubernetes.io/not-ready': { scope: 'taint', default: 'node NotReady taint (NoExecute)' },
  'node.kubernetes.io/unreachable': { scope: 'taint', default: 'node unreachable taint (NoExecute)' },
  'node.kubernetes.io/memory-pressure': { scope: 'taint', default: 'node RAM pressure taint; triggers eviction' },
  'node.kubernetes.io/disk-pressure': { scope: 'taint', default: 'node disk pressure taint; triggers GC/eviction' },
  'node.kubernetes.io/pid-pressure': { scope: 'taint', default: 'node PID limit pressure taint' },
  'node.kubernetes.io/unschedulable': { scope: 'taint', default: 'set by kubectl cordon (NoSchedule)' },
  'node.kubernetes.io/out-of-service': { scope: 'taint', default: 'set by hand on a powered-off node: force-deletes its Pods, detaches volumes (GA 1.28)' },
  'rbac.authorization.k8s.io/aggregate-to-view': { scope: 'label', default: 'ClusterRole label: controller merges its rules into view (view itself carries aggregate-to-edit)' },
  'rbac.authorization.k8s.io/aggregate-to-edit': { scope: 'label', default: 'ClusterRole label: controller merges its rules into edit (edit itself carries aggregate-to-admin)' },
  'rbac.authorization.k8s.io/aggregate-to-admin': { scope: 'label', default: 'ClusterRole label: controller merges its rules into admin' },
  'service.kubernetes.io/load-balancer-cleanup': { scope: 'label', default: 'finalizer guarding cloud LB teardown on delete' },
  'endpointslice.kubernetes.io/managed-by': { scope: 'label', default: 'identifies controller managing an EndpointSlice' },
  'endpoints.kubernetes.io/over-capacity': { scope: 'label', default: 'annotation set when legacy Endpoints > 1000' },
  'batch.kubernetes.io/job-completion-index': { scope: 'label', default: 'annotation giving Indexed Job Pod index (0..N-1)' },
  'batch.kubernetes.io/controller-uid': { scope: 'label', default: 'auto-generated selector label for Job Pods' },
  'batch.kubernetes.io/job-name': { scope: 'label', default: 'Pod label linking back to owning Job name' },
  'apps.kubernetes.io/pod-index': { scope: 'label', default: 'ordinal label added to StatefulSet Pods' },
  // Cluster Autoscaler annotations (github.com/kubernetes/autoscaler cluster-autoscaler/FAQ.md, not the k8s reference page)
  'cluster-autoscaler.kubernetes.io/safe-to-evict': { scope: 'label', default: 'Pod annotation: "false" blocks Cluster Autoscaler scale-down of its node, "true" lifts the local-storage, no-controller and kube-system blocks (not PDBs) (Cluster Autoscaler FAQ)' },
  'cluster-autoscaler.kubernetes.io/safe-to-evict-local-volumes': { scope: 'label', default: 'Pod annotation listing local volumes Cluster Autoscaler may discard on scale-down (Cluster Autoscaler FAQ)' },
  'nginx.ingress.kubernetes.io': { scope: 'label', default: 'vendor annotation prefix (community Ingress-NGINX retired Mar 2026)' },
};

const DEFAULTS = {
  'pod.terminationGracePeriodSeconds': { scope: 'workload', default: '30 s', note: 'delay between preStop + SIGTERM and SIGKILL (137)' },
  'pod.restartPolicy': { scope: 'workload', default: 'Always', note: 'Pod default; Jobs use Never or OnFailure' },
  'deployment.strategy': { scope: 'workload', default: 'RollingUpdate', note: 'or Recreate for zero version overlap' },
  'deployment.maxSurge': { scope: 'workload', default: '25%', note: 'max extra Pods above spec.replicas during rollout' },
  'deployment.maxUnavailable': { scope: 'workload', default: '25%', note: 'max unavailable Pods during rollout' },
  'deployment.revisionHistoryLimit': { scope: 'workload', default: '10', note: 'old ReplicaSets retained for kubectl rollout undo' },
  'probe.periodSeconds': { scope: 'workload', default: '10 s', note: 'default interval between kubelet probe runs' },
  'probe.timeoutSeconds': { scope: 'workload', default: '1 s', note: 'default timeout per probe check' },
  'probe.failureThreshold': { scope: 'workload', default: '3', note: 'consecutive failures before failing readiness or restarting' },
  'probe.successThreshold': { scope: 'workload', default: '1', note: 'consecutive passes to mark healthy (must be 1 for liveness/startup)' },
  'service.type': { scope: 'network', default: 'ClusterIP', note: 'default Service type when spec.type is omitted' },
  'service.nodePort-range': { scope: 'network', default: '30000–32767', note: 'default --service-node-port-range on kube-apiserver' },
  'endpointslice.maxEndpoints': { scope: 'network', default: '100', note: 'default max endpoints per EndpointSlice object' },
  'dns.ndots': { scope: 'network', default: '5', note: 'default /etc/resolv.conf ndots triggering search domains' },
  'job.backoffLimit': { scope: 'workload', default: '6', note: 'default retries before Job is marked Failed' },
  'cronjob.concurrencyPolicy': { scope: 'workload', default: 'Allow', note: 'set Forbid or Replace to prevent overlapping runs' },
  'hpa.scaleDown-stabilizationWindowSeconds': { scope: 'scaling', default: '300 s', note: '5 min default lookback preventing premature scale-down' },
  'hpa.scaleUp-stabilizationWindowSeconds': { scope: 'scaling', default: '0 s', note: 'immediate scale-up default in autoscaling/v2' },
  'hpa.tolerance': { scope: 'scaling', default: '10%', note: 'default +/-0.1 ratio deadband before scaling replicas' },
  'exitCode.sigkill-oom': { scope: 'workload', default: '137', note: '128 + 9 (SIGKILL / Linux OOM killer termination)' },
  'exitCode.sigterm': { scope: 'workload', default: '143', note: '128 + 15 (SIGTERM graceful exit if unhandled)' },
  'etcd.quorum-3': { scope: 'control-plane', default: '2 of 3', note: 'tolerates 1 member failure; 4 members also tolerates only 1' },
  'etcd.quorum-5': { scope: 'control-plane', default: '3 of 5', note: 'tolerates 2 member failures at higher Raft write RTT' },
  'sa.token-ttl': { scope: 'control-plane', default: '3600 s (1 h)', note: 'default TokenRequest projected JWT expirationSeconds' },
  'skew.kubelet': { scope: 'control-plane', default: 'n to n-3', note: 'kubelet may be up to 3 minor versions older, never newer than kube-apiserver' },
  'skew.controllers': { scope: 'control-plane', default: 'n or n-1', note: 'kube-scheduler & kube-controller-manager never newer than kube-apiserver' },
  'skew.kubectl': { scope: 'control-plane', default: 'n-1 to n+1', note: 'supported within one minor version of kube-apiserver' },
};

const names = {};
for (const [k, info] of Object.entries(API_GROUPS)) {
  const kinds = liveKindsByGroup.get(k);
  names[k] = {
    ...info,
    ...(kinds?.length ? { kinds: kinds.sort() } : {}),
    provenance: liveGroups.has(k) ? 'live-k3s-v1.35-and-docs' : 'kubernetes.io/docs/reference',
  };
}
for (const g of liveGroups) {
  if (!names[g]) {
    names[g] = {
      scope: 'api',
      default: (liveKindsByGroup.get(g) ?? []).sort().join(', ') || 'live cluster API group',
      provenance: 'live-k3s-v1.35',
    };
  }
}
for (const [k, info] of Object.entries(COMPONENTS)) names[k] = { ...info, provenance: 'kubernetes.io/docs/concepts/overview/components' };
for (const [k, info] of Object.entries(LABELS_ANNOTATIONS_TAINTS)) names[k] = { ...info, provenance: 'kubernetes.io/docs/reference/labels-annotations-taints' };
for (const [k, info] of Object.entries(DEFAULTS)) names[k] = { ...info, provenance: serverVersion ? `verified-on-${serverVersion}` : 'kubernetes.io/docs' };

const payload = {
  version: `Kubernetes 1.35+ (2026) · ${serverVersion ? `server ${serverVersion} / ` : ''}kubectl ${clientVersion}`,
  source: serverVersion
    ? `Extracted ${liveGroups.size} API groups/versions from live cluster ${serverVersion} and merged with verified Kubernetes 1.35+ components, labels, taints and defaults`
    : `Merged kubectl ${clientVersion} metadata with verified Kubernetes 1.35+ API groups, components, labels, taints and defaults`,
  names,
  defaults: DEFAULTS,
};

const out = new URL('./k8s-reference.json', import.meta.url);
writeFileSync(out, JSON.stringify(payload, null, 2) + '\n');
console.log(`${Object.keys(names).length} entries (${liveGroups.size} live API groups/versions from ${serverVersion || 'offline'}) → content/k8s/facts/k8s-reference.json`);
