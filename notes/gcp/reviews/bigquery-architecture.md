# Review: gcp/bigquery-architecture (BigQuery: Storage, Slots & Dremel)

Reviewed 2026-12-03 by an independent reviewer (not the writer). First pass.

Result: `npm run validate -- gcp/bigquery-architecture` 0 errors, 0 warnings ·
`npm run content -- gcp/bigquery-architecture` 0 likely mistakes, 0 to review ·
`npm run facts -- gcp` 0 unknown names. No `checks.ignore` entries.
Only `content/gcp/lessons/bigquery-architecture.js` and this file were edited.

## Evidence used

Fetched 2026-12-03 unless noted.

- docs.cloud.google.com/bigquery/quotas: "Load jobs per table per day" 1,500, failed loads
  count; "Load jobs per day" 100,000 per project; "Streaming data is excluded and doesn't
  count toward the number of table modifications per day"; "With on-demand pricing, your
  project can have up to 2,000 concurrent slots"; "There is also a 20,000 concurrent slots
  cap at the organization level".
- docs.cloud.google.com/bigquery/docs/write-api: "lets you stream and batch load records into
  BigQuery over bidirectional gRPC connections"; "The default stream supports at-least-once
  semantics"; committed type: "records are available for reading immediately as you write
  them to the stream"; with offsets the "write operation is only performed if the offset
  value matches the next append offset"; needs `bigquery.tables.updateData`, which
  `roles/bigquery.dataEditor` includes.
- docs.cloud.google.com/bigquery/docs/streaming-data-into-bigquery (legacy API): "For new
  projects, use the BigQuery Storage Write API (gRPC) for lower pricing"; "best effort
  de-duplication for up to one minute"; de-duplication "shouldn't be relied upon as a
  mechanism to ensure the absence of duplicates in your data".
- docs.cloud.google.com/bigquery/docs/slots: "A BigQuery slot is a virtual compute unit used
  by BigQuery to execute SQL queries"; "Data is passed between stages by using a distributed
  shuffle architecture"; "If a query requests more slots than are available, BigQuery queues
  up individual units of work".
- docs.cloud.google.com/bigquery/docs/slots-autoscaling-intro: slots "always autoscale to a
  multiple of 50"; autoscaling slots = max reservation size minus baseline; one-minute
  minimum; autoscale capacity "depends on current system availability".
- docs.cloud.google.com/bigquery/docs/editions-intro: Standard, Enterprise, Enterprise Plus;
  "You can choose to use editions and the on-demand model at the same time on a per-project
  basis"; Standard: at most 1,600 slots per reservation, autoscaling only (no baseline), "No
  access to query acceleration through BI Engine".
- docs.cloud.google.com/bigquery/docs/storage_overview: "stores table data in columnar
  format, meaning it stores each column separately"; "separation of storage and compute";
  queries use "a petabit network to ensure that data moves extremely quickly to the worker
  nodes".
- docs.cloud.google.com/bigquery/docs/access-control: jobUser "Provides permissions to run
  jobs, including queries, within the project" and "can only be granted on Resource Manager
  resources"; it has `bigquery.jobs.create` and no `bigquery.tables.getData`. dataViewer and
  dataEditor can be granted on a dataset (or a table); dataEditor on a dataset can "Create,
  update, get, list, and delete the dataset's tables and views".
- Prices: cloud.google.com/bigquery/pricing could not be fetched (the page came back
  truncated). A web search of the same page returned: on-demand "$6.25 / 1 tebibyte", first
  TiB a month free; Storage Write API "$0.025 / 1 gibibyte", "first 2 TiB per month are
  free"; and, from cloud.google.com/bigquery, streaming inserts "$0.01 per 200 MiB". Second
  hand, so see open doubts.
- Dremel tree, mixers, shuffle, Jupiter: the "BigQuery under the hood" and "In-memory query
  execution" blog posts could not be fetched; a search summary of them gave "slots at the
  leaves doing the reading and computation, and mixers at the branches doing aggregation",
  shuffle "takes advantage of Google's Jupiter network", shuffle moves "transient data from
  remote memory to Colossus".
