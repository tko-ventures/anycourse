# Review: gcp/bigquery-modeling (Partitioning, Clustering & Cost Control)

First pass, 2026-12-03, by a reviewer who did not write the lesson.

Result: `npm run validate -- gcp/bigquery-modeling` 0 errors, 0 warnings ·
`npm run content -- gcp/bigquery-modeling` 0 likely mistakes, 0 to review ·
`npm run facts -- gcp` 0 unknown names. No `checks.ignore` entries.
Only `content/gcp/lessons/bigquery-modeling.js` and this file were edited.
The lesson went from 10 to 11 steps (old #8 was split), so `minutes` is 11.

## Evidence used

Docs were fetched on the review date through a fetch tool that answers questions about a
page. Phrases in quotes are as that tool returned them; I did not compare them with the
pages character by character.

- Local SDK 499.0.0 (`bq` 2.1.9), source read only, no login:
  `platform/bq/frontend/command_query.py` defines `--dry_run` ("Whether the query should be
  validated without executing"), `--maximum_bytes_billed` ("The upper limit of bytes billed
  for the query"), `--require_partition_filter`, `--clustering_fields`.
- docs `best-practices-costs`: for non-clustered tables "applying a `LIMIT` clause to a query
  doesn't affect the amount of data that is read"; for clustered tables "a `LIMIT` clause can
  reduce the number of bytes scanned"; preview options (Preview tab, `bq head`,
  `tabledata.list`) "at no charge"; "The estimate of the number of bytes that is billed for a
  query is an upper bound"; maximum bytes billed: "If the number of estimated bytes is beyond
  the limit, then the query fails without incurring a charge", and "a query on a clustered
  table can fail, even though the actual bytes billed" would not exceed the setting; custom
  quotas "per day per project or per user".
- docs `querying-partitioned-tables`: "filter the partitioning column using a constant
  expression, rather than a dynamic expression"; `WHERE t1.ts = CURRENT_TIMESTAMP()` prunes,
  a subquery or a second column does not; require partition filter needs "at least one
  predicate that only references a partitioning column"; error "Cannot query over table
  'project_id.dataset.table' without a filter that can be used for partition elimination";
  the requirement also applies to views and materialized views over the table.
- docs `partitioned-tables`: "divided into segments, called partitions"; DATE, TIMESTAMP,
  DATETIME, ingestion time, integer range; "a system limit of 10,000 partitions per table";
  prefer clustering when "Partitioning results in a small amount of data per partition
  (approximately less than 10 GB)"; "You cannot directly convert an existing non-partitioned
  table to a partitioned table".
- docs `clustered-tables`: "You can only specify up to four clustering columns"; with
  clustering by Order_Date, Country, Status "a query that filters on only `Country` and
  `Status` is not optimized"; costs "can only be determined after the query is run";
  automatic reclustering runs in the background and is listed among free operations; "If you
  alter an existing non-clustered table to be clustered, the existing data is not
  automatically clustered"; clustering is kept "within the scope of each partition".
- docs `quotas`: "Each partitioned table can have up to 10,000 partitions"; "Your project can
  run up to 200 TiB in queries per day" (default); no default per-user limit; "With on-demand
  pricing, your project can have up to 2,000 concurrent slots".
- docs `materialized-views-intro`: "precomputed tables"; "BigQuery automatically adds
  incremental data changes from base tables to materialized views"; unchanged data is read
  from the view and new changes from the base table; smart tuning reroutes queries on the
  base table; on-demand queries bill "Bytes processed by materialized views and any necessary
  portions of the base tables"; storage and refresh are billed.
- docs `bi-engine-intro`, `bi-engine-reserve-capacity`: "a fast, in-memory analysis service";
  "create a reservation in a region and specify its size"; reservations "separately manage
  memory allocation for each project and region"; 1 to 250 GiB; charged per GiB-hour; "BI
  Engine only caches the queried parts of columns and partitions"; what it cannot accelerate
  falls "back to standard BigQuery execution slots"; tools named: "Looker, Data Studio,
  Tableau, and Power BI".
- docs `editions-intro`: Standard has "No access to query acceleration through BI Engine";
  Enterprise, Enterprise Plus and on-demand have it.
- docs `cached-results`: "typical cache lifetime is 24 hours"; not used when a referenced
  table changed or recently received streaming inserts; per user unless Enterprise editions.
- Google Cloud blog, 2026-04-10 ("looker-studio-is-data-studio"), found by search: Looker
  Studio is named Data Studio again.
- The pricing page (`cloud.google.com/bigquery/pricing`) could not be opened by the fetch
  tool. Through the search tool's summary of it: on-demand "$6.25 per TiB", first 1 TiB a
  month free, charges "rounded up to the nearest MB, with a minimum 10 MB data processed per
  table referenced by the query, and with a minimum 10 MB data processed per query", and
  stages that use BI Engine are "charged for 0 scanned bytes" on on-demand. See open doubts.

## 1. Factual errors fixed

- **#2 "costing roughly $25", tag "~$25 / query!"** → about $24. The lesson now counts in GiB
  like `bigquery-architecture` (which prices 400 GiB at $2.44): 4,000 GiB = 3.91 TiB × $6.25
  = $24.41. (As decimal GB it would be $22.74.) All sizes in the lesson are GiB now; the
  metric is "GiB scanned".
- **#6 the DE query was costed with two columns (`order_id`, `total_usd`) although it filters
  on a third, `country`**, whose bytes are also read: 9 units, not 6, and 0.6 after
  clustering. The example query now reads `country` and `total_usd` from #3 on
  (`SELECT country, SUM(total_usd) … GROUP BY country`), so the filter adds no column and
  6 → 0.4 holds. #3's diagram said `SELECT id, total_usd` while the text said `order_id`.
- **#7 "Ad-hoc 50 GB … 365d wide scan"** did not follow from the table: two columns over 365
  days are 200 × 365 / 1,000 = 73. Now 73 GiB everywhere.
- **#7 the passing query was drawn as "0.4 GB ok"**, but the cap is compared with the
  estimate, which #6 had just said is 6 for this clustered table. Now "est. 6 GiB" passes the
  10 GiB cap and bills 0.4 (docs `best-practices-costs`). The panel says the cap is compared
  with the estimate, an upper bound.
- **#7 callout "maximum_bytes_billed on BI service accounts … custom quotas on daily TB
  scanned"** → the setting is a per-job option (`bq query --maximum_bytes_billed`), not a
  property of an account; custom quotas are per project or per user per day, default 200 TiB a
  day for the project (docs `quotas`). Diagram sub `max_bytes_billed` → `maximum_bytes_billed`.
- **#8 "BI Engine, an in-memory cache cutting reads to 0.02 GB"** → the number had no source.
  A run that reads the tiny view is billed about the on-demand minimum of 10 MB (0.01 GiB);
  with BI Engine the accelerated stages bill 0 scanned bytes and the cost moves to GiB-hours of
  reserved memory. Old #8 is now #8 (materialized view, 0.4 → 0.01) and #9 (BI Engine,
  0.01 → 0); each number is explained in its step.
