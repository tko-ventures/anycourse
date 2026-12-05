import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast. Left: the Git repo harbor-deploy, the render step (Kustomize, later Helm too), the CI pipeline and
// the on-call engineer. Right: the cluster, with kube-apiserver in the middle, Checkout's three environments
// (dev, staging, prod) on the right, Argo CD on top from step 6, and one extra box below the API server
// (the Helm release, the old checkout pair, Orders DB). Bottom: one panel per step.
// Every Helm, Kustomize and Argo CD behaviour quoted as "in the lab" was run on k3s v1.35.11 with Helm v4.3.2,
// kubectl 1.33 (Kustomize v5.6.0), Kustomize v5.8.3 and Argo CD v3.6.4 (notes/k8s/packaging-gitops.md).
// Replica counts, the port change and the release name pg-operator are illustrative.
const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v));

const git = (o = {}) => box(100, 80, 'Git repo', { icon: 'code', tone: 'slate', sub: 'harbor-deploy', w: 172, h: 48, ...o });
const render = (label, sub, o = {}) => box(100, 200, label, { icon: 'layers', tone: 'teal', sub, w: 172, h: 48, ...o });
const ci = (o = {}) => box(305, 200, 'CI pipeline', { icon: 'gear', tone: 'slate', sub: 'GitHub Actions', w: 150, h: 48, ...o });
const onCall = (o = {}) => box(305, 320, 'on-call', { icon: 'user', tone: 'slate', sub: 'kubectl', w: 130, h: 48, ...o });
const cluster = () => zone(613, 195, 370, 320, 'cluster', { tone: 'slate', sub: 'Kubernetes 1.35' });
const api = (o = {}) => box(528, 200, 'kube-apiserver', { icon: 'controller', tone: 'blue', w: 160, h: 48, ...o });
const argo = (o = {}) => box(528, 95, 'Argo CD', { icon: 'controller', tone: 'blue', sub: 'in the cluster', w: 166, h: 48, ...o });
const env = (name, y, sub, o = {}) => box(722, y, name, { icon: 'service', tone: 'blue', sub, w: 146, h: 48, ...o });
const extra = (label, o = {}) => box(528, 300, label, { w: 176, h: 48, ...o });
const bottom = (title, lines, o = {}) => panel(400, 440, title, lines, { w: 560, ...o });

const envs = ({ dev = {}, stg = {}, prod = {}, prodSub = 'checkout × 4' } = {}) => ({
  dev: env('dev', 110, 'checkout × 1', dev),
  stg: env('staging', 200, 'checkout × 2', stg),
  prod: env('prod', 290, prodSub, prod),
});
const toEnvs = (o = {}) => ({
  tDev: link('api', 'dev', { fromShift: -12, tone: 'blue', ...o }),
  tStg: link('api', 'stg', { tone: 'blue', ...o }),
  tProd: link('api', 'prod', { fromShift: 12, tone: 'blue', ...o }),
});
const fan = (first, kind = 'meta', rate = 1.2) => ({ paths: [[first, 'tDev'], [first, 'tStg'], [first, 'tProd']], kind, rate });

// Push mode (steps 1–5): CI renders and applies with its own kubeconfig.
const push = ({ nodes = {}, links = {}, flows = [], gitO = {}, ciO = {}, renderNode, envO } = {}) => scene(
  clean({
    git: git(gitO),
    render: renderNode,
    ci: ci(ciO),
    cluster: cluster(),
    api: api(),
    ...envs(envO),
    ...nodes,
  }),
  clean({
    gitRender: renderNode && link('git', 'render', { fromSide: 'b', toSide: 't', tone: 'slate' }),
    renderCi: renderNode && link('render', 'ci', { tone: 'teal' }),
    gitCi: !renderNode && link('git', 'ci', { tone: 'slate', label: 'merge' }),
    deploy: link('ci', 'api', { label: 'apply', tone: 'slate', toShift: -10 }),
    ...toEnvs(),
    ...links,
  }),
  flows,
);

