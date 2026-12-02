import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Git/CI on the left, Artifact Registry in the center, Cloud Deploy & runtime targets on the right.
const laptop = (x = 94, y = 180, o = {}) => box(x, y, 'Laptop Build', { icon: 'code', tone: 'slate', sub: 'docker push :latest', ...o });
const registry = (x = 392, y = 180, o = {}) => box(x, y, 'Artifact Registry', { icon: 'registry', tone: 'teal', sub: 'artifactregistry.googleapis.com', ...o });
const prodRun = (x = 682, y = 180, o = {}) => box(x, y, 'Prod Cloud Run', { icon: 'service', tone: 'blue', sub: 'checkout service', ...o });

export default {
  id: 'cicd-deploy',
  title: 'Cloud Build, Artifact Registry & Cloud Deploy',
  summary: 'Build keyless images in Cloud Build, lock SHA256 digests in Artifact Registry, and promote via Cloud Deploy.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'stage', label: 'Release stage' },
    { key: 'canary', label: 'Prod canary', unit: '%', better: 'higher' },
    { key: 'vulns', label: 'Crit vulns', better: 'lower' },
    { key: 'artifact', label: 'Artifact' },
  ],
  legend: [
    ['http', 'build / deploy API'],
    ['token', 'IAM / digest lock'],
    ['ack', 'verified / live'],
    ['denied', 'drift / unverified'],
    ['fail', 'CVE / rollback'],
  ],
  goals: [
    { text: 'Why mutable latest tags from laptops cause production drift', step: 2 },
    { text: 'How Cloud Build builds images without laptop Docker secrets', step: 3 },
    { text: 'How Artifact Registry pins immutable SHA256 digests and scans CVEs', step: 5 },
    { text: 'How Cloud Deploy promotes immutable releases across targets', step: 6 },
    { text: 'How canary rollouts and instant rollback keep releases safe', step: 8 },
  ],
  quiz: [
    {
      q: 'Half of Nimbus Shop’s autoscaled Cloud Run instances suddenly run experimental code while the rest run yesterday’s build, even though no rollout ran. Why?',
      options: [
        'Cloud Run randomly switches traffic between two unrelated GCP projects',
        'Both builds shared a mutable :latest tag overwritten from a laptop',
        'Artifact Registry automatically recompiles container images every hour',
      ],
      answer: 1,
      why: 'Mutable tags like <code>:latest</code> overwrite what the tag points to without changing the deployment spec, so new instances pull different bytes. Pinning an immutable <code>@sha256</code> digest guarantees identical images.',
    },
    {
      q: 'Which IAM role split gives Nimbus Shop’s CI pipeline push access to Artifact Registry while keeping production Cloud Run least-privileged?',
      options: [
        'Grant writer to Cloud Build and reader to Cloud Run service accounts',
        'Grant roles/editor to both Cloud Build and Cloud Run at the project',
        'Grant writer to Cloud Run and allow laptops to hold static registry keys',
      ],
      answer: 0,
      why: 'Granting <code>roles/artifactregistry.writer</code> only to the Cloud Build service account and <code>roles/artifactregistry.reader</code> to Cloud Run prevents runtime workloads from pushing unvetted images.',
    },
    {
      q: 'Why does Cloud Deploy promote one release across <code>dev</code>, <code>staging</code>, and <code>prod</code> instead of calling <code>docker build</code> fresh in each environment?',
      options: [
        'Cloud Build refuses to run container builds more than once per week',
        'Staging environments cannot access Artifact Registry over Google APIs',
        'Promoting one immutable digest guarantees prod runs the exact tested bytes',
      ],
      answer: 2,
      why: 'Rebuilding per environment can pull newer base layers or broken dependencies. Cloud Deploy binds one release to one scanned <code>@sha256</code> digest across every target.',
    },
    {
      q: 'At 25% canary traffic in production, Checkout error rates spike on the new release. What is the fastest safe recovery in Cloud Deploy?',
      options: [
        'Edit source code locally and push a fresh :latest image from a laptop',
        'Trigger a Cloud Deploy rollback to shift traffic back to the prior digest',
        'Delete the Artifact Registry repository so Cloud Run stops scaling up',
      ],
      answer: 1,
      why: 'Because older releases and their <code>@sha256</code> digests stay intact in Artifact Registry, Cloud Deploy rolls traffic back to the last verified release in seconds without rebuilding.',
    },
  ],
  steps: [
    {
      short: 'Laptop tag',
      chapter: 'setup',
      title: 'Manual laptop builds push mutable tags to production',
      body: [
        'Early on, engineers build Checkout container images on laptops and push <code>checkout:latest</code> straight to production Cloud Run.',
        'Shipping with a <span class="term">mutable tag</span> like <code>:latest</code> means the tag name stays fixed while anyone can overwrite what image bytes sit behind it.',
      ],
      callout: { kind: 'tip', text: 'A container tag is just a mutable pointer, not a cryptographic proof of which code was built.' },
      metrics: { stage: 'manual dev', canary: 100, vulns: 'unknown', artifact: ':latest tag' },
      scene: scene(
        {
          laptop: laptop(94, 180),
          reg: registry(392, 180, { tags: [tag('tag :latest', 'amber')] }),
          prod: prodRun(682, 180, { sub: 'pulls :latest' }),
          notePanel: panel(400, 412, 'Mutable :latest tag workflow', [
            '> 1. laptop runs docker build -t checkout:latest',
            '> 2. pushes straight to registry -> overwrites :latest',
            '# nobody knows which Git commit is running in prod',
          ], { w: 510 }),
        },
        {
          l2r: link('laptop', 'reg', { label: 'push :latest' }),
          r2p: link('reg', 'prod', { label: 'pull :latest' }),
        },
        [
          { path: ['l2r', 'r2p'], kind: 'http', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Prod drift',
      chapter: 'problem',
      title: 'Mutable tags and laptop builds cause silent prod drift',
      body: [
        'Friday afternoon, a developer pushes a local debug build to <code>checkout:latest</code> from a laptop holding unpinned dependencies and local secrets.',
        'Traffic spikes and Cloud Run boots fresh instances, pulling the overwritten tag. That triggers <span class="term">configuration drift</span>: half the fleet runs yesterday’s code while new replicas run an untested laptop image.',
      ],
      callout: { kind: 'warn', text: 'When instances pull mutable tags during autoscale events, fleets diverge silently without any deploy audit trail.' },
      changes: [
        '+ Prod Replica B and Why mutable tags break prod panel',
        '− Prod Cloud Run and Mutable :latest tag workflow panel hidden',
        '~ Laptop Build leaks local build into :latest',
        '~ Release stage manual dev → broken prod · Artifact :latest tag → drifted!',
      ],
      metrics: { stage: 'broken prod', canary: { v: 100, tone: 'bad' }, vulns: { v: 'unknown', tone: 'bad' }, artifact: { v: 'drifted!', tone: 'bad' } },
      scene: scene(
        {
          laptop: laptop(94, 180, { tone: 'red', sub: 'stale local deps', tags: [tag('dirty build', 'red')] }),
          reg: registry(392, 180, { tone: 'red', sub: ':latest overwritten!' }),
          repA: box(682, 114, 'Prod Replica A', { icon: 'service', tone: 'blue', sub: 'yesterday code', tags: [tag('old bytes', 'green')] }),
          repB: box(682, 246, 'Prod Replica B', { icon: 'service', tone: 'red', state: 'hot', sub: 'new :latest pull', tags: [tag('drifted!', 'red')] }),
          driftPanel: panel(400, 412, 'Why mutable tags break prod', [
            '! same tag :latest now serves two different images',
            '! laptop secrets or local packages leak into CI/prod',
          ], { w: 510 }),
        },
        {
          l2r: link('laptop', 'reg', { tone: 'red', label: 'overwrite' }),
          r2a: link('reg', 'repA', { fromSide: 'r', toSide: 'l', fromShift: -12, mid: 0.4, style: 'dashed', label: 'cached' }),
          r2b: link('reg', 'repB', { fromSide: 'r', toSide: 'l', fromShift: 12, mid: 0.4, tone: 'red', label: 'autoscale pull' }),
        },
        [
          { path: ['l2r', 'r2b'], kind: 'denied', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Cloud Build',
      chapter: 'solution',
      title: 'Cloud Build builds images cleanly without laptop secrets',
      body: [
        'Replace local builds with <span class="term">Cloud Build</span> (<code>cloudbuild.googleapis.com</code>), Google Cloud’s serverless CI engine triggered directly by Git commits.',
        'Builds run in clean ephemeral GCP workers under a dedicated service account holding <code>roles/cloudbuild.builds.builder</code>, removing Docker-on-laptop secrets and drift.',
      ],
      callout: { kind: 'insight', text: 'Cloud Build runs each step inside isolated containers so every build starts from a reproducible clean workspace.' },
      changes: [
        '+ Git Commit, Cloud Build zone, Build Worker and Serverless CI build panel',
        '− Laptop Build, Prod Replica A, Prod Replica B and Why mutable tags break prod panel hidden',
        '~ Release stage broken prod → CI build · Prod canary 100 → 0 · Vulns unknown → unscanned · Artifact drifted! → clean CI',
      ],
      metrics: { stage: 'CI build', canary: 0, vulns: 'unscanned', artifact: 'clean CI' },
      scene: scene(
        {
          git: box(88, 180, 'Git Commit', { icon: 'code', tone: 'slate', sub: 'main @ a41e' }),
          cbZone: zone(364, 180, 296, 212, 'Cloud Build', { tone: 'blue', sub: 'cloudbuild.googleapis.com' }),
          builder: box(364, 182, 'Build Worker', { icon: 'gear', tone: 'blue', sub: 'roles/cloudbuild.builds.builder', tags: [tag('ephemeral', 'green')] }),
          reg: registry(676, 180, { sub: 'europe-west1 repo' }),
          cbPanel: panel(400, 412, 'Serverless CI build', [
            '+ trigger : git push -> cloudbuild.yaml',
            '+ auth    : attached SA (zero laptop secrets)',
            '> pushes built image cleanly to Artifact Registry',
          ], { w: 500 }),
        },
        {
          g2b: link('git', 'builder', { label: 'trigger' }),
          b2r: link('builder', 'reg', { tone: 'teal', label: 'push image' }),
        },
        [
          { path: ['g2b'], kind: 'http', rate: 0.7 },
          { path: ['b2r'], kind: 'token', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Registry',
      chapter: 'technique',
      title: 'Artifact Registry separates CI writers from runtime readers',
      body: [
        'Store container images and packages inside <span class="term">Artifact Registry</span> (<code>artifactregistry.googleapis.com</code>), Google Cloud’s regional private artifact store.',
        'Separate IAM roles strictly: Cloud Build receives <code>roles/artifactregistry.writer</code> to push images, while Cloud Run receives only <code>roles/artifactregistry.reader</code> to pull.',
      ],
      callout: { kind: 'tip', text: 'Place your Artifact Registry repository in the same region as Cloud Run or GKE for fast pulls and zero cross-region egress.' },
      changes: [
        '+ Cloud Build SA, IAM Check, Runtime Pull SA and Scoped registry IAM panel',
        '− Git Commit, Cloud Build zone, Build Worker and Serverless CI build panel hidden',
        '~ Release stage CI build → IAM scoped · Artifact clean CI → IAM scoped',
      ],
      metrics: { stage: 'IAM scoped', canary: 0, vulns: 'unscanned', artifact: 'IAM scoped' },
      scene: scene(
        {
          cbSa: box(114, 114, 'Cloud Build SA', { icon: 'gear', tone: 'blue', sub: 'artifactregistry.writer' }),
          runSa: box(114, 246, 'Runtime Pull SA', { icon: 'service', tone: 'orange', sub: 'artifactregistry.reader' }),
          iam: box(382, 180, 'IAM Check', { icon: 'shield', tone: 'amber', sub: 'per-repo policy' }),
          reg: registry(672, 180, { sub: 'europe-west1-docker.pkg.dev', tags: [tag('least privilege', 'green')] }),
          iamPanel: panel(400, 412, 'Scoped registry IAM', [
            '+ CI SA      : roles/artifactregistry.writer (push + read)',
            '+ Runtime SA : roles/artifactregistry.reader (pull only)',
            '! Runtime SA push attempt -> 403 denied',
          ], { w: 540 }),
        },
        {
          w1: link('cbSa', 'iam', { fromSide: 'r', toSide: 'l', toShift: -10, tone: 'blue', label: 'push' }),
          r1: link('runSa', 'iam', { fromSide: 'r', toSide: 'l', toShift: 10, tone: 'orange', label: 'pull' }),
          okW: link('iam', 'reg', { fromSide: 'r', toSide: 'l', fromShift: -12, toShift: -12, tone: 'green', label: 'allow push' }),
          okR: link('iam', 'reg', { fromSide: 'r', toSide: 'l', fromShift: 12, toShift: 12, tone: 'teal', label: 'allow pull' }),
        },
        [
          { path: ['w1', 'okW'], kind: 'token', rate: 0.7 },
          { path: ['r1', 'okR'], kind: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'SHA + scan',
      chapter: 'technique',
      title: 'Pin immutable SHA256 digests and scan OS vulnerabilities',
      body: [
        'Artifact Registry assigns every pushed image an <span class="term">immutable digest</span> (<code>@sha256:9f2a…</code>), a content hash whose bytes can never be overwritten.',
        'Turn on automated <span class="term">vulnerability scanning</span> to inspect OS packages on upload. Here the scanner flags 1 critical OpenSSL CVE and blocks release.',
      ],
      callout: { kind: 'warn', text: 'Scanning inside Artifact Registry catches known CVEs before a vulnerable image ever reaches staging or prod.' },
      changes: [
        '+ Artifact Registry zone, Image Digest, CVE Scanner, Deploy Gate and Digest pinning & CVE scan panel',
        '− Cloud Build SA, IAM Check, Runtime Pull SA, Artifact Registry box and Scoped registry IAM panel hidden',
        '~ Release stage IAM scoped → CVE blocked · Crit vulns unscanned → 1 crit! · Artifact IAM scoped → @sha256:9f2a',
      ],
      metrics: { stage: 'CVE blocked', canary: 0, vulns: { v: '1 crit!', tone: 'bad' }, artifact: '@sha256:9f2a' },
      scene: scene(
        {
          arZone: zone(278, 180, 488, 224, 'Artifact Registry (europe-west1)', { tone: 'teal', sub: 'artifactregistry.googleapis.com' }),
          digest: box(160, 178, 'Image Digest', { icon: 'lock', tone: 'teal', sub: '@sha256:9f2a', tags: [tag('immutable hash', 'green')] }),
          scanner: box(392, 178, 'CVE Scanner', { icon: 'search', tone: 'pink', sub: 'OS pkg audit', tags: [tag('1 critical CVE!', 'red')] }),
          gate: box(682, 180, 'Deploy Gate', { icon: 'shield', tone: 'red', state: 'down', sub: 'blocked by CVE' }),
          scanPanel: panel(400, 412, 'Digest pinning & CVE scan', [
            '+ ref : europe-west1-docker.pkg.dev/nimbus/shop/checkout@sha256:9f2a',
            '! CVE-2026-XXXX (CRITICAL) in libssl -> block deploy',
          ], { w: 580 }),
        },
        {
          d2s: link('digest', 'scanner', { tone: 'pink', label: 'scan' }),
          s2g: link('scanner', 'gate', { style: 'fail', label: 'CVE fail' }),
        },
        [
          { path: ['d2s'], kind: 'token', rate: 0.7 },
          { path: ['s2g'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'CloudDeploy',
      chapter: 'solution',
      title: 'Cloud Deploy promotes immutable releases across targets',
      body: [
        'After rebuilding with a patched base layer (<code>0</code> critical CVEs, <code>@sha256:4c18</code>), hand the artifact to <span class="term">Cloud Deploy</span> (<code>clouddeploy.googleapis.com</code>).',
        'Managed via <code>roles/clouddeploy.releaser</code>, a <span class="term">delivery pipeline</span> renders manifests once into a release and promotes that exact digest across <code>dev</code>, <code>staging</code>, and <code>prod</code>.',
      ],
      callout: { kind: 'insight', text: 'Cloud Deploy never rebuilds images between stages: promotion moves one verified release across environment targets.' },
      changes: [
        '+ Cloud Deploy, Dev Target, Staging Target, Prod Target and Staged release promotion panel',
        '− Artifact Registry zone, Image Digest, CVE Scanner, Deploy Gate and Digest pinning & CVE scan panel hidden',
        '~ Release stage CVE blocked → dev -> stage · Crit vulns 1 crit! → 0 · Artifact @sha256:9f2a → @sha256:4c18',
      ],
      metrics: { stage: 'dev -> stage', canary: 0, vulns: { v: 0, tone: 'good' }, artifact: '@sha256:4c18' },
      scene: scene(
        {
          cd: box(120, 114, 'Cloud Deploy', { icon: 'layers', tone: 'blue', sub: 'clouddeploy.googleapis.com' }),
          dev: box(412, 114, 'Dev Target', { icon: 'service', tone: 'green', sub: 'smoke ok', tags: [tag('passed', 'green')] }),
          stg: box(678, 114, 'Staging Target', { icon: 'service', tone: 'teal', sub: 'load test ok', tags: [tag('promoted', 'green')] }),
          prd: box(678, 256, 'Prod Target', { icon: 'service', tone: 'slate', state: 'dim', sub: 'awaiting approve' }),
          cdPanel: panel(400, 412, 'Staged release promotion', [
            '+ role    : roles/clouddeploy.releaser',
            '+ release : rel-042 -> pinned @sha256:4c18 across targets',
            '# prod target pauses for verify & approval before rollout',
          ], { w: 560 }),
        },
        {
          c2d: link('cd', 'dev', { tone: 'green', label: 'rollout' }),
          d2s: link('dev', 'stg', { tone: 'teal', label: 'promote' }),
          s2p: link('stg', 'prd', { fromSide: 'b', toSide: 't', style: 'dashed', label: 'gated' }),
        },
        [
          { path: ['c2d', 'd2s'], kind: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Canary 25%',
      chapter: 'technique',
      title: 'Canary rollouts shift production traffic by percentage',
      body: [
        'Instead of flipping 100% of production at once, Cloud Deploy starts a <span class="term">canary rollout</span> on <code>prod</code>.',
        'It shifts 25% of live shoppers to the new <code>@sha256:4c18</code> revision while 75% remain on proven <code>@sha256:1b03</code>, verifying health metrics before advancing.',
      ],
      callout: { kind: 'tip', text: 'Canary phases limit blast radius to a slice of requests and run automated verify jobs before full rollout.' },
      changes: [
        '+ Traffic Split, Stable Prod, Canary Prod, Verify Check and Canary phase (25% / 75%) panel',
        '− Cloud Deploy, Dev Target, Staging Target, Prod Target and Staged release promotion panel hidden',
        '~ Release stage dev -> stage → prod canary · Prod canary 0 → 25%',
      ],
      metrics: { stage: 'prod canary', canary: { v: 25, tone: 'good' }, vulns: 0, artifact: '@sha256:4c18' },
      scene: scene(
        {
          alb: box(96, 180, 'Traffic Split', { icon: 'globe', tone: 'blue', sub: '75% / 25% split' }),
          stable: box(382, 114, 'Stable Prod', { icon: 'service', tone: 'green', sub: '@sha256:1b03 (75%)', tags: [tag('proven', 'green')] }),
          canary: box(382, 246, 'Canary Prod', { icon: 'service', tone: 'blue', sub: '@sha256:4c18 (25%)', tags: [tag('verifying', 'amber')] }),
          verify: box(678, 180, 'Verify Check', { icon: 'shield', tone: 'amber', sub: 'Cloud Deploy job' }),
          canPanel: panel(400, 412, 'Canary phase (25% / 75%)', [
            '+ phase 1 : route 25% traffic to @sha256:4c18',
            '> check   : verify error rate & p99 before 100% promote',
          ], { w: 520 }),
        },
        {
          a2s: link('alb', 'stable', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.4, tone: 'green', label: '75%', labelAt: 0.72 }),
          a2c: link('alb', 'canary', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.4, tone: 'blue', label: '25%', labelAt: 0.72 }),
          c2v: link('canary', 'verify', { fromSide: 'r', toSide: 'l', mid: 0.5, tone: 'amber', label: 'probe' }),
        },
        [
          { path: ['a2s'], kind: 'ack', rate: 1.2 },
          { path: ['a2c', 'c2v'], kind: 'http', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Rollback',
      chapter: 'problem',
      title: 'A failing canary triggers instant Cloud Deploy rollback',
      body: [
        'During the 25% canary window, a subtle edge-case bug causes Checkout to return 500 errors on <code>@sha256:4c18</code>.',
        'Cloud Deploy executes an instant <span class="term">rollback</span>, reverting production traffic to the previous healthy release (<code>@sha256:1b03</code>) without waiting for a rebuild.',
      ],
      callout: { kind: 'insight', text: 'Immutable releases let Cloud Deploy restore the prior known-good digest in seconds instead of running a slow emergency CI build.' },
      changes: [
        '+ Instant rollback recovery panel',
        '− Canary phase (25% / 75%) panel hidden',
        '~ Canary Prod fails verification and drains to 0%',
        '~ Release stage prod canary → rolled back · Prod canary 25 → 0% · Artifact @sha256:4c18 → @sha256:1b03',
      ],
      metrics: { stage: 'rolled back', canary: { v: 0, tone: 'warn' }, vulns: 0, artifact: '@sha256:1b03' },
      scene: scene(
        {
          alb: box(96, 180, 'Traffic Split', { icon: 'globe', tone: 'blue', sub: '100% back to stable' }),
          stable: box(382, 114, 'Stable Prod', { icon: 'service', tone: 'green', sub: '@sha256:1b03 (100%)', tags: [tag('restored', 'green')] }),
          canary: box(382, 246, 'Canary Prod', { icon: 'service', tone: 'red', state: 'down', sub: '500 errors on 25%', tags: [tag('0% drained', 'red')] }),
          verify: box(678, 180, 'Verify Check', { icon: 'alert', tone: 'red', sub: 'rollback triggered' }),
          rbPanel: panel(400, 412, 'Instant rollback recovery', [
            '! canary failed health verify -> trigger rollback',
            '+ 100% traffic returns to immutable @sha256:1b03 immediately',
          ], { w: 540 }),
        },
        {
          a2s: link('alb', 'stable', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.4, tone: 'green', label: '100%', labelAt: 0.72 }),
          a2c: link('alb', 'canary', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.4, style: 'fail', label: '0% cut', labelAt: 0.72 }),
          c2v: link('canary', 'verify', { fromSide: 'r', toSide: 'l', mid: 0.5, style: 'fail', label: '500 fail' }),
        },
        [
          { path: ['a2s'], kind: 'ack', rate: 1.4 },
          { path: ['a2c'], kind: 'fail', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Full chain',
      chapter: 'technique',
      title: 'Keyless CI/CD pins one digest from commit to verified prod',
      body: [
        'Nimbus Shop fixes the bug, passes scanning (<code>0</code> CVEs), and promotes <code>@sha256:8e70</code> through <code>dev</code>, <code>staging</code>, and 100% <code>prod</code>.',
        'Notice the clean <span class="term">supply chain boundary</span>: Cloud Build writes signed digests, and Artifact Registry scans and stores them. Cloud Deploy then promotes that single artifact end to end.',
      ],
      callout: { kind: 'tip', text: 'Never rebuild containers per environment; build once in Cloud Build, scan in Artifact Registry, and promote via Cloud Deploy.' },
      changes: [
        '+ Cloud Build, Artifact Registry, Cloud Deploy, Prod 100% and Keyless GCP CI/CD pipeline panel',
        '− Traffic Split, Stable Prod, Canary Prod, Verify Check and Instant rollback recovery panel hidden',
        '~ Release stage rolled back → prod 100% · Prod canary 0 → 100% · Artifact @sha256:1b03 → @sha256:8e70',
      ],
      metrics: { stage: 'prod 100%', canary: { v: 100, tone: 'good' }, vulns: { v: 0, tone: 'good' }, artifact: '@sha256:8e70' },
      scene: scene(
        {
          cb: box(104, 114, 'Cloud Build', { icon: 'gear', tone: 'blue', sub: 'builds.builder' }),
          ar: box(404, 114, 'Artifact Registry', { icon: 'registry', tone: 'teal', sub: '@sha256:8e70 · 0 CVE', tags: [tag('writer -> reader', 'green')] }),
          cd: box(404, 256, 'Cloud Deploy', { icon: 'layers', tone: 'amber', sub: 'dev -> stage -> prod' }),
          prod: box(684, 256, 'Prod 100%', { icon: 'service', tone: 'green', sub: 'verified @sha256:8e70', tags: [tag('immutable', 'green')] }),
          fullPanel: panel(400, 412, 'Keyless GCP CI/CD pipeline', [
            '+ Cloud Build       : roles/cloudbuild.builds.builder',
            '+ Artifact Registry : writer (CI) / reader (Run/GKE)',
            '+ Cloud Deploy      : roles/clouddeploy.releaser -> canary -> prod',
          ], { w: 580 }),
        },
        {
          b2a: link('cb', 'ar', { tone: 'teal', label: 'push' }),
          a2d: link('ar', 'cd', { fromSide: 'b', toSide: 't', tone: 'amber', label: 'digest' }),
          d2p: link('cd', 'prod', { tone: 'green', label: '100% live' }),
        },
        [
          { path: ['b2a', 'a2d', 'd2p'], kind: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap',
      body: [
        `<ul class="takeaways">
          <li>Mutable tags like <code>:latest</code> and laptop builds cause <b>configuration drift</b> and leak local secrets.</li>
          <li><b>Cloud Build</b> (<code>cloudbuild.googleapis.com</code>) runs reproducible builds under <code>roles/cloudbuild.builds.builder</code>.</li>
          <li><b>Artifact Registry</b> (<code>artifactregistry.googleapis.com</code>) pins immutable <code>@sha256</code> digests, separates <code>writer</code> from <code>reader</code>, and scans OS CVEs.</li>
          <li><b>Cloud Deploy</b> (<code>clouddeploy.googleapis.com</code>) promotes one release across <code>dev</code>, <code>staging</code>, and <code>prod</code> using <code>roles/clouddeploy.releaser</code>.</li>
          <li><b>Canary rollouts</b> verify health on a small traffic percentage and enable instant <b>rollback</b> without rebuilding.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Cloud Logging, Monitoring & Trace</b>. Structured logs, SLO burn alerts, and distributed trace spans.' },
      metrics: { stage: 'prod 100%', canary: { v: 100, tone: 'good' }, vulns: { v: 0, tone: 'good' }, artifact: '@sha256:8e70' },
      scene: scene(
        {
          cb: box(104, 114, 'Cloud Build', { icon: 'gear', tone: 'blue', sub: 'builds.builder' }),
          ar: box(404, 114, 'Artifact Registry', { icon: 'registry', tone: 'teal', sub: '@sha256:8e70 · 0 CVE', tags: [tag('writer -> reader', 'green')] }),
          cd: box(404, 256, 'Cloud Deploy', { icon: 'layers', tone: 'amber', sub: 'dev -> stage -> prod' }),
          prod: box(684, 256, 'Prod 100%', { icon: 'service', tone: 'green', sub: 'verified @sha256:8e70', tags: [tag('immutable', 'green')] }),
          fullPanel: panel(400, 412, 'Keyless GCP CI/CD pipeline', [
            '+ Cloud Build       : roles/cloudbuild.builds.builder',
            '+ Artifact Registry : writer (CI) / reader (Run/GKE)',
            '+ Cloud Deploy      : roles/clouddeploy.releaser -> canary -> prod',
          ], { w: 580 }),
        },
        {
          b2a: link('cb', 'ar', { tone: 'teal', label: 'push' }),
          a2d: link('ar', 'cd', { fromSide: 'b', toSide: 't', tone: 'amber', label: 'digest' }),
          d2p: link('cd', 'prod', { tone: 'green', label: '100% live' }),
        },
        [
          { path: ['b2a', 'a2d', 'd2p'], kind: 'ack', rate: 0.9 },
        ],
      ),
    },
  ],
};
