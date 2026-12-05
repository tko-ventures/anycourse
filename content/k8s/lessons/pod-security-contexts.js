import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Harbor Shop's deploy pipeline, kube-apiserver and its built-in PodSecurity
// admission plugin on the left; the prod Namespace (Storefront, its /tmp emptyDir, the new
// Fulfillment service) top right; the node's host below it. Later steps add the staging
// Namespace (Checkout) and kube-system (the CNI agent). Red links are an attacker's reach
// from a container into the node; flows from PodSecurity into a Pod are admissions.
const ci = (o = {}) => box(90, 70, 'Deploys', { icon: 'code', tone: 'slate', sub: 'CI · kubectl apply', h: 48, ...o });
const api = (o = {}) => box(275, 70, 'kube-apiserver', { icon: 'controller', tone: 'blue', sub: 'admission chain', h: 48, ...o });
const psa = (o = {}) => box(275, 185, 'PodSecurity', { icon: 'shield', tone: 'amber', sub: 'admission plugin', h: 48, ...o });
const prodZone = (sub) => zone(605, 130, 350, 200, 'prod', { tone: 'blue', sub });
const storefront = (o = {}) => box(520, 90, 'Storefront', { icon: 'cart', tone: 'orange', w: 160, h: 48, ...o });
const tmpVol = (o = {}) => box(705, 90, 'emptyDir', { icon: 'disk', tone: 'teal', sub: 'at /tmp', w: 130, h: 48, ...o });
const fulfillment = (o = {}) => box(520, 180, 'Fulfillment', { icon: 'truck', tone: 'teal', w: 160, h: 48, ...o });
const node = (o = {}) => box(695, 290, 'node-1', { icon: 'layers', tone: 'slate', sub: 'the host', h: 48, ...o });
const stagingZone = (sub) => zone(490, 424, 180, 132, 'staging', { tone: 'teal', sub });
const checkout = (o = {}) => box(490, 422, 'Checkout', { icon: 'service', tone: 'blue', w: 140, h: 48, ...o });
const sysZone = (sub) => zone(690, 424, 185, 132, 'kube-system', { tone: 'slate', sub });
const cniAgent = (o = {}) => box(690, 422, 'CNI agent', { icon: 'split', tone: 'blue', sub: 'DaemonSet', w: 140, h: 48, ...o });
const card = (title, lines) => panel(200, 415, title, lines, { w: 360 });

const ROOT = { sub: 'uid 0 · 14 caps', tags: [tag('root', 'red')] };
const HARD = { sub: 'uid 1000 · 0 caps', tags: [tag('read-only /', 'green')] };

