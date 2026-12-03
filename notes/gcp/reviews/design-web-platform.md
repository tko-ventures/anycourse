# Review notes: `gcp/design-web-platform`

Independent first-pass review, 2026-12-03, against `docs/REVIEW.md`, `docs/AUTHORING.md`, `docs/GROUND-TRUTH.md`, `content/gcp/subject.js`, `content/gcp/facts/gcp-reference.json`, and earlier review notes (`load-balancing.md`, `cloud-spanner.md`, `pubsub-reliability.md`, `multi-region-dr.md`, `observability.md`, `firestore-bigtable.md`, `cloud-storage.md`, `cloud-run.md`, `security-vpc-sc.md`). Evidence: local `gcloud 499.0.0` help text (read-only) and primary Google Cloud documentation retrieved via web search on 2026-12-03. Only `content/gcp/lessons/design-web-platform.js` and this file were edited.

## 1. Factual errors fixed (`#step: before → after (evidence)`)

- **#4 & Recap (serverless NEGs vs health checks):** Callout claimed *"If one region fails health checks, the Global External ALB shifts traffic automatically"* and Recap attributed automatic regional failover directly to serverless NEGs. Backend services backed by serverless NEGs (Cloud Run) do **not** support active load-balancer health checks; regional failover relies on Global External ALB **outlier detection** (`consecutiveErrors` / `consecutiveGatewayFailure` on live 5xx / 502–504 responses). Updated #4 body, callout, `alb` tag (`outlier detection`), panel, Recap, and Quiz Q2. Fixed #4 panel wording (`scales up to 80 concurrent requests/container (up to 1000)` → `default concurrency 80/instance (max 1000); min-instances = 2`). Evidence: `load-balancing.md`, `multi-region-dr.md`, `cloud.google.com/load-balancing/docs/negs/serverless-neg-concepts`.
- **#6, #7 & Recap (`nam-eur-asia1` Spanner quorum & latency claims):** Step 6 labeled Spanner `nam-eur-asia1 quorum` without noting voter placement, and #8 claimed Checkout commits in Spanner and *"responds in 28 ms"* (`Global p99 = 28 ms`). In `nam-eur-asia1`, all 5 voting replicas sit in North America (`us-central1` default leader 2R, `us-central2` 2R, witness `us-east1`), while `europe-west1` and `asia-east1` hold non-voting read-only replicas. EU writes therefore cross the Atlantic to Iowa (~115 ms in `cloud-spanner`), while catalog/read paths stay at 28 ms via Memorystore, CDN, and local read-only replicas. Clarified voter placement in #6–#7, Recap, and Quiz Q4, removed the false `"responds in 28 ms"` Spanner-commit claim in #8, and noted `"Avoid app sequential PKs"` in #7 callout (`AUTO_INCREMENT`/`SERIAL` alias bit-reversed `IDENTITY` in Spanner, per `cloud-spanner.md`).
- **#8 (Pub/Sub dead-letter attempts & subscription):** *"dead-letter topic after 5 retries"* → *"after 5 delivery attempts"* (`max-delivery-attempts = 5`: 1 initial delivery + 4 retries), updated box sub (`order.created · 5 attempts`), panel (`5 attempts + DLT sub`), and callout explaining that a dead-letter topic stores nothing without its own subscription. Evidence: `gcloud pubsub subscriptions create --help`, `pubsub-reliability.md`, `cloud.google.com/pubsub/docs/dead-letter-topics`.
- **#3 (Cloud CDN vs Cloud Armor evaluation order):** Diagram showed `Bot Flood` hitting `Cloud Armor` outside the ALB path (`403 drop` label colliding with `✕`), while text implied edge rate limits and OWASP rules run indiscriminately. Reordered #3 so `Global ALB + CDN` answers 85% static GET hits at edge PoPs and forwards misses + `/api/*` down through `Cloud Armor` (`429 throttle · 403 WAF`), separating `429 / 403` cleanly from `✕`. Evidence: `load-balancing.md`, `gcloud compute security-policies rules create --help`.
- **#5 (Memorystore networking & V4 Signed URLs):** Removed *"inside each region's VPC"* (`Memorystore for Redis` runs on internal IPs in a Google-managed VPC peered with yours by default via `direct-peering`; `gcloud redis instances create --help`), added `Direct VPC egress` (needs a `/26` or larger subnet; `gcloud run deploy --help`), and specified keyless 15-minute V4 Signed URL minting via `roles/iam.serviceAccountTokenCreator` plus bucket CORS for browser `PUT`s (`gcloud storage sign-url --help`, `cloud-storage.md`).
- **#9 (Observability trace propagation & links):** Replaced `dataTier → obsTier` (`traces`) with direct `edgeRun → obsTier` (`logs + trace`) plus `eventsTier → obsTier` (`worker SLOs`) because Spanner/Redis/GCS do not export traces directly (`observability.md`), and clarified in #9 callout that ALB and Cloud Run pass `traceparent` to Spanner client spans while apps must inject trace context into Pub/Sub message attributes for async worker spans (`cloud.google.com/trace/docs/trace-context`).
- **#2 (Regional LB & non-failure tones/flows):** Removed "public internet hops" assumption (Premium Tier Regional LB enters Google PoPs early, per `load-balancing.md`), kept `Cloud Storage` linked from `Cloud Run` (`r2g` `origin miss` instead of `Regional LB → Cloud Storage`), changed `denied` packets on arriving traffic (#2 `s2l`, #6 `r2e`/`e2u`) to `http` / `repl`, and switched non-failing amber components (#2 `lb`/`gcs`, #6 `usSql`/`e2u`) off red. Dropped redundant `denied` from `legend` (shared the same red square as `fail`) and added `repl`.
- **#1, #2, #3, #5, #6, #8, #9 (Duplicate `<span class="term">` wraps):** Removed 11 re-definitions already defined in earlier modules (`Cloud Run`, `Regional HA`, `Anycast IP`, `Cloud Armor`, `Cloud CDN`, `Memorystore`, `Signed URLs`, `async replica`, `Cloud Spanner`, `Pub/Sub`, `dead-letter topic`, `Cloud Trace`, `error budget`), keeping `<span class="term">` only for newly defined terms (`serverless NEGs`, `outlier detection`, `Direct VPC egress`).

