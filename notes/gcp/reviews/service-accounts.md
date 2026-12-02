# Review Notes: `gcp/service-accounts`

Reviewer pass against `docs/REVIEW.md`, `docs/AUTHORING.md`, `docs/GROUND-TRUTH.md`, `content/gcp/subject.js`, `content/gcp/facts/gcp-reference.json`, local `gcloud 499.0.0`, and Google Cloud (2026) primary documentation.

## 1. Factual Checks & Fixes

- **#4 (JSON key expiry wording):**
  - Before: `"Service account JSON keys do not auto-expire cleanly in daily work."`
  - After: `"User-managed JSON keys never expire by default."` (user-managed service account keys have no default expiration unless restricted by an Org Policy such as `constraints/iam.serviceAccountKeyExpiryHours`).
- **#7 (Workload Identity Federation protocol flow):**
  - Before: Diagram drew `GitHub CI → STS API → IAM Credentials --deploy--> Cloud Run`, implying `IAM Credentials` directly deploys to Cloud Run.
  - After: Moved `STS API` (`sts.googleapis.com`) and `IAM Credentials` (`workloadIdentityUser`) to the token-exchange path below (`GitHub CI` ↔ `STS API` → `IAM Credentials`, `bounce: true`), while `GitHub CI` deploys directly to `Cloud Run` on the top row (`deploy (1 h)` with `kind: 'http'`, `back: 'ack'`).
- **#9–#10 (`Token Issuers` vs `STS + IAM Creds` label):**
  - Before: `GCP Workloads` linked via `Metadata` into a box titled `STS + IAM Creds`, conflating the local VM/Cloud Run Metadata Server (`169.254.169.254`) with external `sts.googleapis.com` and `iamcredentials.googleapis.com`.
  - After: Renamed `stsBox` to `Token Issuers` (`sub: 'Metadata, STS & IAM Creds'`) and separated `l1`/`l2` arrivals with `toShift: -12` and `toShift: 12`.
- **Verified against `gcloud 499.0.0`, `gcp-reference.json`, and primary docs:**
  - Verified `iamcredentials.googleapis.com`, `sts.googleapis.com`, `roles/iam.serviceAccountUser`, `roles/iam.serviceAccountTokenCreator`, `roles/iam.workloadIdentityUser`, `roles/cloudsql.client`, `169.254.169.254` with `Metadata-Flavor: Google`, `3600 s` (1 h) token TTL, and `gcloud config set auth/impersonate_service_account` (`gcloud config set --help`).
  - Verified `next` callout points to `Org Policies, Secrets & Cloud KMS`, matching Lesson 7 in `content/gcp/subject.js`.

## 2. Learnability, Diagrams & Continuity Edits

- **#1 & #5 (Glossary self-containment):**
  - Rewrote the `<span class="term">service account</span>` sentence (Step 1) and `<span class="term">Metadata Server</span>` sentence (Step 5) so each single-sentence Glossary entry is fully self-contained.
- **#2 & #4 (Misleading `style: 'fail'` barriers & node continuity):**
  - Changed `w1`, `s1`, `s2` (Step 2) and `d1`, `a1`, `a2` (Step 4) from `style: 'fail'` to `{ tone: 'red' }` so unauthorized access paths do not show `✕` block icons.
  - Kept `Orders DB` at `y = 140` in Step 4 (matching Steps 1–3 and 5–6) so it no longer jumps vertically into `Prod Invoices`’s position.
- **#5, #6, #8 (Visual spacing & protocol consistency):**
  - Adjusted `meta` (`y = 232`) and `m1` (`fromSide: 'b', toSide: 'l'`) in Step 5 so the `ADC` label has clear breathing room.
  - Aligned Step 6 (`Dev laptop` ↔ `IAM Credentials` below, `Dev laptop` → `Orders DB` above) with Step 5’s pattern.
  - Added `fromShift: -10` / `fromShift: 10` on `t1`/`t2` in Step 8 so `SQL token` and `GCS token` exit `GKE Metadata` cleanly without overlapping.
  - Activated `'http'` legend packets in Steps 1, 5, 6, 7 so every declared legend kind appears in the diagrams.
- **#9 (Forward-reference removal):**
  - Replaced Step 9’s forward pointer (`"Next lesson shows..."`) in the `warn` callout with a self-contained rule (`"Isolate any unavoidable legacy key in its own minimal project and rotate it on a strict schedule."`).
- **#2–#10 (`changes` & Recap length):**
  - Tightened `changes` across Steps 2–9 and trimmed Recap bullet 5 in Step 10 so all 5 bullets fit inside the 1440×900 desktop sidebar without clipping.

## 3. Quiz Changes

- **Q1 & Q2:** Balanced option lengths (`73/77/74` and `75/77/79` chars) so the right answer is no longer longest.
- **Q3:** Fixed longest-option giveaway (`13/26/36` → `51/50/51` chars) by pairing each IAM role with a concise description.
- **Q4:** Rebalanced lengths (`76/74/77` chars) and varied option order so answer indices across Q1–Q4 are `[1, 0, 2, 1]` instead of `[0, 1, 2, 2]`.

## 4. Verification Output

- `npm run validate -- gcp`: `7 lessons checked, 70 steps · 0 errors · 0 warnings`.
- `npm run facts -- gcp`: `170 mentions of known names · 0 names not in gcp/facts/gcp-reference.json`.
- `npm run content -- gcp/iam-basics gcp/service-accounts gcp/org-policies-kms --all`: `3 lessons · 0 likely mistakes (!) · 0 to review (·)`.
- `node -e` prose/quiz check: body 33–60 words/step, max sentence 24 words, max token 36 chars, zero em dashes, zero ASCII `->` in prose/changes, quiz option lengths `73/77/74`, `75/77/79`, `51/50/51`, `76/74/77`.
- Visual inspection of desktop `gcp--service-accounts--1..10.png` (post-edit `2,4,5,6,7,8,9,10`) and phone `390x844` (`3,7`): clean spacing, no overlapping links or clipped Recap bullets; all `shots/gcp*.png` deleted afterward.

## 5. Open Doubts

- None.
