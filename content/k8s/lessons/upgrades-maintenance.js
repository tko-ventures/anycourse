import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Harbor Shop's control plane (top centre), Ops' terminal (top right), shoppers and the
// checkout Service (middle left), and a row of worker nodes. node-1…node-4 each run one Checkout Pod
// and the log-agent DaemonSet Pod; slot 5 holds node-5 (step 2) or a surge node (step 10).
// Each node zone's `sub` is its kubelet version, the control plane zone's `sub` its version.
const NX = { n1: 85, n2: 240, n3: 395, n4: 550, n5: 712 };
const CHECK = { icon: 'service', tone: 'blue' };
const AGENT = { icon: 'bell', tone: 'pink' };
const CORDON = { sub: 'cordoned', dashed: true };

const cp = (ver, o = {}) => zone(400, 80, 400, 136, 'control plane', { tone: 'blue', sub: ver, ...o });
const ctrl = (o = {}) => box(300, 96, 'kube-scheduler', { icon: 'controller', tone: 'blue', sub: '+ controller-manager', w: 176, h: 48, ...o });
const api = (o = {}) => box(500, 96, 'kube-apiserver', { icon: 'controller', tone: 'blue', w: 170, h: 48, ...o });
const ops = (label, sub, o = {}) => box(705, 76, label, { icon: 'code', tone: 'slate', sub, w: 150, h: 48, ...o });
const shoppers = (o = {}) => box(720, 184, 'Shoppers', { icon: 'users', tone: 'slate', w: 120, h: 48, ...o });
const svc = (o = {}) => box(540, 184, 'checkout Service', { icon: 'split', tone: 'blue', w: 180, h: 48, ...o });
const pdb = (o = {}) => box(95, 184, 'checkout-pdb', { icon: 'shield', tone: 'amber', sub: 'maxUnavailable: 1', w: 156, h: 48, ...o });

const node = (n, name, ver, o = {}) => zone(NX[n], 316, 140, 136, name, { tone: 'slate', sub: ver, ...o });
const pod = (n, o = {}) => box(NX[n], 300, 'Checkout', { ...CHECK, w: 132, h: 48, ...o });
const agent = (n, o = {}) => box(NX[n], 358, 'log-agent', { ...AGENT, w: 132, h: 34, ...o });
const bottom = (title, lines, o = {}) => panel(400, 442, title, lines, { w: 700, ...o });

// The four original nodes; `v` maps node → kubelet version, `o` overrides per id.
const NODES = ['n1', 'n2', 'n3', 'n4'];
const cluster = (v = {}, o = {}) => Object.fromEntries(NODES.flatMap((n, i) => [
  [n, node(n, `node-${i + 1}`, v[n] ?? 'v1.34', o[n])],
  [`p${n}`, pod(n, o[`p${n}`])],
  [`a${n}`, agent(n, o[`a${n}`])],
]));

// Links: traffic in, traffic to each Pod, Ops to the API server, the API server down to a node.
const SHIFT = { n1: -60, n2: -30, n3: 0, n4: 30, n5: 60 };
const MID = { n1: 0.4, n2: 0.4, n3: 0.4, n4: 0.4, n5: 0.4 };
const inbound = (o = {}) => link('shop', 'svc', { tone: 'slate', ...o });
const toPod = (n, o = {}) => link('svc', `p${n}`, { fromSide: 'b', toSide: 't', fromShift: SHIFT[n], mid: MID[n], ...o });
const cmd = (o = {}) => link('ops', 'api', { ...o });
const down = (n, label, o = {}) => link('api', n, { fromSide: 'b', toSide: 't', mid: 0.25, fromShift: -40, label, labelAt: 0.85, ...o });
const budget = (o = {}) => link('api', 'pdb', { fromSide: 'b', toSide: 'r', fromShift: -70, label: 'budget?', heads: 'both', ...o });

const traffic = (nodes = NODES, rate = 2.4) => [
  { path: ['in'], kind: 'http', rate: 1.6 },
  { paths: nodes.map((n) => [`t${n}`]), kind: 'http', rate },
];
const links4 = (o = {}) => Object.fromEntries(NODES.map((n) => [`t${n}`, toPod(n, o[n])]));

