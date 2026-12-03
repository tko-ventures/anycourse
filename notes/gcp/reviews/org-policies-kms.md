# Review Notes: `gcp/org-policies-kms`

Reviewer pass against `docs/REVIEW.md`, `docs/AUTHORING.md`, `docs/GROUND-TRUTH.md`, `content/gcp/subject.js`, `content/gcp/facts/gcp-reference.json`, local `gcloud 499.0.0`, and Google Cloud (2026) primary documentation.

## 1. Factual Checks & Fixes

- **#2 (`constraints/gcp.resourceLocations` value syntax):**
  - Before: `polPanel` showed `+ constraints/gcp.resourceLocations = [eu-west1, ...]` (`eu-west1` is an AWS region name; GCP regions are `europe-west1`, and EU residency uses the `"in:eu-locations"` value group).
  - After: Fixed to `+ constraints/gcp.resourceLocations = ["in:eu-locations"]`, and updated `proj` zone label from `Org -> Folder -> nimbus-dev` to `Org → Folder → nimbus-dev`.
- **#3 (Rule count arithmetic & folder naming):**
  - Before: Step 2 introduced 2 constraints (`blocked: 2`) and Step 3’s panel added 3 more constraints, yet `blocked` jumped `2 → 4`, `Blocked Globally` read `4 baseline rules`, and the node read `Edge Folder` while `body` called it `sandbox folder`.
  - After: Updated Step 3–10 `blocked` metric to `5` (`2 + 3 = 5`), updated `Blocked Globally` to `5 baseline rules` (`all 5 on`), and renamed `Edge Folder` → `Sandbox Folder`.
- **#5 (Secret Manager version naming):**
  - Before: Step 5 mixed `v1`/`v2` with Step 6’s `versions/2`/`versions/latest` (Secret Manager version IDs in the API and `gcloud secrets versions access` are numeric `1`, `2`, or alias `latest`).
  - After: Aligned Step 5 prose, `sm` node (`secretmanager API · 1`, tag `1 encrypted`), link label (`versions/1`), and `smPanel` (`versions: 1 [enabled]`), while keeping short human display tags (`v1 stored`, `v2 pinned`) in the metric chip.
- **#8 (Cloud HSM FIPS validation):**
  - Updated Step 8 `callout` from `FIPS 140-2 Level 3` to `FIPS 140-2 / 140-3 Level 3`, matching Google Cloud KMS Cloud HSM documentation.
- **#9 (KMS scheduled destruction timing & state behavior):**
  - Clarified that scheduling destruction (`DESTROY_SCHEDULED`) causes reads to fail immediately because the key stops unwrapping DEKs, while permanent cryptographic shredding occurs when the soft-delete window (30 days default, 24 h–120 d configurable at creation, minimum enforceable via `constraints/cloudkms.minimumDestroyScheduledDuration`) ends.
- **Verified against `gcloud 499.0.0`, `gcp-reference.json`, and primary docs:**
  - Verified `orgpolicy.googleapis.com`, `secretmanager.googleapis.com`, `cloudkms.googleapis.com`, `roles/secretmanager.secretAccessor`, `roles/cloudkms.cryptoKeyEncrypterDecrypter`, all five Org Policy constraints, `gcloud org-policies set-policy --help`, `gcloud secrets versions access --help`, and `gcloud kms keys create/versions destroy --help`.
  - Verified `next` callout points to `Global VPC & Regional Subnets`, matching Module 03’s first lesson (`vpc-subnets`) in `content/gcp/subject.js`.

## 2. Learnability, Diagrams & Continuity Edits

- **#1 & #4 (Misleading `style: 'fail'` barriers on allowed leaks):**
  - Before: Step 1 (`k1`, `b1`, `v1`) and Step 4 (`d1`) used `style: 'fail'`, drawing red `✕` markers even though IAM allowed those configs in Step 1 (`Violations blocked: 0`) and plaintext env vars leaked into Checkout in Step 4.
  - After: Changed those links to `{ tone: 'red' }` (solid red arrows without `✕`), reserving `style: 'fail'` for actual blocks in Steps 2 and 9. Also changed Step 2 `req` from `style: 'fail'` to `tone: 'slate'` so the denial occurs at `Org Policy Gate`.
  - Activated `'http'` legend packets in Steps 4 and 5 on `Checkout API → Stripe API`.