// Assemble a step. Every option says what differs from the plain cast.
//   prod: the prod zone's sub (its PSA label); sf / ff: Storefront / Fulfillment options
//   (ff null = not deployed yet); tmp: the emptyDir is mounted; deploy: which Pod this step's
//   apply creates and whether PSA admits it ('sf' | 'ff' | 'ffDenied' | 'stg' | 'cni');
//   reach: which Pods have a red link to the node; stg / sys: show those Namespaces.
const world = ({
  prod = 'no PSA label', psaO = {}, sf = ROOT, ff = null, tmp = false,
  deploy = 'sf', reach = [], stg = null, sys = null, card: c,
}) => {
  const nodes = {
    ci: ci(),
    api: api(),
    psa: psa(psaO),
    prod: prodZone(prod),
    storefront: storefront(sf),
    ...(tmp ? { tmpVol: tmpVol() } : {}),
    ...(ff ? { fulfillment: fulfillment(ff) } : {}),
    node: node(),
    ...(stg ? { staging: stagingZone(stg.zone), checkout: checkout(stg.box) } : {}),
    ...(sys ? { kubeSystem: sysZone(sys.zone), cni: cniAgent(sys.box) } : {}),
    card: c,
  };
  const links = {
    apply: link('ci', 'api', { fromSide: 'r', toSide: 'l', tone: 'slate' }),
    admit: link('api', 'psa', { fromSide: 'b', toSide: 't', tone: 'amber' }),
    toSf: link('psa', 'storefront', { fromSide: 'r', toSide: 'l', tone: 'amber', style: deploy === 'sf' ? 'solid' : 'off' }),
    ...(ff
      ? { toFf: link('psa', 'fulfillment', { fromSide: 'r', toSide: 'l', tone: 'amber', ...(deploy === 'ffDenied' ? { style: 'fail', label: '403' } : deploy === 'ff' ? {} : { style: 'off' }) }) }
      : {}),
    ...(tmp ? { mount: link('storefront', 'tmpVol', { fromSide: 'r', toSide: 'l', tone: 'teal' }) } : {}),
    ...(reach.includes('sf') ? { sfNode: link('storefront', 'node', { fromSide: 'r', toSide: 't', tone: 'red', label: 'root on node', labelAt: 0.3 }) } : {}),
    ...(reach.includes('ff') ? { ffNode: link('fulfillment', 'node', { fromSide: 'r', toSide: 't', tone: 'red', label: 'root on node', labelAt: 0.3 }) } : {}),
    ...(stg ? { toStg: link('psa', 'checkout', { fromSide: 'b', toSide: 't', tone: 'amber', label: stg.link }) } : {}),
    ...(sys ? { cniNode: link('cni', 'node', { fromSide: 't', toSide: 'b', tone: 'slate', label: 'hostNetwork' }) } : {}),
  };
  const flows = [
    { path: ['apply'], kind: 'record', rate: 0.7 },
    { path: ['admit'], kind: 'record', rate: 0.7 },
    ...(deploy === 'sf' ? [{ path: ['toSf'], kind: 'record', rate: 0.7 }] : []),
    ...(deploy === 'ff' ? [{ path: ['toFf'], kind: 'record', rate: 0.7 }] : []),
    ...(deploy === 'ffDenied' ? [{ path: ['toFf'], kind: 'denied', rate: 0.9 }] : []),
    ...(deploy === 'stg' ? [{ path: ['toStg'], kind: 'record', rate: 0.7 }] : []),
    ...(tmp ? [{ path: ['mount'], kind: 'record', rate: 0.4 }] : []),
    ...(reach.includes('sf') ? [{ path: ['sfNode'], kind: 'fail', rate: 0.8 }] : []),
    ...(reach.includes('ff') ? [{ path: ['ffNode'], kind: 'fail', rate: 0.8 }] : []),
    ...(sys ? [{ path: ['cniNode'], kind: 'record', rate: 0.5 }] : []),
  ];
  return scene(nodes, links, flows);
};

const ENFORCED = 'enforce: restricted';
const FF_FIXED = { sub: 'uid 1000 · 0 caps', tags: [tag('writable /', 'amber')] };
const STG = { zone: 'baseline', box: { sub: 'runs as root', tags: [tag('warning', 'amber')] }, link: 'warn' };
const SYS = { zone: 'privileged', box: { tags: [tag('privileged', 'amber')] } };

const kubeSystemScene = world({
  prod: ENFORCED,
  psaO: { sub: 'per-Namespace level' },
  sf: HARD,
  tmp: true,
  ff: FF_FIXED,
  deploy: 'cni',
  stg: { ...STG, link: 'warn' },
  sys: SYS,
  card: card('dry run: kube-system → restricted', [
    '# k3s lab, existing Pods that would fail',
    '! coredns: unrestricted capabilities,',
    '!   runAsNonRoot != true, seccompProfile',
    '! metrics-server: unrestricted',
    '!   capabilities, seccompProfile',
    '# CNI agents need hostNetwork as well',
  ]),
});

