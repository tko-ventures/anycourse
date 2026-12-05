import { box, zone, panel, link, scene } from '../../../engine/kit.js';

// The cast: a Storefront dev (and, when Pods must be re-created, the ReplicaSet controller)
// on the left; kube-apiserver in the middle as a column of request stages, ending in etcd;
// on the right the policy Namespace (a webhook policy engine), kube-system (CoreDNS) and a
// card. Each step follows one Pod create request down the column: stored, or stopped at
// Validating with a red ✕. A webhook call is a second flow from Validating to the engine.
const dev = () => box(85, 80, 'dev', { icon: 'user', tone: 'slate', sub: 'kubectl apply', h: 48 });
const kcm = (o = {}) => box(98, 215, 'controller-manager', { icon: 'controller', tone: 'blue', sub: 'ReplicaSet controller', w: 186, h: 48, ...o });
const stage = (y, label, icon, tone, sub, o = {}) => box(320, y, label, { icon, tone, sub, w: 216, h: 46, ...o });
const etcd = () => box(320, 455, 'etcd', { icon: 'db', tone: 'violet', sub: 'stored', h: 44 });
const card = (title, lines) => panel(635, 418, title, lines, { w: 310 });

// Assemble a step.
// single: kube-apiserver drawn as one box (step 1) instead of its stages.
// mut / val: second line of the Mutating and Validating stages; valO: extra opts for Validating.
// engine: the webhook policy engine { label, sub, zoneSub, o }; dns: CoreDNS { sub, o }.
// from: 'dev' or 'kcm' sends the request; outcome: 'stored' | 'denied'; hook: 'deny' | 'allow' | 'fail'.
const world = ({ single, mut = 'built-in plugins', val = 'built-in plugins', valO = {}, engine, dns, from = 'dev', outcome = 'stored', hook, card: c }) => {
  const nodes = { dev: dev() };
  if (from === 'kcm') nodes.kcm = kcm();
  const links = {};
  const flows = [];
  if (single) {
    nodes.one = box(320, 200, 'kube-apiserver', { icon: 'controller', tone: 'blue', sub: 'PodSecurity: restricted', w: 190, h: 52 });
    nodes.etcd = etcd();
    links.req = link('dev', 'one', { fromSide: 'r', toSide: 't', label: 'create Pod', tone: 'slate' });
    links.pOne = link('one', 'etcd', { fromSide: 'b', toSide: 't' });
    flows.push({ path: ['req', 'pOne'], kind: 'http', rate: 0.7 });
  } else {
    nodes.api = zone(320, 215, 236, 390, 'kube-apiserver', { tone: 'blue' });
    nodes.auth = stage(80, 'AuthN · RBAC', 'key', 'amber', 'who? allowed?');
    nodes.mut = stage(165, 'Mutating', 'gear', 'blue', mut);
    nodes.schema = stage(250, 'Schema check', 'code', 'slate', 'is it a valid Pod?');
    nodes.val = stage(335, 'Validating', 'shield', 'amber', val, valO);
    nodes.etcd = etcd();
    links.req = link('dev', 'auth', { fromSide: 'r', toSide: 'l', tone: 'slate', toShift: from === 'kcm' ? -10 : 0 });
    if (from === 'kcm') links.ctrl = link('kcm', 'auth', { fromSide: 'r', toSide: 'l', toShift: 10, tone: 'blue' });
    links.p1 = link('auth', 'mut', { fromSide: 'b', toSide: 't' });
    links.p2 = link('mut', 'schema', { fromSide: 'b', toSide: 't' });
    links.p3 = link('schema', 'val', { fromSide: 'b', toSide: 't' });
    links.p4 = link('val', 'etcd', { fromSide: 'b', toSide: 't', ...(outcome === 'denied' ? { style: 'fail' } : {}) });
    const first = from === 'kcm' ? 'ctrl' : 'req';
    flows.push({ path: [first, 'p1', 'p2', 'p3', 'p4'], kind: 'http', rate: 0.6 });
  }
  if (engine) {
    nodes.policy = zone(640, 100, 290, 140, 'policy', { tone: 'slate', sub: engine.zoneSub || 'Namespace' });
    nodes.engine = box(640, 112, engine.label || 'policy engine', { icon: 'shield', tone: 'amber', sub: engine.sub || 'webhook Pods ×2', w: 210, h: 48, ...(engine.o || {}) });
  }
  if (dns) {
    nodes.kubesys = zone(640, 268, 290, 104, 'kube-system', { tone: 'slate' });
    nodes.dns = box(640, 280, 'CoreDNS', { icon: 'globe', tone: 'blue', sub: dns.sub || 'DNS for every Pod', w: 210, h: 46, ...(dns.o || {}) });
  }
  if (hook) {
    links.hook = link('val', 'engine', { fromSide: 'r', toSide: 'l', tone: 'amber', ...(hook === 'fail' ? { style: 'fail' } : {}) });
    flows.push(hook === 'fail'
      ? { path: ['hook'], kind: 'query', rate: 0.8 }
      : { path: ['hook'], kind: 'query', bounce: true, back: hook === 'deny' ? 'denied' : 'ack', rate: 0.6 });
  }
  nodes.card = c;
  return scene(nodes, links, flows);
};

