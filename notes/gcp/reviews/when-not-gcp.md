# Review notes: `gcp/when-not-gcp`

Independent review pass, 2026-12-03. Reviewed against `docs/REVIEW.md`, `docs/AUTHORING.md`, `docs/GROUND-TRUTH.md`, `content/gcp/subject.js`, `content/gcp/facts/gcp-reference.json`, and earlier review notes (`choosing-compute.md`, `cloud-run.md`, `gke-architecture.md`, `cloud-spanner.md`, `cloud-sql-alloydb.md`, `dataflow-pipelines.md`, `security-vpc-sc.md`, `multi-region-dr.md`, `finops-quotas.md`, `bigquery-modeling.md`, `org-policies-kms.md`), plus local `gcloud 499.0.0` help (read-only) and Google Cloud documentation fetched via web search on the review date. Only `content/gcp/lessons/when-not-gcp.js` and this file were edited.

## 1. Factual Checks & Fixes (`#step: before → after (evidence)`)

- **#3 & #8 (Cloud Run sidecar support vs GKE reasons):**
  - Before: #3 callout claimed *"Kubernetes clusters buy portability and sidecar control at the price of cluster upgrades..."*, and #8 panel claimed `Cloud Run -> GKE : sidecar mesh / custom K8s CRDs` (plus undefined `K8s CRDs` in #8 body).
  - After: Fixed to match `choosing-compute.md` and Cloud Run multi-container docs (`cloud.google.com/run/docs/configuring/services/containers`, `gcloud run deploy --help` `--container` / `--depends-on`): Cloud Run natively supports multi-container sidecars. #3 callout now says *"Cloud Run supports sidecar containers too. Choose GKE only when you need the Kubernetes API, Helm charts, or node access"*; #8 body says *"the Kubernetes API"* and #8 panel says `Cloud Run → GKE : Kubernetes API, Helm, or node access`.
- **#3 (GKE Standard node upgrades & OCI jargon):**
  - Before: Claimed GKE Standard *"forces node upgrades"* and labeled `3 HTTP APIs` sub as `'stateless OCI apps'`.
  - After: As verified in `gke-architecture.md` and `choosing-compute.md`, Standard enables node auto-upgrade and auto-repair by default in release channels; the real overhead is billing idle node VMs, sizing node pools, and cluster management fees (`$0.10/hr` per cluster; `$74.40/mo` free tier credit excludes regional clusters per GKE pricing docs). Replaced `'stateless OCI apps'` with `'stateless containers'`.
- **#2 (Cloud Spanner vs Cloud SQL Regional HA — scale, PG interface, failover time):**
  - Before: Claimed Spanner *"costs far more at small scale ($2,800/mo illustrative)"*, panel `! Spanner shines > 10 TB or global writes; costly under 1 TB`, and `+ Cloud SQL Regional HA gives < 60 s failover + full Postgres`.
  - After: Cloud Spanner supports granular 100-PU increments (0.1 node, ~1 TiB/100 PUs, up to 10 TiB/node), while its PostgreSQL interface implements a subset that omits extensions and user-defined stored procedures (`cloud-spanner.md` & Spanner PG docs). Clarified the `$2,800/mo` illustrative figure as a multi-node Spanner setup that omits PostgreSQL extensions, updated #2 callout to mention Cloud SQL scales up to `64 TB` in one region (`cloud-spanner.md`), and aligned failover time from `< 60 s` to `~60 s` (matching `cloud-sql-alloydb.md` and Cloud SQL HA docs: *"approximately 60 seconds"*).
- **#5 & #10 (Multi-zone HA failover timing, `"GCS snapshots"`, `"zero-second"` / `"zero-RTO"` failover, and `$150/mo` breakdown):**
  - Before: #5 claimed *"zero-second multi-continent failover"*, *"cross-region GCS snapshots"*, and callout *"Multi-zone failover within one region takes milliseconds over < 2 ms fiber"*; #10 said *"zero-RTO"*.
  - After: Cloud SQL Regional HA zonal failover takes ~60 seconds (`cloud-sql-alloydb.md`), and even multi-region Spanner + Global ALB failover has **seconds** of RTO (`multi-region-dr.md`), never milliseconds or zero-second RTO. Rewrote #5 callout to state that zones sit `< 2 ms` apart without cross-ocean egress or split-brain risks, replaced `"zero-second"` / `"zero-RTO"` with *"multi-region failover"* / *"regional reach"*, replaced `"GCS snapshots"` with *"EU backup storage"* (`EU GCS`), and clarified `$150/mo` as incremental HA cross-zone egress plus EU backup storage so `$420 + $180 + $95 + $150 = $845` does not double-count.
