# Review notes: `gcp/firewalls-nat`

First pass, 2026-12-02. Reviewed against `docs/REVIEW.md`, `docs/AUTHORING.md`,
`docs/GROUND-TRUTH.md`, `content/gcp/subject.js` and `content/gcp/facts/gcp-reference.json`.
Evidence: local `gcloud` help (SDK 499.0.0, read-only) and the Google Cloud documentation pages
listed at the end (fetched 2026-12-02 and grepped as text). Only
`content/gcp/lessons/firewalls-nat.js` and this file were edited.

## 1. Factual errors fixed (`#step: before → after (evidence)`)

- **#4, #5, recap, quiz Q3: "probers originate from 130.211.0.0/22 and 35.191.0.0/16".**
  Today health check probes for Application Load Balancers come from `35.191.0.0/16` only;
  `130.211.0.0/22` (with `35.191.0.0/16`) is the source of the requests that a global external
  or classic load balancer forwards. → #4 names `35.191.0.0/16` as the probe source; #5 keeps
  both ranges in the rule and says which is which; recap and Q3 `why` follow.
  (load-balancing/docs/firewall-rules: "Health check ranges: For IPv4 … 35.191.0.0/16 … GFE proxy
  ranges … 35.191.0.0/16 130.211.0.0/22"; health-check-concepts has no `130.211` at all.)
- **#4: "one of the most common causes of 502 errors", tag `502 no backend`.** With all
  backends unhealthy a global external Application Load Balancer returns **503**; 502 is the
  classic one. → callout and panel say 503. (health-check-concepts: "Classic … Returns an HTTP
  502 … Global external … Returns an HTTP 503 status code to clients when all backends are
  unhealthy".)
- **#4: Checkout VM drawn `state: 'down'` (dead)** while the text says the app runs fine.
  → normal box, sub `app up`, red tag `marked unhealthy`.
- **#5: "probes pass through immediately … Backends flip healthy".** → healthy after two passes
  in a row, the default healthy threshold (health-check-concepts: "A threshold of 2 probes").
- **#1 callout: "only higher-precedence rules numbered from 0 up to 65534 can override them".**
  Not supported by the current docs, which describe implied *actions* applied after every rule.
  → "They decide only when no rule of yours matches the packet."
- **#1: egress arrow started at the firewall and ended at "Outbound Log · egress ok"** with
  0 public IPs: nothing in the story can reach the internet yet. → Storefront sends two packets:
  to Checkout (denied at ingress) and to an "Outside address · egress allowed" (a firewall
  verdict only). Quiz Q1 asked what "happens"; it now asks what the firewall decides.
- **#3: the diagram showed red packets reaching the Rogue Dev VM ("if tag used!")** while the
  firewall box and the metric said the rule targets `checkout-sa`. → the rule targets the service
  account, the tagged VM is not matched: `fail` link `no SA`, tag `tag ignored`.
- **#3: "Network tags are mutable string labels".** Labels are a different Google Cloud feature.
  → "free-text strings on a VM". Quiz Q2 `why` said a service account "requires IAM permission"
  as if tags did not; now: adding a tag needs only VM edit rights, running as a service account
  also needs `roles/iam.serviceAccountUser` on that account (firewall docs: "IAM principals who
  can edit an instance can change its network tags"; "You control access to the service account
  by controlling the grant of the Service Account User role").
- **#7: "enable Identity-Aware Proxy (iap.googleapis.com)"** → "connect through IAP": the
  TCP-forwarding setup page lists a role and a firewall rule, no enable step. Dev Admin sub
  `gcloud ssh` (no such command) → panel line `gcloud compute ssh VM --tunnel-through-iap`
  (`gcloud compute ssh --help`). Scanner link label `no route` → `no public IP` (the route
  exists; there is no address to hit). Link Dev → IAP `SSH` → `HTTPS` (IAP docs: "wraps all
  traffic from the client in HTTPS").
- **#8: metrics `Firewall verdict: IAP + local`, `Matched priority: longest prefix`.** A route
  is not a firewall priority. → `allow egress`, `65535 (implied)`, `Egress: no external IP`, which
  is the point of the step: firewall and route say yes, the packet still does not leave.
- **#8: box "VPC Router"** (no such resource; "Cloud Router" is something else) → "VPC routing".
  "Custom Hop · 10.200.0.0/16" → "Partner network". "Stripe / Carrier" with Billing’s card icon →
  "Carrier API" (the quiz already said shipping API). Route panel showed the EU subnet only and
  `internet gateway (fails: no ext IP)`; now both subnet routes, the custom route and
  `default internet gateway` (routes docs: "0.0.0.0/0 destination and default internet gateway
  next hop"; `gcloud compute routes create --help`: `default-internet-gateway`).
- **#9: metrics `Firewall verdict: outbound SNAT`, `Matched priority: 1000 (NAT ok)`.** No rule
  at 1000 matches; egress is allowed by the implied rule. → `allow egress`, `65535 (implied)`.
- **#9: "predictable static NAT IPs"** as if automatic. → "Reserve a static NAT IP and the
  carrier can allowlist it" (`gcloud compute routers nats create --help`:
  `--auto-allocate-nat-external-ips` or `--nat-external-ip-pool`). "managed alongside Cloud
  Router" → "configured on a Cloud Router, the regional resource that holds its settings, and
  needs no proxy VM" (NAT overview: "You configure a NAT gateway on a Cloud Router, which
  provides the control plane"; "not based on proxy VMs or appliances").
- **#9/#10: node id `wh` was "Custom Hop" in #8 and "Carrier Inbound" in #9** (one id, two
  things). → `partner` in #8, new `stranger` ("Internet host") in #9. `changes` said "VPC Router
  upgraded to Cloud NAT" → "VPC routing → Cloud NAT".
- **#6: "an engineer attaches a public IP"** contradicted the previous lesson, where an
  Organization Policy denies external IPs. → the engineer gets an exception to that policy.
  "violate landing-zone guardrails" (a term from lesson 34) removed.
- **Metric `Egress path` held `stateful return` in #2–#5 and `private VPC` in #7.** → label
  `Egress`, values `allowed` (#1–#5), `via public IP`, `internal only`, `no external IP`,
  `via Cloud NAT`.

Checked and left as they were: priority range 0–65535 and default 1000, deny beats allow at the
same number (`gcloud compute firewall-rules create --help`); tags and service accounts cannot be
mixed in one rule (same help, three flags); stateful rules; `roles/compute.securityAdmin`,
`roles/compute.instanceAdmin.v1`, `roles/iam.serviceAccountUser`,
`roles/iap.tunnelResourceAccessor`, `iap.googleapis.com` and `35.235.240.0/20` (facts file, IAP
docs); subnet routes and the default route; Cloud NAT refuses unsolicited inbound connections;
the `next` pointer (lesson 10, `Global Load Balancing & Cloud CDN`).

## 2. Learnability edits

- Terms now defined where first used: **ingress**, **egress** (#1, new), **VPC firewall** (#1,
  the sentence now says what it is), **health check** (moved from #5 to #4, where probes first
  appear), load balancer (one clause in #4), longest prefix (#8), Cloud Router (one clause, #9).
- Titles rewritten where cryptic: #2 "…beat higher ones statefully", #5 (two CIDRs in the title),
  #8 "…across system and custom paths", #9.
- "rank 1000" → priority; "zero-trust", "SNAT", "SYN" removed or spelled out.
- Bodies cut to 54–66 words and goals to one line each, so body, callout and `changes` all fit
  the step card at 1440×900 (before, the "What changed" list was cut off in most steps).
- Layout: two links leaving one side of a box overlapped in #1, #3, #7, #8 and #9; separated with
  `fromShift`/`toShift`, `mid` and `labelAt` so every ✕ and label is readable. The fourth metric
  chip no longer runs under the Replay button or wraps to a second row (#4, #6).

## 3. Quiz changes

- Q1: scenario matches #1; options 70/74/67 characters.
- Q2: joke option ("tags only filter UDP") replaced by two beliefs a half-informed reader holds
  (targets change evaluation order; tag rules are per subnet). 75/76/73.
- Q3: every option now names port 8080, so the right one no longer stands out; distractors are
  the IAP range and an egress rule (tests stateful). 69/69/69.
- Q4: third option is now the tempting one (an open outbound connection lets the carrier connect
  back). 69/71/71. Answers stay 0, 1, 2, 1.

## 4. Verification

- `npm run validate -- gcp/firewalls-nat`: 0 errors, 0 warnings.
- `npm run content -- gcp/firewalls-nat --all`: 0 likely mistakes, 0 to review. No `checks.ignore`.
- `npm run facts -- gcp`: 526 mentions, 0 unknown names.
- `node -e` over the lesson: summary 108 characters; longest sentence 25 words; no em dashes.
- Screenshots of all 10 steps at 1440×900 (each re-shot after its last edit) and #3, #9 at
  390×844; PNGs deleted.

## 5. Open doubts

- **Implied rules "at priority 65535".** The facts file and the older documentation say so, and
  the lesson keeps the number. The current rule-evaluation page calls them *implied actions*,
  applied as the last step after VPC rules and firewall policies, with no priority number. I
  could not test whether a user rule at 65535 beats them, so the lesson no longer says either way.
- **Whether `iap.googleapis.com` must be enabled** for TCP forwarding: not stated on the setup
  page; the lesson no longer claims it.
- **#9 keeps one box (`rtr`) that turns from "VPC routing" into "Cloud NAT".** Routing still
  happens; a separate NAT box did not fit the 800 px canvas with readable link labels.
- Network firewall policies and secure tags (IAM-governed), Google’s current recommendation
  over VPC rules with network tags, are not mentioned. Worth a line in a later lesson.

## 6. Needed outside this lesson (not changed here)

- `content/gcp/facts/gcp-reference.json`, `lb-health-check.cidrs`: note says "probe ranges" for
  both CIDRs. Should read: probes `35.191.0.0/16`; forwarded requests of global external and
  classic load balancers `35.191.0.0/16` and `130.211.0.0/22`.
- `content/gcp/subject.js`, claim `firewall-max-priority`: the pattern
  `priorit(?:y|ies)[^.\n]{0,20}0[^.\n]{0,6}(\d+)` captures `535` from "priority from 0 to 65535"
  (the `{0,6}` eats digits) and `0` from "priority 1000". `0\D{0,6}(\d+)` would not.
- `content/gcp/lessons/compute-engine.js` (quiz Q on autohealing, the autohealing step’s body,
  callout, `Health Prober` box and panel) calls both ranges health-probe sources. Its reviewer
  should check the managed instance group autohealing page; the health check pages above give
  `35.191.0.0/16` as the only IPv4 probe range for these backends. `load-balancing.js` as it
  stands on 2026-12-02 already agrees with this lesson ("the source of probes and of the load
  balancer’s requests").

## Sources

- https://docs.cloud.google.com/firewall/docs/firewalls
- https://docs.cloud.google.com/firewall/docs/firewall-policies-rule-eval-order
- https://docs.cloud.google.com/load-balancing/docs/health-check-concepts
- https://docs.cloud.google.com/load-balancing/docs/firewall-rules
- https://docs.cloud.google.com/load-balancing/docs/https
- https://docs.cloud.google.com/iap/docs/using-tcp-forwarding
- https://docs.cloud.google.com/iap/docs/tcp-forwarding-overview
- https://docs.cloud.google.com/nat/docs/overview
- https://docs.cloud.google.com/vpc/docs/routes
- https://docs.cloud.google.com/vpc/docs/add-remove-network-tags
- `gcloud compute firewall-rules create --help`, `gcloud compute ssh --help`,
  `gcloud compute start-iap-tunnel --help`, `gcloud compute routers nats create --help`,
  `gcloud compute routes create --help`
