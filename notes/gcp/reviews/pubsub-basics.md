# Review: gcp/pubsub-basics (Pub/Sub: Topics, Subscriptions & Fan-Out)

Reviewed 2026-12-03 by an independent reviewer (not the writer). First pass.

Result: `npm run validate -- gcp/pubsub-basics` 0 errors, 0 warnings ·
`npm run content -- gcp/pubsub-basics` 0 likely mistakes, 0 to review ·
`npm run facts -- gcp` 0 unknown names. No `checks.ignore` entries.

## Evidence used

- `gcloud pubsub subscriptions create --help` (local SDK): new subscription "defaults to a
  PULL subscription unless a push endpoint is specified"; `--message-retention-duration`
  "default value is 7 days, the minimum is 10 minutes, and the maximum is 31 days";
  acked messages are not retained by default; `--push-auth-service-account` is optional
  (OIDC token for authenticated push); messages are wrapped unless `--push-no-wrapper`;
  `--max-delivery-attempts` 5 to 100, default 5; `--min-retry-delay` 0 to 600 s, default 10 s.
- `gcloud pubsub topics create --help`: topic retention is off unless set ("If this field is
  not set, message retention is controlled by settings on individual subscriptions").
- docs.cloud.google.com/pubsub/docs/subscription-properties: ack deadline default 10 s,
  minimum 10 s, maximum 600 s; retention default 7 days (10 min to 31 days); subscription
  expiration default 31 days of inactivity.
- docs.cloud.google.com/pubsub/docs/push: a push is acked by status 102, 200, 201, 202 or
  204; any other status is a nack; authentication is optional; delivery is to "a publicly
  addressable server".
- docs.cloud.google.com/pubsub/docs/lease-management: high-level client libraries extend the
  deadline automatically, by default for up to an hour.
- `content/gcp/facts/gcp-reference.json`: `pubsub.googleapis.com`, `roles/pubsub.publisher`,
  `roles/pubsub.subscriber`, `pubsub.ack-deadline` (10 s, max 600 s),
  `pubsub.retention-duration` (7 days).
- Numbers: `node -e "console.log(180+420+310+510, 180+420+310, 910+5000, 6*40)"` → 1420 910 5910 240.

## Factual errors fixed

- #2: Checkout time 5,000 ms → 5,910 ms (metric, `changes`, body). The calls are sequential,
  so the three healthy calls (180 + 420 + 310 = 910 ms) come before the 5 s timeout. Step 3's
  `changes` line follows (5910 → 35).
- #2 callout: "overall availability drops to the weakest downstream service" → "at best as
  available as its weakest service: every call has to succeed" (availabilities multiply, so
  the chain is usually worse than its weakest link).
- #1 tip vs #3: the tip said "Only Billing needs to confirm payment synchronously", then step 3
  moved Billing behind `billing-sub` as well (and the next lesson charges asynchronously from
  `billing-sub`). Tip now says the shopper only needs "order received"; all four can finish later.
- #3 callout: "A Pub/Sub topic drops messages if zero subscriptions exist" → a subscription only
  gets messages published after it was created; by default a topic without one keeps nothing
  (topic retention is optional, gcloud help).
- #4 panel: "each subscription keeps its own cursor & copy" → "its own backlog and acks".
  Pub/Sub tracks acks per message; it has no per-subscription offset cursor.
- #6: push "POST wrapped JSON over HTTPS with an OIDC token" read as if the token were always
  there → "can sign it with an OIDC token" (optional). Added that a success response is the ack
  (docs: 102/200/201/202/204) and that pull is the default type.
- #7 panel: "tunable 10 s -> 600 s max on subscription or via lease" → "10 s is the default and
  the minimum; 600 s is the maximum". "missed 10 s timer … (red)" pointed at a red element the
  diagram does not have → "no ack within 10 s: Pub/Sub delivers the message again", and the
  deliver flow now carries a `dup` packet (legend: redelivery).
- #8 diagram: the link to the offline Analytics was `style: 'fail'` with `fail` packets dying on
  it (legend "failed call / drop"), while the text says nothing is lost. Now `style: 'off'`,
  label "no pulls 6 h", no packets; an `orders Topic` box feeds the subscription so the pile-up
  is visible. The log no longer shows offsets 0 to 7 (`offsets: false`): Pub/Sub has none.
