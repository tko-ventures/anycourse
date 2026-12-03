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

## Second pass (2026-12-03)

Rechecked the committed first pass against `docs/REVIEW.md`, `docs/AUTHORING.md`, `docs/GROUND-TRUTH.md`, `content/gcp/subject.js`, `notes/gcp/plan.md` (Module 02), `content/gcp/facts/gcp-reference.json`, read-only `gcloud 499.0.0` help, and 2026 docs on docs.cloud.google.com. Still holding: no `style: 'fail'` on an allowed path, objectViewer role id, deny-before-allow, group `billing@nimbus.shop`, next title `Service Accounts & Keyless Auth`, quiz indexes `[1, 2, 0, 1]`, RFC 3339 seconds, and an object path that contains `/objects/`. `gcloud iam roles describe` and `iam.googleapis.com/v1/roles/...` return no usable count without an account (403). No project was created or changed.

### Factual fixes

- #2: `5,000+ project permissions` → `thousands` in the metric, the change line, and the panel (docs.cloud.google.com/iam/docs/roles-overview says basic roles include thousands of permissions; no authenticated count).
- #2: packets on the editor paths were `denied` → `http`. The links stay `tone: 'red'` with no `style: 'fail'`. Legend `denied / risky` → `denied / blocked`.
- #3 and #4: `roles/storage.objectViewer` counted as 2 permissions → `8 perms` in the body, metric, panel, and step 4 chip (docs.cloud.google.com/iam/docs/roles-permissions/storage lists exactly `resourcemanager.projects.get`, `resourcemanager.projects.list`, `storage.folders.get`, `storage.folders.list`, `storage.managedFolders.get`, `storage.managedFolders.list`, `storage.objects.get`, `storage.objects.list`).
- #3: callout that predefined roles stay tight → Google can add permissions when a service grows (same roles-overview page).
- #6: the successful delete packet was `denied` → `http`. The link stays red with no ✕.
- #7: metric and tag `read only` → `no delete` / `delete denied`. A deny of only object delete does not remove get or list. Eval line `storage.objects.delete` → `storage.googleapis.com/objects.delete` (deny permissions use the v2 `SERVICE_FQDN/RESOURCE.ACTION` form, docs.cloud.google.com/iam/docs/deny-overview). `roles/iam.denyAdmin` moved to the callout as who edits the policy.
- #8: expiry prose `until 2026-06-30` → `before 2026-06-30 UTC`, matching `request.time < timestamp(...)`. Panel comment: at or after `2026-06-30T00:00Z` the condition is denied.
- #9 and recap: predefined link `2 perms` → `8 perms`, sub `includes list`; custom stays `1 perm` (`storage.objects.get` only).

### Learnability edits

Glossary sentences for basic roles, predefined role, least privilege, allow policy, IAM Deny policy, IAM Conditions, and custom role are each one self-contained sentence. Change lines on steps 5–9 were shortened so every line sits above the Back/Next buttons at 1440×900 (the guide scrollport was cutting them). Step 5 body now defines an allow policy and asks the delete question in two short sentences. Step 9’s maintenance sentence is now “Your team updates it when APIs change.”

### Quiz changes

None. Answers stay `[1, 2, 0, 1]`.

### Verification

- `npm run validate -- gcp/iam-basics`: 1 lesson, 10 steps, 0 errors, 0 warnings.
- `npm run content -- gcp/iam-basics --all`: 0 likely mistakes, 0 to review. No `checks.ignore`.
- `npm run facts -- gcp`: 503 mentions, 0 names not in `gcp-reference.json`.
- `node -e` word count: bodies 32–40 words except the recap (74); longest sentence 23 words; no em dashes.
- Desktop shots of steps 2, 3, 5, 6, 7, 8, 9. Phone 390×844 of step 7. Steps 5 and 9 change lists are fully above the buttons. Step 7’s deny permission string fits in the desktop panel. The phone shot shows the left of the 800px stage; Project and the eval panel pan off to the right, which is the existing phone behavior. Shots were under `/tmp/shots-iam-basics` and deleted. Nothing written to `shots/`.

### Open doubts

- Exact `roles/editor` permission count is unpublished here. “Thousands” is the documented phrase, not a measured total.
- 2026 docs also name non-legacy basic roles `roles/admin`, `roles/writer`, and `roles/reader`. They are not in `gcp-reference.json`, so the lesson still defines the legacy three only and does not print those ids.
- Diagram “rw + delete!” on Editor is the default Cloud Storage `legacyBucketOwner` convenience value, which can be removed. It is not an intrinsic `storage.objects.delete` on `roles/editor`.
- The CEL panel still abbreviates `.../objects/invoices/2026/` and does not add `resource.type == "storage.googleapis.com/Object"`. The date comparison matches the prose.
- The v2 deny string follows the documented form. A page that lists `storage.googleapis.com/objects.delete` verbatim was not fetched.
- Principal access boundaries are a third 2026 policy type. This lesson still teaches deny-then-allow, which deny-overview still states.

### Outside-file continuity notes

- `content/gcp/lessons/cloud-storage.js` summarizes `roles/storage.objectViewer` as “read + list”. That is a capability summary, not a count of 2. Not edited.
- `notes/gcp/plan.md` names the group `billing-analysts@nimbus.shop`. This lesson uses `billing@nimbus.shop` throughout. Not edited.
