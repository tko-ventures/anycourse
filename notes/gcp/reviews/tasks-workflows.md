# Review notes: `gcp/tasks-workflows` (Cloud Tasks, Eventarc & Workflows)

First pass, 2026-12-03, by an independent reviewer (not the writer). Reviewed against
`docs/REVIEW.md`, `docs/AUTHORING.md`, `docs/GROUND-TRUTH.md`, `content/gcp/subject.js`,
`content/gcp/facts/gcp-reference.json`, local `gcloud` help text (read-only) and Google Cloud
documentation fetched on the review date. Doc phrases are quoted as the fetch tool returned
them; I did not compare them with the pages character by character.

Result: `npm run validate -- gcp/tasks-workflows` 0 errors, 0 warnings ·
`npm run content -- gcp/tasks-workflows` 0 likely mistakes, 0 to review ·
`npm run facts -- gcp` 0 unknown names. No `checks.ignore` entries.

## Evidence used

- `gcloud tasks queues create --help`: `--max-dispatches-per-second` "The maximum rate at
  which tasks are dispatched from this queue"; `--max-concurrent-dispatches`, `--max-attempts`,
  `--min-backoff`, `--max-backoff`, `--max-doublings` exist.
- `gcloud tasks create-http-task --help`: `--schedule-time` "The time when the task is
  scheduled to be first attempted"; OIDC token needs `iam.serviceAccounts.actAs` on the
  service account.
- docs.cloud.google.com/tasks/docs/reference/rest/v2/projects.locations.queues: rate limit is a
  token bucket; `maxBurstSize` "is generally at least equal to `maxDispatchesPerSecond` but
  might be higher to accommodate bursts"; maximum rate 500/s per queue.
- docs.cloud.google.com/tasks/docs/reference/rest/v2/projects.locations.queues.tasks: success
  is "[200 - 299]"; "If any other HTTP response code is returned or no response is received,
  the task will be retried"; on 429 or 503 "Cloud Tasks will use a higher backoff rate".
- docs.cloud.google.com/tasks/docs/quotas: "Maximum schedule time for a task: 30 days from
  current date and time."
- docs.cloud.google.com/pubsub/docs/push: "Pub/Sub adjusts the number of concurrent push
  requests using a slow-start algorithm"; "The push window increases on any successful
  delivery and decreases on any failure"; "If you send a negative acknowledgment or the
  acknowledgment deadline expires, Pub/Sub resends the message." No rate setting exists.
- `gcloud pubsub subscriptions create --help`: `--max-retry-delay` "between 0 and 600 seconds".
- `gcloud eventarc triggers create --help`: `--event-filters` "Only events that match all
  these filters will be sent to the destination. The filters must include the type
  attribute"; one destination per trigger ("Exactly one of these must be specified").
- docs.cloud.google.com/eventarc/standard/docs/overview and
  .../run/route-trigger-cloud-storage: "Eventarc Standard uses Pub/Sub as its transport
  layer"; "The retry characteristics of Eventarc match that of its transport layer"; events
  are delivered "in a CloudEvents format"; event type
  `google.cloud.storage.object.v1.finalized`; trigger needs a service account with
  `roles/run.invoker`.
- docs.cloud.google.com/eventarc/docs/roles-permissions (via search summary): Eventarc Event
  Receiver role "allows your Eventarc trigger to receive events from event providers"; Cloud
  Run Invoker role "allows your Eventarc trigger to call the target Cloud Run service".
- docs.cloud.google.com/workflows/docs/overview: "written in either YAML or JSON"; "can hold
  state, retry, poll, or wait for up to a year".
- docs.cloud.google.com/workflows/docs/reference/syntax/retrying: retries are configured in a
  `try/retry` structure; `http.default_retry` must be named. `.../catching-errors`: "Workflows
  considers any HTTP request that returns status code `400` or greater failed"; an uncaught
  error fails the execution; `raise` is allowed in `except`.
- docs.cloud.google.com/workflows/docs/authentication: Cloud Run targets need
  `roles/run.invoker` for the workflow's service account.
- Workflows pricing (search summary of cloud.google.com/workflows/pricing; the page itself did
  not load): billed per 1,000 internal and external steps.
