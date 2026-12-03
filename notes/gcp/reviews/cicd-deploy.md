# Review notes: `gcp/cicd-deploy`

Independent review pass, 2026-12-03, building on the prior interrupted reviewer's uncommitted edits (which had updated `summary`, `metrics`, `legend`, `goals`, `quiz`, and drafted Steps 1–2). Reviewed against `docs/REVIEW.md`, `docs/AUTHORING.md`, `docs/GROUND-TRUTH.md`, `content/gcp/subject.js`, `content/gcp/facts/gcp-reference.json`, read-only local `gcloud 499.0.0` help (`gcloud builds --help`, `gcloud artifacts --help`, `gcloud deploy --help` and subcommands), and primary Google Cloud documentation via web search on 2026-12-03.

## 1. Factual checks & fixes

- **#1 (`r2p` overlap & registry subtitle):** Moved `laptop` (`96, 180`), `reg` (`384, 180`, `sub: 'europe-west1 repo'`), and `prod` (`694, 180`) to eliminate the two `validate` warnings where `deploy :latest` overlapped `reg` and `prod` (`artifactregistry.googleapis.com` remains in Step 1 body text and Step 5 zone).
- **#2 (`:latest` semantics & color role):** Preserved and verified the prior reviewer's Step 2 rewrite against Cloud Run (`revision` resolves a tag to a digest once on creation) and GKE/Kubernetes (`:latest` defaults `imagePullPolicy: Always`, re-pulling on pod start). Changed `rev2` and its link `r2b` from `red` to `amber` to match `AUTHORING.md` ("Red is for failure only") and the `txn` (`untested image`) legend entry; tightened prose and split the `warn` callout into two short sentences (≤ 14 words) to fix the `long-text` >25-word sentence item and prevent sidebar clipping. Updated title to `'A moved :latest tag hides what runs in production'` so Goal 1 maps cleanly to Step 2.
- **#3 (Cloud Build default SA vs dedicated SA & Workload Identity Federation):**
  - Before: Claimed Cloud Build workers run under a dedicated service account holding `roles/cloudbuild.builds.builder`.
  - After (primary docs `cloud.google.com/build/docs` service-account updates & user-specified SAs): `roles/cloudbuild.builds.builder` is the legacy default Cloud Build service account role (`@cloudbuild.gserviceaccount.com`), while newer projects default to the Compute Engine default SA; Google recommends a dedicated user-managed SA (`checkout-build`) with least-privilege roles such as `roles/logging.logWriter` (plus `roles/artifactregistry.writer` in Step 4). Added `/workspace` step isolation and Workload Identity Federation for external CI triggers (`callout`).
  - Changed Step 3 `artifact` metric from `'clean CI'` to `':a41e'` (commit tag) and `vulns` to `'not scanned'` (consistent with Steps 1–2).
- **#4 (Artifact Registry pull identity & duplicate `<span class="term">`):**
  - Before: Claimed Cloud Run receives `roles/artifactregistry.reader` (`Runtime Pull SA` box) and re-defined `<span class="term">Artifact Registry</span>` (already defined in Step 1).
  - After (Cloud Run & Artifact Registry docs, aligned with Quiz Q2): Removed the duplicate `<span class="term">`. Clarified that only `checkout-build` holds `roles/artifactregistry.writer`, Cloud Run pulls via its Google-managed **service agent** (`roles/artifactregistry.reader` across projects; GKE nodes pull similarly), and developers/runtime SAs hold no writer role so laptop pushes fail with `403`. Added the blocked `403 push` link (`style: 'fail'`) from `Laptop / Runtime SA` to `IAM Check`.
- **#5 (Artifact Analysis & Binary Authorization enforcement):**
  - Before: Implied Artifact Registry's CVE scanner blocks deploys by itself (`CVE Scanner -> Deploy Gate`, `"flags 1 critical OpenSSL CVE and blocks release"`).
  - After (Artifact Analysis & Binary Authorization docs, aligned with Quiz Q3): Named `<span class="term">Artifact Analysis</span>` (`containeranalysis.googleapis.com`), noted OS **and** language package scanning plus repository `--immutable-tags`, and stated explicitly that **a scan only reports findings**; Nimbus Shop's CI check step (`CI Scan Check`) fails the build before release creation, while **Binary Authorization** (`binaryauthorization.googleapis.com`) enforces deploy-time policy.
- **#6 (Cloud Deploy release rendering & approval):**
  - Verified `roles/clouddeploy.releaser` (`clouddeploy.releases.create`, `clouddeploy.rollouts.create`), target manifest rendering per target at release creation into one immutable release, and approval gating on `prod`. Fixed `'awaiting approve'` → `'awaiting approval'`, `'CloudDeploy'` → `'Cloud Deploy'`, and replaced ASCII `->` in metric/sub with `→`.
- **#7 (Canary rollout & verify job):**
  - Verified Cloud Deploy Cloud Run canary strategy (`canary-25` phase, `skaffold verify` job container before `100%` `stable`, `25% + 75% = 100%`). Changed `Verify Job` → `Canary Prod` (`v2c`) into an independent `token`/`ack` bounce probe so shopper traffic (`a2c`, `rate: 0.5`) doesn't flow through `Verify Job` (`a2s` at `rate: 1.5`, matching 75:25 ratio).
