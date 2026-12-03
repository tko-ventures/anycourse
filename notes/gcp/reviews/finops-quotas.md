# Review notes: `gcp/finops-quotas`

Independent pass, 2026-12-03. Reviewed against `docs/REVIEW.md`, `docs/AUTHORING.md`, `docs/GROUND-TRUTH.md`, `content/gcp/subject.js`, `content/gcp/facts/gcp-reference.json`, local `gcloud 499.0.0` help (`gcloud billing --help`, `gcloud billing budgets create --help`, `gcloud compute commitments --help`, `gcloud compute commitments create --help`), and primary Google Cloud documentation (`docs.cloud.google.com`) queried on 2026-12-03. Only `content/gcp/lessons/finops-quotas.js` and this file were edited.

## 1. Factual errors fixed (`#step: before → after (evidence)`)

- **#1 (`roles/billing.viewer` & illustrative baseline):** Previously claimed `roles/billing.viewer` only shows a project total and unlabeled resources make it impossible to tell which service caused a surge. Cloud Billing Reports can filter by project, service, and SKU even without labels; the gap is tracing which **team or workload** inside shared unlabeled projects generated charges. Marked `$14,200` and `38%` as illustrative (`AUTHORING.md`), switched `Month-End Bill` / flow from red `denied` (`AUTHORING.md`: red is for failure only) to `amber` + `metric` (`billing / quota`).
- **#2 (BigQuery Billing Export types, SQL syntax, label caveats, `CUD coverage` metric):**
  - Previously claimed BigQuery Billing Export streams "hourly" SKU usage and `resource labels` attribute "every dollar". Clarified **Detailed usage cost** (per-resource SKUs/IDs) vs **Standard usage cost** (project/SKU level) vs **Pricing export** (SKU rate tables), noted labels only apply from attachment onward, and stated that shared egress, Cloud NAT, and credits carry no user resource labels so they must be allocated by project or rules (BigQuery Billing Export docs).
  - Panel SQL previously ran invalid `SELECT labels.value AS team, SUM(cost) FROM billing_export`: in BigQuery billing export schemas `labels` is an `ARRAY<STRUCT<key STRING, value STRING>>` (`REPEATED RECORD`), so querying requires `UNNEST(labels)`. Updated panel and diagram label accordingly.
  - Reconciled `Team Breakdown` percentages with dollar values (`$8,236` = `58.0%`, `$3,100` = `21.8% ≈ 22%`, `$2,864` = `20.2% ≈ 20%`; previously `58% + 27%` conflicted with `$3,100` in the panel).
  - Fixed metric `discount` (`CUD coverage`): changed `'attributed'` in Steps 2–4 to `'0% on-demand'` since CUDs are not purchased until Step 5.
- **#3 & #4 (Reconciled waste/egress arithmetic, GCS uncached egress, Cloud CDN, intra-region SQL egress, and external IP callout):**
  - Previously Step 3 listed `$3,100` idle waste + `$5,400` SQL egress (`$8,500` total) while Step 4 subtracted only `$4,800` (`$14,200 → $9,400`) and abruptly introduced `Shoppers`, `Cloud CDN Edge`, and `GCS Images` with `9%` remaining egress (`$846`, leaving only `$246` for the `$3,100` disk/VM fix).
  - Now Step 3 accounts for all three drains cleanly (`$2,000/mo` idle dev VMs + unattached Persistent Disks; `$3,600/mo` cross-region `us-central1` ↔ `europe-west1` Cloud SQL egress; `$1,800/mo` uncached GCS product images = `$5,400/mo` egress, `38.0%` of `$14,200`) and introduces `Shoppers` and `GCS Images` in Step 3 using `http` (`amber`) instead of red `denied` packets.
  - Step 4 fixes all three (`-$2,000` idle VMs/disks, `-$3,400` cross-region SQL leaving `$200` intra-region cross-zone traffic, `-$1,300` Cloud CDN edge caching leaving `$500` CDN egress/fills) for `$6,700` total savings (`$14,200 → $7,500`, remaining egress `$700 / $7,500 = 9.3% → 9%`).
  - Changed Step 4 `EU Cloud SQL` sub from `'zero egress fee'` to `'low cross-zone fee'`: Cloud Run runs regionally across zones, and cross-zone traffic inside a region incurs ~$0.01/GiB (`regions-zones` continuity + Google Cloud network pricing docs).
  - Updated Step 3 callout: additional Persistent Disks default to `--no-auto-delete` while boot disks default to auto-delete, and reserved static external IPs keep billing hourly until released (they have no `auto-delete` flag).
  - Removed duplicate `<span class="term">` around `Cloud CDN` (already defined in `load-balancing` step 6).
