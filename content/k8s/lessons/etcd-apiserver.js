import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: API clients on the left (c1 a person or script, c2 the kubelets, c3 controllers or
// node agents), kube-apiserver in the middle (its watch cache appears below it in step 7) and
// the etcd cluster on the right. etcd-a sits top left in the cluster and is the Raft leader;
// followers stack below and to the right so each replication link gets its own lane.
const client = (y) => (label, icon, tone, sub, o = {}) => box(95, y, label, { icon, tone, sub, w: 160, h: 48, ...o });
const c1 = client(70);
const c2 = client(170);
const c3 = client(270);
const kubectl = (o = {}) => c1('kubectl', 'code', 'slate', 'engineers', o);
const kubelets = (o = {}) => c2('kubelets', 'gear', 'teal', 'one per node', o);
const controllers = (o = {}) => c3('controllers', 'controller', 'blue', 'informers', o);

const api = (o = {}) => box(330, 110, 'kube-apiserver', { icon: 'controller', tone: 'blue', sub: 'only etcd client', w: 170, h: 52, ...o });
const cache = (o = {}) => box(330, 230, 'watch cache', { icon: 'layers', tone: 'blue', sub: 'in apiserver memory', w: 170, h: 46, ...o });

const cluster = (sub, o = {}) => zone(655, 215, 270, 330, 'etcd cluster', { tone: 'slate', sub, ...o });
const MEMBER = [
  { id: 'm1', x: 600, y: 110, label: 'etcd-a', zone: 'zone-a' },
  { id: 'm2', x: 705, y: 190, label: 'etcd-b', zone: 'zone-b' },
  { id: 'm3', x: 705, y: 265, label: 'etcd-c', zone: 'zone-c' },
  { id: 'm4', x: 705, y: 340, label: 'etcd-d', zone: 'zone-a' },
];
const member = (i, o = {}) => {
  const m = MEMBER[i];
  return box(m.x, m.y, m.label, { icon: 'db', tone: 'violet', sub: i === 0 ? `${m.zone} · leader` : m.zone, w: 140, h: i === 0 ? 48 : 46, ...o });
};
const down = (sub = 'down') => ({ tone: 'red', state: 'down', sub });

// Links with fixed lanes, so arrows keep their place from step to step.
const L1 = (o = {}) => link('c1', 'api', { fromSide: 'r', toSide: 'l', toShift: -14, tone: 'slate', ...o });
const L2 = (o = {}) => link('c2', 'api', { fromSide: 'r', toSide: 'l', mid: 0.35, tone: 'teal', ...o });
const L3 = (o = {}) => link('c3', 'api', { fromSide: 'r', toSide: 'l', toShift: 14, mid: 0.65, tone: 'blue', ...o });
const store = (o = {}) => link('api', 'm1', { fromSide: 'r', toSide: 'l', tone: 'violet', ...o });
const REPL_SHIFT = [0, 22, 4, -14];
const repl = (i, o = {}) => link('m1', MEMBER[i].id, { fromSide: 'b', toSide: 'l', fromShift: REPL_SHIFT[i], tone: 'violet', ...o });
const feed = (o = {}) => link('m1', 'cache', { fromSide: 'b', fromShift: -40, toSide: 'r', tone: 'violet', label: 'watch', ...o });
const watchOut = (o = {}) => link('cache', 'c3', { fromSide: 'l', toSide: 'r', tone: 'teal', ...o });

const card = (title, lines) => panel(210, 425, title, lines, { w: 380 });

// Three healthy members (steps 5 to 12): links and Raft copies for the leader's writes.
const three = (o = {}) => ({
  cluster: cluster('3 members · Raft', o.cluster),
  m1: member(0, o.m1),
  m2: member(1, o.m2),
  m3: member(2, o.m3),
});
const replLinks = (o = {}) => ({ r2: repl(1, o), r3: repl(2, o) });
const replFlows = (rate = 0.6) => [
  { path: ['r2'], kind: 'repl', rate },
  { path: ['r3'], kind: 'repl', rate },
];

const healthyScene = scene(
  {
    c1: c1('report-bot', 'code', 'slate', 'ServiceAccount', { tags: [tag('workload-low', 'amber')] }),
    c2: kubelets({ tags: [tag('node-high', 'green')] }),
    c3: controllers({ sub: 'informers · watch' }),
    api: api({ sub: '3 replicas · APF' }),
    cache: cache(),
    ...three({ cluster: { sub: 'quota 8 GiB' } }),
    card: card('Harbor Shop’s control plane now', [
      '+ 3 etcd members, one per zone (5 = 2 failures)',
      '+ writes carry resourceVersion → 409 on race',
      '+ controllers & agents: LIST once, then WATCH',
      '+ bots run as ServiceAccounts → workload-low',
      '+ quota raised, defrag one member at a time',
    ]),
  },
  {
    l1: L1(),
    l2: L2(),
    store: store({ label: 'write' }),
    ...replLinks(),
    feed: feed(),
    wout: watchOut({ label: 'watch' }),
  },
  [
    { path: ['l1'], kind: 'query', bounce: true, back: 'ack', rate: 0.5 },
    { path: ['l2', 'store'], kind: 'beat', rate: 0.7 },
    ...replFlows(),
    { path: ['feed', 'wout'], kind: 'watch', rate: 0.8 },
  ],
);

export default {
  id: 'etcd-apiserver',
  title: 'etcd, Raft Quorum & the API Server',
  summary: 'Where cluster state lives: etcd quorum, resourceVersion conflicts, watches, API fairness and the space quota.',
  minutes: 13,
  level: 'advanced',
  metrics: [
    { key: 'members', label: 'etcd members up', better: 'higher' },
    { key: 'quorum', label: 'Majority needed' },
    { key: 'conflicts', label: '409 conflicts' },
    { key: 'lists', label: 'Full LISTs', unit: '/s', better: 'lower' },
    { key: 'api', label: 'API health' },
  ],
  legend: [
    ['meta', 'API write'],
    ['repl', 'Raft copy'],
    ['beat', 'node Lease'],
    ['query', 'LIST request'],
    ['watch', 'watch event'],
    ['ack', 'response'],
    ['denied', '409 / rejected'],
    ['fail', 'timeout / lost'],
  ],
  checks: { ignore: ['goal-step@goal 6', 'long-text@step 1'] },
  goals: [
    { text: 'Where Kubernetes keeps its state, and why only kube-apiserver talks to etcd', step: 1 },
    { text: 'How Raft commits a write on a majority, and why 3 or 5 members beat 4', step: 4 },
    { text: 'How resourceVersion turns a lost update into a 409 Conflict', step: 5 },
    { text: 'Why informers LIST once and then WATCH, and what bookmarks and 410 Gone mean', step: 7 },
    { text: 'How API Priority and Fairness keeps one noisy client from starving the rest', step: 9 },
    { text: 'What the etcd space quota and NOSPACE alarm are, and how compaction and defrag clear them', step: 11 },
  ],
  quiz: [
    {
      q: 'Harbor Shop’s etcd has 3 members, one per zone. Someone proposes a 4th member “for safety”. How many members can then fail before API writes stop?',
      options: [
        'Two, because two of four members are still running',
        'One, the same as with three members',
        'Three, because any single live member can accept writes',
      ],
      answer: 1,
      why: 'A write commits only on a majority: floor(4/2)+1 = 3 of 4. Losing two leaves two, which is not a majority. Four members tolerate one failure, like three, and every write waits for one more copy. Five members tolerate two.',
    },
    {
      q: 'The deploy bot read <code>checkout</code> at resourceVersion 596, but its PUT returns <code>409 Conflict</code>. What should it do?',
      options: [
        'Re-read the Deployment, apply its change to the new copy, and send it again',
        'Remove resourceVersion from the body so the same PUT goes through',
        'Retry the identical PUT with backoff until etcd accepts it',
      ],
      answer: 0,
      why: 'The 409 means someone else changed the object after the bot read it. Retrying the same body fails forever, and dropping resourceVersion turns it into an unconditional update that silently erases the other change. Re-read, re-apply, retry (client-go’s <code>RetryOnConflict</code>).',
    },
    {
      q: 'A node agent’s watch was cut for 20 minutes. It reconnects with its last resourceVersion and gets <code>410 Gone</code>. What happened, and what should it do?',
      options: [
        'Its token expired; it should fetch a new token and resume the watch',
        'The Pods it watched were deleted; it should clear its cache and stop',
        'That history was compacted; it should LIST again and watch from there',
      ],
      answer: 2,
      why: 'etcd keeps only recent history (Kubernetes compacts every 5 minutes by default), so a watch cannot resume from a version that old. The client re-LISTs, rebuilds its cache and watches from the new resourceVersion. Bookmarks make this rarer by keeping the client’s version fresh.',
    },
    {
      q: 'The report job floods kube-apiserver again, but this time it uses the admin kubeconfig (group <code>system:masters</code>). Why does APF not hold it back?',
      options: [
        'APF only limits writes, and the job only reads',
        'system:masters requests go to the exempt level and are never queued',
        'APF limits each Namespace, and the job lists every Namespace',
      ],
      answer: 1,
      why: 'The mandatory <code>exempt</code> FlowSchema sends every <code>system:masters</code> request to the exempt priority level, which has no limit. Run bots as a ServiceAccount so they land in <code>workload-low</code>. APF does limit reads, including LISTs and watches.',
    },
    {
      q: 'etcd has raised <code>NOSPACE</code> and every Kubernetes write fails. Which sequence brings writes back?',
      options: [
        'Disarm the alarm first, then restart every member to reload its data',
        'Compact old revisions, defrag each member in turn, then disarm the alarm',
        'Delete the largest objects; the alarm clears once usage drops below quota',
      ],
      answer: 1,
      why: 'Compaction frees old revisions inside the database file, defrag hands that space back to the disk, and the alarm stays raised until someone runs <code>etcdctl alarm disarm</code>. Deleting objects alone leaves both the file size and the alarm in place.',
    },
  ],
  steps: [
    {
      short: 'One etcd',
      chapter: 'setup',
      title: 'Every object is one key in etcd',
      body: [
        'Harbor Shop’s first cluster has a single <span class="term">etcd</span> member: a consistent key-value store that holds every Kubernetes object. The <code>checkout</code> Deployment is the key <code>/registry/deployments/default/checkout</code>, and each Pod has its own key.',
        'Only <code>kube-apiserver</code> holds etcd credentials. <code>kubectl</code>, controllers and kubelets all talk to the API, which validates each request and then reads or writes etcd. The card is from a k3s v1.35 lab with embedded etcd 3.6.',
      ],
      metrics: { members: 1, quorum: '1 of 1', conflicts: 0, lists: null, api: { v: 'OK', tone: 'good' } },
      scene: scene(
        {
          c1: kubectl(),
          c2: kubelets(),
          c3: controllers(),
          api: api(),
          cluster: cluster('1 member'),
          m1: member(0, { sub: 'single member' }),
          card: card('lab: etcdctl get /registry --prefix --keys-only', [
            '/registry/deployments/default/checkout',
            '/registry/pods/default/checkout-…-97m2k',
            '/registry/pods/default/checkout-…-vs8zm',
            '# 402 keys after one Deployment',
            '# etcd 3.6.14 inside k3s v1.35.11',
          ]),
        },
        {
          l1: L1({ label: 'apply' }),
          l2: L2({ label: 'Lease' }),
          l3: L3({ label: 'watch', heads: 'both' }),
          store: store({ label: 'read / write' }),
        },
        [
          { path: ['l1', 'store'], kind: 'meta', rate: 0.6 },
          { path: ['l2', 'store'], kind: 'beat', rate: 0.5 },
          { path: ['-l3'], kind: 'watch', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Disk dies',
      chapter: 'problem',
      title: 'One etcd disk fails and the control plane stops',
      body: [
        'The disk under etcd dies. kube-apiserver is still running, but it has nowhere to read or write. <code>kubectl apply</code> times out, the scheduler and controllers cannot change anything, and kubelets cannot renew their node <code>Lease</code>.',
        'Pods that were already running keep serving shoppers, because containers do not need the API. But nothing can be deployed, scaled or healed. And without an etcd snapshot, every object in the cluster is gone with the disk.',
      ],
      callout: { kind: 'warn', text: 'A single etcd member is a single point of failure for the whole control plane. Back it up, and run more than one.' },
      changes: ['− etcd-a disk failed', '~ etcd members up 1 → 0', '~ every API write times out', '~ API health OK → frozen'],
      metrics: { members: { v: 0, tone: 'bad' }, quorum: { v: '1 of 1', tone: 'bad' }, conflicts: 0, lists: null, api: { v: 'frozen', tone: 'bad' } },
      scene: scene(
        {
          c1: kubectl({ sub: 'apply times out' }),
          c2: kubelets({ sub: 'Lease not renewed' }),
          c3: controllers({ state: 'dim', sub: 'cannot write' }),
          api: api({ sub: 'no storage' }),
          cluster: cluster('1 member · lost', { state: 'down' }),
          m1: member(0, down('disk failed')),
          card: card('One etcd member, disk gone', [
            '! kubectl apply → timeout',
            '! scheduling, scaling, healing stop',
            '! node Leases are not renewed',
            '+ running Pods keep serving traffic',
            '! no snapshot → every object is lost',
          ]),
        },
        {
          l1: L1({ style: 'fail', label: 'timeout' }),
          l2: L2({ style: 'fail', label: 'Lease' }),
          l3: L3({ style: 'off', heads: 'both' }),
          store: store({ style: 'fail' }),
        },
        [
          { path: ['l1', 'store'], kind: 'fail', rate: 0.6 },
          { path: ['l2'], kind: 'fail', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Raft ×3',
      chapter: 'solution',
      title: 'Three members, one per zone, agree with Raft',
      body: [
        'Harbor Shop moves to three control-plane nodes, one per zone, each running kube-apiserver and an etcd member. The members agree using <span class="term">Raft</span>: an elected <span class="term">leader</span> appends each write to its log and copies it to the followers.',
        'A write commits once a <span class="term">quorum</span>, a majority, has stored it: 2 of 3. When zone-c goes dark, etcd-a and etcd-b still form a majority and writes go on. In the lab, a second stopped member made writes time out.',
      ],
      changes: ['+ etcd-b and etcd-c in zone-b and zone-c', '+ Raft copies from leader etcd-a', '− etcd-c down (zone-c outage)', '~ members up 0 → 2, majority 2 of 3', '~ API health frozen → OK'],
      metrics: { members: { v: 2, tone: 'warn' }, quorum: '2 of 3', conflicts: 0, lists: null, api: { v: 'OK', tone: 'good' } },
      scene: scene(
        {
          c1: kubectl(),
          c2: kubelets(),
          c3: controllers(),
          api: api({ sub: '3 replicas · LB' }),
          ...three({ m3: down('zone-c outage') }),
          card: card('lab: 3 etcd 3.6 members', [
            '# stop 1 member (etcd-c)',
            '+ etcdctl put /registry/x v2 → OK',
            '# stop a 2nd member (etcd-b)',
            '! put → etcdserver: request timed out',
            '! get → context deadline exceeded',
          ]),
        },
        {
          l1: L1({ label: 'apply' }),
          l2: L2({ label: 'Lease' }),
          l3: L3({ label: 'watch', heads: 'both' }),
          store: store({ label: 'write' }),
          r2: repl(1),
          r3: repl(2, { style: 'fail' }),
        },
        [
          { path: ['l1', 'store'], kind: 'meta', rate: 0.6 },
          { path: ['l2', 'store'], kind: 'beat', rate: 0.5 },
          { path: ['r2'], kind: 'repl', rate: 0.8 },
          { path: ['r3'], kind: 'fail', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Odd sizes',
      chapter: 'insight',
      title: 'Four members are no safer than three',
      body: [
        'The majority is floor(n/2)+1. Four members need 3 votes, so they survive one failure, like three, and every write waits for one more copy. In the lab, four members with two stopped refused writes. Five need 3 and survive two failures.',
        'So etcd runs with an odd number of members. The Kubernetes etcd guide recommends five for production; the etcd FAQ says at most seven, as each member slows writes. Harbor Shop stays at three.',
      ],
      callout: { kind: 'insight', text: 'Adding a member to make an even count raises the majority without raising how many failures you survive.' },
      changes: ['+ etcd-d added in zone-a', '− etcd-c and etcd-d down', '~ majority 2 of 3 → 3 of 4', '~ API health OK → frozen'],
      metrics: { members: { v: 2, tone: 'bad' }, quorum: { v: '3 of 4', tone: 'bad' }, conflicts: 0, lists: null, api: { v: 'frozen', tone: 'bad' } },
      scene: scene(
        {
          c1: kubectl({ sub: 'apply times out' }),
          c2: kubelets(),
          c3: controllers({ state: 'dim' }),
          api: api({ sub: '3 replicas · LB' }),
          cluster: cluster('4 members'),
          m1: member(0, { sub: 'zone-a · stuck' }),
          m2: member(1),
          m3: member(2, down()),
          m4: member(3, down()),
          card: card('members → majority → can lose', [
            '#  members   majority   can lose',
            '      1          1          0',
            '      3          2          1',
            '!     4          3          1',
            '+     5          3          2',
          ]),
        },
        {
          l1: L1({ style: 'fail', label: 'timeout' }),
          l2: L2({ label: 'Lease' }),
          store: store({ style: 'fail' }),
          r2: repl(1),
          r3: repl(2, { style: 'fail' }),
          r4: repl(3, { style: 'fail' }),
        },
        [
          { path: ['l1', 'store'], kind: 'fail', rate: 0.6 },
          { path: ['r2'], kind: 'repl', rate: 0.6 },
          { path: ['r3'], kind: 'fail', rate: 0.4 },
          { path: ['r4'], kind: 'fail', rate: 0.4 },
        ],
      ),
    },
    {
      short: '409',
      chapter: 'technique',
      title: 'resourceVersion turns a lost update into 409 Conflict',
      body: [
        'Every object carries <span class="term">resourceVersion</span>: today the etcd revision of its last change, though clients must treat it as opaque. In the lab, <code>checkout</code> at resourceVersion 661 had etcd <code>mod_revision</code> 661. An engineer and the deploy bot both read <code>checkout</code> at 596.',
        'The engineer scales first and the version moves to 618. The bot’s PUT still says 596, so kube-apiserver answers <code>409 Conflict</code> rather than overwrite the new replica count. This is <span class="term">optimistic concurrency</span>: no locks; the loser re-reads, re-applies and retries.',
      ],
      changes: ['+ etcd-c back up', '− etcd-d removed', '~ members up 2 → 3, majority 3 of 4 → 2 of 3', '~ API health frozen → OK', '+ engineer and deploy bot edit checkout', '~ bot’s PUT rejected with 409', '~ 409 conflicts 0 → 1'],
      metrics: { members: 3, quorum: '2 of 3', conflicts: { v: 1, tone: 'warn' }, lists: null, api: { v: 'OK', tone: 'good' } },
      scene: scene(
        {
          c1: c1('engineer', 'user', 'slate', 'scale · rv 596'),
          c2: kubelets(),
          c3: c3('deploy bot', 'code', 'blue', 'image · rv 596'),
          api: api({ sub: 'checks version' }),
          ...three(),
          card: card('lab: two writers, one version', [
            '# both read checkout at resourceVersion 596',
            '+ scale --resource-version=596 → now 618',
            '! PUT with 596 → 409 Conflict',
            '! the object has been modified; please',
            '! apply your changes to the latest version',
          ]),
        },
        {
          l1: L1({ label: 'PUT 596 ✓' }),
          l2: L2({ label: 'Lease' }),
          l3: L3({ label: '409' }),
          store: store({ label: 'rev 618' }),
          ...replLinks(),
        },
        [
          { path: ['l1', 'store'], kind: 'meta', rate: 0.6 },
          { path: ['l3'], kind: 'meta', bounce: true, back: 'denied', rate: 0.5 },
          { path: ['l2', 'store'], kind: 'beat', rate: 0.4 },
          ...replFlows(),
        ],
      ),
    },
    {
      short: 'Poll storm',
      chapter: 'problem',
      title: 'Node agents poll the full Pod list every 2 seconds',
      body: [
        'Harbor Shop adds a home-grown node agent as a DaemonSet. Each of its 60 copies runs <code>GET /api/v1/pods</code> every 2 seconds to spot new Pods: 30 full LISTs a second. With 3,000 Pods at roughly 2 KiB of JSON each, every LIST is about 6 MB (illustrative numbers).',
        'Since v1.31 (GA in v1.34), such consistent LISTs are served from kube-apiserver’s memory instead of an etcd quorum read, which spares etcd. But the API server still copies and encodes every Pod on every call: about 180 MB a second, mostly to report that nothing changed.',
      ],
      changes: ['+ node agents ×60 poll every 2 s', '~ kube-apiserver overloaded', '~ full LISTs 30/s', '~ API health OK → slow'],
      metrics: { members: 3, quorum: '2 of 3', conflicts: 1, lists: { v: 30, tone: 'bad' }, api: { v: 'slow', tone: 'warn' } },
      scene: scene(
        {
          c1: kubectl({ state: 'dim' }),
          c2: kubelets(),
          c3: c3('node agents', 'gear', 'blue', '×60 · poll 2 s', { state: 'hot' }),
          api: api({ sub: '6 MB per LIST', state: 'hot', load: 0.9 }),
          ...three(),
          card: card('Polling cost (illustrative)', [
            '60 agents ÷ 2 s = 30 LISTs/s',
            '3,000 Pods × ~2 KiB ≈ 6 MB per LIST',
            '! 30 × 6 MB ≈ 180 MB/s of JSON',
            '# Pods changed in that second: ~0',
          ]),
        },
        {
          l1: L1({ style: 'off' }),
          l2: L2({ label: 'Lease' }),
          l3: L3({ label: 'GET /api/v1/pods' }),
          store: store({ label: 'write' }),
          ...replLinks(),
        },
        [
          { path: ['l3'], kind: 'query', bounce: true, back: 'ack', rate: 3 },
          { path: ['l2', 'store'], kind: 'beat', rate: 0.4 },
          ...replFlows(0.4),
        ],
      ),
    },
    {
      short: 'List+Watch',
      chapter: 'solution',
      title: 'Informers LIST once, then WATCH for changes',
      body: [
        'The agents switch to client-go <span class="term">informers</span>: one LIST of their own node’s Pods (<code>fieldSelector=spec.nodeName</code>), then a WATCH from that LIST’s resourceVersion. Both are served from the <span class="term">watch cache</span>, kube-apiserver’s in-memory copy of etcd, kept current by its own etcd watch.',
        'With <code>allowWatchBookmarks=true</code> the server also sends <span class="term">BOOKMARK</span> events carrying a newer resourceVersion, so a reconnect resumes from there. History lasts about 5 minutes; an older version gets <code>410 Gone</code> and the informer LISTs again.',
      ],
      changes: ['+ watch cache inside kube-apiserver', '+ agents watch from the cache', '~ full LISTs 30/s → 0/s', '~ API health slow → OK'],
      metrics: { members: 3, quorum: '2 of 3', conflicts: 1, lists: { v: 0, tone: 'good' }, api: { v: 'OK', tone: 'good' } },
      scene: scene(
        {
          c1: kubectl({ state: 'dim' }),
          c2: kubelets(),
          c3: c3('node agents', 'gear', 'blue', 'informer · watch'),
          api: api(),
          cache: cache(),
          ...three(),
          card: card('lab: watch with bookmarks', [
            'GET …/deployments?watch=1&resourceVersion=632',
            '    &allowWatchBookmarks=true',
            'MODIFIED  checkout  rv 647, 651, 657',
            'MODIFIED  checkout  rv 661',
            '+ BOOKMARK  rv 661',
          ]),
        },
        {
          l1: L1({ style: 'off' }),
          l2: L2({ label: 'Lease' }),
          store: store({ label: 'write' }),
          ...replLinks(),
          feed: feed(),
          wout: watchOut({ label: 'watch' }),
        },
        [
          { path: ['l2', 'store'], kind: 'beat', rate: 0.5 },
          ...replFlows(0.5),
          { path: ['feed', 'wout'], kind: 'watch', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Runaway',
      chapter: 'problem',
      title: 'One runaway job crowds out everyone else',
      body: [
        'A reporting job fans out 500 parallel workers, each listing Pods in a loop: about 500 full LISTs a second (illustrative). Picture kube-apiserver before APF. Its only guard was two global caps on requests in flight: 400 reads (<code>--max-requests-inflight</code>) plus 200 writes (<code>--max-mutating-requests-inflight</code>).',
        'Those caps do not tell one client from another. The job holds the read slots, so reads from kube-scheduler, controllers and kubelets get <code>429 Too Many Requests</code> and must retry.',
      ],
      changes: ['+ report job, 500 workers listing Pods', '~ kubelet reads get 429', '~ full LISTs 0/s → 500/s', '~ API health OK → starved'],
      metrics: { members: 3, quorum: '2 of 3', conflicts: 1, lists: { v: 500, tone: 'bad' }, api: { v: 'starved', tone: 'bad' } },
      scene: scene(
        {
          c1: c1('report job', 'code', 'slate', '500 workers', { state: 'hot' }),
          c2: kubelets({ sub: 'reads get 429' }),
          c3: controllers({ sub: 'informers · watch' }),
          api: api({ sub: '400 read slots', state: 'hot', load: 1 }),
          cache: cache(),
          ...three(),
          card: card('Without APF (illustrative)', [
            '# 400 read + 200 write slots by default',
            '! job: 500 workers, one LIST each in flight',
            '! scheduler, controllers, kubelets: 429',
            '! slots full → 429 Too Many Requests',
          ]),
        },
        {
          l1: L1(),
          l2: L2({ style: 'fail', label: '429' }),
          store: store({ label: 'write' }),
          ...replLinks(),
          feed: feed(),
          wout: watchOut({ label: 'watch' }),
        },
        [
          { path: ['l1'], kind: 'query', bounce: true, back: 'ack', rate: 4 },
          { path: ['l2'], kind: 'fail', rate: 0.5 },
          ...replFlows(0.3),
          { path: ['feed', 'wout'], kind: 'watch', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'APF',
      chapter: 'solution',
      title: 'API Priority and Fairness gives each kind of traffic its own seats',
      body: [
        '<span class="term">API Priority and Fairness</span> (APF, on by default) splits the 600 seats among <span class="term">priority levels</span>. A <span class="term">FlowSchema</span> sorts each request into one: node Leases into <code>node-high</code>, built-in controllers into <code>workload-high</code>.',
        'The job now runs as ServiceAccount <code>report-bot</code>; lab response headers put it in FlowSchema <code>service-accounts</code>, level <code>workload-low</code>. Its LISTs queue in that lane, while kubelets and controllers keep their own seats.',
      ],
      callout: { kind: 'warn', text: 'Requests from the system:masters group (k3s’s admin kubeconfig, for example) go to the exempt level and are never limited. Never run bots with admin credentials.' },
      changes: ['~ job runs as ServiceAccount report-bot', '+ APF: workload-low queue for the job', '~ kubelets get their own seats (node-high, system)', '~ API health starved → OK'],
      metrics: { members: 3, quorum: '2 of 3', conflicts: 1, lists: { v: 500, tone: 'warn' }, api: { v: 'OK', tone: 'good' } },
      scene: scene(
        {
          c1: c1('report-bot', 'code', 'slate', 'SA · 500 workers', { tags: [tag('workload-low', 'amber')] }),
          c2: kubelets({ tags: [tag('node-high', 'green')] }),
          c3: controllers({ sub: 'informers · watch', tags: [tag('workload-high', 'blue')] }),
          api: api({ sub: 'APF · 8 levels' }),
          cache: cache(),
          ...three(),
          card: card('lab: nominal seats per priority level', [
            '# level           seats  who lands here',
            '+ node-high          98  node Leases',
            '  workload-high      98  built-in controllers',
            '  workload-low      245  other ServiceAccounts',
            '  global-default     49  other users',
            '! exempt              –  system:masters',
          ]),
        },
        {
          l1: L1(),
          l2: L2(),
          store: store({ label: 'write' }),
          ...replLinks(),
          feed: feed(),
          wout: watchOut({ label: 'watch' }),
        },
        [
          { path: ['l1'], kind: 'query', bounce: true, back: 'ack', rate: 1.2 },
          { path: ['l2', 'store'], kind: 'beat', rate: 0.6 },
          ...replFlows(0.6),
          { path: ['feed', 'wout'], kind: 'watch', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'NOSPACE',
      chapter: 'problem',
      title: 'etcd hits its space quota and refuses writes',
      body: [
        'etcd keeps old revisions of every key until they are <span class="term">compacted</span>; kube-apiserver asks for that every 5 minutes. Compaction frees space inside the database file but does not shrink it. When a member’s file reaches the <span class="term">space quota</span>, 2 GiB by default, etcd raises a <code>NOSPACE</code> alarm.',
        'From then on the cluster only accepts reads and deletes. Every Kubernetes write fails with <code>mvcc: database space exceeded</code>. The lab reproduced it with a 16 MiB quota: one key, rewritten about 30 times with 400 KB, filled it.',
      ],
      changes: ['− report-bot finished, full LISTs 500/s → 0/s', '~ etcd database reaches its quota', '+ NOSPACE alarm on all members', '~ every write fails, kubelet Leases too', '~ API health OK → NOSPACE'],
      metrics: { members: 3, quorum: '2 of 3', conflicts: 1, lists: 0, api: { v: 'NOSPACE', tone: 'bad' } },
      scene: scene(
        {
          c1: kubectl({ sub: 'apply fails' }),
          c2: kubelets(),
          c3: controllers({ sub: 'writes fail' }),
          api: api({ sub: 'writes rejected' }),
          cache: cache(),
          ...three({
            cluster: { sub: 'alarm: NOSPACE' },
            m1: { sub: 'NOSPACE', tone: 'red' },
            m2: { sub: 'NOSPACE', tone: 'red' },
            m3: { sub: 'NOSPACE', tone: 'red' },
          }),
          card: card('lab: 1 member, 16 MiB quota', [
            '! next put → mvcc: database space exceeded',
            '! alarm list → alarm:NOSPACE',
            '+ get → still answers',
            '# one key, ~30 revisions × ~400 KB',
            '# real default: 2147483648 bytes = 2 GiB',
          ]),
        },
        {
          l1: L1({ style: 'fail', label: 'apply' }),
          l2: L2({ style: 'fail', label: 'Lease' }),
          store: store({ style: 'fail' }),
          feed: feed(),
          wout: watchOut({ label: 'watch' }),
        },
        [
          { path: ['l1', 'store'], kind: 'fail', rate: 0.6 },
          { path: ['l2'], kind: 'fail', rate: 0.4 },
          { path: ['feed', 'wout'], kind: 'watch', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Defrag',
      chapter: 'solution',
      title: 'Compact, defragment, disarm, then raise the quota',
      body: [
        'Recovery takes three commands. Compact old revisions (kube-apiserver usually has already). <span class="term">Defragment</span> each member, which hands the freed space back to the disk: the lab file went from 16.5 MB to 0.42 MB. Then <code>etcdctl alarm disarm</code>, because the alarm does not clear by itself.',
        'Defrag blocks reads and writes on that member while it runs, so do one member at a time. Then find what grew, and raise <code>--quota-backend-bytes</code> if needed: etcd suggests at most 8 GiB.',
      ],
      callout: { kind: 'tip', text: 'Watch the database size and alert well before the quota. A NOSPACE alarm is far easier to prevent than to recover from.' },
      changes: ['~ members compacted and defragmented', '− NOSPACE alarm disarmed', '~ quota 2 GiB → 8 GiB', '~ API health NOSPACE → OK'],
      metrics: { members: 3, quorum: '2 of 3', conflicts: 1, lists: 0, api: { v: 'OK', tone: 'good' } },
      scene: scene(
        {
          c1: kubectl(),
          c2: kubelets(),
          c3: controllers({ sub: 'informers · watch' }),
          api: api(),
          cache: cache(),
          ...three({
            cluster: { sub: 'quota 8 GiB' },
            m1: { sub: 'defragged' },
            m2: { sub: 'defragged' },
            m3: { sub: 'defragged' },
          }),
          card: card('lab: recover from NOSPACE', [
            'etcdctl compact 34',
            'etcdctl defrag      # one member at a time',
            '+ db size 16.5 MB → 0.42 MB',
            'etcdctl alarm disarm',
            '+ etcdctl put foo bar → OK',
          ]),
        },
        {
          l1: L1({ label: 'apply' }),
          l2: L2({ label: 'Lease' }),
          store: store({ label: 'write' }),
          ...replLinks(),
          feed: feed(),
          wout: watchOut({ label: 'watch' }),
        },
        [
          { path: ['l1', 'store'], kind: 'meta', rate: 0.6 },
          { path: ['l2', 'store'], kind: 'beat', rate: 0.4 },
          ...replFlows(),
          { path: ['feed', 'wout'], kind: 'watch', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'What keeps the control plane standing',
      body: [
        '<ul class="takeaways">' +
          '<li>Every object is a key in etcd, and only kube-apiserver talks to etcd. Lose etcd and the cluster can no longer change.</li>' +
          '<li>Raft commits a write on a majority, floor(n/2)+1. Run 3 or 5 members; 4 survives no more failures than 3.</li>' +
          '<li>resourceVersion is the etcd revision. A stale update gets <code>409 Conflict</code>: re-read, re-apply, retry.</li>' +
          '<li>Informers LIST once and then WATCH from the watch cache; bookmarks keep them resumable, <code>410 Gone</code> means LIST again.</li>' +
          '<li>APF isolates traffic in priority levels; run bots as ServiceAccounts, never as system:masters. Watch etcd’s size against its quota.</li>' +
          '</ul>',
      ],
      callout: { kind: 'next', text: 'Next up: <b>Controllers, Finalizers & Garbage Collection</b>. The watches from this lesson feed the loops that keep desired and actual state equal.' },
      changes: ['+ report-bot back, as a ServiceAccount in workload-low', '+ kubelets tagged node-high', '~ card: the whole setup at a glance'],
      metrics: { members: 3, quorum: '2 of 3', conflicts: 1, lists: 0, api: { v: 'OK', tone: 'good' } },
      scene: healthyScene,
    },
  ],
};