## 2. Learnability & visual edits

- Unified per-step panel IDs (`basePanel`, `probPanel`, …) to `info` across Steps 1–10 and rewrote `changes` lines to track real node/metric diffs. Extracted `platformScene()` for Steps 9–10.
- Marked illustrative baseline figures in #1 (`140 ms`, `99.9%`), #2 (`320 ms`), #4 (`45 ms`), and #5 (`28 ms`) as `"in this example"` / `"here"`.
- Adjusted #2 (`gcs` at `x=640`, `r2g` `labelAt: 0.65`) to resolve `validate` label-overlap warning; nudged `r2e` (#6), `c2s`/`c2q` (#7), `c2s` (#8, `spanner` moved up to `y=58` and `chk`/`pubsub` down to `y=218`), and `e2d`/`e2p` (#9) so animated packets and bends clear labels.
- Tightened #5 body (59 → 41 words) so the entire callout displays unclipped at `1440×900`, and tightened #10 Recap bullets (83 → 62 words, removing Recap-only IAM roles and the em dash in `next`) so all 5 takeaways fit above the navigation buttons without clipping.
- Shortened timeline `short` labels (`Edge shield` → `Edge WAF`, `Redis + GCS` → `Offload`, `Async Pub/Sub` → `Pub/Sub`, `Observe SLO` → `Observe`) so no label truncates on desktop (`1440×900`) or phone (`390×844`).

## 3. Quiz changes

- Rewrote Q1–Q4 distractors to replace strawmen (`allUsers indefinitely`, static JSON key in browser, `Cloud Spanner turns off ACID`, `Cloud Run cannot make outbound HTTPS calls`) with realistic misconceptions, and added Q2 on `outlier detection` vs active probes / DNS updates for Cloud Run serverless NEGs plus Q5 on `_Default` exclusion filters and `traceparent` Pub/Sub attributes.
- Balanced option lengths (`75/74/72`, `69/70/73`, `66/69/64`, `68/68/68`, `69/68/69`) and varied answer indices (`[1, 2, 0, 2, 1]`).

## 4. Verification

- `npm run validate -- gcp/design-web-platform`: `10 steps · 0 errors · 0 warnings`.
- `npm run content -- gcp/design-web-platform -- --all`: `1 lesson · 0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore`).
- `npm run facts -- gcp`: `0 names not in gcp/facts/gcp-reference.json` (final pass: `506 mentions of known names`).
- `node -e` check: summary 102 chars, step bodies 37–44 words (Recap 62 words), max sentence 23 words across all steps and callouts, 0 em dashes, 0 duplicate `<span class="term">` terms across lessons 1–32.
- Inspected all 10 desktop (`1440×900`) PNGs and phone (`5,9` at `390×844`) PNGs in `/tmp/shots-design-web-platform` (inspecting desktop before phone), then removed `/tmp/shots-design-web-platform`.

