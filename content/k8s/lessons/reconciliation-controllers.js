import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast. Act 1 (steps 1–5): the Checkout Deployment, its ReplicaSet and Pods, reconciled by
// kube-controller-manager through kube-apiserver. Act 2 (6–7): the same chain, deleted.
// Act 3 (8–11): objects that stand for things outside the API (a cloud load balancer, a bucket).
const kubectl = (o = {}) => box(110, 60, 'kubectl', { icon: 'code', tone: 'slate', sub: 'engineer', ...o });
const api = (o = {}) => box(330, 60, 'kube-apiserver', { icon: 'controller', tone: 'blue', sub: 'watch · write', ...o });
const kcm = (o = {}) => box(660, 60, 'kube-controller-manager', { icon: 'controller', tone: 'blue', sub: 'leader', ...o });

const deploy = (o = {}) => box(110, 280, 'Deployment', { icon: 'controller', tone: 'blue', sub: 'checkout · replicas: 3', ...o });
const rs = (o = {}) => box(370, 280, 'ReplicaSet', { icon: 'controller', tone: 'teal', sub: 'want 3 · have 3', ...o });

const podYs = [205, 260, 315, 370];
const pod = (slot, name, o = {}) => box(650, podYs[slot], name, { icon: 'service', tone: 'blue', sub: 'Running', w: 150, h: 44, ...o });
// Pods by slot: [id, label, options]; keeps ids stable as Pods die and are replaced.
const pods = (list) => Object.fromEntries(list.map(([id, name, o], i) => [id, pod(i, name, o)]));

// Links that keep steady anchors across steps.
const watchLink = (o = {}) => link('kcm', 'api', { fromSide: 'l', toSide: 'r', tone: 'teal', label: 'watch', heads: 'both', ...o });
const applyLink = (o = {}) => link('kubectl', 'api', { fromSide: 'r', toSide: 'l', tone: 'blue', label: 'apply', ...o });
const ownRs = (o = {}) => link('deploy', 'rs', { fromSide: 'r', toSide: 'l', tone: 'blue', label: 'owns', ...o });
const ownPod = (id, slot, o = {}) => link('rs', id, { fromSide: 'r', toSide: 'l', tone: 'teal', label: slot === 0 ? 'owns' : '', labelAt: 0.75, ...o });
const ownPods = (ids, o = {}) => Object.fromEntries(ids.map((id, i) => [`own_${id}`, ownPod(id, i, o)]));

// Act 3 cast: the cloud account on the right, outside the API.
const cloud = (o = {}) => zone(650, 320, 240, 150, 'Cloud account', { tone: 'slate', dashed: true, sub: 'outside the API', ...o });
const lb = (o = {}) => box(650, 320, 'cloud LB', { icon: 'globe', tone: 'blue', sub: '203.0.113.10', ...o });
const bucket = (o = {}) => box(650, 320, 'backup bucket', { icon: 'disk', tone: 'teal', sub: 'orders-db dumps', ...o });
const ccm = (o = {}) => box(660, 60, 'cloud-controller-manager', { icon: 'controller', tone: 'blue', sub: 'service controller', ...o });
const svc = (o = {}) => box(380, 280, 'Service', { icon: 'split', tone: 'blue', sub: 'checkout · LoadBalancer', ...o });
const lbLink = (o = {}) => link('ccm', 'lb', { fromSide: 'b', toSide: 't', tone: 'blue', label: 'create LB', labelAt: 0.3, ...o });

const recapScene = scene(
  {
    kubectl: kubectl({ sub: 'patched finalizers' }),
    api: api(),
    op: box(660, 60, 'backup-operator', { icon: 'controller', tone: 'red', state: 'down', sub: 'uninstalled' }),
    cloud: cloud(),
    bucket: bucket({ tone: 'red', sub: 'leaked · still billed', tags: [tag('no owner', 'red')] }),
    ns: zone(380, 300, 240, 170, 'Namespace staging', { tone: 'orange', dashed: true, sub: 'gone' }),
    cr: box(380, 320, 'DbBackup', { icon: 'file', tone: 'slate', state: 'dim', sub: 'nightly · deleted' }),
    statusPanel: panel(130, 300, 'What was skipped', ['! bucket never deleted', '# finalizer said: clean me', '# patch only removed the note'], { w: 220 }),
  },
  {
    apply: applyLink({ label: 'patch', labelAt: 0.45 }),
  },
  [{ path: ['apply'], kind: 'meta', rate: 0.6 }],
);