export default {
  id: 'pod-security-contexts',
  title: 'SecurityContexts & Pod Security Admission',
  summary: 'Take root away from containers with securityContext, then make every Namespace insist on it with Pod Security.',
  minutes: 11,
  level: 'intermediate',
  // goal 1 is shown in step 2 (what root can reach); step 6 needs the full label key and the error text.
  checks: { ignore: ['goal-step@goal 1', 'long-text@step 6'] },
  metrics: [
    { key: 'uid', label: 'Worst UID in prod' },
    { key: 'caps', label: 'Most capabilities', better: 'lower' },
    { key: 'rwRoot', label: 'Writable root fs' },
    { key: 'psa', label: 'PSA verdict' },
  ],
  legend: [
    ['record', 'Pod spec / write'],
    ['denied', 'rejected by PSA'],
    ['fail', 'attacker reach'],
  ],
  goals: [
    { text: 'Why a container with no securityContext runs as root, and what that root can reach', step: 2 },
    { text: 'What runAsNonRoot, runAsUser, allowPrivilegeEscalation and dropping capabilities change', step: 3 },
    { text: 'How readOnlyRootFilesystem, an emptyDir and RuntimeDefault seccomp shrink an attack', step: 4 },
    { text: 'How Pod Security Admission enforces a level per Namespace with one label', step: 6 },
    { text: 'What baseline and restricted each forbid, and what neither checks', step: 7 },
    { text: 'How to roll out with warn and audit first, and where privileged has to stay', step: 8 },
  ],
  quiz: [
    {
      q: 'A Pod in <code>prod</code> (<code>enforce: restricted</code>) sets <code>runAsNonRoot</code>, <code>drop: ["ALL"]</code>, <code>allowPrivilegeEscalation: false</code> and RuntimeDefault seccomp, but not <code>readOnlyRootFilesystem</code>. What happens?',
      options: [
        'It is rejected: restricted needs a read-only root',
        'It is admitted: restricted does not check that field',
        'It is admitted, and PSA sets the root read-only',
      ],
      answer: 1,
      why: 'The restricted level has no rule about <code>readOnlyRootFilesystem</code>, and PSA only validates, it never changes a Pod. A read-only root is still worth setting; enforcing it needs your own policy (next lesson).',
    },
    {
      q: 'You label <code>prod</code> with <code>enforce: restricted</code> while Fulfillment’s root Pod is running. What happens to that Pod?',
      options: [
        'It keeps running; the label command only warns about it',
        'It is evicted at once and its Deployment is scaled to 0',
        'The kubelet restarts it as a non-root user',
      ],
      answer: 0,
      why: 'PSA checks Pods when they are created. Labelling the Namespace lists the running Pods that violate the new level as warnings and leaves them alone; their replacements will be rejected.',
    },
    {
      q: 'A Pod sets <code>runAsNonRoot: true</code> and no <code>runAsUser</code>. Its image has no <code>USER</code>, so it would run as root. What do you see?',
      options: [
        'PSA restricted rejects the Pod at the API server',
        'The container runs as nobody (UID 65534) instead',
        'The kubelet refuses to start it: CreateContainerConfigError',
      ],
      answer: 2,
      why: '<code>runAsNonRoot: true</code> satisfies restricted, so the Pod is admitted. The kubelet then sees the image would run as UID 0 and refuses: “container has runAsNonRoot and image will run as root”. Set <code>runAsUser</code> or a numeric <code>USER</code> in the image.',
    },
    {
      q: 'You want restricted on <code>staging</code>, but nobody knows how many of its manifests comply. What do you set first?',
      options: [
        'enforce: restricted, then fix whatever breaks',
        'warn and audit: restricted, enforce: baseline',
        'An exemption for staging in AdmissionConfiguration',
      ],
      answer: 1,
      why: 'warn and audit report every violation (to the client and to the audit log) without blocking anything, and they also check Deployments and other templates. Enforcing first can block a hotfix in the middle of an incident.',
    },
    {
      q: 'Why does <code>kube-system</code> stay at <code>privileged</code> while app Namespaces enforce restricted?',
      options: [
        'Its CNI agent needs hostNetwork and extra privileges',
        'PSA always skips kube-system, so a label there does nothing',
        'Control-plane Pods are checked by RBAC instead of PSA',
      ],
      answer: 0,
      why: 'Node-level agents such as Calico or Cilium need the host. kube-system is not exempt by default: in the lab a dry run of restricted on it listed CoreDNS and metrics-server as violations. Keep it privileged and let only cluster admins deploy there.',
    },
  ],
  steps: [
    {
      short: 'Root',
      chapter: 'setup',
      title: 'Storefront runs as root',
      body: [
        'Storefront runs from the official <code>node:22-alpine</code> image with no security settings in its Pod spec. The image ships a <code>node</code> user (UID 1000) but sets no <code>USER</code>, so <code>id</code> in the container prints <code>uid=0(root)</code>.',
        'That root holds 14 Linux <span class="term">capabilities</span>, the slices of root’s power the kernel checks one by one; this is containerd’s default set (CRI-O grants 9). The root filesystem is writable, and <code>Seccomp: 0</code> means no <span class="term">seccomp</span> filter, the kernel feature that blocks system calls a process should never need. The unlabelled <code>prod</code> Namespace admitted it without a word.',
      ],
      callout: {
        kind: 'tip',
        text: 'Kubernetes runs a container as whatever user its image names. An image config with no <code>User</code> means root.',
      },
      metrics: { uid: 0, caps: 14, rwRoot: 'yes', psa: 'allowed' },
      scene: world({
        sf: { sub: 'uid 0 · 14 caps', tags: [tag('root', 'slate')] },
        card: card('kubectl exec storefront -- …', [
          '$ id',
          '  uid=0(root) gid=0(root)',
          '$ grep -E "CapEff|Seccomp:" /proc/self/status',
          '  CapEff:  00000000a80425fb  (14 caps)',
          '  Seccomp: 0   (no filter)',
          '$ touch /usr/bin/x   (works)',
        ]),
      }),
    },
    {
      short: 'Breakout',
      chapter: 'problem',
      title: 'One bug away from the node',
      body: [
        'Without a user namespace, root in a container is root on the node: on the lab node, <code>ps</code> lists Storefront’s process as <code>root</code>. An attacker with code execution in Storefront builds on capabilities such as <code>DAC_OVERRIDE</code> (ignore file permissions), <code>SETUID</code> and <code>NET_RAW</code> (raw packets). The writable root lets them unpack tools.',
        'Nothing stops a manifest asking for more, either. In the unlabelled <code>default</code> Namespace the lab admitted a Pod with <code>privileged: true</code>, <code>hostPID</code> and the node’s <code>/</code> as a <code>hostPath</code> volume. From inside it read k3s’s admin client key.',
      ],
      callout: {
        kind: 'warn',
        text: 'A container is a process with namespaces and limits, not a VM. Every privilege it keeps is one less wall between an app bug and the node.',
      },
      changes: ['+ Red link Storefront → node-1: root on the node', '~ Storefront’s root tag turns red', '~ Worst UID, capabilities and writable root fs marked bad'],
      metrics: { uid: { v: 0, tone: 'bad' }, caps: { v: 14, tone: 'bad' }, rwRoot: { v: 'yes', tone: 'bad' }, psa: 'allowed' },
      scene: world({
        reach: ['sf'],
        card: card('lab: what root in a Pod can reach', [
          '$ ps   (on node-1)',
          '! root  sleep 3600   ← Storefront',
          '# privileged + hostPath / Pod, default ns:',
          '$ ls /host/var/lib/rancher/k3s/server/tls',
          '! client-admin.crt  client-admin.key …',
        ]),
      }),
    },
    {
      short: 'Non-root',
      chapter: 'solution',
      title: 'Run as UID 1000 with no capabilities',
      body: [
        'A <span class="term">securityContext</span> sets the Linux privileges of a Pod or one container; container fields override Pod fields. The team sets <code>runAsNonRoot: true</code> and <code>runAsUser: 1000</code> for the Pod, and <code>allowPrivilegeEscalation: false</code> plus <code>capabilities: {drop: ["ALL"]}</code> on the container.',
        'Now <code>id</code> prints <code>uid=1000(node)</code>, <code>CapEff</code> is all zeros, and <code>NoNewPrivs: 1</code> means setuid binaries such as <code>su</code> cannot climb back to root. The kubelet checks <code>runAsNonRoot</code> at start: with no <code>runAsUser</code>, this root image failed with <code>CreateContainerConfigError</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'Another layer: <code>hostUsers: false</code> gives the Pod its own <span class="term">user namespace</span>. In the lab, root inside mapped to host UID 3010985984. It is beta and on by default in v1.35, stable in v1.36, and needs Linux 6.3+ and containerd 2.0+ or CRI-O 1.25+.',
      },
      changes: ['+ Pod and container securityContext', '− Red link Storefront → node-1', '~ Worst UID in prod 0 → 1000', '~ Most capabilities 14 → 0'],
      metrics: { uid: { v: '1000', tone: 'good' }, caps: { v: 0, tone: 'good' }, rwRoot: { v: 'yes', tone: 'bad' }, psa: 'allowed' },
      scene: world({
        sf: { sub: 'uid 1000 · 0 caps', tags: [tag('non-root', 'green')] },
        card: card('Storefront Pod spec (excerpt)', [
          '  securityContext:          # Pod',
          '+   runAsNonRoot: true',
          '+   runAsUser: 1000',
          '  containers[0].securityContext:',
          '+   allowPrivilegeEscalation: false',
          '+   capabilities: {drop: ["ALL"]}',
        ]),
      }),
    },
    {
      short: 'Read-only',
      chapter: 'technique',
      title: 'A read-only root, a scratch volume, a seccomp filter',
      body: [
        '<code>readOnlyRootFilesystem: true</code> mounts the image read-only: <code>touch /usr/bin/x</code> now fails with “Read-only file system”, so a dropped payload has nowhere to land. Storefront still writes temp files, so an <code>emptyDir</code> volume is mounted at <code>/tmp</code>.',
        '<code>seccompProfile: {type: RuntimeDefault}</code> applies the container runtime’s seccomp profile, which blocks system calls apps rarely need. Kubernetes’ own default is <code>Unconfined</code>, which is why step 1 showed <code>Seccomp: 0</code>. Now it shows <code>2</code>, filtering.',
      ],
      callout: {
        kind: 'tip',
        text: 'The kubelet flag <code>--seccomp-default</code> (stable since v1.27) makes RuntimeDefault the default on a node. Test first: a few workloads need system calls the profile blocks.',
      },
      changes: ['+ emptyDir mounted at /tmp', '+ readOnlyRootFilesystem and RuntimeDefault seccomp', '~ Writable root fs yes → no'],
      metrics: { uid: '1000', caps: 0, rwRoot: { v: 'no', tone: 'good' }, psa: 'allowed' },
      scene: world({
        sf: HARD,
        tmp: true,
        card: card('kubectl exec storefront -- …', [
          '+ uid=1000   CapEff: 0 (none)',
          '+ NoNewPrivs: 1   Seccomp: 2',
          '$ touch /usr/bin/x',
          '+ Read-only file system',
          '$ touch /tmp/ok',
          '+ ok (emptyDir)',
        ]),
      }),
    },
    {
      short: 'Forgotten',
      chapter: 'problem',
      title: 'Fulfillment ships without a securityContext',
      body: [
        'Fulfillment, a new service, joins <code>prod</code> from another team’s template. Its manifest has no securityContext at all, review misses it, and the API server stores its Pod like any other.',
        'Harbor Shop is back to square one: a root process with 14 capabilities and a writable root filesystem, one bug away from the node. Hardening that lives in each manifest lasts only as long as every author remembers it.',
      ],
      callout: {
        kind: 'insight',
        text: 'The PodSecurity admission plugin was already running: it is on by default. With no label on a Namespace it applies the <code>privileged</code> level, which allows everything.',
      },
      changes: ['+ Fulfillment Pod in prod, admitted', '+ Red link Fulfillment → node-1', '~ Worst UID in prod 1000 → 0', '~ Most capabilities 0 → 14', '~ Writable root fs no → yes'],
      metrics: { uid: { v: 0, tone: 'bad' }, caps: { v: 14, tone: 'bad' }, rwRoot: { v: 'yes', tone: 'bad' }, psa: 'allowed' },
      scene: world({
        sf: HARD,
        tmp: true,
        ff: ROOT,
        deploy: 'ff',
        reach: ['ff'],
        card: card('kubectl exec fulfillment -- …', [
          '! uid=0(root) gid=0(root)',
          '! CapEff: 00000000a80425fb (14 caps)',
          '! Seccomp: 0',
          '# prod has no pod-security labels,',
          '# so the privileged level applies',
        ]),
      }),
    },
    {
      short: 'PSA',
      chapter: 'solution',
      title: 'One label: prod enforces restricted',
      body: [
        '<span class="term">Pod Security Admission</span> (PSA) is the built-in admission controller that checks Pods against the <span class="term">Pod Security Standards</span>. It replaced PodSecurityPolicy, removed in v1.25. A Namespace label sets the level: <code>kubectl label ns prod pod-security.kubernetes.io/enforce=restricted</code>.',
        'The label command warned that the running Fulfillment Pod violates restricted, and left it alone: PSA checks Pods as they are created. Fulfillment’s next release made a new ReplicaSet, and every Pod it tried was rejected. The old Pod keeps serving, still as root.',
      ],
      callout: {
        kind: 'tip',
        text: 'Each item in the message says what to set, such as <code>container "web" must set securityContext.capabilities.drop=["ALL"]</code>. Applying the Deployment also printed them as a warning: an unset <code>warn</code> label defaults to the enforce level.',
      },
      changes: ['~ prod labelled enforce: restricted', '+ PodSecurity → Fulfillment: new Pods rejected (403)', '~ Fulfillment’s old root Pod keeps running', '~ PSA verdict allowed → Forbidden'],
      metrics: { uid: { v: 0, tone: 'warn' }, caps: { v: 14, tone: 'warn' }, rwRoot: { v: 'yes', tone: 'warn' }, psa: { v: 'Forbidden', tone: 'good' } },
      scene: world({
        prod: ENFORCED,
        psaO: { sub: 'prod: restricted' },
        sf: HARD,
        tmp: true,
        ff: { sub: 'old Pod: uid 0', tags: [tag('rollout blocked', 'red')] },
        deploy: 'ffDenied',
        reach: ['ff'],
        card: card('ReplicaSet event: FailedCreate', [
          '  pods "fulfillment-…" is forbidden:',
          '  violates PodSecurity "restricted:latest":',
          '! allowPrivilegeEscalation != false,',
          '! unrestricted capabilities,',
          '! runAsNonRoot != true, seccompProfile',
        ]),
      }),
    },
    {
      short: 'Levels',
      chapter: 'technique',
      title: 'Three levels: privileged, baseline, restricted',
      body: [
        '<b>privileged</b> allows everything. <b>baseline</b> blocks known escalations: host namespaces, <code>privileged: true</code>, <code>hostPath</code> and host ports. It lets a Pod add only 13 capabilities, not <code>NET_RAW</code> or <code>SYS_ADMIN</code>. <b>restricted</b> adds hardening: non-root, no privilege escalation and <code>drop: ["ALL"]</code>, with only <code>NET_BIND_SERVICE</code> allowed back. It also needs RuntimeDefault or Localhost seccomp and allows eight volume types.',
        'Fulfillment sets the four fields from the error plus <code>runAsUser: 1000</code>, and is admitted. Its root stays writable: no level checks <code>readOnlyRootFilesystem</code>.',
      ],
      changes: ['~ Fulfillment fixed: Worst UID in prod 0 → 1000, Most capabilities 14 → 0', '~ PodSecurity → Fulfillment: admitted', '− Fulfillment’s old root Pod and its red link'],
      metrics: { uid: { v: '1000', tone: 'good' }, caps: { v: 0, tone: 'good' }, rwRoot: { v: 'yes', tone: 'warn' }, psa: { v: 'admitted', tone: 'good' } },
      scene: world({
        prod: ENFORCED,
        psaO: { sub: 'prod: restricted' },
        sf: HARD,
        tmp: true,
        ff: FF_FIXED,
        deploy: 'ff',
        card: card('Pod Security Standards', [
          '  level       rejects',
          '  privileged  nothing',
          '  baseline    host namespaces, hostPath,',
          '              privileged, hostPort, caps',
          '  restricted  baseline + root, escalation,',
          '              caps ≠ ALL, no seccomp',
        ]),
      }),
    },
    {
      short: 'Warn first',
      chapter: 'solution',
      title: 'Warn and audit before you enforce',
      body: [
        'Next is <code>staging</code>, where nobody knows how many manifests would fail, and enforcing blindly could block a hotfix mid-incident. The team enforces <code>baseline</code> and sets <code>warn</code> and <code>audit</code> to <code>restricted</code>. <b>warn</b> returns a warning to the client; <b>audit</b> annotates the request’s event in the audit log. Neither blocks, and both also check Deployments and other Pod templates.',
        'Checkout’s root Pod in staging was created with <code>Warning: would violate PodSecurity "restricted:latest"</code>. <code>kubectl label --dry-run=server</code> previews which running Pods a new level would reject.',
      ],
      callout: {
        kind: 'tip',
        text: 'Each mode has a <code>-version</code> label too. Pinning <code>enforce-version: v1.35</code> keeps an upgrade that tightens a level from starting to reject Pods on its own.',
      },
      changes: ['+ staging Namespace: enforce baseline, warn + audit restricted', '+ PodSecurity → Checkout: admitted with a warning'],
      metrics: { uid: '1000', caps: 0, rwRoot: { v: 'yes', tone: 'warn' }, psa: { v: 'warning', tone: 'warn' } },
      scene: world({
        prod: ENFORCED,
        psaO: { sub: 'per-Namespace level' },
        sf: HARD,
        tmp: true,
        ff: FF_FIXED,
        deploy: 'stg',
        stg: STG,
        card: card('staging labels', [
          '+ pod-security.kubernetes.io/enforce: baseline',
          '  pod-security.kubernetes.io/warn: restricted',
          '  pod-security.kubernetes.io/audit: restricted',
          '$ kubectl apply -f checkout.yaml',
          '  Warning: would violate PodSecurity …',
        ]),
      }),
    },
    {
      short: 'kube-system',
      chapter: 'tradeoff',
      title: 'Some Pods really do need the host',
      body: [
        'The CNI agent is a DaemonSet in <code>kube-system</code> that programs each node’s network. Calico’s runs <code>privileged: true</code> with <code>hostNetwork</code>; Cilium’s adds capabilities such as <code>NET_ADMIN</code> and <code>SYS_MODULE</code>. Under baseline, new nodes would get no network agent.',
        'So <code>kube-system</code> stays <code>privileged</code> and only cluster admins may deploy there, while app Namespaces enforce restricted. Host agents such as node-exporter (<code>hostPID</code>, the node’s <code>/</code>) get their own privileged Namespace, never an app one.',
      ],
      callout: {
        kind: 'warn',
        text: 'Cluster-wide exemptions (users, RuntimeClasses, Namespaces) go in the API server’s <code>AdmissionConfiguration</code>. Never exempt a controller’s ServiceAccount: anyone who can create a Deployment would then bypass PSA.',
      },
      changes: ['+ kube-system Namespace: privileged', '+ CNI agent on hostNetwork → node-1', '~ PSA verdict warning → allowed'],
      metrics: { uid: '1000', caps: 0, rwRoot: { v: 'yes', tone: 'warn' }, psa: 'allowed' },
      scene: kubeSystemScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Least privilege, enforced per Namespace',
      body: [
        `<ul class="takeaways">
          <li>With no securityContext a container runs as its image’s user, often <b>root</b> with the runtime’s default capabilities, a writable root and no seccomp filter.</li>
          <li>Set <code>runAsNonRoot</code>, a non-zero <code>runAsUser</code>, <code>allowPrivilegeEscalation: false</code> and <code>drop: ["ALL"]</code>; the kubelet refuses to start a root image under <code>runAsNonRoot</code>.</li>
          <li>Add <code>readOnlyRootFilesystem</code> with an <code>emptyDir</code> for scratch, and <b>RuntimeDefault</b> seccomp: Kubernetes’ own default is Unconfined.</li>
          <li><b>Pod Security Admission</b> checks new Pods against <b>privileged</b>, <b>baseline</b> or <b>restricted</b>, chosen by Namespace labels; it never fixes or evicts a Pod.</li>
          <li>Roll out with <b>warn</b> and <b>audit</b> first; keep <code>kube-system</code> privileged for node agents. Restricted does not require a read-only root.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Admission Webhooks &amp; ValidatingAdmissionPolicy</b>. PSA has three fixed levels; your own rules, like “root must be read-only”, need policies you write.',
      },
      metrics: { uid: '1000', caps: 0, rwRoot: { v: 'yes', tone: 'warn' }, psa: 'allowed' },
      scene: kubeSystemScene,
    },
  ],
};
