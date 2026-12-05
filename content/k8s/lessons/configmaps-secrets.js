import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Harbor Shop's deploy repo in Git, the checkout-config ConfigMap and
// checkout-secrets Secret, kube-apiserver and etcd, and node-1 with its kubelet and a
// Checkout Pod. Step 1 has a registry instead of the two objects (config baked into the
// image); the last steps add AWS Secrets Manager as the source of the Stripe key.
const git = (o = {}) => box(102, 75, 'Git repo', { icon: 'code', tone: 'slate', sub: 'harbor-shop/deploy', h: 48, ...o });
const registry = (o = {}) => box(102, 250, 'Registry', { icon: 'layers', tone: 'slate', sub: 'checkout:1.4', h: 48, ...o });
const cm = ({ label = 'checkout-config', ...o } = {}) => box(102, 200, label, { icon: 'file', tone: 'teal', sub: 'ConfigMap', h: 48, ...o });
const secret = (o = {}) => box(102, 315, 'checkout-secrets', { icon: 'key', tone: 'amber', sub: 'Secret', h: 48, ...o });
const store = (o = {}) => box(102, 435, 'Secrets Manager', { icon: 'cloud', tone: 'amber', sub: 'AWS · holds the key', h: 48, ...o });
const apiserver = (o = {}) => box(310, 200, 'kube-apiserver', { icon: 'controller', tone: 'blue', h: 48, ...o });
const etcd = (o = {}) => box(310, 330, 'etcd', { icon: 'db', tone: 'violet', sub: 'Secret bytes', h: 48, ...o });
const nodeZone = ({ label = 'node-1', ...o } = {}) => zone(625, 175, 290, 270, label, { tone: 'slate', sub: 'Node', ...o });
const kubelet = (o = {}) => box(625, 100, 'kubelet', { icon: 'gear', tone: 'blue', h: 48, ...o });
const checkout = (o = {}) => box(625, 232, 'Checkout', { icon: 'service', tone: 'blue', sub: 'Pod · envFrom', h: 52, ...o });
const card = (title, lines) => panel(605, 418, title, lines, { w: 350 });

// Assemble a step. `objects` false = step 1 (registry, no ConfigMap or Secret).
const world = ({
  objects = true,
  gitO = {}, cmO = {}, secO = {}, apiO = {}, etcdO = {}, zoneO = {}, kubeletO = {}, podO = {},
  watchLabel = 'watch ×2', watchRate = 0.6, inject = 'envFrom', applyKind = 'record',
  withStore = false, card: c,
}) => {
  const nodes = {
    git: git(gitO),
    ...(objects ? { cm: cm(cmO), secret: secret(secO) } : { registry: registry() }),
    ...(withStore ? { store: store() } : {}),
    api: apiserver(apiO),
    etcd: etcd(etcdO),
    node: nodeZone(zoneO),
    kubelet: kubelet(kubeletO),
    checkout: checkout(podO),
    card: c,
  };
  const links = {
    apply: link('git', 'api', { fromSide: 'r', toSide: 't', label: 'kubectl apply', tone: 'slate' }),
    persist: link('api', 'etcd', { fromSide: 'b', toSide: 't', label: 'stores', tone: 'violet' }),
    watch: link('api', 'kubelet', { fromSide: 'r', toSide: 'l', label: watchLabel, tone: 'teal', mid: 0.45 }),
    inject: link('kubelet', 'checkout', { fromSide: 'b', toSide: 't', label: inject, tone: 'blue' }),
    ...(objects
      ? {
          cmIn: link('cm', 'api', { fromSide: 'r', toSide: 'l', toShift: -10, tone: 'teal' }),
          secIn: link('secret', 'api', { fromSide: 'r', toSide: 'l', toShift: 10, tone: 'amber' }),
        }
      : { pull: link('registry', 'checkout', { fromSide: 'r', toSide: 'l', label: 'image pull', labelAt: 0.82, tone: 'slate' }) }),
    ...(withStore ? { sync: link('store', 'secret', { fromSide: 't', toSide: 'b', label: 'ESO sync', tone: 'amber' }) } : {}),
  };
  const flows = [
    { path: ['apply'], kind: applyKind, rate: 0.5 },
    { path: ['persist'], kind: 'record', rate: 0.5 },
    { path: ['-watch'], kind: 'watch', rate: watchRate },
    { path: ['inject'], kind: 'meta', rate: 0.6 },
    ...(objects ? [] : [{ path: ['pull'], kind: 'record', rate: 0.5 }]),
    ...(withStore ? [{ path: ['sync'], kind: 'meta', rate: 0.5 }] : []),
  ];
  return scene(nodes, links, flows);
};

