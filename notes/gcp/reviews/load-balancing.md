# Review notes: `gcp/load-balancing`

First pass, 2026-12-02. Reviewed against `docs/REVIEW.md`, `docs/AUTHORING.md`,
`docs/GROUND-TRUTH.md`, `content/gcp/subject.js`, `content/gcp/facts/gcp-reference.json`,
local `gcloud` help text (read-only) and Google Cloud documentation fetched on that date.

## 1. Factual errors fixed (`#step: before → after (evidence)`)

- **#4 (premise of the step):** "backend crash while Google’s edge probers are blocked or
  unconfigured … EU requests still route into the dead pool" → the step is now the
  detection window: EU backends crash, and for the first seconds EU PoPs still send
  requests there (502). Evidence: a backend service with VM backends always has a health
  check (`gcloud compute backend-services create --help`, `--health-checks`); and blocked
  probers would mark the *US* backends unhealthy too, so "EU 502, US ok" could not follow
  from a firewall mistake. 502 kept: `failed_to_connect_to_backend` is logged with 502/503
  (docs: load-balancing/docs/https/https-logging-monitoring).
- **#5:** "Enable active health checks … the Global External ALB drains EU PoPs" → the
  health check (already there) marks the EU *backends* unhealthy after 2 failed probes 5 s
  apart, about 10 s; EU PoPs keep terminating TLS and forward to `us-central1`. Evidence:
  `gcloud compute health-checks create http --help` (`--check-interval` default `5s`,
  `--unhealthy-threshold` default 2, `--timeout` `5s`). The 95 ms cost (the metric) is now
  in the text.
- **#4, #5, #10, quiz (probe ranges):** "probes sent from 130.211.0.0/22 and
  35.191.0.0/16" → "backends must allow ingress from 130.211.0.0/22 and 35.191.0.0/16, the
  source of probes and of the load balancer’s requests". Evidence: the current docs
  (load-balancing/docs/health-check-concepts, "Probe IP ranges"; load-balancing/docs/firewall-rules)
  list only `35.191.0.0/16` (IPv4) as the health-check probe range for the global external
  ALB; `130.211.0.0/22` + `35.191.0.0/16` are the GFE proxy ranges. The firewall rule still
  needs both, which is what the lesson now says. See "Outside my files".
- **#5 (new panel line):** "Cloud Run (serverless NEG) backends are not probed". Evidence:
  health-check-concepts: serverless NEGs "don't support health checks". Step 3 puts
  Checkout on a serverless NEG, so "probes every backend" needed this limit.
- **#8 (diagram order):** Cloud Armor drawn in front of Cloud CDN (`armor → clean → cdn`)
  → Cloud CDN first, then Cloud Armor for misses and `/api/*`, then backends. Evidence:
  cdn/docs/overview: backend security policies are "enforced only for requests for dynamic
  content, cache misses"; only *edge* security policies run before the cache lookup, and
  those have no rate limiting or preconfigured WAF rules (armor/docs/security-policy-overview).
  The callout now says cache hits are answered before the policy runs.
- **#8 (names):** "Rate-limiting rules and preconfigured OWASP signatures" → a `throttle`
  rule per client IP answering 429, preconfigured WAF rules answering 403. Evidence:
  `gcloud compute security-policies rules create --help` (`--action` throttle / deny-403,
  `--exceed-action` deny-429, `--enforce-on-key` ip). Policy attaches to a backend service:
  `gcloud compute backend-services update --help` (`--security-policy`).
- **#3, #10, quiz, goals:** "instance NEG" → "zonal NEG". There is no NEG type called
  instance NEG; VM endpoints live in zonal NEGs (`gce-vm-ip-port`, the default
  `--network-endpoint-type` in `gcloud compute network-endpoint-groups create --help`).
  "GCS (/assets/*)" → "backend bucket (/assets/*)".
