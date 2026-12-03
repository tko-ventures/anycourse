# Review Notes: `gcp/design-analytics-pipeline`

Independent pass (2026-12-03) against `docs/REVIEW.md`, `docs/AUTHORING.md`, `docs/GROUND-TRUTH.md`, `content/gcp/subject.js`, `content/gcp/facts/gcp-reference.json`, earlier review notes (`dataflow-pipelines.md`, `bigquery-modeling.md`, `bigquery-architecture.md`, `pubsub-reliability.md`, `vertex-ai-ml.md`, `security-vpc-sc.md`, `cloud-storage.md`), local `gcloud 499.0.0` / `bq 2.1.9` CLI help (read-only, no login), and Google Cloud documentation (`docs.cloud.google.com`) queried on 2026-12-03. Only `content/gcp/lessons/design-analytics-pipeline.js` and this file were edited.

## 1. Evidence Used

- `content/gcp/facts/gcp-reference.json`: `pubsub.googleapis.com`, `dataflow.googleapis.com`, `storage.googleapis.com`, `bigquery.googleapis.com`, `aiplatform.googleapis.com`, `accesscontextmanager.googleapis.com`, `roles/dataflow.worker`, `roles/aiplatform.user`, `roles/bigquery.dataViewer`, `roles/accesscontextmanager.policyAdmin`, `restricted.googleapis.com` (`199.36.153.4/30`), `private.googleapis.com` (`199.36.153.8/30`), Pub/Sub defaults (`10 s` ack deadline, `7 days` unacked retention, `5` default DLT attempts), Cloud Storage minimums (`30`/`90`/`365` days).
- Local SDK `gcloud 499.0.0` / `bq 2.1.9` (`--help` only): `gcloud pubsub subscriptions create --help` (`--enable-message-ordering`, `--dead-letter-topic`, `--max-delivery-attempts`, `--min-retry-delay`, `--max-retry-delay`, `--message-retention-duration`), `gcloud dataflow jobs run --help` (`--enable-streaming-engine`, `--service-account-email`), `bq help cp` (`PROJECT:DATASET.TABLE`), `bq help query` / `bq help mk` (`--maximum_bytes_billed`, `--require_partition_filter`, `--clustering_fields`), `gcloud access-context-manager perimeters --help` (`dry-run`, `create`).
- `docs.cloud.google.com` (2026-12-03 search summaries):
  - `dataflow/docs/concepts/streaming-with-cloud-pubsub`: "Don't use Pub/Sub dead-letter topics with Dataflow"; "exponential backoff does not work with Dataflow" (recommends "Retry immediately"); "using Pub/Sub message ordering with Dataflow is not recommended"; event timestamps require `withTimestampAttribute` / `timestamp_attribute`.
  - `dataflow/docs/streaming-engine`: offloads state and shuffle storage from worker VMs into the Dataflow service backend (default in Python/Go, `--enableStreamingEngine` in Java).
  - `pubsub/docs/ordering` & `subscription-retry-policy`: ordering keys require `--enable-message-ordering` on the subscription (immutable after creation) and publishing to one region; retry backoff ranges 0–600 s.
  - `vertex-ai/docs/featurestore`: BigQuery serves as offline `FeatureGroup` store; `FeatureView`s sync (scheduled or continuous append sync) to a Bigtable-backed `FeatureOnlineStore`; callers invoke `FetchFeatureValues` rather than Feature Store pushing to Endpoints.
  - `storage/docs/autoclass` & `storage-classes`: Autoclass transitions objects `≥ 128 KiB` without early-deletion or retrieval fees (with management fee); Nearline early deletion bills remaining days of the 30-day minimum.
  - `bigquery/pricing` & `bq-cli-reference`: On-Demand `$6.25/TiB` (US), Storage Write API `$0.025/GiB` (immediate query availability), `bq cp sourceProject:dataset.table destProject:dataset.table`.
  - `vpc-service-controls/docs`: dry-run mode logs violations to Cloud Audit Logs without blocking; `restricted.googleapis.com` (`199.36.153.4/30`) blocks non-VPC-SC APIs while `private.googleapis.com` (`199.36.153.8/30`) exposes broader APIs.

## 2. Factual Fixes (`#step: before → after`)