export default {
  id: 'reconciliation-controllers',
  title: 'Controllers, Finalizers & Garbage Collection',
  summary: 'Level-triggered control loops, owner references that clean up children, and finalizers that block deletion.',
  minutes: 12,
  level: 'intermediate',
  checks: {
    // Step 7's comparison table reads as one long sentence; step 9 names the finalizer in full.
    ignore: ['long-text@step 7', 'long-text@step 9'],
  },
  metrics: [
    { key: 'drift', label: 'Drift gap', unit: 'pods', better: 'lower' },
    { key: 'orphans', label: 'Left behind', better: 'lower' },
    { key: 'finalizers', label: 'Finalizers' },
    { key: 'state', label: 'State' },
  ],
  legend: [
    ['watch', 'watch / list'],
    ['meta', 'API write / delete'],
    ['beat', 'Lease renew'],
    ['fail', 'lost event / failure'],
  ],
  goals: [
    { text: 'Why a level-triggered loop heals a gap that an event-driven script misses forever', step: 3 },
    { text: 'What metadata.generation and status.observedGeneration tell you about a controller', step: 4 },
    { text: 'How a Lease keeps only one kube-controller-manager acting at a time', step: 5 },
    { text: 'How ownerReferences let the garbage collector delete children, and the three cascade modes', step: 6 },
    { text: 'How finalizers hold an object in deletion until a controller cleans up outside the API', step: 9 },
    { text: 'Why objects get stuck terminating and what removing a finalizer by hand costs', step: 11 },
  ],
  quiz: [
    {
      q: 'Network trouble breaks the ReplicaSet controller’s watch for ten minutes, and during that time a Checkout Pod is deleted. What happens when the connection comes back?',
      options: [
        'Nothing: the delete event was lost, so the gap stays until someone notices',
        'The informer resumes or re-lists, the controller counts 2 of 3 and creates a Pod',
        'kube-apiserver replays every missed event from etcd, however old it is',
      ],
      answer: 1,
      why: 'A reconcile compares current state with <code>spec</code>; it does not need the delete event. Whether the informer resumes its watch or has to list again, its cache shows 2 Pods against 3 wanted, and that is enough to act. The API server keeps only a few minutes of history, so it cannot replay everything.',
    },
    {
      q: 'You run <code>kubectl delete deployment checkout --cascade=orphan</code>. What is still running a minute later?',
      options: [
        'Nothing: the garbage collector deletes the ReplicaSet and Pods in the background',
        'The Pods only: the ReplicaSet is deleted and its Pods lose their owner',
        'The ReplicaSet and its Pods, still serving, with no Deployment above them',
      ],
      answer: 2,
      why: 'Orphan removes the Deployment and strips the owner reference from its ReplicaSet; nothing is deleted below it. The ReplicaSet keeps its Pods at the count it had. Background (the default) is the mode that deletes the children.',
    },
    {
      q: '<code>kubectl delete svc checkout --wait=false</code> prints “deleted”, yet <code>kubectl get svc checkout -o yaml</code> still shows the Service with a <code>deletionTimestamp</code>. Why?',
      options: [
        'Its finalizer is still listed: the controller has not finished removing the cloud LB',
        'The API server is slow to replicate the delete to the other etcd members',
        'kubectl printed “deleted” by mistake; the request was rejected',
      ],
      answer: 0,
      why: 'Deleting an object with finalizers only sets <code>deletionTimestamp</code>. It stays until every finalizer is removed, here <code>service.kubernetes.io/load-balancer-cleanup</code>, which the service controller removes after deleting the load balancer.',
    },
    {
      q: 'Harbor Shop uninstalled its backup operator, then deleted the <code>staging</code> namespace. It has been <code>Terminating</code> for an hour. What is the safe fix?',
      options: [
        'Patch the namespace’s status phase to Active and delete it again',
        'Reinstall the operator, or delete the bucket yourself, then let the finalizer go',
        'Restart kube-controller-manager so its namespace controller tries again',
      ],
      answer: 1,
      why: 'The namespace waits on the <code>DbBackup</code>’s finalizer, which only the operator removes. Removing it by hand works but skips the cleanup it stood for, so do that cleanup first. Restarting other controllers changes nothing: none of them owns that finalizer.',
    },
    {
      q: 'Harbor Shop runs three <code>kube-controller-manager</code> replicas for high availability. Why do they not all create Pods for the same ReplicaSet?',
      options: [
        'Each one handles a third of the namespaces, assigned by kube-apiserver',
        'kube-apiserver rejects writes from the two that are not the leader',
        'Only the one holding the kube-controller-manager Lease runs its loops',
      ],
      answer: 2,
      why: 'With <code>--leader-elect=true</code> (the default) each replica tries to take the <code>kube-controller-manager</code> Lease in <code>kube-system</code>; only the holder starts its controllers. The others wait and take over if it stops renewing.',
    },
  ],
  steps: [
    {
      short: 'The loop',
      chapter: 'setup',
      title: 'A controller observes, compares and acts, forever',
      body: [
        'Harbor Shop’s Checkout runs as a <code>Deployment</code> with <code>replicas: 3</code>. Inside <code>kube-controller-manager</code>, small programs called <span class="term">controllers</span> each own one kind of object.',
        'Each runs a <span class="term">control loop</span>: <b>observe</b> the current state through <code>kube-apiserver</code>, <b>compare</b> it with the desired state in <code>spec</code>, and <b>act</b> to close the gap. Then it does it again.',
        'The ReplicaSet controller sees 3 Pods wanted and 3 running: the gap is 0, so it does nothing.',
      ],
      callout: { kind: 'insight', text: 'Controllers never touch containers. They read and write API objects; kube-scheduler and kubelet do the rest.' },
      metrics: { drift: 0, orphans: 0, finalizers: 0, state: { v: 'synced', tone: 'good' } },
      scene: scene(
        {
          kubectl: kubectl({ state: 'dim' }),
          api: api(),
          kcm: kcm({ sub: 'ReplicaSet controller' }),
          deploy: deploy(),
          rs: rs(),
          ...pods([['pa', 'checkout-a'], ['pb', 'checkout-b'], ['pc', 'checkout-c']]),
        },
        {
          watch: watchLink(),
          own: ownRs(),
          ...ownPods(['pa', 'pb', 'pc']),
        },
        [{ path: ['-watch'], kind: 'watch', rate: 0.6 }],
      ),
    },
    {
      short: 'Lost event',
      chapter: 'problem',
      title: 'A script that waits for events misses one, and never recovers',
      body: [
        'Before Kubernetes, Harbor Shop healed with a script: on every <code>Pod deleted</code> event it created a new Pod. That is <span class="term">edge-triggered</span>: it acts on a change, not on the state.',
        'Run that idea on the cluster without a ReplicaSet. <code>checkout-c</code> dies while the script’s connection is down for a moment. The event is never delivered.',
        'Nothing else will ever fire. The script has no reason to look again, so Checkout stays one Pod short until a person notices.',
      ],
      changes: ['+ pod-restarter script replaces the ReplicaSet', '~ checkout-c deleted', '~ Pod deleted event lost', '~ Drift gap 0 → 1', '~ State synced → drifting'],
      metrics: { drift: { v: 1, tone: 'bad' }, orphans: 0, finalizers: 0, state: { v: 'drifting', tone: 'bad' } },
      scene: scene(
        {
          kubectl: kubectl({ state: 'dim' }),
          script: box(110, 165, 'pod-restarter', { icon: 'zap', tone: 'slate', sub: 'on: Pod deleted', tags: [tag('missed 1', 'red')] }),
          api: api(),
          kcm: kcm({ state: 'dim', sub: 'no ReplicaSet here' }),
          deploy: deploy({ state: 'dim', sub: 'not used' }),
          rs: rs({ state: 'dim', sub: 'not used' }),
          ...pods([['pa', 'checkout-a'], ['pb', 'checkout-b'], ['pc', 'checkout-c', { tone: 'red', state: 'down', sub: 'deleted' }]]),
        },
        {
          event: link('api', 'script', { fromSide: 'l', toSide: 'r', style: 'fail', label: 'event' }),
        },
        [{ path: ['event'], kind: 'fail', rate: 0.7 }],
      ),
    },
    {
      short: 'Level',
      chapter: 'solution',
      title: 'A level-triggered loop compares state, so a missed event does not matter',
      body: [
        'Kubernetes controllers are <span class="term">level-triggered</span>: they act on the current state, whatever events came before. Events only say “look again”.',
        'The ReplicaSet controller sees Pods through an <span class="term">informer</span>, the LIST-then-WATCH cache from <b>etcd, Raft Quorum &amp; the API Server</b>. When the connection returns, the informer resumes its watch or lists again.',
        'Either way the cache shows 2 Pods against 3 wanted, and the controller creates <code>checkout-d</code>.',
      ],
      callout: { kind: 'tip', text: 'Events are an optimisation. kube-controller-manager also re-queues every cached object on a resync, every 12 to 24 hours by default (--min-resync-period 12h).' },
      changes: ['− pod-restarter script', '− checkout-c', '+ Informer panel: list, watch, cache', '+ checkout-d created', '~ Drift gap 1 → 0', '~ State drifting → synced'],
      metrics: { drift: { v: 0, tone: 'good' }, orphans: 0, finalizers: 0, state: { v: 'synced', tone: 'good' } },
      scene: scene(
        {
          kubectl: kubectl({ state: 'dim' }),
          api: api(),
          kcm: kcm({ sub: 'want 3 · have 2 → create' }),
          deploy: deploy(),
          rs: rs({ sub: 'want 3 · have 3' }),
          ...pods([['pa', 'checkout-a'], ['pb', 'checkout-b'], ['pd', 'checkout-d', { sub: 'created', tags: [tag('new', 'green')] }]]),
          informer: panel(370, 440, 'Informer → reconcile', ['# LIST Pods, then WATCH from there', '> cache: 2 Pods match selector', '+ want 3, have 2: create 1 Pod'], { w: 310 }),
        },
        {
          watch: watchLink({ label: 'list + watch' }),
          own: ownRs(),
          ...ownPods(['pa', 'pb', 'pd']),
        },
        [
          { path: ['-watch'], kind: 'watch', rate: 0.8 },
          { path: ['watch'], kind: 'meta', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Generation',
      chapter: 'technique',
      title: 'generation and observedGeneration say whether a controller has caught up',
      body: [
        'An engineer runs <code>kubectl scale deployment checkout --replicas=4</code>. A change to <code>spec</code> bumps <span class="term">metadata.generation</span>, here 1 → 2. Status updates do not.',
        'When the Deployment controller has acted on that spec, it writes <span class="term">status.observedGeneration</span> = 2. Until the two match, the status you read describes an older spec.',
        '<code>kubectl rollout status</code> checks exactly this and prints “Waiting for deployment spec update to be observed” while they differ.',
      ],
      callout: { kind: 'tip', text: 'Automation that waits for a rollout should check observedGeneration ≥ generation before trusting readyReplicas.' },
      changes: ['~ kubectl scale: replicas 3 → 4', '− Informer panel', '+ generation panel: 2, observed still 1', '~ Drift gap 0 → 1', '~ State synced → catching up'],
      metrics: { drift: { v: 1, tone: 'warn' }, orphans: 0, finalizers: 0, state: { v: 'catching up', tone: 'warn' } },
      scene: scene(
        {
          kubectl: kubectl({ sub: 'scale --replicas=4', tags: [tag('replicas: 4', 'blue')] }),
          api: api(),
          kcm: kcm({ sub: 'Deployment controller' }),
          deploy: deploy({ sub: 'checkout · replicas: 4' }),
          rs: rs({ sub: 'want 3 · not told yet' }),
          ...pods([['pa', 'checkout-a'], ['pb', 'checkout-b'], ['pd', 'checkout-d']]),
          gen: panel(370, 440, 'checkout generation', ['> metadata.generation: 2', '! status.observedGeneration: 1', '# rollout status: waiting'], { w: 310 }),
        },
        {
          apply: applyLink({ label: 'scale' }),
          watch: watchLink(),
          own: ownRs(),
          ...ownPods(['pa', 'pb', 'pd']),
        },
        [
          { path: ['apply'], kind: 'meta', rate: 0.7 },
          { path: ['-watch'], kind: 'watch', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Leader',
      chapter: 'technique',
      title: 'Three controller managers, one Lease: only the leader acts',
      body: [
        'For high availability Harbor Shop runs three control-plane nodes, each with a <code>kube-controller-manager</code>. If all three ran their loops, each would create the missing Pod.',
        'So each first tries to take a <span class="term">Lease</span> (<code>coordination.k8s.io/v1</code>) named <code>kube-controller-manager</code> in <code>kube-system</code>. The holder is the <span class="term">leader</span> and renews it every 2 s; the others wait.',
        'A leader that cannot renew for 10 s gives up and exits. Standbys wait <code>leaseDurationSeconds: 15</code> after the last renewal they saw, then one takes the Lease and starts from a fresh list.',
      ],
      callout: { kind: 'insight', text: 'Because loops are level-triggered, a new leader needs no hand-over: it lists the cluster and carries on.' },
      changes: ['+ Two standby kube-controller-manager replicas', '− generation panel', '+ Lease panel', '+ checkout-e created, Running', '~ ReplicaSet want 4 · have 4', '~ Drift gap 1 → 0', '~ State catching up → synced'],
      metrics: { drift: { v: 0, tone: 'good' }, orphans: 0, finalizers: 0, state: { v: 'synced', tone: 'good' } },
      scene: scene(
        {
          kubectl: kubectl({ state: 'dim' }),
          api: api(),
          kcm: kcm({ sub: 'leader · holds Lease' }),
          kcmB: box(660, 132, 'kube-controller-manager', { icon: 'controller', tone: 'slate', state: 'dim', sub: 'standby × 2 · waiting' }),
          deploy: deploy({ sub: 'checkout · replicas: 4' }),
          rs: rs({ sub: 'want 4 · have 4' }),
          ...pods([['pa', 'checkout-a'], ['pb', 'checkout-b'], ['pd', 'checkout-d'], ['pe', 'checkout-e']]),
          lease: panel(370, 440, 'Lease kube-system/kube-controller-manager', ['> holderIdentity: cp-1_9dd6…', '# leaseDurationSeconds: 15', '# renewTime: every 2 s'], { w: 310 }),
        },
        {
          watch: watchLink({ label: 'renew Lease', heads: 'end' }),
          own: ownRs(),
          ...ownPods(['pa', 'pb', 'pd', 'pe']),
        },
        [{ path: ['watch'], kind: 'beat', rate: 0.6 }],
      ),
    },
    {
      short: 'Owners',
      chapter: 'technique',
      title: 'ownerReferences link each child to its parent, so deletes cascade',
      body: [
        'Every Pod carries <span class="term">ownerReferences</span> naming its ReplicaSet by kind, name and <code>uid</code>; the ReplicaSet names its Deployment. The controllers stamp these when they create the children.',
        'The engineer runs <code>kubectl delete deployment checkout</code>. The API removes the Deployment at once. The <span class="term">garbage collector</span> in <code>kube-controller-manager</code> then finds a ReplicaSet whose owner is gone, and deletes it and its Pods.',
        'This is <b>background</b> cascading deletion, the default.',
      ],
      callout: { kind: 'insight', text: 'Labels select; owner references own. A Service selects Pods by label, but deleting it never deletes them.' },
      changes: ['− Standby kube-controller-manager', '− Lease panel', '+ ownerReferences panel', '~ Deployment deleted', '~ ReplicaSet and Pods Terminating', '~ Drift gap 0 → —', '~ State synced → deleting'],
      metrics: { drift: null, orphans: 0, finalizers: 0, state: { v: 'deleting', tone: 'warn' } },
      scene: scene(
        {
          kubectl: kubectl({ sub: 'delete deployment' }),
          api: api(),
          kcm: kcm({ sub: 'garbage collector' }),
          deploy: deploy({ state: 'dim', sub: 'deleted' }),
          rs: rs({ tone: 'amber', sub: 'owner gone → delete' }),
          ...pods([
            ['pa', 'checkout-a', { tone: 'amber', sub: 'Terminating' }],
            ['pb', 'checkout-b', { tone: 'amber', sub: 'Terminating' }],
            ['pd', 'checkout-d', { tone: 'amber', sub: 'Terminating' }],
            ['pe', 'checkout-e', { tone: 'amber', sub: 'Terminating' }],
          ]),
          refs: panel(370, 440, 'checkout-a ownerReferences', ['> kind: ReplicaSet', '# controller: true', '# blockOwnerDeletion: true'], { w: 310 }),
        },
        {
          apply: applyLink({ label: 'delete' }),
          watch: watchLink({ label: 'delete children', heads: 'end', tone: 'amber' }),
          own: ownRs({ style: 'off' }),
          ...ownPods(['pa', 'pb', 'pd', 'pe'], { tone: 'amber' }),
        },
        [
          { path: ['apply'], kind: 'meta', rate: 0.6 },
          { path: ['watch'], kind: 'meta', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Cascade',
      chapter: 'tradeoff',
      title: 'Orphan and foreground: two other ways to delete an owner',
      body: [
        'With <code>--cascade=orphan</code> the Deployment goes and nothing else. The garbage collector strips the owner reference from the ReplicaSet, which keeps its 4 Pods serving. Re-apply the same Deployment and it adopts that ReplicaSet back.',
        '<table><tr><th>--cascade</th><th>owner</th><th>children</th></tr><tr><td><code>background</code></td><td>gone now</td><td>deleted after</td></tr><tr><td><code>foreground</code></td><td>waits</td><td>deleted first</td></tr><tr><td><code>orphan</code></td><td>gone now</td><td>kept</td></tr></table>',
        'Foreground marks the owner with a <code>foregroundDeletion</code> finalizer: it stays visible until its children are gone.',
      ],
      changes: ['~ kubectl delete --cascade=orphan', '~ ReplicaSet and 4 Pods kept, Running', '− owner link from Deployment', '~ Left behind 0 → 5', '~ State deleting → orphaned'],
      metrics: { drift: null, orphans: { v: 5, tone: 'warn' }, finalizers: 0, state: { v: 'orphaned', tone: 'warn' } },
      scene: scene(
        {
          kubectl: kubectl({ sub: '--cascade=orphan' }),
          api: api(),
          kcm: kcm({ sub: 'garbage collector' }),
          deploy: deploy({ state: 'dim', sub: 'deleted' }),
          rs: rs({ sub: 'want 4 · have 4', tags: [tag('no owner', 'amber')] }),
          ...pods([['pa', 'checkout-a'], ['pb', 'checkout-b'], ['pd', 'checkout-d'], ['pe', 'checkout-e']]),
          refs: panel(370, 440, 'ReplicaSet ownerReferences', ['! (none)', '# its Pods still name it', '# re-apply → adopted back'], { w: 310 }),
        },
        {
          apply: applyLink({ label: 'orphan' }),
          watch: watchLink({ label: 'strip ownerRef', heads: 'end' }),
          ...ownPods(['pa', 'pb', 'pd', 'pe']),
        },
        [
          { path: ['apply'], kind: 'meta', rate: 0.6 },
          { path: ['watch'], kind: 'meta', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Cloud leak',
      chapter: 'problem',
      title: 'Some objects stand for things the garbage collector cannot see',
      body: [
        'Checkout gets a <code>Service</code> of <code>type: LoadBalancer</code>. The service controller in <code>cloud-controller-manager</code> sees it and creates a load balancer in Harbor Shop’s cloud account.',
        'That load balancer is not an API object, so no owner reference can point at it. If deleting the Service removed it at once, a controller that was restarting would find nothing left to compare.',
        'The load balancer would keep running and billing, with nothing in the cluster that remembers it.',
      ],
      changes: ['− Deployment and ReplicaSet', '− checkout-a, checkout-b, checkout-d, checkout-e', '− kube-controller-manager', '+ cloud-controller-manager', '+ Service checkout (LoadBalancer)', '+ Cloud account with the LB', '~ Service deleted with no cleanup', '~ Left behind 5 → 1', '~ State orphaned → leaked'],
      metrics: { drift: null, orphans: { v: 1, tone: 'bad' }, finalizers: 0, state: { v: 'leaked', tone: 'bad' } },
      scene: scene(
        {
          kubectl: kubectl({ sub: 'delete svc checkout' }),
          api: api(),
          ccm: ccm({ state: 'dim', sub: 'restarting' }),
          svc: svc({ state: 'dim', sub: 'gone at once' }),
          cloud: cloud(),
          lb: lb({ tone: 'red', sub: 'still running', tags: [tag('no owner', 'red')] }),
        },
        {
          apply: applyLink({ label: 'delete' }),
          lbLink: lbLink({ style: 'off', label: '' }),
        },
        [{ path: ['apply'], kind: 'meta', rate: 0.6 }],
      ),
    },
    {
      short: 'Finalizer',
      chapter: 'solution',
      title: 'A finalizer holds the object until its cleanup is done',
      body: [
        'So the service controller adds a <span class="term">finalizer</span> to the Service: <code>service.kubernetes.io/load-balancer-cleanup</code>, a key in <code>metadata.finalizers</code>.',
        'Now <code>kubectl delete</code> only sets <code>metadata.deletionTimestamp</code>. The Service stays, terminating, and the controller sees it, deletes the load balancer, then removes its finalizer.',
        'When the list is empty, the API server deletes the object. Once deletion starts, finalizers can be removed but not added.',
      ],
      callout: { kind: 'tip', text: 'kubectl delete prints “deleted” as soon as the request is accepted, then waits (--wait=true by default) until the finalizers are gone.' },
      changes: ['+ finalizer load-balancer-cleanup on the Service', '~ Service terminating, deletionTimestamp set', '~ controller deletes the LB', '~ Finalizers 0 → 1', '~ Left behind 1 → 0', '~ State leaked → Terminating'],
      metrics: { drift: null, orphans: { v: 0, tone: 'good' }, finalizers: 1, state: { v: 'Terminating', tone: 'warn' } },
      scene: scene(
        {
          kubectl: kubectl({ sub: 'delete svc checkout' }),
          api: api(),
          ccm: ccm({ sub: 'cleanup, then unblock' }),
          svc: svc({ tone: 'amber', sub: 'deletionTimestamp set', tags: [tag('1 finalizer', 'amber')] }),
          fin: panel(130, 300, 'Service metadata', ['> finalizers:', '>  - …/load-balancer-cleanup', '# added by service controller'], { w: 220 }),
          cloud: cloud(),
          lb: lb({ state: 'dim', sub: 'being deleted' }),
        },
        {
          apply: applyLink({ label: 'delete' }),
          watch: link('ccm', 'api', { fromSide: 'l', toSide: 'r', tone: 'teal', label: 'watch', heads: 'both' }),
          lbLink: lbLink({ label: 'delete LB', tone: 'amber' }),
        },
        [
          { path: ['apply'], kind: 'meta', rate: 0.5 },
          { path: ['-watch'], kind: 'watch', rate: 0.6 },
          { path: ['lbLink'], kind: 'meta', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Stuck',
      chapter: 'problem',
      title: 'Uninstall the controller first, and its objects never finish deleting',
      body: [
        'Harbor Shop’s backup operator puts finalizer <code>harbor.shop/bucket-cleanup</code> on each <code>DbBackup</code> it manages. Someone uninstalls the operator, then deletes the <code>staging</code> namespace.',
        'The namespace controller deletes what it can, but <code>DbBackup nightly</code> waits for a finalizer no running controller will remove. The namespace stays <code>Terminating</code>, with the condition <code>NamespaceFinalizersRemaining</code>.',
        'Nothing is broken in the API: the object is doing exactly what its finalizer asked.',
      ],
      changes: ['− Service and LB', '− cloud-controller-manager', '+ Namespace staging with DbBackup nightly', '+ backup bucket', '+ backup-operator, uninstalled', '~ Namespace stuck Terminating', '~ State Terminating → stuck'],
      metrics: { drift: null, orphans: 0, finalizers: { v: 1, tone: 'bad' }, state: { v: 'stuck', tone: 'bad' } },
      scene: scene(
        {
          kubectl: kubectl({ sub: 'delete ns staging' }),
          api: api(),
          op: box(660, 60, 'backup-operator', { icon: 'controller', tone: 'red', state: 'down', sub: 'uninstalled' }),
          ns: zone(380, 300, 240, 170, 'Namespace staging', { tone: 'orange', sub: 'Terminating' }),
          cr: box(380, 320, 'DbBackup', { icon: 'file', tone: 'amber', sub: 'nightly · deleting', tags: [tag('1 finalizer', 'red')] }),
          statusPanel: panel(130, 300, 'staging conditions', ['! NamespaceFinalizersRemaining', '# harbor.shop/bucket-cleanup', '# in 1 resource instances'], { w: 220 }),
          cloud: cloud(),
          bucket: bucket(),
        },
        {
          apply: applyLink({ label: 'delete' }),
          opLink: link('op', 'api', { fromSide: 'l', toSide: 'r', style: 'fail', label: 'no one watching' }),
        },
        [{ path: ['opLink'], kind: 'fail', rate: 0.6 }],
      ),
    },
    {
      short: 'Force it',
      chapter: 'tradeoff',
      title: 'Removing a finalizer by hand frees the object and skips its cleanup',
      body: [
        'The quick fix is <code>kubectl patch dbbackup nightly -n staging --type=merge -p \'{"metadata":{"finalizers":null}}\'</code>. The object goes at once, and the namespace with it.',
        'But the finalizer stood for real work: the bucket is still there, billed, and now nothing points at it.',
        'Do it in order: reinstall the operator so it cleans up, or delete the bucket yourself, and only then remove the finalizer. Uninstall operators after deleting their objects, not before.',
      ],
      callout: { kind: 'warn', text: 'The Kubernetes docs say the same: remove a finalizer by hand only when you understand it and have done its work another way.' },
      changes: ['~ kubectl patch: finalizers null', '~ DbBackup and namespace deleted', '~ bucket leaked', '~ Finalizers 1 → 0', '~ Left behind 0 → 1', '~ State stuck → deleted'],
      metrics: { drift: null, orphans: { v: 1, tone: 'bad' }, finalizers: 0, state: { v: 'deleted', tone: 'warn' } },
      scene: recapScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        '<ul class="takeaways"><li><b>Control loops:</b> controllers observe through <code>kube-apiserver</code>, compare with <code>spec</code> and act, again and again.</li><li><b>Level, not edge:</b> informers list, watch and re-list, so a lost event only delays a fix. <code>observedGeneration</code> tells you a controller has seen the latest spec.</li><li><b>One leader:</b> replicas of <code>kube-controller-manager</code> share a Lease in <code>kube-system</code>; only the holder acts.</li><li><b>Ownership:</b> <code>ownerReferences</code> let the garbage collector delete children: background by default, or foreground, or orphan to keep them.</li><li><b>Finalizers:</b> they hold an object in deletion until a controller cleans up outside the API. Delete objects before their controller, and clean up before removing one by hand.</li></ul>',
      ],
      callout: { kind: 'next', text: 'Next up: <b>Custom Resources &amp; the Operator Pattern</b>. Teach the API new kinds of object, and write the controller that reconciles them.' },
      metrics: { drift: null, orphans: { v: 1, tone: 'bad' }, finalizers: 0, state: { v: 'deleted', tone: 'warn' } },
      scene: recapScene,
    },
  ],
};