// Steps 11 and 12 share a scene: every node on 1.35.
const doneScene = scene(
  {
    cp: cp('v1.35'),
    ctrl: ctrl(),
    api: api({ sub: 'v1.35' }),
    ops: ops('Ops · kubectl', 'v1.35 client'),
    shop: shoppers(),
    svc: svc({ sub: '4 ready endpoints' }),
    ...cluster({ n1: 'v1.35', n2: 'v1.35', n3: 'v1.35', n4: 'v1.35' }),
    rule: bottom('Next deadlines (kubernetes.io, aws.amazon.com/eks)', [
      '! 2026-12-28 1.35 maintenance mode · 2027-02-28 end of life',
      '> next rounds: 1.35 → 1.36, then 1.36 → 1.37',
      '# EKS: 14 months standard + 12 extended ($0.60 vs $0.10 per hour)',
    ]),
  },
  { in: inbound(), ...links4() },
  traffic(),
);

export default {
  id: 'upgrades-maintenance',
  title: 'Node Drains, Skew Policy & Zero-Downtime Upgrades',
  summary: 'Upgrade one minor at a time: control plane first, then drain and upgrade the nodes one by one.',
  minutes: 12,
  level: 'advanced',
  metrics: [
    { key: 'cpVer', label: 'Control plane' },
    { key: 'nodeVer', label: 'Kubelets' },
    { key: 'skew', label: 'Version skew' },
    { key: 'failed', label: 'Failed requests', unit: '%', better: 'lower' },
    { key: 'support', label: 'Patches until' },
  ],
  legend: [
    ['http', 'Checkout request'],
    ['fail', 'failed request / refused'],
    ['meta', 'API call'],
    ['denied', 'eviction'],
  ],
  goals: [
    { text: 'Why Kubernetes releases and support windows make upgrades a routine', step: 1 },
    { text: 'The version skew policy: which component goes first and how far each may lag', step: 3 },
    { text: 'How to find removed and deprecated APIs before an upgrade', step: 5 },
    { text: 'Why a node is drained before its kubelet is upgraded, and what the drain flags cost', step: 8 },
    { text: 'In-place, surge and blue-green node upgrades', step: 10 },
  ],
  // Goal 2 spans steps 2–3: step 2 names the skew policy, step 3 gives its upgrade order (step 6 its limits).
  checks: { ignore: ['goal-step@goal 2'] },
  quiz: [
    {
      q: 'Harbor Shop’s API server is on 1.35 and a few nodes still run kubelet 1.32. The team wants 1.36. What must happen first?',
      options: [
        'Upgrade the control plane: kubelets may be three minors behind',
        'Move the 1.32 nodes to 1.33 or newer, then upgrade the control plane',
        'Upgrade the 1.32 kubelets straight to 1.36 before the control plane',
      ],
      answer: 1,
      why: 'Under a 1.36 API server, 1.32 would be four minors behind, outside the policy. Those nodes must move first, but never past the API server: a 1.36 kubelet under a 1.35 API server is newer than it.',
    },
    {
      q: 'A cluster with one API server is on 1.35 and must reach 1.37. Which plan follows the skew policy?',
      options: [
        '1.35 → 1.37 directly: with a single API server there is no skew',
        'Nodes to 1.37 first, then the control plane, to avoid old kubelets',
        'Control plane 1.35 → 1.36, then 1.36 → 1.37, nodes after each round or later',
      ],
      answer: 2,
      why: 'kube-apiserver must not skip minor versions, even in a single-instance cluster. Kubelets may follow later, as long as they stay within three minors and never get ahead of the API server.',
    },
    {
      q: '<code>node-1</code> is rebooted without a drain. Why do about a quarter of Checkout requests fail for most of a minute?',
      options: [
        'The EndpointSlice still lists the dead Pod as ready until the node is marked NotReady',
        'The PodDisruptionBudget blocks the Service from removing the Pod',
        'kube-proxy stops routing to every Pod while one node is unreachable',
      ],
      answer: 0,
      why: 'Nobody told the API server the Pod is gone. Traffic keeps going to it until kube-controller-manager marks the node NotReady (after the 50 s grace period) and the endpoint is marked not ready. A drain removes the Pod gracefully first.',
    },
    {
      q: '<code>kubectl drain node-2</code> stops with “cannot delete Pods with local storage”. What does adding <code>--delete-emptydir-data</code> do?',
      options: [
        'Copies each emptyDir volume to the node the Pod is recreated on',
        'Evicts those Pods too; their emptyDir contents are deleted with them',
        'Skips those Pods and leaves them running on the cordoned node',
      ],
      answer: 1,
      why: 'An emptyDir lives and dies with its Pod on that node. The flag only says you accept losing it; the replacement starts with an empty directory.',
    },
    {
      q: 'Harbor Shop’s pool has no spare capacity. Which node upgrade keeps all four nodes’ worth of capacity throughout?',
      options: [
        'In place, one node at a time, with a PodDisruptionBudget',
        'Surge with maxSurge 1 and maxUnavailable 0',
        'In place, two nodes at a time to finish sooner',
      ],
      answer: 1,
      why: 'Surge adds a new node and waits for it to be ready before draining an old one, so capacity never drops; you pay for one extra node meanwhile. In place always runs at least one node short.',
    },
  ],
  steps: [
    {
      short: 'Out of date',
      chapter: 'setup',
      title: 'Harbor Shop runs a release that no longer gets patches',
      body: [
        'Harbor Shop’s control plane and the kubelets on <code>node-1</code> to <code>node-4</code> all run Kubernetes 1.34. Versions are <code>major.minor.patch</code>. A new <span class="term">minor version</span> ships about three times a year. Each gets <span class="term">patch releases</span> (bug and security fixes) for about 14 months: 12 standard, then 2 in maintenance mode.',
        '1.34’s last patch was 1.34.13, and it reached end of life on 27 October 2026. As of December 2026 the project maintains 1.35, 1.36 and 1.37, with 1.38 due on 16 December. The team plans the move to 1.35.',
      ],
      callout: { kind: 'insight', text: 'An upgrade is not a one-off project. With a new minor every four months or so, a cluster that stands still falls out of support within about a year.' },
      metrics: { cpVer: '1.34', nodeVer: '1.34', skew: 'none', failed: 0, support: { v: 'ended', tone: 'bad' } },
      scene: scene(
        {
          cp: cp('v1.34', { tags: [tag('end of life', 'red')] }),
          ctrl: ctrl(),
          api: api(),
          ops: ops('Ops · kubectl', 'v1.33 client'),
          shop: shoppers(),
          svc: svc({ sub: '4 ready endpoints' }),
          ...cluster(),
          rule: bottom('Kubernetes releases (kubernetes.io, December 2026)', [
            '! 1.34  end of life 2026-10-27 (last patch 1.34.13)',
            '+ 1.35 until 2027-02-28 · 1.36 until 2027-06-28',
            '+ 1.37 until 2027-10-28 · 1.38 due 2026-12-16',
          ]),
        },
        { in: inbound(), ...links4() },
        traffic(),
      ),
    },
    {
      short: 'Newer kubelet',
      chapter: 'problem',
      title: 'A new node joins with a kubelet newer than the API server',
      body: [
        'A traffic spike needs a fifth node. Ops builds <code>node-5</code> from the newest node image, which ships kubelet 1.35, and joins it to the 1.34 cluster. In the lab nothing complained: the node registered and turned Ready.',
        'That is the trap. The <span class="term">version skew policy</span>, the version gaps Kubernetes supports between its components, says <code>kubelet</code> must never be newer than <code>kube-apiserver</code>. Nobody tests a 1.35 kubelet against a 1.34 API server, so any bug in that pairing is yours to find.',
      ],
      callout: { kind: 'warn', text: 'Nothing in the cluster stops this. Pin the kubelet version in node images and autoscaler templates, and check it with <code>kubectl get nodes</code>.' },
      changes: [
        '+ node-5 with kubelet 1.35 and a fifth Checkout Pod',
        '~ Kubelets 1.34 → 1.34–1.35, Version skew none → +1 newer',
      ],
      metrics: { cpVer: '1.34', nodeVer: '1.34–1.35', skew: { v: '+1 newer', tone: 'bad' }, failed: 0, support: { v: 'ended', tone: 'bad' } },
      scene: scene(
        {
          cp: cp('v1.34'),
          ctrl: ctrl(),
          api: api(),
          ops: ops('Ops · kubectl', 'v1.33 client'),
          shop: shoppers(),
          svc: svc({ sub: '5 ready endpoints' }),
          ...cluster(),
          n5: node('n5', 'node-5', 'v1.35'),
          pn5: pod('n5', { sub: 'kubelet newer' }),
          an5: agent('n5'),
          rule: bottom('$ kubectl get nodes   (lab, k3s)', [
            '# control-plane   Ready   v1.34.13+k3s1',
            '# node-1 … node-4   Ready   v1.34.13+k3s1',
            '! node-5   Ready   v1.35.11+k3s1   ← newer than the API server',
          ]),
        },
        { in: inbound(), ...links4(), tn5: toPod('n5') },
        traffic([...NODES, 'n5']),
      ),
    },
    {
      short: 'Order',
      chapter: 'solution',
      title: 'Control plane first, then nodes, one minor at a time',
      body: [
        'Ops drains and removes <code>node-5</code> and writes the upgrade order down from the policy. First <code>kube-apiserver</code>, every instance. Then <code>kube-controller-manager</code> and <code>kube-scheduler</code>, in any order. Then the nodes, one at a time: drain, upgrade kubelet and <code>kube-proxy</code>, bring it back. kubectl may be one minor older or newer than the API server, so upgrade it alongside.',
        'Each round moves one minor version. 1.34 → 1.36 means 1.34 → 1.35 → 1.36, even with a single API server. The project recommends starting from the newest patch of the current minor and going to the newest patch of the next.',
      ],
      callout: { kind: 'tip', text: 'Every step of this order keeps each component no newer than the API servers it talks to. That is why the API server always goes first.' },
      changes: [
        '− node-5 with its Checkout and log-agent Pods (drained, removed)',
        '+ Upgrade order on the control plane and nodes',
        '~ Kubelets 1.34–1.35 → 1.34, Version skew +1 newer → none',
      ],
      metrics: { cpVer: '1.34', nodeVer: '1.34', skew: 'none', failed: 0, support: { v: 'ended', tone: 'bad' } },
      scene: scene(
        {
          cp: cp('v1.34'),
          ctrl: ctrl({ tags: [tag('2nd', 'blue')] }),
          api: api({ tags: [tag('1st', 'blue')] }),
          ops: ops('Ops · kubectl', 'v1.33 client', { tags: [tag('±1 minor', 'blue')] }),
          shop: shoppers(),
          svc: svc({ sub: '4 ready endpoints' }),
          ...cluster({ n1: '3rd', n2: '3rd', n3: '3rd', n4: '3rd' }),
          rule: bottom('Upgrade order (Kubernetes version skew policy)', [
            '> 1 kube-apiserver (all instances) · 2 controller-manager, scheduler',
            '> 3 each node: drain → kubelet + kube-proxy → uncordon',
            '! never skip a minor: 1.34 → 1.35 → 1.36',
          ]),
        },
        { in: inbound(), ...links4() },
        traffic(),
      ),
    },
    {
      short: 'Removed API',
      chapter: 'problem',
      title: 'A removed API version fails every apply that uses it',
      body: [
        'Before touching the control plane, Ops checks what the new version drops. Old beta API versions are retired: each has a release from which it is no longer served, listed in the Kubernetes deprecation guide. After that, every manifest still using it fails to apply, and a GitOps sync containing one stays failed. In the lab, an old Ingress written for <code>extensions/v1beta1</code> (removed in 1.22) got <code>no matches for kind</code>.',
        '1.35 removes no built-in API version: the guide’s latest removals are in 1.32. But add-ons can drop their own CRD versions, and nodes change too.',
      ],
      callout: { kind: 'warn', text: 'Read the release notes for node changes. kubelet 1.35 defaults <code>failCgroupV1</code> to true and will not start on a cgroup v1 host; in 1.34 the default was false.' },
      changes: [
        '− Upgrade order labels',
        '+ GitOps sync applying an old manifest',
        '+ Rejected apply between GitOps sync and kube-apiserver',
      ],
      metrics: { cpVer: '1.34', nodeVer: '1.34', skew: 'none', failed: 0, support: { v: 'ended', tone: 'bad' } },
      scene: scene(
        {
          cp: cp('v1.34'),
          ctrl: ctrl(),
          api: api({ sub: 'version not served' }),
          ops: ops('GitOps sync', 'ingress-old.yaml', { tags: [tag('sync failed', 'red')] }),
          shop: shoppers(),
          svc: svc({ sub: '4 ready endpoints' }),
          ...cluster(),
          rule: bottom('$ kubectl apply -f ingress-old.yaml   (lab)', [
            '! no matches for kind "Ingress" in version "extensions/v1beta1"',
            '# extensions/v1beta1 Ingress: not served since 1.22',
            '+ networking.k8s.io/v1 Ingress: served',
          ]),
        },
        { in: inbound(), ...links4(), cmd: cmd({ style: 'fail' }) },
        [...traffic(), { path: ['cmd'], kind: 'fail', rate: 0.8 }],
      ),
    },
    {
      short: 'Find usage',
      chapter: 'solution',
      title: 'The API server reports every deprecated call',
      body: [
        'A <span class="term">deprecated API</span> version still works but is marked for removal. kube-apiserver reports each call to one in three ways: a warning back to the client, the <code>apiserver_requested_deprecated_apis</code> metric, and an annotation in the audit log.',
        'In the lab, listing Endpoints printed the warning below and set the metric for <code>endpoints</code> <code>v1</code>. Its <code>removed_release</code> label names the release that removes the version; here it is empty: no removal is scheduled. Ops rewrites old files with the <code>kubectl convert</code> plugin (installed separately) before the upgrade.',
      ],
      callout: { kind: 'tip', text: 'The metric names the API, not the caller. In the lab it was set again within seconds of an API server restart, by something inside the cluster. The audit log entries carry the user and user agent that made the call.' },
      changes: [
        '~ GitOps sync → Ops · kubectl, manifest rewritten',
        '+ Deprecation warning on the reply from kube-apiserver',
        '~ kube-apiserver warns and counts deprecated calls',
      ],
      metrics: { cpVer: '1.34', nodeVer: '1.34', skew: 'none', failed: 0, support: { v: 'ended', tone: 'bad' } },
      scene: scene(
        {
          cp: cp('v1.34'),
          ctrl: ctrl(),
          api: api({ sub: 'warns + counts' }),
          ops: ops('Ops · kubectl', 'get endpoints', { tags: [tag('Warning', 'amber')] }),
          shop: shoppers(),
          svc: svc({ sub: '4 ready endpoints' }),
          ...cluster(),
          rule: bottom('Deprecated API use (lab, k3s 1.34)', [
            '! Warning: v1 Endpoints is deprecated in v1.33+; use discovery.k8s.io/v1 EndpointSlice',
            '> apiserver_requested_deprecated_apis{group="", version="v1",',
            '>   resource="endpoints", subresource="", removed_release=""} 1',
          ]),
        },
        { in: inbound(), ...links4(), cmd: cmd({ heads: 'both' }) },
        [...traffic(), { path: ['cmd'], kind: 'meta', bounce: true, back: 'meta', rate: 0.8 }],
      ),
    },
    {
      short: 'Control plane',
      chapter: 'technique',
      title: 'Control plane on 1.35; the 1.34 kubelets keep working',
      body: [
        'Ops upgrades the control plane to 1.35. In the lab, with a single server, the API was back within 6 seconds. A client calling Checkout every 0.2 s saw 0 failures in 146 requests. Running Pods, kubelets and kube-proxy rules carry on without the API server.',
        'The kubelets are now one minor behind, which the policy allows. On Ops’ 1.33 client, now two behind, <code>kubectl version</code> warns that the difference “exceeds the supported minor version skew of +/-1”.',
      ],
      callout: { kind: 'warn', text: 'Kubelets three minors behind block the next control plane upgrade: 1.32 nodes under a 1.35 API server must move before 1.36.' },
      changes: [
        '~ Control plane 1.34 → 1.35',
        '+ Skew table for kube-apiserver 1.35',
        '~ kubectl 1.33 now two minors behind: warning',
        '~ Version skew none → −1 minor, Patches until ended → Feb 2027',
      ],
      metrics: { cpVer: '1.35', nodeVer: '1.34', skew: '−1 minor', failed: 0, support: { v: 'Feb 2027', tone: 'good' } },
      scene: scene(
        {
          cp: cp('v1.35', { tags: [tag('upgraded', 'green')] }),
          ctrl: ctrl(),
          api: api({ sub: 'v1.35' }),
          ops: ops('Ops · kubectl', 'v1.33 client', { tags: [tag('skew warning', 'amber')] }),
          shop: shoppers(),
          svc: svc({ sub: '4 ready endpoints' }),
          ...cluster(),
          rule: bottom('Supported with kube-apiserver at 1.35', [
            '+ kube-controller-manager, kube-scheduler: 1.35 or 1.34',
            '+ kubelet, kube-proxy: 1.32 to 1.35, never newer',
            '+ kubectl: 1.34 to 1.36 · HA API servers: within one minor',
          ]),
        },
        { in: inbound(), ...links4(), cmd: cmd({ tone: 'amber' }) },
        [...traffic(), { path: ['cmd'], kind: 'meta', rate: 0.6 }],
      ),
    },
    {
      short: 'Hard reboot',
      chapter: 'problem',
      title: 'Rebooting node-1 without a drain fails a quarter of requests',
      body: [
        'Now the nodes. On <code>node-1</code> someone upgrades the kubelet package and reboots. Its Checkout Pod dies with the machine, but nothing tells the API server. The EndpointSlice still lists the Pod as ready, and every kube-proxy keeps sending it a share of traffic.',
        'In the lab (node container killed) 28 of 115 requests failed, 24%, over 52 s. Then <code>kube-controller-manager</code> marked the node <code>NotReady</code>, once its <code>--node-monitor-grace-period</code> of 50 s had passed.',
      ],
      callout: { kind: 'warn', text: 'The policy rules this out anyway: drain a node before a minor kubelet upgrade, because in-place minor upgrades are not supported.' },
      changes: [
        '− Skew table, kubectl warning',
        '~ node-1 down: its Checkout Pod gone, endpoint still listed',
        '~ Failed requests 0% → 24%',
      ],
      metrics: { cpVer: '1.35', nodeVer: '1.34', skew: '−1 minor', failed: { v: 24, tone: 'bad' }, support: { v: 'Feb 2027', tone: 'good' } },
      scene: scene(
        {
          cp: cp('v1.35'),
          ctrl: ctrl(),
          api: api({ sub: 'node-1 still Ready' }),
          ops: ops('Ops · ssh', 'reboot node-1'),
          shop: shoppers(),
          svc: svc({ sub: '4 endpoints, 1 dead', state: 'hot' }),
          ...cluster({}, {
            n1: { state: 'down', sub: 'rebooting' },
            pn1: { tone: 'red', sub: 'killed' },
            an1: { state: 'dim' },
          }),
          rule: bottom('Client calling Checkout every 0.2 s (lab)', [
            '! 0–52 s: 28 of 115 requests failed (1 s timeout)',
            '# 50 s: node-1 NotReady → endpoint marked not ready',
            '+ from 52 s: 0 failures on the other 3 Pods',
          ]),
        },
        { in: inbound(), ...links4({ n1: { style: 'fail' } }) },
        [
          { path: ['in'], kind: 'http', rate: 1.6 },
          { paths: [['tn1'], ['tn2'], ['tn3'], ['tn4']], kind: 'http', rate: 2.4 },
          { path: ['tn1'], kind: 'fail', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Drain',
      chapter: 'solution',
      title: 'Cordon, drain, then upgrade',
      body: [
        'As in the taints lesson, <code>kubectl drain</code> cordons the node (<code>kubectl get nodes</code> shows <code>SchedulingDisabled</code>), then evicts its Pods through the Eviction API. Each controller recreates its Pod elsewhere, and drain waits for each one to shut down gracefully.',
        'Plain <code>kubectl drain node-1</code> refused in the lab. DaemonSet Pods need <code>--ignore-daemonsets</code> (they stay, since their controller ignores cordons), and Pods with an emptyDir need <code>--delete-emptydir-data</code>. With both flags the drain took 17 s, with 0 failed requests.',
      ],
      callout: { kind: 'warn', text: '<code>--delete-emptydir-data</code> means what it says: an emptyDir is deleted with its Pod. A cache there starts cold on the new node. Data that must survive belongs on a PersistentVolume.' },
      changes: [
        '~ node-1 back up, then cordoned and drained',
        '− Checkout Pod on node-1 (evicted; its replacement runs on node-3)',
        '~ log-agent stays on node-1 (DaemonSet Pods are skipped)',
        '~ Failed requests 24% → 0%',
      ],
      metrics: { cpVer: '1.35', nodeVer: '1.34', skew: '−1 minor', failed: 0, support: { v: 'Feb 2027', tone: 'good' } },
      scene: scene(
        {
          cp: cp('v1.35'),
          ctrl: ctrl(),
          api: api({ sub: 'pods/eviction' }),
          ops: ops('kubectl drain', 'node-1'),
          shop: shoppers(),
          svc: svc({ sub: '4 ready endpoints' }),
          ...cluster({}, {
            n1: CORDON,
            pn1: { state: 'dim', sub: 'evicted' },
            pn3: { label: 'Checkout ×2', sub: '+ replacement' },
          }),
          rule: bottom('$ kubectl drain node-1 --ignore-daemonsets --delete-emptydir-data', [
            '# Warning: ignoring DaemonSet-managed Pods: default/log-agent-…',
            '> evicting pod default/checkout-… · pod/checkout-… evicted',
            '+ node/node-1 drained · 0 failed requests (Pod shuts down gracefully)',
          ]),
        },
        { in: inbound(), ...links4({ n1: { style: 'off' } }), cmd: cmd(), ev: down('n1', 'evict') },
        [
          { path: ['in'], kind: 'http', rate: 1.6 },
          { paths: [['tn2'], ['tn3'], ['tn4'], ['tn3']], kind: 'http', rate: 2.4 },
          { path: ['cmd', 'ev'], kind: 'denied', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Node by node',
      chapter: 'technique',
      title: 'Upgrade, uncordon, next node, with the budget as a brake',
      body: [
        'With <code>node-1</code> empty, Ops upgrades its kubelet to 1.35 and runs <code>kubectl uncordon node-1</code>. It stays empty: nothing moves Pods back. Then <code>node-2</code> is drained the same way.',
        'A script that moves on too fast is caught by <code>checkout-pdb</code> (<code>maxUnavailable: 1</code>), the PodDisruptionBudget from the taints lesson. In a lab run with two Checkout Pods on one node, the second eviction got 429 and drain retried it 5 s later.',
      ],
      callout: { kind: 'tip', text: 'A budget that allows nothing (<code>maxUnavailable: 0</code>) stalls every drain. Give automated drains a <code>--timeout</code> so a blocked node fails loudly.' },
      changes: [
        '~ node-1 kubelet 1.34 → 1.35, uncordoned, still empty',
        '+ checkout-pdb, checked by kube-apiserver before each eviction (3 ready: 0 allowed)',
        '~ node-2 cordoned and draining; its Checkout Pod evicted',
        '~ Kubelets 1.34 → 1.34–1.35',
      ],
      metrics: { cpVer: '1.35', nodeVer: '1.34–1.35', skew: '−1 minor', failed: 0, support: { v: 'Feb 2027', tone: 'good' } },
      scene: scene(
        {
          cp: cp('v1.35'),
          ctrl: ctrl(),
          api: api({ sub: 'pods/eviction' }),
          ops: ops('kubectl drain', 'node-2'),
          pdb: pdb({ tags: [tag('allowed: 0', 'red')] }),
          shop: shoppers(),
          svc: svc({ sub: '3 ready endpoints' }),
          ...cluster({ n1: 'v1.35' }, {
            pn1: { state: 'dim', sub: 'empty' },
            n2: CORDON,
            pn2: { state: 'dim', sub: 'evicted' },
            pn3: { label: 'Checkout ×2' },
            pn4: { label: 'Checkout ×2', sub: '+ replacement' },
          }),
          rule: bottom('Draining with a budget (lab, two Pods on one node)', [
            '> evicting pod default/checkout-… (×2)',
            '! error when evicting … (will retry after 5s):',
            '!   Cannot evict pod as it would violate the pod\'s disruption budget.',
            '+ both evicted · node drained in 17 s',
          ]),
        },
        {
          in: inbound(),
          ...links4({ n1: { style: 'off' }, n2: { style: 'off' } }),
          cmd: cmd(),
          bg: budget({ tone: 'amber' }),
          ev: down('n2', 'evict', { fromShift: 0, labelAt: 0.95 }),
        },
        [
          { path: ['in'], kind: 'http', rate: 1.6 },
          { paths: [['tn3'], ['tn4']], kind: 'http', rate: 2.4 },
          { path: ['bg'], kind: 'meta', bounce: true, back: 'meta', rate: 0.6 },
          { path: ['cmd', 'ev'], kind: 'denied', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Surge',
      chapter: 'tradeoff',
      title: 'In place, surge or blue-green',
      body: [
        'Upgrading in place needs spare room: while a node drains, the cluster runs one node short. Managed node pools offer two other ways. A <span class="term">surge upgrade</span> (GKE’s default: <code>maxSurge: 1</code>, <code>maxUnavailable: 0</code>) adds a node on the new version and waits until it is ready. Then it cordons, drains and deletes an old one. Capacity never drops.',
        'A <span class="term">blue-green upgrade</span> creates a whole new pool and cordons the old one. It drains the old pool in batches, soaks (1 hour by default), then deletes it. Rolling back during the drain uncordons the old pool. Both cost extra nodes while they run.',
      ],
      callout: { kind: 'warn', text: 'GKE respects PodDisruptionBudgets for up to one hour during a surge upgrade, then evicts the rest by force. A budget that never allows eviction only delays a managed upgrade.' },
      changes: [
        '~ node-2: drained and replaced instead of upgraded in place',
        '+ Surge node node-5 with kubelet 1.35, Checkout replacement on it',
        '~ node-1 gets a Checkout Pod again; node-3 and node-4 back to one each (illustrative)',
        '− checkout-pdb (still in force, not drawn)',
      ],
      metrics: { cpVer: '1.35', nodeVer: '1.34–1.35', skew: '−1 minor', failed: 0, support: { v: 'Feb 2027', tone: 'good' } },
      scene: scene(
        {
          cp: cp('v1.35'),
          ctrl: ctrl(),
          api: api({ sub: 'pods/eviction' }),
          ops: ops('Node pool', 'maxSurge 1'),
          shop: shoppers(),
          svc: svc({ sub: '4 ready endpoints' }),
          ...cluster({ n1: 'v1.35' }, {
            pn1: { sub: 'in use again' },
            n2: CORDON,
            pn2: { state: 'dim', sub: 'evicted' },
            an2: { state: 'dim' },
          }),
          n5: node('n5', 'node-5', 'v1.35'),
          pn5: pod('n5', { sub: 'surge node' }),
          an5: agent('n5'),
          rule: bottom('Node pool strategies (GKE docs)', [
            '# in place: drain → upgrade → uncordon · capacity −1 node',
            '+ surge: new node ready → drain old → delete · capacity kept',
            '+ blue-green: new pool → drain old in batches → soak 1 h → delete',
          ]),
        },
        {
          in: inbound(),
          ...links4({ n2: { style: 'off' } }),
          tn5: toPod('n5'),
          ev: down('n2', 'evict', { fromShift: 0 }),
        },
        [
          { path: ['in'], kind: 'http', rate: 1.6 },
          { paths: [['tn1'], ['tn3'], ['tn4'], ['tn5']], kind: 'http', rate: 2.4 },
          { path: ['ev'], kind: 'denied', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Treadmill',
      chapter: 'insight',
      title: 'Done, and the next round is already due',
      body: [
        'Every node now runs kubelet 1.35: skew none, no failed requests. It buys little time. 1.35 enters maintenance mode on 28 December 2026 and loses patches on 28 February 2027. Since minors cannot be skipped, reaching 1.37 takes two more full rounds.',
        'Managed services sell time. On EKS a version gets 14 months of standard support, then 12 months of <span class="term">extended support</span>. That costs $0.60 per cluster-hour instead of $0.10, about $4,380 more per cluster per year. When that ends, EKS upgrades the control plane itself and leaves the nodes behind.',
      ],
      callout: { kind: 'tip', text: 'Rehearse each upgrade on a staging cluster with the same add-ons, and keep the runbook. You will run it about three times a year.' },
      changes: [
        '~ node-2 to node-4 replaced by 1.35 surge nodes (drawn in their slots)',
        '− node-5 with its Checkout and log-agent Pods (now in slot 2)',
        '~ Kubelets 1.34–1.35 → 1.35, Version skew −1 minor → none',
        '+ The next deadlines',
      ],
      metrics: { cpVer: '1.35', nodeVer: '1.35', skew: 'none', failed: 0, support: { v: 'Feb 2027', tone: 'warn' } },
      scene: doneScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Upgrades without surprises',
      body: [
        `<ul class="takeaways">
          <li><b>Cadence:</b> about three minors a year, each patched for about 14 months. Plan an upgrade every few months, not a project every few years.</li>
          <li><b>Order:</b> kube-apiserver first, then controller-manager and scheduler, then nodes; kubectl alongside. One minor per round, never skipped.</li>
          <li><b>Skew:</b> kubelet and kube-proxy never newer than the API server and at most three minors older; controllers one older; kubectl one either way.</li>
          <li><b>APIs:</b> check the deprecation guide, the client warnings and <code>apiserver_requested_deprecated_apis</code> before upgrading, and read the release notes for node changes.</li>
          <li><b>Nodes:</b> drain before a kubelet upgrade (with a PDB as the brake), or let surge and blue-green pools replace nodes without losing capacity.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Multi-Tenancy, Resource Quotas &amp; Cost Allocation</b>. One cluster, many teams, and who pays for what.' },
      metrics: { cpVer: '1.35', nodeVer: '1.35', skew: 'none', failed: 0, support: { v: 'Feb 2027', tone: 'warn' } },
      scene: doneScene,
    },
  ],
};