- **#6 (VPC-SC vs Org Policies pricing and enforcement):**
  - Clarified both Org Policies (`orgpolicy.googleapis.com`) and VPC Service Controls (`accesscontextmanager.googleapis.com`) carry `$0` in policy fees; day-1 strict VPC-SC causes `403` operational disruption to CI, Console tools, and partner jobs until dry-run testing and access levels/ingress-egress rules are ready (`security-vpc-sc.md`, VPC-SC docs).
- **#8 (Unsourced `'90% of teams'` claim & RPO phrasing):**
  - Before: `Lean Default Stack` sub read `'$845/mo · 90% of teams'`, and body said *"multi-continent RPO hits zero"*.
  - After: Replaced unsourced `90% of teams` with `'$845/mo · start lean'` and rewrote *"multi-continent RPO = 0 writes"*.
- **#9 & #10 (Diagram ownership of `$150` backups and lean ratio):**
  - Moved `$150` from `IAM + Org Policies` (`sub: '$0 · keyless + GCS $150'`) onto `regZone` (`sub: 'HA + EU backups $150'`), and changed `guard` `sub` to `'$0 policy · keyless + WIF'`. Updated `~10x leaner` → `~11× leaner` (`9200 / 845 = 10.89`).
- **Red only for real failure (`AUTHORING.md`) & `style: 'fail'` rule:**
  - Before: Step 1 used `tone: 'red'` + `kind: 'denied'`, Steps 2–5 used `style: 'fail'` + `tone: 'red'` + `kind: 'fail'` for choices that work but are costly/overbuilt, and Step 7 used `tone: 'red'` for `Heavy Stack A`.
  - After: Switched legend entry `denied` → `['txn', 'overbuilt / costly']` and kept `['fail', '403 blocked']`. Steps 1–5 and Step 7 now use `amber` (`style: 'dashed', tone: 'amber'`, `kind: 'txn'`, `>` panel lines), reserving red `style: 'fail'` + `kind: 'fail'` strictly for Step 6 (`Day-1 Strict VPC-SC` → `403 CI breaks`).
- **Final lesson closing callout (`AUTHORING.md`):**
  - Verified Step 10 Recap keeps `{ kind: 'insight', ... }` with no `kind: 'next'` callout.

## 2. Learnability, Terms & Visual Edits

