# Review notes: `gcp/cloud-run`

First pass, 2026-12-02. Reviewed against `docs/REVIEW.md`, `docs/AUTHORING.md`,
`docs/GROUND-TRUTH.md`, `content/gcp/subject.js`, `content/gcp/facts/gcp-reference.json`,
local `gcloud 499.0.0` help text (read-only) and the Cloud Run documentation fetched on
the review date (`docs.cloud.google.com/run/docs/...`; `cloud.google.com/run/docs/...`
redirects there). Quoted doc phrases are as the fetch tool returned them; I did not
compare them with the pages character by character.

## 1. Factual errors fixed

- **#1 metric: Concurrency `1 req/inst` → `80 req/inst`.** Step 1 is a default deploy,
  and step 3 said "restore the default of 80", so the starting value cannot be 1.
  Step 2 now lists `Concurrency 80 → 1 req/inst` in `changes`. (Ground truth
  `cloud-run.concurrency` = 80; docs `about-concurrency`.)
- **#2 Cold start `650` ms vs #5 `850` ms → `850` in both.** Same image, same example;
  two different numbers were presented with no reason. Both steps now say the figure is
  from this example.
- **#2 drawn as failure → drawn as slow.** Red zone, red links, red tag and a `denied`
  packet that never came back ("waste / bottleneck" in the legend). The requests are
  served, only late. Now amber, an `http` flow that returns, label `+850 ms`. The
  `denied` legend entry is gone (red is for failure only, AUTHORING "One world").
- **#4 Instances `1 → 2` → stays `1`.** The export is one more request on the same
  Storefront container (concurrency 80), not a second instance. The dead box is now
  labelled `Export request`, and #5 reads `Instances 1 → 0`.
- **#4 what the timeout does.** "aborts the connection" → "closes the connection and
  returns HTTP `504`" (docs `configuring/request-timeout`: "closes the network connection
  and returns an HTTP 504 error"; default 5 minutes, maximum 60 minutes).
- **#4 the 45-minute export fits under the 3600 s maximum** (45 × 60 = 2700 s), so "the
  timeout kills it" was only true at the default. The callout now says so and gives the
  real reason not to raise it: the caller must hold one connection open that long (docs:
  above 15 minutes, implement retries and tolerate reconnects). Quiz Q4 uses the same point.
- **#4 vs #9 and quiz: "catalog PDF export" vs "PDF Invoice Job" / "invoice PDF batch".**
  Now the invoice export everywhere (also what `choosing-compute` step 5 calls it).
- **#5 "waiting to pull and boot a fresh container".** Image size and pulling do not set
  Cloud Run's cold start (docs `tips/general`: image size "does not affect container
  startup times"; images are streamed). Now "starts a new instance". Added "within about
  15 idle minutes" (docs `about-instance-autoscaling`: idle instances kept "up to 15
  minutes").
- **#5 callout "cuts dev and low-traffic bills to $0"** → idle hours are free; a
  low-traffic service still pays for its requests.
- **#6 "Morning requests land with zero cold start"** → "the first morning request lands
  on it with no cold start". One warm instance covers one instance's worth of traffic;
  a burst beyond it still cold-starts more.
- **#8 title and text: "instant", "in seconds", "immediately"** → removed. Docs
  `rollouts-rollbacks-traffic-migration`: "traffic routing adjustments are not
  instantaneous"; in-flight requests "continue to completion". The step now names the
  command, `gcloud run services update-traffic` (gcloud help: `--to-revisions=REV=100`).
- **#8 failed link on a path that carries no traffic.** After the rollback the diagram
  still fired `fail` packets from the endpoint to `rev-2` over a `style: 'fail'` link
  labelled `0% (500s)`. Now `style: 'off'`, label `0%`, no flow.
- **#9 a Job is not free of timeouts.** A job task has its own limit, `--task-timeout`,
  default 10 minutes, maximum 168 hours (docs `configuring/task-timeout`; flag in
  `gcloud run jobs create --help`). A 45-minute task moved into a Job with defaults would
  be stopped at 10 minutes. Step 9 and its panel now set `--task-timeout=60m`. The quiz
  `why` no longer says Jobs run "without HTTP timeout limits" as if they had none.
- **#9 `Public Caller` sub "no invoker role" → "no ID token"**, to match the body
  ("callers without one get 403"). 403 for a missing token is what the docs give
  (`troubleshooting`: "Calls missing an auth token might cause the 403 error"; 401 is for
  a malformed or invalid token). The IAM check happens "before the request reaches your
  container" (`authenticating/overview`).
- **Invented component name `Cloud Run Proxy` / `Run IAM Proxy` → `HTTPS endpoint`.**
  Google's docs call it the service's HTTPS endpoint (a `run.app` URL); "Cloud Run proxy"
  is what `gcloud run services proxy` (a local tool) is called. The node keeps one id
  (`proxy`) through step 9 instead of being replaced by `iamGate`.
