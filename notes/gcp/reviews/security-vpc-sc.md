# Review Notes: `gcp/security-vpc-sc`

Independent review pass (2026-12-03) against `docs/REVIEW.md`, `docs/AUTHORING.md`, `docs/GROUND-TRUTH.md`, `content/gcp/subject.js`, `content/gcp/facts/gcp-reference.json`, local `gcloud 499.0.0` / `bq 2.1.9` CLI help, and Google Cloud primary documentation (`cloud.google.com`). Only `content/gcp/lessons/security-vpc-sc.js` and this notes file were edited.

## 1. Factual Checks & Fixes (`#step: before → after (evidence)`)

- **#1–#2, #10 & Quiz Q3 (BigQuery Data Access audit logs default enablement & all 4 audit log types):**
  - Before: Step 1 claimed `"Data Access : table & object reads -> off by default"` (`audit: 'admin only'`, `dataReads: 'BigQuery / GCS Reads · not logged yet'`), Step 2 stated `"security enables opt-in Data Access audit logs on BigQuery and Cloud Storage"`, and Quiz Q3 asked why security could not see who queried BigQuery rows (`"Data Access logs require opt-in"`).
  - After: Corrected against `cloud.google.com/logging/docs/audit` and `logging/docs/audit/configure-data-access`: **Admin Activity** and **System Event** audit logs stay always on and free for 400 days in `_Required` (cannot be disabled or excluded); **Policy Denied** audit logs run by default in `_Default` (30-day default retention, billed past free tier); **Data Access** audit logs are disabled by default for most services **except BigQuery**, where Data Access logs are enabled by default. Step 2 now enables opt-in Data Access logs on **Cloud Storage** (`prod-invoices`), noting both log to `_Default` (30 days, `$0.50/GiB` after `50 GiB/project/month` free). Reused `gcs` node id from Step 1 (`state: 'dim'`) into Step 2 (`teal`) and changed `audit` metric to `'defaults on'` → `'all + GCS'`.
- **#4 (Cloud Armor policy scope, response codes, ModSecurity & Adaptive Protection):**
  - Before: Step 4 called the attached policy an `"edge WAF policy"` and labeled dropped traffic `'403 drop'`.
  - After: Distinguished backend security policies (`compute.securityPolicies`, `CLOUD_ARMOR` attached to the Global External ALB backend service) enforcing per-IP rate limits (`throttle` → `429`), preconfigured **OWASP ModSecurity** WAF rules (`403`), `--preview` mode, and ML-based **Adaptive Protection** at Google edge PoPs/GFEs (matching `load-balancing` and `gcloud compute security-policies rules create --help` / `backend-services update --help`). Updated `b2a` link label to `'429 / 403 drop'`.
- **#5 (`bq cp` BigQuery table identifier syntax):**
  - Before: `exfilPanel` showed `! attacker calls bq cp nimbus-prod.orders attacker-proj.leak` (missing dataset vs project colon separator; `bq cp` interprets `a.b` as `dataset.table` in the default project).
  - After: Fixed to `! bq cp nimbus-prod:sales.orders attacker-proj:leak.orders`, and clarified that the attacker uses a job in `attacker-proj` with the stolen `roles/bigquery.dataViewer` token on `nimbus-prod` (`bq help cp` + BigQuery audit/IAM docs).
- **#7 (VPC-SC Access Levels, Ingress/Egress rules & 403 response):**
  - Added coverage of **access levels** (IP subnetworks, device posture, caller identity conditions) and directional **ingress/egress rules** alongside `accesscontextmanager.googleapis.com` and `roles/accesscontextmanager.policyAdmin`, and noted `403 PERMISSION_DENIED` + Policy Denied audit logging (`gcloud access-context-manager perimeters create --help`, `levels create --help`).
- **#8 (Continuity with `vpc-subnets` & `restricted.googleapis.com` vs `private.googleapis.com`):**
  - Linked back to Private Google Access (PGA) from *Global VPC & Regional Subnets*, clarified `restricted.googleapis.com` (`199.36.153.4/30`, VPC-SC supported APIs only; blocks unsupported APIs) vs `private.googleapis.com` (`199.36.153.8/30`, allows non-VPC-SC APIs), and renamed `pub` node from `'Public Google APIs'` to `'Unsupported APIs'` (`non-VPC-SC blocked`).
