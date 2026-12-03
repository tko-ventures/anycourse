# Review notes: `gcp/multi-region-dr`

First pass, 2026-12-03. Reviewed against `docs/REVIEW.md`, `docs/AUTHORING.md`,
`docs/GROUND-TRUTH.md`, `content/gcp/subject.js`, `content/gcp/facts/gcp-reference.json`,
and earlier review notes (`cloud-spanner.md`, `cloud-sql-alloydb.md`, `cloud-storage.md`,
`load-balancing.md`). Evidence: local `gcloud 499.0.0` help text (read-only) and Google
Cloud documentation `.md.txt` sources fetched on the review date (`docs.cloud.google.com`).
Only `content/gcp/lessons/multi-region-dr.js` and this file were edited.

## 1. Factual errors fixed (`#step: before → after (evidence)`)

- **#6 `Dual-Region GCS`: `Turbo RPO 0 option` → `Dual-Region GCS (nam4)` with `RTO = 0 · Turbo 15m RPO`.**
  Cloud Storage Turbo replication (`--rpo=ASYNC_TURBO`) targets a **15-minute RPO** for
  100% of newly written objects (default targets 99.9% within 1 h and 100% within 12 h),
  never RPO 0; Cloud Storage *RTO* is 0 (docs `storage/docs/availability-durability`,
  `storage/docs/locations`). Dual-region buckets can only pair two regions on the same
  continent (`gcloud storage buckets create --help` `--placement=REGION,REGION`), such as
  `nam4` (`us-central1` + `us-east1`) or `eur4` (`europe-north1` + `europe-west4`), so
  the example bucket is explicitly `nam4`. Matches `notes/gcp/reviews/cloud-storage.md`.
- **#6 `Multi-Region Spanner` / `nam-eur-asia1`:**
  Clarified that in `nam-eur-asia1`, every voting replica sits in North America
  (`us-central1` default leader 2R, `us-central2` 2R, witness `us-east1`), while
  `europe-west1` and `asia-east1` hold non-voting read-only replicas (docs
  `spanner/docs/instance-configurations`, `spanner/docs/replication`). EU Checkout writes
  therefore cross the Atlantic to the US leader rather than committing locally in Belgium.
  Updated box (`Spanner (nam-eur-asia1)` / `US quorum · RPO = 0`), link label
  (`to US leader`), body, and panel. Matches `notes/gcp/reviews/cloud-spanner.md`.
- **#6 RTO `~0 s` → `seconds` (and #8 `RTO secs`, #9 `< 30 s drill`):**
  Spanner Paxos leader re-election on region loss takes seconds (with brief retryable
  transient aborts), and Global External ALB outlier detection ejects unhealthy Cloud Run
  serverless NEGs over seconds (docs `load-balancing/docs/negs/serverless-neg-concepts`).
- **#5 `Warm Standby`: `"ALB health checks shift traffic in < 1 min"` and `RTO < 1 min` →
  outlier detection + `promote-replica` → `~5 min` RTO.**
  Two errors fixed: (1) Cloud Run serverless NEGs do **not** support active ALB health
  checks; multi-region Cloud Run relies on Global External ALB **outlier detection**
  (`consecutiveErrors` / `consecutiveGatewayFailure`, docs
  `load-balancing/docs/https/setup-global-ext-https-serverless`, matching
  `notes/gcp/reviews/load-balancing.md`). (2) A Cloud SQL cross-region read replica is
  read-only until intentionally promoted via `gcloud sql instances promote-replica` (docs
  `sql/docs/postgres/replication/cross-region-replicas`), which takes minutes (consistent
  with #7's `~5 min`). Clarified that US warm traffic (`probe`, `warm read`) exercises
  synthetic read probes rather than live checkout writes.
- **#4 `Pilot Light`: `"shifts traffic and wakes Cloud Run containers immediately"` and
  `"standby replica"` → `"cross-region read replica"`, `10–15 min` RTO.**
  Distinguished cross-region read replicas from Cloud SQL Regional HA standbys
  (`cloud-sql-alloydb.md`), explained that failover requires both `promote-replica` and
  waking `min-instances = 0` containers, and marked `~5 s` lag as `in this example`.
- **#2 `Region down`: `"backups stored only inside Belgium"` / `local backups stuck` →
  `"backups pinned inside Belgium"` / `backups stranded`.**
  `gcloud sql instances create --help` (`--backup-location`): Cloud SQL stores backups in
  the closest multi-region location by default unless pinned to one region.
- **#3 `Cold backup`: `"hourly database snapshots"` → `"hourly SQL exports"`** (with
  standby compute and standby DB instances both off) and connected `EU Cloud Run` → `EU Cloud SQL`.