// Pull mode (steps 6–12): Argo CD pulls Git and applies; CI only commits.
const pull = ({ nodes = {}, links = {}, flows, argoO = {}, envO } = {}) => scene(
  clean({
    git: git({ sub: 'base/ + overlays/' }),
    ci: ci({ sub: 'builds images' }),
    cluster: cluster(),
    argo: argo(argoO),
    api: api(),
    ...envs(envO),
    ...nodes,
  }),
  clean({
    pull: link('argo', 'git', { label: 'pull', tone: 'teal' }),
    commit: link('ci', 'git', { fromSide: 'l', toSide: 'b', label: 'commit tag', tone: 'slate' }),
    sync: link('argo', 'api', { fromSide: 'b', toSide: 't', label: 'sync', tone: 'teal' }),
    ...toEnvs(),
    ...links,
  }),
  flows ?? [
    { path: ['pull'], kind: 'fetch', bounce: true, back: 'record', rate: 0.6 },
    fan('sync', 'meta', 0.9),
  ],
);

const editLink = (label, o = {}) => link('onCall', 'api', { toSide: 'l', toShift: 12, style: 'dashed', tone: 'slate', label, ...o });
const kz = render('Kustomize', 'base + 3 overlays');
const both = render('Kustomize · Helm', 'own apps · charts', { w: 176 });