- **#1:** "cross the Atlantic over the public internet before terminating TLS in Belgium"
  → every TCP/TLS handshake round trip crosses the Atlantic. A regional external ALB can be
  Premium Tier, where traffic enters Google’s network at the PoP nearest the client
  (load-balancing/docs/https), so "public internet" was only true for Standard Tier.
- **#2:** the drop 115 → 35 ms was credited to the load balancer alone, while the diagram
  also added US backends → text now says Nimbus Shop adds backends in `us-central1`.
  Callout "three slow transatlantic handshake trips down to one fast local handshake" →
  "two or three round trips (TCP, then TLS)" (1 for TCP + 1 for TLS 1.3 or 2 for TLS 1.2).
  Panel line added relating the 14 ms link label to the 35 ms metric.
- **#6:** metric 18 ms had no derivation → 17 ms, stated in the text:
  `node -e "console.log(0.78*12+0.22*35)"` → `17.06`. Steps 7–9 `changes` and step 8
  metric follow. "22% miss" = 100 − 78. Callout claimed lower "regional internet egress
  charges" (not verified; pricing page did not load) → replaced with the default cache mode
  `CACHE_ALL_STATIC` (cdn/docs/caching; `gcloud compute backend-services update --help`).
- **#7:** "credential-stuffing POST requests" to `/api/checkout` (wrong attack for that
  path, term undefined) → "10,000 junk POST requests a second"; reason given is the real
  rule: Cloud CDN caches only responses to GET (cdn/docs/caching). Box sub "10k POST /api"
  had no unit → "10k POST/s". The 22% is marked as an example.
- **#9:** "keeps all Envoy proxies …" → "its proxies, TLS termination and backends"; the
  price is now stated (no Anycast IP, no cross-region failover, no Cloud CDN) and the text
  says the metrics describe the regional pool. Verified: regional external ALB supports
  Cloud Armor, not Cloud CDN (load-balancing/docs/https; armor security-policy-overview).
  The global side’s box was labelled "EU Backends / multi-region failover" → "EU + US
  Backends / failover across regions".