const encrypted = { tags: [tag('k8s:enc:kms:v2', 'green')] };
const bigCluster = { zoneO: { label: 'node-1 of 200' }, podO: { sub: 'Pod · conf.d mount' } };

const gitopsScene = world({
  withStore: true,
  gitO: { tags: [tag('ExternalSecret only', 'green')] },
  cmO: { label: 'checkout-config-v2', sub: 'immutable' },
  secO: { sub: 'Secret · by ESO' },
  etcdO: encrypted,
  ...bigCluster,
  watchLabel: 'watches ×1–2',
  inject: 'files',
  card: card('ExternalSecret checkout-secrets', [
    '  refreshInterval: 1h',
    '  secretStoreRef: {name: aws}',
    '  data:',
    '  - secretKey: STRIPE_KEY',
    '    remoteRef: {key: prod/stripe}',
    '+ Git holds a pointer, not a key',
  ]),
});

export default {
  id: 'configmaps-secrets',
  title: 'ConfigMaps, Secrets & Env Injection',
  summary: 'Move config and keys out of images, see why base64 is not encryption, and how Pods pick up changes.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'reload', label: 'Config reload' },
    { key: 'atRest', label: 'Secret at rest' },
    { key: 'watches', label: 'Kubelet watches' },
    { key: 'gitKeys', label: 'Keys in Git', better: 'lower' },
  ],
  legend: [
    ['record', 'manifest / stored object'],
    ['watch', 'kubelet watch event'],
    ['meta', 'config or Secret data'],
    ['denied', 'edit refused'],
  ],
  goals: [
    { text: 'Why settings and credentials belong in a ConfigMap and a Secret, not the image', step: 2 },
    { text: 'Why base64 hides nothing, and what encryption at rest does and does not cover', step: 4 },
    { text: 'Why environment variables never change inside a running container', step: 5 },
    { text: 'How mounted files update through the ..data symlink swap, and why subPath does not', step: 7 },
    { text: 'How immutable objects remove kubelet watches and turn edits into versioned rollouts', step: 9 },
    { text: 'How to keep Secret values out of Git with External Secrets, SealedSecrets or SOPS', step: 10 },
  ],
  quiz: [
    {
      q: 'An operator patches <code>TAX_RATE</code> in <code>checkout-config</code>, which Checkout reads through <code>envFrom</code>. Ten minutes later every Pod still charges 0.08. What makes them use 0.09?',
      options: [
        'Waiting one more kubelet sync period',
        'Restarting them: <code>kubectl rollout restart deployment/checkout</code>',
        'Re-applying the ConfigMap with <code>kubectl replace</code>',
      ],
      answer: 1,
      why: 'Environment variables are set once, when the container starts. The kubelet’s sync only refreshes mounted files. A new container (a rollout restart) reads the new value.',
    },
    {
      q: 'Checkout must see edits to <code>app.yaml</code> without a restart, and must not hide the other files in <code>/etc/checkout</code>. Which mount does that?',
      options: [
        'The key mounted alone with <code>subPath: app.yaml</code> at <code>/etc/checkout/app.yaml</code>',
        'The whole ConfigMap mounted as a directory at <code>/etc/checkout/conf.d</code>',
        'The key injected with <code>valueFrom.configMapKeyRef</code> as an env var',
      ],
      answer: 1,
      why: 'A directory mount follows the <code>..data</code> symlink swap, so new content appears within about a minute. A <code>subPath</code> mount is pinned when the container starts, and env vars never change.',
    },
    {
      q: 'Harbor Shop enabled KMS v2 encryption at rest. A developer with <code>get</code> on Secrets in <code>prod</code> runs <code>kubectl get secret checkout-secrets -o yaml</code>. What do they see?',
      options: [
        'The Stripe key, base64-encoded: one <code>base64 -d</code> away',
        'Ciphertext starting with <code>k8s:enc:kms:v2:</code>',
        'An error, because reading needs access to the KMS key',
      ],
      answer: 0,
      why: 'The API server decrypts on read for anyone RBAC allows. Encryption at rest protects etcd and its backups, not the API. Limit <code>get</code>, <code>list</code> and <code>watch</code> on Secrets instead.',
    },
    {
      q: '<code>checkout-config-v2</code> is <code>immutable: true</code> and the tax rate changes again. What is the way to ship it?',
      options: [
        'Edit its data; the kubelet reloads it within a minute',
        'Set <code>immutable: false</code>, edit, then set it back',
        'Create <code>checkout-config-v3</code> and point the Deployment at it',
      ],
      answer: 2,
      why: 'The API server rejects changes to <code>data</code> and to the <code>immutable</code> field itself. A new name plus a Deployment change gives a normal rollout that you can undo.',
    },
    {
      q: 'Which of these can Harbor Shop commit to its deploy repo without exposing the Stripe key?',
      options: [
        'A Secret manifest with the key under <code>data</code>, base64-encoded',
        'An <code>ExternalSecret</code> naming <code>prod/stripe</code> in Secrets Manager',
        'A Secret manifest with the key under <code>stringData</code>',
      ],
      answer: 1,
      why: 'An <code>ExternalSecret</code> holds only a reference; the operator fetches the value inside the cluster. Base64 is reversible and <code>stringData</code> is plain text, so both put the key in Git history.',
    },
  ],
  steps: [
    {
      short: 'Baked in',
      chapter: 'setup',
      title: 'Checkout’s settings live inside its image',
      body: [
        'Checkout’s Dockerfile sets three <code>ENV</code> lines: <code>TAX_RATE=0.08</code>, <code>PAYMENT_URL</code> and the Stripe key <code>STRIPE_KEY</code>. Every Pod runs image <code>checkout:1.4</code> with those values built in.',
        'Changing the tax rate means editing the Dockerfile, then building, pushing and rolling out a new image. Staging cannot run the same image with a test key. The key also sits in Git, in the Dockerfile. Anyone who can pull the image reads it from the image config with <code>docker inspect</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'Values that differ between environments, or change more often than the code, belong outside the image. Kubernetes has two objects for them.',
      },
      metrics: {
        reload: { v: 'rebuild', tone: 'bad' },
        atRest: { v: 'in image', tone: 'bad' },
        watches: 0,
        gitKeys: { v: 1, tone: 'bad' },
      },
      scene: world({
        objects: false,
        gitO: { tags: [tag('key in Dockerfile', 'red')] },
        podO: { sub: 'checkout:1.4 · baked' },
        watchLabel: 'Pod spec',
        watchRate: 0.4,
        inject: 'starts',
        card: card('Dockerfile · checkout:1.4', [
          '  ENV TAX_RATE=0.08',
          '  ENV PAYMENT_URL=https://…',
          '! ENV STRIPE_KEY=sk_test_…',
          '# one value changes → rebuild,',
          '#   push, roll out a new image',
        ]),
      }),
    },
    {
      short: 'Externalize',
      chapter: 'solution',
      title: 'A ConfigMap and a Secret, injected as env',
      body: [
        'A <span class="term">ConfigMap</span> is an API object holding non-secret key–value settings: <code>checkout-config</code> gets <code>TAX_RATE</code> and <code>PAYMENT_URL</code>. A <span class="term">Secret</span> is the same shape for credentials: <code>checkout-secrets</code> gets <code>STRIPE_KEY</code>. Each is limited to 1 MiB.',
        'The Deployment lists both under <code>envFrom</code>, which turns every key into an environment variable when the container starts. Image <code>checkout:1.5</code> carries no config, so staging runs it too. Both manifests go to Git.',
        'The kubelet holds one <span class="term">watch</span> (a long-lived API request streaming changes) per object its Pods use: <code>2</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'In a Secret manifest, <code>stringData</code> takes plain values; the API server stores them under <code>data</code>.',
      },
      changes: [
        '− Registry with config baked into checkout:1.4',
        '+ ConfigMap checkout-config, Secret checkout-secrets',
        '~ Checkout runs checkout:1.5 with envFrom',
        '~ kubelet watches 2 objects',
        '~ Config reload: rebuild → restart',
        '~ Secret at rest: in image → in etcd',
      ],
      metrics: {
        reload: 'restart',
        atRest: 'in etcd',
        watches: 2,
        gitKeys: { v: 1, tone: 'bad' },
      },
      scene: world({
        gitO: { tags: [tag('Secret YAML', 'red')] },
        card: card('Deployment checkout · container', [
          '  image: checkout:1.5',
          '  envFrom:',
          '  - configMapRef:',
          '      name: checkout-config',
          '  - secretRef:',
          '      name: checkout-secrets',
        ]),
      }),
    },
    {
      short: 'Base64 myth',
      chapter: 'problem',
      title: 'Base64 is an encoding, not encryption',
      body: [
        '<code>kubectl get secret checkout-secrets -o yaml</code> prints <code>STRIPE_KEY: c2tfdGVzdF9oYXJib3IxMjM=</code>. That is <span class="term">base64</span>, a reversible encoding: <code>base64 -d</code> gives back <code>sk_test_harbor123</code>. The same string sits in the manifest in Git.',
        'Underneath it is worse. By default the API server writes Secrets to etcd unencrypted. In the lab, a <code>grep</code> of the k3s datastore found the key as plain text, not even base64. Anyone with a copy of etcd or one of its backups has every Secret.',
      ],
      callout: {
        kind: 'warn',
        text: 'In the lab, <code>kubectl apply</code> of a manifest using <code>stringData</code> also copied the plain key into the last-applied annotation it writes on the object.',
      },
      changes: [
        '~ Secret tagged: base64 only',
        '~ etcd tagged: plain bytes',
        '~ Secret at rest: in etcd → plaintext',
      ],
      metrics: {
        reload: 'restart',
        atRest: { v: 'plaintext', tone: 'bad' },
        watches: 2,
        gitKeys: { v: 1, tone: 'bad' },
      },
      scene: world({
        gitO: { tags: [tag('Secret YAML', 'red')] },
        secO: { tags: [tag('base64 only', 'red')] },
        etcdO: { tags: [tag('plain bytes', 'red')] },
        card: card('kubectl get secret … -o yaml', [
          '  data:',
          '    STRIPE_KEY: c2tfdGVzdF9oYXJi…',
          '  … | base64 -d',
          '! sk_test_harbor123',
          '! etcd: the same key, plain bytes',
        ]),
      }),
    },
    {
      short: 'Encrypt etcd',
      chapter: 'solution',
      title: 'Encryption at rest, keyed outside the cluster',
      body: [
        'An <span class="term">EncryptionConfiguration</span> file, passed to kube-apiserver with <code>--encryption-provider-config</code>, lists providers per resource. The first provider encrypts every new write; the others can still decrypt. Without the file, the <code>identity</code> provider stores plain bytes.',
        'Harbor Shop picks <code>kms</code> v2 (stable since v1.29). Each write gets a fresh data key, derived from a seed that a cloud KMS key encrypts. An etcd backup alone reveals nothing. Stored values now start with <code>k8s:enc:kms:v2:</code>. Old Secrets stay plain until rewritten: <code>kubectl get secrets -A -o json | kubectl replace -f -</code>.',
      ],
      callout: {
        kind: 'warn',
        text: 'This protects the disk, not the API. Anyone allowed to <code>get</code> Secrets, or to create a Pod in <code>prod</code>, still reads the key in plain text.',
      },
      changes: [
        '~ kube-apiserver: KMS v2 encryption provider',
        '~ etcd tag: plain bytes → k8s:enc:kms:v2',
        '~ Secret at rest: plaintext → KMS v2',
      ],
      metrics: {
        reload: 'restart',
        atRest: { v: 'KMS v2', tone: 'good' },
        watches: 2,
        gitKeys: { v: 1, tone: 'bad' },
      },
      scene: world({
        gitO: { tags: [tag('Secret YAML', 'red')] },
        apiO: { sub: 'KMS v2 provider' },
        etcdO: encrypted,
        card: card('EncryptionConfiguration', [
          '  resources: [secrets]',
          '  providers:',
          '  - kms: {apiVersion: v2, …}',
          '  - identity: {}  # read old data',
          '# aescbc: docs rate it weak',
        ]),
      }),
    },
    {
      short: 'Env is stale',
      chapter: 'problem',
      title: 'Edit the ConfigMap, and running Pods never notice',
      body: [
        'Tax goes up. An operator patches <code>checkout-config</code>: <code>TAX_RATE</code> 0.08 → 0.09. The API server stores the new value, and every Checkout Pod keeps charging 0.08.',
        'Environment variables are copied into the process when the container starts and never change afterwards. In the lab, <code>$TAX_RATE</code> still read 0.08 four minutes after the patch. Only a new container saw 0.09: a crash restart, or <code>kubectl rollout restart deployment/checkout</code> for every Pod.',
      ],
      callout: {
        kind: 'insight',
        text: 'Nothing warns you. Pods started before and after the edit run with different values until all of them are replaced.',
      },
      changes: [
        '~ ConfigMap TAX_RATE 0.08 → 0.09',
        '~ Checkout tagged: env still 0.08',
        '~ Config reload: restart → stale',
      ],
      metrics: {
        reload: { v: 'stale', tone: 'bad' },
        atRest: 'KMS v2',
        watches: 2,
        gitKeys: { v: 1, tone: 'bad' },
      },
      scene: world({
        gitO: { tags: [tag('Secret YAML', 'red')] },
        cmO: { tags: [tag('TAX_RATE 0.09', 'teal')] },
        etcdO: encrypted,
        podO: { tags: [tag('env TAX_RATE 0.08', 'red')] },
        card: card('After the patch', [
          '+ API: TAX_RATE = 0.09',
          '! Pod env: TAX_RATE = 0.08',
          '# 4 min later: still 0.08',
          '> fix: kubectl rollout restart',
        ]),
      }),
    },
    {
      short: 'Mount files',
      chapter: 'solution',
      title: 'Mounted as files, the config follows edits',
      body: [
        'Mount <code>checkout-config</code> as a volume at <code>/etc/config</code> instead: one file per key. The kubelet writes the files into a timestamped directory, points a <code>..data</code> symlink at it, and links each key through <code>..data</code>.',
        'On an update it writes a new directory and swaps <code>..data</code> in one rename, so readers never see half a set. The docs bound the delay by the kubelet sync period (<code>syncFrequency</code>, default 1m) plus the watch delay. The lab measured 70 s and 74 s. Checkout must re-read the file itself.',
      ],
      callout: {
        kind: 'tip',
        text: 'Secret volumes update the same way, and the kubelet writes them to <code>tmpfs</code> (a RAM disk), so keys never touch the node’s disk.',
      },
      changes: [
        '~ envFrom → volume mounted at /etc/config',
        '~ Checkout tag: env 0.08 → file 0.09',
        '~ Config reload: stale → ≈70 s',
      ],
      metrics: {
        reload: { v: '≈70 s', tone: 'good' },
        atRest: 'KMS v2',
        watches: 2,
        gitKeys: { v: 1, tone: 'bad' },
      },
      scene: world({
        gitO: { tags: [tag('Secret YAML', 'red')] },
        cmO: { tags: [tag('TAX_RATE 0.09', 'teal')] },
        etcdO: encrypted,
        podO: { sub: 'Pod · /etc/config', tags: [tag('file TAX_RATE 0.09', 'green')] },
        inject: 'files',
        card: card('ls -la /etc/config', [
          '  ..2026_12_04_20_56_02.3…/',
          '  ..data -> ..2026_12_04_20_56…',
          '  TAX_RATE -> ..data/TAX_RATE',
          '  app.yaml -> ..data/app.yaml',
          '+ new dir, swap ..data: ≈70 s',
        ]),
      }),
    },
    {
      short: 'subPath trap',
      chapter: 'problem',
      title: 'A subPath mount pins one file, and it never updates',
      body: [
        'Checkout also reads <code>/etc/checkout/app.yaml</code>, in a directory full of files from the image. Mounting the volume there would hide them, so an engineer mounts the single key with <code>subPath: app.yaml</code>.',
        'A <span class="term">subPath</span> mount binds one file from the volume into the container, chosen when the container starts. It never follows the <code>..data</code> swap. In the lab, <code>/etc/config/app.yaml</code> changed within 74 s, while the subPath copy still read <code>taxRate: 0.08</code> two minutes later. Only a container restart picked up the new file.',
      ],
      callout: {
        kind: 'tip',
        text: 'Mount the volume at a directory of its own, such as <code>/etc/checkout/conf.d</code>, and point the app there.',
      },
      changes: [
        '+ subPath mount /etc/checkout/app.yaml',
        '~ Checkout tag: app.yaml stuck at 0.08',
        '~ Config reload: ≈70 s → frozen',
      ],
      metrics: {
        reload: { v: 'frozen', tone: 'bad' },
        atRest: 'KMS v2',
        watches: 2,
        gitKeys: { v: 1, tone: 'bad' },
      },
      scene: world({
        gitO: { tags: [tag('Secret YAML', 'red')] },
        cmO: { tags: [tag('taxRate 0.09', 'teal')] },
        etcdO: encrypted,
        podO: { sub: 'Pod · subPath app.yaml', tags: [tag('app.yaml 0.08', 'red')] },
        inject: 'files',
        card: card('volumeMounts · Checkout', [
          '  - mountPath: /etc/config',
          '+   # directory: follows ..data',
          '  - mountPath: …/app.yaml',
          '    subPath: app.yaml',
          '!   # pinned at container start',
        ]),
      }),
    },
    {
      short: 'Watch load',
      chapter: 'problem',
      title: 'Thousands of watches on the API server',
      body: [
        'Harbor Shop grows to 200 nodes (illustrative numbers). Each kubelet keeps one watch per distinct ConfigMap or Secret its Pods use, by env or by volume. In the lab, 3 new ConfigMaps added 3 watches, and a second Pod using the same 3 added none.',
        'With about 25 such objects per node, that is 200 × 25 = 5,000 open watches. The API server holds each stream open and feeds it every change, yet most of these objects change only once per release.',
      ],
      callout: {
        kind: 'insight',
        text: 'The Kubernetes docs place the point where this load matters at “tens of thousands of unique ConfigMap to Pod mounts”.',
      },
      changes: [
        '~ app.yaml now mounted at /etc/checkout/conf.d: reload ≈70 s',
        '~ node-1 is now one of 200 nodes',
        '~ kubelet watch 2 → 25 objects per node',
        '~ kube-apiserver under load',
        '~ Kubelet watches 2 → 5,000 cluster-wide',
      ],
      metrics: {
        reload: '≈70 s',
        atRest: 'KMS v2',
        watches: { v: 5000, tone: 'bad' },
        gitKeys: { v: 1, tone: 'bad' },
      },
      scene: world({
        gitO: { tags: [tag('Secret YAML', 'red')] },
        etcdO: encrypted,
        apiO: { state: 'hot', load: 0.9, tags: [tag('5,000 watch streams', 'red')] },
        kubeletO: { state: 'hot' },
        ...bigCluster,
        watchLabel: 'watch ×25',
        watchRate: 3,
        inject: 'files',
        card: card('Watch load (illustrative)', [
          '  200 nodes × 25 objects',
          '! = 5,000 open watches',
          '# lab: +1 watch per object',
          '#   per node; 2nd Pod: +0',
        ]),
      }),
    },
    {
      short: 'Immutable',
      chapter: 'solution',
      title: 'Immutable objects, and a new name per change',
      body: [
        'The team marks release ConfigMaps and Secrets <code>immutable: true</code>, and the kubelet stops watching them: in the lab, 3 immutable ConfigMaps added 0 watches. Only <code>feature-flags</code> stays mutable for live toggles, so 200 × 1 = 200 watches.',
        'The API server now refuses edits with <code>data: Forbidden: field is immutable when `immutable` is set</code>, and the flag itself cannot be turned off. So each change ships under a new name, <code>checkout-config-v2</code>, referenced by the Deployment: a normal rollout, easy to undo.',
      ],
      callout: {
        kind: 'tip',
        text: 'Kustomize’s <code>configMapGenerator</code> adds a hash of the content to the name, which gives you a new name on every change.',
      },
      changes: [
        '~ checkout-config → checkout-config-v2 (immutable)',
        '~ checkout-secrets marked immutable',
        '+ Edit attempt refused by the API server',
        '~ kubelet watch 25 → 1 object per node',
        '~ Kubelet watches 5,000 → 200',
      ],
      metrics: {
        reload: 'rollout',
        atRest: 'KMS v2',
        watches: { v: 200, tone: 'good' },
        gitKeys: { v: 1, tone: 'bad' },
      },
      scene: world({
        gitO: { tags: [tag('Secret YAML', 'red')] },
        cmO: { label: 'checkout-config-v2', sub: 'immutable', tags: [tag('edits refused', 'amber')] },
        secO: { sub: 'Secret · immutable' },
        etcdO: encrypted,
        ...bigCluster,
        watchLabel: 'watch ×1',
        inject: 'files',
        applyKind: 'denied',
        card: card('ConfigMap checkout-config-v2', [
          '  immutable: true',
          '! edit → Forbidden: field is',
          '!   immutable when `immutable`…',
          '+ change = new name + rollout',
          '+ watches: 200 × 1 = 200',
        ]),
      }),
    },
    {
      short: 'Out of Git',
      chapter: 'tradeoff',
      title: 'Keep the key out of Git, at a price',
      body: [
        '<code>checkout-secrets.yaml</code> in Git is the key, readable by anyone who can clone the repo, forever in its history. Harbor Shop moves the key to AWS Secrets Manager and commits an <code>ExternalSecret</code> instead: a pointer, not the value.',
        'The <span class="term">External Secrets Operator</span> (ESO) reads it, fetches the value and writes the ordinary Secret <code>checkout-secrets</code>, re-reading every <code>refreshInterval</code> (1h here). Other options keep only ciphertext in Git: SealedSecrets, decrypted by a controller in the cluster, or SOPS.',
        'The cost: ESO rewrites that Secret in place, so it stays mutable, and each of the 10 nodes running Checkout (illustrative) adds a watch: 210.',
      ],
      callout: {
        kind: 'warn',
        text: 'The result is still a Secret in etcd, so encryption at rest and RBAC still matter. Syncing now also depends on the operator and the cloud API.',
      },
      changes: [
        '+ AWS Secrets Manager, synced by ESO',
        '~ Git: Secret YAML → ExternalSecret only',
        '~ checkout-secrets: immutable → rewritten by ESO',
        '~ Keys in Git 1 → 0',
        '~ Kubelet watches 200 → 210',
      ],
      metrics: {
        reload: 'rollout',
        atRest: 'KMS v2',
        watches: 210,
        gitKeys: { v: 0, tone: 'good' },
      },
      scene: gitopsScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'What ConfigMaps and Secrets give you',
      body: [
        `<ul class="takeaways">
          <li>Keep settings in a <b>ConfigMap</b> and credentials in a <b>Secret</b>, so one image runs everywhere.</li>
          <li>Secret <code>data</code> is only base64, and etcd stores it in plain text until you configure <b>encryption at rest</b> (KMS v2). Neither stops someone RBAC lets read Secrets.</li>
          <li>Env vars are fixed when the container starts: edits need a restart.</li>
          <li>Directory volume mounts update through the <code>..data</code> symlink swap within about a minute; <b>subPath</b> mounts never do.</li>
          <li><code>immutable: true</code> removes kubelet watches and blocks edits; ship changes as new names.</li>
          <li>Commit an <code>ExternalSecret</code>, a SealedSecret or a SOPS file, never a raw Secret.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Volumes, PersistentVolumes &amp; CSI</b>. Config is small and read-only; next, storage that Pods write to and that outlives them.',
      },
      metrics: {
        reload: 'rollout',
        atRest: 'KMS v2',
        watches: 210,
        gitKeys: { v: 0, tone: 'good' },
      },
      scene: gitopsScene,
    },
  ],
};