- **#9 (Dry-run CLI & log filter):**
  - Added `gcloud access-context-manager perimeters dry-run create / enforce` and Policy Denied audit log details (`dryRun: true` in `_Default`, verified via `gcloud access-context-manager perimeters dry-run --help` and `vpc-service-controls/docs/dry-run-mode`).
- **Next-lesson pointer (`#10`):** Verified `next` callout points to `Cost Control, CUDs & Quotas` (`finops-quotas`), matching `content/gcp/subject.js`.

## 2. Learnability & Visual Edits

- **#1–#2 (Smooth node continuity & ghost overlap fix):** Reused `gcs` node id in Step 1 (`state: 'dim'`) and Step 2 (`teal`) so `GCS Buckets` transitions in place instead of colliding with a fading `dataReads` box.
- **#4, #6, #7 (Glossary term definitions & forward references):** Self-contained definitions for `OWASP WAF rules`, `credential exfiltration` (removed em-dash phrasing; replaced premature `"service perimeter"` in Step 6 callout with `"API boundary"`), `access levels`, and `ingress/egress rules`. Updated legend `token` label from `'stolen token / VIP'` to `'IAM token / VIP'`.
- **#5, #7, #8 (Diagram label & link routing fixes):**
  - `#5`: Moved `attacker` (`x=116`), `api` (`x=412`), `prodZone` (`x=682, w=200`), and `a2b` `labelAt: 0.30` so `'read PII'` stays clear of the `nimbus-prod` zone border.
  - `#7`: Separated `a2b` (`toShift: -54`, `'403 ingress'`) and `b2e` (`fromShift: 86`, `'403 egress'`) into non-overlapping horizontal links; tuned `c2b`/`c2g` (`fromShift: ∓12`, `mid: 0.35`, `labelAt: 0.72`) so `'allow'` pills sit clear of box corners.
  - `#8`: Set `v2g` `mid: 0.72, labelAt: 0.78` so `'GCS ok'` routes cleanly past `Unsupported APIs` without colliding with its `state: 'down'` badge.
- **#10 (Recap sidebar fit):** Trimmed Recap bullets (`73` words total) so all five takeaways render unclipped above the action bar at `1440×900`.
- **Prose checks:** Body `39–73` words/step, max sentence `≤ 25` words, zero em dashes, zero ASCII `->` in prose/changes.

## 3. Quiz Changes

- **Q1–Q5 (`answer` indices `[1, 2, 0, 2, 1]`):**
  - Added Q4 testing `restricted.googleapis.com` (`199.36.153.4/30`) vs `private.googleapis.com` (`199.36.153.8/30`) for Goal 4, mapped explicit `goal: 0..4` across all five goals.
  - Rewrote Q3 around Cloud Storage Data Access (off by default) vs Admin Activity and BigQuery Data Access (on by default).
  - Replaced weak distractors in Q1, Q2, and Q5 with realistic misconceptions and balanced option lengths (`66/68/66`, `69/68/68`, `69/68/70`, `66/67/69`, `68/68/67`).

## 4. Verification

- `npm run validate -- gcp/security-vpc-sc`: `10 steps · 0 errors · 0 warnings`.
- `npm run content -- gcp/security-vpc-sc --all`: `1 lesson · 0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore`).
- `npm run facts -- gcp`: `499 mentions of known names · 0 names not in gcp/facts/gcp-reference.json`.
- Inspected all 10 desktop screenshots (`1440×900`) and phone screenshots (`3,7` at `390×844`) in `/tmp/shots-security-vpc-sc`, then removed `/tmp/shots-security-vpc-sc`.

## 5. Open Doubts & Outside-File Items

- **Open doubts:** None.
- **Outside-file items (not edited):**
  - `content/gcp/facts/dump-facts.mjs` / `gcp-reference.json`: `logging.googleapis.com` default currently notes only `'Admin Activity audit logs always on'`; future refreshes could mention System Event, Policy Denied, and BigQuery Data Access default-on behavior, and `notes/gcp/plan.md` line 85 still lists earlier draft metric names (`Blocked reqs, Exfil verdict, Audit trail`) instead of (`Audit trail, Edge WAF, Exfil verdict, Perimeter mode`).
  - `content/gcp/lessons/design-analytics-pipeline.js` line 354 (`bq cp out?`) uses abbreviated notation rather than full `project:dataset.table` syntax; left untouched.
