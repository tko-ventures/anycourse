import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// The cast: Git/CI on the left, Artifact Registry in the center, Cloud Deploy & runtime targets on the right.
const laptop = (x = 94, y = 180, o = {}) => box(x, y, 'Laptop Build', { icon: 'code', tone: 'slate', sub: 'docker push :latest', ...o });
const registry = (x = 392, y = 180, o = {}) => box(x, y, 'Artifact Registry', { icon: 'registry', tone: 'teal', sub: 'artifactregistry.googleapis.com', ...o });
const prodRun = (x = 682, y = 180, o = {}) => box(x, y, 'Prod Cloud Run', { icon: 'service', tone: 'blue', sub: 'checkout service', ...o });

export default {
  id: 'cicd-deploy',
  title: 'Cloud Build, Artifact Registry & Cloud Deploy',
  summary: 'Build each commit without key files, pin the image by digest, and promote one release to prod by canary.',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'stage', label: 'Release stage' },
    { key: 'canary', label: 'Prod on new build', unit: '%' },
    { key: 'vulns', label: 'Critical CVEs', better: 'lower' },
    { key: 'artifact', label: 'Image named by' },
  ],
  legend: [
    ['http', 'push / deploy call'],
    ['token', 'IAM-checked call'],
    ['ack', 'healthy / passed'],
    ['txn', 'untested image'],
    ['fail', 'failure / CVE finding'],
  ],
  goals: [
    { text: 'Why a mutable :latest tag cannot tell you what production runs', step: 2 },
    { text: 'How Cloud Build builds each commit without key files', step: 3 },
    { text: 'How Artifact Registry limits who pushes, and what a digest and a scan give you', step: 5 },
    { text: 'How Cloud Deploy promotes one release across targets', step: 6 },
    { text: 'How a canary rollout and a rollback contain a bad release', step: 8 },
  ],
  quiz: [
    {
      q: 'Thursday’s and Friday’s deploys of Checkout both used <code>checkout:latest</code>, yet the revisions run different code. Why?',
      options: [
        'Cloud Run pulls the tag again for every new instance that it starts',
        'Each revision kept the image the tag pointed at when it was created',
        'Artifact Registry keeps a separate :latest for every pulling service',
      ],
      answer: 1,
      why: 'Cloud Run resolves a tag to a digest once, when it creates the revision. Moving <code>:latest</code> later does not change that revision. A GKE pod naming <code>:latest</code> defaults to <code>imagePullPolicy: Always</code> and pulls again at each start.',
    },
    {
      q: 'Nimbus Shop wants a laptop <code>docker push</code> to fail while deploys keep working. Which grants on the <code>shop</code> repository do that?',
      options: [
        'Writer for the build service account; Cloud Run’s service agent only reads',
        'Writer for Checkout’s runtime service account; developers only read',
        'Writer for the developers’ group; the build service account only reads',
      ],
      answer: 0,
      why: 'If only <code>checkout-build</code> holds <code>roles/artifactregistry.writer</code>, every image comes from a commit. Cloud Run pulls as its service agent, not as the runtime account. A runtime account that can push could replace an image.',
    },
    {
      q: 'Artifact Analysis reports a critical CVE in an image that was just pushed. Nothing else is configured. What keeps that image out of production?',
      options: [
        'Artifact Registry stops serving pulls of an image with a critical finding',
        'Cloud Run reads the scan result before it creates a revision from it',
        'Nothing, until a pipeline step or a deploy-time policy acts on the finding',
      ],
      answer: 2,
      why: 'A scan only reports. Nimbus Shop added a build step that fails on critical findings, so no release is created. Binary Authorization can enforce a similar rule when the image is deployed.',
    },
    {
      q: 'Why does Cloud Deploy promote one release through <code>dev</code>, <code>staging</code> and <code>prod</code> instead of building the image again for each?',
      options: [
        'Mainly to save build minutes: three builds cost three times as much',
        'A rebuild can pick up a newer base image, so prod would run untested bytes',
        'Promotion re-tags the image per target, and targets pull by those tags',
      ],
      answer: 1,
      why: 'A release fixes the image digest, so prod runs the image staging tested. Two builds of the same commit can differ, for example when the base image changed in between.',
    },
    {
      q: 'At 25% canary traffic the verify job fails on the new release. What does the rollback of <code>prod</code> do?',
      options: [
        'Starts a new rollout of the last release that succeeded on prod, with no rebuild',
        'Rebuilds the last good commit in Cloud Build and releases it straight to prod',
        'Moves the :latest tag back to the old image, so new instances pull that one',
      ],
      answer: 0,
      why: 'The earlier release and its image are still there, unchanged, so rolling back is one more deploy of something already tested. A rebuild would be slower and would produce a new, untested digest.',
    },
  ],
  steps: [
    {
      short: 'Laptop tag',
      chapter: 'setup',
      title: 'Laptop builds ship a mutable tag to production',
      body: [
        'Nimbus Shop’s Checkout runs on Cloud Run. Engineers build its container image on their laptops and push it to <span class="term">Artifact Registry</span> (<code>artifactregistry.googleapis.com</code>), Google Cloud’s private store for container images and packages.',
        'They push it as <code>checkout:latest</code> and deploy that tag. <code>:latest</code> is a <span class="term">mutable tag</span>: a name that the next push moves to a different image.',
      ],
      callout: { kind: 'tip', text: 'A tag is a pointer that can be moved. It does not prove which commit an image was built from.' },
      metrics: { stage: 'laptop deploy', canary: 100, vulns: 'not scanned', artifact: ':latest' },
      scene: scene(
        {
          laptop: laptop(96, 180),
          reg: registry(384, 180, { sub: 'europe-west1 repo', tags: [tag('tag :latest', 'amber')] }),
          prod: prodRun(694, 180, { sub: 'deployed from :latest' }),
          notePanel: panel(400, 412, 'How a release happens today', [
            '> 1. docker build -t checkout:latest . (on a laptop)',
            '> 2. docker push, then gcloud run deploy',
            '# each deploy takes 100% of prod traffic at once',
            '# no record of which Git commit prod is running',
          ], { w: 510 }),
        },
        {
          l2r: link('laptop', 'reg', { label: 'push :latest' }),
          r2p: link('reg', 'prod', { label: 'deploy :latest' }),
        },
        [
          { path: ['l2r', 'r2p'], kind: 'http', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Tag moved',
      chapter: 'problem',
      title: 'A moved :latest tag hides what runs in production',
      body: [
        'Friday afternoon, a developer pushes a debug build over <code>checkout:latest</code> from a laptop and deploys it. All of production now runs unreviewed code.',
        'Cloud Run resolves a tag to a digest once, when it creates the revision. Moving <code>:latest</code> later does not change <code>rev-1</code>.',
        'Friday’s <code>rev-2</code> resolved the tag again, so it serves the debug image. The tag can no longer name Thursday’s digest.',
      ],
      callout: { kind: 'warn', text: 'On GKE, a pod naming <code>:latest</code> defaults to <code>imagePullPolicy: Always</code> and pulls again at each start. Two pods can then run different images.' },
      changes: [
        '+ Checkout · Cloud Run zone (Revision rev-1, Revision rev-2), Same tag, two images panel',
        '− Prod Cloud Run box, How a release happens today panel',
        '~ Laptop Build pushes a debug build over :latest',
        '~ Release stage laptop deploy → debug in prod · Image named by :latest → :latest (moved)',
      ],
      metrics: { stage: { v: 'debug in prod', tone: 'bad' }, canary: { v: 100, tone: 'bad' }, vulns: 'not scanned', artifact: { v: ':latest (moved)', tone: 'bad' } },
      scene: scene(
        {
          laptop: laptop(96, 180, { tone: 'amber', sub: 'debug build', tags: [tag('not reviewed', 'amber')] }),
          reg: registry(368, 180, { sub: 'checkout:latest', tags: [tag(':latest moved', 'amber')] }),
          runZone: zone(686, 180, 196, 256, 'Checkout · Cloud Run', { tone: 'blue' }),
          rev1: box(686, 118, 'Revision rev-1', { icon: 'service', tone: 'blue', state: 'dim', sub: 'Thursday’s image', tags: [tag('0% traffic', 'slate')] }),
          rev2: box(686, 244, 'Revision rev-2', { icon: 'service', tone: 'amber', state: 'hot', sub: 'Friday’s debug build', tags: [tag('100% traffic', 'amber')] }),
          driftPanel: panel(400, 412, 'Same tag, two images', [
            '# rev-1 : digest pinned Thursday; the tag has moved',
            '! rev-2 : :latest resolved again (Friday debug build)',
            '! no review, no test, no scan, no commit to point at',
          ], { w: 510 }),
        },
        {
          l2r: link('laptop', 'reg', { tone: 'amber', label: 'overwrite' }),
          r2a: link('reg', 'rev1', { fromSide: 'r', toSide: 'l', fromShift: -12, mid: 0.35, labelAt: 0.4, style: 'off', label: 'pinned' }),
          r2b: link('reg', 'rev2', { fromSide: 'r', toSide: 'l', fromShift: 12, mid: 0.35, labelAt: 0.4, tone: 'amber', label: 'pin Fri' }),
        },
        [
          { path: ['l2r', 'r2b'], kind: 'txn', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Cloud Build',
      chapter: 'solution',
      title: 'Cloud Build builds every commit cleanly without key files',
      body: [
        'Replace laptop builds with <span class="term">Cloud Build</span> (<code>cloudbuild.googleapis.com</code>), Google Cloud’s serverless CI service. A push to <code>main</code> starts each build.',
        'Each step runs in a fresh container, and the steps share <code>/workspace</code>. This build runs as <code>checkout-build</code>, with <code>roles/logging.logWriter</code> for its logs, and no key file.',
        '<code>roles/cloudbuild.builds.builder</code> is the legacy Cloud Build account’s broad role. After the May to June 2024 change, a project’s first build defaults to the Compute Engine account. Google recommends a user-managed account instead.',
      ],
      callout: { kind: 'insight', text: 'External CI like GitHub Actions can trigger Cloud Build via Workload Identity Federation with zero key files.' },
      changes: [
        '+ Git Commit, Cloud Build zone (Build Worker), Serverless CI build panel',
        '− Laptop Build, Checkout · Cloud Run, Revision rev-1, Revision rev-2, Same tag, two images panel',
        '~ Release stage debug in prod → CI build · Prod on new build 100 → 0% · Image named by :latest (moved) → :a41e',
      ],
      metrics: { stage: 'CI build', canary: 0, vulns: 'not scanned', artifact: ':a41e' },
      scene: scene(
        {
          git: box(84, 180, 'Git Commit', { icon: 'code', tone: 'slate', sub: 'main @ a41e' }),
          cbZone: zone(364, 180, 278, 206, 'Cloud Build', { tone: 'blue', sub: 'cloudbuild.googleapis.com' }),
          builder: box(364, 182, 'Build Worker', { icon: 'gear', tone: 'blue', sub: 'SA: checkout-build', tags: [tag('fresh /workspace', 'green')] }),
          reg: registry(678, 180, { sub: 'europe-west1 repo' }),
          cbPanel: panel(400, 412, 'Serverless CI build', [
            '+ trigger : git push -> cloudbuild.yaml',
            '+ auth    : checkout-build SA (0 key files)',
            '> pushes commit-tagged checkout:a41e to registry',
          ], { w: 510 }),
        },
        {
          g2b: link('git', 'builder', { label: 'trigger' }),
          b2r: link('builder', 'reg', { tone: 'teal', label: 'push :a41e' }),
        },
        [
          { path: ['g2b'], kind: 'http', rate: 0.7 },
          { path: ['b2r'], kind: 'token', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Repo IAM',
      chapter: 'technique',
      title: 'Artifact Registry limits who pushes to the shop repository',
      body: [
        'On the <code>shop</code> repository, only <code>checkout-build</code> holds <code>roles/artifactregistry.writer</code>. Developers and Checkout’s runtime account cannot push, so a laptop push gets <code>403</code>.',
        'Cloud Run pulls as its <span class="term">service agent</span>, a Google-managed account that acts for Cloud Run, not the container’s runtime account.',
        'That agent needs <code>roles/artifactregistry.reader</code> to pull from another project. GKE nodes pull with the node service account, not the pod’s.',
      ],
      callout: { kind: 'tip', text: 'Place the repository in the same region as Cloud Run or GKE for fast pulls and zero cross-region egress.' },
      changes: [
        '+ checkout-build, Run Service Agent, Laptop / Runtime SA, IAM Check, Scoped shop repository IAM panel',
        '− Git Commit, Cloud Build zone, Build Worker, Serverless CI build panel',
        '~ Release stage CI build → repo IAM',
      ],
      metrics: { stage: 'repo IAM', canary: 0, vulns: 'not scanned', artifact: ':a41e' },
      scene: scene(
        {
          cbSa: box(118, 96, 'checkout-build', { icon: 'gear', tone: 'blue', sub: 'artifactregistry.writer' }),
          runAgent: box(118, 184, 'Run Service Agent', { icon: 'service', tone: 'orange', sub: 'pulls, not runtime' }),
          devSa: box(118, 272, 'Laptop / Runtime SA', { icon: 'user', tone: 'slate', sub: 'no writer role' }),
          iam: box(406, 184, 'IAM Check', { icon: 'shield', tone: 'amber', sub: 'shop repo policy' }),
          reg: registry(678, 184, { sub: 'europe-west1-docker.pkg.dev', tags: [tag('least privilege', 'green')] }),
          iamPanel: panel(400, 412, 'Scoped shop repository IAM', [
            '+ checkout-build   : roles/artifactregistry.writer',
            '+ Run Service Agent: pulls the image, not the runtime SA',
            '! laptop / runtime : no writer role -> push gets 403',
          ], { w: 580 }),
        },
        {
          w1: link('cbSa', 'iam', { fromSide: 'r', toSide: 'l', toShift: -12, mid: 0.55, labelAt: 0.25, tone: 'blue', label: 'push' }),
          r1: link('runAgent', 'iam', { fromSide: 'r', toSide: 'l', toShift: 0, labelAt: 0.45, tone: 'orange', label: 'pull' }),
          d1: link('devSa', 'iam', { fromSide: 'r', toSide: 'l', toShift: 12, mid: 0.62, labelAt: 0.22, style: 'fail', label: '403 push' }),
          okW: link('iam', 'reg', { fromSide: 'r', toSide: 'l', fromShift: -10, toShift: -10, tone: 'green', label: 'allow push' }),
          okR: link('iam', 'reg', { fromSide: 'r', toSide: 'l', fromShift: 10, toShift: 10, tone: 'teal', label: 'allow pull' }),
        },
        [
          { path: ['w1', 'okW'], kind: 'token', rate: 0.7 },
          { path: ['r1', 'okR'], kind: 'ack', rate: 0.7 },
          { path: ['d1'], kind: 'fail', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'SHA + scan',
      chapter: 'technique',
      title: 'Immutable digests pin bytes and Artifact Analysis scans CVEs',
      body: [
        'Artifact Registry assigns each push an <span class="term">immutable digest</span> (<code>@sha256:9f2a…</code>), a content hash that never changes. <span class="term">Artifact Analysis</span> (<code>containeranalysis.googleapis.com</code>) runs <span class="term">vulnerability scanning</span> across OS and language packages on push.',
        'A scan only reports findings, so Nimbus Shop fails the build on any critical CVE before creating a release.',
      ],
      callout: { kind: 'warn', text: 'Scans alone never stop deploys. Gate releases in CI or enforce Binary Authorization, <code>binaryauthorization.googleapis.com</code>, at deploy time.' },
      changes: [
        '+ Artifact Registry zone (Image Digest, Artifact Analysis), CI Scan Check, Digest pinning & CVE scan panel',
        '− checkout-build, Run Service Agent, Laptop / Runtime SA, IAM Check, Artifact Registry box, Scoped shop repository IAM panel',
        '~ Release stage repo IAM → build blocked · Critical CVEs not scanned → 1 · Image named by :a41e → @sha256:9f2a',
      ],
      metrics: { stage: 'build blocked', canary: 0, vulns: { v: 1, tone: 'bad' }, artifact: '@sha256:9f2a' },
      scene: scene(
        {
          arZone: zone(262, 180, 456, 224, 'Artifact Registry (europe-west1)', { tone: 'teal', sub: 'artifactregistry.googleapis.com' }),
          digest: box(148, 178, 'Image Digest', { icon: 'lock', tone: 'teal', sub: '@sha256:9f2a', tags: [tag('immutable hash', 'green')] }),
          scanner: box(368, 178, 'Artifact Analysis', { icon: 'search', tone: 'pink', sub: 'OS & app pkg scan', tags: [tag('1 critical CVE', 'red')] }),
          gate: box(694, 180, 'CI Scan Check', { icon: 'shield', tone: 'red', state: 'down', sub: 'fails on critical', tags: [tag('no release', 'red')] }),
          scanPanel: panel(400, 412, 'Digest pinning & CVE scan', [
            '+ ref    : europe-west1-docker.pkg.dev/nimbus/shop/checkout@sha256:9f2a',
            '! report : 1 critical OpenSSL CVE -> CI check exits non-zero',
            '# scan only reports; CI check or Binary Authorization blocks deploy',
          ], { w: 620 }),
        },
        {
          d2s: link('digest', 'scanner', { tone: 'pink', label: 'scan' }),
          s2g: link('scanner', 'gate', { style: 'fail', label: 'fail', labelAt: 0.76 }),
        },
        [
          { path: ['d2s'], kind: 'token', rate: 0.7 },
          { path: ['s2g'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Cloud Deploy',
      chapter: 'solution',
      title: 'Cloud Deploy promotes one release across targets',
      body: [
        'With <code>0</code> critical CVEs on <code>@sha256:4c18</code>, Cloud Build creates the release with <code>roles/clouddeploy.releaser</code>.',
        '<span class="term">Cloud Deploy</span> (<code>clouddeploy.googleapis.com</code>) promotes one release through a <span class="term">delivery pipeline</span>: the ordered targets <code>dev</code>, <code>staging</code>, and approval-gated <code>prod</code>.',
        'Creating the release renders each target’s manifest once. Promotion deploys that release, so prod runs the image staging tested.',
      ],
      callout: { kind: 'insight', text: 'Rebuilding per environment can pull a newer base image. Promoting one release gives prod the image staging tested.' },
      changes: [
        '+ Cloud Deploy, Dev Target, Staging Target, Prod Target, Staged release promotion panel',
        '− Artifact Registry zone, Image Digest, Artifact Analysis, CI Scan Check, Digest pinning & CVE scan panel',
        '~ Release stage build blocked → dev → staging · Critical CVEs 1 → 0 · Image named by @sha256:9f2a → @sha256:4c18',
      ],
      metrics: { stage: 'dev → staging', canary: 0, vulns: { v: 0, tone: 'good' }, artifact: '@sha256:4c18' },
      scene: scene(
        {
          cd: box(120, 114, 'Cloud Deploy', { icon: 'layers', tone: 'blue', sub: 'clouddeploy.googleapis.com' }),
          dev: box(412, 114, 'Dev Target', { icon: 'service', tone: 'green', sub: 'smoke ok', tags: [tag('passed', 'green')] }),
          stg: box(678, 114, 'Staging Target', { icon: 'service', tone: 'teal', sub: 'tests ok', tags: [tag('promoted', 'green')] }),
          prd: box(678, 256, 'Prod Target', { icon: 'service', tone: 'slate', state: 'dim', sub: 'awaiting approval' }),
          cdPanel: panel(400, 412, 'Staged release promotion', [
            '+ role    : roles/clouddeploy.releaser (creates release)',
            '+ release : rel-042 pins @sha256:4c18 across all targets',
            '# prod target requires approval before rollout begins',
          ], { w: 560 }),
        },
        {
          c2d: link('cd', 'dev', { tone: 'green', label: 'rollout' }),
          d2s: link('dev', 'stg', { tone: 'teal', label: 'promote' }),
          s2p: link('stg', 'prd', { fromSide: 'b', toSide: 't', style: 'dashed', label: 'approval gate' }),
        },
        [
          { path: ['c2d', 'd2s'], kind: 'ack', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Canary 25%',
      chapter: 'technique',
      title: 'Canary rollouts shift production traffic and verify health',
      body: [
        'After approval, Cloud Deploy starts a <span class="term">canary rollout</span> on <code>prod</code> instead of shifting 100% of shoppers at once.',
        'Phase 1 splits Cloud Run traffic: 25% goes to the new <code>@sha256:4c18</code> revision while 75% stays on proven <code>@sha256:1b03</code>.',
        'Before advancing to 100%, Cloud Deploy runs a <span class="term">verify job</span> container to check error rates and latency.',
      ],
      callout: { kind: 'tip', text: 'A canary phase bounds blast radius to a slice of requests and gates the 100% phase on automated checks.' },
      changes: [
        '+ Traffic Split, Stable Prod, Canary Prod, Verify Job, Canary phase (25% / 75%) panel',
        '− Cloud Deploy, Dev Target, Staging Target, Prod Target, Staged release promotion panel',
        '~ Release stage dev → staging → prod canary · Prod on new build 0 → 25%',
      ],
      metrics: { stage: 'prod canary', canary: { v: 25, tone: 'good' }, vulns: 0, artifact: '@sha256:4c18' },
      scene: scene(
        {
          alb: box(96, 180, 'Traffic Split', { icon: 'split', tone: 'blue', sub: '75% / 25% split' }),
          stable: box(382, 114, 'Stable Prod', { icon: 'service', tone: 'green', sub: '@sha256:1b03 (75%)', tags: [tag('proven', 'green')] }),
          canary: box(382, 246, 'Canary Prod', { icon: 'service', tone: 'blue', sub: '@sha256:4c18 (25%)', tags: [tag('canary-25', 'amber')] }),
          verify: box(678, 180, 'Verify Job', { icon: 'shield', tone: 'amber', sub: 'skaffold verify' }),
          canPanel: panel(400, 412, 'Canary phase (25% / 75%)', [
            '+ phase canary-25 : route 25% traffic to @sha256:4c18',
            '> verify job      : run test container before 100% stable',
          ], { w: 540 }),
        },
        {
          a2s: link('alb', 'stable', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.4, tone: 'green', label: '75%', labelAt: 0.72 }),
          a2c: link('alb', 'canary', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.4, tone: 'blue', label: '25%', labelAt: 0.72 }),
          v2c: link('verify', 'canary', { fromSide: 'l', toSide: 'r', mid: 0.5, labelAt: 0.25, tone: 'amber', label: 'probe' }),
        },
        [
          { path: ['a2s'], kind: 'ack', rate: 1.5 },
          { path: ['a2c'], kind: 'http', rate: 0.5 },
          { path: ['v2c'], kind: 'token', bounce: true, back: 'ack', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Rollback',
      chapter: 'problem',
      title: 'A failing verify job halts canary and rollback restores prod',
      body: [
        'During the 25% canary phase, an edge-case bug causes Checkout <code>@sha256:4c18</code> to return <code>500</code> errors, so the verify job fails.',
        'The rollout halts before 100%. You run <code>gcloud deploy targets rollback prod --delivery-pipeline=checkout --region=europe-west1</code>, or an Automation rule runs.',
        'A <span class="term">rollback</span> is a new rollout of the last successful prod release (<code>@sha256:1b03</code>), with no rebuild.',
      ],
      callout: { kind: 'insight', text: 'Older releases and their @sha256 digests stay intact in Artifact Registry, so rollback avoids a slow rebuild while in-flight requests finish.' },
      changes: [
        '+ Rollback recovery panel',
        '− Canary phase (25% / 75%) panel',
        '~ Verify Job fails on 500s; Canary Prod drains to 0%; Stable Prod takes 100%',
        '~ Release stage prod canary → rolled back · Prod on new build 25 → 0% · Image named by @sha256:4c18 → @sha256:1b03',
      ],
      metrics: { stage: 'rolled back', canary: { v: 0, tone: 'warn' }, vulns: 0, artifact: '@sha256:1b03' },
      scene: scene(
        {
          alb: box(96, 180, 'Traffic Split', { icon: 'split', tone: 'blue', sub: '100% to stable' }),
          stable: box(382, 114, 'Stable Prod', { icon: 'service', tone: 'green', sub: '@sha256:1b03 (100%)', tags: [tag('new rollout', 'green')] }),
          canary: box(382, 246, 'Canary Prod', { icon: 'service', tone: 'red', state: 'down', sub: '500s on @sha256:4c18', tags: [tag('0% traffic', 'red')] }),
          verify: box(678, 180, 'Verify Job', { icon: 'alert', tone: 'red', sub: 'exit 1 · halted' }),
          rbPanel: panel(400, 412, 'Rollback recovery', [
            '! verify job failed at 25% -> canary rollout halted',
            '+ gcloud deploy targets rollback prod',
            '+   --delivery-pipeline=checkout --region=europe-west1',
            '+ new rollout restores prior @sha256:1b03 (no rebuild)',
          ], { w: 540 }),
        },
        {
          a2s: link('alb', 'stable', { fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.4, tone: 'green', label: '100%', labelAt: 0.72 }),
          a2c: link('alb', 'canary', { fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.4, style: 'off', label: '0%', labelAt: 0.72 }),
          v2c: link('verify', 'canary', { fromSide: 'l', toSide: 'r', mid: 0.5, labelAt: 0.74, style: 'fail', label: '500 fail' }),
        },
        [
          { path: ['a2s'], kind: 'ack', rate: 1.5 },
          { path: ['v2c'], kind: 'fail', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Full chain',
      chapter: 'technique',
      title: 'Keyless CI/CD pins one digest from commit to verified prod',
      body: [
        'Nimbus Shop fixes the bug, passes scanning (<code>0</code> critical CVEs), and promotes <code>@sha256:8e70</code> through <code>dev</code>, <code>staging</code>, and 100% <code>prod</code>.',
        'A <span class="term">supply chain boundary</span> gives each tool one job: build in Cloud Build, store scanned digests in Artifact Registry, promote in Cloud Deploy.',
      ],
      callout: { kind: 'tip', text: 'Never rebuild containers per environment. Build once in Cloud Build, scan in Artifact Registry, and promote one release in Cloud Deploy.' },
      changes: [
        '+ Cloud Build, Artifact Registry, Cloud Deploy, Prod Cloud Run, Keyless GCP CI/CD pipeline panel',
        '− Traffic Split, Stable Prod, Canary Prod, Verify Job, Rollback recovery panel',
        '~ Release stage rolled back → prod 100% · Prod on new build 0 → 100% · Image named by @sha256:1b03 → @sha256:8e70',
      ],
      metrics: { stage: 'prod 100%', canary: { v: 100, tone: 'good' }, vulns: { v: 0, tone: 'good' }, artifact: '@sha256:8e70' },
      scene: scene(
        {
          cb: box(104, 114, 'Cloud Build', { icon: 'gear', tone: 'blue', sub: 'SA: checkout-build' }),
          ar: box(404, 114, 'Artifact Registry', { icon: 'registry', tone: 'teal', sub: '@sha256:8e70 · 0 crit', tags: [tag('writer / reader', 'green')] }),
          cd: box(404, 256, 'Cloud Deploy', { icon: 'layers', tone: 'amber', sub: 'dev → staging → prod' }),
          prod: prodRun(684, 256, { tone: 'green', sub: '100% @sha256:8e70', tags: [tag('immutable', 'green')] }),
          fullPanel: panel(400, 412, 'Keyless GCP CI/CD pipeline', [
            '+ Cloud Build       : checkout-build (logWriter + writer)',
            '+ Artifact Registry : @sha256:8e70 · reader for Run/GKE pulls',
            '+ Cloud Deploy      : clouddeploy.releaser -> canary -> 100%',
          ], { w: 590 }),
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
          <li>Mutable <code>:latest</code> tags move across pushes, hiding what production runs.</li>
          <li><b>Cloud Build</b> builds commits in clean workers under a scoped service account, not key files.</li>
          <li><b>Artifact Registry</b> restricts pushers, pins <code>@sha256</code> digests, and pairs with <b>Artifact Analysis</b> scans.</li>
          <li><b>Cloud Deploy</b> creates one release (<code>roles/clouddeploy.releaser</code>) and promotes it across targets.</li>
          <li><b>Canary rollouts</b> test a traffic slice with a verify job; <b>rollback</b> deploys the prior good release with no rebuild.</li>
        </ul>`,
      ],
      callout: { kind: 'next', text: 'Next up: <b>Cloud Logging, Monitoring & Trace</b>. Structured logs, SLO burn alerts, and distributed trace spans.' },
      metrics: { stage: 'prod 100%', canary: { v: 100, tone: 'good' }, vulns: { v: 0, tone: 'good' }, artifact: '@sha256:8e70' },
      scene: scene(
        {
          cb: box(104, 114, 'Cloud Build', { icon: 'gear', tone: 'blue', sub: 'SA: checkout-build' }),
          ar: box(404, 114, 'Artifact Registry', { icon: 'registry', tone: 'teal', sub: '@sha256:8e70 · 0 crit', tags: [tag('writer / reader', 'green')] }),
          cd: box(404, 256, 'Cloud Deploy', { icon: 'layers', tone: 'amber', sub: 'dev → staging → prod' }),
          prod: prodRun(684, 256, { tone: 'green', sub: '100% @sha256:8e70', tags: [tag('immutable', 'green')] }),
          fullPanel: panel(400, 412, 'Keyless GCP CI/CD pipeline', [
            '+ Cloud Build       : checkout-build (logWriter + writer)',
            '+ Artifact Registry : @sha256:8e70 · reader for Run/GKE pulls',
            '+ Cloud Deploy      : clouddeploy.releaser -> canary -> 100%',
          ], { w: 590 }),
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