- **`changes`:** #2 lacked the two PoP boxes; #5, #8, #9 rewritten to match the scenes
  (#9 still listed nodes by their old step-8 names).
- **Flows:** #9/#10 `rLink` sent green `ack` packets one way → `http` with a bounce.

## 2. Learnability edits

- Defined where first used: Layer 7 and RTT (#1), ALB spelled out, PoP, "terminates" (#2),
  backend service (#3), health check as a term (#5), WAF (#8). Removed undefined
  "OWASP", "Envoy", "credential-stuffing", "WAF" in the step-7 diagram, "blackholed".
- Bodies are 49–72 words (recap 103), longest sentence 24 words; titles for #1, #3, #4, #7, #8, #9
  now say what happens. Callouts shortened so most show without scrolling at 1440×900.
- Step-8 nodes reuse the step-7 ids (`cdnZone`, `edge`) so the cache box slides instead
  of vanishing.
- Summary rewritten ("route URL maps to NEGs" was not a thing); legend `fail` relabelled
  "failed / dropped" because step 4 uses it for failing, not blocked, requests.

## 3. Quiz changes

All four questions rewritten and one added (CDN/Armor had no question). Old distractors
were jokes ("caches the shop’s private database tables", "serves POST mutations from edge
RAM") or described the opposite product; old Q3’s right answer was the only one quoting
the probe ranges. New distractors are real misconceptions (DNS-based steering, DNS routing
by path, cache keyed by client IP, geo-blocking as residency). Option lengths per
question: 67/65/68, 62/64/68, 66/64/66, 66/60/61, 69/60/58. Answers: 1, 2, 0, 2, 1.

## 4. Verification

- `npm run validate -- gcp/load-balancing`: 10 steps, 0 errors, 0 warnings.
- `npm run content -- gcp/load-balancing --all`: 0 likely mistakes, 0 to review. No
  `checks.ignore` entries.
- `npm run facts -- gcp`: 0 names not in `gcp-reference.json`.
- Screenshots of all 10 steps at 1440×900 and step 8 at 390×844 read and deleted.

## 5. Open doubts

- Illustrative latencies (25, 115, 35, 95, 140 ms; 12/14 ms to the PoP) are not measured;
  the text says "in this example" for 115 and 22%. `regions-zones` uses ~95 ms for the
  Atlantic over Google fiber; 115 ms here for the regional case is not derived from it.
- Step 3 swaps the whole scene (zoom into the load balancer) and step 4 swaps back; the
  content check accepts it, and I left it.
- Probes are drawn leaving the "Global Edge" box. Google’s probers are separate systems;
  kept as a simplification.
- Cloud CDN / Cloud Armor pricing claims were removed rather than verified.
- "About 10 seconds" assumes default health-check settings and probes that fail fast.

## 6. Outside my files (not changed)

- `content/gcp/facts/gcp-reference.json`, `lb-health-check.cidrs` (two entries): note
  "Google Cloud Load Balancer probe ranges" is out of date. Current docs: probes come from
  `35.191.0.0/16`; `130.211.0.0/22` + `35.191.0.0/16` are the GFE proxy ranges. Suggested
  note: "ranges backends must allow for global external ALB health checks and proxied
  requests".
- `content/gcp/lessons/firewalls-nat.js` (quiz `why`, goal at step 5) says health checks
  "probe backends from 130.211.0.0/22 and 35.191.0.0/16": the firewall rule is right, the
  attribution of both ranges to probes is not.
- `content/gcp/lessons/design-web-platform.js`: serverless NEGs "for automatic regional
  failover": serverless NEGs have no health checks, so that failover relies on outlier
  detection; worth a check by that lesson’s reviewer.

## Second pass (2026-12-03)

First-pass fixes still hold: zonal NEG (not “instance NEG”), backend bucket, CDN before a
backend security policy, throttle 429 / preconfigured WAF 403, GET-only caching,
serverless NEGs not probed, regional ALB has no Anycast IP, no cross-region failover and
no Cloud CDN but does support Cloud Armor. Cache math recomputed:
`node -e "console.log(0.78*12+0.22*35)"` → `17.06`, metric stays 17 ms. Illustrative
inputs stay labelled as examples.

### Factual errors fixed (`#step: before → after (evidence)`)

- **#4:** dead EU backends “fail with 502, the proxy’s error for a backend that gave no
  valid answer” → **503**, “the status this load balancer returns when a backend drops
  the connection” (metric, panel, link, sub). Evidence: data-plane table on
  `load-balancing/docs/https/migrate-to-global` (global external ALB: early upstream
  connection reset and “all backends unhealthy” return **503**; classic returns **502**).
  Same 503 for all-unhealthy on `load-balancing/docs/health-check-concepts`. This step is
  the detection window (US still healthy), so the code cited is the connection reset, not
  “no healthy backend”.
- **#1:** US RTT **115 ms** → **95 ms** (tag, link, panel, metric, step-2 `changes`).
  `regions-zones` already uses ~95 ms for this Atlantic crossing on Google fiber. Default
  `--network-tier` is `PREMIUM` (`gcloud compute forwarding-rules create --help`). Text
  now says that default carries the handshake on Google’s backbone. Public internet the
  whole way is Standard Tier only (`load-balancing/docs/https`: a regional external ALB
  on Premium Tier still enters at the nearest PoP).
- **#5 callout and recap:** both ranges described as “the source of probes and of the
  load balancer’s requests” → probes are `35.191.0.0/16`; `130.211.0.0/22` is allowed as
  well because proxied requests use both. Evidence: `load-balancing/docs/firewall-rules`
  and `health-check-concepts` “Probe IP ranges for GFE-based load balancer backends”
  (IPv4 probes `35.191.0.0/16` only; GFE proxy IPv4 is `35.191.0.0/16` and
  `130.211.0.0/22`). Not taken from the MIG autohealing page.
- **#5 body:** “probes every backend” → “a probe of each VM backend”. Serverless NEGs
  are not probed (`health-check-concepts`; panel line kept). Defaults rechecked on
  gcloud 499.0.0: `--check-interval` `5s`, `--unhealthy-threshold` `2`, `--timeout` `5s`.
  “About 10 seconds” kept for probes that fail fast.
- **#7 panel:** “randomized query strings bypass cache” and “Cloud Run / VMs … DB pools”
  → “POST /api/* is not cached” and “Checkout in both regions burns CPU”. Default cache
  key includes the query string (`cdn/docs/caching`); a unique query misses, it does not
  bypass. `/api/*` is the Cloud Run NEG, not the storefront VMs.
- **#7 diagram:** flood links were `tone: 'red'` with kind `denied` (legend “L7 flood”)
  on a path the cache allows through → amber links, kind `http`. Red stays on the botnet
  and the saturated backends. `style: 'fail'` remains only on the step-4 503 path and the
  step-8 block.
- **#9 / recap tag:** “data residency” (defined in `regions-zones` as where personal rows
  are stored) → “TLS in-region”.

### Learnability

- **#5:** the health-check sentence now defines it (a probe of each VM backend).
- **#8:** the `<span class="term">` sits on the sentence that defines Cloud Armor.
- **#6:** the 78% hit rate is marked “in this example”, same as the 12 ms / 35 ms inputs.
- **#2:** “US RTT in this example drops to 35 ms”, matching the panel’s 14 + backbone + backend.

### Quiz

- **Q4:** “serves 78% … when a botnet starts” contradicted step 7, where the hit rate
  falls to 22%. Now: the 78% was before the POSTs. Options and answer index unchanged.

### Verification

- `npm run validate -- gcp/load-balancing`: 10 steps, 0 errors, 0 warnings.
- `npm run content -- gcp/load-balancing --all`: 0 likely mistakes, 0 to review. No
  `checks.ignore`.
- `npm run facts -- gcp`: 0 names not in `gcp-reference.json`.
- Screenshots of steps 1, 2, 4, 7, 8, 9, 10 at 1440×900 and step 8 at 390×844, then deleted.
  Desktop scenes are uncrowded; the phone shot crops the wide diagram inside the viewport
  (same layout as before, not a new overlap).

### Open doubts

- “About 10 seconds” is the slow end: one interval until the first failed probe, then
  another 5 s. A probe already in flight can mark the backend sooner. Multiple probers
  make the gap less predictable (`health-check-concepts`, “Multiple probes”).
- 95 ms, 35 ms, 25 ms, 12/14 ms, 140 ms and the 78% / 22% rates are examples, not
  measurements. 35 ms is 14 ms to the PoP plus an unsplit backbone and backend.
- gcloud 499.0.0 `--enable-cdn` help still says Cloud CDN is only for
  `--load-balancing-scheme=EXTERNAL` (classic). 2026 docs
  (`load-balancing/docs/features`) allow it on global and classic, not regional. The
  lesson follows the docs.
- Throttle’s exceed action is chosen; 429 is the documented recommendation
  (`armor/docs/rate-limiting-overview`), not the only legal code. Preconfigured WAF
  examples use `deny-403`.

### Outside my files (not changed)

- `content/gcp/lessons/multi-region-dr.js` draws a Global External ALB with “no healthy
  target” and a fail link labelled **502**. For this product, all backends unhealthy
  returns **503** (classic returns 502).
- On this read, `firewalls-nat.js` already separates probe range `35.191.0.0/16` from
  proxied requests (both ranges), and `gcp-reference.json` `lb-health-check.cidrs` says
  the same. `design-web-platform.js` already attributes Cloud Run failover to outlier
  detection, not health checks. No edit.
