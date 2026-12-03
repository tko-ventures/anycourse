# Review Notes: `gcp/apis-gcloud-billing`

Reviewer pass against `docs/REVIEW.md`, `docs/AUTHORING.md`, `docs/GROUND-TRUTH.md`, `content/gcp/subject.js`, `content/gcp/facts/gcp-reference.json`, local `gcloud 499.0.0`, and Google Cloud (2026) primary documentation.

## 1. Factual Checks & Fixes

- **#3–#6 (`Spend guard` & `Monthly spend` narrative consistency):**
  - Steps 3–5 previously showed `Spend guard: linked`, even though Cloud Billing Account linking and budgets are introduced in Step 6 (`"Paid APIs refuse to run without a Cloud Billing Account attached"`), and Step 3 never mentioned `$120` or `18%` quota in `body`. Changed Steps 3–5 `billing` (`Spend guard`) to `'no budget'` (billing exists for deployment, with no spend guard configured yet) and added a concise baseline sentence in Step 3 explaining 18% quota and ~$120/month spend.
  - Step 6 previously bumped `Monthly spend` `280 → 310 $` for no architectural reason when attaching labels and configuring a `$500` budget; kept `spend: 280` across Steps 4–6 and returned to `280` in Steps 9–10 (`120 → 280 → 840 → 280`).
- **#4 (`QUOTA_EXCEEDED` / `429`):** Clarified Step 4 prose to `"until it hits its regional instance quota and returns 429 (<code>QUOTA_EXCEEDED</code>)"` (Cloud Run returns HTTP 429 when max-instances/regional quota is exhausted; GCP APIs return 429 `RESOURCE_EXHAUSTED` / `QUOTA_EXCEEDED`).
- **#5 (`VPC rules` is an adjustable quota, not a fixed system limit):** Step 5's `Quotas vs System Limits` panel listed `VPC rules` alongside `payload` and `URI size` as a fixed system limit. Total VPC firewall rules per network is an adjustable project quota (`FIREWALLS`), whereas Cloud Run's HTTP/1 `32 MiB payload` cap and max URI size are fixed unchangeable system limits (evidence: `cloud.google.com/vpc/docs/quota` and `cloud.google.com/run/quotas`). Replaced `VPC rules` in the panel and Step 5 body with `32 MiB payload`.
- **Verified against `gcloud 499.0.0` & `gcp-reference.json`:**
  - Verified `run.googleapis.com`, `sqladmin.googleapis.com`, `serviceusage.googleapis.com`, `cloudquotas.googleapis.com`, `cloudbilling.googleapis.com`, `billingbudgets.googleapis.com`, and `pubsub.googleapis.com` in `gcp-reference.json`.
  - Verified `gcloud billing projects link --help` (confirms unlinking or associating with a closed billing account immediately shuts down paid project resources) and `gcloud billing budgets create --help` (confirms `current-spend` vs `forecasted-spend` threshold rules such as `0.50`, `0.90`, `1.00`, notification-only behavior).
  - Verified `next` callout points to `Principals, Roles & Policy Inheritance`, matching Module 02's first lesson (`iam-basics`) in `content/gcp/subject.js`.

## 2. Learnability, Diagrams & Continuity Edits

- **#2, #3, #4, #6, #7, #8, #9 (`changes` accuracy):** Updated `changes` lines on every affected step to match added/removed diagram nodes (`Console`/`Terraform` hidden in Step 2; `APIs enabled`/`Quota used` listed in Step 3; `Baseline spend` → `Monthly spend` in Step 4; `gcloud CLI`/`Cloud Quotas`/panel removal listed in Step 6; `Spend guard` transition listed in Step 7; `Pub/Sub Topic`/`Cloud SQL API`/`Billing Account`/spike panel listed in Step 8; all replaced/restored nodes listed in Step 9).
- **#5 (Avoid node teleportation):** Previously Step 5 deleted `apiGw` (`Cloud Quotas`) from the center column and mutated `cli` (`x=96`) into `Cloud Quotas`. Restored consistent left-to-right columns (`cli` as `gcloud CLI` at `x=76` → `apiGw` as `Cloud Quotas` at `x=282` → `proj` at `x=605` containing stacked `runApi` and `sqlApi`), leaving clear room for the `raise cap` link label above `Quotas vs System Limits` (`y=405`).
- **#6 & #7 (`budget` term timing & Glossary definition):** Removed early un-glossed use of the word `budget` in Step 6 prose (`$500 monthly alert threshold`) so Step 7 defines `<span class="term">budget</span>` at first text appearance with a self-contained glossary definition (`"the $500 budget (an alerting threshold, not a hard cap)"`).

## 3. Quiz Changes

