// Rebuilds content/gcp/facts/gcp-reference.json from the locally installed Google Cloud SDK
// (API client discovery endpoints) merged with primary-documented IAM roles, Org Policy
// constraints, reserved CIDRs, and service defaults.
//   node content/gcp/facts/dump-facts.mjs [sdk-root]

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

function findSdkRoot(arg) {
  if (arg && existsSync(join(arg, 'lib/googlecloudsdk'))) return arg;
  if (process.env.CLOUDSDK_ROOT_DIR && existsSync(join(process.env.CLOUDSDK_ROOT_DIR, 'lib/googlecloudsdk'))) return process.env.CLOUDSDK_ROOT_DIR;
  const home = process.env.HOME ?? '';
  for (const candidate of [join(home, 'Downloads/google-cloud-sdk'), join(home, 'google-cloud-sdk'), '/opt/homebrew/share/google-cloud-sdk', '/usr/lib/google-cloud-sdk']) {
    if (existsSync(join(candidate, 'lib/googlecloudsdk'))) return candidate;
  }
  try {
    const gcloudPath = execFileSync('which', ['gcloud'], { encoding: 'utf8' }).trim();
    const maybe = resolve(dirname(gcloudPath), '..');
    if (existsSync(join(maybe, 'lib/googlecloudsdk'))) return maybe;
  } catch {}
  return null;
}

const sdkRoot = findSdkRoot(process.argv[2]);
let sdkVersion = 'unavailable';
const extractedApis = new Map();