export default {
  id: 'packaging-gitops',
  title: 'Helm, Kustomize & GitOps Controllers',
  summary: 'How Kustomize and Helm package manifests, and how Argo CD or Flux keep a cluster in step with Git.',
  minutes: 13,
  level: 'intermediate',
  metrics: [
    { key: 'dups', label: 'Copies / manifest', better: 'lower' },
    { key: 'drift', label: 'Drifted objects', better: 'lower' },
    { key: 'ciCreds', label: 'CI cluster creds', better: 'lower' },
    { key: 'sync', label: 'Sync status' },
  ],
  legend: [
    ['commit', 'git commit / merge'],
    ['meta', 'apply / API request'],
    ['fetch', 'Git fetch'],
    ['record', 'manifests'],
    ['watch', 'watch / reconcile'],
    ['fail', 'failed / deleted'],
  ],
  goals: [
    { text: 'How Kustomize builds each environment from one base and a thin overlay', step: 2 },
    { text: 'What a Helm chart, its values and its release revisions are', step: 3 },
    { text: 'What Helm leaves to you: CRDs in crds/ and hook resources', step: 4 },
    { text: 'Why push deploys put cluster credentials in CI and hide drift', step: 5 },
    { text: 'How Argo CD and Flux pull from Git, detect drift and self-heal', step: 8 },
    { text: 'What prune deletes, and how to protect an object from it', step: 10 },
  ],
  quiz: [
    {
      q: 'The chart’s <code>values.yaml</code> says <code>replicas: 2</code> and <code>prod.yaml</code> says 4. What does <code>helm upgrade pg-operator ./chart --set replicas=6 -f prod.yaml</code> deploy?',
      options: ['4: the last flag on the line wins', '6: --set beats every values file', '2: the chart’s own default wins'],
      answer: 1,
      why: 'Files given with <code>-f</code> override <code>values.yaml</code>, later files override earlier ones, and <code>--set</code> overrides all files. In the lab it won even when typed before <code>-f</code>.',
    },
    {
      q: 'A chart’s new version adds a field to the CRD in its <code>crds/</code> folder. You run <code>helm upgrade</code>. What happens to the CRD in the cluster?',
      options: ['Nothing: Helm only installs crds/ on first install', 'Helm updates it, then upgrades the release', 'The upgrade fails until you delete the old CRD'],
      answer: 0,
      why: 'Helm creates CRDs from <code>crds/</code> on install only; it never upgrades or deletes them. In the lab the upgrade succeeded and the schema stayed the old one. Apply CRD changes yourself, deliberately.',
    },
    {
      q: 'Push deploys: on-call ran <code>kubectl scale … --replicas=9</code> on prod. Next day CI runs <code>kubectl apply -k overlays/prod</code>, which says 4. What happens?',
      options: [
        'Stays 9: apply only sends fields that changed in Git',
        'The apply fails with a field conflict',
        'Prod goes back to 4, and nothing reports it',
      ],
      answer: 2,
      why: 'Client-side apply sends every field in your file that differs from the live object, so 9 became 4 and kubectl said only <code>configured</code>. A conflict is what Helm 4’s server-side apply reported instead.',
    },
    {
      q: 'Argo CD syncs prod with <code>automated: {}</code> only. Someone runs <code>kubectl scale</code> on Checkout. What does Argo CD do?',
      options: [
        'Reverts it at the next Git poll, within 3 minutes',
        'Marks the app OutOfSync and leaves the change',
        'Nothing: it only looks at Git, not the cluster',
      ],
      answer: 1,
      why: 'Argo CD watches live objects, so it sees the drift in seconds. Automated sync without <code>selfHeal: true</code> acts on new commits only, so the edit stays until Git changes or someone syncs.',
    },
    {
      q: 'With <code>prune: true</code>, a cleanup PR deletes <code>orders-db.yaml</code>. The StatefulSet carries <code>argocd.argoproj.io/sync-options: Prune=false</code>. What happens?',
      options: [
        'Argo CD deletes it: prune applies to the whole app',
        'The sync fails and nothing else is applied',
        'It stays; the app shows OutOfSync until someone acts',
      ],
      answer: 2,
      why: 'The annotation makes the sync skip that prune (the lab reported <code>PruneSkipped</code>) and the app stays <code>OutOfSync</code>, which is the signal a human needs.',
    },
  ],
  steps: [
    {
      short: 'Copies',
      chapter: 'setup',
      title: 'Three folders, three copies of everything',
      body: [
        'Harbor Shop’s deploy repo, <code>harbor-deploy</code>, has one folder per environment: <code>dev/</code>, <code>staging/</code> and <code>prod/</code>. Each holds its own full copy of Checkout’s manifests, and on every merge the CI pipeline runs <code>kubectl apply -f</code> on each folder.',
        'This morning Checkout’s container port moved from 8080 to 9090. Someone edited <code>dev/</code> and <code>prod/</code> and missed <code>staging/</code>, whose Pods now fail their readiness probe. Three copies of a file are three chances to forget one.',
      ],
      callout: { kind: 'insight', text: 'Copies diverge silently: nothing in Git says which differences between the folders are intended.' },
      metrics: { dups: { v: 3, tone: 'bad' }, drift: 0, ciCreds: 1, sync: null },
      scene: push({
        gitO: { sub: 'dev/ staging/ prod/' },
        envO: { stg: { tags: [tag('0/2 ready', 'red')] } },
        nodes: {
          tree: bottom('harbor-deploy: one full copy per environment', [
            '  dev/      deployment.yaml service.yaml …',
            '  staging/  deployment.yaml service.yaml …',
            '  prod/     deployment.yaml service.yaml …',
            '! staging/deployment.yaml: still port 8080',
          ]),
        },
        flows: [{ path: ['gitCi'], kind: 'commit', rate: 0.5 }, fan('deploy')],
      }),
    },
    {
      short: 'Kustomize',
      chapter: 'solution',
      title: 'Kustomize: one base, a thin overlay per environment',
      body: [
        'They move the shared manifests into a <span class="term">base</span>, a folder whose <code>kustomization.yaml</code> lists them. Each environment gets an <span class="term">overlay</span>: a folder that points at the base and states only what differs. <span class="term">Kustomize</span> builds the final YAML by patching, not templating, and is built into kubectl: <code>kubectl apply -k overlays/prod</code>.',
        'Prod’s overlay sets the namespace, swaps the image tag through <code>images</code>, patches <code>replicas</code> to 4 and merges <code>LOG_LEVEL=warn</code> into the base’s ConfigMap. The port now lives in one file.',
      ],
      callout: { kind: 'tip', text: 'Generated ConfigMaps get a content hash in their name (<code>checkout-config-dfk4bdbtkk</code> in the lab). A change makes a new name and rolls the Deployment, like the versioned names in the ConfigMaps lesson. The old one stays: after a second <code>apply -k</code> the lab had both.' },
      changes: [
        '+ Kustomize step between Git and CI',
        '~ Git repo: base/ + overlays/',
        '~ staging fixed: port comes from the base',
        '~ Copies per manifest 3 → 1',
        '+ overlays/prod panel',
        '− harbor-deploy folder tree panel',
      ],
      metrics: { dups: { v: 1, tone: 'good' }, drift: 0, ciCreds: 1, sync: null },
      scene: push({
        gitO: { sub: 'base/ + overlays/' },
        renderNode: kz,
        nodes: {
          overlay: bottom('overlays/prod/kustomization.yaml', [
            '  resources: [../../base]   namespace: prod',
            '  images: harbor/checkout → newTag 1.5.0',
            '  patches: /spec/replicas → 4',
            '  configMapGenerator: LOG_LEVEL=warn (merge)',
          ]),
        },
        flows: [{ path: ['gitRender', 'renderCi'], kind: 'record', rate: 0.6 }, fan('deploy')],
      }),
    },
    {
      short: 'Helm',
      chapter: 'technique',
      title: 'Helm: a parameterised package with a history',
      body: [
        'Not all of it is Harbor Shop’s own YAML. A Postgres operator like the last lesson’s ships as a <span class="term">Helm chart</span>: a <code>Chart.yaml</code>, Go templates and a <code>values.yaml</code> of defaults. They run <code>helm install pg-operator … -f values-prod.yaml</code>. Later <code>-f</code> files override earlier ones, and <code>--set</code> beats every file; in the lab it won even when typed first.',
        'Each install, upgrade or rollback adds a <span class="term">release</span> revision, stored as a Secret <code>sh.helm.release.v1.pg-operator.v1</code>, <code>.v2</code>… A <code>helm rollback</code> writes a new revision too. Helm keeps 10 by default.',
      ],
      callout: { kind: 'tip', text: 'Helm 4 (4.3 in the lab) installs with server-side apply, as field manager <code>helm</code>. The release Secret holds the values you passed and the rendered manifest: anyone who may read Secrets there can read every value you passed.' },
      changes: [
        '~ Render step: Kustomize for own apps, Helm for charts',
        '+ pg-operator release, stored as Secrets',
        '+ helm history panel',
        '− overlays/prod panel',
      ],
      metrics: { dups: { v: 1, tone: 'good' }, drift: 0, ciCreds: 1, sync: null },
      scene: push({
        gitO: { sub: 'overlays/ + values/' },
        renderNode: both,
        nodes: {
          rel: extra('pg-operator', { icon: 'key', tone: 'amber', sub: 'release · rev 3' }),
          hist: bottom('$ helm history pg-operator', [
            '  1    superseded  Install complete',
            '  2    superseded  Upgrade complete',
            '+ 3    deployed    Rollback to 1',
            '# Secrets: sh.helm.release.v1.pg-operator.v1…v3',
          ]),
        },
        links: { store: link('api', 'rel', { fromSide: 'b', toSide: 't', tone: 'amber', style: 'dashed', label: 'Secret' }) },
        flows: [{ path: ['gitRender', 'renderCi'], kind: 'record', rate: 0.6 }, { path: ['deploy', 'store'], kind: 'meta', rate: 0.8 }],
      }),
    },
    {
      short: 'Helm limits',
      chapter: 'tradeoff',
      title: 'What Helm does not upgrade or track',
      body: [
        'The chart’s <code>crds/</code> folder holds the operator’s CRD. Helm creates those on first install only: never on upgrade or rollback, and it never deletes them. In the lab, a CRD in <code>crds/</code> gained a field, <code>helm upgrade</code> succeeded, and the cluster kept the old schema. <code>helm uninstall</code> left the CRD in place.',
        'Hooks are the other gap. A Job annotated <code>helm.sh/hook: pre-upgrade</code> runs before each upgrade. Hook resources are not part of the release, though: in the lab the migration Job outlived <code>helm uninstall</code>.',
      ],
      callout: { kind: 'warn', text: 'Helm’s docs leave CRD upgrades and deletions to you, by hand and with care. As the last lesson said, roll CRDs out as cluster infrastructure, not as a side effect of one chart.' },
      changes: [
        '~ pg-operator tagged: CRD not upgraded',
        '+ Lab: helm upgrade with a changed crds/ panel',
        '− helm history panel',
      ],
      metrics: { dups: { v: 1, tone: 'good' }, drift: 0, ciCreds: 1, sync: null },
      scene: push({
        gitO: { sub: 'overlays/ + values/' },
        renderNode: both,
        nodes: {
          rel: extra('pg-operator', { icon: 'key', tone: 'amber', sub: 'release · rev 4', tags: [tag('CRD not upgraded', 'amber')] }),
          lab: bottom('Lab: new field in crds/, then helm upgrade', [
            '+ helm upgrade → STATUS: deployed',
            '! CRD schema in the cluster: unchanged',
            '! helm uninstall → the CRD is still there',
            '! … and so is the pre-upgrade hook Job',
          ]),
        },
        links: { store: link('api', 'rel', { fromSide: 'b', toSide: 't', tone: 'amber', style: 'dashed', label: 'Secret' }) },
        flows: [{ path: ['deploy', 'store'], kind: 'meta', rate: 0.8 }],
      }),
    },
    {
      short: 'Push CI',
      chapter: 'problem',
      title: 'Push deploys: a key outside, and edits nobody sees',
      body: [
        'The pipeline deploys by pushing: a kubeconfig bound to <code>cluster-admin</code> sits in the repository’s secrets. Anyone who can change the workflow file, or leak that secret, owns the cluster.',
        'During a sale the on-call engineer runs <code>kubectl scale deploy checkout -n prod --replicas=9</code>. Git still says 4: live state that differs from Git is <span class="term">drift</span>, and nothing here compares the two. The next routine deploy reapplies the overlay and quietly sets 4 again: in the lab, <code>kubectl apply</code> printed <code>configured</code> and the 9 was gone.',
      ],
      callout: { kind: 'insight', text: 'Helm 4 turns the same gap into an error. Server-side apply records a <span class="term">field manager</span> for each field, and in the lab <code>helm upgrade</code> failed: <code>.spec.replicas</code> belonged to <code>kubectl</code> (subresource <code>scale</code>) until <code>--force-conflicts</code>.' },
      changes: [
        '+ on-call scales prod with kubectl',
        '~ prod: checkout × 4 → × 9, not in Git',
        '~ CI tagged: holds cluster-admin',
        '− pg-operator release box',
        '~ Drifted objects 0 → 1; Sync status — → unknown',
        '+ Push: who changed prod? panel',
        '− Lab: crds/ panel',
      ],
      metrics: { dups: { v: 1, tone: 'good' }, drift: { v: 1, tone: 'bad' }, ciCreds: { v: 1, tone: 'bad' }, sync: { v: 'unknown', tone: 'bad' } },
      scene: push({
        gitO: { sub: 'replicas: 4' },
        renderNode: both,
        ciO: { tags: [tag('cluster-admin', 'red')] },
        envO: { prodSub: 'checkout × 9', prod: { tags: [tag('not in Git', 'amber')] } },
        nodes: {
          onCall: onCall({ sub: 'kubectl scale' }),
          who: bottom('Push: who changed prod?', [
            '! CI secret: kubeconfig (cluster-admin)',
            '! live replicas: 9     Git replicas: 4',
            '# nothing compares; next deploy → 4',
          ]),
        },
        links: { edit: editLink('scale') },
        flows: [{ path: ['edit', 'tProd'], kind: 'meta', rate: 0.7 }, { path: ['deploy', 'tDev'], kind: 'meta', rate: 0.5 }],
      }),
    },
    {
      short: 'GitOps',
      chapter: 'solution',
      title: 'Pull-based GitOps: the cluster fetches from Git',
      body: [
        '<span class="term">GitOps</span> flips the direction. Harbor Shop runs <span class="term">Argo CD</span> (3.6 in the lab) inside the cluster, with one <code>Application</code> per environment: repo, path <code>overlays/prod</code>, namespace <code>prod</code>. It renders Kustomize or Helm itself and applies with its own ServiceAccount. Its first sync put prod back to Git’s 4.',
        'It polls Git every 120 s plus up to 60 s of jitter (<code>timeout.reconciliation</code>), or at once on a webhook. CI now only builds the image and commits the new tag. Its kubeconfig is deleted.',
      ],
      callout: { kind: 'tip', text: 'Flux does the same with a <code>GitRepository</code> plus a <code>Kustomization</code> or <code>HelmRelease</code>. OpenGitOps’ four principles: declarative, versioned and immutable, pulled automatically, continuously reconciled.' },
      changes: [
        '+ Argo CD in the cluster, pulling Git',
        '~ CI commits image tags to Git; its kubeconfig is gone',
        '− Kustomize · Helm step in CI (Argo CD renders now)',
        '− on-call, CI → API server link',
        '~ prod back to checkout × 4',
        '~ Cluster creds in CI 1 → 0; Drifted objects 1 → 0; Sync status → Synced',
        '+ Application checkout-prod panel',
        '− Push panel',
      ],
      metrics: { dups: { v: 1, tone: 'good' }, drift: 0, ciCreds: { v: 0, tone: 'good' }, sync: { v: 'Synced', tone: 'good' } },
      scene: pull({
        nodes: {
          app: bottom('Application checkout-prod (argocd)', [
            '  source:      harbor-deploy, overlays/prod',
            '  destination: namespace prod',
            '  syncPolicy:  automated: {}',
            '+ CI: build image, commit tag, no kubeconfig',
          ]),
        },
        flows: [
          { path: ['commit'], kind: 'commit', rate: 0.4 },
          { path: ['pull'], kind: 'fetch', bounce: true, back: 'record', rate: 0.6 },
          fan('sync', 'meta', 0.9),
        ],
      }),
    },
    {
      short: 'Drift',
      chapter: 'problem',
      title: 'Drift shows up as OutOfSync, and stays',
      body: [
        'Another incident, another <code>kubectl scale … --replicas=6</code>. This time it is visible. Argo CD watches the live objects as well as Git, and in the lab the Application turned <code>OutOfSync</code> within 5 seconds. Drift is no longer invisible.',
        'Visible is not fixed. With <code>automated: {}</code> alone, the lab’s change stayed for the 30 seconds it was watched. Automated sync acts on new commits, not on edits in the cluster, and self-heal is off by default.',
      ],
      callout: { kind: 'insight', text: 'Detection comes from watches, not from the Git poll, so it is fast. Correction is a separate decision.' },
      changes: [
        '+ on-call scales prod again',
        '~ prod: checkout × 6, tagged OutOfSync',
        '~ Drifted objects 0 → 1; Sync status Synced → OutOfSync',
        '+ Argo CD sees drift panel',
        '− Application panel',
      ],
      metrics: { dups: { v: 1, tone: 'good' }, drift: { v: 1, tone: 'warn' }, ciCreds: { v: 0, tone: 'good' }, sync: { v: 'OutOfSync', tone: 'warn' } },
      scene: pull({
        argoO: { sub: 'sees drift', tone: 'blue' },
        envO: { prodSub: 'checkout × 6', prod: { tags: [tag('OutOfSync', 'amber')] } },
        nodes: {
          onCall: onCall({ sub: 'kubectl scale' }),
          seen: bottom('Argo CD, syncPolicy automated: {} only', [
            '  live: replicas 6      Git: replicas 4',
            '! status: OutOfSync (seen in seconds)',
            '! no sync: Git has not changed',
            '# selfHeal: false   prune: false (defaults)',
          ]),
        },
        links: { edit: editLink('scale') },
        flows: [
          { path: ['edit', 'tProd'], kind: 'meta', rate: 0.7 },
          { path: ['-sync'], kind: 'watch', rate: 0.8 },
          { path: ['pull'], kind: 'fetch', bounce: true, back: 'record', rate: 0.5 },
        ],
      }),
    },
    {
      short: 'Self-heal',
      chapter: 'solution',
      title: 'Self-heal puts Git’s state back',
      body: [
        'They set <code>selfHeal: true</code>. Now a live change triggers a sync too: in the lab, a <code>kubectl scale</code> was undone within 2 seconds. Flux behaves like this out of the box; its docs say <code>kubectl</code> edits are reverted at the next reconcile.',
        'The catch is the incident itself. Self-heal also reverts the emergency fix, so that fix goes through Git. A one-line pull request sets <code>replicas: 9</code>, synced on the next poll or webhook.',
      ],
      callout: { kind: 'warn', text: 'While automated sync is on, Argo CD refuses to roll back to an older sync. Revert the commit in Git instead, or switch automation off for the length of the incident.' },
      changes: [
        '~ syncPolicy: selfHeal: true',
        '~ prod back to checkout × 4',
        '~ Drifted objects 1 → 0; Sync status OutOfSync → Synced',
        '+ syncPolicy panel',
        '− Argo CD sees drift panel',
      ],
      metrics: { dups: { v: 1, tone: 'good' }, drift: 0, ciCreds: { v: 0, tone: 'good' }, sync: { v: 'Synced', tone: 'good' } },
      scene: pull({
        argoO: { sub: 'selfHeal: true' },
        envO: { prod: { tags: [tag('reverted', 'green')] } },
        nodes: {
          onCall: onCall({ sub: 'kubectl scale' }),
          heal: bottom('syncPolicy (checkout-prod)', [
            '  automated:',
            '>   selfHeal: true',
            '+ kubectl scale → reverted (< 2 s, lab)',
            '# emergency change? a commit, not kubectl',
          ]),
        },
        links: { edit: editLink('scale', { style: 'off' }) },
        flows: [
          { path: ['-sync'], kind: 'watch', rate: 0.8 },
          { path: ['sync', 'tProd'], kind: 'meta', rate: 1 },
        ],
      }),
    },
    {
      short: 'Leftovers',
      chapter: 'problem',
      title: 'A rename leaves the old objects running',
      body: [
        'A refactor renames <code>checkout</code> to <code>checkout-api</code> in the base. Argo CD creates the new Deployment and Service. The old pair is no longer in Git, yet nothing deletes it: both Deployments run, and the Application stays <code>OutOfSync</code>.',
        'The lab did the same. After the Application’s path changed, the old Deployment and Service kept running, each marked <code>requiresPruning</code>. Deleting live objects that left Git is a separate opt-in, called <span class="term">prune</span>.',
      ],
      callout: { kind: 'insight', text: 'Without prune, Git can add and change objects, but never remove one.' },
      changes: [
        '~ prod runs checkout-api from the renamed base',
        '+ old checkout pair, still running, needs pruning',
        '~ Drifted objects 0 → 2; Sync status → OutOfSync',
        '+ After the rename panel',
        '− on-call',
        '− syncPolicy panel',
      ],
      metrics: { dups: { v: 1, tone: 'good' }, drift: { v: 2, tone: 'warn' }, ciCreds: { v: 0, tone: 'good' }, sync: { v: 'OutOfSync', tone: 'warn' } },
      scene: pull({
        argoO: { sub: 'OutOfSync' },
        envO: { prodSub: 'checkout-api × 4' },
        nodes: {
          old: extra('checkout (old)', { icon: 'service', tone: 'blue', sub: 'Deployment + Service', state: 'dim', tags: [tag('requiresPruning', 'amber')] }),
          rn: bottom('After the rename, without prune', [
            '+ Deployment/checkout-api      Synced',
            '+ Service/checkout-api         Synced',
            '! Deployment/checkout   OutOfSync, prune',
            '! Service/checkout      OutOfSync, prune',
          ]),
        },
        links: { oldL: link('api', 'old', { fromSide: 'b', toSide: 't', tone: 'blue', style: 'dashed' }) },
      }),
    },
    {
      short: 'Prune',
      chapter: 'tradeoff',
      title: 'Prune deletes whatever left Git',
      body: [
        'With <code>prune: true</code> the next sync deleted the old Deployment; in the lab it was gone within 20 seconds. That is also the risk: any object whose manifest leaves Git is deleted. If a cleanup PR moves Orders DB’s file to the wrong folder, its StatefulSet goes too.',
        'So they protect what holds data. An object annotated <code>argocd.argoproj.io/sync-options: Prune=false</code> is skipped: in the lab the sync reported <code>PruneSkipped</code> and the app stayed <code>OutOfSync</code>, so a person has to look.',
      ],
      callout: { kind: 'tip', text: 'Argo CD also refuses an automated prune that would empty the app, unless <code>allowEmpty: true</code>. In Flux, <code>prune</code> is a required field of each <code>Kustomization</code>, and <code>kustomize.toolkit.fluxcd.io/prune: disabled</code> protects one object.' },
      changes: [
        '~ syncPolicy: prune: true',
        '− old checkout pair, pruned',
        '+ Orders DB, annotated Prune=false',
        '~ Drifted objects 2 → 0; Sync status → Synced',
        '+ Prune panel',
        '− Rename panel',
      ],
      metrics: { dups: { v: 1, tone: 'good' }, drift: 0, ciCreds: { v: 0, tone: 'good' }, sync: { v: 'Synced', tone: 'good' } },
      scene: pull({
        argoO: { sub: 'selfHeal · prune' },
        envO: { prodSub: 'checkout-api × 4' },
        nodes: {
          db: extra('orders-db', { icon: 'db', tone: 'violet', sub: 'StatefulSet', tags: [tag('Prune=false', 'amber')] }),
          pr: bottom('prune: true, the next sync', [
            '! Deployment/checkout     pruned (deleted)',
            '! Service/checkout        pruned (deleted)',
            '> StatefulSet/orders-db   Prune=false',
            '# if it leaves Git: PruneSkipped, OutOfSync',
          ]),
        },
        links: { dbL: link('api', 'db', { fromSide: 'b', toSide: 't', tone: 'violet', style: 'dashed' }) },
        flows: [
          { path: ['pull'], kind: 'fetch', bounce: true, back: 'record', rate: 0.5 },
          { path: ['sync', 'tProd'], kind: 'meta', rate: 0.8 },
        ],
      }),
    },
    {
      short: 'Together',
      chapter: 'insight',
      title: 'Kustomize, Helm and Argo CD together',
      body: [
        'Teams rarely pick one tool. An Argo CD source can be plain YAML, Kustomize, a Helm chart or an OCI image. For Helm it only runs <code>helm template</code> and applies the result: no Helm release, nothing in <code>helm list</code>. Helm hooks map onto Argo CD’s: <code>pre-install</code> becomes <code>PreSync</code>.',
        'An <span class="term">ApplicationSet</span> stamps out Applications from one template. A list generator with <code>dev</code>, <code>staging</code> and <code>prod</code> gives three, each on its own overlay. <code>argocd.argoproj.io/sync-wave</code> orders objects in a sync, lowest wave first.',
      ],
      callout: { kind: 'tip', text: 'Kustomize can inflate a chart itself (<code>helmCharts</code>, built with <code>--enable-helm</code>) and patch what the chart does not expose. In the lab that needed Kustomize 5.8: the 5.6 in kubectl 1.33 could not drive Helm 4.' },
      changes: [
        '~ Argo CD: one ApplicationSet, three Applications',
        '~ dev, staging and prod each tagged Synced',
        '− Orders DB box',
        '~ Sync status Synced → 3/3 Synced',
        '+ ApplicationSet panel',
        '− Prune panel',
      ],
      metrics: { dups: { v: 1, tone: 'good' }, drift: 0, ciCreds: { v: 0, tone: 'good' }, sync: { v: '3/3 Synced', tone: 'good' } },
      scene: pull({
        argoO: { sub: 'ApplicationSet → 3' },
        envO: {
          prodSub: 'checkout-api × 4',
          dev: { tags: [tag('Synced', 'green')] },
          stg: { tags: [tag('Synced', 'green')] },
          prod: { tags: [tag('Synced', 'green')] },
        },
        nodes: {
          set: bottom('ApplicationSet checkout', [
            '  generators: list [dev, staging, prod]',
            '  template.source.path: overlays/{{env}}',
            '+ checkout-dev, checkout-staging, checkout-prod',
            '# pg-operator: a Helm source, values in Git',
          ]),
        },
      }),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'What packaging and GitOps give you',
      body: [
        `<ul class="takeaways">
          <li><b>Kustomize</b> builds each environment from a shared <b>base</b> and a thin <b>overlay</b> by patching; it is built into kubectl (<code>apply -k</code>).</li>
          <li><b>Helm</b> renders a chart from templates and values (<code>--set</code> beats <code>-f</code> files) and records each <b>release revision</b> as a Secret. It never upgrades CRDs in <code>crds/</code> or tracks hook resources.</li>
          <li><b>Push</b> deploys keep cluster credentials in CI and let <code>kubectl</code> edits drift unseen until the next deploy overwrites them.</li>
          <li><b>GitOps</b> controllers (Argo CD, Flux) run in the cluster, pull Git and show drift as <code>OutOfSync</code>; <code>selfHeal</code> reverts it, so changes go through Git.</li>
          <li><b>Prune</b> deletes what left Git; protect stateful objects with <code>Prune=false</code> (Flux: <code>prune: disabled</code>).</li>
        </ul>`,
      ],
      changes: ['+ Who changes the cluster now panel', '− ApplicationSet panel'],
      callout: { kind: 'next', text: 'Next up: <b>Logs, Prometheus Metrics &amp; Pod Debugging</b>. The cluster now matches Git; next, how to find out why it still misbehaves.' },
      metrics: { dups: { v: 1, tone: 'good' }, drift: 0, ciCreds: { v: 0, tone: 'good' }, sync: { v: '3/3 Synced', tone: 'good' } },
      scene: pull({
        argoO: { sub: 'selfHeal · prune' },
        envO: { prodSub: 'checkout-api × 4' },
        nodes: {
          recap: bottom('Who changes the cluster now', [
            '+ people and CI → commits to Git',
            '+ Argo CD → applies Git, reverts drift',
            '! kubectl edit in prod → undone',
            '# Helm and Kustomize render; Git decides',
          ]),
        },
      }),
    },
  ],
};