- `gcloud workflows --help`: "manage your Cloud Workflows resources", so the name "Cloud
  Workflows" used in the lesson is Google's own.
- Numbers: `node -e "console.log(500*60, 500*60/20, 500*60/20/60, 500*60-20*60,
  (1500-60)/60, 86400/60, 2*86400/60, 500/20)"` → 30000 1500 25 28800 24 1440 2880 25.

## 1. Factual errors fixed

- **#2 "saturates the partner API, triggering HTTP 429 failures and dropped updates"** →
  a push subscription has no rate setting; requests above the limit get 429 and are sent
  again later. Pub/Sub does not drop a nacked message; it resends it (push docs above).
- **#2 partner drawn `state: 'down'`, link drawn `fail`** (packets die halfway) → the partner
  is up and rate-limiting: `state: 'hot'`, a normal red link, requests bounce back as `429`.
  The topic was red; it is not failing, so it is green as in step 1.
- **#2 metric `IAM role: unthrottled`** is not a role → stays `pubsub.publisher`.
  `Dispatch control: 500/s flood!` → `no rate setting`.
- **#3 the fix had no cost.** 500/s in, 20/s out: a 60 s sale leaves 28,800 tasks waiting and
  takes 25 minutes to drain. Now in the body, the panel, a tag on the queue and a quiz
  question. Flow rates changed so enqueue is visibly faster than dispatch.
- **#3 "OIDC auth tokens" on calls to an external partner** removed (text, link label, panel,
  step 9 box). OIDC was never defined in the lesson, and the docs describe the token for
  "Cloud Run, or endpoints where you intend to validate the token yourself".
- **#3 added limits that the text implied but did not state:** `scheduleTime` at most 30 days
  ahead; any response outside 200–299 is retried.
- **#4 arrows pointed from Cloud Storage and Audit Logs to the poller, with `denied` packets.**
  A poller calls its sources: links now run poller → source, request out, empty answer back.
  Nothing is denied.
- **#4 "lag 60 s"** → "up to 60 s late". **"misses changes"** (title) → "reacts late"; the
  step never showed a missed change.
- **#4 metric `IAM role: ad-hoc pollers`** is not a role → dash.
- **#5 one trigger fed both bucket uploads and IAM audit events to Image Resizer.** A trigger
  has one event type and one destination (gcloud help above), and an image resizer has no
  use for IAM events. Now two triggers and a second service, `IAM Alerter` (also added to
  step 4 so that it does not appear from nowhere).
- **#5 tag `roles/run.invoker` on Image Resizer and `eventReceiver` on the trigger** read as
  if the service held the role. Text and panel now say the trigger's service account needs
  both, and what each is for.