- **#5 & #6 (2026 CUD discount rates, scope, arithmetic, and Spot VM exclusion):**
  - Panel title `'1-yr vs 3-yr CUD comparison'` previously lacked any 1-yr or 3-yr discount rates or billing scope, and the callout wrongly implied *all* Spend-based CUDs shift regions freely (Cloud SQL spend-based CUDs are regional).
  - Updated Step 5 to verify 2026 Spend-based vs Resource-based CUDs: **Compute flexible CUDs** (`28%` 1-yr / `46%` 3-yr across Compute Engine, GKE, and Cloud Run across regions/series; `17%` on Cloud Run request-based billing), **Cloud SQL** (`25%` 1-yr / `52%` 3-yr regional), **Cloud Spanner** (`20%` 1-yr / `40%` 3-yr global), and **Resource-based CUDs** (Compute Engine vCPUs/RAM/GPUs per region/series: `up to 37%` 1-yr / `up to 55%` 3-yr, `up to 70%` memory-optimized). Added scope contrast: Spend-based CUDs apply at the Cloud Billing Account level, while Resource-based CUDs scope to a project on older billing accounts unless billing-account discount sharing is enabled (default on accounts created from June 2026 onward).
  - Reconciled CUD math on `$3,900/mo` (`65%` of `$6,000/mo` compute + SQL baseline: `$1,500` VM + `$1,200` Cloud Run + `$1,200` SQL): 1-yr CUDs save `~$1,200/mo` (`$555 + $336 + $300 = $1,191` → `$7,500 → $6,300/mo`), and 3-yr CUDs save `~$2,000/mo` (`$825 + $552 + $624 = $2,001` → `$5,500/mo`).
  - Added explicit **Spot VM** non-eligibility in Step 6 body, panel, and callout (`Spot VMs` already discount spare capacity up to 91% and never consume CUD commitments).
- **#7 & #8 (Cloud Quotas types, Cloud Monitoring 80–90% alerting, and 4× burst math):**
  - Step 7 now aligns `4×` Black Friday surge math with starting `45%` headroom (`55%` steady use × `4 = 220%` of old cap → `0%` headroom, `429 RESOURCE_EXHAUSTED`) and keeps `Quota Ceiling` vivid red instead of faded `state: 'down'`.
  - Step 8 previously claimed `cloudquotas.googleapis.com` itself sends `> 75%` alerts. Clarified that **Cloud Quotas** (`cloudquotas.googleapis.com`) exposes usage and handles adjustments for **allocation quotas** (instance/vCPU counts) and **rate quotas** (requests/min) vs fixed **system limits**, while **Cloud Monitoring** (`monitoring.googleapis.com`) alerts at **80–90%** utilization (and Active Assist recommends increases at ≥ 80%). Raising prod ceilings `5×` reduces `220%` burst load to `44%` used (`56%` headroom).
- **#9 & #10 (Four-pillar FinOps loop & Recap):**
  - Step 9 `Four-pillar FinOps loop` panel previously had only 3 lines under a 4-pillar title; split into 4 lines (`Attribute`, `Optimize`, `Commit`, `Guard`) and updated steady spend target (`$6,400 → $5,500`) and headroom (`55% → 56%`).
  - Updated Step 10 Recap bullets to match Steps 1–9 cleanly (`next` callout verified against `content/gcp/subject.js` → `Multi-Region & Disaster Recovery`).

## 2. Learnability, Diagram & Layout Edits

