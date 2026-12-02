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
