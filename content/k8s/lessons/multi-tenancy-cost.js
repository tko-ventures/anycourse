import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: analytics CI and kube-apiserver top left, OpenCost and the cloud bill top right.
// One Harbor Shop cluster below with two team namespaces (team-checkout, team-analytics), a side
// panel to the right (booked vCPU, later cost), and a bottom panel for manifests and errors.
// From step 9 a third tenant, partner-plugins, takes the right-hand side.
// Every vCPU, price and Pod count is illustrative: 4 nodes × 8 vCPU, $30 per vCPU-month.
// The metrics follow team-analytics only. "Idle of requested" = (requested − used) ÷ requested.
const CHECK = { icon: 'service', tone: 'blue' };
const STORE = { icon: 'cart', tone: 'orange' };
const ANALYTICS = { icon: 'chart', tone: 'violet' };
const POLICY = { icon: 'shield', tone: 'amber' };
const PARTNER = { icon: 'code', tone: 'slate' };

const ci = (o = {}) => box(92, 50, 'analytics CI', { icon: 'code', tone: 'slate', sub: 'kubectl apply', w: 160, h: 50, ...o });
const api = (o = {}) => box(300, 50, 'kube-apiserver', { icon: 'controller', tone: 'blue', sub: 'admission', w: 190, h: 50, ...o });
const oc = (o = {}) => box(528, 50, 'OpenCost', { icon: 'chart', tone: 'pink', sub: 'aggregate=namespace', w: 170, h: 50, ...o });
const bill = (sub, o = {}) => box(720, 50, 'Cloud bill', { icon: 'cloud', tone: 'slate', sub, w: 140, h: 50, ...o });

const cluster = (sub, o = {}) => zone(270, 221, 500, 250, 'Harbor Shop cluster', { tone: 'slate', sub, ...o });
const wideCluster = (sub) => zone(400, 221, 760, 250, 'Harbor Shop cluster', { tone: 'slate', sub });
const nsC = (o = {}) => zone(145, 230, 230, 200, 'team-checkout', { tone: 'blue', ...o });
const nsA = (o = {}) => zone(395, 230, 230, 200, 'team-analytics', { tone: 'teal', ...o });

const pod = (x, y, label, look, sub, o = {}) => box(x, y, label, { ...look, sub, w: 200, h: 46, ...o });
const co = (label, sub, o = {}) => pod(145, 182, label, CHECK, sub, o);
const sf = (o = {}) => pod(145, 274, 'Storefront', STORE, 'web', o);
const an = (label, sub, o = {}) => pod(395, 182, label, ANALYTICS, sub, o);
const pol = (label, sub, o = {}) => pod(395, 274, label, POLICY, sub, o);

const side = (title, lines, o = {}) => panel(660, 221, title, lines, { w: 220, ...o });
const bottom = (title, lines, o = {}) => panel(400, 428, title, lines, { w: 740, ...o });

const sub = (o = {}) => link('ci', 'api', { ...o });
const adm = (o = {}) => link('api', 'an', { fromSide: 'b', toSide: 't', mid: 0.15, toShift: -40, ...o });
const reads = (o = {}) => link('oc', 'an', { fromSide: 'b', toSide: 't', mid: 0.15, toShift: 40, style: 'dashed', ...o });
const prices = (o = {}) => link('oc', 'bill', { ...o });

// The top row and the two team namespaces, as they stand from step 7 on.
const top = (o = {}) => ({
  ci: ci(o.ci),
  api: api(o.api),
  bill: bill(o.bill || '$960 / month'),
});
const teams = (o = {}) => ({
  nsC: nsC(o.nsC),
  co: co('Checkout ×6', 'team total 14 vCPU', o.co),
  sf: sf(o.sf),
  nsA: nsA(o.nsA),
  an: an('ingest ×8', 'req 1 vCPU · uses ~500m', o.an),
  pol: pol('Quota + LimitRange', 'requests.cpu 8/8', o.pol),
});