if (sdkRoot) {
  const versionFile = join(sdkRoot, 'VERSION');
  if (existsSync(versionFile)) sdkVersion = readFileSync(versionFile, 'utf8').trim();
  const apisDir = join(sdkRoot, 'lib/googlecloudsdk/generated_clients/apis');
  if (existsSync(apisDir)) {
    for (const file of readdirSync(apisDir, { recursive: true })) {
      if (typeof file !== 'string' || !file.endsWith('_client.py')) continue;
      const src = readFileSync(join(apisDir, file), 'utf8');
      const m = /BASE_URL\s*=\s*['"]https:\/\/([a-z0-9-]+\.googleapis\.com)\//.exec(src);
      if (!m) continue;
      const host = m[1];
      const parts = file.split(/[\\/]/);
      const apiVersion = parts[1] ?? '';
      if (!extractedApis.has(host)) extractedApis.set(host, new Set());
      if (apiVersion) extractedApis.get(host).add(apiVersion);
    }
  }
}

// Well-known Google APIs outside the generated apitools map or whose metadata clarifies course defaults.
const API_NOTES = {
  'compute.googleapis.com': { service: 'Compute Engine', default: 'disabled in new projects' },
  'run.googleapis.com': { service: 'Cloud Run', default: 'disabled in new projects' },
  'container.googleapis.com': { service: 'Google Kubernetes Engine (GKE)', default: 'disabled in new projects' },
  'serviceusage.googleapis.com': { service: 'Service Usage', default: 'enables and lists project APIs' },
  'cloudbilling.googleapis.com': { service: 'Cloud Billing', default: 'links projects to billing accounts' },
  'billingbudgets.googleapis.com': { service: 'Cloud Billing Budget', default: 'notifications only (no auto-cap)' },
  'cloudquotas.googleapis.com': { service: 'Cloud Quotas', default: 'reads and adjusts project quotas' },
  'cloudresourcemanager.googleapis.com': { service: 'Cloud Resource Manager', default: 'manages orgs, folders, projects' },
  'iam.googleapis.com': { service: 'Identity and Access Management', default: 'manages roles and service accounts' },
  'iamcredentials.googleapis.com': { service: 'IAM Service Account Credentials', default: 'mints short-lived tokens (1 h default)' },
  'sts.googleapis.com': { service: 'Security Token Service', default: 'exchanges external tokens for short-lived GCP tokens' },
  'orgpolicy.googleapis.com': { service: 'Organization Policy', default: 'enforces hierarchy constraints' },
  'secretmanager.googleapis.com': { service: 'Secret Manager', default: 'disabled in new projects' },
  'cloudkms.googleapis.com': { service: 'Cloud Key Management Service', default: 'disabled in new projects' },
  'restricted.googleapis.com': { service: 'Restricted Google APIs VIP', default: '199.36.153.4/30 (VPC-SC supported APIs only)' },
  'private.googleapis.com': { service: 'Private Google APIs VIP', default: '199.36.153.8/30 (Private Google Access VIP)' },
  'iap.googleapis.com': { service: 'Identity-Aware Proxy', default: '35.235.240.0/20 TCP forwarding range' },
  'servicenetworking.googleapis.com': { service: 'Service Networking', default: 'private VPC peering for managed DBs' },
  'networkconnectivity.googleapis.com': { service: 'Network Connectivity Center', default: 'disabled in new projects' },
  'batch.googleapis.com': { service: 'Cloud Batch', default: 'disabled in new projects' },
  'dns.googleapis.com': { service: 'Cloud DNS', default: 'disabled in new projects' },
  'storage.googleapis.com': { service: 'Cloud Storage', default: 'uniform bucket-level access recommended' },
  'sqladmin.googleapis.com': { service: 'Cloud SQL Admin', default: 'disabled in new projects' },
  'alloydb.googleapis.com': { service: 'AlloyDB for PostgreSQL', default: 'disabled in new projects' },
  'firestore.googleapis.com': { service: 'Cloud Firestore', default: 'disabled in new projects' },
  'redis.googleapis.com': { service: 'Memorystore for Redis', default: 'disabled in new projects' },
  'bigtableadmin.googleapis.com': { service: 'Cloud Bigtable Admin', default: 'disabled in new projects' },
  'spanner.googleapis.com': { service: 'Cloud Spanner', default: 'disabled in new projects' },
  'pubsub.googleapis.com': { service: 'Cloud Pub/Sub', default: 'disabled in new projects' },
  'cloudtasks.googleapis.com': { service: 'Cloud Tasks', default: 'disabled in new projects' },
  'workflows.googleapis.com': { service: 'Workflows', default: 'disabled in new projects' },
  'eventarc.googleapis.com': { service: 'Eventarc', default: 'disabled in new projects' },
  'bigquery.googleapis.com': { service: 'BigQuery', default: 'separates storage from compute slots' },
  'dataflow.googleapis.com': { service: 'Dataflow', default: 'disabled in new projects' },
  'aiplatform.googleapis.com': { service: 'Vertex AI', default: 'disabled in new projects' },
  'cloudbuild.googleapis.com': { service: 'Cloud Build', default: 'disabled in new projects' },
  'artifactregistry.googleapis.com': { service: 'Artifact Registry', default: 'disabled in new projects' },
  'clouddeploy.googleapis.com': { service: 'Cloud Deploy', default: 'disabled in new projects' },
  'logging.googleapis.com': { service: 'Cloud Logging', default: 'Admin Activity audit logs always on' },
  'monitoring.googleapis.com': { service: 'Cloud Monitoring', default: 'metrics, dashboards and SLO alerts' },
  'cloudtrace.googleapis.com': { service: 'Cloud Trace', default: 'distributed request latency tracing' },
  'accesscontextmanager.googleapis.com': { service: 'Access Context Manager', default: 'VPC Service Controls perimeters' },
};

// Verified predefined and basic IAM roles (cloud.google.com/iam/docs/roles-overview).
const IAM_ROLES = {
  'roles/owner': { scope: 'iam', kind: 'basic', default: 'avoid in production (full access + IAM + billing)' },
  'roles/editor': { scope: 'iam', kind: 'basic', default: 'avoid in production (broad modify across services)' },
  'roles/viewer': { scope: 'iam', kind: 'basic', default: 'broad read across project resources' },
  'roles/browser': { scope: 'iam', kind: 'predefined', default: 'browse org/folder/project tree only' },
  'roles/resourcemanager.projectCreator': { scope: 'iam', kind: 'predefined', default: 'create projects under folder/org' },
  'roles/serviceusage.serviceUsageAdmin': { scope: 'iam', kind: 'predefined', default: 'enable or disable project APIs' },
  'roles/billing.user': { scope: 'iam', kind: 'predefined', default: 'link projects to a billing account' },
  'roles/billing.viewer': { scope: 'iam', kind: 'predefined', default: 'view spend and budgets without editing' },
  'roles/iam.serviceAccountUser': { scope: 'iam', kind: 'predefined', default: 'attach a service account to a workload' },
  'roles/iam.serviceAccountTokenCreator': { scope: 'iam', kind: 'predefined', default: 'impersonate or mint short-lived tokens' },
  'roles/iam.workloadIdentityUser': { scope: 'iam', kind: 'predefined', default: 'impersonate service account from Workload Identity Pool' },
  'roles/iam.denyAdmin': { scope: 'iam', kind: 'predefined', default: 'create, update, and delete IAM deny policies' },
  'roles/compute.networkAdmin': { scope: 'iam', kind: 'predefined', default: 'manage VPCs, subnets and routes' },
  'roles/compute.securityAdmin': { scope: 'iam', kind: 'predefined', default: 'manage VPC firewall rules and SSL policies' },
  'roles/compute.xpnAdmin': { scope: 'iam', kind: 'predefined', default: 'administer Shared VPC host/service projects' },
  'roles/compute.instanceAdmin.v1': { scope: 'iam', kind: 'predefined', default: 'create, modify, and delete Compute Engine VMs' },
  'roles/iap.tunnelResourceAccessor': { scope: 'iam', kind: 'predefined', default: 'SSH/RDP to private VMs through IAP' },
  'roles/container.clusterAdmin': { scope: 'iam', kind: 'predefined', default: 'manage GKE clusters' },
  'roles/container.developer': { scope: 'iam', kind: 'predefined', default: 'manage Kubernetes workloads inside GKE clusters' },
  'roles/run.admin': { scope: 'iam', kind: 'predefined', default: 'manage Cloud Run services and jobs' },
  'roles/run.invoker': { scope: 'iam', kind: 'predefined', default: 'invoke authenticated Cloud Run services' },
  'roles/storage.objectAdmin': { scope: 'iam', kind: 'predefined', default: 'read/write/delete objects in existing buckets' },
  'roles/storage.objectCreator': { scope: 'iam', kind: 'predefined', default: 'upload new objects without reading or overwriting' },
  'roles/storage.objectViewer': { scope: 'iam', kind: 'predefined', default: 'read objects and object metadata in buckets' },
  'roles/cloudsql.client': { scope: 'iam', kind: 'predefined', default: 'connect to Cloud SQL instances' },
  'roles/alloydb.client': { scope: 'iam', kind: 'predefined', default: 'connect to AlloyDB for PostgreSQL instances' },
  'roles/spanner.databaseUser': { scope: 'iam', kind: 'predefined', default: 'read and write Cloud Spanner databases' },
  'roles/datastore.user': { scope: 'iam', kind: 'predefined', default: 'read and write Firestore / Datastore entities' },
  'roles/bigtable.user': { scope: 'iam', kind: 'predefined', default: 'read and write Cloud Bigtable tables' },
  'roles/pubsub.publisher': { scope: 'iam', kind: 'predefined', default: 'publish messages to a Pub/Sub topic' },
  'roles/pubsub.subscriber': { scope: 'iam', kind: 'predefined', default: 'consume and ack from a subscription' },
  'roles/cloudtasks.enqueuer': { scope: 'iam', kind: 'predefined', default: 'enqueue tasks onto Cloud Tasks queues' },
  'roles/eventarc.eventReceiver': { scope: 'iam', kind: 'predefined', default: 'receive CloudEvents from Eventarc triggers' },
  'roles/workflows.invoker': { scope: 'iam', kind: 'predefined', default: 'trigger Workflows executions' },
  'roles/bigquery.dataViewer': { scope: 'iam', kind: 'predefined', default: 'read BigQuery dataset metadata and table data' },
  'roles/bigquery.dataEditor': { scope: 'iam', kind: 'predefined', default: 'read and modify BigQuery tables/datasets' },
  'roles/bigquery.jobUser': { scope: 'iam', kind: 'predefined', default: 'submit BigQuery queries and load jobs' },
  'roles/dataflow.worker': { scope: 'iam', kind: 'predefined', default: 'execute Dataflow pipeline worker tasks' },
  'roles/aiplatform.user': { scope: 'iam', kind: 'predefined', default: 'use Vertex AI models, endpoints, and pipelines' },
  'roles/secretmanager.secretAccessor': { scope: 'iam', kind: 'predefined', default: 'read Secret Manager secret versions' },
  'roles/cloudkms.cryptoKeyEncrypterDecrypter': { scope: 'iam', kind: 'predefined', default: 'encrypt/decrypt with Cloud KMS keys' },
  'roles/artifactregistry.reader': { scope: 'iam', kind: 'predefined', default: 'pull container images and packages' },
  'roles/artifactregistry.writer': { scope: 'iam', kind: 'predefined', default: 'push and read container images and packages' },
  'roles/cloudbuild.builds.builder': { scope: 'iam', kind: 'predefined', default: 'execute Cloud Build steps on behalf of a build' },
  'roles/clouddeploy.releaser': { scope: 'iam', kind: 'predefined', default: 'create Cloud Deploy releases and rollouts' },
  'roles/logging.logWriter': { scope: 'iam', kind: 'predefined', default: 'write logs to Cloud Logging' },
  'roles/monitoring.metricWriter': { scope: 'iam', kind: 'predefined', default: 'write metrics to Cloud Monitoring' },
  'roles/cloudtrace.agent': { scope: 'iam', kind: 'predefined', default: 'write distributed trace spans to Cloud Trace' },
  'roles/accesscontextmanager.policyAdmin': { scope: 'iam', kind: 'predefined', default: 'manage VPC Service Controls access policies and perimeters' },
};

// Verified Organization Policy constraints (cloud.google.com/resource-manager/docs/organization-policy/org-policy-constraints).
const ORG_CONSTRAINTS = {
  'constraints/iam.disableServiceAccountKeyCreation': { scope: 'org-policy', type: 'boolean', default: 'not enforced (enforce to block static JSON keys)' },
  'constraints/iam.allowedPolicyMemberDomains': { scope: 'org-policy', type: 'list', default: 'not enforced (restrict IAM bindings to org domain)' },
  'constraints/gcp.resourceLocations': { scope: 'org-policy', type: 'list', default: 'all locations (enforce for EU/US residency)' },
  'constraints/compute.vmExternalIpAccess': { scope: 'org-policy', type: 'list', default: 'all values allowed (deny to ban public VM IPs)' },
  'constraints/storage.uniformBucketLevelAccess': { scope: 'org-policy', type: 'boolean', default: 'not enforced (enforce to disable legacy ACLs)' },
  'constraints/sql.restrictPublicIp': { scope: 'org-policy', type: 'boolean', default: 'not enforced (enforce to require Private IP)' },
  'constraints/cloudkms.minimumDestroyScheduledDuration': { scope: 'org-policy', type: 'list', default: 'not enforced (enforce min key destroy window, up to 120 d)' },
};

// Core service defaults, CIDR ranges, and retention minimums verified against gcloud SDK & cloud.google.com docs.
const DEFAULTS = {
  'iam.access-token-ttl': { scope: 'iam', default: '3600 s (1 h)', note: 'default short-lived OAuth 2.0 access token lifetime' },
  'kms.destroy-scheduled-duration': { scope: 'kms', default: '30 days', note: 'default soft-delete window before key version destruction (24 h–120 d)' },
  'cloud-run.concurrency': { scope: 'run', default: '80', note: 'concurrent requests per container instance (up to 1000)' },
  'cloud-run.timeout': { scope: 'run', default: '300 s', note: 'request timeout (configurable up to 3600 s)' },
  'cloud-run.min-instances': { scope: 'run', default: '0', note: 'scales to zero when idle unless min-instances > 0' },
  'vpc-firewall.priority-range': { scope: 'vpc', default: '0–65535', note: 'lower number wins; explicit rules default to 1000' },
  'vpc-firewall.default-priority': { scope: 'vpc', default: '1000', note: 'default priority when omitted on gcloud create' },
  'vpc-firewall.implied-rules': { scope: 'vpc', default: '65535', note: 'implied deny-all ingress, implied allow-all egress' },
  'lb-health-check.cidrs': { scope: 'vpc', default: '130.211.0.0/22, 35.191.0.0/16', note: 'allow both on backends: the load-balancing docs list 35.191.0.0/16 for health-check probes and both ranges for Google Front End proxied requests; the MIG autohealing guide lists both for probes' },
  'iap.cidr': { scope: 'vpc', default: '35.235.240.0/20', note: 'Identity-Aware Proxy TCP forwarding range' },
  'metadata-server.ip': { scope: 'compute', default: '169.254.169.254', note: 'link-local metadata & token endpoint inside VMs' },
  'storage.standard.min-days': { scope: 'storage', default: '0 days', note: 'no minimum storage duration' },
  'storage.nearline.min-days': { scope: 'storage', default: '30 days', note: '30-day minimum storage duration' },
  'storage.coldline.min-days': { scope: 'storage', default: '90 days', note: '90-day minimum storage duration' },
  'storage.archive.min-days': { scope: 'storage', default: '365 days', note: '365-day minimum storage duration' },
  'pubsub.ack-deadline': { scope: 'pubsub', default: '10 s', note: 'default subscription acknowledgement deadline (max 600 s)' },
  'pubsub.retention-duration': { scope: 'pubsub', default: '7 days', note: 'default unacked message retention on a subscription' },
  'pubsub.max-delivery-attempts': { scope: 'pubsub', default: '5', note: 'default dead-letter threshold when DLT is enabled' },
};

const names = {};
for (const [host, versions] of [...extractedApis.entries()].sort()) {
  const note = API_NOTES[host] ?? {};
  names[host] = {
    scope: 'api',
    ...(note.service ? { service: note.service } : {}),
    default: note.default ?? 'disabled in new projects',
    versions: [...versions].sort(),
    provenance: 'gcloud-sdk-generated-clients',
  };
}
for (const [host, note] of Object.entries(API_NOTES)) {
  if (!names[host]) {
    names[host] = {
      scope: 'api',
      service: note.service,
      default: note.default,
      provenance: 'cloud.google.com',
    };
  }
}
for (const [role, info] of Object.entries(IAM_ROLES)) names[role] = { ...info, provenance: 'cloud.google.com/iam' };
for (const [constraint, info] of Object.entries(ORG_CONSTRAINTS)) names[constraint] = { ...info, provenance: 'cloud.google.com/org-policy' };
for (const [key, info] of Object.entries(DEFAULTS)) names[key] = { ...info, provenance: 'gcloud-and-docs' };

const out = new URL('./gcp-reference.json', import.meta.url);
const payload = {
  version: `Google Cloud (2026) · gcloud ${sdkVersion}`,
  source: sdkRoot
    ? `Extracted ${extractedApis.size} API endpoints from local Google Cloud SDK (${sdkVersion}) and merged with verified IAM roles, Org Policy constraints, and service defaults from cloud.google.com`
    : 'Verified Google Cloud APIs, IAM roles, Org Policy constraints, and service defaults (cloud.google.com)',
  names,
  defaults: DEFAULTS,
};

writeFileSync(out, JSON.stringify(payload, null, 2) + '\n');
console.log(`${Object.keys(names).length} entries (${extractedApis.size} from gcloud ${sdkVersion} SDK) → content/gcp/facts/gcp-reference.json`);