- **#8 "Looker Studio"** → Data Studio (renamed back on 2026-04-10); the callout says so.
  "under one second", "< 1 s", "sub-second hit" → removed: I found no figure in the docs.
- **#8 link `mvBox → clustBox` "inc sync"** pointed from the view to the base table → now
  `orders (base table) → Materialized View`, "new rows". The base table box was still called
  "DE Clustered Blocks".
- **#5 "rejects any query lacking a constant partition filter"** → the check is for a filter
  on the partitioning column usable for partition elimination; "constant" is the pruning rule
  and moved to #4's callout with the docs' examples. Quiz 2's `why` had the same wording.
- **#9 (now #10) "Hourly partitioning … thousands of tiny metadata-heavy partitions; daily
  partitioning fits most workloads"** → the actual limits: 10,000 partitions per table, about
  10 GB or more per partition suggested; hourly would need 1,000 × 24 = 24,000 here; the 4 GiB
  days of this table are themselves on the small side (said in the step).
- **Recap "LIMIT alone saves nothing"** → true only for a table that is not clustered; the
  table is clustered from #6 on. Qualified.
- **Table names changed from step to step** (`orders_raw`, `orders_part`, `orders_clustered`,
  `orders_part_clust`; quiz: `orders`) → `orders_v1` (first table) and `orders` (rebuilt,
  partitioned, later clustered). `orders_raw` was renamed because `bigquery-architecture` now
  has a dataset `raw` that analysts cannot read.