- #8: 240 queued had no source. Body now gives the rate (about 40 orders an hour × 6 h = 240);
  the topic box shows "40 orders / h".
- #9, #10 diagram: pulls travelled as `ack` packets and the publish as `token`; the 403 as
  `fail`. Now publish = `event`, pull = `fetch`, refused pull = `denied` (the subject's own kind),
  and the refused pull starts at Fulfill SA instead of appearing at the IAM box.
- Legend: `denied` was relabelled "high latency / risk" and used nowhere; `token` is no longer
  used. Legend is now http, event, ack, fetch, dup (redelivery), denied (403), fail.
- #9 chapter `solution` → `technique` (no problem was shown just before it).

## Learnability edits

- #1: defined synchronous coupling in its own sentence; 1,420 ms marked as an example.
- #2: defined cascading failure; "exhausts worker threads" → capacity (Checkout is on Cloud Run,
  where the cloud-run lesson taught request concurrency, not threads). Box sub and panel line follow.
- #3: topic, subscription and acknowledge (ack) are now defined here. "Unacked backlog" is a
  metric from step 3 on, but "ack" was first explained in step 7.
- #4: text now says why the metric is 12 (Analytics just restarted, 12 waiting in
  `analytics-sub`); "event" → "message" to match step 3.
- #5: says why three workers are needed and where the metric's 2 is (`fulfill-sub`, new tag
  "2 unacked").
