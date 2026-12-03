# Review notes: `gcp/observability`

First pass, 2026-12-03. Reviewed against `docs/REVIEW.md`, `docs/AUTHORING.md`,
`docs/GROUND-TRUTH.md`, `content/gcp/subject.js`, `content/gcp/facts/gcp-reference.json`,
and the review notes of `cloud-run` and `cloud-sql-alloydb`. An interrupted prior
reviewer had already updated `summary`, `legend`, `goals`, and `quiz` Q1–Q4; every step,
metric, diagram, term, and quiz item was verified independently against local `gcloud
499.0.0` help text (read-only) and Google Cloud documentation via web search on
2026-12-03. Only `content/gcp/lessons/observability.js` and this file were edited.

## 1. Factual errors fixed (`#step: before → after (evidence)`)

- **Legend & flow kinds (#3, #7, #8):** Prior edit removed `denied` from `legend` while
  #3 and #7 still emitted `kind: 'denied'` and #8 emitted `kind: 'fail'` on slow SQL.
  → Legend now covers all used kinds (`http`, `metric`, `ack`, `fail`); #3 uses rapid
  `metric` packets (`rate: 3.2`) for the log flood, #7 uses `metric` on both `c2m` and
  `m2p`, and #8 uses `http` for the slow SQL call. Slow-but-succeeding links in #1, #3,
  #7, and #8 use `amber` instead of `red` (`AUTHORING.md`: red is for failure only).
- **#1: plain-text `stderr` behavior & missing observability definition.** Added that Cloud
  Run assigns plain-text `stderr` lines `ERROR` severity by default (Cloud Run logging
  docs), uses "Cloud Run instances" instead of "replicas", avoids premature `error budget`
  usage before #7 defines it, and defines `<span class="term">observability</span>` cleanly.
  Also marked illustrative numbers (`1,850 ms`, `420 GB/d`, `1,200 req/s`, `1,728 ms`)
  as example figures (`AUTHORING.md`).
- **#2: JSON trace key `"trace"` → `"logging.googleapis.com/trace"`, and stdout/stderr /
  IAM accuracy.** Built-in logging agents on Cloud Run and GKE parse one-line JSON on both
  `stdout` and `stderr` and promote `"logging.googleapis.com/trace"` (not plain `"trace"`,
  which stays inside `jsonPayload`) plus `"severity"` and `"message"` (Cloud Logging
  structured-logging docs). Clarified that Cloud Run captures `stdout`/`stderr` natively,
  while workloads writing directly to the Logging API use `roles/logging.logWriter`.
- **#3 callout: vague billing note → verified Cloud Logging rate.** Now states the free
  allotment and rate: first `50 GiB` per project per month free, then `$0.50 per GiB`
  ingested into log buckets (30 days storage included).
- **#4 panel: invalid filter `resource="/healthz"` → `httpRequest.requestUrl:"/healthz"`,
  plus `_Required` vs `_Default`.** In Logging query language (`gcloud logging sinks
  create --help`, query-language docs), `resource` is a monitored-resource object, not a
  URL path; HTTP URLs match `httpRequest.requestUrl` and enum comparisons like
  `severity=DEBUG` do not need quotes. Callout now contrasts the `_Required` sink (400-day
  audit logs, free, no exclusions) with `_Default` (30-day default retention, exclusions
  dropped before billing).
- **#5: "without duplicate indexing" contradicted parallel sink evaluation.** Cloud Logging
  Log Router evaluates sinks in parallel: adding a Cloud Storage or BigQuery sink copies
  matching entries without removing them from `_Default` unless an exclusion filter is
  also added on `_Default`. Clarified that routing directly to GCS or BigQuery incurs no
  Cloud Logging ingestion fee (only destination storage/query fees), noted Archive class's
  `365-day` minimum duration, and kept `_Default Bucket` tone `pink` consistently across
  #4 and #5.
- **#6 & #7: Cloud Run built-in metrics, golden signal consistency, and real burn-rate
  alerting.** Clarified that Cloud Run emits HTTP/CPU metrics automatically while custom
  metrics (such as DB pool saturation) use `roles/monitoring.metricWriter`. Aligned #6
  errors (`0.04%` 5xx) and slow tail (`2.0% > 500 ms`) with #7's `99.9% < 500 ms` SLO
  (`0.1%` budget → `20×` burn rate). Replaced #7's `burn alert: 62% budget remaining`
  (a budget-remaining threshold, not a burn-rate alert) with multi-window lookback math
  (`1h + 5m`, `2.0% slow = 20x burn (> 13.4x) -> page!`), and defined `Service Level
  Indicator` (SLI) and `error budget` alongside `Service Level Objective` and `burn-rate
  alert`.
- **#8 & #9: Trace context propagation, sampling, waterfall math, and Cloud SQL span
  ownership.** Removed the `q2t` (`Cloud SQL → Cloud Trace`) link because managed Cloud SQL
  does not emit spans directly to Cloud Trace (`Checkout API` exports child SQL spans via
  `roles/cloudtrace.agent`). Added `traceparent` / `X-Cloud-Trace-Context` propagation and
  Cloud Run automatic trace sampling (`0.1 req/s` per instance; child spans inherit the
  sampling flag). Fixed the waterfall arithmetic (`80 + 30 + 1,710 = 1,820 != 1,850` and
  `140 + 18 = 158 != 140`): now `Auth + handler = 122 ms`, slow SQL `= 1,728 ms` (`122 +
  1,728 = 1,850`), and indexed SQL `= 18 ms` (`122 + 18 = 140`). Re-routed #9/#10 links
  (`c2q` from `r` instead of `b`, `c2t` from `Checkout API` to `Cloud Trace` with
  `labelAt: 0.84`) so no link crosses the `healthy` tag pill or collides with packet dots
  on a vertical segment.

Checked and left as they were: `logging.googleapis.com`, `monitoring.googleapis.com`,
`cloudtrace.googleapis.com`, `roles/logging.logWriter`, `roles/monitoring.metricWriter`,
`roles/cloudtrace.agent` (all verified in `content/gcp/facts/gcp-reference.json`);
30-day `_Default` bucket retention; Cloud Storage Archive 7-year compliance pattern;
`next` callout pointing to `Audit Logs, Cloud Armor & VPC Service Controls` (`subject.js`).

## 2. Learnability edits

- Fixed `goal-step` on Goal 1 (`Why plain-text logs cannot say which request was slow`) by
  rewriting #1's jargony title (`Unstructured stderr prints hinder distributed
  observability` → `Plain-text stderr logs hide which request was slow`).
- Unified all per-step panel IDs (`blindPanel`, `jsonPanel`, …) to one `info` ID so the
  panel updates cleanly across steps and `changes` drops noisy panel add/remove lines.
- Shortened timeline labels (`JSON logs` → `JSON`, `Exclusions` → `Exclude`,
  `Cloud Trace` → `Trace`) so labels stay unclipped at `390×844`.
- Tightened #10 Recap bullets so all five takeaways fit above the navigation buttons at
  `1440×900` without scrolling.

## 3. Quiz changes

- Kept Q1–Q4 from the prior review pass (lengths `59/60/58`, `62/63/62`, `69/69/65`,
  `63/63/68`; answers `2, 1, 0, 2`) after verifying each option and `why` against #2, #4,
  #5, and #7.
- Added **Q5** (index `1`, lengths `68/67/66`) for Goal 5 (`Cloud Trace`): tests why a
  trace shows the outer Cloud Run span without child SQL spans (missing app
  instrumentation / `traceparent` export, versus realistic distractors claiming Cloud SQL
  exports spans directly or a Log Router sink converts logs to spans). Answer distribution
  is now `[2, 1, 0, 2, 1]`.

## 4. Verification

- `npm run validate -- gcp/observability`: 10 steps, 0 errors, 0 warnings.
- `npm run content -- gcp/observability --all`: 0 likely mistakes (`!`), 0 to review (`·`).
  No `checks.ignore` entries.
- `npm run facts -- gcp`: 494 mentions of known names, 0 unknown names.
- `node -e` checks: `summary` = 108 chars; step bodies 38–63 words (recap 66 words, no
  sentence > 25 words, 0 em dashes); `388 + 32 = 420`, `388 / 420 = 92.38%`,
  `32 / 420 = 7.62%`; `2.0 / 0.1 = 20`, `0.02 × 28 × 24 = 13.44`; `122 + 1728 = 1850`,
  `122 + 18 = 140`.
- Screenshots: all 10 steps at `1440×900` plus phone shots (`390×844`) of steps 5 and 8,
  plus re-shot of desktop #10 and phone #5, #8 after final edits; all read and `/tmp`
  artifacts deleted. (Note: sequential navigation in `shot.mjs` can briefly show a fading
  box from the prior step as reported in `cloud-sql-alloydb.md`.)

## 5. Open doubts

- **Unit `GB/d` vs `GiB`.** The metric unit `GB/d` was kept from the existing lesson
  metrics for consistency, while #3's callout quotes Google Cloud's exact billing unit
  (`50 GiB` free/month, `$0.50 per GiB`).
- **28-day vs 30-day burn-rate threshold.** #7 uses the `28-day` window already in the
  lesson (`0.02 × 28 × 24 = 13.44×` for 2% of budget in 1 h), whereas the SRE Workbook's
  `14.4×` table uses a 30-day window (`0.02 × 30 × 24 = 14.4×`). Both leave `20×` well
  above the paging threshold.
- **Managed Cloud SQL Query Insights.** Although Cloud SQL does not export spans directly
  to Cloud Trace, instrumented drivers using Sqlcommenter can append `traceparent` SQL
  comments for Query Insights correlation; left out of the diagram to keep the beginner
  model uncluttered.

## 6. Outside my files (not changed)

- `content/gcp/lessons/design-web-platform.js` (lines 392–393): wraps `<span
  class="term">Cloud Trace</span>` and `<span class="term">error budget</span>` again,
  although both are defined earlier in `observability` (lesson 28 vs 32).
- `content/gcp/facts/gcp-reference.json`: optional verified defaults not yet listed
  include Cloud Logging `_Default` retention (`30 days`), `_Required` retention
  (`400 days`), monthly free ingestion (`50 GiB`), and Cloud Run automatic trace sampling
  (`0.1 req/s` per instance).
- `notes/gcp/plan.md` (line 84): lists this lesson's third metric as `Log GB/day`; the
  lesson uses `Log ingest` (`GB/d`) plus a fourth metric `Visibility`.

## Second pass (2026-12-03)

First-pass fixes still hold: `logging.googleapis.com/trace` (not plain `trace`),
`_Default` retention 30 days and `_Required` retention 400 days
(`cloud.google.com/logging/docs/store-log-entries`, updated 2026-12-03),
ingestion `$0.50/GiB` after `50 GiB/project/month` with 30 days included
(`cloud.google.com/stackdriver/pricing`, 2026-03-25), exclusion ≠ sink
(`gcloud logging sinks create --help`, SDK 499.0.0: `--log-filter` exports,
`--exclusion` drops), waterfall `122 + 1728 = 1850` and `122 + 18 = 140`,
and red links no longer used for slow-but-successful SQL. `npm run validate`,
`npm run content`, and `npm run facts -- gcp` were re-run after the edits below.

### Factual errors fixed (`#step: before → after (evidence)`)

- **#1 callout & panel:** “Cloud Run marks plain-text stderr lines as ERROR by
  default” → plain text has no request ID, so one order’s lines will not group.
  The Cloud Run logging page (updated 2026-11-18) no longer states a stderr
  severity. GKE still documents stdout `INFO` / stderr `ERROR`; that was not
  copied onto Cloud Run.
- **#2:** glossary sentence for Cloud Logging did not say what an entry is, and
  the callout said `message` is promoted to a top-level `LogEntry` field.
  → An entry has a log name, a resource, and a payload (`LogEntry` reference).
  `severity` and `logging.googleapis.com/trace` are lifted onto the entry;
  `message` stays the display text (Cloud Run “Special JSON fields”).
- **#4 link:** `style: 'fail'` / `kind: 'fail'` on the DEBUG drop → dashed slate
  link, `kind: 'metric'`. `fail` was removed from the legend. Those lines were
  written successfully; exclusion is not an outage. Red tags on the #3 bill
  surge and the #8 missing-index pill are amber for the same reason. The #7
  `20x burn rate!` tag stays red: that step is a page.
- **#4 callout:** “_Required sink (400-day audit logs)” → the `_Required` bucket
  stores Admin Activity and System Event audit logs for 400 days, free, with no
  exclusions. Data Access audit logs are not in `_Required`; they fall through
  to `_Default` (same store-log-entries page). Retention stays on the bucket;
  the exclusion stays on the `_Default` sink.
- **#5:** “a sink copies entries to destinations outside the 30-day bucket” →
  a sink copies matching entries to another destination (bucket, Cloud Storage,
  BigQuery, Pub/Sub, or a project). It does not drop them. Panel “partitioned
  tables” → “date-sharded tables”. `gcloud logging sinks create --help` and
  `cloud.google.com/logging/docs/export/bigquery`: dated/date-sharded tables are
  the default; `--use-partitioned-tables` is opt-in.
- **#6 diagram:** Checkout’s subtitle was only `roles/monitoring.metricWriter`,
  which is for custom metrics. Built-in HTTP and CPU metrics need no role.
  Subtitle is now `built-in HTTP + CPU`. Golden-signal numbers are marked
  “in this example”.
- **#7:** text said the error budget is `0.1%` while the meter showed `62%`.
  → `0.1%` is the allowance (`100 − 99.9`); the meter is how much of it is left
  (62%, tone back to `warn`). The burn-rate alert is defined as a policy
  condition plus a notification channel, not as the SLO. `2.0 / 0.1 = 20`.
  The page line `0.02 × 28 × 24 = 13.44` (2% of a 28-day budget in one hour)
  is labelled “in this example”. It is not a Cloud Monitoring default. The
  30-day SRE workbook figure is `14.4`, not used here.
- **#8:** “Open Cloud Trace” did not define the term. → Cloud Trace stores one
  request’s spans together; each span measures a start and a duration.
  Sampling callout “at 0.1 req/s” → “at most 0.1 requests per second on each
  instance” (`cloud.google.com/run/docs/trace`). Not marked as an example:
  that cap is the documented Cloud Run maximum.

### Learnability

- Glossary sentences for `log flood`, `exclusion filter`, `Log Router sink`,
  `burn-rate alert`, `Cloud Trace`, and `spans` now define the term in the
  sentence the glossary extracts.
- #7 says the 1-hour and 5-minute windows are this example, not a CPU spike.

### Quiz

- Q3 option 0: “slow or failed requests” → “requests miss the latency target
  in the SLO”. This SLO is latency only (`99.9%` under 500 ms); a fast 5xx
  does not burn it. Lengths stay `69/69/65`. Answer index unchanged (`0`).
  `why` already said “missed the target”.

### Verification

- `node -e`: `388 + 32 = 420`; `2.0 / 0.1 = 20`; `0.02 * 28 * 24 = 13.44`;
  `122 + 1728 = 1850`; `122 + 18 = 140`. Bodies 39–81 words (recap 66). No
  sentence over 25 words. No em dashes. Summary 108 characters.
- `npm run validate -- gcp/observability`: 10 steps, 0 errors, 0 warnings.
- `npm run content -- gcp/observability`: 0 likely mistakes, 0 to review.
  No `checks.ignore`.
- `npm run facts -- gcp`: 501 known mentions, 0 unknown names.
- Screenshots read: desktop steps 1, 3, 4, 5, 6, 7, 8, 9 and phone `390×844`
  of steps 4, 7, and 9. #4’s drop is a dashed line into Dropped Noise, not a
  red ✕. #7’s three-line panel fits at `1440×900`. #9 links still clear the
  `healthy` pill. Phone view crops the right of wide scenes (pre-existing).
  Sequential `shot.mjs` still ghosts the previous step’s box (seen on #5 and
  #6). Temp PNGs deleted. Nothing written under `shots/`.

### Open doubts

- **GB/d vs GiB** (unchanged). The story uses decimal `GB/d`. The price quote
  stays in Google’s `GiB`.
- **stderr severity on Cloud Run.** Not re-taught. If a later doc or a live
  project shows plain stderr landing as `ERROR`, the #1 callout can say so
  again. Do not copy the GKE rule across without that check.
- **`_Required` also holds** Access Transparency logs, Google Workspace Admin
  Audit logs, and Enterprise Groups Audit logs. The callout names only Admin
  Activity and System Event, the pair beginners confuse with Data Access.
- **13.44× vs 14.4×.** Tied to this lesson’s 28-day window. A 30-day window
  would page at `14.4×`. Neither number is a product default.
- **Parent sampling is a hint** in Cloud Trace’s sampling doc. The callout
  only claims inheritance when the app forwards `traceparent`.
- **Query Insights / Sqlcommenter** still omitted (same as the first pass).