const WEBHOOK = { label: 'policy engine', sub: 'Kyverno or Gatekeeper' };
const DNS_OK = { sub: 'DNS for every Pod' };

const vapLines = (action) => [
  '  matchConstraints: pods CREATE/UPDATE',
  '  validations:',
  '  - expression: object.spec.containers',
  "      .all(c, !c.image.endsWith(':latest'))",
  '    message: image tag :latest is not…',
  `+ binding: validationActions [${action}]`,
];

const denyScene = world({
  val: 'CEL policy, in-process',
  valO: { tone: 'green' },
  outcome: 'denied',
  dns: DNS_OK,
  card: card('kubectl apply (lab, Deny)', [
    '! The pods "web" is invalid: :',
    '! ValidatingAdmissionPolicy',
    "! 'no-latest-tag' with binding",
    "! 'no-latest-tag-prod' denied request:",
    '! image tag :latest is not allowed',
    '# HTTP 422 · webhook deleted',
  ]),
});

const toolsScene = world({
  val: 'CEL policy + 1 webhook',
  valO: { tone: 'green' },
  engine: { label: 'signature webhook', sub: 'Cosign check, images only', zoneSub: 'objectSelector: images' },
  hook: 'allow',
  dns: DNS_OK,
  card: card('Which tool for which check', [
    '+ CEL policy: tags, registries,',
    '+   labels, replica caps, limits',
    '! needs the network: signatures,',
    '!   inventory lookups → webhook',
    '# mutate: MutatingAdmissionPolicy',
    '#   1.35 beta, off · GA in 1.36',
  ]),
});