- #6, #7, #8, #9: shorter, plainer sentences; #9 now starts with the risk of a project-level
  grant (any service could publish fake orders or take another team's messages).
- #9 `changes`: added "Analytics is back and has drained analytics-sub" (explains 240 → 0);
  `orders Topic` removed from the + line (it is now already present in step 8).
- #10: recap bullet says "by default" for the 7 days.

## Quiz changes

- Q2 `why`: rewritten in two sentences; says what ten separate subscriptions would do.
- Q3: the wrong options were strawmen ("unauthenticated POSTs to public internet URLs"). Now
  "A push subscription POSTing each order to an HTTPS endpoint on the fleet" and "A direct HTTP
  call from Checkout to each worker, retried until it works". `why` explains who sets the pace.
- Q4 `why`: says why Checkout does not notice.
- Q5 added (goal 6, IAM): a project-level `roles/pubsub.subscriber` lets Fulfillment pull from
  `billing-sub`. Answer positions are now 1, 2, 0, 2, 0; option lengths within 8 characters.

## Open doubts

- The metric "Delivery mode" holds values that are not delivery modes ("7-day backlog",
  "IAM scoped"). Left as is: renaming it touches every `changes` line. A label such as
  "Design" would fit all nine values.
- "504" in #2 is what Checkout chooses to return when its upstream times out; it is the
  scenario's choice, not a Cloud Run behaviour.
- Not taught, on purpose: a subscription with no subscriber activity is deleted after 31 days
  by default (`--expiration-period`), which matters for a consumer that stays offline far past
  step 8's six hours. Client-library lease extension is left to the next lesson.
- "Cloud Pub/Sub (global)" on the zone: topics and subscriptions are global resources; where
  messages are stored (message storage policy) is not covered here.
- Guide text of steps 2, 4 and 6 scrolls slightly at 1440×900 (the card scrolls by design).

## For the reviewer of pubsub-reliability

Names and values this lesson fixes: topic `orders`; subscriptions `billing-sub`,
`fulfill-sub` (pull, three competing workers), `email-sub` (push to Cloud Run),
`analytics-sub`; ack deadline 10 s default, 10 s minimum, 600 s maximum; retention 7 days
default, 10 minutes to 31 days; Billing charges asynchronously from `billing-sub`. Terms
already defined here: publisher, topic, subscription, acknowledge (ack), fan-out, competing
consumers, pull / push subscription, at-least-once delivery, ack deadline, message retention.
The `dup` packet kind is used here as "redelivery".

## Screenshots

All ten steps at 1440×900 before and after, plus step 9 at 390×844. Deleted afterwards.

## Second pass (2026-12-03)

First-pass fixes still hold. Rechecked against `gcloud` 499.0.0 help (read-only), `content/gcp/facts/gcp-reference.json`, and docs.cloud.google.com Pub/Sub pages fetched 2026-12-03. Did not edit `pubsub-reliability.js`. No `checks.ignore`.

`node -e`: 180+420+310+510 = 1420; 180+420+310 = 910; 910+5000 = 5910; 40×6 = 240.

Evidence rechecked:
- subscription properties (2026-11-10): ack deadline default 10 s, minimum 10 s, maximum 600 s; retention default 7 days, minimum 10 minutes, maximum 31 days. gcloud `subscriptions update --help`: retention default 7 days, same range; acked messages not retained unless `--retain-acked-messages`. `--ack-deadline` help does not print the range; the properties page and REST `ackDeadlineSeconds` do.
- topics create help: topic retention is off unless set.
- subscriptions create help: pull unless a push endpoint is set; `--enable-exactly-once-delivery` is a subscription flag, not the default.
- push page (2026-12-02): ack with 102, 200, 201, 202, or 204; any other status is a nack; authentication is “if” the subscription uses it (OIDC JWT). Endpoint is publicly addressable.
- exactly-once page: pull only, including StreamingPull; default false. Not taught here. Reliability already covers it.
- IAM roles page (2026-12-01): `roles/pubsub.publisher` is `pubsub.topics.publish` only. `roles/pubsub.subscriber` is consume, seek, and attachSubscription. Neither deletes topics.
- `oldest_unacked_message_age` is still the backlog-age metric (pull troubleshooting, 2026-11-16).
- Did not say Fulfillment’s workers extend leases. Reliability #4 needs a pull loop that does not.

### Factual errors fixed

- #7: “never zero times” and “stays until the subscriber acks it” → default is at-least-once for a live subscriber; retention (step 8) can delete an unacked message. Unacked 4 → 2. A redelivery is the same message, not a second unacked copy. Tag “4 unacked in flight” → “2 unacked”. `changes` no longer says 2 → 4.
- #8 diagram: dropped the “acked” mark and dim cells. They looked like a cursor, and acked messages are not kept by default. The row is the unacked backlog; the mark still says 240 queued. Body states 40 × 6 = 240. `changes` says the metric follows `analytics-sub`, not fulfill-sub’s 2.
- #4: “recovers and drains its buffered copy” / “still has 12” contradicted #3 (a new subscription does not receive earlier messages; a topic keeps nothing by default). Analytics is slow after restart, so 12 new messages wait. Fan-out sentence says “every new message”.
- #5 `changes`: “Unacked backlog 12 → 2” read as one counter falling. It now says the metric shows fulfill-sub’s 2. Body says each delivery goes to one worker, not that each order is packed once.
- #3: a subscription is “one consumer’s queue” → “one service’s backlog”. Competing consumers share that subscription; it is not a queue that races across subscriptions.
- #6 and recap: push was still drawn and summarized as “HTTPS + OIDC”, which reads as required. Body already said “can”. Box, link, and panel now say a success status is the ack; any other status sends the message again. OIDC stays optional in the body.
- #9: one project-level role was said to both publish fakes and steal messages. Publisher and subscriber grants are separate sentences.

### Learnability

- Glossary sentences for synchronous coupling, publisher, subscription, acknowledges, fan-out, competing consumers, at-least-once delivery, and ack deadline are each one self-contained sentence. “Pub/Sub” is “a Google Cloud messaging service”, not the only one.

### Quiz

- Q2 no longer says the goal is that “each order packs once” (that is exactly-once, which this lesson does not promise). The why says each delivery goes to one worker. Answer index unchanged.

### Open doubts

- “Delivery mode” still shows “7-day backlog” and “IAM scoped”. Renaming it would touch every `changes` line. Left as the first pass left it.
- “504” is still the scenario’s choice when Checkout gives up, not Cloud Run’s behavior.
- Subscription expiration (31 days of inactivity) is still not taught. Six hours in #8 is inside that window.
- Exactly-once and client-library lease extension stay in `pubsub-reliability`. This lesson only says at-least-once is the default.
- Step 4 at 390×844 crops the 800 px canvas, so the four subscriptions sit off-screen. Desktop 1440×900 is clear. Not redrawn.

### Screenshots

Steps 4, 5, 6, 7, 8 at 1440×900 and step 4 at 390×844, under `/tmp/shots-pubsub-basics`. Read, then deleted. Not written to `shots/`.

### Verify

`npm run validate -- gcp/pubsub-basics`: 0 errors, 0 warnings.
`npm run content -- gcp/pubsub-basics`: 0 likely mistakes, 0 to review.
`npm run facts -- gcp`: 0 unknown names.
