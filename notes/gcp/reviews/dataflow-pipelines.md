# Review notes: `gcp/dataflow-pipelines` (Dataflow: Batch & Streaming Pipelines)

First pass, 2026-12-03, by an independent reviewer (not the writer). Reviewed against
`docs/REVIEW.md`, `docs/AUTHORING.md`, `docs/GROUND-TRUTH.md`, `content/gcp/subject.js`,
`content/gcp/facts/gcp-reference.json`, the notes of `pubsub-basics` and `pubsub-reliability`,
local `gcloud 499.0.0` help (read-only, no login) and Google Cloud / Apache Beam
documentation fetched on the review date. Doc phrases in quotes are as the fetch tool
returned them; I did not compare them with the pages character by character.

Result: `npm run validate -- gcp/dataflow-pipelines` 0 errors, 0 warnings ·
`npm run content -- gcp/dataflow-pipelines` 0 likely mistakes, 0 to review ·
`npm run facts -- gcp` 0 unknown names. No `checks.ignore` entries.

## Evidence used

- `gcp-reference.json`: `dataflow.googleapis.com` (API), `roles/dataflow.worker` ("execute
  Dataflow pipeline worker tasks").
- `gcloud dataflow jobs run --help`: `--enable-streaming-engine`, `--max-workers`,
  `--num-workers`, `--service-account-email`.
- docs.cloud.google.com/dataflow/docs/streaming-engine: benefits are "Reduced CPU, memory,
  and Persistent Disk storage resource usage on the worker VMs", "More responsive Horizontal
  Autoscaling" and supportability; it "moves pipeline execution out of the worker virtual
  machines (VMs) and into the Dataflow service backend"; enabled by default for Python
  (2.21.0+, cannot be disabled from 2.45.0) and Go (2.33.0+); Java needs
  `--enableStreamingEngine`. The page gives no latency figure.
- docs `shuffle-for-batch`: "Batch jobs use Dataflow shuffle by default"; it "moves the
  shuffle operation out of the worker VMs and into the Dataflow service backend".
- docs `pipeline-lifecycle`: "When running in batch mode, bundles that include a failing item
  are retried four times"; "When running in streaming mode, a bundle that includes a failing
  item is retried indefinitely, which might cause your pipeline to permanently stall."
- docs `concepts/streaming-with-cloud-pubsub`: "Don't use Pub/Sub dead-letter topics with
  Dataflow"; "Dataflow doesn't send negative acknowledgements when pipeline code fails";
  "exponential backoff does not work with Dataflow"; "implement the dead-letter pattern
  explicitly in the pipeline"; the connector can "read the event timestamp from an attribute
  on the Pub/Sub message" (`withTimestampAttribute`), "Otherwise, by default it uses the
  Pub/Sub message timestamp" (publish time); "a client device might go offline and send older
  events after it reconnects".
- docs `concepts/security-and-permissions`: "By default, workers use the Compute Engine
  default service account"; "For the worker service account to be able to run a job, it must
  have the roles/dataflow.worker role."
- docs `horizontal-autoscaling`: "Horizontal Autoscaling is enabled by default for streaming
  jobs that use Streaming Engine"; without it you enable it yourself.
- beam.apache.org programming guide, sections 8 and 9: definitions of fixed, sliding and
  session windows; default windowing "does not allow late data" ("allowed lateness value of
  0"); the default trigger "emits the results of the window when the Beam's watermark passes
  the end of the window, and then fires each time late data arrives"; accumulating versus
  discarding panes. The guide calls them "additional outputs" with tags; "side output" is the
  older, still common name.
- Numbers: `node -e` gives 12 + 6 = 18; the step 7 log has 6 cells, 4 on time + 2 late, at
  3 clicks a cell = 12 + 6.

## 1. Factual errors fixed

- **#5 → #6 the numbers contradicted each other.** #5 said all 18 queued clicks were uploaded
  at 11:08; #6 then had 12 of them on time and only 6 "arriving at 11:08" dropped. Nothing
  explained why 12 clicks arriving after 11:00 were on time. Now: 12 are sent at 11:01 and 6
  at 11:08 (#5, all 18 land in the wrong hour); the watermark passes 11:00 at about 11:02
  (#7, stated as an example), so the 12 get in and the 6 are late (#6). Metrics 18 → 6 → 0
  are unchanged and now follow.
- **#6 presented event time as a switch.** By default the Pub/Sub read stamps a message with
  its publish time (11:01 / 11:08 here), so "switching to event-time windows" alone changes
  nothing. The step now says the app sends the tap time with each click, and the callout
  names the option (`withTimestampAttribute` in Java, `timestamp_attribute` in Python).
- **#6 window types** were glossed in two words each ("tumbling hours", "rolling slices",
  "activity bursts"); the glossary is built from these sentences. Each now has a one-sentence
  definition matching the Beam guide, and `window` itself is defined.
- **#7 watermark definition was garbled** ("an event-time estimate of when all records up to
  timestamp T have arrived") → "a running estimate of the event time up to which all data has
  arrived". Late data is now defined, with the default (dropped: allowed lateness is 0).
  Panel line "watermark triggers normal on-time emission at 11:00" (reads as wall-clock 11:00)
  → "watermark passes 11:00 -> first result: 12 clicks". Diagram marks say what they bound
  ("watermark at 11:00", "state kept to 11:30"); BigQuery shows 12 -> 18.
- **#8 "routing malformed or past-lateness records" to the dead-letter output.** A try/catch
  in a ParDo cannot catch late data; the runner drops it at the grouping step. Removed.
- **#8 named the sink three ways** (body "GCS bucket", box "GCS / DLQ Sink", panel "GCS /
  Pub/Sub DLQ") → one: a dead-letter bucket in Cloud Storage.
- **#8 continuity with `pubsub-reliability`.** That lesson teaches the subscription-level
  dead-letter topic; a reader would reach for it here. New callout: it does not help with
  Dataflow (no nack when code throws; Google advises against the combination). Quiz Q3 has it
  as the tempting wrong answer.
- **#4 "Enable Streaming Engine"** read as always opt-in → on by default in the Python and Go
  SDKs, `--enableStreamingEngine` in Java. "window state, timers, and shuffle storage" →
  state and shuffle data (timers are not in the doc). "scaling far faster", panel "scales
  cleanly in seconds" → "autoscaling reacts faster" (doc: "more responsive"). Callout now says
  Dataflow Shuffle is the batch default.
- **#3 → #4 Freshness ~3 s → ~2 s** claimed that Streaming Engine makes rows fresher; the doc
  claims no latency gain. #3 is now ~2 s (the figure `bigquery-architecture` #6 gives for the
  Storage Write API) and #4 no longer moves Freshness.
- **#3 "provisions workers under `roles/dataflow.worker`"** → the worker VMs run as a service
  account that holds the role. "autoscales 3 → 16 VMs with backlog" → "adds more as load
  grows: 3 → 16 in this example".
- **#2 text said "through Kafka and Spark" while the diagram shows Pub/Sub** → a Pub/Sub
  subscription of shopper clicks. Box sub "shuffle disk OOM!" (a disk does not run out of
  memory) → "RAM full · disks full". The burst travelled as red `denied` packets on a red
  link although it arrives → `event` packets at a higher rate on an amber link.
- **Legend / packet kinds.** #6 used `fail` ("OOM / malformed") for late drops while the
  legend had `denied` for them → `denied`. Legend relabelled: rows written, wrong hour /
  dropped late, crash / malformed.
- **Metric "Time / Window"** held values that were not about time or windows ("ops toil",
  "streamed", "offloaded", "clean + DLQ", "unified DAG"). Now "Grouped by": file date →
  arrival time → event time → event +30 m. "Skew / Drops" → "Misplaced / lost". Every
  `changes` line follows; #7's − line now also lists `Dataflow (Event Time)`.
- **#9 "Scheduled batch jobs spin up Dataflow Shuffle"** → a batch job starts workers, reads
  the files, writes the result and stops. Worker pool "right-sized" → "run vs 24/7".

## 2. Learnability

- Terms defined where first used: shuffle (#2; it was used in #2 and #4 undefined), runner
  (#3), state (#4), window, fixed / sliding / session windows (#6), late data, pane (#7),
  ParDo (#8, was used undefined in the callout and the box).
- #4 zone "Dataflow Streaming Engine" contained the workers, which are not part of Streaming
  Engine → "Dataflow Streaming Job" with sub "Streaming Engine on".
- Titles of #2, #3, #5, #7, #8, #9 now say what happens. Goals reworded to match.
- #1: Apache Spark introduced in half a sentence; "24 hours behind" → "up to 24 hours".
- Recap rewritten to match the corrected steps.

## 3. Quiz

All four questions reworked, a fifth added. Answer positions 1, 2, 0, 1, 0; option lengths
within 9 characters of each other in every question.

- Q1: wrong options "Disable autoscaling so Pub/Sub buffers longer" and "processing-time
  triggers every 10 seconds" → "arrival time + 30 min lateness" and "event time with lateness
  0" (what #6 shows).
- Q2: wrong options were jokes (nightly Cloud Storage exports; skipping ParDo at 80% CPU) →
  larger local SSDs, pre-warmed VMs. "dramatically faster" dropped.
- Q3: wrong options (switch to Spark; BigQuery repairs JSON in Capacitor) → the batch rule
  (four tries) and the Pub/Sub dead-letter topic. Right option was garbled ("Exceptions stall
  retries infinitely").
- Q4: wrong option "custom Java threads on Compute Engine" → cap the streaming job at one
  worker; raise lateness to 24 h.
- Q5 (new, goal 5): a click that arrives when the watermark is past end of window + lateness.

## 4. Verify

- Screenshots: all ten steps at 1440×900 before and after, steps 6 and 7 at 390×844. Fixed
  from them: the metric row ran into the Replay button in #7 to #9 ("event time +30 m" →
  "event +30 m"). Screenshots were written outside the repo and deleted.
- The guide text of #4, #6, #7, #8 scrolls slightly at 1440×900 (the card scrolls by design).

## 5. Open doubts

- #7 "the watermark passes 11:00 at about 11:02" is an illustration. For Pub/Sub with a
  timestamp attribute Dataflow estimates the watermark from the backlog (it creates a tracking
  subscription), and the docs give no fixed lag. With a watermark that follows the clock
  within seconds, the 12 clicks sent at 11:01 would be late as well.
- #4 "2–8 smaller VMs" is the scenario's number. The doc promises less CPU, memory and disk
  per worker, not half the workers, and Streaming Engine usage is billed separately; the step
  says "in this example" and #9 says state costs money.
- #3 shows 3 → 16 autoscaling before Streaming Engine is on. Without Streaming Engine,
  streaming autoscaling must be enabled explicitly; the step does not say so.
- #5 "processing time" stands for arrival time. With defaults Dataflow would use the Pub/Sub
  publish time, which here is the same minute; the #6 callout names it.
- #7 accumulating panes written to BigQuery need an upsert or a later "latest pane" query;
  the callout only says the sink must overwrite.
- #6 morphs node `b11` from "11:00 Bucket" into "Late Stragglers" (kept from the original).
- Spark reading from Pub/Sub (#2) needs a connector; plausible, not checked.
- The lesson names no Pub/Sub topic for the clicks ("Pub/Sub Events"); `orders` and its
  subscriptions from the messaging lessons are not used here, so nothing can drift.

## 6. Outside my files

- `content/gcp/lessons/design-analytics-pipeline.js` #2 (lines 148 to 149) puts "exponential
  backoff" and "a dead-letter topic after 5 delivery attempts" on the Pub/Sub subscription
  that Dataflow reads in #4. Google: "Don't use Pub/Sub dead-letter topics with Dataflow" and
  "exponential backoff does not work with Dataflow". Its #5 side-output bucket is the right
  mechanism. Its #4 and quiz Q1 present event-time windows without the timestamp attribute,
  and the callout says Streaming Engine keeps workers "stateless".
- `content/gcp/lessons/bigquery-architecture.js` is the source of "~2 s" for the Storage Write
  API, which this lesson now uses from #3 on; if its reviewer changes that figure, change
  `~2 s` here (#3 to #10).
- `content/gcp/facts/gcp-reference.json`: nothing needed.

## Second pass (2026-12-03)

Independent second pass. First-pass text above is unchanged. First-pass fixes still hold: 12 clicks at 11:01 and 6 at 11:08, watermark illustration at about 11:02, Pub/Sub publish time unless `withTimestampAttribute` / `timestamp_attribute`, window definitions, one Cloud Storage dead-letter sink, Dataflow Shuffle on by default for batch, `roles/dataflow.worker`, and red only for a real drop or a failed job. Quiz answers stay at indexes 1, 2, 0, 1, 0. No templates, and the click stream is not the `orders` topic.

### Errors fixed

- #7: "a second result, 18, is emitted" → the default trigger's late pane is the 6 new clicks; a sink that adds them reaches 18. Accumulating panes repeat 18, so that sink must overwrite. Diagram: `panes 12, then 6`, link `12, then 6`, green `0 dropped` (not a fail mark). Evidence: Beam programming guide (fetched 2026-12-03), "If allowed lateness is set, the default trigger will emit new results immediately whenever late data arrives," and the default windowing uses discarding fired panes with allowed lateness 0. `node -e` gives 12+6=18 and 11:00+30 min=11:30.
- #7: "The trigger then emits those 6 clicks" sat after "the watermark reaches 11:30," which reads as if the 6 wait until lateness expires. Now: state stays until the watermark reaches 11:30, and the trigger emits the 6 on arrival. Same guide sentence. 11:30 is when further late data is dropped (quiz Q5).
- #7: late data is a record that arrives after the watermark passed the window end. The trigger is the rule for when a window emits. Allowed lateness default 0 is the guide's default, not an invented number. Goal and recap match.
- #3/#4: streaming autoscaling is the default only with Streaming Engine (`horizontal-autoscaling`). #3 now says autoscaling is on in this example (3 to 16 stays an example). #4: on by default in the Python and Go SDKs; Java passes `--enableStreamingEngine`; with it on, streaming autoscaling is the default, and without it you turn autoscaling on. Closes the first-pass doubt on #3.
- #5–#8: Freshness `~2 s stream` → `hourly`, so an hourly window is not shown as two-second fresh next to a watermark that passes 11:00 at about 11:02. #5 changes list the chip. #9 body: "Here that freshness is ~2 s." Changes: `Freshness hourly → batch vs 2 s`. The ~2 s figure is the example from `bigquery-architecture` (Storage Write API), not a Streaming Engine claim.

### Learnability

Glossary sentences for Dataflow, Apache Beam, runner, DAG, state, Streaming Engine, watermark, trigger, late data, allowed lateness, pane, side output and dead-letter are one self-contained sentence each. Streaming Engine body no longer says "compute only" (a boot disk remains). Recap bullet 2 still says workers are compute only.

### Quiz

Unchanged. Q1 and Q5 still match #7: lateness 0 drops data after the watermark passes the window end; after 11:30 the 10:55 click is dropped.

### Verify

- `npm run validate -- gcp/dataflow-pipelines`: 0 errors, 0 warnings. Step 7 body is 109 words. No `checks.ignore`.
- `npm run content -- gcp/dataflow-pipelines`: 0 likely mistakes, 0 to review.
- `npm run facts -- gcp`: 502 mentions, 0 unknown names. No names added to the facts file.
- `gcloud 499.0.0` `dataflow jobs run --help` (read-only): `--enable-streaming-engine` is present.
- Screenshots at 1440×900 of steps 6, 7 and 9, and step 7 at 390×844, under `/tmp`, then deleted. #6 drop stays a fail link. #7 late-but-accepted path is green. Panel lines fit. Phone view clips the wide diagram and the legend; that is the narrow canvas, not a new overlap.

### Open doubts

- #7 "passes 11:00 at about 11:02" is an illustration. With a timestamp attribute the watermark follows the backlog, and the docs give no fixed lag. A watermark that tracks the clock within seconds would also make the 12 clicks sent at 11:01 late.
- #4 "on by default in the Python and Go SDKs" matches the doc lead. Python still needs the SDK, Python 3, no CMEK, and workers in the job region; Go can disable it. Java stays opt-in.
- #5 defines processing time as arrival plus handling. Beam processing time is the worker clock. The metric says "arrival time." The #6 callout correctly names Pub/Sub publish time as the default stamp.
- #5–#8 freshness "hourly" is the window size. With 30 minutes of lateness the total can still change until 11:30.
- #9 "~2 s" is an example for the unwindowed stream, not an hourly-window result and not an SLA. Streaming Engine is billed separately. "2–8 smaller VMs" is an example.
- Recap still says workers are "compute only." A small boot disk remains; the #4 body says workers no longer hold shuffle and state.
- The six clicks at 11:08 are drawn as one late pane of 6. The guide says the default trigger fires whenever late data arrives, so separate arrivals could be separate panes.
- Node `b11` still changes from "11:00 Bucket" to "Late Stragglers."
- Spark reading Pub/Sub in #2 was not rechecked.
- Clicks stay "Pub/Sub Events," not topic `orders`. At-least-once, the 10-second ack deadline, and "Dataflow does not nack when your code throws" stay aligned with the messaging lessons. The 2026 Pub/Sub doc also says Dataflow can nack for internal reasons, which is why Google says not to combine the two. The lesson's narrower claim is the one that matches the callout.
