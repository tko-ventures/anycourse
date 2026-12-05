import { box, zone, panel, note, link, tag, scene } from '../../../engine/kit.js';

// The cast: Harbor Shop's Checkout Service on the left, ReplicaSet zones and Pods
// in the middle, and ReplicaSet / Deployment controllers on the right.
const svc = (o = {}) => box(76, 188, 'Service', { icon: 'split', tone: 'blue', sub: 'checkout', w: 128, ...o });
const deploy = (o = {}) => box(724, 188, 'Deployment', { icon: 'controller', tone: 'blue', sub: 'apps/v1 · 4', w: 128, ...o });
const rsCtrl = (o = {}) => box(724, 188, 'ReplicaSet', { icon: 'controller', tone: 'teal', sub: 'replicas: 4', w: 128, ...o });

const podXs = [242, 347, 452, 557];
const pod = (x, y, label, o = {}) => box(x, y, label, { icon: 'service', tone: 'blue', w: 92, h: 46, sub: 'v1 · ok', ...o });
const v1Pods = (n, y = 124, o = {}) =>
  Object.fromEntries(['a', 'b', 'c', 'd'].slice(0, n).map((k, i) => [`v1_${k}`, pod(podXs[i], y, `v1-${k}`, { tone: 'blue', sub: 'v1 · ok', ...o })]));
const v2Pods = (n, y = 272, o = {}) =>
  Object.fromEntries(['a', 'b', 'c', 'd'].slice(0, n).map((k, i) => [`v2_${k}`, pod(podXs[i], y, `v2-${k}`, { tone: 'teal', sub: 'v2 · ok', ...o })]));
const v3Pods = (n, y = 272, o = {}) =>
  Object.fromEntries(['a', 'b'].slice(0, n).map((k, i) => [`v3_${k}`, pod(podXs[i], y, `v3-${k}`, { tone: 'red', state: 'down', sub: 'Crash', ...o })]));

const rsZone = (id, y, label, o = {}) => ({
  [id]: zone(400, y, 436, 114, label, { tone: 'blue', ...o }),
});

const step9Scene = scene(
  {
    ruZone: zone(204, 246, 376, 418, 'RollingUpdate (default)', { tone: 'blue', sub: 'zero downtime' }),
    ruCtrl: box(104, 166, 'RollingUpdate', { icon: 'split', tone: 'blue', sub: '25% / 25%', w: 152 }),
    ruV1: box(292, 114, 'checkout-v1', { icon: 'service', tone: 'blue', sub: '2 Pods live', w: 140, h: 46 }),
    ruV2: box(292, 218, 'checkout-v2', { icon: 'service', tone: 'teal', sub: '2 Pods live', w: 140, h: 46 }),
    ruPanel: panel(204, 366, 'Overlap trade-off', [
      '+ 100% uptime during version swap',
      '! v1 and v2 serve side by side',
      '# DB and API must stay compatible',
    ], { w: 344 }),
    recZone: zone(596, 246, 376, 418, 'Recreate (strategy.type)', { tone: 'amber', dashed: true, sub: 'zero overlap' }),
    recCtrl: box(496, 166, 'Recreate', { icon: 'controller', tone: 'amber', sub: 'kill → boot', w: 124 }),
    recV1: box(684, 114, 'checkout-v1', { icon: 'service', tone: 'red', state: 'down', sub: '0 · killed', w: 140, h: 46 }),
    recV2: box(684, 218, 'checkout-v2', { icon: 'service', tone: 'slate', state: 'dim', sub: '0 · waiting', w: 140, h: 46 }),
    recPanel: panel(596, 366, 'Zero-overlap trade-off', [
      '! 0% capacity until new Pods boot',
      '+ old and new never run together',
      '# fits breaking schema migrations',
    ], { w: 344 }),
  },
  {
    ru1: link('ruCtrl', 'ruV1', { fromSide: 't', toSide: 'l', tone: 'blue', label: 'live', labelAt: 0.62 }),
    ru2: link('ruCtrl', 'ruV2', { fromSide: 'b', toSide: 'l', tone: 'teal', label: 'live', labelAt: 0.62 }),
    rec1: link('recCtrl', 'recV1', { fromSide: 't', toSide: 'l', style: 'fail', label: 'kill', labelAt: 0.62 }),
    rec2: link('recCtrl', 'recV2', { fromSide: 'b', toSide: 'l', style: 'off', label: 'wait', labelAt: 0.62 }),
  },
  [
    { paths: [['ru1'], ['ru2']], kind: 'http', bounce: true, back: 'ack', rate: 1.4 },
    { path: ['rec1'], kind: 'fail', rate: 0.6 },
  ],
);