- **#5 callout "handles transport … automatically"** → the transport is Pub/Sub, so an event
  can arrive twice (ties to the previous lesson's at-least-once delivery).
- **#6 link Topic A → Charge Card drawn `fail`, Charge Card drawn `down`.** The message is
  delivered and the service is up; the card is declined. Now a normal link, a red box
  without `down`, and the break is where it really is: no event to Topic B. Reserve Stock
  carries the tag "stock still held".
- **#6 panel "Charge Card failure has no undo"** → "no event, so the stock is never
  released". Choreography can compensate; it needs another topic and subscriber per failure
  path (callout).
- **#6 metric `IAM role: scattered roles`** → `pubsub.publisher`.
- **#7 "with built-in HTTP retries"** → "A call is retried only if its step declares a
  `retry` policy" (retrying docs above).
- **#7 missing identity:** the workflow's own service account needs `roles/run.invoker` on
  the services (panel).
- **#8 "Because Cloud Workflows knows Reserve Stock already ran, its try/except block
  runs…"** → you write the `except` block; Workflows does not undo anything by itself.
  Added why the declined card counts as an error (HTTP 402; status ≥ 400 fails the call).
- **#8 Charge Card `down` + `fail` link** → the call returns an error: request out, error
  back, red box without `down`. The Release Stock call was a `meta` packet; it is an HTTP
  call like the others.
- **Recap bullet 3** attributed delivery to `roles/eventarc.eventReceiver` alone → both roles.
- **Legend** listed `token` (OIDC / IAM auth), which no flow used, with the same amber diamond
  as `meta`. Removed. `denied` relabelled "429 / empty poll", `fail` "error returned".

## 2. Learnability edits

- Step 1 now says where the lesson is going (three jobs that Pub/Sub does not fit); steps 2,
  4 and 6 open with "First / Second / Third job".
- Terms defined at first use: `trigger`, `execution`, `saga` (was used in the summary, three
  step texts and a title without a definition), `CloudEvents` (what the envelope holds),
  Cloud Audit Logs ("the record of who changed what"; module 08 covers them later).
- "GCS" was never introduced in earlier lessons → "bucket".
- Step 6 scene laid out as a staircase; Topic A and Topic B no longer sit side by side with
  a link squeezed between them.
- Steps 7 and 8: the "execute" label sat on the zone border; moved with `labelAt`.
- Bodies cut to 55–70 words so no callout is clipped at 1440×900 (the originals of #3 and #5
  were clipped, and so were my first drafts). No sentence over 25 words.
- Recap rewritten around what each tool cannot or must do, 114 words.

## 3. Quiz changes

All four questions had one sensible option and two straw men ("cannot deliver JSON payloads
larger than ten bytes", "forbids calling more than one HTTP service"). Rewritten with
distractors a half-informed reader would pick, options within 6 characters of each other,
answers at positions 1, 0, 2, 1, 2.

- Q1 Cloud Tasks vs push subscription vs one workflow per order (the delay works there, the
  shared rate limit does not).
- Q2 new: what the partner sees after the sale (20/s for 25 minutes; not a delayed burst,
  not dropped tasks).
- Q3 Eventarc vs "a queue on the bucket" vs a scheduled workflow (still a poller). The old
  wrong option "Pub/Sub notification + push" was avoided on purpose: that design works.
- Q4 what Workflows adds: one execution that records results; not exactly-once, not
  automatic rollback.
- Q5 why Pub/Sub for the broadcast: a new reader is a new subscription. Wrong options:
  "workflows cannot run steps in parallel" (they can), "exactly once and in order by default".

## 4. Open doubts

- **Cloud Tasks rate is a token bucket, not a hard cap.** An idle queue may dispatch a short
  burst above `max-dispatches-per-second` (`maxBurstSize` is set by the service). The lesson
  says "sends 20 a second" and the quiz no longer says "strictly". A partner with a hard
  limit would also set `--max-concurrent-dispatches`; not taught here.
- **HTTP 402 for a declined card** is the scenario's choice, not a Google fact. Any status
  ≥ 400 behaves the same.
- **"Workflows bills per step executed"**: from a search summary of the pricing page (the
  page itself returned only its title). No prices are quoted in the lesson.
- **Eventarc at-least-once**: inferred from "uses Pub/Sub as its transport layer" and "retry
  characteristics … match"; I did not find the literal phrase "at-least-once" on the pages
  I fetched. The lesson says "the same event can arrive twice".
- The lesson describes Eventarc Standard (triggers). Eventarc Advanced (buses, pipelines) is
  not mentioned.
- Metric `IAM role` shows a dash in step 4 (a poller has no single role worth naming).
- Phone width: the diagram opens zoomed in on its left part, as in other lessons (engine).

## 5. Outside my files

- Nothing is required. Optional for `gcp-reference.json`: `roles/eventarc.eventReceiver`
  has the description "receive CloudEvents from Eventarc triggers"; the docs say the role
  lets a trigger "receive events from event providers" (the trigger receives, not the
  service). The lesson no longer depends on that wording.
- Shared world: this lesson adds an `IAM Alerter` Cloud Run service (shield, amber) and a
  `partner-queue` Cloud Tasks queue. No later lesson was checked for either name.

## 6. Experiments worth keeping

- `gcloud tasks queues create --help | grep -A6 max-dispatches-per-second`
- `gcloud eventarc triggers create --help | grep -B2 -A8 "event-filters="`
- `gcloud pubsub subscriptions create --help | grep -A6 "max-retry-delay="`
- Guide card fit at 1440×900: with a two-line title, about 8 body lines plus a three-line
  callout, or 9 body lines plus a two-line callout, before the callout is clipped.