- `content/gcp/facts/gcp-reference.json`: `bigquery.googleapis.com`,
  `roles/bigquery.jobUser`, `roles/bigquery.dataViewer`, `roles/bigquery.dataEditor`.
- Numbers (`node -e`): 86400/10 = 8640 loads a day; 86400/60 = 1440; 1500 × 10 s = 4.17 h;
  0.01 × 1024 / 200 = $0.0512 per GiB (2.05 × $0.025); 400 / 1024 × 6.25 = $2.44.

## Factual errors fixed (`#step: before → after`)

- #5: "micro-batch CSV load jobs every minute hits daily per-table load quotas" → every
  10 seconds. One load a minute is 1,440 a day, under the limit of 1,500, so the step's own
  example did not fail (the quiz already said 10 seconds). The step now gives the numbers:
  8,640 a day against 1,500, refused after about four hours.
- #5 diagram: the failed link was Checkout → CSV box, and the CSV box was drawn dead. Writing
  the files works; BigQuery refuses the load. → the fail link is CSV Load Jobs → storage
  ("over quota"). The legacy path was red with "denied" packets although every insert
  succeeds: now amber, with order-row packets and every third one a duplicate.
- #5: "legacy insertAll … extra fees" → the price, $0.01 per 200 MiB, and "best effort"
  duplicate removal (docs wording) instead of "risk duplicates".
- #6: "Committed streams … deliver exactly-once writes directly into Capacitor-managed
  storage within roughly 2 seconds". Exactly-once comes from the offsets the client sends,
  not from the stream type, and the docs say nothing of Capacitor or of 2 seconds. → the
  mechanism (a batch is appended only at the next expected offset), "can be queried once the
  write is acknowledged, here about 2 seconds after payment" (the 2 s is the example's
  end-to-end figure), and the callout says the default stream is at-least-once.
- #3: slots as "stateless virtual CPUs" → "units of CPU and memory that hold no table data"
  (docs: "virtual compute unit"). Capacitor described as a storage format (each column in
  its own compressed files), Colossus as Google's distributed file system.
- #4: Jupiter "links storage to compute at local-disk speeds" (no source) → "Google's
  petabit-scale data-centre network". Callout "without spilling to worker disks" → the
  weaker "does not depend on the memory or disk of any one worker".
- #7: title "shares 2,000 slots" → "up to 2,000"; price marked as the US price; callout
  "every byte read from Capacitor storage" → "the bytes of every column a query reads".
- #8: nothing said what happens at the maximum. Added: at 500 busy slots queries wait instead
  of costing more (slots page: work is queued). Added that the choice is per project, which
  is what lets the next lesson keep computing On-Demand bills.
- #9 diagram: "Query Jobs — roles/bigquery.jobUser" sat inside a zone called "Analytics
  Dataset". jobUser cannot be granted on a dataset. → zone `nimbus-analytics` (project) with
  Query Jobs and two datasets, `curated` (dataViewer: analysts) and `raw` (dataEditor:
  Checkout SA); one link per check.
- #9 callout: "Putting compute billing in one project while keeping dataViewer scoped per
  dataset prevents analysts from altering raw tables" (dataViewer never alters anything) →
  the project where the analyst holds jobUser pays; the data roles decide what can be read.
- #9: the writer was "Dataflow / Ingest" (Dataflow is two lessons later and undefined; step 6
  shows Checkout streaming). → Checkout's service account, with "streaming needs no job role".
- Metrics: `Billing / IAM` showed "CPU choked!", "decoupled", "tree + shuffle"; `Dremel
  slots` (a term from step 3) showed "0 (none) → 0 (1 VM)" in steps 1–2; `Ingest path` went
  "OLTP only → shared OLTP → batch export" and "scoped writer" in step 9. → label `Query
  slots` (dash until step 3); `Ingest path` none, none, nightly export, …, Write API ~2 s
  (unchanged by the IAM step); `Billing / IAM` Cloud SQL instance, storage + queries,
  insertAll fees, ingest $0.025/GiB, $6.25/TiB, slot-hours, job + viewer. `changes` lines
  follow. Slot counts 64 and 200 are now said in the text as this query's share.