- **#8 (Canary failure & rollback semantics):**
  - Before: Title and text claimed a failing canary `"triggers instant Cloud Deploy rollback"`, shifts traffic `"immediately"` / `"in seconds"`, and fired `fail` packets along `alb → canary` (`style: 'fail'`, `0% cut`).
  - After (`gcloud deploy targets rollback --help` & Cloud Deploy / Cloud Run docs, aligned with Quiz Q5): Explained that a failed `verify` job halts the canary rollout at 25% before 100%, and `gcloud deploy targets rollback prod` (or a configured `Automation` rule) creates a **new rollout** of the last successful release (`@sha256:1b03`) with no rebuild. Removed `"instant"`, `"immediately"`, and `"in seconds"` (Cloud Run routing updates are not instantaneous while in-flight requests finish). Changed `alb → canary` (`a2c`) to `style: 'off'` (`0%`, no flow) and kept `style: 'fail'` only on the failed verify link (`v2c`).
- **#9–#10 (Supply chain boundary & Recap accuracy):**
  - Before: Claimed `"Cloud Build writes signed digests"` (confusing content-addressed SHA-256 hashes computed by Artifact Registry with provenance/attestations) and Recap repeated `"configuration drift"`, `"leak local secrets"`, `roles/cloudbuild.builds.builder` on workers, `"scans OS CVEs"`, and `"instant rollback"`.
  - After: Fixed Step 9 to describe each tool's narrow `<span class="term">supply chain boundary</span>` accurately, updated node `sub` to `SA: checkout-build`, and rewrote the 5 Recap bullets to match Steps 1–9 cleanly.

## 2. Learnability, diagrams & `changes` edits

- Resolved all 13 `changes-match-diff` items, `goal-step` (`goal 1`), and `long-text` (`step 2` and `step 5`) warnings so `npm run content -- gcp/cicd-deploy --all` passes with 0 items.
- Adjusted `labelAt` on Step 4 (`w1: 0.25`, `r1: 0.45`, `d1: 0.22`), Step 5 (`s2g: 0.76`), Step 7 (`v2c: 0.25`), and Step 8 (`v2c: 0.74`) after inspecting screenshots so link labels stay clear of `✕` markers, elbows, and packets.
- Tightened Steps 3–6 to 2 short paragraphs each (34–47 body words/step) and tightened Recap bullets (68 words) so callouts and bullets fit inside the `1440×900` right sidebar without vertical clipping.

## 3. Quiz review

- Verified all 5 questions written by the prior reviewer (`answer` indices `[1, 0, 2, 1, 0]`, option lengths `67/67/68`, `74/67/70`, `73/68/74`, `67/74/70`, `80/77/75`). All 5 align with the updated steps (`:latest` revision vs GKE pod behavior, `checkout-build` vs Cloud Run service agent vs laptop/runtime SA, Artifact Analysis report-only + CI step/Binary Authorization, Cloud Deploy one-release promotion, and rollback creating a new rollout without rebuilding). Left untouched.

## 4. Verification output

- `npm run validate -- gcp/cicd-deploy`: `1 lessons checked, 10 steps · 0 errors · 0 warnings`.
- `npm run content -- gcp/cicd-deploy --all`: `1 lesson · 0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore` used).
- `npm run facts -- gcp`: `494 mentions of known names · 0 names not in gcp/facts/gcp-reference.json`.
- `node -e` check: `Summary len: 104`; body words `34–68` per step; `maxSent <= 24` words on every step; `em=false`, `asciiArrow=false` in all prose/changes; `25 + 75 = 100`.
- Screenshots inspected with `read_file` at `1440×900` (all 10 steps) and `390×844` (steps 1 and 7), then deleted `/tmp/shots-cicd-deploy`.

## 5. Open doubts

- **`executionConfigs` role:** Cloud Deploy uses the Compute Engine default SA to execute render/deploy/verify tasks unless `executionConfigs` sets a custom SA with `roles/clouddeploy.runner`. Omitted the literal role string in the lesson because `roles/clouddeploy.runner` is not yet in `gcp-reference.json`.
- **Automatic scanning API:** In Artifact Registry, automatic scanning on push is billed/enabled via Container Scanning (`containerscanning.googleapis.com`), while findings are stored in Artifact Analysis (`containeranalysis.googleapis.com`). The lesson names `containeranalysis.googleapis.com` (in `gcp-reference.json`).

## 6. Outside my files (not changed)

- `content/gcp/facts/gcp-reference.json`: Consider adding `containerscanning.googleapis.com`, `roles/clouddeploy.runner`, `roles/clouddeploy.approver`, and `roles/clouddeploy.operator`.
- `content/gcp/lessons/design-landing-zone.js` line 48: Mentions `"Cloud Build builder permissions"`; its reviewer may want to verify alignment with user-managed build SAs vs the legacy `roles/cloudbuild.builds.builder` role.
- `notes/gcp/plan.md` line 83: Lists `cicd-deploy` metrics as `(Metrics: Release stage, Prod canary %, Vulnerabilities)` whereas the lesson uses `Release stage`, `Prod on new build` (%), `Critical CVEs`, and `Image named by`.