- **#7 `Async trap`:**
  Softened `"Only Cloud Spanner multi-region configs commit synchronously across regions"`
  to focus specifically on async Cloud SQL cross-region replicas (`RPO > 0`, manual
  `promote-replica`). Clarified `5 s` lag is illustrative (`in this example`), adjusted
  `Idle cost` `$$$$ (high)` → `$$$ (medium)` (Cloud SQL + replica vs Active-Active
  Spanner), explained split-brain happens when clients reach the healed old primary
  unless fenced and retired (`sql/docs/postgres/intro-to-cloud-sql-disaster-recovery`),
  and named EU-resident alternatives (`eur3`, `eur4`) for `constraints/gcp.resourceLocations`.
- **#8 `4 tiers`:** aligned all tier sublabels with steps 3–6 (`~1 h / 2–4 h / $`,
  `~5 s / 10–15 m / $$`, `~5 s / ~5 m / $$$`, `0 / secs / $$$$`) and panel `SLA` → `SLO`.
- **Metrics & legend:**
  `Write RPO` / `Recovery RTO` → `RPO` / `RTO` (drops tautological "Recovery RTO").
  Legend `ack` `'healthy failover'` → `'response / ok'` (used on live paths in #3, #4,
  #5, #6, #9 and tiers in #8); `repl` `'cross-region copy'` → `'replication / backup'`;
  `fail` `'region outage / lag'` → `'outage / severed'`.

Checked and left verified: `storage.googleapis.com`, `run.googleapis.com`,
`spanner.googleapis.com`, `sqladmin.googleapis.com`, `constraints/gcp.resourceLocations`
(all in `gcp-reference.json`); `gcloud sql instances promote-replica` flags; secondary
`Cloud Quotas` (`429`) exhaustion risk during region failover (`architecture/disaster-recovery`,
`docs/quotas/overview`); next-lesson title `Design a Global E-Commerce Platform` (`subject.js`).

## 2. Learnability & visual edits

- **Terms:** `RPO` was already defined in `cloud-sql-alloydb` #3 (`recovery point objective`),
  so #1 references it in bold without duplicating the glossary `<span class="term">` entry,
  and defines `<span class="term">RTO</span>` cleanly. Tightened defining sentences for
  `Cold Backup & Restore`, `Pilot Light`, `Warm Standby`, `Active-Active`, `split-brain`,
  and `failover game days`.
- **Prose:** split #4's 28-word sentence; all steps now ≤ 23 words per sentence and 38–57
  words per body (Recap 82 words). Added 6th goal pointing to Step 9 (`failover game days`).
- **Panels & helpers:** added `> ` prefix on #1 panel lines and changed `(bytes)` → `(time)`;
  replaced ASCII `->` and `>=` with `→` and `≥`; unified panel id to `info` across steps;
  extracted shared `gameDayScene()` for Steps 9 and 10.
- **Desktop visual fixes (`1440×900`):**
  - #2: shifted `alb` to `x = 110`, widened `euZone` (`w = 472`), shortened `euSql` sub,
    and set `labelAt: 0.28` on `a2r` / `r2q` so labels clear the red `✕` markers (`0 errors, 0 warnings`).
  - #3: widened vertical gap (`y = 98` / `262`) and removed crowded `R/W` pill on `e2q`.
  - #5–#6: shortened timeline labels `WarmStandby` → `Warm DR` and `Active-Act` → `Active DR`
    so none truncate with `...` in the 10-step bar.
  - #6: aligned `e2s` / `u2g` horizontally (`fromShift`/`toShift`) and moved `u2s` elbow
    (`mid: 0.25`) + `u2g` `labelAt: 0.68` so `u2s` no longer crosses `objects`.
  - #9: aligned `drill → euRun` at `y = 106` and `alb → usRun` at `y = 246` horizontally
    so `drain test` and `100% shift` sit above the links clear of animated packets.
  - #10: shortened Recap bullets so all 5 takeaways and the `Next lesson` button fit cleanly
    without clipping bullet 5.

## 3. Quiz changes

Expanded from 4 to 5 scenario-based questions covering all 6 goals, removing joke/strawman
distractors (`nightly tape archives`, `Cloud SQL disables backups`, `Disabling Cloud Audit Logs`).
Answers at `1, 0, 2, 1, 2`; option lengths `72/73/68`, `77/77/81`, `79/80/82`, `74/80/79`,
`74/72/82`. Added Q2 (Pilot Light vs Warm Standby / Cold Backup) and Q3 (testing Spanner
`nam-eur-asia1` US voting quorum vs `nam4` GCS Turbo 15-minute RPO); updated Q4 (async Cloud
SQL loss + split-brain) and Q5 (game days + Cloud Quotas vs Billing budgets / DNS TTL).

## 4. Verification

- `npm run validate -- gcp/multi-region-dr`: 10 steps, 0 errors, 0 warnings.
- `npm run content -- gcp/multi-region-dr --all`: 0 likely mistakes, 0 to review. No
  `checks.ignore` entries.
- `npm run facts -- gcp`: 499 mentions of known names, 0 names not in `gcp-reference.json`.
- `node -e`: verified summary length (104 chars), body word counts (38–57w, Recap 82w), max
  sentence length (≤ 23 words), quiz option lengths and answer index distribution (`1,0,2,1,2`).
- Screenshots of all 10 steps at `1440×900` (inspected before and after visual fixes) and
  steps 6 & 8 at `390×844` captured into `/tmp/shots-multi-region-dr`, read, and deleted.

## 5. Open doubts

- **Illustrative timings and costs:** `~1 hour`, `2–4 hours`, `~5 s` replication lag,
  `10–15 min`, `~5 min`, `< 30 s drill`, and `$`–`$$$$` tiers are illustrative scenarios, not
  measured benchmarks; `#4` and `#7` explicitly label `~5 s` as `"in this example"`.
- **Cloud SQL Enterprise Plus Advanced DR:** Enterprise Plus offers a designated DR replica
  with `promote-replica --failover` and automatic reverse-replica / switchover (reducing
  split-brain risk on fallback). The lesson teaches standard Cloud SQL cross-region read
  replicas (`promote-replica`), matching `cloud-sql-alloydb`.
- **Sequential screenshot transition artifact:** in headless Chromium sequential shots (`#4`,
  `#5`), a faint `US Compute (0)` box appears momentarily behind `EU Primary DB` due to
  `engine/stage.js`'s 260 ms exit removal timer; it is not in those scenes.
- **Phone viewport (`390×844`):** metric chips and legend scroll horizontally and diagrams
  open zoomed on what changed, matching other reviewed GCP lessons.

## 6. Outside my files (not changed)

- `content/gcp/lessons/design-web-platform.js` (lines 293, 316, 331): pairs EU/US active-active
  Cloud Run with `nam-eur-asia1` Spanner without noting that `nam-eur-asia1` voting replicas
  sit in North America (already noted in `cloud-spanner.md`), and line 82 wraps `Cloud Run`
  as `<span class="term">` again.
- `content/gcp/pages/cheatsheet.js` (line 162): describes multi-region Spanner as
  `Continent-wide` (`nam-eur-asia1` spans 3 continents for reads and 1 for voting).
- `content/gcp/facts/gcp-reference.json`: consider adding `storage.turbo-replication.rpo`
  (`15 min`, dual-region only, `--rpo=ASYNC_TURBO`) and `sql.backup-location.default`
  (`closest multi-region`).
- `notes/gcp/plan.md` (line 87): lists metrics as `RPO, RTO, Infra cost`; the lesson uses
  `RPO, RTO, Idle cost, DR pattern`.

## Sources

- https://docs.cloud.google.com/storage/docs/availability-durability.md.txt
- https://docs.cloud.google.com/storage/docs/locations.md.txt
- https://docs.cloud.google.com/spanner/docs/instance-configurations.md.txt
- https://docs.cloud.google.com/spanner/docs/replication.md.txt
- https://docs.cloud.google.com/sql/docs/postgres/replication/cross-region-replicas.md.txt
- https://docs.cloud.google.com/sql/docs/postgres/intro-to-cloud-sql-disaster-recovery.md.txt
- https://docs.cloud.google.com/sql/docs/postgres/backup-recovery/backups.md.txt
- https://docs.cloud.google.com/load-balancing/docs/negs/serverless-neg-concepts.md.txt
- https://docs.cloud.google.com/load-balancing/docs/https/setup-global-ext-https-serverless.md.txt
- https://docs.cloud.google.com/run/docs/multiple-regions.md.txt
- https://docs.cloud.google.com/resource-manager/docs/organization-policy/defining-locations-supported-services.md.txt
- https://docs.cloud.google.com/architecture/disaster-recovery.md.txt
- https://docs.cloud.google.com/architecture/dr-scenarios-planning-guide.md.txt
- https://docs.cloud.google.com/docs/quotas/overview.md.txt
- `gcloud storage buckets create --help`, `gcloud sql instances create --help`,
  `gcloud sql instances promote-replica --help`, `gcloud compute backend-services update --help`
