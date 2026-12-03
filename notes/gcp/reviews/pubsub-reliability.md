# Review notes: `gcp/pubsub-reliability`

First pass, 2026-12-03. Reviewed against `docs/REVIEW.md`, `docs/AUTHORING.md`,
`docs/GROUND-TRUTH.md`, `content/gcp/subject.js`, `content/gcp/facts/gcp-reference.json`,
`content/gcp/lessons/pubsub-basics.js` (as its reviewer left it on the same day), local
`gcloud 499.0.0` help text (read-only, no login) and the Pub/Sub documentation fetched on
the review date. Quoted doc phrases are as the fetch tool returned them; I did not compare
them with the pages character by character.

Evidence used, by short name below:

- `gcloud pubsub subscriptions create --help`, `... update --help`, `... seek --help`,
  `gcloud pubsub snapshots create --help`, `gcloud pubsub topics create --help`,
  `gcloud pubsub topics publish --help`.
- docs `handling-failures` / `dead-letter-topics`, `subscription-retry-policy`, `ordering`,
  `publisher`, `replay-overview`, `exactly-once-delivery`, `lease-management`
  (all under `docs.cloud.google.com/pubsub/docs/`).

## 1. Factual errors fixed

- **#9 Seek was presented as working on any subscription ("With message retention enabled",
  log sub "retained 7 d").** The 7-day default covers unacked messages only. gcloud:
  "Acknowledged messages are not retained by default." Docs `replay-overview`: to replay
  acked messages by time "you must configure message retention on the topic, or configure the
  subscription to retain acknowledged messages". The step now says an acked message is
  normally gone, that `billing-sub` already had `--retain-acked-messages`, and what Seek to a
  time does (gcloud `seek --time`: messages "published before this time are marked as
  acknowledged, and messages retained in the subscription that were published after this
  time are marked as unacknowledged"). New quiz question 5 tests exactly this.
- **#9 "idempotent Billing re-runs 2..5" contradicted #3.** With `ON CONFLICT (order_id) DO
  NOTHING`, a replay changes nothing, so the tax would never be corrected. The callout now
  says Billing v2 must overwrite the row.
- **#9 callout "one Seek command rolls cursor state back in seconds"** → removed. Docs: "it
  might take as long as a minute for the operation to take full effect". The snapshot advice
  moved to the panel with its real limit ("The maximum possible lifetime of a snapshot is
  seven days").
- **#9 cell 6 was drawn `dim` (consumed) although the mark said Billing had acked only up to
  6.** It is now a plain, not yet delivered message. Metric Redeliveries was 0 while the
  diagram replays four messages → 4 (5 − 2 + 1), shown as intended (`tone: 'good'`).
- **#7 `orders-dlq Topic` was drawn holding the message ("holds #1049 for debug", tag "1
  dead-lettered").** A topic stores nothing (`pubsub-basics` #3; docs sample comment:
  "messages published to a topic with no subscriptions are lost"). Added the box
  `orders-dlq-sub`, which now holds it; the body says why.
- **#7 the path to the dead-letter topic was a `fail` link** (red ✕, packets die halfway),
  although forwarding is the thing that works in this step. Now a dashed amber link through
  the topic to its subscription.
- **#7 metric Redeliveries 5 with `max-delivery-attempts` 5** → 4: five attempts are one
  delivery and four redeliveries; the text says so. Link label "attempt > 5" → "after 5
  attempts". Panel notes that the limit is approximate (docs: "The maximum number of delivery
  attempts is approximate"; forwarding is "best-effort").
- **#6 "loops infinitely", "Infinite poison-pill loop", "infinite retries"** → it loops until
  retention ends. gcloud `topics publish`: "the system will continuously re-attempt delivery
  of the bad message for 7 days". Title, panel title, box sub and `changes` renamed.
- **#6 metric 42 with tag "42 attempts!" and link "deliver #42"** (42 attempts would be 41
  redeliveries) → tag "42 redeliveries", link "redeliver #1049".
- **#6 Fulfillment drawn `state: 'down'` ("JSON.parse crash!") while the text says it
  nacks** → `hot`, "cannot parse #1049". The nack link was a `fail` link although a nack
  reaches Pub/Sub → dashed red.
- **#4 the storm had no cause in the scenario.** `pubsub-basics` has Fulfillment on
  StreamingPull; the high-level client libraries extend the deadline themselves (docs
  `lease-management`: "automatically extends the deadline of a message that has not yet been
  acknowledged", by default up to an hour), so 25 s of work would not expire. The step now
  says the pull loop is hand-written and never extends a deadline.
- **#4 callout "exponential traffic amplification"** → three times the traffic. A 25 s job
  under a 10 s deadline with immediate redelivery is delivered at 0, 10 and 20 s:
  `Math.ceil(25/10) = 3`. Metric 18 is now derived on screen: 9 orders × 2 extra = 18.
- **#5 panel "lease extension keeps ack alive up to 600 s during work"** → 600 s is the limit
  of the subscription's ack deadline; client-library extension runs up to an hour. Panel now
  shows the flags.
- **#5 box "10 s → 600 s"** → 60 s. 600 s for 25 s of work would make every crashed worker's
  messages wait ten minutes; the callout states that cost.
- **#5 panel "10 s -> 20 s -> 40 s"** → "waits 10 s, then longer, at most 600 s". Docs
  `subscription-retry-policy` do not give the growth formula: "For each consecutive message
  failure, more time is added to the delay, up to a maximum delay (0 and 600 seconds)."
- **#5 metric Redeliveries 2 with a healthy carrier and nothing failing in the diagram** → 0.
- **#8 omitted the subscription half of ordering.** Docs `ordering`: "To receive messages in
  order, you must enable message ordering in the subscription." and "You can't change the
  message ordering property after you create a subscription." (`subscriptions update --help`
  has no `--enable-message-ordering`; `create --help` has it.) Both are now in the step.
- **#8 "regional endpoint"** → "locational endpoint, which is tied to one region" (docs
  `publisher`: "you can guarantee you are connecting to a single region by using a
  locational endpoint"). Not named as a hostname: the facts pattern would flag it.
- **#8 callout "never blocks a customer forever"** while the key in the diagram, panel and
  quiz is the order → order throughout. `customerId` as an alternative key dropped.
- **#8 packets from Checkout were `meta` ("seek / ordering")** → keyed order events (`A`,
  `B`). Panel adds the documented side effect: "Redeliveries of a message trigger redelivery
  of all subsequent messages for that key, even acknowledged ones."
- **#3 callout "optional regional exactly-once delivery ... remain essential"** → what it
  guarantees and why it does not help here. Docs `exactly-once-delivery`: "Only the pull
  subscription type supports exactly-once delivery"; "No redelivery occurs after the message
  is successfully acknowledged"; redelivery still happens on nack or deadline expiry.
- **#2 "Pub/Sub assumes failure and redelivers"** → redelivery happens when the 10 s ack
  deadline passes; the sum 2 × $59.90 = $119.80 is written out.
- **#1 "unacked messages always come back", tip "keeps messages safe until an explicit
  ack"** → no "always" (retention ends after 7 days). The tip is now the rule the lesson
  depends on: write first, ack second.
- **#2, #4 red links and `denied` packets ("risk / retry loop") on deliveries that arrive**
  → pink `dup` packets ("redelivery (duplicate)", as in `pubsub-basics`). `denied` is no
  longer used. Database and carrier calls were green `ack` dots → `query`
  ("database / API call").

## 2. Learnability

- #1 had no ack link although the text ends with the ack; #2 then showed "ack lost" on a link
  that had not existed. #1 now draws deliver, INSERT and ack, and the panel has step 3
  (Pub/Sub removes the message).
- Terms defined where first used: nack (#6, was used undefined), dead-letter topic and "DLQ"
  (#7), service agent (#7 callout; no earlier lesson defines it), snapshot (#9), ack lease
  (#5). "Dead-Letter Topic" → "dead-letter topic", as Google writes it.
- #3 `orderId` in the box and `order_id` in the SQL → `order_id` for the column everywhere.
  Panel line "returns already-settled" → "inserts 0 rows".
- #7 box sub "max attempts: 5 (→ 100)" → `max-delivery-attempts: 5`; panel title "DLQ Policy
  (5 attempts) & Dead-Letter Topic isolation" (the `&` collided with the separator in
  `changes`) → "Dead-letter policy on fulfill-sub", with the real flags. The IAM sentence
  moved from the body to the callout.
- Titles of #4, #5, #6, #7, #8, #9 now say what happens. `changes` rewritten to match on
  #2, #3, #5 to #9.
- Recap rewritten to match the corrected steps (107 words).
- Goal 2 no longer says backoff stops the slow-worker storm (the lease does).

## 3. Quiz

All four questions replaced or reworked; a fifth added. Answer positions 1, 0, 2, 1, 2;
option lengths within 6 characters of each other in every question.

- Q1: wrong options were "deletes #1042 because the TCP socket closed" and "Checkout rolls
  back and refunds" → "delivered once, never again" and "Pub/Sub sees the row in Ledger DB".
- Q2: wrong option "Set max-delivery-attempts to 1" is not a legal value (5 to 100); now
  "more workers" and "a dead-letter topic", each explained in `why`.
- Q3: wrong options "disable retention so it drops in 10 s" and "ack deadline 1 s" (minimum is
  10 s) → "longer backoff" and "ack what you cannot parse", which loses the message.
- Q4: "Billing enables regional ordering keys" (keys are set by the publisher, ordering by
  the subscription) reworded; right answer moved from position 0 to 1.
- Q5 (new, goal 5): can Seek bring back acked messages on a default subscription.

## 4. Verify

- `npm run validate -- gcp/pubsub-reliability`: 0 errors, 0 warnings.
- `npm run content -- gcp/pubsub-reliability -- --all`: 0 likely mistakes, 0 to review. No
  `checks.ignore` entries.
- `npm run facts -- gcp`: 0 names not in the reference.
- Numbers: `node -e` gives 2 × 59.90 = 119.80; 9 × 2 = 18; ceil(25/10) = 3; 5 − 2 + 1 = 4.
- Screenshots: all ten steps at 1440×900 before and after, steps 7 and 8 at 390×844. Fixed
  from them: link labels over boxes in #3, #5, #8 (shorter subs and labels), the log's sub
  running into the Checkout link in #8. Deleted afterwards.
- The guide text of #3, #5, #7, #8, #9 scrolls slightly at 1440×900 (the card scrolls by
  design; it did before the review too).

## 5. Open doubts

- `gcloud 499.0.0` help says `--max-retry-delay` "Defaults to 10 seconds"; docs
  `subscription-retry-policy` say "The default values are 10 seconds for minimum backoff, and
  600 seconds for maximum backoff." The lesson sets both flags explicitly and states no
  default for the maximum.
- #4 assumes each expired delivery is redelivered at once and that the first attempt's ack at
  25 s ends it. Whether an ack sent after its deadline is accepted is not guaranteed by the
  docs; the text only claims the deliveries at 10 s and 20 s.
- #5 callout: "a crashed worker's messages can wait out the whole deadline". I found no doc
  sentence on whether a broken StreamingPull stream releases its messages earlier, hence
  "can".
- #8 "Order B ... keep flowing": docs add that "Unacknowledged messages for a given ordering
  key can potentially delay delivery of messages for other ordering keys, especially during
  server restarts or traffic changes". Left out as an edge case.
- #8 draws two boxes, `Billing key A` and `Billing key B`. They are one service handling two
  keys, not two deployments. Kept from the original; a single Billing box with two lanes
  would be more exact.
- #7: seeking a subscription resets delivery-attempt counts to 0 (docs `replay-overview`);
  not taught.
- Pub/Sub has no offsets or cursor; #8 and #9 number the cells (A0, 2..5) as a teaching
  picture, as `pubsub-basics` does.

## 6. Outside my files

- `content/gcp/lessons/design-web-platform.js` #351: "a dead-letter topic after 5 retries" →
  5 delivery attempts (one delivery and four redeliveries).
- `content/gcp/lessons/design-analytics-pipeline.js` #149 and #151: an ordering key "per
  customer" and ordering keys in general need message ordering enabled on the subscription
  and publishing in one region; check when that lesson is reviewed.
- `content/gcp/facts/gcp-reference.json`: nothing needed. Worth adding if the dump script is
  rerun: `pubsub.min-retry-delay` (10 s), `pubsub.max-retry-delay` (600 s per docs, see the
  doubt above), `pubsub.retain-acked-messages` (false).

## 7. For the reviewer of `pubsub-basics`

This lesson depends on: topic `orders`; `billing-sub` and `fulfill-sub` as pull
subscriptions; ack deadline 10 s default, 600 s maximum; 7 days of retention for unacked
messages only; "a topic with no subscription keeps nothing" (#7 here relies on it); Billing
charging asynchronously from `billing-sub`. It adds `orders-dlq` and `orders-dlq-sub`.
`pubsub-basics` should not say that Fulfillment's workers use the client library's automatic
lease extension, because #4 here needs a pull loop that does not extend deadlines.

## Second pass (2026-12-03)

First-pass fixes still hold. Rechecked against `gcloud` 499.0.0 help (read-only), `content/gcp/facts/gcp-reference.json`, and docs.cloud.google.com Pub/Sub pages fetched 2026-12-03 (`dead-letter-topics`, `ordering`, `exactly-once-delivery`, `subscription-retry-policy`, `lease-management`, `replay-overview`, `publisher`, REST `modifyAckDeadline`). Did not edit `pubsub-basics.js` or the facts file. No `checks.ignore`.

`node -e`: 2 × 59.90 = 119.8; 9 × 2 = 18; ceil(25/10) = 3; 5 − 1 = 4 redeliveries before the dead-letter forward; replay offsets 2..5 = 4; blocked keys = 1 (order A only); A0’s mark is 2 redeliveries.

Evidence rechecked:
- Ordering (`ordering`, 2026-11-12; gcloud `subscriptions create --help`): same ordering key is delivered in the order Pub/Sub received it, only if the subscription was created with `--enable-message-ordering` (`update --help` has no such flag). A stuck key holds later messages for that key. Other keys keep flowing, with a documented edge case during restarts (left as a doubt).
- Redelivery: ack-deadline expiry, a nack, or `modifyAckDeadline` with `ackDeadlineSeconds` 0. High-level client libraries extend the lease (default up to an hour). Without a retry policy, redelivery is immediate (`subscription-retry-policy`).
- Dead letter: `max-delivery-attempts` is 5 to 100, default 5 (gcloud help and `dead-letter-topics`). Forwarding is the Pub/Sub service agent: `roles/pubsub.publisher` on the dead-letter topic and `roles/pubsub.subscriber` on the source subscription. Both role ids are in `gcp-reference.json`. The limit is approximate.
- Exactly-once: subscription flag `--enable-exactly-once-delivery`, pull only, not the default. No redelivery after a successful ack. A publisher retry is a different message. It does not make the publish exactly-once.

### Factual errors fixed

- #8: the path to Billing key A was `style: 'fail'` (packets die) with kind `fail`, labeled “A waits”. A stuck key waits; it is not dropped. The link is now a pink redelivery, label “A0 again”, kind `dup`. Mark “A0: 2 retries” → “A0: 2 redeliveries” so it matches the Redeliveries metric.
- #7: “5 by default, 100 at most” omitted the minimum. Now “from 5 to 100, and 5 is the default.”
- #3 callout: exactly-once was only “optional” and did not say a second publish is a new message. Now: pull-subscription setting, off by default; a successful ack is not redelivered; a lost ack still is; a second publish is a different message.

### Learnability

- No other rewrites. #8 still uses two Billing boxes for one service (first-pass doubt).

### Quiz

- Unchanged. Answer positions stay 1, 0, 2, 1, 2. Q4 still treats key B as unblocked, which is the documented normal case.

### Verify

- `npm run validate -- gcp/pubsub-reliability`: 0 errors, 0 warnings (after shortening the #8 label; “redeliver A0” overlapped the log and the worker).
- `npm run content -- gcp/pubsub-reliability`: 0 likely mistakes, 0 to review.
- `npm run facts -- gcp`: 0 names not in the reference.
- Screenshots: steps 3, 7, 8, 9 at 1440×900 and step 7 at 390×844, under `/tmp/shots-pubsub-reliability`. Read, then deleted. Not written to `shots/`.

### Open doubts

- `gcloud` 499.0.0 still says `--max-retry-delay` defaults to 10 seconds. Docs say that once exponential backoff is selected, the defaults are 10 s and 600 s. The lesson sets both flags and states no default for the maximum.
- #4’s deliveries at 10 s and 20 s assume immediate redelivery and that the window ends at 25 s. An ack after its deadline is not guaranteed. Lease docs also say acknowledgment deadlines are not guaranteed unless exactly-once delivery is on.
- #5: a crashed worker “can” wait out the whole deadline. Lease extension stops when the client stops calling `modifyAckDeadline`; I still have no sentence that a broken stream always releases early.
- #8: unacknowledged messages for one key “can potentially delay” other keys during server restarts or traffic changes (`ordering`). The lesson and Q4 state the normal per-key rule.
- #8’s two boxes are lanes of one Billing service, not two deployments.
- #7: seeking a subscription resets delivery-attempt counts to 0 (`replay-overview`). Not taught.
- A snapshot’s life is at most 7 days, and shorter by the age of the oldest unacked message. The panel already says “at most 7 days.” The glossary line calls a snapshot a record of what was not yet acked; it also includes messages published after the snapshot.
- Exactly-once still allows a service-side duplicate publish of the same `message_id` (`exactly-once-delivery`, “Things to know”). The callout covers a client publishing again, which gets a new id.
- Client libraries also set message ordering on the publisher (`EnableMessageOrdering`). `gcloud topics publish --ordering-key` does not. Not taught.
- Step 7 at 390×844 crops the 800 px canvas, so Fulfillment and `orders-dlq-sub` sit off-screen. Desktop 1440×900 is clear. Not redrawn.
- Guide text of #7 and #8 still scrolls slightly at 1440×900. The cards did that before this pass.