- **#5, #8, #9 (Glossary definitions & predict framing):**
  - Rewrote `<span class="term">Secret Manager</span>`, `<span class="term">immutable versions</span>`, `<span class="term">Cloud KMS</span>`, and `<span class="term">CMEK</span>` so every single-sentence Glossary entry is self-contained, and added `<span class="term">cryptographic shredding</span>` in Step 9.
  - Changed Step 9’s prompt from `"Predict before clicking:"` (since clicking Next goes to Recap) to `"Before reading on, predict:"`.
  - Updated Step 6 `callout` to stay self-contained without prematurely referencing Cloud Run revisions.
- **#2–#10 (`changes` & Recap length):**
  - Tightened `changes` across Steps 2–9 and trimmed Recap bullets in Step 10 so all 5 takeaways fit cleanly in the 1440×900 desktop sidebar without clipping.

## 3. Quiz Changes

- **Q1:** Trimmed right option (`99` → `67` chars) to match distractors (`67/65/67` chars).
- **Q1–Q4:** Rebalanced Q2 (`60/64/74`) and varied option order so answer indices are `[2, 0, 1, 2]` instead of `[0, 1, 2, 2]`.

## 4. Verification Output

- `npm run validate -- gcp`: `7 lessons checked, 70 steps · 0 errors · 0 warnings`.
- `npm run facts -- gcp`: `170 mentions of known names · 0 names not in gcp/facts/gcp-reference.json`.
- `npm run content -- gcp/iam-basics gcp/service-accounts gcp/org-policies-kms --all`: `3 lessons · 0 likely mistakes (!) · 0 to review (·)`.
- `node -e` prose/quiz check: body 34–68 words/step, max sentence 24 words, max token 34 chars, zero em dashes, zero ASCII `->` in prose/changes, quiz option lengths `67/65/67`, `60/64/74`, `83/87/81`, `78/71/70`.
- Visual inspection of desktop `gcp--org-policies-kms--1..10.png` (post-edit `1,2,3,4,5,6,8,9,10`) and phone `390x844` (`3,7`): clean spacing, no overlapping links or clipped Recap bullets; all `shots/gcp*.png` deleted afterward.

## 5. Open Doubts

- None.

## Second pass (2026-12-03)

Rechecked the first-pass fixes against the lesson, `gcp-reference.json`, read-only `gcloud 499.0.0` help, and current Cloud docs. They still hold: blocked count is `0, 2, 5, 5, 5, 5, 5, 5, 5, 5` (`2 + 3 = 5`) on the metric, the “5 baseline rules” / “all 5 on” nodes, and every later step; `in:eu-locations` is the EU value group (not `eu-west1`); Secret Manager paths use numeric `1`, `2`, and alias `latest`; `style: 'fail'` stays on real denials; next lesson is still `Global VPC & Regional Subnets`.

### Factual fixes

- **#8:** callout `FIPS 140-2 / 140-3 Level 3` → `FIPS 140-2 Level 3` (Cloud HSM and protection-levels docs, 2026-11-18 and KMS overview 2026-12-02: multi-tenant and single-tenant HSM are FIPS 140-2 Level 3, not 140-3 Level 3).
- **#9 / #10:** link label `wiped` and a down-state ✕ on the key during the timer → `no unwrap`, key stays up with `30 d timer ticking`. `DESTROY_SCHEDULED` rejects crypto calls immediately, but key material is deleted only when the window ends (key-states, destroy-restore, updated 2026-12-02). Panel `# restore … to recover data` → `# restore returns disabled; enable it to read` (restore returns the version to `DISABLED`).
- **#1:** opening “Even with least-privilege IAM, a project owner…” → a project owner (`roles/owner`) can still create the key, public VM, and US bucket. Those calls are allowed, so their packets changed from `denied` to `http`. Aligned the owner with the US bucket so `us-east1` sits above the line instead of under the packet.
- **#4:** plaintext env injection used a `denied` packet → `http`. The leak is allowed; red is only the link tone.
- **#6:** body `v2` → version `2` (gcloud: numeric id or alias `latest`). “breaks at once” / “rollbacks stay instant” → new instances that resolve `latest` break on startup; a pin is a tested deploy and a known rollback.
- **#3:** panel lists the 3 new constraints and now says they sit on top of the 2 from the previous step, so the on-screen 3 and the “5 baseline rules” node match. Metric chip `Org + Folder` overlapped Replay → `Org+Folder`.