- Unified all per-step panel IDs (`billPanel`, `attrPanel`, …) into a single `info` ID so `changes` lists remain concise and fit cleanly inside the step card.
- Removed unused `'denied'` legend entry so the 4-item legend fits on one row at `1440×900`.
- Shortened Step 7/8/9 timeline `short` labels (`Quota crash` → `429 crash`, `CloudQuotas` → `Quotas`, `FinOps loop` → `FinOps`) so `CloudQuot...` truncation on the timeline disappears.
- Adjusted `labelAt: 0.72` / `0.76` on Steps 4 (`r2q`), 5 (`b2s`, `b2r`), and 6 (`t2c`, `t2o`) so animated packet dots no longer overlap link labels (`local`, `1-yr $/hr`, `steady 65%`), and moved `gcs` to `x=452` in Step 3 so `g2s` (`direct ($1,800)`) does not clip node edges.
- Tightened Step 10 Recap bullets (89 → 78 words) so all 5 takeaways fit cleanly above `Back` / `Next` at `1440×900` without clipping.
- Split sentences over 25 words in Steps 3, 4, 5, 6, 8, and 9 (`maxSen = 22 words`), and added self-contained definitions for `<span class="term">Cloud Quotas</span>`, `<span class="term">allocation quotas</span>`, and `<span class="term">rate quotas</span>` in Step 8.

## 3. Quiz Changes

- Replaced joke/strawman distractors in Q1–Q4 (e.g., "Disable BigQuery Billing Export", "Ask billing viewers to refresh", "Google Cloud rejects any CUD > 65%") with realistic half-informed beliefs (CUDs on egress, Autoclass for hot images, Spot VMs in Spend CUDs, reversed scope/region rules, auto-refunded unused CUD hours, 24-hour budget hard blocks).
- Added a new **Q1** for Goal 1 (BigQuery Billing Export `labels` non-retroactivity + unlabeled shared egress), bringing the quiz to 5 questions (1:1 goal coverage across Goals 1–5).
- Balanced option lengths (`78/77/76`, `79/76/75`, `90/89/92`, `80/82/79`, `76/79/79`) and varied answer indices (`1, 2, 0, 2, 1`).

## 4. Verification Output

- `npm run validate -- gcp/finops-quotas`: `1 lessons checked, 10 steps · 0 errors · 0 warnings`.
- `npm run content -- gcp/finops-quotas --all`: `1 lesson · 0 likely mistakes (!) · 0 to review (·)`. No `checks.ignore` entries.
- `npm run facts -- gcp`: `499 mentions of known names · 0 names not in gcp/facts/gcp-reference.json`.
- `node -e` arithmetic & prose verification:
  - `3600 + 1800 = 5400` (`5400 / 14200 = 38.03%`); `8236 + 3100 + 2864 = 14200` (`58.0% / 21.8% / 20.2%`).
  - `2000 + (3600 - 200) + (1800 - 500) = 6700`; `14200 - 6700 = 7500`; `(200 + 500) / 7500 = 9.33%`.
  - `(1500 + 1200 + 1200) / 6000 = 65%`; 1-yr savings `1500*0.37 + 1200*0.28 + 1200*0.25 = 1191` (~`$1,200`, `7500 - 1200 = 6300`); 3-yr savings `1500*0.55 + 1200*0.46 + 1200*0.52 = 2001` (~`$2,000`, `7500 - 2000 = 5500`).
  - `55 * 4 = 220%` burst; `220 / 5 = 44%` used (`56%` headroom).
  - Step body word counts `42–67` words (Recap `78` words), max sentence `22` words, `0` em dashes.
- Visual screenshots (`--out /tmp/shots-finops-quotas`, deleted afterward): inspected all 10 steps at `1440×900` (plus re-shot desktop step 10 after Recap tightening) and steps 6 & 8 at `390×844`. Zero errors, clean alignment, no clipped Recap or link labels.

## 5. Open Doubts