- **Metrics that did not mean what their label says.** "Cost control" read `bill shock!`,
  `col pruned`, `date pruned`, `4 cols max`, `BI Engine`, `tuned stack`, while #5 says there
  is no guardrail before it. It now reads `none` until #5 (`filter required`) and
  `filter + 10 GiB cap` from #7. "Partitions" (`unpartitioned`, `1,000 d read`,
  `30d (req on)`, `30d + cluster`, `cached MVs`, `daily + 4 col`) is now "Days read":
  `0 / 1,000`, `1,000 / 1,000`, `30 / 1,000`, then `from view`. `daily + 4 col` was also
  wrong: the table has two clustering columns. Old #9 changed three metrics with an unchanged
  diagram; the trade-off step and the recap now keep #9's values.
- **#1 a query packet travelled while GB scanned was 0** → no flow; link label "no query yet".
  Sub "unpartitioned heap" (a row-store term) → "not partitioned".
- **#4, #5, #6, #7 the query was drawn as an `ack` packet ("pruned / cached")** → `fetch` out,
  `ack` back, as in #3. Legend relabelled: SQL query, result, bytes billed, full scan,
  refused, not billed.

## 2. Learnability edits

- #1 says the sizes are a model (every column and day the same size) and that every query is
  priced at the on-demand rate; the tip links to the previous lesson's Editions reservation
  (fewer bytes read still means fewer slot-seconds).
- #2 callout names the free ways to look at rows (Preview tab, `bq head`).
- #4 says why a new table is built (no in-place conversion) and gives the pruning rule.
- #5 quotes the error a rejected query gets.
- #6 states the assumption behind 0.4 (one order in 15 is German). Its callout used "dry-run"
  before #7 defines it; reworded. "30 days pruned" (read as 30 removed) → "30 of 1,000 days".
- #7 opens with the problem (a filter that is too wide passes #5's check); term is `dry run`.
- #8 explains Looker in passing and why the results cache does not solve the repeated query.
- Titles of #4, #6, #7, #8, #10 reworded to say what happens. Short labels: `4,000 GiB`,
  `Byte cap`, `Mat. view`, `BI Engine`.
- The last three steps share one scene helper (`biScene`) instead of three copies.

## 3. Quiz changes

- Q1: third option was a non-starter ("cached table metadata") → "About 4 GiB … only the
  newest day". Question now says the table is neither partitioned nor clustered.
- Q2: "delays the job for an hour until shared burst slots are idle" → "runs it over all
  1,000 days and adds a warning". `why` no longer says "constant".
- Q3: the right option gave itself away with "(up to 4 columns)" and one wrong option was a
  joke (12 columns). Now the tempting wrong answer is the reversed column order.
- Q4 (new, goal 5): estimate 73 GiB against a 10 GiB cap. Wrong options are the two common
  beliefs (the job stops at the cap; the bill is capped).
- Q5 (was Q4): both wrong options were jokes. Now: a byte cap "so each run reads less", and
  hourly partitions. The right answer is the materialized view alone, since BI Engine's
  billing is the least certain fact in the lesson.
- Answers 1, 2, 0, 0, 1; option lengths within each question differ by under 15%.

## 4. Open doubts

