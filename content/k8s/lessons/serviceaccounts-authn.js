import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: alice (a developer) and the company's OIDC identity provider on the left,
// kube-apiserver and etcd in the middle, and Harbor Shop's prod Namespace on the right:
// Checkout with the `default` ServiceAccount, the metrics Collector with its own
// `metrics-reader` ServiceAccount, and a Secret slot between them (the admin kubeconfig,
// later a legacy token Secret). AWS sits below: S3 with a static key, later STS.
const alice = (o = {}) => box(90, 75, 'alice', { icon: 'user', tone: 'slate', sub: 'kubectl', h: 48, ...o });
const idp = (o = {}) => box(90, 200, 'OIDC provider', { icon: 'lock', tone: 'slate', sub: 'Okta, Dex, …', h: 48, ...o });
const api = (o = {}) => box(285, 120, 'kube-apiserver', { icon: 'controller', tone: 'blue', sub: 'authenticates', h: 48, ...o });
const etcd = (o = {}) => box(285, 250, 'etcd', { icon: 'db', tone: 'violet', sub: 'no User objects', h: 48, ...o });
const prod = (o = {}) => zone(612, 190, 370, 300, 'prod', { tone: 'blue', sub: 'Namespace', ...o });
const checkout = (o = {}) => box(510, 105, 'Checkout', { icon: 'service', tone: 'blue', sub: 'no API calls', h: 48, ...o });
const defaultSa = (o = {}) => box(700, 105, 'default', { icon: 'key', tone: 'amber', sub: 'ServiceAccount', h: 48, ...o });
const secret = (label, o = {}) => box(700, 190, label, { icon: 'lock', tone: 'amber', h: 48, ...o });
const collector = (o = {}) => box(510, 275, 'Collector', { icon: 'chart', tone: 'pink', sub: 'lists Pods', h: 48, ...o });
const readerSa = (o = {}) => box(700, 275, 'metrics-reader', { icon: 'key', tone: 'amber', sub: 'ServiceAccount', h: 48, ...o });
const aws = (o = {}) => box(640, 430, 'AWS S3', { icon: 'cloud', tone: 'slate', sub: 'static access key', h: 48, ...o });
const card = (title, lines) => panel(205, 415, title, lines, { w: 370 });

// Assemble a step. Every option says what differs from the plain cast.
//   coll: Collector present ({} = plain); sa: metrics-reader present; sec: the Secret node;
//   collLink / s3Link: link options; chk: Checkout → API link (stolen token) options.
const world = ({
  aliceO = {}, apiO = {}, etcdO = {}, chkO = {}, defO = {},
  coll = null, sa = null, sec = null, awsO = null,
  collLink = {}, s3Link = {}, chk = null, secTo = 'collector',
  card: c,
}) => {
  const nodes = {
    alice: alice(aliceO),
    idp: idp(),
    api: api(apiO),
    etcd: etcd(etcdO),
    prod: prod(),
    checkout: checkout(chkO),
    defaultSa: defaultSa(defO),
    ...(sec ? { secret: sec } : {}),
    ...(coll ? { collector: collector(coll) } : {}),
    ...(sa ? { readerSa: readerSa(sa) } : {}),
    ...(awsO ? { aws: aws(awsO) } : {}),
    card: c,
  };
  const links = {
    login: link('idp', 'alice', { fromSide: 't', toSide: 'b', label: 'login', tone: 'slate' }),
    human: link('alice', 'api', { fromSide: 'r', toSide: 'l', tone: 'slate' }),
    store: link('api', 'etcd', { fromSide: 'b', toSide: 't', label: 'objects', tone: 'violet' }),
    defChk: link('defaultSa', 'checkout', { fromSide: 'l', toSide: 'r', tone: 'amber', style: chk ? 'solid' : 'off' }),
    ...(coll ? { coll: link('collector', 'api', { fromSide: 'l', toSide: 'r', toShift: 12, tone: 'blue', ...collLink }) } : {}),
    ...(sa ? { saColl: link('readerSa', 'collector', { fromSide: 'l', toSide: 'r', tone: 'amber' }) } : {}),
    ...(sec ? { secColl: link('secret', secTo, { fromSide: 'l', toSide: 't', label: 'mounted', tone: 'amber' }) } : {}),
    ...(awsO ? { s3: link('collector', 'aws', { fromSide: 'b', toSide: 'l', tone: 'slate', ...s3Link }) } : {}),
    ...(chk ? { chk: link('checkout', 'api', { fromSide: 'l', toSide: 'r', toShift: -12, tone: 'amber', ...chk }) } : {}),
  };
  const flows = [
    { path: ['login'], kind: 'token', rate: 0.4 },
    { path: ['human'], kind: 'token', bounce: true, back: 'ack', rate: 0.6 },
    { path: ['store'], kind: 'record', rate: 0.4 },
    ...(coll ? [{ path: ['coll'], kind: 'token', bounce: true, back: 'ack', rate: 0.8 }] : []),
    ...(awsO ? [{ path: ['s3'], kind: 'record', rate: 0.5 }] : []),
    ...(chk ? [{ path: ['chk'], kind: 'token', bounce: true, back: 'ack', rate: 0.5 }] : []),
  ];
  return scene(nodes, links, flows);
};

