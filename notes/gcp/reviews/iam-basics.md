# Review Notes: `gcp/iam-basics`

Reviewer pass against `docs/REVIEW.md`, `docs/AUTHORING.md`, `docs/GROUND-TRUTH.md`, `content/gcp/subject.js`, `content/gcp/facts/gcp-reference.json`, local `gcloud 499.0.0`, and Google Cloud (2026) primary documentation.

## 1. Factual Checks & Fixes

- **#2 (`roles/editor` permissions description):**
  - Before: `Why basic roles hurt` panel line stated `! roles/editor grants 5,000+ modify permissions`.
  - After: Changed to `! roles/editor grants 5,000+ project permissions`, since `roles/editor` spans thousands of read, modify, and delete permissions across services rather than exclusively modify permissions.
- **#8 (IAM Conditions RFC 3339 timestamp & Cloud Storage object prefix):**
  - Before: Prose mixed `"for 48 hours"` with an automatic expiry on `2026-06-30`, and `cond` panel used `resource.name.startsWith(".../invoices/2026/")` and `timestamp("2026-06-30T00:00Z")` (missing RFC 3339 seconds).
  - After: Aligned prose to `"until 2026-06-30"`, updated panel CEL expression to `resource.name.startsWith(".../objects/invoices/2026/")` and `timestamp("2026-06-30T00:00:00Z")`, and clarified in `callout` that object-prefix conditions match individual object paths (`.../objects/invoices/2026/`) on reads (`storage.objects.get`).
- **Verified against `gcloud 499.0.0`, `gcp-reference.json`, and primary docs:**
  - Verified `iam.googleapis.com`, `roles/owner`, `roles/editor`, `roles/viewer`, `roles/storage.objectViewer` (`storage.objects.get` + `storage.objects.list` = 2 perms), `roles/storage.objectAdmin`, and `roles/iam.denyAdmin` (`gcloud iam policies create --help` confirms `--kind=denypolicies` and deny policy creation/hierarchy attachment).
  - Verified `next` callout points to `Service Accounts & Keyless Auth`, matching Lesson 6 in `content/gcp/subject.js`.

## 2. Learnability, Diagrams & Continuity Edits

- **#2 & #6 (Misleading `style: 'fail'` barriers on allowed paths):**
  - Before: Links in Step 2 (`req`, `inv`, `sql`) and Step 6 (`h2`, `h3`, `del`) used `style: 'fail'`, drawing red `✕` markers that made `roles/editor` and inherited `roles/storage.objectAdmin` deletion look blocked instead of succeeding.
  - After: Changed those links to `{ tone: 'red' }` (solid red arrows without `✕`) and added `tags: [tag('rw + delete!', 'red')]` to `Prod Invoices` in Step 2, clearly distinguishing dangerous allowed access (Steps 2 & 6) from blocked deletion under IAM Deny (Step 7).
- **#3, #8, #9 (Glossary self-containment):**
  - Rewrote the `<span class="term">predefined role</span>` (Step 3), `<span class="term">IAM Conditions</span>` (Step 8), and `<span class="term">custom role</span>` (Step 9) sentences so each Glossary entry is self-contained in a single sentence.
- **#5, #6, #7 (`evalBox` & sidebar polish):**
  - Aligned Step 5 prose (`"can Maya in Billing Group delete an invoice?"`) with `Billing Group` in the diagram/panel.
  - Replaced `U` with `+` in Step 6 `evalBox` (`! effective = Org + Folder + Project + Bucket`).
  - Updated Step 7 `callout` to mention optional exception principals, grounding `(exempt: billing-backup-sa principal)` shown in `evalBox`.
  - Tightened `changes` across Steps 2–9 so bullets match all node/metric diffs cleanly while avoiding excessive sidebar clipping.

## 3. Quiz Changes

- **Q2:** Balanced option lengths (`66/67/69` chars vs `59/58/81` previously) so the correct answer is no longer the longest option.
- Answer index distribution across Q1–Q4 remains `[1, 2, 0, 1]`.

## 4. Verification Output

- `npm run validate -- gcp`: `7 lessons checked, 70 steps · 0 errors · 0 warnings`.
- `npm run facts -- gcp`: `170 mentions of known names · 0 names not in gcp/facts/gcp-reference.json`.
- `npm run content -- gcp/iam-basics gcp/service-accounts gcp/org-policies-kms --all`: `3 lessons · 0 likely mistakes (!) · 0 to review (·)`.
- `node -e` prose/quiz check: body 32–74 words/step, max sentence 22 words, max token 26 chars, zero em dashes, zero ASCII `->` in prose/changes, quiz option lengths `54/67/68`, `66/67/69`, `72/66/67`, `71/82/74`.
- Visual inspection of desktop `gcp--iam-basics--1..10.png` (post-edit `2,6,8,10`) and phone `390x844` (`3,7`): no clipped labels, overlaps, or misleading `✕` markers; all `shots/gcp*.png` deleted afterward.

## 5. Open Doubts

- None.