## 5. Open doubts & outside-file items

- **Open doubts:** Latency (`140, 320, 95, 45, 28 ms`) and availability (`99.9%–99.99%`) metrics are illustrative; `Global p99` tracks the read/browse path (`28 ms`) in Steps 6–10 while EU order writes to `nam-eur-asia1` cross the Atlantic (~115 ms). Step 5 shows one region (`EU Cloud Run`) to keep the cache + Signed URL diagram clear.
- **Outside-file items (not edited):** `content/gcp/lessons/design-analytics-pipeline.js` line 148 also wraps `<span class="term">Pub/Sub</span>` and line 149 uses `"after 5 delivery attempts"` (good) alongside `ordering key` (already defined in `pubsub-reliability`); `content/gcp/pages/cheatsheet.js` line 49/162 items noted in earlier reviews remain untouched.

## Second pass (2026-12-03)

Rechecked the lesson against the landed corrections, `cloud-run.js`, `cloud-spanner.js`, `load-balancing.js`, `observability.js`, `gcp-reference.json`, read-only `gcloud 499.0.0` help, and Google Cloud docs fetched 2026-12-03. Only this lesson and this note were edited.

### Factual errors fixed (`#step: before → after (evidence)`)

- **#4 callout: "Warm min-instances prevent cold starts" → "min-instances keeps only those instances warm; a burst past them still cold-starts."** Matches the Cloud Run correction: one warm floor does not cover scale-out past it (`cloud-run.js` recap; `gcloud run deploy --help` only describes `--min-instances` as the minimum count). Same callout: "outlier detection drives failover" → "enable outlier detection". Serverless NEGs are not probed, and outlier detection is optional on the backend service, not the default (`docs.cloud.google.com/load-balancing/docs/negs/serverless-neg-concepts`, "Enable outlier detection", fetched 2026-12-03). `gcloud 499.0.0 compute backend-services update --help` has no outlier flag; the field is API `outlierDetection`.
- **#7 callout: "EU/Asia replicas serve reads" → "Stale reads can use the EU replica; a strong read still asks the leader."** `nam-eur-asia1` still has every voting replica in North America (Iowa leader, Oklahoma, South Carolina witness; Belgium and Taiwan are read-only). A strong read asks the leader for the latest timestamp (`cloud-spanner.js`; instance-configurations doc, 2026-12-01). Not local active-active.
- **#9 callout: "ALB and Cloud Run pass traceparent into Spanner client spans" → "Cloud Run forwards traceparent on the request. Copy it into Pub/Sub attributes so worker spans join that same trace."** The load balancer does not write Spanner spans. Pub/Sub’s own OpenTelemetry path starts a new message trace and injects `googclient_` attributes (`docs.cloud.google.com/pubsub/docs/open-telemetry-tracing`, 2026-12-02). Joining the checkout waterfall is an app copy of `traceparent`.

### Quiz

- **Q2 why:** "Global External ALB uses outlier detection" → "With outlier detection enabled, consecutive 5xx responses eject the failing region." Answer stays index 2. Probes from `35.191.0.0/16` remain the wrong option for a serverless NEG.

### Learnability

- No scene edits. Desktop shots of steps 2, 3 (busiest), 4, 7, 8, 9 and phone shots of 3 and 7 (`390x844`) showed no new overlap or clipped callouts. Temp dirs removed. Not written into `shots/`.

### Verification

- `npm run validate -- gcp/design-web-platform`: 10 steps, 0 errors, 0 warnings.
- `npm run content -- gcp/design-web-platform`: 0 likely mistakes, 0 to review. No `checks.ignore`.
- `npm run facts -- gcp`: 0 names missing (501 mentions of known names).
- `node -e`: edited callouts and the Q2 why stay at or under 18 words a sentence. No em dashes.

### Open doubts

- **Global p99 stays 28 ms** on steps 6–10. That figure is the browse path from step 5. An EU order write to `nam-eur-asia1` still crosses to Iowa (about 115 ms in `cloud-spanner`). The chip does not move.
- **Cloud Run service health** (docs 2026-11-18) can also shift a global external Application Load Balancer off an unhealthy region using aggregated readiness probes (60% of instances). It is not an LB probe from `35.191.0.0/16`. This lesson keeps outlier detection, which earlier lessons teach. Not added.
- **Spanner 99.999%** on the step 7 panel matches the multi-region configurations page. Editions now put multi-region on Enterprise Plus ("up to 99.999%"). The panel does not name the edition.
- Availability percents and the other latencies stay illustrative, as in the first pass.