### Learnability

- **#9:** glossary sentence for `cryptographic shredding` now says it is deletion of the key material so ciphertext cannot be decrypted. The 30-day default (24 hours to 120 days) stays in the next sentence.
- **#10:** recap names non-EU locations with the other four bans. All five bullets still fit the desktop sidebar.

### Quiz

- **Q2 why:** `live pods` / instant rollback → versions are immutable (you cannot overwrite version 1); pinning avoids surprise changes in running instances; plain env vars leak the key. Options unchanged (answer index 0).
- **Q4 why:** calls fail when destruction is scheduled, which is why “immediately permanent” is tempting; restore is possible until the window ends and returns the version to disabled. Options unchanged (answer index 2). Answer order stays `[2, 0, 1, 2]`.

### Verification

- `npm run validate -- gcp/org-policies-kms`: 1 lesson, 10 steps, 0 errors, 0 warnings.
- `npm run content -- gcp/org-policies-kms --all`: 0 likely mistakes, 0 to review. No `checks.ignore`.
- `npm run facts -- gcp`: 0 names not in `gcp/facts/gcp-reference.json`.
- `node -e` digest: bodies 35–70 words, no sentence over 25 words, no token over 36 characters. Blocked series `0,2,5×8`.
- Screenshots of steps 1, 3, 4, 8, 9, 10 at 1440×900 and step 3 at 390×844, read, then deleted. Desktop: `us-east1` readable, no Replay overlap, recap not clipped, destroy step shows a ticking key rather than a wiped one. Phone pans by design (`styles.css`); the visible part of step 3 does not overlap.

### Open doubts

- `gcloud kms keys versions destroy --help` on 499.0.0 (core dated 2024-10-25) still says destruction is scheduled “in 24 hours”. Primary pages updated 2026-12-02 say the default `destroyScheduledDuration` is 30 days, minimum 24 hours for generated keys (0 for import-only), maximum 120 days. The lesson follows those pages. The Go sample on the same destroy page still says 24 hours.
- `constraints/cloudkms.minimumDestroyScheduledDuration` only accepts `in:7d`, `in:15d`, `in:30d`, `in:60d`, `in:90d`, or `in:120d` (control-key-destruction, updated 2026-12-02). The lesson’s 24 h–120 d range is the key field, not that allowed-value set. The callout only says the policy can require a minimum up to 120 days.
- Software-key FIPS level disagrees across primary docs: protection-levels and the KMS overview say FIPS 140-3 Level 1; the key-management deep dive (2026-12-01) still says FIPS 140-2 Level 1. The callout does not state a software level.
- After `DESTROYED`, customer restore is impossible, but Google says backup copies can remain for up to 45 days for regional disaster recovery only (key-management deep dive). The quiz treats the window end as the point the customer loses the data.
- `constraints/compute.vmExternalIpAccess` exceptions are VM instance resource names. A folder policy can hold that narrow allow list; it is not a switch that opens every VM in the folder.

### Outside-file continuity notes

- Do not “fix” `kms.destroy-scheduled-duration` in `gcp-reference.json` to 24 hours from the stale gcloud help. The 30-day default matches the 2026 docs.
- Checkout’s database is called Cloud SQL in this lesson’s KMS panel. That name is already in the reference and in `service-accounts`; the Cloud SQL lesson itself is later. No sibling file edited.