- **BI Engine and on-demand bytes (#9, metric 0).** "Stages that use BI Engine are charged for
  0 scanned bytes" comes from the search tool's summary of the pricing page, which I could
  not open. Someone should read the BI Engine section of the pricing page.
- **10 MB minimum (#8, metric 0.01).** Same source. The minimum is "per table referenced", so
  a run that also reads new rows from `orders` may bill 20 MB; the step says "about".
- **Bytes of `order_ts`.** A filter on the partitioning column may add that column's bytes to
  the scan in the partitions read. I could not find a statement either way, so #4's panel
  says the model leaves them out. A dry run on a real table would settle it.
- **Rejected and refused queries are not billed (#5, #7).** The docs say so for the byte cap;
  for the partition filter it rests on the pricing page's rule that queries returning an
  error are not charged, which I know but could not open.
- **Daily partitions of 4 GiB** are under the roughly 10 GB per partition the docs suggest.
  The lesson says so in #10 instead of changing the scenario.
- "about 24 hours" for cached results is the docs' "typical" lifetime, best effort.
- `gcloud`/`bq` 499.0.0 is from October 2024; flag names were checked there, limits in docs.

## 5. Outside my files (not changed)

- `content/gcp/lessons/bigquery-architecture.js` should keep: on-demand $6.25 per TiB with
  sizes in GiB; Editions named Standard, Enterprise, Enterprise Plus; "projects you leave out
  stay On-Demand" (this lesson prices every query on-demand); a dataset analysts can read
  (`curated`) to hold `orders_v1` and `orders`. Its notes mention `orders_raw` in dataset
  `raw`: this lesson no longer uses that name.
- `content/gcp/lessons/design-analytics-pipeline.js`: line 92 "unpartitioned heap"; line 57
  "A 4 TB BigQuery table" and line 258 "4-column clustering" (it clusters by two columns,
  `country, user_id`); quiz `why` at line 64 is fine.
- "Looker Studio" appears nowhere else in `content/gcp` (grep); this lesson names it only as
  Data Studio's former name.
- `content/gcp/facts/gcp-reference.json`: worth adding as checked defaults: partitions per
  table 10,000; clustering columns 4; query usage per day 200 TiB; BI Engine reservation
  1 to 250 GiB.
- `notes/gcp/plan.md` line 78 lists this lesson's metrics as "GB scanned, Partitions read,
  Query $" (now GiB scanned, Columns read, Days read, Cost control).

## 6. Numbers recomputed

```
node -e 'const p=6.25;console.log(4000/1024, 4000/1024*p, 200/1024*p, 4000/20, 200*30/1000, 6/15, 200*365/1000, 1000*24, 24*60/5, 4000/1000)'
3.90625 24.4140625 1.220703125 200 6 0.4 73 24000 288 4
```

Screenshots of all 11 steps at 1440x900 and of #7 and #9 at 390x844 were read and deleted.

## Second pass (2026-12-03)

Result: `npm run validate -- gcp/bigquery-modeling` 0 errors, 0 warnings ·
`npm run content -- gcp/bigquery-modeling` 0 likely mistakes, 0 to review ·
`npm run facts -- gcp` 0 unknown names. No `checks.ignore`. First-pass text above
was not edited. Only this lesson and this note were changed.

The first-pass fixes still hold: sizes are GiB, the preview is about $24 not $25,
the DE query reads two columns, the wide scan is 73 GiB, the cap is compared with
the estimate, `orders` lives outside dataset `raw`, and red packets are only the
refused jobs.

### Evidence read this pass

- Pricing page `cloud.google.com/bigquery/pricing`, fetched in full on 2026-12-03
  (not a search summary). US on-demand: first 1 tebibyte per month per account
  free, then $6.25 per tebibyte. Up to 2,000 concurrent slots per project.
  Errors and cached results are not charged. Charges round up to the nearest MB,
  minimum 10 MB per table referenced and per query. Cluster filters can reduce
  scanned bytes. BI Engine: stages that use it are charged 0 scanned bytes on
  demand, and later stages add no further on-demand charge; memory is $0.0416
  per gibibyte-hour for reserved capacity. The lesson does not state that rate.
- `docs.cloud.google.com/bigquery/docs/best-practices-costs`: a dry run and the
  console validator give an estimate of bytes read. `maximum bytes billed`
  compares that estimate and fails the job with no charge when it is over.
  On a clustered table the estimate is an upper bound, so the cap can refuse a
  job whose real bill would have passed. `LIMIT` does not cut cost on a table
  that is not clustered. Preview and `bq head` are free.
- `partitioned-tables`: segments by ingestion time or by one column; cannot
  convert a table in place; 10,000 partitions; clustering is preferable when a
  partition would hold approximately less than 10 GB. Partition expiration
  deletes partitions. This lesson does not mention expiration.
- `querying-partitioned-tables`: a constant filter on the partition column
  prunes; a subquery, another column, or `OR` with another column does not.
  The elimination error is quoted in #5. The same requirement applies to queries
  on views and materialized views over the table.
- `clustered-tables`: at most four columns; a filter that skips the first
  column is not optimized; savings are known only after the query runs;
  automatic reclustering is a free operation; existing rows are not clustered
  until rewritten; clustering stays inside each partition.
- `editions-intro`: Standard has no BI Engine. Enterprise, Enterprise Plus and
  on-demand do.
- `bi-engine-intro` and `bi-engine-reserve-capacity`: in-memory analysis
  service; 1 to 250 GiB per project and region; clients named Looker, Data
  Studio, Tableau and Power BI. Data Studio docs (updated 2026-12-01) say the
  April 2026 rename back from Looker Studio.
- `quotas`: 10,000 partitions per table; query usage 200 TiB per day per
  project by default; no default per-user limit; on-demand up to 2,000 slots.
- `materialized-views-intro`: refresh bills bytes processed (on-demand) or
  slots, plus storage. A query can read the view and new base-table rows.
- `cached-results`: about 24 hours, best effort; streaming inserts skip the cache.
- `bq` 2.1.9 in Cloud SDK 499.0.0: `--dry_run`, `--maximum_bytes_billed`,
  `--require_partition_filter` (help text only).

```
node -e 'const p=6.25,t=x=>x/1024;console.log(t(4000),t(4000)*p,4000/1000*p,t(200)*p,200*30/1000,6/15,200*365/1000,24*60/5,1000*24,10e6/1024**3,20e6/1024**3,(t(4000)-1)*p)'
3.90625 24.4140625 25 1.220703125 6 0.4 73 288 24000 0.009313225746154785 0.01862645149230957 18.1640625
```

Decimal 4,000 GB at $6.25/TiB is $25. The lesson counts GiB, so about $24 is right.
Screenshots of #2, #5, #7, #8, #9, #10 and #11 at 1440x900, and #7 at 390x844,
were read and deleted. The phone frame clips the right of #7; that layout was
already there and was not changed.

### Factual errors fixed

- **#2 the full scan was drawn as a failure** (red zone, hot boxes, `!` lines,
  `denied` packets, metrics tone `bad`). The query succeeds and is expensive.
  → amber nodes and links, highlighted panel lines, a normal query packet, metrics
  tone `warn`. `denied` left the legend. Red stays on the rejected jobs in #5 and #7.
- **#1 prices ignored the free tebibyte**, so “about $24” read as the bill of a
  first query. The rate is $6.25 per TiB in the US, and the first 1 TiB each
  month per account is free. Prices below now say they assume that free TiB is
  used. `(3.90625 − 1) × 6.25 = $18.16` if it is not. The table is named in
  project `nimbus-analytics`, dataset `curated`.
- **#4 “Partitioning divides a table into segments by one column”** missed
  ingestion-time partitions, which also prune. The term sentence now says
  ingestion time or one date or integer column. Pruning is tied to a constant
  filter on that column.
- **#7 “a dry run returns the bytes”** → “estimates”. The costs page calls the
  dry-run figure an estimate, and an upper bound once the table is clustered.
- **#8 metric 0.01 GiB as “the 10 MB minimum”.** The minimum is 10 MB per table
  referenced and per query. The same step reads new rows from `orders`, so two
  tables: about 0.02 GiB (20 MB is 0.019 GiB). #9 still goes to 0: on-demand
  stages that use BI Engine are charged 0 scanned bytes.
- **#9 “Standard edition does not include it”** left out who does. → On-Demand,
  Enterprise and Enterprise Plus include BI Engine; Standard does not
  (`editions-intro`).
- **#10 “about 10 GiB or more”** → the page’s unit, about 10 GB, and the wording
  that a smaller partition counts as small. The panel matches. The cost line is
  no longer a red `!`: a standing charge is not a failed job.

### Learnability

No other rewrites. Quiz left as the first pass set it. Answers still 1, 2, 0, 0, 1.

### Open doubts

- **0.02 GiB (#8).** True if both the view and `orders` count as tables referenced.
  If only the table named in the SQL counts, the bill is one 10 MB minimum,
  about 0.01 GiB. Not run on a real project.
- **Materialized view vs `require_partition_filter`.** Queries on a view over the
  table need an elimination filter. The dashboard query still has its 30-day
  filter. Whether `CREATE MATERIALIZED VIEW` with no filter inside the view SQL
  is rejected was not executed.
- Bytes of `order_ts` in the scanned partitions are still left out of the model,
  as #4’s panel says.
- The 0→500 slot reservation from the architecture lesson is not drawn here.
  This lesson prices scans on demand, which is what that lesson leaves for
  projects not assigned to the reservation. No contradiction was found.
- Cached results are best effort, not a guaranteed 24 hours. Already hedged with
  “about”.