- **`Batch Trigger` → `Cloud Scheduler`** (the real name; `cloudscheduler.googleapis.com`
  is in the ground truth). Not introduced as a term here.

Checked and left as they were: default concurrency 80 and maximum 1000; request timeout
300 s / 3600 s; `min-instances` default 0; revisions immutable (docs `resource-model`:
"You cannot modify a revision after its creation"); services regional and replicated
across zones; `--no-traffic`; `roles/run.invoker` to `allUsers` for a public service;
ID token from the caller's service account (`authenticating/service-to-service`);
the `next` callout names lesson 14 as in `subject.js`.

## 2. Learnability edits

- Terms defined where they first appear: `instance` (#1), `cold start` moved from #5 to
  #2 (the metric and callout used it there), `concurrency` now a definition sentence
  (#3), `request timeout` (#4), `canary` (#7), `ID token` (#9). `allUsers` explained in
  the #9 callout (first use in the course).
- #2 no longer says `--concurrency=1` before concurrency is defined; #3 names the flag.
- #3 panel no longer introduces the timeout a step early.
- Metric values that did not fit the "Traffic & auth" label: `300 s timeout!` →
  `504 at 300 s`, `0 to cold boot` → `first hit waits`, `90% v1 / 10% v2` →
  `90% / 10% canary`, `100% v1 rollback` → `100% rev-1` (the lesson says rev-1/rev-2,
  not v1/v2).
- #7 panel notes that real revision names start with the service name (gcloud help,
  `--revision-suffix`); `rev-1`/`rev-2` are shorthand.
- #9 tags `1 instance` and `1 task` explain why Instances reads 2.
- `changes` lines shortened and matched to the diagram in every step; ASCII `->` and
  `>=` replaced with `→` and `≥`.
- Recap rewritten to match (six short bullets; the quiz header still shows at 1440×900).
- A sixth goal (the timeout) was tried and dropped: it made the "You'll learn" card
  taller and pushed step text out of view.

## 3. Quiz changes

All four questions kept their goal and answer index (1, 2, 0, 1); distractors replaced
because they were jokes or strawmen (delete the service, SSH into a container, "routes
to Spot VMs", "forbids outbound connections").

- Q1: distractors are now "raise concurrency to 1000" and "deploy a fresh revision every
  evening". Lengths 73/68/71.
- Q2: "rebuild in CI" (works, but slower) and "edit rev-2 in place" (impossible).
  Lengths 74/74/72.
- Q3: asks what concurrency 80 changes; distractors are "queues them one after another"
  and "the 81st request is refused". Lengths 69/69/69.
- Q4: "allUsers + a 3600 s request" and "Checkout as a Job". Lengths 83/82/86.

## 4. Verification

- `npm run validate -- gcp/cloud-run`: 0 errors, 0 warnings.
- `npm run content -- gcp/cloud-run --all`: 0 likely mistakes, 0 to review. No
  `checks.ignore` entries.
- `npm run facts -- gcp`: 0 names not in the ground truth.
- `node -e`: 45 min = 2700 s (> 300, < 3600, < 60 min task timeout); 80 requests at
  concurrency 1 → 80 instances, at 80 → 1; 90 + 10 = 100. Body 41–68 words per step
  (recap 74), no sentence over 25 words.
- Screenshots of all 10 steps at 1440×900 and steps 4 and 9 at 390×844, written outside
  the repo (`--out`), read, and not left in `shots/`.

## 5. Open doubts

- **Autoscaler target.** #3 says one instance "can serve all 80 shoppers at once", which
  is true of its capacity. Under sustained load the autoscaler aims at 60% of maximum
  concurrency (docs `about-instance-autoscaling`), so 80 steady concurrent requests
  would settle at 2 instances. Left as a beginner simplification.
- **Default concurrency via gcloud.** The docs now say the gcloud/Terraform default is
  "80 times the number of vCPUs" (80 for the default 1 vCPU; the console default is 80).
  The lesson and ground truth say 80.
- **Public access.** The docs now recommend disabling the Invoker IAM check
  (`--no-invoker-iam-check`) for public services; granting `allUsers` still works and is
  what the lesson teaches. The local SDK (499, Oct 2024) still calls that flag
  invitation-only, so it was not added.
- **850 ms and 40 ms** are illustrative and labelled as such in #2 and the #4 panel; not
  measured.
- **Instances = 2 in #9–#10** counts one Checkout instance plus one running job task.

## 6. Outside my files (not changed)

- `content/gcp/facts/gcp-reference.json`: consider adding `cloud-run.task-timeout`
  (default `600 s`, note "per job task; up to 168 h") and `cloud-run.max-instances`
  (default `100` per revision), both from the pages above.
- `content/gcp/lessons/design-web-platform.js` (line 82) and `when-not-gcp.js` (line 148) wrap
  `Cloud Run` in `<span class="term">` again; it is defined here first.
- `content/gcp/lessons/choosing-compute.js` step 5 moves invoice PDFs to Cloud Run Jobs
  without the task timeout; its reviewer may want the same `--task-timeout` note.
- `notes/gcp/plan.md` line 61 lists this lesson's third metric as "Active reqs"; the
  lesson uses "Concurrency".

## Second pass (2026-12-03)

Rechecked the first-pass fixes against the lesson, `gcp-reference.json` (`cloud-run.concurrency` 80, `cloud-run.timeout` 300 s, `cloud-run.min-instances` 0, `roles/run.invoker`), read-only `gcloud 499.0.0` help, and Cloud Run docs fetched 2026-12-03 (`docs.cloud.google.com/run/docs/...`). Those fixes still hold: concurrency starts at 80; cold start is 850 ms in both steps and drawn amber, not as a denied packet; the export stays on one instance; the story is the invoice PDF throughout; scale-to-zero does not blame image size; one warm instance covers the first request; rollback has no fail packets on the 0% revision; missing token is 403; the node is an HTTPS endpoint, not a proxy. `node -e`: 45×60 = 2700 s (above 300, below 3600); 10×60 = 600 s; 60×60 = 3600 s; 15×60 = 900 s; 168×3600 = 604800 s; 90+10 = 100.

### Factual errors fixed

- **#4: "The export never finishes" / "cuts off long work" → the HTTP call ends, the container may not.** Before: timeout "cuts off" the export. After: Cloud Run closes the connection and returns HTTP 504; the container may keep working. Panel: "cut off at 300 s" → "504 at 300 s; container may continue". (docs `configuring/request-timeout`: closes the connection, returns 504, and "doesn't terminate the container instance".)
- **#4 callout: a 3600 s timeout "would fit" if the caller holds the connection → above 15 minutes the caller must also tolerate reconnects.** 2700 s is under the 3600 s maximum, so the default 300 s is what returns 504. (Same page: above 15 minutes, implement retries and tolerate reconnects. A reconnect is a new request.)
- **#8: bare `gcloud run services update-traffic` → `--to-revisions=rev-1=100`.** The command does not move traffic without the flag. In-flight requests still finish; the 0% link stays `style: 'off'` with no fail flow. (`gcloud run services update-traffic --help` example `--to-revisions=myservice-cp9kw=100`; docs `rollouts-rollbacks-traffic-migration`.)
- **#9 glossary: "a container that runs a task" → "a container that runs to completion and exits".** The task runs the container. `--task-timeout` default 10 minutes, set to 60m, is unchanged (docs `configuring/task-timeout`: default 10 minutes, maximum 168 hours; gcloud flag `--task-timeout` kills the attempt).
- **Recap: "min-instances ≥ 1 removes the cold start" → "keeps that many warm, so they skip the cold start".** One warm instance does not cover a burst past it. Step 6 already said only the first morning request.

### Quiz

No quiz edits. Q3 still describes capacity (one instance can hold 80), not the autoscaler's steady-state target. Q4's 3600 s request is still the tempting wrong setup; 2700 < 3600, and the `why` is the held connection, not a too-small maximum.

### Verification

- `npm run validate -- gcp/cloud-run`: 0 errors, 0 warnings.
- `npm run content -- gcp/cloud-run`: 0 likely mistakes, 0 to review. No `checks.ignore`.
- `npm run facts -- gcp`: 0 names not in the ground truth.
- Screenshots of steps 4, 7, 8, 9 at 1440×900 and step 4 at 390×844, under `/tmp`, read, then deleted. Desktop panels fit; the 504 path is a failed request (red), the page request stays green, and rev-2 at 0% has no fail packets. Phone viewport crops the tall page; node positions were not changed.

### Open doubts

- **Concurrency default.** `about-concurrency` (2026-11-18): gcloud/Terraform default is 80 times the vCPU count, and only when the service is created; the console default is 80. `configuring/services/cpu`: default 1 vCPU, so 80×1 = 80. `configuring/concurrency`: `--concurrency default` restores 80. Lesson and ground truth stay at 80. Not changed.
- **Autoscaler target.** Still 60% of maximum concurrency under sustained load (`about-instance-autoscaling`). #3 and Q3 stay on capacity ("can serve").
- **`--no-invoker-iam-check`.** `gcloud run deploy --help` (499.0.0) still says invitation only. Not taught. `allUsers` + `roles/run.invoker` remains the public path. Troubleshooting (2026-12-02): missing token is 403; a bad token is 401.
- **`min-instances` scope.** Lesson uses the revision-level name (`--min-instances` in gcloud 499 and in current docs). 2026 docs prefer service-level `--min`, which does not create a revision and is split across the traffic percentages. Not added.
- **Minimum instances are best-effort** and can restart (`configuring/min-instances`). The lesson states the intended "stays started" behavior.
- **850 ms and 40 ms** remain illustrative. **Instances = 2** in #9–#10 is one Checkout instance plus one job task.
- gcloud 499 help does not print the numeric defaults for `--concurrency`, `--timeout`, or `--task-timeout`. Those numbers are from the docs above, not from the CLI text.