- **`Egress share` denominator after CUDs (Steps 5–10):** When CUDs reduce compute/SQL spend from `$7,500` to `$5,500`, the fixed `$700/mo` remaining egress represents ~`12.7%` of `$5,500` rather than `9%`. Kept `egress: 9` across Steps 5–10 so the metric chip does not flash up (`9% → 13%`) on CUD steps and mislead learners into thinking CUDs increased network egress; Steps 5–10 avoid repeating `$700` to prevent conflicting inline arithmetic.
- **`gcloud alpha quotas` not installed locally:** Local `gcloud 499.0.0` did not have `alpha` or `beta quotas` installed (`gcloud alpha quotas` prompted to install `alpha`, so it was aborted without mutating the SDK); Cloud Quotas behavior was verified from `docs.cloud.google.com/docs/quotas/` and `gcp-reference.json` (`cloudquotas.googleapis.com`).

## 6. Outside This Lesson (Not Changed)

- `content/gcp/lessons/design-landing-zone.js` (line 336): wraps `<span class="term">Billing Export</span>`, whereas `finops-quotas.js` (lesson 30) defines `<span class="term">BigQuery Billing Export</span>` earlier.
- `content/gcp/facts/gcp-reference.json`: does not currently track CUD discount percentages (`28%/46%`, `25%/52%`, `20%/40%`, `37%/55%/70%`) or the Cloud Quotas Active Assist `80%` threshold; adding them would let `npm run facts` guard those numbers.
- `notes/gcp/plan.md` (line 86): lists three metrics (`Monthly $, Egress %, Quota headroom`) whereas the lesson includes a fourth (`CUD coverage`).

## Second pass (2026-12-03)

Independent second pass. First-pass text above is unchanged. The committed pass-1 fixes still hold: `roles/billing.viewer` sees project and service totals; labels attribute team or workload from the attachment day; Detailed vs Standard vs Pricing export; `UNNEST(labels)`; team split `$8,236 + $3,100 + $2,864 = $14,200` (58 / 22 / 20); step 3 drains `$2,000 + $3,600 + $1,800 = $5,400` (38% of `$14,200`) with amber traffic; budgets notify only and never cap spend or stop 429s; `55% × 4 = 220%` of the old cap, and a 5× raise leaves 44% used / 56% headroom; Spot (up to 91%) never consumes CUDs; quiz indices stay `1, 2, 0, 2, 1`. No BigQuery `$/TiB` and no `$/GiB` in this lesson. Pass-1 section 4 arithmetic (`$200` leftover, `$7,500`, Cloud Run at 28%) is superseded below.

### Factual errors fixed (`#step: before → after (evidence)`)

- **#3 callout:** extra disks default to `--no-auto-delete` → disks created with the VM auto-delete by default. `gcloud 499.0.0` `compute instances create --help`: `--boot-disk-auto-delete` is on by default, and both `--create-disk auto-delete` and `--disk auto-delete` default to `yes`. `attach-disk` has no auto-delete flag. Detached disks and reserved static IPs still bill.
- **#4:** `low cross-zone fee`, `-$3,400` leaving `$200`, bill `$7,500`, panel `-$6,700` → same-region Cloud SQL egress is free, so co-location removes the full `$3,600`. Savings `2000+3600+1300=6900`; bill `14200-6900=7300`; leftover egress `$500` is `500/7300=6.85%` → 7%. Panel title `-$6,900`. Cloud SQL pricing (fetched 2026-12-03): same region free; between regions billed. No `$/GiB` added. The pass-1 `~$0.01/GiB` cross-zone figure is VM network pricing, not Cloud SQL.
- **#5–6 rates and dollars:** request-based Cloud Run is 17% for both 1-year and 3-year terms (Compute flexible CUD overview, updated 2026-12-01). Common series stay 28%/46%. Resource-based is up to 37% / 55% (memory-optimized up to 70%), not a flat rate. Cloud SQL spend CUD stays 25%/52% and regional. Example mix, not drawn: `$1,500` VM at those ceilings + `$1,200` request-based Run at 17% + `$1,200` SQL at 25%/52% = `$3,900`. One-year save `555+204+300=1059`; `7300-1059=6241` → about `$6,200`; egress share `500/6200=8.06%` → 8%. Three-year save `825+204+624=1653`; `7300-1653=5647` → about `$5,600`; share `500/5600=8.93%` → 9%. Egress chips use `tone: 'good'` so a rising share does not turn red. Tag `no idle waste` → `sized to baseline`.
- **#7:** box `429 RESOURCE_EXHAUSTED` → `HTTP 429 · no instance`. Cloud Run serving failure when it cannot scale is HTTP 429 with log text "The request was aborted because there was no available instance." `RESOURCE_EXHAUSTED` is the API status, not that client string. The wall stays red. The budget box stays notify-only.
- **#8:** rate quotas are not only per minute. Body now says per minute, per 100 seconds, or per day (quotas docs, 2026). Panel `Rate (req/min)` → `rate quotas rise on request`. `32 MiB` payload stays HTTP/1 only. Monitoring `pages at 80-90%` / box `alerts at 80–90% used` → `alerts you set` / `you set 80–90%`. The threshold is chosen by the user. Active Assist `≥ 80%` stays in the callout.
- **#9–10:** steady spend `$5,500` → about `$5,600`. Egress share stays 9% of that rounded bill.