- #2: Checkout's writes and the scan were both "denied" packets. → the insert goes through,
  slowly (slow blue packets); the scan is a dense stream of query packets.
- #3: the "batch export" in the metric was nowhere in text or diagram. → "A nightly export
  copies the orders into it" and a dashed link Cloud SQL → Capacitor Storage.

## Learnability edits

- Terms defined where first used: OLTP (#1), data warehouse (#3, inline), load job (#5),
  dataset (#9). p99 and Colossus are glossary terms of `firestore-bigtable`.
- Summary rewritten in plain words (103 characters).
- Legend: "OLTP transaction" → order insert; "streaming row" → order rows; `denied`
  ("cost / stall") removed, `dup` (duplicate row) added.
- Step bodies are 58–87 words (recap 119); no sentence over 25 words.
- Recap bullets and the pointer to the next lesson reworded to match the steps.

## Quiz changes

- Q1: the wrong options were absurd (BigQuery "disables ACID transactions on Cloud SQL").
  New distractors: BigQuery indexing Cloud SQL, a result cache in front of Cloud SQL.
  Answer moved to position 0.
- Q2: was "which path fits best", answerable from the buzzwords in the right option. Now a
  retry on a committed stream with the same offset: what is in the table?
- Q3: claimed an Editions reservation "fixes" slot queuing; a 500-slot maximum is less than
  the 2,000 shared slots. Now asks only for a ceiling on hourly cost; distractors are a
  budget alert (notifies only, from `apis-gcloud-billing`) and more slots. Answer at 2.
- Q4: datasets named; the `why` now says why each wrong option fails.
- Option lengths per question: 85/85/85, 78/78/80, 79/79/83, 81/78/79. Answers 0, 1, 2, 1.

## Open doubts

- Prices ($6.25 per TiB, $0.025 per GiB after 2 TiB, $0.01 per 200 MiB) rest on a search
  summary of the pricing page, not on the page itself. No slot-hour price is stated, because
  I could not confirm one.
- The Dremel tree (root, mixers, leaf slots) is Google's 2016 description; the current docs
  speak of stages and shuffle. Kept because the lesson's title and goals are built on it.
- Streamed rows first land in a write-optimised buffer and are converted to columnar files
  later. The diagram still draws the Write API feeding "Capacitor Storage"; the text no
  longer claims it.
- "Load jobs are free" (#5 callout, recap) is from memory of the pricing page (shared slot
  pool); not re-read.
- 18 ms, 280 ms, 96% CPU, 64 and 200 slots, 400 GiB and "about 2 seconds" are illustrative.

## Outside my files (not changed)

- `content/gcp/lessons/bigquery-modeling.js` should agree with: project `nimbus-analytics`;
  datasets `raw` (where `orders_raw` would live) and `curated`; On-Demand $6.25 per TiB (US),
  first 1 TiB free, up to 2,000 shared slots per project; Editions named Standard,
  Enterprise, Enterprise Plus; the dashboards' reservation autoscales 0 → 500 slots in
  multiples of 50 while ad-hoc work stays On-Demand. Its materialized view + BI Engine step:
  Standard edition has no BI Engine, so those dashboards need Enterprise or On-Demand. Its
  "4,000 GB … roughly $25": 4,000 GiB is $24.41, 4,000 GB (decimal) is $22.74.
- `content/gcp/facts/gcp-reference.json`: worth adding as checked defaults: load jobs per
  table per day 1,500; on-demand slots per project 2,000; autoscaling step 50 slots.
- `notes/gcp/plan.md` line for this lesson lists metrics "Bytes scanned, Slots used, Query
  cost"; the lesson has Checkout p99, Query slots, Ingest path, Billing / IAM.