const staticKey = { tags: [tag('static key', 'amber')] };
const stsAws = { label: 'AWS STS → S3', sub: 'AssumeRoleWithWebIdentity', tags: [tag('no stored key', 'green')] };
const projectedColl = { tags: [tag('projected · 1 h', 'green')] };

const audienceScene = world({
  coll: projectedColl,
  sa: { sub: 'SA · IAM role' },
  defO: { sub: 'automount: false' },
  chkO: { tags: [tag('no token', 'green')] },
  apiO: { tags: [tag('aud sts… → 401', 'amber')] },
  awsO: stsAws,
  collLink: { label: 'aud: API server' },
  s3Link: { label: 'aud: sts.amazonaws.com', labelAt: 0.35 },
  card: card('One Pod, two tokens', [
    '  token  aud                   use',
    '+ API    issuer URL, k3s       ✓',
    '+ AWS    sts.amazonaws.com     ✓',
    '! AWS token → kube-apiserver   401',
    '# TokenReview sees deleted Pods;',
    '# OIDC checks trust exp only',
  ]),
});

export default {
  id: 'serviceaccounts-authn',
  title: 'Authentication & ServiceAccounts',
  summary: 'Who is calling the API: people via certificates or OIDC, Pods via short-lived ServiceAccount tokens.',
  minutes: 11,
  level: 'intermediate',
  // goal 4 belongs to step 7 (the automount fix); the flag name in step 5 is one long token by nature.
  checks: { ignore: ['goal-step@goal 4', 'long-text@step 5'] },
  metrics: [
    { key: 'ttl', label: 'Collector TTL' },
    { key: 'blast', label: 'Reach if stolen' },
    { key: 'idle', label: 'Unused API tokens', better: 'lower' },
    { key: 'cloudKeys', label: 'Static cloud keys', better: 'lower' },
  ],
  legend: [
    ['token', 'credential / token'],
    ['ack', 'response'],
    ['record', 'stored object / upload'],
  ],
  goals: [
    { text: 'Why Kubernetes has no user objects, and how certificates and OIDC prove who a person is', step: 1 },
    { text: 'What a ServiceAccount is and the user name and groups a Pod gets from it', step: 3 },
    { text: 'Why legacy token Secrets are dangerous and how TokenRequest tokens are bound and rotated', step: 5 },
    { text: 'When to set automountServiceAccountToken: false', step: 7 },
    { text: 'How workload identity swaps a projected token for cloud credentials', step: 8 },
    { text: 'Why every token should name one specific audience', step: 9 },
  ],
  quiz: [
    {
      q: 'The admin kubeconfig copied into the Collector leaks. Its certificate says <code>O=system:masters</code>. What actually stops it working?',
      options: [
        'Deleting the cluster-admin ClusterRoleBinding',
        'Deleting the User object for system:admin',
        'Replacing the client CA the API server trusts',
      ],
      answer: 2,
      why: 'Kubernetes has no User objects and no certificate revocation. <code>system:masters</code> bypasses RBAC, so no binding change helps. The certificate works until it expires unless the API server stops trusting the CA that signed it.',
    },
    {
      q: 'The Collector reads its token from a <code>kubernetes.io/service-account-token</code> Secret. The Collector Pod is deleted. What happens to a copy of that token an attacker took earlier?',
      options: [
        'It keeps working until someone deletes the Secret',
        'It stops working once the Collector Pod is gone',
        'It expires one hour after it was created',
      ],
      answer: 0,
      why: 'A legacy Secret token has no <code>exp</code> claim and names no Pod; only deleting the Secret (or its ServiceAccount) revokes it. A TokenRequest token bound to the Pod would have been rejected as soon as the Pod was deleted.',
    },
    {
      q: 'You decode the token in Checkout’s default mount. The volume asks for <code>expirationSeconds: 3607</code>, yet <code>exp</code> is a year after <code>iat</code>. Why?',
      options: [
        'The kubelet adds a year so tokens survive node restarts',
        'The API server extends default-mount tokens for old clients',
        'The token is a legacy Secret token, which never expires',
      ],
      answer: 1,
      why: 'With <code>--service-account-extend-token-expiration</code> on (the default), a Pod token requested for exactly 3607 s is signed for a year, with a <code>warnafter</code> claim at 3607 s. The kubelet still refreshes the file within the hour and later use is only logged, so a stolen copy works for a year. Set <code>expirationSeconds</code> yourself for a real short lifetime.',
    },
    {
      q: 'Checkout never calls the Kubernetes API. What is the smallest change so a file-read bug in Checkout cannot leak an API token?',
      options: [
        'Set automountServiceAccountToken: false for Checkout',
        'Remove every RoleBinding that names the default account',
        'Give Checkout its own ServiceAccount with no Roles',
      ],
      answer: 0,
      why: 'Without the mount there is no token file to steal. An unbound or new ServiceAccount still yields a valid identity that passes authentication and gains anything bound to it later.',
    },
    {
      q: 'The Collector’s AWS token (audience <code>sts.amazonaws.com</code>) shows up in a log. Can it be used against kube-apiserver?',
      options: [
        'Yes, the cluster signed it, so the API server accepts it',
        'Only for read-only calls such as listing Pods',
        'No, the API server rejects tokens for other audiences',
      ],
      answer: 2,
      why: 'The API server only accepts ServiceAccount tokens whose <code>aud</code> includes one of its own API audiences. In the lab the STS-audience token got <code>401 Unauthorized</code>.',
    },
  ],
  steps: [
    {
      short: 'No users',
      chapter: 'setup',
      title: 'Kubernetes keeps no user accounts',
      body: [
        'Harbor Shop’s developer alice runs <code>kubectl</code> against kube-apiserver. Kubernetes keeps no User objects: <code>kubectl get users</code> fails, and etcd holds no user list. Each request must carry its own proof.',
        'One proof is a <span class="term">client certificate</span> signed by the cluster’s CA: CN is the user name, O the groups. Alice uses an <span class="term">OIDC</span> ID token instead, a signed JWT from the company’s identity provider. kube-apiserver checks its signature, issuer and <span class="term">audience</span> (the <code>aud</code> claim: who the token is for). That is set with <code>--oidc-*</code> flags or, stable since v1.34, <code>--authentication-config</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'The docs say it plainly: “Kubernetes does not have objects which represent normal user accounts.” Authentication only answers who is calling. What they may do is authorization, the next lesson.',
      },
      metrics: { ttl: null, blast: null, idle: null, cloudKeys: null },
      scene: world({
        card: card('How kube-apiserver knows a caller', [
          '+ client cert: CN=user, O=groups',
          '+ OIDC ID token from an IdP',
          '+ ServiceAccount token (JWT)',
          '$ kubectl get users',
          '! error: the server doesn’t have',
          '!   a resource type "users"',
        ]),
      }),
    },
    {
      short: 'Admin in Pod',
      chapter: 'problem',
      title: 'The Collector borrows the admin kubeconfig',
      body: [
        'Harbor Shop adds a metrics Collector that lists Pods in <code>prod</code> and uploads hourly snapshots to S3. To ship it fast, someone puts the cluster’s admin kubeconfig in a Secret and mounts it, next to an AWS access key.',
        'That kubeconfig holds a client certificate for <code>system:admin</code> in group <code>system:masters</code>, which skips every RBAC check. Anyone who reads the file from the Pod owns the cluster. On the lab k3s that certificate is valid for one year, and Kubernetes cannot revoke a certificate.',
      ],
      callout: {
        kind: 'warn',
        text: 'Kubernetes docs: “does not support certificate revocation. Any certificate that is issued remains valid until it expires.” Only removing trust in the signing CA stops it early.',
      },
      changes: [
        '+ Collector Pod in prod',
        '+ Secret admin-kubeconfig mounted into Collector',
        '+ AWS S3 upload with a static access key',
        '~ Reach if stolen: whole cluster',
      ],
      metrics: { ttl: { v: '1 year', tone: 'bad' }, blast: { v: 'whole cluster', tone: 'bad' }, idle: null, cloudKeys: { v: 1, tone: 'bad' } },
      scene: world({
        coll: { tags: [tag('system:masters', 'amber')] },
        sec: secret('admin-kubeconfig', { sub: 'Secret · client cert' }),
        awsO: staticKey,
        collLink: { label: 'admin cert' },
        s3Link: { label: 'access key' },
        card: card('admin kubeconfig, decoded', [
          '  client-certificate-data:',
          '    O=system:masters',
          '    CN=system:admin',
          '    notAfter: install + 1 year',
          '! skips RBAC, cannot be revoked',
        ]),
      }),
    },
    {
      short: 'SA',
      chapter: 'solution',
      title: 'The Collector gets its own ServiceAccount',
      body: [
        'A <span class="term">ServiceAccount</span> is an identity for workloads, stored as a namespaced API object. The team creates <code>metrics-reader</code> in <code>prod</code> and sets <code>serviceAccountName: metrics-reader</code> in the Collector’s Pod spec. Every Namespace also has one called <code>default</code>, used by Pods that name none.',
        'The Collector now calls the API as the user on the card. A new ServiceAccount can do almost nothing; a RoleBinding (next lesson) grants it <code>list</code> on Pods in <code>prod</code> only. It proves who it is with a token; the next two steps look at which kind.',
      ],
      callout: {
        kind: 'tip',
        text: 'In the lab, <code>kubectl auth whoami</code> with the Pod’s token printed the name and groups on the card. Before any binding, it could only call discovery and self-review APIs.',
      },
      changes: [
        '+ ServiceAccount metrics-reader in prod',
        '− Secret admin-kubeconfig',
        '~ Collector calls the API as metrics-reader',
        '~ Reach if stolen: whole cluster → list Pods in prod',
      ],
      metrics: { ttl: null, blast: { v: 'Pods in prod', tone: 'good' }, idle: null, cloudKeys: { v: 1, tone: 'bad' } },
      scene: world({
        coll: { tags: [tag('as metrics-reader', 'green')] },
        sa: {},
        awsO: staticKey,
        collLink: { label: 'SA token' },
        s3Link: { label: 'access key' },
        card: card('kubectl auth whoami (as the Pod)', [
          '  Username  system:serviceaccount:',
          '            prod:metrics-reader',
          '  Groups    system:serviceaccounts',
          '            system:serviceaccounts:prod',
          '            system:authenticated',
        ]),
      }),
    },
    {
      short: 'Legacy token',
      chapter: 'problem',
      title: 'A token Secret that never expires',
      body: [
        'The Collector’s Helm chart predates v1.24. Back then every ServiceAccount automatically got a <code>kubernetes.io/service-account-token</code> Secret holding a JWT. The chart still creates one, annotated <code>kubernetes.io/service-account.name: metrics-reader</code>, and the Collector reads its token from it. v1.35 still fills it in.',
        'Decoded, the lab’s token has an issuer and a subject and no <code>exp</code> claim. It names no Pod either: it kept working after the Collector Pod was deleted, and died only when the Secret was deleted. Anyone allowed to read Secrets in <code>prod</code> can copy it.',
      ],
      callout: {
        kind: 'warn',
        text: 'Since v1.30, kube-controller-manager marks <em>auto-generated</em> legacy tokens unused for a year as invalid, then deletes them. A token Secret created by hand, like this one, is not one of those.',
      },
      changes: [
        '+ Secret collector-token (legacy, mounted)',
        '~ Collector token: no exp claim',
        '~ Collector token lasts: never expires',
      ],
      metrics: { ttl: { v: 'never expires', tone: 'bad' }, blast: 'Pods in prod', idle: null, cloudKeys: { v: 1, tone: 'bad' } },
      scene: world({
        coll: { tags: [tag('token from Secret', 'amber')] },
        sa: {},
        sec: secret('collector-token', { sub: 'Secret · legacy' }),
        awsO: staticKey,
        collLink: { label: 'legacy token' },
        s3Link: { label: 'access key' },
        card: card('collector-token, decoded', [
          '  iss: kubernetes/serviceaccount',
          '  sub: system:serviceaccount:',
          '       prod:metrics-reader',
          '! no exp, no Pod, no audience',
          '! revoked only by deleting it',
        ]),
      }),
    },
    {
      short: 'TokenRequest',
      chapter: 'solution',
      title: 'Projected tokens are bound to a Pod and a clock',
      body: [
        'The chart is fixed: the Secret goes, and the Pod gets a <span class="term">projected volume</span> with a <code>serviceAccountToken</code> source and <code>expirationSeconds: 3600</code>. The kubelet calls the <span class="term">TokenRequest</span> API for it: a JWT naming the Pod, its node, an audience and an expiry.',
        'The kubelet fetches a fresh token once the old one is past 80% of its lifetime. Deleting the Pod kills the token at once: the lab got <code>401 Unauthorized</code>. People and CI jobs run <code>kubectl create token metrics-reader</code>. Its tokens last one hour by default and never less than 10 minutes.',
      ],
      callout: {
        kind: 'warn',
        text: 'The default mount asks for exactly 3607 s. The API server reads that as a signal and signs the token for a year, so old clients that never reread the file keep working (<code>--service-account-extend-token-expiration</code>, default on). The kubelet still swaps the file within the hour; use after its <code>warnafter</code> claim is only flagged in audit logs. Lab: <code>exp − iat</code> = 31,536,000 s.',
      },
      changes: [
        '− Secret collector-token',
        '+ Projected serviceAccountToken volume, 3600 s',
        '~ Collector token lasts: never → 1 h, dies with the Pod',
      ],
      metrics: { ttl: { v: '1 h', tone: 'good' }, blast: 'Pods in prod', idle: null, cloudKeys: { v: 1, tone: 'bad' } },
      scene: world({
        coll: projectedColl,
        sa: {},
        awsO: staticKey,
        collLink: { label: 'bound token' },
        s3Link: { label: 'access key' },
        card: card('Collector Pod spec (excerpt)', [
          '  automountServiceAccountToken: false',
          '  volumes:',
          '  - projected:',
          '      sources:',
          '      - serviceAccountToken:',
          '+         expirationSeconds: 3600',
        ]),
      }),
    },
    {
      short: 'Automount',
      chapter: 'problem',
      title: 'Checkout carries a token it never uses',
      body: [
        'Checkout never calls the Kubernetes API, yet <code>automountServiceAccountToken</code> defaults to true. So its Pod has always had a token for the <code>default</code> ServiceAccount, with <code>ca.crt</code> and <code>namespace</code>, under <code>/var/run/secrets/</code>. Decoded in the lab, its <code>exp</code> was a year away (the stretched default), so a stolen copy outlives the file the kubelet refreshes.',
        'A path-traversal or remote-code bug in Checkout hands an attacker a working identity. In the lab, <code>default</code> could not list Pods (<code>403</code>), but it authenticated, and it gains whatever anyone ever binds to <code>default</code>.',
      ],
      callout: {
        kind: 'warn',
        text: 'Some charts and tutorials grant Roles to the <code>default</code> ServiceAccount. Every Pod in the Namespace that names no account then holds those rights.',
      },
      changes: [
        '+ Checkout → kube-apiserver with the default token',
        '~ default ServiceAccount marked: mounted',
        '~ Unused API tokens: 1',
      ],
      metrics: { ttl: '1 h', blast: 'Pods in prod', idle: { v: 1, tone: 'bad' }, cloudKeys: { v: 1, tone: 'bad' } },
      scene: world({
        coll: projectedColl,
        sa: {},
        chkO: { tags: [tag('token mounted', 'amber')] },
        defO: { sub: 'automounted' },
        awsO: staticKey,
        collLink: { label: 'bound token' },
        s3Link: { label: 'access key' },
        chk: { label: 'stolen' },
        card: card('exec into Checkout', [
          '$ ls /var/run/secrets/…/serviceaccount',
          '  ca.crt  namespace  token',
          '$ kubectl auth whoami --token …',
          '  system:serviceaccount:prod:default',
          '! authenticated; 403 on list pods',
        ]),
      }),
    },
    {
      short: 'No automount',
      chapter: 'solution',
      title: 'Turn off the mount where nothing calls the API',
      body: [
        'The team sets <code>automountServiceAccountToken: false</code> on the <code>default</code> ServiceAccount in <code>prod</code>. New Pods that use it get no token volume; running Pods keep theirs until they are recreated, so Checkout is rolled out again.',
        'The same field exists in the Pod spec, and the Pod’s value wins. In the lab, a Pod set to <code>true</code> got a token although its ServiceAccount said <code>false</code>. The Collector is unaffected: it mounts its own projected token.',
      ],
      callout: {
        kind: 'tip',
        text: 'Turn it off for every app that does not talk to the Kubernetes API, and give the few that do their own ServiceAccount.',
      },
      changes: [
        '~ default ServiceAccount: automount false',
        '− Checkout → kube-apiserver link',
        '~ Unused API tokens 1 → 0',
      ],
      metrics: { ttl: '1 h', blast: 'Pods in prod', idle: { v: 0, tone: 'good' }, cloudKeys: { v: 1, tone: 'bad' } },
      scene: world({
        coll: projectedColl,
        sa: {},
        chkO: { tags: [tag('no token', 'green')] },
        defO: { sub: 'automount: false' },
        awsO: staticKey,
        collLink: { label: 'bound token' },
        s3Link: { label: 'access key' },
        card: card('ServiceAccount default (prod)', [
          '  apiVersion: v1',
          '  kind: ServiceAccount',
          '  metadata: {name: default}',
          '+ automountServiceAccountToken: false',
          '# a Pod spec value overrides it',
        ]),
      }),
    },
    {
      short: 'Cloud ID',
      chapter: 'technique',
      title: 'Workload identity trades the token for cloud credentials',
      body: [
        'One static secret is left: the AWS access key. <span class="term">Workload identity</span> replaces it; on EKS the classic form is IRSA (IAM roles for service accounts). AWS IAM trusts the cluster’s token issuer as an OIDC provider, and the ServiceAccount is annotated <code>eks.amazonaws.com/role-arn</code>.',
        'A webhook adds a second projected token with audience <code>sts.amazonaws.com</code>, and sets <code>AWS_ROLE_ARN</code> and <code>AWS_WEB_IDENTITY_TOKEN_FILE</code>. The AWS SDK trades the token at STS <code>AssumeRoleWithWebIdentity</code> for temporary credentials. It renews them before they expire. AWS checks the signature against the public keys at the cluster’s OIDC issuer URL. The access key is deleted.',
      ],
      callout: {
        kind: 'insight',
        text: 'AWS now recommends <b>EKS Pod Identity</b> on EKS: a node agent trades a token with audience <code>pods.eks.amazonaws.com</code> for credentials, and IAM needs no OIDC provider. IRSA also runs outside EKS. GKE and AKS have their own versions; in all of them no key is stored.',
      },
      changes: [
        '~ metrics-reader annotated with an IAM role ARN',
        '~ AWS S3 → AWS STS → S3',
        '− Static access key',
        '~ Static cloud keys 1 → 0',
      ],
      metrics: { ttl: '1 h', blast: 'Pods in prod', idle: 0, cloudKeys: { v: 0, tone: 'good' } },
      scene: world({
        coll: projectedColl,
        sa: { sub: 'SA · IAM role' },
        defO: { sub: 'automount: false' },
        chkO: { tags: [tag('no token', 'green')] },
        awsO: stsAws,
        collLink: { label: 'bound token' },
        s3Link: { label: 'web identity token' },
        card: card('Injected by the IRSA webhook', [
          '  AWS_ROLE_ARN=arn:aws:iam::…',
          '  AWS_WEB_IDENTITY_TOKEN_FILE=',
          '   /var/run/secrets/eks.amazonaws',
          '   .com/serviceaccount/token',
          '+ aud: sts.amazonaws.com',
        ]),
      }),
    },
    {
      short: 'Audiences',
      chapter: 'tradeoff',
      title: 'Audiences stop tokens being replayed',
      body: [
        'Each token is good only for its audience. The Collector’s API token names the API server’s audiences: on the lab k3s, the issuer URL and <code>k3s</code>. Its AWS token names only <code>sts.amazonaws.com</code>. Sent to kube-apiserver, the AWS token got <code>401 Unauthorized</code>.',
        'The cost: outside verifiers such as AWS STS check the signature and <code>exp</code>, not whether the Pod still exists. A leaked token works there until it expires. Your own services should demand their own audience and call the <code>TokenReview</code> API, which also rejects tokens of deleted Pods.',
      ],
      callout: {
        kind: 'tip',
        text: 'Kubernetes docs: “Your application should always define the audience that it accepts.” One token per audience costs one more projected source and nothing else.',
      },
      changes: [
        '~ Collector → API link labelled with its audience',
        '~ Collector → STS link labelled sts.amazonaws.com',
        '~ kube-apiserver tagged: rejects other audiences',
      ],
      metrics: { ttl: '1 h', blast: 'Pods in prod', idle: 0, cloudKeys: 0 },
      scene: audienceScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Who is calling, and with what',
      body: [
        `<ul class="takeaways">
          <li>Kubernetes keeps no user accounts. People prove who they are with a <b>client certificate</b> (no revocation) or an <b>OIDC</b> token from an identity provider.</li>
          <li>Pods get a <b>ServiceAccount</b>: <code>system:serviceaccount:&lt;ns&gt;:&lt;name&gt;</code>. Never mount a human’s admin kubeconfig into a Pod.</li>
          <li>Legacy <code>kubernetes.io/service-account-token</code> Secrets never expire. <b>TokenRequest</b> tokens are bound to a Pod, expire, and are rotated by the kubelet.</li>
          <li>A copy of the default-mount token stays valid for a year; set <code>expirationSeconds</code> yourself, and <code>automountServiceAccountToken: false</code> where nothing calls the API.</li>
          <li><b>Workload identity</b> trades a projected token for short-lived cloud credentials. Give every token one specific <b>audience</b>.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>RBAC: Roles, Bindings &amp; Least Privilege</b>. Now that the API server knows who is calling, it decides what they may do.',
      },
      metrics: { ttl: '1 h', blast: 'Pods in prod', idle: 0, cloudKeys: 0 },
      scene: audienceScene,
    },
  ],
};