- **Q1:** Wrapped `*.googleapis.com` in `<code>` in `why` for consistent formatting.
- **Q2:** Expanded option 2 (`'Ask support to raise fixed hardware system limits'` → `'Ask support to raise fixed architectural system limits'`) for tighter length balance (`64/57/54`).
- **Q4:** Replaced `'Tagging services with env=prod and team=checkout labels'` (which conflated GCP IAM Tags with billing Labels and wasn't an automated guardrail) with `'Capping regional Cloud Run instances tightly in a separate dev project'`, and balanced option 2 (`70/71/68` chars). Answer distribution remains `1, 0, 2, 1`.

## 4. Verification Output

- `npm run validate -- gcp/regions-zones gcp/apis-gcloud-billing`: `✓ gcp/apis-gcloud-billing (10 steps)` — `0 errors · 0 warnings`.
- `npm run facts -- gcp`: `97 mentions of known names · 0 names not in gcp/facts/gcp-reference.json`.
- `npm run content -- gcp/apis-gcloud-billing --all`: `1 lesson · 0 likely mistakes (!) · 0 to review (·)`.
- `node -e` prose/quiz check: body 30–76 words/step, max sentence 22 words, quiz option lengths `61/64/62`, `64/57/54`, `53/58/66`, `70/71/68`.
- Visual inspection of `gcp--apis-gcloud-billing--{1..10}.png` (post-edit `3..10`) and mobile `390x844` (`step 5`): clean alignment, no overlapping labels or out-of-bounds nodes.

## 5. Open Doubts

- None.

## Second pass (2026-12-03)

Independent second-pass verification against `docs/REVIEW.md`, `docs/AUTHORING.md`, `docs/GROUND-TRUTH.md`, `content/gcp/subject.js`, `content/gcp/facts/gcp-reference.json`, `content/gcp/pages/cheatsheet.js`, `notes/gcp/reviews/finops-quotas.md`, `notes/gcp/reviews/design-landing-zone.md`, local `gcloud 499.0.0` (`gcloud services --help`, `gcloud services enable --help`, `gcloud services list --help`, `gcloud services disable --help`, `gcloud run deploy --help`, `gcloud billing --help`, `gcloud billing projects link --help`, `gcloud billing projects unlink --help`, `gcloud billing budgets create --help`), and 2026 primary Google Cloud docs (`cloud.google.com/run/quotas`, `cloud.google.com/docs/quotas`, `cloud.google.com/service-usage/docs/enabled-services`, `cloud.google.com/billing/docs/how-to/labels`, `cloud.google.com/billing/docs/how-to/budgets`).

### Prior Fixes Held & Re-Verified
- Confirmed all Pass 1 fixes remain intact: `Spend guard` progression (`none → no budget → alerts → alerted → notify-only → quota + alerts`), `Monthly spend` progression (`0 → 120 → 280 → 840 → 280`), `QUOTA_EXCEEDED` / `429` handling, `Quotas vs System Limits` panel and column continuity (`x=76 → 282 → 605`), `budget` `<span class="term">` timing in Step 7, `changes` accuracy across Steps 2–9, `next` callout pointing to `Principals, Roles & Policy Inheritance` (`iam-basics`), and Q1–Q4 structure/balance (`[1, 0, 2, 1]`).
- Recomputed prose/quiz metrics (`node -e`): body 32–79 words/step, max sentence ≤ 24 words, 0 em dashes, summary 102 chars, quiz option lengths `61/64/62`, `64/57/54`, `53/58/66`, `70/71/68`.

### Additional Issues Found & Fixed
- **#4 (`quotas` scope):** Clarified `"per project (often per region)"` (instead of implying all GCP quotas are regional, since API rate limits and several project limits are global per project while Cloud Run/compute caps are regional) and kept prose concise so `WHAT CHANGED` stays unclipped at `1440×900`.
- **#5 (`system limits` accuracy):** Clarified Cloud Run’s `32 MiB` payload limit applies specifically to `HTTP/1` (`cloud.google.com/run/quotas`; HTTP/2 requests have no body limit), and replaced vague `max URI size` in the `Quotas vs System Limits` panel with verified fixed Cloud Run system limit `60 min timeout` (`3600 s`, matching `gcp-reference.json` `cloud-run.timeout`).
- **#6 (`labels` billing semantics, glossary definition, and diagram tag continuity):** Replaced `"to split invoices"` (labels do not split a Cloud Billing Account’s consolidated invoice into separate invoices; they attribute/break down costs in Billing Reports and BigQuery Billing Export) with a self-contained definition of `<span class="term">labels</span>` (`key-value pairs such as env=prod and team=checkout, to attribute spend in billing reports`), and updated the `Billing Account` pill from `'budget $500'` to `'$500 alert'` so `budget` still appears first in Step 7’s definition.
- **Quiz Q4 (project-name continuity):** Aligned `nimbus-prod` → `checkout-prod` to match Steps 1–7 and Q1.

### Verification & Screenshots (Post-Edit)
- `npm run validate -- gcp/apis-gcloud-billing`: `✓ gcp/apis-gcloud-billing (10 steps) · 0 errors · 0 warnings`.
- `npm run content -- gcp/apis-gcloud-billing`: `1 lesson · 0 likely mistakes (!) · 0 to review (·)`.
- `npm run facts -- gcp`: `506 mentions of known names · 0 names not in gcp/facts/gcp-reference.json`.
- Desktop (`all`) + phone (`4,8 --size 390x844`) PNGs in `/tmp/shots-apis-gcloud-billing` (inspected desktop first, then phone, then deleted `/tmp/shots-apis-gcloud-billing`): clean alignment, unclipped `WHAT CHANGED` and Recap bullets, no overlapping labels.

### Open Doubts & Outside-File Items
- **Open doubts:** None.
- **Outside-file items (not edited):** `notes/gcp/plan.md` line 137 refers to the lesson’s example project as `nimbus-checkout-prod`, whereas the lesson (and `design-landing-zone.js`) uses `checkout-prod`. Also Q1–Q4 (`4` questions across `5` goals, matching Module 1’s other lessons) leave Goal 4 (`Cloud Billing Accounts and labels`) untested directly in the quiz.