export default {
  id: 'deployments-rollouts',
  title: 'ReplicaSets, Deployments & Rollouts',
  summary: 'Hold replica counts with ReplicaSets and roll updates or rollbacks safely with Deployments.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'v1', label: 'Ready v1 pods' },
    { key: 'v2', label: 'Ready v2 pods' },
    { key: 'cap', label: 'Total capacity', unit: '%' },
    { key: 'status', label: 'Rollout state' },
  ],
  legend: [
    ['http', 'HTTP traffic'],
    ['ack', 'response'],
    ['watch', 'reconcile / watch'],
    ['meta', 'template / undo'],
    ['fail', 'dropped / crashing'],
  ],
  goals: [
    { text: 'Why bare Pods stay dead and how a ReplicaSet keeps four copies running', step: 2 },
    { text: 'Why editing a ReplicaSet stalls and how a Deployment creates new versions', step: 4 },
    { text: 'How RollingUpdate maxSurge and maxUnavailable govern rollout capacity', step: 5 },
    { text: 'How maxUnavailable halts broken rollouts and how rollback restores a ReplicaSet', step: 8 },
    { text: 'When Recreate trades zero downtime for zero version overlap', step: 9 },
  ],
  quiz: [
    {
      q: 'Harbor Shop updates the container image from <code>v1</code> to <code>v2</code> in a standalone <code>ReplicaSet</code> manifest with <code>replicas: 4</code>. Why do all four running Pods stay on <code>v1</code>?',
      options: [
        'The ReplicaSet waits for a manual rollout resume command first',
        'A ReplicaSet only checks Pod count and leaves running Pods alone',
        'Kubernetes forbids image updates on any ReplicaSet after creation',
      ],
      answer: 1,
      why: 'A <b>ReplicaSet</b> only checks whether the number of Pods matching its label selector equals <code>spec.replicas</code>. Since 4 matching <code>v1</code> Pods already exist, it leaves them alone; only newly created Pods use the edited template, which is why you manage rollouts with a <code>Deployment</code>.',
    },
    {
      q: 'Harbor Shop runs a <code>Deployment</code> with <code>replicas: 4</code> and default <code>RollingUpdate</code> settings (<code>maxSurge: 25%</code>, <code>maxUnavailable: 25%</code>). What Pod counts can exist mid-rollout?',
      options: [
        'Up to 8 total Pods at once, with at least 4 Pods always ready',
        'Up to 4 total Pods at once, dropping to 2 ready during swaps',
        'Up to 5 total Pods at once, with at least 3 Pods always ready',
      ],
      answer: 2,
      why: 'With 4 replicas, <code>25%</code> of 4 is 1. <code>maxSurge: 25%</code> allows 1 extra Pod (<code>5</code> total, 125%), while <code>maxUnavailable: 25%</code> caps unready Pods at 1 (keeping at least <code>3</code> ready, 75%).',
    },
    {
      q: 'A broken <code>checkout:v3</code> rollout enters <code>CrashLoopBackOff</code> on a 4-replica <code>Deployment</code> using default <code>RollingUpdate</code>. What happens to Harbor Shop traffic, and how do you recover fastest?',
      options: [
        'Three v2 Pods stay serving; run kubectl rollout undo to restore 4',
        'All four v2 Pods are replaced; rebuild and push a new v4 image',
        'Kubernetes deletes rs-v2 immediately; re-apply the old v1 YAML',
      ],
      answer: 0,
      why: 'Because <code>maxUnavailable: 25%</code> keeps at least 3 Pods ready and <code>maxSurge: 25%</code> caps total Pods at 5, the rollout freezes with 3 healthy <code>v2</code> Pods still serving. Running <code>kubectl rollout undo deployment/checkout</code> triggers a fast <b>rollback</b> by scaling the kept <code>rs-v2</code> back to 4.',
    },
    {
      q: 'Harbor Shop plans a database migration that breaks backward compatibility between <code>checkout:v1</code> and <code>checkout:v2</code>. Which Deployment strategy prevents mixed-version corruption, and at what cost?',
      options: [
        'RollingUpdate with maxSurge 0, causing zero downtime or overlap',
        'Recreate, which kills all v1 Pods first and causes brief downtime',
        'Recreate, which doubles capacity briefly before stopping v1 Pods',
      ],
      answer: 1,
      why: 'Under <b>Recreate</b>, Kubernetes terminates every <code>v1</code> Pod before starting any <code>v2</code> Pod, preventing two incompatible versions from hitting the database together at the cost of a brief outage. Setting <code>maxSurge: 0</code> on <b>RollingUpdate</b> still overlaps versions sequentially.',
    },
  ],
  steps: [
    {
      short: 'Bare Pod',
      chapter: 'setup',
      title: 'A bare Pod vanishes for good when its node fails',
      body: [
        'Harbor Shop creates one bare <code>checkout:v1</code> Pod directly on <code>node-1</code> without any controller above it.',
        'When <code>node-1</code> fails and is removed, the Pod disappears for good. No loop watches its desired count, so <code>Service</code> traffic hits zero backends and Checkout goes down.',
      ],
      callout: {
        kind: 'warn',
        text: 'Never run production workloads as naked Pods. A Pod is a single mortal instance, not a self-healing controller.',
      },
      metrics: { v1: { v: 0, tone: 'bad' }, v2: null, cap: { v: 0, tone: 'bad' }, status: { v: 'lost', tone: 'bad' } },
      scene: scene(
        {
          svc: svc({ sub: '0 endpoints' }),
          node1: zone(400, 188, 340, 176, 'Node · node-1', { tone: 'red', state: 'down', sub: 'failed' }),
          barePod: box(400, 198, 'checkout-v1', {
            icon: 'service',
            tone: 'red',
            state: 'down',
            sub: 'bare Pod · no owner',
            tags: [tag('vanished', 'red')],
          }),
          barePanel: panel(400, 416, 'Bare Pod (unmanaged)', [
            '! Pod created directly without a controller',
            '! node-1 failed → Pod vanished for good',
            '+ wrap Pods in a ReplicaSet to self-heal',
          ], { w: 480 }),
        },
        {
          toBare: link('svc', 'barePod', { style: 'fail', label: '0 ready' }),
        },
        [{ path: ['toBare'], kind: 'fail', rate: 0.9 }],
      ),
    },
    {
      short: 'ReplicaSet',
      chapter: 'solution',
      title: 'A ReplicaSet holds four matching Pods across failures',
      body: [
        'A <span class="term">ReplicaSet</span> is an <code>apps/v1</code> controller that watches Pods matching its <code>matchLabels</code> selector and keeps a target replica count running.',
        'Harbor Shop sets <code>spec.replicas: 4</code> for <code>app=checkout</code>. If a node fails or drains a Pod, the ReplicaSet controller creates a fresh <code>v1</code> replacement automatically, keeping capacity at <code>100%</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'A ReplicaSet matches Pods dynamically by <code>matchLabels</code>, so any Pod carrying those labels inside the same Namespace counts toward its replica target.',
      },
      changes: [
        '+ ReplicaSet controller watching app=checkout',
        '+ ReplicaSet · checkout-v1 with 4 Ready v1 Pods',
        '− Node · node-1 and bare checkout-v1 Pod',
        '+ ReplicaSet reconciliation panel',
        '− Bare Pod (unmanaged) panel',
        '~ Ready v1 pods 0 → 4',
        '~ Total capacity 0 → 100%',
        '~ Rollout state lost → steady',
      ],
      metrics: { v1: { v: 4, tone: 'good' }, v2: 0, cap: { v: 100, tone: 'good' }, status: 'steady' },
      scene: scene(
        {
          svc: svc({ sub: '4 endpoints' }),
          ...rsZone('rs1', 114, 'ReplicaSet · checkout-v1', { tone: 'teal', sub: 'replicas: 4 · app=checkout' }),
          ...v1Pods(4),
          rsCtrl: rsCtrl({ tags: [tag('4 == 4', 'green')] }),
          rsPanel: panel(400, 416, 'ReplicaSet reconciliation loop', [
            '+ selector: matchLabels app=checkout',
            '+ spec.replicas: 4 → 4 Ready v1 Pods',
            '+ replaces crashed or evicted Pods fast',
          ], { w: 480 }),
        },
        {
          toV1: link('svc', 'rs1', { fromSide: 't', toSide: 'l', tone: 'blue', label: '4 ready', labelAt: 0.45 }),
          watch1: link('rsCtrl', 'rs1', { fromSide: 't', toSide: 'r', heads: 'both', tone: 'teal', label: '4 == 4', labelAt: 0.45 }),
        },
        [
          { path: ['toV1'], kind: 'http', bounce: true, back: 'ack', rate: 1.4 },
          { path: ['watch1'], kind: 'watch', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Stuck edit',
      chapter: 'problem',
      title: 'Editing a ReplicaSet template leaves running Pods untouched',
      body: [
        'Harbor Shop builds <code>checkout:v2</code> and edits the ReplicaSet’s pod template image from <code>v1</code> to <code>v2</code>.',
        'Nothing swaps. A ReplicaSet only compares how many matching Pods exist against <code>spec.replicas</code>. Since four <code>app=checkout</code> Pods already run, <code>4 == 4</code> holds and existing <code>v1</code> Pods stay untouched.',
      ],
      callout: {
        kind: 'warn',
        text: 'Only newly created Pods read the edited ReplicaSet template. Running Pods would only switch to <code>v2</code> as old ones died piecemeal.',
      },
      changes: [
        '~ ReplicaSet template updated to checkout:v2',
        '~ Existing 4 v1 Pods stay untouched',
        '+ ReplicaSet template edit (stuck) panel',
        '− ReplicaSet reconciliation loop panel',
        '~ Rollout state steady → stuck',
      ],
      metrics: { v1: 4, v2: 0, cap: 100, status: { v: 'stuck', tone: 'bad' } },
      scene: scene(
        {
          svc: svc({ sub: '4 × v1 kept' }),
          ...rsZone('rs1', 114, 'ReplicaSet · checkout-v1', { tone: 'amber', sub: 'template: v2 · Pods still v1' }),
          ...v1Pods(4, 124, { sub: 'v1 kept' }),
          rsCtrl: rsCtrl({ tone: 'red', sub: 'template: v2', tags: [tag('4 == 4 · no swap', 'red')] }),
          stuckPanel: panel(400, 416, 'ReplicaSet template edit (stuck)', [
            '> spec.template.image: v1 → v2',
            '! 4 Pods already match app=checkout',
            '! count 4 == 4 → leaves v1 Pods running',
          ], { w: 480 }),
        },
        {
          toV1: link('svc', 'rs1', { fromSide: 't', toSide: 'l', tone: 'blue', label: '4 v1', labelAt: 0.45 }),
          watch1: link('rsCtrl', 'rs1', { fromSide: 't', toSide: 'r', style: 'dashed', tone: 'red', label: 'no swap', labelAt: 0.45 }),
        },
        [
          { path: ['toV1'], kind: 'http', bounce: true, back: 'ack', rate: 1.2 },
          { path: ['watch1'], kind: 'watch', rate: 0.4 },
        ],
      ),
    },
    {
      short: 'Deployment',
      chapter: 'solution',
      title: 'A Deployment creates a second ReplicaSet for v2',
      body: [
        'Instead of editing a standalone ReplicaSet, Harbor Shop manages Checkout with an <code>apps/v1</code> Deployment.',
        'When the Deployment’s pod template changes from <code>v1</code> to <code>v2</code>, it creates a new ReplicaSet (<code>checkout-v2</code>). A unique <code>pod-template-hash</code> label keeps <code>v1</code> and <code>v2</code> Pods separate.',
      ],
      callout: {
        kind: 'insight',
        text: 'A Deployment never manages Pods directly: it orchestrates ReplicaSets, and each ReplicaSet manages its own generation of Pods.',
      },
      changes: [
        '+ Deployment controller replacing standalone ReplicaSet controller',
        '+ ReplicaSet · checkout-v2 created (replicas: 0)',
        '− Standalone ReplicaSet controller',
        '+ Deployment revision orchestration panel',
        '− ReplicaSet template edit (stuck) panel',
        '~ Rollout state stuck → starting',
      ],
      metrics: { v1: 4, v2: 0, cap: 100, status: 'starting' },
      scene: scene(
        {
          svc: svc({ sub: '4 × v1' }),
          ...rsZone('rs1', 114, 'ReplicaSet · checkout-v1', { tone: 'blue', sub: 'replicas: 4 · hash: 6b8f' }),
          ...v1Pods(4),
          ...rsZone('rs2', 262, 'ReplicaSet · checkout-v2', { tone: 'teal', dashed: true, sub: 'replicas: 0 · hash: 9c4d' }),
          rs2Note: note(400, 272, '0 Pods yet · template: checkout:v2', { tone: 'teal' }),
          deploy: deploy({ tags: [tag('template → v2', 'teal')] }),
          depPanel: panel(400, 416, 'Deployment (apps/v1) revision orchestration', [
            '+ template edit creates new ReplicaSet (rs-v2)',
            '+ pod-template-hash separates v1 and v2 selectors',
            '# ready to shift Pods gradually from rs-v1 to rs-v2',
          ], { w: 480 }),
        },
        {
          toV1: link('svc', 'rs1', { fromSide: 't', toSide: 'l', tone: 'blue', label: '4 v1', labelAt: 0.45 }),
          own1: link('deploy', 'rs1', { fromSide: 't', toSide: 'r', tone: 'blue', label: 'owns 4', labelAt: 0.45 }),
          own2: link('deploy', 'rs2', { fromSide: 'b', toSide: 'r', tone: 'teal', label: 'new (0)', labelAt: 0.45 }),
        },
        [
          { path: ['toV1'], kind: 'http', bounce: true, back: 'ack', rate: 1.4 },
          { path: ['own2'], kind: 'meta', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'RollingUpdate',
      chapter: 'technique',
      title: 'RollingUpdate bounds extra and unavailable Pods at 25%',
      body: [
        'By default, a Deployment uses the <span class="term">RollingUpdate</span> strategy, replacing old Pods gradually without dropping traffic.',
        'Its <span class="term">maxSurge</span> setting (default <code>25%</code>) caps how many extra Pods can run above <code>spec.replicas</code> during a rollout. For <code>4</code> replicas, <code>4 + 1 = 5</code> total Pods can run (<code>125%</code> capacity).',
        'Its <span class="term">maxUnavailable</span> setting (default <code>25%</code>) caps how many desired Pods can be unready at once, keeping at least <code>4 − 1 = 3</code> ready.',
      ],
      callout: {
        kind: 'tip',
        text: 'Percentages round up for <code>maxSurge</code> and down for <code>maxUnavailable</code>, so <code>replicas: 1</code> surges <code>+1</code> instead of dropping to <code>0</code>. Integer values set exact Pod counts.',
      },
      changes: [
        '− Pod v1-d scaled down as rs-v1 drops 4 → 3',
        '+ Pods v2-a and v2-b created in ReplicaSet · checkout-v2',
        '− 0 Pods yet note',
        '+ RollingUpdate defaults panel',
        '− Deployment revision orchestration panel',
        '~ Ready v1 pods 4 → 3',
        '~ Ready v2 pods 0 → 2',
        '~ Total capacity 100 → 125%',
        '~ Rollout state starting → rolling',
      ],
      metrics: { v1: 3, v2: 2, cap: { v: 125, tone: 'good' }, status: 'rolling' },
      scene: scene(
        {
          svc: svc({ sub: '5 endpoints' }),
          ...rsZone('rs1', 114, 'ReplicaSet · checkout-v1', { tone: 'blue', sub: 'replicas: 4 → 3' }),
          ...v1Pods(3),
          ...rsZone('rs2', 262, 'ReplicaSet · checkout-v2', { tone: 'teal', sub: 'replicas: 0 → 2' }),
          ...v2Pods(2),
          deploy: deploy({ sub: 'rolling 5/4', tags: [tag('125% capacity', 'teal')] }),
          rollPanel: panel(400, 416, 'RollingUpdate defaults (replicas: 4)', [
            '> maxSurge: 25%       → +1 max (5 total = 125%)',
            '> maxUnavailable: 25% → −1 max (3 min ready = 75%)',
            '+ 3 v1 + 2 v2 ready simultaneously (5/4)',
          ], { w: 480 }),
        },
        {
          toV1: link('svc', 'rs1', { fromSide: 't', toSide: 'l', tone: 'blue', label: '3 v1', labelAt: 0.45 }),
          toV2: link('svc', 'rs2', { fromSide: 'b', toSide: 'l', tone: 'teal', label: '2 v2', labelAt: 0.45 }),
          own1: link('deploy', 'rs1', { fromSide: 't', toSide: 'r', tone: 'blue', label: 'scale −1', labelAt: 0.45 }),
          own2: link('deploy', 'rs2', { fromSide: 'b', toSide: 'r', tone: 'teal', label: 'scale +2', labelAt: 0.45 }),
        },
        [
          { paths: [['toV1'], ['toV2']], kind: 'http', bounce: true, back: 'ack', rate: 1.8 },
          { path: ['own1'], kind: 'watch', rate: 0.6 },
          { path: ['own2'], kind: 'watch', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Complete',
      chapter: 'technique',
      title: 'Finished rollouts retain old ReplicaSets at zero replicas',
      body: [
        'As each <code>v2</code> Pod turns ready, the <code>Service</code> shifts traffic while the Deployment scales <code>rs-v2</code> to <code>4</code> and <code>rs-v1</code> to <code>0</code>.',
        'Kubernetes keeps <code>rs-v1</code> around at zero replicas instead of deleting it. By default, <code>spec.revisionHistoryLimit</code> retains up to <code>10</code> old ReplicaSets so you can undo an update fast.',
      ],
      callout: {
        kind: 'tip',
        text: 'Keeping <code>rs-v1</code> with <code>0</code> Pods uses tiny metadata in <code>etcd</code> and zero node CPU or RAM.',
      },
      changes: [
        '− Pods v1-a, v1-b, and v1-c scaled down (rs-v1 at 0; 0 Pods note added)',
        '+ Pods v2-c and v2-d added (4 Ready total in rs-v2)',
        '+ Rollout complete & revision history panel',
        '− RollingUpdate defaults panel',
        '~ Ready v1 pods 3 → 0',
        '~ Ready v2 pods 2 → 4',
        '~ Total capacity 125 → 100%',
        '~ Rollout state rolling → complete',
      ],
      metrics: { v1: 0, v2: { v: 4, tone: 'good' }, cap: { v: 100, tone: 'good' }, status: { v: 'complete', tone: 'good' } },
      scene: scene(
        {
          svc: svc({ sub: '4 × v2' }),
          ...rsZone('rs1', 114, 'ReplicaSet · checkout-v1', { tone: 'slate', dashed: true, state: 'dim', sub: 'replicas: 0 · retained' }),
          rs1Note: note(400, 124, '0 Pods · kept for revision history', { tone: 'slate', state: 'dim' }),
          ...rsZone('rs2', 262, 'ReplicaSet · checkout-v2', { tone: 'green', sub: 'replicas: 4 · active' }),
          ...v2Pods(4),
          deploy: deploy({ tone: 'green', sub: 'done · 4/4', tags: [tag('100% Ready', 'green')] }),
          donePanel: panel(400, 416, 'Rollout complete & revision history', [
            '+ rs-v2 holds 4 Ready v2 Pods (100% capacity)',
            '+ rs-v1 kept at 0 Pods (no CPU or RAM used)',
            '> revisionHistoryLimit: 10 (default)',
          ], { w: 480 }),
        },
        {
          toV2: link('svc', 'rs2', { fromSide: 'b', toSide: 'l', tone: 'teal', label: '4 v2', labelAt: 0.45 }),
          own1: link('deploy', 'rs1', { fromSide: 't', toSide: 'r', style: 'off', label: 'kept (0)', labelAt: 0.45 }),
          own2: link('deploy', 'rs2', { fromSide: 'b', toSide: 'r', tone: 'green', label: 'owns 4', labelAt: 0.45 }),
        },
        [
          { path: ['toV2'], kind: 'http', bounce: true, back: 'ack', rate: 1.5 },
          { path: ['own2'], kind: 'watch', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Bad v3 halts',
      chapter: 'problem',
      title: 'maxUnavailable freezes a crashing v3 rollout safely',
      body: [
        'Harbor Shop pushes <code>checkout:v3</code> with a missing config key. Its new Pods fail into <code>CrashLoopBackOff</code> instead of turning ready.',
        'The Deployment scales <code>rs-v2</code> down to <code>3</code> and creates <code>2</code> crashing <code>v3</code> Pods (<code>3 + 2 = 5</code> total). At the <code>maxSurge</code> ceiling and <code>maxUnavailable</code> floor, it freezes automatically with <code>3</code> healthy <code>v2</code> Pods still serving.',
      ],
      callout: {
        kind: 'warn',
        text: '<code>Service</code> skips unready Pods, and <code>maxUnavailable</code> keeps <code>75%</code> capacity up. After <code>progressDeadlineSeconds</code> (default <code>600 s</code>), Kubernetes flags the rollout stalled without auto-rolling back.',
      },
      changes: [
        '− ReplicaSet · checkout-v1 and 0-Pod note (older revision)',
        '− Pod v2-d scaled down (ReplicaSet · checkout-v2 4 → 3)',
        '+ ReplicaSet · checkout-v3 with crashing Pods v3-a and v3-b',
        '+ Bad v3 halted automatically panel',
        '− Rollout complete & revision history panel',
        '~ Ready v2 pods 4 → 3',
        '~ Total capacity 100 → 75%',
        '~ Rollout state complete → halted',
      ],
      metrics: { v1: 0, v2: { v: 3, tone: 'warn' }, cap: { v: 75, tone: 'warn' }, status: { v: 'halted', tone: 'bad' } },
      scene: scene(
        {
          svc: svc({ sub: '3 × v2' }),
          ...rsZone('rs2', 114, 'ReplicaSet · checkout-v2', { tone: 'teal', sub: 'replicas: 3 · safe floor' }),
          ...v2Pods(3, 124),
          ...rsZone('rs3', 262, 'ReplicaSet · checkout-v3', { tone: 'red', sub: '0/2 Ready · crashing' }),
          ...v3Pods(2),
          deploy: deploy({ tone: 'red', sub: 'halted · 3/4', tags: [tag('75% protected', 'amber')] }),
          badPanel: panel(400, 416, 'Bad v3 halted automatically (safe floor)', [
            '! v3 Pods crash (missing config key)',
            '+ 3 Ready v2 (75%) + 2 crashing v3 = 5 max',
            '+ maxUnavailable protects remaining 3 v2 Pods',
          ], { w: 480 }),
        },
        {
          toV2: link('svc', 'rs2', { fromSide: 't', toSide: 'l', tone: 'teal', label: '3 v2', labelAt: 0.45 }),
          toV3: link('svc', 'rs3', { fromSide: 'b', toSide: 'l', style: 'off', label: 'skipped', labelAt: 0.45 }),
          own2: link('deploy', 'rs2', { fromSide: 't', toSide: 'r', tone: 'amber', label: 'floor 3', labelAt: 0.45 }),
          own3: link('deploy', 'rs3', { fromSide: 'b', toSide: 'r', tone: 'red', label: 'stuck 2', labelAt: 0.45 }),
        },
        [
          { path: ['toV2'], kind: 'http', bounce: true, back: 'ack', rate: 1.2 },
          { path: ['own3'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Rollback',
      chapter: 'solution',
      title: 'rollout undo scales the previous ReplicaSet back up',
      body: [
        'Running <code>kubectl rollout undo deployment/checkout</code> triggers a <span class="term">rollback</span>, reverting the Deployment template back to its previous healthy revision.',
        'Because <code>rs-v2</code> was kept in history, Kubernetes scales <code>rs-v2</code> right back from <code>3</code> to <code>4</code> and scales <code>rs-v3</code> to <code>0</code>. No image rebuild or CI pipeline is required.',
      ],
      callout: {
        kind: 'tip',
        text: 'Inspect revisions with <code>kubectl rollout history deployment/checkout</code> or jump to an older one with <code>--to-revision=&lt;n&gt;</code>.',
      },
      changes: [
        '+ Pod v2-d restored in ReplicaSet · checkout-v2 (3 → 4)',
        '− Crashing Pods v3-a and v3-b scaled down to 0 (0 Pods note added)',
        '+ Rollback via kept ReplicaSet panel',
        '− Bad v3 halted automatically panel',
        '~ Ready v2 pods 3 → 4',
        '~ Total capacity 75 → 100%',
        '~ Rollout state halted → rolled back',
      ],
      metrics: { v1: 0, v2: { v: 4, tone: 'good' }, cap: { v: 100, tone: 'good' }, status: { v: 'rolled back', tone: 'good' } },
      scene: scene(
        {
          svc: svc({ sub: '4 × v2' }),
          ...rsZone('rs2', 114, 'ReplicaSet · checkout-v2', { tone: 'green', sub: 'replicas: 3 → 4 (restored)' }),
          ...v2Pods(4, 124),
          ...rsZone('rs3', 262, 'ReplicaSet · checkout-v3', { tone: 'slate', dashed: true, state: 'dim', sub: 'replicas: 2 → 0 (stopped)' }),
          rs3Note: note(400, 272, '0 Pods · broken v3 scaled down', { tone: 'slate', state: 'dim' }),
          deploy: deploy({ tone: 'green', sub: 'undo → 4/4', tags: [tag('rolled back', 'green')] }),
          undoPanel: panel(400, 416, 'Rollback via kept ReplicaSet', [
            '> kubectl rollout undo deployment/checkout',
            '+ rs-v2 scales back 3 → 4 Ready Pods',
            '+ rs-v3 scales 2 → 0 (no CI rebuild needed)',
          ], { w: 480 }),
        },
        {
          toV2: link('svc', 'rs2', { fromSide: 't', toSide: 'l', tone: 'teal', label: '4 v2', labelAt: 0.45 }),
          own2: link('deploy', 'rs2', { fromSide: 't', toSide: 'r', tone: 'green', label: 'restored 4', labelAt: 0.45 }),
          own3: link('deploy', 'rs3', { fromSide: 'b', toSide: 'r', style: 'off', label: 'down 0', labelAt: 0.45 }),
        },
        [
          { path: ['toV2'], kind: 'http', bounce: true, back: 'ack', rate: 1.5 },
          { path: ['own2'], kind: 'meta', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Recreate',
      chapter: 'tradeoff',
      title: 'RollingUpdate overlaps versions while Recreate causes downtime',
      body: [
        '<code>RollingUpdate</code> keeps capacity at or near <code>100%</code> by running old and new Pods side by side. That requires backward-compatible APIs and database schemas during every rollout.',
        'The alternative strategy is <span class="term">Recreate</span>, which deletes every existing Pod before starting any new ones. You get zero version overlap at the cost of a <code>0%</code> capacity outage until replacement Pods boot.',
      ],
      callout: {
        kind: 'insight',
        text: 'Use <code>RollingUpdate</code> for stateless web APIs and expand-then-contract DB migrations; reserve <code>Recreate</code> for exclusive locks or incompatible schemas.',
      },
      changes: [
        '+ RollingUpdate (default) vs Recreate (strategy.type) comparison zones',
        '− Service, Deployment, ReplicaSet · checkout-v2, and Pods v2-a, v2-b, v2-c, v2-d',
        '− ReplicaSet · checkout-v3 and 0 Pods · broken v3 scaled down note',
        '− Rollback via kept ReplicaSet panel',
        '~ Ready v1 pods 0 → 2',
        '~ Ready v2 pods 4 → 2',
        '~ Rollout state rolled back → overlap vs 0% gap',
      ],
      metrics: { v1: 2, v2: 2, cap: 100, status: 'overlap vs 0% gap' },
      scene: step9Scene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'What ReplicaSets and Deployments handle for you',
      body: [
        `<ul class="takeaways">
          <li>A <b>ReplicaSet</b> keeps matching Pods running via <code>matchLabels</code>; bare Pods never self-heal.</li>
          <li>Editing a ReplicaSet template stalls at <code>4 == 4</code>; a <b>Deployment</b> creates a new ReplicaSet per revision.</li>
          <li><b>RollingUpdate</b> defaults to <code>maxSurge: 25%</code> and <code>maxUnavailable: 25%</code>; <code>revisionHistoryLimit</code> keeps <code>10</code> revisions.</li>
          <li><code>maxUnavailable</code> halts broken rollouts early, and <code>kubectl rollout undo</code> runs a fast <b>rollback</b>.</li>
          <li><b>RollingUpdate</b> overlaps versions (needs compatible schemas); <b>Recreate</b> stops old Pods first.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Probes &amp; Graceful Shutdown</b>. Stop routing traffic to booting, deadlocked, or terminating Pods with readiness, liveness, and preStop hooks.',
      },
      metrics: { v1: 2, v2: 2, cap: 100, status: 'overlap vs 0% gap' },
      scene: step9Scene,
    },
  ],
};