// Step 10 and the recap: the partner plugins in a cluster of their own.
const hardScene = scene(
  {
    ...top(),
    cluster: cluster('two trusted teams'),
    ...teams(),
    pc: zone(660, 221, 240, 250, 'partner cluster', { tone: 'orange', sub: 'separate' }),
    pp: pod(660, 182, 'Partner plugins', PARTNER, 'third-party code', { tags: [tag('isolated', 'green')] }),
    sbx: pod(660, 274, 'gVisor or Kata', { icon: 'lock', tone: 'amber' }, 'RuntimeClass (optional)'),
    note: bottom('Options, from soft to hard', [
      '# namespace + kit: shared API server, nodes and kernel · cost ≈ 0',
      '> vCluster: own API server and data store · shared nodes by default',
      '> RuntimeClass sandbox: own kernel per Pod · shared API server',
      '+ separate cluster: nothing shared · a whole cluster to run',
    ]),
  },
  { sub: sub(), adm: adm() },
  [{ path: ['sub', 'adm'], kind: 'meta', rate: 0.6 }],
);

export default {
  id: 'multi-tenancy-cost',
  title: 'Multi-Tenancy, Resource Quotas & Cost Allocation',
  summary: 'Share one cluster between teams: cap each namespace, bill by requests, and know when to split clusters.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'reqCpu', label: 'Analytics requests', unit: 'vCPU', better: 'lower' },
    { key: 'usedCpu', label: 'Analytics usage', unit: 'vCPU' },
    { key: 'wastePct', label: 'Idle of requested', unit: '%', better: 'lower' },
    { key: 'blocked', label: 'Pods rejected', better: 'lower' },
  ],
  legend: [
    ['meta', 'Pod create'],
    ['denied', 'rejected (403)'],
    ['watch', 'cost reads'],
    ['fail', 'container escape'],
  ],
  goals: [
    { text: 'How one team’s requests can starve another team’s Pods', step: 2 },
    { text: 'How a ResourceQuota caps a namespace, and what it does to running Pods', step: 3 },
    { text: 'Why a compute quota rejects Pods without requests, and how a LimitRange fixes it', step: 5 },
    { text: 'Why the bill follows requests, and how OpenCost splits cost and idle', step: 7 },
    { text: 'Where soft multi-tenancy ends, and what hard multi-tenancy adds', step: 10 },
  ],
  // Goal 5 spans steps 8–10; step 10 is where hard multi-tenancy is answered. The recap is one list.
  checks: { ignore: ['goal-step@goal 5', 'long-text@step 11'] },
  quiz: [
    {
      q: 'The backfill is running 40 Pods (20 vCPU requested) when the platform team applies a quota of <code>requests.cpu: 8</code>. What happens?',
      options: [
        'The 40 Pods keep running; only new Pods are rejected until requests fall below 8',
        'Kubernetes evicts the newest 32 Pods so the namespace fits within its quota',
        'The ResourceQuota is rejected, because the namespace already exceeds it',
      ],
      answer: 0,
      why: 'A quota is checked only when objects are created or updated; it never evicts. In the lab it showed <code>used 12 / hard 4</code> and blocked only new Pods.',
    },
    {
      q: 'After the quota, the <code>daily-report</code> CronJob fails with “must specify limits.cpu for: report; …”. Which change makes every future Pod in the namespace pass without editing each workload?',
      options: [
        'Raise the quota’s <code>requests.cpu</code> so the report Pods fit',
        'Add a LimitRange with <code>default</code> and <code>defaultRequest</code>',
        'Give the CronJob a higher PriorityClass so admission lets it through',
      ],
      answer: 1,
      why: 'The Pods are rejected for <b>missing</b> values, not for size. A LimitRange fills in defaults at admission, before the quota counts them. Priority only matters to the scheduler, after admission.',
    },
    {
      q: '<code>ingest</code> requests 3 vCPU per Pod and uses 500m. How does OpenCost charge <code>team-analytics</code> for its CPU?',
      options: [
        'For 500m per Pod, its measured usage',
        'For half of each node it runs on',
        'For 3 vCPU per Pod, its request',
      ],
      answer: 2,
      why: 'OpenCost allocates <code>max(request, usage)</code>. A request reserves capacity that nobody else can be scheduled into, so the team pays for it whether it uses it or not.',
    },
    {
      q: 'Partners will run their own plugin code on Harbor Shop’s cluster. Which setup addresses a kernel exploit in a plugin?',
      options: [
        'A partner namespace with RBAC, default-deny NetworkPolicy and PSA <code>restricted</code>',
        'A separate cluster, or a sandbox runtime giving each Pod its own kernel',
        'A tight ResourceQuota and LimitRange on the partner namespace',
      ],
      answer: 1,
      why: 'Namespace policies act at the API and the network; every container on a node still shares its Linux kernel. Only a separate kernel (VM sandbox, userspace kernel, or other nodes and clusters) contains an escape.',
    },
  ],
  steps: [
    {
      short: 'Shared',
      chapter: 'setup',
      title: 'Two teams share one cluster',
      body: [
        'Harbor Shop runs its teams on one cluster. Each team is a <span class="term">tenant</span>: a group that shares the cluster but owns its own namespace. Here <code>team-checkout</code> runs Storefront and Checkout, and <code>team-analytics</code> runs nightly batch Pods. RoleBindings (the RBAC lesson) keep each team inside its namespace.',
        'The cluster has 4 nodes of 8 vCPU, and its Karpenter NodePool <code>limits</code> keep it there. Storefront and Checkout request 12 vCPU together, 1 vCPU per Checkout replica. Analytics runs 8 batch Pods at 500m: 4 vCPU requested, about 3 used. All sizes and prices in this lesson are illustrative.',
      ],
      callout: { kind: 'insight', text: 'The metrics follow <code>team-analytics</code>: what it requests, what it uses, the share of its requests left idle, and how many of its Pods are rejected.' },
      metrics: { reqCpu: 4, usedCpu: 3, wastePct: 25, blocked: 0 },
      scene: scene(
        {
          ci: ci(),
          api: api(),
          bill: bill('$960 / month'),
          cluster: cluster('4 nodes · 32 vCPU'),
          nsC: nsC(),
          co: co('Checkout ×4', 'team total 12 vCPU'),
          sf: sf(),
          nsA: nsA(),
          an: an('batch ×8', '500m each · 4 vCPU'),
          pol: pol('ResourceQuota', 'none yet', { state: 'dim' }),
          side: side('Booked vCPU', [
            '# 4 nodes × 8 = 32 vCPU',
            'team-checkout    12',
            'team-analytics    4',
            '+ unbooked       16',
          ]),
          note: bottom('Harbor Shop, one cluster (illustrative)', [
            '# team-checkout: Storefront + Checkout, 12 vCPU requested',
            '# team-analytics: backfill Job, parallelism 8 × requests.cpu 500m',
            '> price: $30 per vCPU-month → $240 per node → $960 a month',
          ]),
        },
        { sub: sub(), adm: adm() },
        [{ path: ['sub', 'adm'], kind: 'meta', rate: 0.6 }],
      ),
    },
    {
      short: 'Noisy',
      chapter: 'problem',
      title: 'One team’s batch run books the whole cluster',
      body: [
        'The analytics team raises the backfill Job’s <code>parallelism</code> from 8 to 40. Forty Pods at 500m request 20 vCPU; with Checkout’s 12, all 32 vCPU are booked. No rule was broken: a namespace has no size of its own.',
        'Then the evening sale starts and Checkout’s HPA adds two replicas of 1 vCPU each. No node has room, so they stay <code>Pending</code>. This is a <span class="term">noisy neighbor</span>: one tenant’s appetite hurting another tenant’s service.',
      ],
      callout: { kind: 'tip', text: 'With a looser NodePool limit Checkout would not wait: Karpenter would add nodes, and the bill would grow instead. Either way, one team’s requests decide what the other gets or pays.' },
      changes: [
        '~ backfill parallelism 8 → 40 (20 vCPU requested)',
        '+ 2 Checkout replicas Pending',
        '~ cluster 16 → 32 of 32 vCPU booked',
        '~ analytics requests 4 → 20 vCPU, usage 3 → 17 vCPU, idle 25% → 15%',
      ],
      metrics: { reqCpu: 20, usedCpu: 17, wastePct: 15, blocked: 0 },
      scene: scene(
        {
          ci: ci(),
          api: api(),
          bill: bill('$960 / month'),
          cluster: cluster('32/32 vCPU booked'),
          nsC: nsC(),
          co: co('Checkout ×4 (+2)', '2 replicas Pending', { tags: [tag('Pending ×2', 'red')] }),
          sf: sf(),
          nsA: nsA(),
          an: an('batch ×40', '500m each · 20 vCPU', { state: 'hot' }),
          pol: pol('ResourceQuota', 'none yet', { state: 'dim' }),
          side: side('Booked vCPU', [
            '# 4 nodes × 8 = 32 vCPU',
            'team-checkout    12',
            '! team-analytics  20',
            '! unbooked         0',
          ]),
          note: bottom('Warning  FailedScheduling  default-scheduler (Checkout)', [
            '! 0/4 nodes are available: 4 Insufficient cpu.',
            '# 40 batch Pods × 500m = 20 vCPU · 12 + 20 = 32 of 32 booked',
            '# a namespace has no size: nothing stopped the backfill',
          ]),
        },
        { sub: sub(), adm: adm() },
        [{ path: ['sub', 'adm'], kind: 'meta', rate: 2 }],
      ),
    },
    {
      short: 'Quota',
      chapter: 'solution',
      title: 'A ResourceQuota caps what the namespace may book',
      body: [
        'The platform team stops the backfill and adds a <span class="term">ResourceQuota</span> to <code>team-analytics</code>. It is a namespaced object that caps the summed requests and limits of the namespace’s Pods, and can also count objects such as PVCs. The API server checks it as each Pod is created.',
        'At the next run 16 Pods fit (16 × 500m = 8 vCPU). The other 24 creations get <code>403 Forbidden</code>. The Job controller retries as Pods finish, so the run takes longer, and Checkout’s two Pods are scheduled.',
      ],
      callout: { kind: 'warn', text: 'A quota never evicts. Added in the lab over Pods already requesting 12 vCPU, it showed <code>used 12</code> against <code>hard 4</code> and rejected only new Pods.' },
      changes: [
        '+ ResourceQuota analytics-quota',
        '~ backfill: 16 Pods admitted, 24 rejected',
        '~ Checkout ×6 Running (14 vCPU)',
        '~ cluster 32 → 22 of 32 vCPU booked',
        '~ analytics requests 20 → 8 vCPU, usage 17 → 7 vCPU, idle 15% → 13%',
        '~ Pods rejected 0 → 24',
      ],
      metrics: { reqCpu: 8, usedCpu: 7, wastePct: 13, blocked: { v: 24, tone: 'warn' } },
      scene: scene(
        {
          ci: ci({ sub: '24 × 403 Forbidden', tone: 'amber' }),
          api: api({ sub: 'admission: quota' }),
          bill: bill('$960 / month'),
          cluster: cluster('22/32 vCPU booked'),
          nsC: nsC(),
          co: co('Checkout ×6', 'team total 14 vCPU'),
          sf: sf(),
          nsA: nsA(),
          an: an('batch ×16', '500m each · 8 vCPU'),
          pol: pol('ResourceQuota', 'requests.cpu 8/8'),
          side: side('Booked vCPU', [
            '# 4 nodes × 8 = 32 vCPU',
            'team-checkout    14',
            '> team-analytics   8',
            '+ unbooked        10',
          ]),
          note: bottom('analytics-quota · FailedCreate event on the Job (lab)', [
            '> hard: requests.cpu 8, limits.cpu 12, memory 16Gi/24Gi, persistentvolumeclaims 5',
            '! Error creating: pods "backfill-…" is forbidden: exceeded quota: analytics-quota,',
            '!   requested: requests.cpu=500m, used: requests.cpu=8, limited: requests.cpu=8',
          ]),
        },
        { sub: sub(), adm: adm() },
        [
          { path: ['sub', 'adm'], kind: 'meta', rate: 0.6 },
          { path: ['sub'], kind: 'meta', bounce: true, back: 'denied', rate: 1 },
        ],
      ),
    },
    {
      short: 'No requests',
      chapter: 'problem',
      title: 'Pods that state no resources are now rejected',
      body: [
        'Next morning the backfill is done, but the <code>daily-report</code> CronJob and three analysts’ notebook Pods will not start. None sets <code>resources</code>. Once a quota covers <code>cpu</code> or <code>memory</code>, each new Pod must state that request or limit. Otherwise the quota cannot count it, and admission rejects it with <code>403 Forbidden</code>.',
        'For the CronJob the error is only a <code>FailedCreate</code> event on its Job. Nobody notices until the report is missing.',
      ],
      callout: { kind: 'tip', text: 'The rule is per quota line. This quota also lists <code>limits.cpu</code> and <code>limits.memory</code>. In the lab a Pod that set only requests was still rejected: “must specify limits.cpu for: job; limits.memory for: job”.' },
      changes: [
        '− backfill Pods (run complete)',
        '+ daily-report and 3 notebook Pods, no resources set',
        '~ Pods rejected 24 → 4',
        '~ analytics requests 8 → 0 vCPU, usage 7 → 0 vCPU, idle 13% → none',
      ],
      metrics: { reqCpu: 0, usedCpu: 0, wastePct: null, blocked: { v: 4, tone: 'bad' } },
      scene: scene(
        {
          ci: ci({ sub: '4 × 403 Forbidden', tone: 'red' }),
          api: api({ sub: 'admission: quota' }),
          bill: bill('$960 / month'),
          cluster: cluster('14/32 vCPU booked'),
          nsC: nsC(),
          co: co('Checkout ×6', 'team total 14 vCPU'),
          sf: sf(),
          nsA: nsA(),
          an: an('report + notebooks', 'resources: {}', { tone: 'red', tags: [tag('rejected', 'red')] }),
          pol: pol('ResourceQuota', 'requests.cpu 0/8'),
          side: side('Booked vCPU', [
            '# 4 nodes × 8 = 32 vCPU',
            'team-checkout    14',
            '! team-analytics   0',
            '+ unbooked        18',
          ]),
          note: bottom('kubectl apply of a notebook Pod (message format from the lab)', [
            '! Error from server (Forbidden): pods "notebook-1" is forbidden: failed quota:',
            '! analytics-quota: must specify limits.cpu for: notebook; limits.memory for:',
            '!   notebook; requests.cpu for: notebook; requests.memory for: notebook',
          ]),
        },
        { sub: sub({ style: 'fail' }), adm: adm({ style: 'off' }) },
        [{ path: ['sub'], kind: 'meta', bounce: true, back: 'denied', rate: 1 }],
      ),
    },
    {
      short: 'LimitRange',
      chapter: 'solution',
      title: 'A LimitRange fills in defaults and sets bounds',
      body: [
        'A <span class="term">LimitRange</span> is a namespaced policy for the resources of each container, Pod or PVC. Its admission plugin runs before the quota check. Containers that omit values get <code>defaultRequest</code> (250m CPU, 256Mi) and <code>default</code> limits (500m, 512Mi). The four Pods start as <code>Burstable</code> and book 1 vCPU.',
        '<code>max</code> stops the opposite mistake: in the lab a 3-CPU container got “maximum cpu usage per Container is 2, but limit is 3”. Like quotas, LimitRanges act only at admission; running Pods keep their values.',
      ],
      callout: { kind: 'warn', text: 'Defaults keep Pods admitted, not well sized: every report Pod now gets 250m whether it needs 50m or 2 cores.' },
      changes: [
        '+ LimitRange analytics-defaults',
        '~ 4 Pods admitted with 250m / 256Mi requests (1 vCPU)',
        '~ Pods rejected 4 → 0',
        '~ analytics requests 0 → 1 vCPU, usage 0 → 0.5 vCPU, idle → 50%',
      ],
      metrics: { reqCpu: 1, usedCpu: 0.5, wastePct: 50, blocked: 0 },
      scene: scene(
        {
          ci: ci(),
          api: api({ sub: 'LimitRanger → quota' }),
          bill: bill('$960 / month'),
          cluster: cluster('15/32 vCPU booked'),
          nsC: nsC(),
          co: co('Checkout ×6', 'team total 14 vCPU'),
          sf: sf(),
          nsA: nsA(),
          an: an('report + notebooks', '4 × 250m · Burstable', { tags: [tag('defaults injected', 'green')] }),
          pol: pol('Quota + LimitRange', 'requests.cpu 1/8'),
          side: side('Booked vCPU', [
            '# 4 nodes × 8 = 32 vCPU',
            'team-checkout    14',
            'team-analytics    1',
            '+ unbooked        17',
          ]),
          note: bottom('LimitRange analytics-defaults (type: Container)', [
            '> defaultRequest: cpu 250m, memory 256Mi',
            '> default (the limit): cpu 500m, memory 512Mi',
            '> max: cpu 2, memory 4Gi · over max → 403 Forbidden',
          ]),
        },
        { sub: sub(), adm: adm() },
        [{ path: ['sub', 'adm'], kind: 'meta', rate: 0.8 }],
      ),
    },
    {
      short: 'Padding',
      chapter: 'problem',
      title: 'Padded requests are booked, idle and billed',
      body: [
        'Months later analytics runs an always-on <code>ingest</code> service: 8 Pods requesting 3 vCPU each “to be safe”, 24 vCPU, after asking for a bigger quota. Each Pod uses about 500m: 4 vCPU used, 83% of the request idle.',
        'The scheduler and the node autoscaler go by requests, not usage. To place the Pods the platform team raises the NodePool limit, Karpenter adds <code>node-5</code>, and the bill goes from $960 to $1,200 a month. The cloud charges for nodes, and requests decide how many there are.',
      ],
      callout: { kind: 'insight', text: 'A quota caps what a team may book; it says nothing about whether the booking is sensible. Raising it is an easy request to approve.' },
      changes: [
        '+ ingest ×8 at 3 vCPU each, using ~500m',
        '~ quota requests.cpu 8 → 24',
        '+ node-5 (NodePool limit 32 → 40 vCPU)',
        '~ bill $960 → $1,200 a month',
        '~ analytics requests 1 → 24 vCPU, usage 0.5 → 4 vCPU, idle 50% → 83%',
      ],
      metrics: { reqCpu: 24, usedCpu: 4, wastePct: { v: 83, tone: 'bad' }, blocked: 0 },
      scene: scene(
        {
          ci: ci(),
          api: api(),
          bill: bill('$1,200 / month', { tone: 'amber', state: 'hot' }),
          cluster: cluster('5 nodes · 38/40 vCPU'),
          nsC: nsC(),
          co: co('Checkout ×6', 'team total 14 vCPU'),
          sf: sf(),
          nsA: nsA(),
          an: an('ingest ×8', 'req 3 vCPU · uses ~500m', { tags: [tag('83% idle', 'red')] }),
          pol: pol('Quota + LimitRange', 'requests.cpu 24/24'),
          side: side('Booked vCPU', [
            '# 5 nodes × 8 = 40 vCPU',
            'team-checkout    14',
            '! team-analytics  24',
            '  unbooked         2',
          ]),
          note: bottom('Where the money goes ($30 per vCPU-month, illustrative)', [
            '! ingest: 8 Pods × requests.cpu 3 = 24 vCPU booked → $720 a month',
            '# used: about 500m per Pod = 4 vCPU → $120 worth of work',
            '! booked but idle: 20 vCPU → $600 a month',
          ]),
        },
        { sub: sub({ style: 'off' }), adm: adm({ style: 'off' }) },
        [],
      ),
    },
    {
      short: 'OpenCost',
      chapter: 'solution',
      title: 'OpenCost shows who booked what; right-sizing gives it back',
      body: [
        '<span class="term">OpenCost</span> is an open-source cost allocator. It prices nodes from the cloud’s rates and charges each workload for <b>max(request, usage)</b>, grouped by namespace or label. Capacity nobody requested is <span class="term">idle cost</span>, reported as <code>__idle__</code>. At $1,200, <code>team-analytics</code> was charged $720 for 24 vCPU it barely used.',
        'The team reads the VPA’s <code>Off</code>-mode recommendation, sets 1 vCPU per Pod, and the quota goes back to 8. Karpenter consolidation removes <code>node-5</code>: the bill is $960 again, analytics’ share $240.',
      ],
      callout: { kind: 'tip', text: 'Idle rose from $60 to $300 while the bill fell. Padding hides waste inside a team’s cost, right-sizing moves it to idle, and only removing nodes turns it into savings.' },
      changes: [
        '+ OpenCost allocating by namespace',
        '~ ingest requests 3 → 1 vCPU (24 → 8 booked)',
        '~ quota requests.cpu 24 → 8',
        '− node-5 (Karpenter consolidation)',
        '~ bill $1,200 → $960 a month',
        '~ analytics requests 24 → 8 vCPU, idle 83% → 50%',
      ],
      metrics: { reqCpu: 8, usedCpu: 4, wastePct: 50, blocked: 0 },
      scene: scene(
        {
          ...top(),
          oc: oc(),
          cluster: cluster('4 nodes · 22/32 vCPU'),
          ...teams({ an: { tags: [tag('right-sized', 'green')] } }),
          side: side('OpenCost, per month', [
            '# 4 nodes × $240 = $960',
            'team-checkout   $420',
            '+ team-analytics  $240',
            '> __idle__        $300',
          ]),
          note: bottom('GET /allocation?window=30d&aggregate=namespace&includeIdle=true', [
            '# CPU cost per workload = max(request, usage) × price ($30/vCPU, illustrative)',
            '# before: analytics $720, checkout $420, __idle__ $60 → $1,200',
            '+ after:  analytics $240, checkout $420, __idle__ $300 → $960',
          ]),
        },
        { reads: reads(), prices: prices() },
        [
          { path: ['reads'], kind: 'watch', rate: 0.8 },
          { path: ['prices'], kind: 'watch', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Soft',
      chapter: 'tradeoff',
      title: 'Namespaces plus policy: soft multi-tenancy',
      body: [
        'Each team namespace now gets the same kit from earlier lessons. A RoleBinding, a default-deny NetworkPolicy and Pod Security Admission at <code>restricted</code> join the ResourceQuota and LimitRange. The Kubernetes docs call this weaker kind of isolation <span class="term">soft multi-tenancy</span>: it suits tenants who trust each other, like teams in one company.',
        'It costs almost nothing. Namespaces share nodes, controllers and the API server, and that sharing is also where it stops.',
      ],
      callout: { kind: 'warn', text: 'Namespaces do not cover cluster-scoped objects. CRDs, StorageClasses and webhooks are shared by every tenant, so whoever may create them can affect all of them.' },
      changes: [
        '+ the same tenant kit in team-checkout and team-analytics',
        '− OpenCost panel',
        '+ tenant kit panel',
      ],
      metrics: { reqCpu: 8, usedCpu: 4, wastePct: 50, blocked: 0 },
      scene: scene(
        {
          ...top(),
          oc: oc(),
          cluster: cluster('shared nodes'),
          ...teams({
            nsC: { sub: 'tenant kit' },
            nsA: { sub: 'tenant kit' },
            pol: { tags: [tag('RBAC · NetPol · PSA', 'amber')] },
          }),
          side: side('Tenant kit, per namespace', [
            '> RoleBinding',
            '> NetworkPolicy (default deny)',
            '> PSA: restricted',
            '> ResourceQuota + LimitRange',
          ]),
          note: bottom('Soft and hard, as the multi-tenancy docs use them', [
            '+ soft: weaker isolation, for tenants that trust each other (teams)',
            '! hard: tenants that do not trust each other (data theft, DoS)',
            '# a namespace costs almost nothing, but shares nodes and the API server',
          ]),
        },
        { reads: reads(), prices: prices(), sub: sub(), adm: adm() },
        [
          { path: ['sub', 'adm'], kind: 'meta', rate: 0.6 },
          { path: ['reads'], kind: 'watch', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Kernel',
      chapter: 'problem',
      title: 'Untrusted code still shares the kernel',
      body: [
        'Harbor Shop opens a marketplace: partners upload plugins that run as Pods in a <code>partner-plugins</code> namespace with the same kit. The kit acts at the API and the network, but every container on a node is a process on that node’s Linux kernel. One kernel exploit escapes the container and reaches every Pod on the node.',
        'The partners also share <code>kube-apiserver</code>, etcd and cluster-scoped objects with Harbor Shop. Tenants who must not trust each other need <span class="term">hard multi-tenancy</span>: strong isolation against data theft and denial of service.',
      ],
      callout: { kind: 'insight', text: 'Quotas do not cover everything shared either: the multi-tenancy docs note that network traffic is not quota-able and suggest dedicated nodes for it.' },
      changes: [
        '+ partner-plugins namespace with untrusted code',
        '+ kernel escape from a partner Pod into analytics on the same node',
        '− OpenCost, tenant kit panel',
      ],
      metrics: { reqCpu: 8, usedCpu: 4, wastePct: 50, blocked: 0 },
      scene: scene(
        {
          ...top(),
          cluster: wideCluster('one kernel per node · one API server'),
          ...teams({ an: { tags: [tag('same node', 'red')] } }),
          nsP: zone(645, 230, 230, 200, 'partner-plugins', { tone: 'orange', sub: 'tenant kit' }),
          pp: pod(645, 182, 'Partner plugins', PARTNER, 'third-party code', { tags: [tag('untrusted', 'red')] }),
          note: bottom('Shared by every namespace in the cluster', [
            '! each node’s Linux kernel (containers are processes on it)',
            '! kube-apiserver, etcd, controllers',
            '! cluster-scoped objects: CRDs, StorageClasses, webhooks',
          ]),
        },
        { esc: link('pp', 'an', { style: 'fail', fromSide: 'l', toSide: 'r' }) },
        [{ path: ['esc'], kind: 'fail', rate: 0.6 }],
      ),
    },
    {
      short: 'Hard',
      chapter: 'solution',
      title: 'Untrusted tenants get their own kernel or cluster',
      body: [
        'The partner plugins move to a cluster of their own: separate API server, etcd, nodes and kernels. It is the strongest boundary and the most expensive one: another control plane to run, upgrade and pay for.',
        'Two options sit in between. A <span class="term">virtual control plane</span> such as vCluster gives a tenant its own API server and data store, run as Pods in a host namespace. By default its Pods still use the host’s nodes. A <code>RuntimeClass</code> selecting gVisor (a userspace kernel) or Kata Containers (lightweight VMs) gives each Pod a kernel boundary of its own.',
      ],
      callout: { kind: 'tip', text: 'Dedicated nodes are a cheaper middle step: taint a node pool for one tenant so only Pods with the matching toleration land there. The API server stays shared.' },
      changes: [
        '+ partner cluster: own API server, etcd and nodes',
        '− partner-plugins namespace and the escape path',
        '~ Harbor Shop cluster back to two team namespaces',
      ],
      metrics: { reqCpu: 8, usedCpu: 4, wastePct: 50, blocked: 0 },
      scene: hardScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Sharing a cluster fairly, and knowing when not to',
      body: [
        `<ul class="takeaways">
          <li><b>A namespace has no size:</b> without a quota, one team’s requests can book the nodes another team needs.</li>
          <li><b>ResourceQuota caps a namespace at admission:</b> over-quota creations get <code>403 Forbidden</code>, running Pods are never evicted, and a compute quota rejects Pods that do not state requests or limits.</li>
          <li><b>LimitRange fills the gaps:</b> <code>defaultRequest</code> and <code>default</code> are injected before the quota check, and <code>min</code>/<code>max</code> bound each container.</li>
          <li><b>The bill follows requests:</b> nodes are sized by requests, and OpenCost charges <code>max(request, usage)</code>, so padding is paid for. Right-size, then let consolidation remove nodes.</li>
          <li><b>Soft vs hard tenancy:</b> namespace + RBAC + NetworkPolicy + PSA + quota suit trusted teams. Untrusted code needs its own kernel (sandbox runtime) or cluster; a virtual control plane alone still shares the nodes.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>High Availability, Velero Backups &amp; Multi-Cluster</b>. A second cluster isolates tenants; it can also survive the loss of the first.' },
      metrics: { reqCpu: 8, usedCpu: 4, wastePct: 50, blocked: 0 },
      scene: hardScene,
    },
  ],
};