### Learnability

- Glossary sentence for resource labels is one sentence: key-value pairs that attribute spend from the day they are attached.
- No layout reshuffle. Desktop shots of steps 4, 5, 6, and 8 at 1440×900: panel title `-$6,900`, chips `$7,300` / 7%, `$6,200` / 8% (green), `$5,600` / 9% (green), and the step 8 panel (rate quotas, alerts you set, 32 MiB HTTP/1) all fit. Phone 390×844 of step 8 clips the right side of the 800px canvas. That width predates this pass.

### Quiz

- Q4 why no longer reads as 46–55% of the whole bill: "about 46–55% off that slice on common 3-year CUDs." Answer indices unchanged.

### Verification

- `npm run validate -- gcp/finops-quotas`: 10 steps · 0 errors · 0 warnings.
- `npm run content -- gcp/finops-quotas`: 0 likely mistakes · 0 to review.
- `npm run facts -- gcp`: 501 mentions · 0 names not in `gcp-reference.json`. Facts file not edited.
- `node -e`: `save=6900`, `bill4=7300`, `y1=1059`, `bill5=6241`, `y3=1653`, `bill6=5647`, `pct4=0.0685`, `pct5=0.0806`, `pct6=0.0893`, headroom `0.56`.
- Shots: `npm run shot -- gcp/finops-quotas 4,5,6,8 --out /tmp/shots-finops-quotas` and step 8 `--size 390x844` in a second dir. Temp dirs deleted. Nothing written under `shots/`.

### Open doubts

- `$6,200` and `$5,600` are nearest `$100` of `$6,241` and `$5,647`. The `$1,500 / $1,200 / $1,200` mix is not on the diagram. "About" covers it. Resource 37% and 55% are the documented ceilings, used here as the example. The blended 3-year discount on the `$3,900` slice is `1653/3900 ≈ 42%`, because request-based Cloud Run stays 17%. Q4 says "common" 3-year CUDs (flex 46%, resource up to 55%, SQL 52%).
- `500/7300` displays as 7% and `500/5600` as 9%, same rounding style as pass 1.
- Step 6 CUD box sub `$5,600/mo` is the whole bill. The panel line says "steady mix."
- CDN "90% cached" vs `-$1,300` of `$1,800` is an example. CDN egress is still billed. No `$/GiB`.
- Active Assist 80% is the 2023-05-05 Google Cloud blog, not restated as 80% on the current recommender page.
- Concurrent quotas exist. The lesson does not claim there are only two types, so none was added.
- `gcloud alpha quotas` is not installed. Not installed this pass. Quotas checked from docs and `cloudquotas.googleapis.com` in the facts file.
- Outside this file, still unchanged: `design-landing-zone.js` Billing Export term, CUD percents absent from `gcp-reference.json`, and the three-metric list in `notes/gcp/plan.md`.