- **#1 (`unpartitioned heap` & baseline math):** `orders_v1` was described as `"unpartitioned heap"` (a row-store term) with unexplained `$480/day` scans → `"orders_v1 · not partitioned"` (`4,000 GiB`), explicitly stating ~20 unrestricted scans/day at `$6.25/TiB` (~`$480/day` illustrative, matching `bigquery-modeling` / `bigquery-architecture`). Packet flows changed from `fetch` to `event` (`s2l`) and `ack` (`l2b`).
- **#2 (Illustrative failure metrics):** Marked `14` dropped events and `$620/day` as illustrative scenario figures; shortened `short` label (`Skew & crash` → `Bad stream`) so timeline never truncates.
- **#3 (Pub/Sub DLT, backoff, ordering keys & Dataflow compatibility):**
  - Before: Claimed global Pub/Sub ingestion configures exponential backoff, an ordering key per customer, and a dead-letter topic after 5 attempts, while feeding Dataflow in #4 and claiming `Freshness: '~5 s'` without a BigQuery sink.
  - After: Clarified that Dataflow's subscription uses immediate retry with **no** Pub/Sub dead-letter topic, **no** backoff, and **no** Pub/Sub message ordering (per Google Cloud docs), while microservice subscribers may use backoff, DLTs (5 tries), and ordering keys (requiring single-region publishing + `--enable-message-ordering` at creation). Changed `Freshness` in #3 to `'buffered'` (then `'~2 s'` in #4 when Dataflow writes via Storage Write API) and noted `$620 → $540` stems from ending crash-loop waste.
- **#4 (Dataflow `timestamp_attribute` & Streaming Engine):**
  - Before: Implied event-time windowing works automatically over Pub/Sub without reading a timestamp attribute, and called workers `"Stateless Workers"`.
  - After: Added `withTimestampAttribute` / `timestamp_attribute` for `event_ts` (instead of default Pub/Sub publish time), renamed `Stateless Workers` → `Beam Workers` and `Watermarks + State` → `Streaming Engine`, stated Streaming Engine moves state and shuffle storage into the backend (default in Python/Go), fixed `dataflow.worker` → `roles/dataflow.worker`, and separated `w2b` (`Write`) from the zone border.
- **#5 (Beam side-output DLQ rationale & text/diagram alignment):** Added why streaming Dataflow needs Beam `ParDo` side outputs (indefinite bundle retries; no nack to Pub/Sub DLT on code errors) and matched text strictly to the diagram (valid stream to BigQuery; malformed JSON to GCS DLQ bucket).
- **#6 (Cloud Storage minimums, Autoclass 128 KiB, BigQuery clustering):**
  - Before: Stated `"4-column clustering"` and `'DATE part + 4-col cluster'` while clustering on `country, user_id`; fixed punctuation on `Nearline has a 30-day minimum.` for `claims` matching; added Autoclass `≥ 128 KiB` eligibility and illustrative `$540 → $190` context.
  - After: Updated to `clustering (country, user_id; 4 max)` (`DATE + cluster (≤4 cols)`), `maximum_bytes_billed` box tag, and clean `changes` referencing `Pub/Sub Ingestion`.
- **#7 (Vertex AI Feature Store architecture & `< 30 ms` claim):**
  - Before: Drew `Dataflow Beam -> Vertex Feature Store -> Vertex Endpoint ("serve")` and claimed `< 30 ms` fraud scoring.
  - After: Redrew as a 3×2 flow matching 2026 Feature Store docs: `Dataflow Beam -> BigQuery (offline FeatureGroup) -> Feature Online Store (Bigtable · FeatureView sync)`, and `Checkout API` calling `FetchFeatureValues` on `Feature Online Store` then querying `Vertex Endpoint` (`~32 ms` illustrative, matching `vertex-ai-ml.js`).
- **#8 (`bq cp` syntax & project continuity):** Changed `'bq cp out?'` link label to `'copy out?'`, showed explicit `bq cp nimbus-analytics:curated.orders attacker-proj:leak.orders` in `exfilPanel`, and aligned project name to `nimbus-analytics` with `roles/bigquery.dataViewer`.
- **#9 & #10 (Shared `securedScene()`, Pub/Sub sub label, `restricted.googleapis.com`, Recap):**
  - Extracted shared `securedScene()` helper for #9 and #10; fixed `Pub/Sub` sub from `'order + DLT'` to `'stream buffer'`; contrasted `restricted.googleapis.com` (`199.36.153.4/30`, VPC-SC APIs only) vs `private.googleapis.com` (`199.36.153.8/30`), dry-run audit logging, and `403` enforcement; rewrote Recap bullets and replaced em dash in `next` callout (`Next up: <b>Design a Multi-Team Landing Zone</b>. ...`).