export default {
  id: 'admission-policy',
  title: 'Admission Webhooks & ValidatingAdmissionPolicy',
  summary: 'Enforce your own rules on every API write: webhooks, the deadlock they can cause, and in-process CEL policies.',
  minutes: 12,
  level: 'advanced',
  metrics: [
    { key: 'blocked', label: 'Bad Pod' },
    { key: 'admMs', label: 'Policy call time', unit: 'ms', better: 'lower' },
    { key: 'outage', label: 'If webhook dies' },
    { key: 'mode', label: 'Policy engine' },
  ],
  legend: [
    ['http', 'Pod create request'],
    ['query', 'AdmissionReview call'],
    ['ack', 'allowed'],
    ['denied', 'denied'],
  ],
  goals: [
    { text: 'The order of a write inside kube-apiserver: authentication, RBAC, mutating admission, schema, validating admission, etcd', step: 2 },
    { text: 'What mutating and validating admission each may do, and why validation runs last', step: 3 },
    { text: 'How a validating webhook enforces a rule, and its defaults: failurePolicy Fail, timeoutSeconds 10', step: 4 },
    { text: 'How a webhook that matches kube-system can freeze the cluster, and how to scope it', step: 6 },
    { text: 'How to write a ValidatingAdmissionPolicy in CEL and roll it out with Warn, Audit, then Deny', step: 8 },
    { text: 'Which checks CEL cannot do, and where webhooks and MutatingAdmissionPolicy still fit', step: 10 },
  ],
  checks: { ignore: ['long-text@step 6'] },
  quiz: [
    {
      q: 'A validating webhook with default settings matches every Namespace. Its two Pods die with their node. What happens to new CoreDNS Pods in <code>kube-system</code>?',
      options: [
        'They start: kube-system is always skipped by webhooks',
        'They are rejected until the webhook is reachable again',
        'They start after timeoutSeconds, when the call gives up',
      ],
      answer: 1,
      why: 'The defaults are <code>failurePolicy: Fail</code> and <code>namespaceSelector: {}</code>, so every Pod create, the webhook’s own replacements included, is rejected while it is down. In the lab every CoreDNS create failed with “no endpoints available”. Nothing skips kube-system unless you exclude it.',
    },
    {
      q: 'Why does Kubernetes run validating admission after mutating admission?',
      options: [
        'So validation judges the object exactly as it will be stored',
        'Because validating checks are slower, so they go last',
        'So a mutation can undo a rejection from a validator',
      ],
      answer: 0,
      why: 'Mutating webhooks and plugins may still change the object. Validators run after all of them, and after schema validation, so the object they approve is the one that reaches etcd.',
    },
    {
      q: 'You want the new <code>no-latest-tag</code> policy live in prod without breaking deploys if it is wrong. Which binding do you apply first?',
      options: [
        '<code>validationActions: [Deny, Warn]</code>, to block and explain',
        '<code>validationActions: [Deny]</code> with <code>failurePolicy: Ignore</code>',
        '<code>validationActions: [Warn, Audit]</code>, then switch to Deny',
      ],
      answer: 2,
      why: 'Warn shows a violation to whoever applied the object and Audit records it in the audit log, while nothing is rejected. <code>failurePolicy</code> only covers errors evaluating the policy, not violations, and the API refuses Deny together with Warn.',
    },
    {
      q: 'The policy checks <code>!c.image.endsWith(\':latest\')</code>. A Pod uses <code>image: nginx</code>. What happens?',
      options: [
        'Denied: the API server writes in :latest before validating',
        'Allowed: no tag means latest, but the string has no :latest',
        'Denied: CEL errors on an image string without a tag',
      ],
      answer: 1,
      why: 'The container runtime treats a missing tag as <code>latest</code>, but nothing rewrites <code>spec.containers[].image</code>, so CEL sees just <code>nginx</code>. In the lab it was admitted. Require a tag instead, for example with <code>matches(\':[^:/@]+$\')</code>.',
    },
    {
      q: 'Security wants every image’s Cosign signature verified against the registry before a Pod is admitted. What enforces that?',
      options: [
        'A ValidatingAdmissionPolicy with a CEL expression',
        'A validating webhook that can reach the registry',
        'PodSecurity admission at the restricted level',
      ],
      answer: 1,
      why: 'CEL sees the request, the object, its Namespace and parameters; it cannot call out to a registry. Signature checks need code with network access, so a webhook (Kyverno, Gatekeeper or your own), scoped tightly.',
    },
  ],
  steps: [
    {
      short: 'Gap',
      chapter: 'setup',
      title: 'PodSecurity is happy, and the Pod is still wrong',
      body: [
        'Harbor Shop’s <code>prod</code> Namespace enforces the PodSecurity <code>restricted</code> level. A Storefront dev applies a Pod that meets it: non-root, all capabilities dropped, no privilege escalation, the default seccomp profile. PodSecurity admits it.',
        'Its image is <code>docker.io/library/nginx:latest</code>: pulled from Docker Hub, not Harbor Shop’s registry, with a tag that can point at a different build tomorrow. It carries no <code>team</code> label, so nobody owns it.',
        'PodSecurity checks how a Pod runs, not where its image comes from or who owns it. Harbor Shop needs rules of its own.',
      ],
      callout: {
        kind: 'insight',
        text: 'Every create, update and delete passes through the same place before it is stored: <code>kube-apiserver</code>. That is where house rules go.',
      },
      metrics: { blocked: { v: 'admitted', tone: 'bad' }, admMs: null, outage: null, mode: 'PodSecurity only' },
      scene: world({
        single: true,
        card: card('Pod web · namespace prod', [
          '  image: docker.io/library/nginx:latest',
          '  labels: {}            # no team',
          '+ runAsNonRoot, drop ALL, seccomp, …',
          '+ PodSecurity restricted: admitted',
          '! unpinned image from Docker Hub',
        ]),
      }),
    },
    {
      short: 'Pipeline',
      chapter: 'technique',
      title: 'A write passes five stages before etcd',
      body: [
        'Inside <code>kube-apiserver</code> a create runs in a fixed order. <b>Authentication</b> finds who sent it; <b>RBAC</b> decides whether they may create Pods in <code>prod</code>. Both came in earlier lessons.',
        'Then <span class="term">admission control</span>: code that inspects each write after authorization and before storage. <b>Mutating admission</b> may edit the object; the API server then checks it against the Pod <b>schema</b>; <b>validating admission</b> may reject it. Only then is it written to <code>etcd</code>.',
        'If any stage says no, the request ends there and nothing is stored.',
      ],
      callout: {
        kind: 'tip',
        text: 'Admission sees writes only: create, update, delete and connect. Reads (<code>get</code>, <code>list</code>, <code>watch</code>) never reach it.',
      },
      changes: [
        '− kube-apiserver as one box',
        '+ kube-apiserver opened up: AuthN · RBAC, Mutating, Schema check, Validating',
        '~ The bad Pod still reaches etcd',
      ],
      metrics: { blocked: { v: 'admitted', tone: 'bad' }, admMs: null, outage: null, mode: 'PodSecurity only' },
      scene: world({
        card: card('One write, in order', [
          '  1 AuthN: who sent this?',
          '  2 RBAC: may they create pods?',
          '  3 Mutating admission: edit it',
          '  4 Schema: is it a valid Pod?',
          '  5 Validating admission: allow?',
          '+ 6 store in etcd',
        ]),
      }),
    },
    {
      short: 'Mut vs val',
      chapter: 'technique',
      title: 'Mutating admission edits; validating admission judges',
      body: [
        'Kubernetes ships admission plugins compiled into the API server. <b>Mutating</b> ones fill things in. On a lab Pod that named no ServiceAccount, the ServiceAccount plugin set <code>serviceAccountName: default</code> and added its token volume. DefaultTolerationSeconds added two 300-second tolerations.',
        '<b>Validating</b> ones only answer yes or no. PodSecurity is one: it judged the Pod after those edits. Validation runs after every mutation and after the schema check, so what it approves is exactly what gets stored.',
        'Both kinds can also be added from outside, as webhooks.',
      ],
      callout: {
        kind: 'insight',
        text: 'Kubernetes docs: a check that must “see the final state of the object” belongs in validating admission. Mutating webhooks can still change what they saw.',
      },
      changes: [
        '~ Mutating: ServiceAccount, DefaultTolerationSeconds',
        '~ Validating: PodSecurity',
      ],
      metrics: { blocked: { v: 'admitted', tone: 'bad' }, admMs: null, outage: null, mode: 'PodSecurity only' },
      scene: world({
        mut: 'ServiceAccount, tolerations',
        val: 'PodSecurity',
        card: card('Pod t after mutation (lab)', [
          '# sent: a name and an image',
          '+ serviceAccountName: default',
          '+ volumes: projected SA token',
          '+ tolerations: not-ready, 300 s',
          '+ tolerations: unreachable, 300 s',
          '> PodSecurity judged this version',
        ]),
      }),
    },
    {
      short: 'Webhook',
      chapter: 'solution',
      title: 'A validating webhook enforces Harbor Shop’s rules',
      body: [
        'The platform team installs a policy engine such as <b>Kyverno</b> or <b>OPA Gatekeeper</b>. Both run as Pods and register as <span class="term">admission webhooks</span>: HTTPS endpoints the API server calls for each matching write. It sends an <code>AdmissionReview</code> and obeys the answer.',
        'A <code>ValidatingWebhookConfiguration</code> says which writes to send: here, Pod creates. The engine rejects <code>:latest</code> tags, other registries and a missing <code>team</code> label. The dev’s Pod is refused.',
        'Each call adds a network round trip and the engine’s own work: about 35 ms in this example (illustrative).',
      ],
      callout: {
        kind: 'warn',
        text: 'Read the defaults the lab API server filled in. Every Namespace matches. A failed or unreachable call rejects the write. A hung call waits up to 10 s (the maximum is 30).',
      },
      changes: [
        '+ policy Namespace: policy engine, 2 webhook Pods',
        '+ ValidatingWebhookConfiguration harbor-policy',
        '+ Validating → engine: AdmissionReview',
        '~ The bad Pod: admitted → denied',
      ],
      metrics: { blocked: { v: 'blocked', tone: 'good' }, admMs: 35, outage: { v: 'Pods rejected', tone: 'warn' }, mode: 'webhook' },
      scene: world({
        mut: 'ServiceAccount, tolerations',
        val: 'PodSecurity + webhook',
        engine: { ...WEBHOOK, zoneSub: '2 webhook Pods' },
        hook: 'deny',
        outcome: 'denied',
        card: card('ValidatingWebhookConfiguration', [
          '  rules: [pods, CREATE]',
          '  service: policy/policy-webhook',
          '# defaults the server filled in:',
          '! failurePolicy: Fail',
          '  timeoutSeconds: 10',
          '! namespaceSelector: {}    # all',
        ]),
      }),
    },
    {
      short: 'Deadlock',
      chapter: 'problem',
      title: 'The webhook dies and nothing can start, including the webhook',
      body: [
        'The node running both engine Pods fails. Their ReplicaSet asks for replacements, but creating a Pod needs the webhook, which has no Pods. With <code>failurePolicy: Fail</code> the API server rejects the create.',
        'The selector matches <code>kube-system</code> too. When a CoreDNS Pod is lost, its replacement is rejected the same way. One by one, anything that needs a new Pod stops, and the engine can never come back by itself.',
      ],
      callout: {
        kind: 'warn',
        text: 'Lab: with the webhook’s Service empty, deleting the CoreDNS Pod left kube-system with none; every create returned HTTP 500. Writes to the <code>ValidatingWebhookConfiguration</code> itself still worked, so an admin could fix it.',
      },
      changes: [
        '− Engine Pods (node lost)',
        '+ kube-system: CoreDNS, down',
        '+ ReplicaSet controller re-creating Pods',
        '~ AdmissionReview call fails → every Pod create rejected',
        '~ Bad Pod → all Pods, Policy engine → webhook (down), If webhook dies → cluster frozen',
      ],
      metrics: { blocked: { v: 'all Pods', tone: 'bad' }, admMs: null, outage: { v: 'cluster frozen', tone: 'bad' }, mode: 'webhook (down)' },
      scene: world({
        mut: 'ServiceAccount, tolerations',
        val: 'PodSecurity + webhook',
        valO: { state: 'hot' },
        engine: { label: 'policy engine', sub: 'no Pods running', zoneSub: '0 of 2 Pods', o: { state: 'down' } },
        dns: { sub: 'no Pods running', o: { state: 'down' } },
        from: 'kcm',
        hook: 'fail',
        outcome: 'denied',
        card: card('kube-system events (lab)', [
          '! Error creating: Internal error',
          '! occurred: failed calling webhook',
          '! "pods.policy.harbor.shop": …',
          '! no endpoints available for',
          '! service "policy-webhook"',
        ]),
      }),
    },
    {
      short: 'Scope it',
      chapter: 'solution',
      title: 'Exclude kube-system and choose the failure policy on purpose',
      body: [
        'The admin adds a <code>namespaceSelector</code> that skips <code>kube-system</code> and the engine’s own <code>policy</code> Namespace. In the lab CoreDNS came back within seconds. The engine’s Pods can now always restart.',
        '<table><tr><th><code>failurePolicy</code></th><th>webhook down</th></tr><tr><td><code>Fail</code> (default)</td><td>matching writes rejected: safe, but an outage</td></tr><tr><td><code>Ignore</code></td><td>writes admitted unchecked: available, but bad Pods slip in</td></tr></table>',
        'Harbor Shop keeps <code>Fail</code> for prod, with two engine Pods on different nodes.',
      ],
      callout: {
        kind: 'tip',
        text: 'Lab: with <code>Ignore</code> and the webhook still down, a Pod was created in 0.07 s. Kubernetes docs also advise keeping webhooks off <code>kube-system</code> and off their own Namespace.',
      },
      changes: [
        '+ namespaceSelector: NotIn [kube-system, policy]',
        '+ Engine Pods and CoreDNS running again',
        '− ReplicaSet controller requests',
        '~ The bad Pod in prod: denied',
        '~ If webhook dies: app Pods only; Policy engine: webhook',
      ],
      metrics: { blocked: { v: 'blocked', tone: 'good' }, admMs: 35, outage: { v: 'app Pods only', tone: 'warn' }, mode: 'webhook' },
      scene: world({
        mut: 'ServiceAccount, tolerations',
        val: 'PodSecurity + webhook',
        engine: { ...WEBHOOK, zoneSub: 'skipped by webhook' },
        dns: { sub: 'skipped by webhook', o: { tone: 'green' } },
        hook: 'deny',
        outcome: 'denied',
        card: card('webhooks[0], patched', [
          '  namespaceSelector:',
          '    matchExpressions:',
          '    - key: kubernetes.io/metadata.name',
          '      operator: NotIn',
          '      values: [kube-system, policy]',
          '  failurePolicy: Fail   # or Ignore',
        ]),
      }),
    },
    {
      short: 'VAP',
      chapter: 'solution',
      title: 'The same rule in CEL, inside the API server',
      body: [
        'A <span class="term">ValidatingAdmissionPolicy</span> (<code>admissionregistration.k8s.io/v1</code>, stable since 1.30) holds rules written in <span class="term">CEL</span>, the Common Expression Language: small expressions over the request and the object. They run inside <code>kube-apiserver</code>: no Pod, no Service, no certificate.',
        'A <span class="term">ValidatingAdmissionPolicyBinding</span> applies a policy to some Namespaces and says what a violation does: <code>Deny</code>, <code>Warn</code> or <code>Audit</code>. Harbor Shop binds <code>no-latest-tag</code> to <code>prod</code> with <code>[Warn, Audit]</code>. The webhook still enforces meanwhile.',
      ],
      callout: {
        kind: 'tip',
        text: 'Lab: kubectl printed “Warning: Validation failed for ValidatingAdmissionPolicy \'no-latest-tag\' … image tag :latest is not allowed”. Audit adds it to the request’s audit event. The API refused <code>[Deny, Warn]</code> together.',
      },
      changes: [
        '+ ValidatingAdmissionPolicy no-latest-tag',
        '+ Binding no-latest-tag-prod: [Warn, Audit]',
        '~ Validating: CEL (warn) + webhook',
        '~ Policy engine: webhook → webhook + CEL',
      ],
      metrics: { blocked: { v: 'blocked', tone: 'good' }, admMs: 35, outage: { v: 'app Pods only', tone: 'warn' }, mode: 'webhook + CEL' },
      scene: world({
        mut: 'ServiceAccount, tolerations',
        val: 'CEL (warn) + webhook',
        engine: { ...WEBHOOK, zoneSub: 'skipped by webhook' },
        dns: DNS_OK,
        hook: 'deny',
        outcome: 'denied',
        card: card('ValidatingAdmissionPolicy', vapLines('Warn, Audit')),
      }),
    },
    {
      short: 'Deny',
      chapter: 'solution',
      title: 'Switch to Deny and delete the webhook',
      body: [
        'A week of warnings shows no false positives, so the binding becomes <code>[Deny]</code> and the webhook’s rule is retired. The dev’s Pod is rejected with HTTP 422 and the message the policy wrote.',
        'Nothing leaves the API server any more. In the lab, the API server’s own metrics put a CEL check at about 0.02 ms on average. Before, every write waited for a network call.',
        'There is no Pod to crash, so the deadlock from the previous steps cannot happen.',
      ],
      callout: {
        kind: 'insight',
        text: 'Kubernetes docs recommend CEL-based admission “when possible”, and ValidatingAdmissionPolicies as a way to avoid webhook dependency loops.',
      },
      changes: [
        '~ Binding: [Warn, Audit] → [Deny]',
        '− policy engine and its ValidatingWebhookConfiguration',
        '~ Policy call time 35 → 0.02 ms',
        '~ If webhook dies: no webhook',
      ],
      metrics: { blocked: { v: 'blocked', tone: 'good' }, admMs: { v: 0.02, tone: 'good' }, outage: { v: 'no webhook', tone: 'good' }, mode: 'CEL policy' },
      scene: denyScene,
    },
    {
      short: 'No tag',
      chapter: 'technique',
      title: 'Write CEL that <code>image: nginx</code> cannot walk past',
      body: [
        'A dev writes <code>image: nginx</code>. With no tag the runtime pulls <code>latest</code>, but nothing rewrites the field. CEL sees just <code>nginx</code>, and the lab admitted it.',
        'So the team tightens the policy: images must start with <code>registry.harbor.shop/</code>, must carry a tag other than <code>latest</code>, and Pods must carry a <code>team</code> label. Each rule has its own <code>message</code>.',
        'Guard optional fields with <code>has()</code>. Without it, a Pod with no labels hit an error, “no such key: labels”. <code>failurePolicy: Fail</code> denied it, with a confusing message.',
      ],
      callout: {
        kind: 'tip',
        text: 'A policy on Pods also catches Pods a Deployment creates. In the lab, the ReplicaSet logged each rejection as a FailedCreate event.',
      },
      changes: [
        '+ Rules: registry prefix, pinned tag, team label',
        '~ Request image nginx (no tag): admitted → denied',
      ],
      metrics: { blocked: { v: 'blocked', tone: 'good' }, admMs: { v: 0.02, tone: 'good' }, outage: { v: 'no webhook', tone: 'good' }, mode: 'CEL policy' },
      scene: world({
        mut: 'ServiceAccount, tolerations',
        val: 'CEL policy, in-process',
        valO: { tone: 'green' },
        outcome: 'denied',
        dns: DNS_OK,
        card: card('harbor-images: the fix', [
          '! image: nginx   # no tag = latest',
          "+ c.image.startsWith(",
          "+   'registry.harbor.shop/')",
          "+ c.image.matches(':[^:/@]+$') &&",
          "+   !c.image.endsWith(':latest')",
          "+ has(object.metadata.labels) && …",
        ]),
      }),
    },
    {
      short: 'Limits',
      chapter: 'tradeoff',
      title: 'CEL cannot leave the API server, so some checks stay webhooks',
      body: [
        'CEL sees the request, the object, the old object, its Namespace and optional parameter objects, and can ask the authorizer. It cannot call a registry or a database, so verifying a <b>Cosign</b> image signature or checking an internal inventory still needs a webhook.',
        'Harbor Shop keeps one, scoped to images and failing closed, and leaves every other rule in CEL.',
        'Mutation is the other gap. <code>MutatingAdmissionPolicy</code> brings CEL to mutating admission, but in 1.35 it is beta (<code>v1beta1</code>) and off unless a feature gate and runtime config enable it. It became stable in 1.36; until then, mutations stay with webhooks.',
      ],
      callout: {
        kind: 'insight',
        text: 'In the lab’s 1.35 API server, <code>admissionregistration.k8s.io</code> served only <code>v1</code>: webhook configurations and validating policies, no mutating policies.',
      },
      changes: [
        '+ signature webhook (images only)',
        '~ Request: signed, pinned image → stored',
        '~ Policy call time 0.02 → 35 ms (illustrative) for image writes',
      ],
      metrics: { blocked: { v: 'blocked', tone: 'good' }, admMs: { v: 35, tone: 'warn' }, outage: { v: 'images only', tone: 'warn' }, mode: 'CEL + 1 webhook' },
      scene: toolsScene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'What admission control gives you',
      body: [
        `<ul class="takeaways">
          <li>Every write passes authentication, RBAC, mutating admission, the schema check and validating admission before <code>etcd</code>. Any stage can stop it.</li>
          <li>Mutating admission edits objects; validating admission judges the final version. Both exist as built-in plugins and as webhooks.</li>
          <li>Webhooks default to <code>failurePolicy: Fail</code>, <code>timeoutSeconds: 10</code> and every Namespace. Exclude <code>kube-system</code> and the webhook’s own Namespace, or a dead webhook freezes the cluster.</li>
          <li>A <b>ValidatingAdmissionPolicy</b> runs CEL inside the API server: no Pods, no network hop. Roll it out with <code>Warn</code> and <code>Audit</code>, then <code>Deny</code>.</li>
          <li>Write CEL that cannot be dodged: no tag means <code>latest</code>, and guard optional fields with <code>has()</code>.</li>
          <li>Keep webhooks for checks that need the network, and for mutation until <code>MutatingAdmissionPolicy</code> is stable in your version.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>How the Scheduler Picks a Node</b>. The Pod is admitted and stored; now something must decide where it runs.',
      },
      metrics: { blocked: { v: 'blocked', tone: 'good' }, admMs: { v: 35, tone: 'warn' }, outage: { v: 'images only', tone: 'warn' }, mode: 'CEL + 1 webhook' },
      scene: toolsScene,
    },
  ],
};