- **Duplicate & undefined `<span class="term">` terms:**
  - Removed duplicate `<span class="term">` tags already defined in earlier lessons: `Regional HA` (`cloud-sql-alloydb`), `Cloud Run` (`cloud-run`), `materialized views` (`bigquery-modeling`), and `Org Policies` (`org-policies-kms`).
  - Rewrote defining sentences for the four terms kept in `when-not-gcp` so every Glossary entry is self-contained: `over-engineering` (#1), `scheduled queries` (#4), `Multi-zone HA` (#5), and `scale threshold` (#8).
- **Timeline labels & ASCII arrows:**
  - Shortened truncated Step 2 `Spanner trap` → `DB trap` and Step 8 `Upgrade test` → `Thresholds` so all 10 timeline labels render without `...` at `1440×900`.
  - Replaced ASCII `->` with `→` in #3 (`scale 0 → N`) and #8 panel (`→`), and `~10x` with `~11×`.
  - Normalized `freshness SLA` → `freshness SLO` in #7 callout for consistency with `observability`.
- **Diagram spacing, packet collisions & `changes`:**
  - Added `labelAt: 0.76` on #2–#7 elbow links so labels ride above horizontal segments instead of colliding with packet dots and red `✕` markers.
  - Adjusted Step 8 node positions (`ask` `x=106`, `simple` `x=370`, `heavy` `x=686`) so `phase 1` and `scale trigger` clear all boxes.
  - Extracted shared `leanScene()` helper for Steps 9 and 10, widened `regZone` (`x=306, w=466`), shifted `run` (`x=160`), `sql`/`bq` (`x=426`), `guard` (`x=694`), and set `toShift: ∓12` + `labelAt: 0.20–0.28` so `ACID`, `events`, `policy`, and `audit` avoid overlapping nodes, packets, or each other.
  - Rewrote `changes` in #2–#9 to reflect reused node IDs (`ask`, `heavy`, `simple`, `info`) concisely.
  - Tightened Step 10 Recap bullets (`95 → 62` words) so all 5 bullets and the `CHECK YOURSELF` header fit cleanly above `Back` / `Finish` at `1440×900` without clipping.

## 3. Quiz Changes

Rewrote and expanded quiz from 4 questions (with strawman distractors like *"GKE forbids running containerized REST endpoints over HTTPS"*) to 5 scenario-based questions (`answer` indices `1, 2, 0, 1, 2`; option lengths `75/77/77`, `76/76/78`, `71/69/71`, `76/78/77`, `77/79/77`):
- **Q1:** Cloud SQL Regional HA vs Cloud Spanner (PG extensions + intra-region RPO = 0 vs Spanner wire interface / cross-continent HA misconceptions).
- **Q2:** Cloud Run vs GKE Standard including sidecar containers (supports multi-container sidecars & scale-to-zero vs K8s API / idle-node-waiver misconceptions).
- **Q3:** BigQuery scheduled queries + materialized views vs 24/7 Dataflow Streaming Engine (vs "scheduled queries are compute-free" / "MVs always full-scan base tables").
- **Q4:** Single-region multi-zone HA vs Active-Active dual-region (vs "multi-zone survives region outage" / "no cross-zone egress & keeps connections open").
- **Q5:** Foundational Projects + IAM + Org Policies before dry-run VPC-SC and scale-triggered upgrades.

## 4. Verification

- `npm run validate -- gcp/when-not-gcp`: `10 steps · 0 errors · 0 warnings`.
- `npm run content -- gcp/when-not-gcp --all`: `1 lesson · 0 likely mistakes (!) · 0 to review (·)`. No `checks.ignore`.
- `npm run facts -- gcp`: `508 mentions of known names · 0 names not in gcp/facts/gcp-reference.json`.
- `node -e` arithmetic & prose check:
  - Heavy sum `2800 + 1100 + 1400 + 3900 = 9200`; Lean sum `420 + 180 + 95 + 150 = 845`; ratio `9200 / 845 = 10.89` (`~11×`); savings `9200 - 845 = 8355`.
  - Summary `107` chars; step bodies `37–50` words (Recap `62` words); max sentence `24` words; zero em dashes; zero ASCII `->`.
- Screenshots: inspected all 10 desktop PNGs (`1440×900`, re-shot and re-inspected Steps 9–10 after Recap/link adjustments) and phone PNGs (`6,9` at `390×844`) in `/tmp/shots-when-not-gcp`; removed `/tmp/shots-when-not-gcp` afterward.

## 5. Open Doubts & Outside-File Items (Not Changed)

- **Open doubts:**
  - Monthly dollar figures (`$9,200`, `$2,800`, `$1,100`, `$1,400`, `$3,900`, `$420`, `$180`, `$95`, `$150`, `$845`) remain explicitly labeled as illustrative scenario budgets; actual bills vary by instance sizing, Spanner Processing Units/edition, query TiB scanned, and egress volume.
  - Because `goals` has 6 items and `AUTHORING.md` specifies 3–5 quiz questions, `quiz[].goal` is omitted (matching `multi-region-dr.js`, `cloud-run.js`, and `choosing-compute.js`); Q5 covers both Goal 5 and Goal 6.
- **Outside-file items (not edited):**
  - `content/gcp/pages/cheatsheet.js`: lines `39` and `168` still list sidecars as a reason for GKE (already noted in `choosing-compute.md`), and line `80` states `< 10 TB` Spanner pricing broadly.
  - `content/gcp/lessons/design-web-platform.js` (lines `82`, `149`, `278`) and `design-landing-zone.js` (`107`, `184`, etc.) still re-wrap terms already defined in earlier modules (`Cloud Run`, `Regional HA`, `Cloud Spanner`, `Organization Policy`, `Shared VPC`).
  - `content/gcp/facts/gcp-reference.json`: does not currently track Spanner 10 TiB/node or 100-PU granularity, Cloud SQL 64 TB max storage / ~60 s HA failover, or GKE `$0.10/hr` cluster management fee / `$74.40` monthly credit rules.

## Second pass (2026-12-03)

Checked against the corrections that landed in `choosing-compute`, `cloud-spanner`, `gke-architecture`, `cloud-sql-alloydb`, `regions-zones`, `multi-region-dr`, `dataflow-pipelines`, `bigquery-architecture`, `finops-quotas`, and `security-vpc-sc`. Did not edit those lessons. Budgets, CUDs, Spot, and the BigQuery on-demand rate are not in this lesson (no `$6.25` conflict). Autopilot-for-GPUs is not claimed here. Sidecars were already not a reason to leave Cloud Run.

### Factual fixes (`#step: before → after (evidence)`)

- **#2, #8, recap, goal 1, quiz 1: “under ~10 TB” as the switch to Spanner.** Before: callout “Save Cloud Spanner for > ~10 TB”, panel “Spanner fits > 10 TB”, step 8 “global active-active ACID”. After: about 10 TB is this course’s rule of thumb, not a limit (`cloud-spanner` step 9). One node allots 10 TiB (`cloud.google.com/spanner/docs/compute-capacity`, fetched 2026-12-03: 10 TiB per node at 1000 PUs; 1024 GiB per 100 PUs below that). Cloud SQL stores up to 64 TB for an instance with an unshared vCPU (`sql/docs/postgres/instance-settings`). Pick Spanner when writes do not fit one primary, or the database must outlive a region. “Global active-active ACID” dropped: in `nam-eur-asia1` writes still go to the leader (`multi-region-dr`).
- **#2, #3, #4, #5, #9: monthly dollars as list prices.** Before: `$2,800/mo illustrative` but `$420/mo` bare, and `$1,100`, `$180`, `$95`, `$150` bare. After: each pair is “in this example”, and the #2 panel says “not list prices”. Could not load a Belgium quote equal to either figure. The Spanner pricing page’s default regional table (Iowa) was Standard `$0.90` per node-hour; `node -e` gives `0.90 * 730 = 657`, not `$2,800`. Sums unchanged: `2800 + 1100 + 1400 + 3900 = 9200`, `420 + 180 + 95 + 150 = 845`, `9200 / 845 = 10.89` (`~11×`).
- **#3, #8, recap, quiz 2: GKE reasons.** Before: “Kubernetes API, Helm charts, or node access”, and `$1,100` bundled as “cluster fees”. After: Cloud Run still runs sidecars. GKE for the Kubernetes API or custom resources; Standard only for node access (matches `choosing-compute`; Autopilot runs GPUs, so Standard is not “for GPUs”). `$1,100` is this example’s idle node VMs, not the fee. The fee is `$0.10` per cluster-hour; the `$74.40` monthly credit covers one zonal or Autopilot cluster, not a regional cluster (`kubernetes-engine/pricing`).
- **#5: “3 zones” and “multi-region split-brain”.** Before: diagram “3 zones”; callout said multi-zone avoids multi-region split-brain. After: “zone failover” (Cloud SQL Regional HA is a primary and one standby, two zones). Split-brain stays the async Cloud SQL case from `multi-region-dr`. Zones stay under 2 ms, matching `regions-zones`.
- **#1 metrics: red chips for over-engineering.** `tone: 'bad'` → `tone: 'warn'`. Red `style: 'fail'` remains only on #6, where day-one VPC-SC returns 403. VPC-SC has no separate charge (`vpc-service-controls` pricing); Organization Policy Service is “at no charge” (`resource-manager/docs/organization-policy/overview` custom-policy page, Pricing).
- **#8: “seconds-level BI”.** After: sub-minute windows, matching `dataflow-pipelines` and the panel. Scheduled queries are priced the same as manual queries (`bigquery/docs/scheduling-queries`, Pricing). No new per-TiB rate.

### Learnability

- #2 callout shortened so “10 TiB” and “64 TB” are not cut off by Next.
- Recap bullets shortened (76 → 64 words) so the five lines stay on screen. “Custom resources” stays on #3 and #8; the recap names the Kubernetes API and node access.

### Quiz

- Q1 `why`: one region, writes fit one primary, extensions, ~60 s failover. About 10 TB is a rule of thumb. Regional HA does not span continents.
- Q2 `why`: a sidecar is not a reason to run GKE. Standard still bills idle node VMs and does not waive the cluster management fee. Options unchanged (`answer` still 1, 2, 0, 1, 2).

### Verification

- `npm run validate -- gcp/when-not-gcp`: 10 steps, 0 errors, 0 warnings.
- `npm run content -- gcp/when-not-gcp`: 0 likely mistakes, 0 to review. No `checks.ignore`.
- `npm run facts -- gcp`: 501 mentions, 0 names missing. (Count moved from 508 because other lessons changed; this file added no API names.)
- Screenshots read: desktop 1, 2, 3, 5, 8, 9, 10 and phone 2 (`390x844`) under `/tmp/shots-when-not-gcp`. #2 callout fits after the shorten. Panels do not overflow. Deleted the temp dirs. Not written into `shots/`.

### Open doubts

- `$9,200`, `$2,800`, `$1,100`, `$1,400`, `$3,900`, `$420`, `$180`, `$95`, `$150`, and `$845` are this example only. No Belgium list price was loaded for the Spanner or Cloud SQL lines.
- Phone width crops the right-hand boxes of the wide comparison layout. Desktop does not. Not redrawn.
- Recap quiz header still sits in the scrolling guide under the bullets at `1440×900`. Bullets themselves are fully visible. Not shortened further.
- `goals` still has 6 items and no `quiz[].goal`, same as the first pass.