## 3. Learnability & Layout Edits

- Removed duplicate `<span class="term">` tags for terms already defined in earlier GCP lessons (`Pub/Sub`, `ordering key`, `Streaming Engine`, `watermark`, `allowed lateness`, `side output`, `Autoclass`, `partition pruning`, `BigQuery ML`, `Vertex AI`, `VPC Service Controls`), using `<b>…</b>` instead so `engine/pages/glossary.js` keeps canonical first definitions.
- Shortened legend labels to 6 compact entries so the legend renders on a single line at `1440×900`, shortened truncated timeline `short` labels (`Bad stream`, `ML + Store`, `Perimeter`), repositioned `e2p` label (`'403'`, `labelAt: 0.74`) clear of the `✕` marker, and tightened Recap bullets (`62` words) and step bodies (`31–47` words, `maxSent = 22` words) so Steps 3, 7, and 10 fit above `Back` / `Next`.

## 4. Quiz Changes

Expanded from 4 to 5 questions (`answer` indices `[1, 0, 2, 1, 2]`, balanced option lengths `84/81/74`, `79/75/79`, `70/64/72`, `66/63/61`, `70/75/80`):
- **Q1:** Replaced nonsense distractors ("disable window watermarks", "drop delayed events after 10 s in Pub/Sub") and added the `withTimestampAttribute` / `timestamp_attribute` requirement.
- **Q2 (new):** Tests Beam `ParDo` side-output DLQ vs Pub/Sub DLT + infinite streaming retries (Goal 4).
- **Q3 (was Q2):** Fixed broken premise where objects transitioned at day 30 were deleted at day 10 (still in Standard); scenario now writes directly to Nearline (`30-day minimum`) and deletes at day 10 (`20` remaining days billed).
- **Q4 (was Q3):** Changed `4 TB` → `4,000 GiB` and replaced joke option ("scans every column twice") with realistic `maximum_bytes_billed` misconception.
- **Q5 (was Q4):** Replaced joke option ("raising Dataflow Streaming Engine max workers") with realistic `private.googleapis.com` (`199.36.153.8/30`) vs `restricted.googleapis.com` (`199.36.153.4/30`) distractor.

## 5. Verification & Visual Inspection

- `npm run validate -- gcp/design-analytics-pipeline`: `1 lessons checked, 10 steps · 0 errors · 0 warnings`.
- `npm run content -- gcp/design-analytics-pipeline --all`: `1 lesson · 0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore`).
- `npm run facts -- gcp`: `508 mentions of known names · 0 names not in gcp/facts/gcp-reference.json`.
- `node -e` checks: `4000 / 1024 * 6.25 = 24.4140625`, `20 * 24.4140625 = 488.28125` (~`$480/day`), `30 - 10 = 20`; step bodies `31–47` words (`62` on Recap), max sentence `22` words.
- Screenshots (`--out /tmp/shots-design-analytics-pipeline`, deleted afterward): inspected all 10 steps at `1440×900` (plus re-shot `3, 4, 6, 7, 10` after fixes) and Steps `6, 8` at `390×844`. Verified one-row legend, untruncated timeline labels, clean `w2b`/`e2p`/`d2b`/`d2q`/`c2f` link routing, and full Recap visibility.

## 6. Open Doubts & Outside-File Items

- **Open doubts:** Daily dollar figures (`$480`, `$620`, `$540`, `$190`) and `~2 s` / `~32 ms` latencies are illustrative scenario values (marked in prose); step 6 still shows the callout slightly clipped in `1440×900` without scrolling (scrollable card by design).
- **Outside-file items (not edited):**
  - `content/gcp/lessons/design-web-platform.js`: defines `<span class="term">Pub/Sub</span>` without a self-contained definition sentence and still duplicates earlier glossary terms (`Cloud Run`, `Cloud Armor`, `Signed URLs`, `dead-letter topic`, etc.); also says `"dead-letter topic after 5 retries"` (5 delivery attempts, flagged in `pubsub-reliability.md`).
  - `notes/gcp/plan.md` line 91 lists `Freshness s` whereas the lesson uses `Freshness` (supporting string states `'buffered'`, `'stalled!'`, `'24 h'`, `'~2 s'`).
