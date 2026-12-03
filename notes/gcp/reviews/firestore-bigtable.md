# Review notes: `gcp/firestore-bigtable`

First pass, 2026-12-03. Reviewed against `docs/REVIEW.md`, `docs/AUTHORING.md`,
`docs/GROUND-TRUTH.md`, `content/gcp/subject.js`, `content/gcp/facts/gcp-reference.json`,
local `gcloud 499.0.0` help text (read-only: `redis instances create`, `firestore databases
create`, `bigtable instances create`) and the Google Cloud and Firebase documentation fetched
on the review date (`docs.cloud.google.com/bigtable/...`, `.../memorystore/docs/redis/...`,
`.../firestore/native/docs/...`, `firebase.google.com/docs/firestore/...`). Quoted phrases
are as the fetch tool returned them; I did not compare them with the pages character by
character. Nothing was created in any cloud project.

The lesson passed `validate`, `content` and `facts` before the review. Almost every step
still had a factual or learnability problem, so most of the text and several scenes changed.
The ten steps, their order, the cast, the canvas layout of the Bigtable steps and the node
ids are the writer's.

## 1. Factual errors fixed

- **#5–#10 "180,000 writes/s" on a 3-node cluster, "60k ops/s" per node → 30,000 writes/s,
  10,000 per node.** Docs `bigtable/docs/performance`: an SSD node handles "up to 14,000
  rows per second" for writes ("up to 17,000" reads), "These estimates assume each row
  contains 1 KB". Three nodes are good for about 42,000 writes/s, not 180,000. The title
  "Ingest 100k+ writes/s" and the recap's "past 100k+ ops/s" went with it; the callout now
  gives Google's per-node figure and says throughput grows with node count.
- **#5–#10 "50 TB of history" on that cluster → 10 TB.** Docs `bigtable/quotas`: SSD
  clusters store "5 TB per node", and the docs recommend "only using 70% of these limits".
  Three SSD nodes hold 15 TB at most; 10 TB is 67%.
- **#5 "Trying to hold petabyte streams inside Redis RAM", panel "cannot hold petabyte
  streams"** → the scenario had 50 TB, not petabytes. Now: 10 TB against the real limit,
  "a Standard Tier high availability Redis instance up to 300 GB" (docs
  `memorystore-for-redis-overview`), which is 33 × (10,000 / 300 = 33.3).
- **#5 "evicts cold keys under memory pressure", panel "evicts hot sessions"** → the
  default policy is stated: "The default maxmemory policy for Memorystore for Redis is
  `volatile-lru`", which "Evicts the least recently used (LRU) keys that are set with TTL
  expirations" (docs `supported-redis-configurations`).
- **#6–#8 node labels `Node 1 [a–h]`, `Node 2 [i–p]`, `Node 3 [q–z]` with a key that
  starts `2026…`.** Digits sort before letters, so a timestamp key would land in front of
  `a`, on Node 1, not on Node 3 `[q–z]`. The nodes are now `Node 1/2/3` with `low keys`,
  `middle keys`, `high keys` in #6 (a load test with random keys), the newest keys in the
  last tablet on Node 3 in #7, and `sensor_000–333 / 334–666 / 667–999` in #8.
- **#6 Bigtable said to be reached at `bigtableadmin.googleapis.com`; the zone carrying
  data writes was labelled with it.** That is the admin API (ground truth: "Cloud Bigtable
  Admin"). The data API is a different service. The panel and recap now say "set up through"
  / "admin API"; the zone says `3 SSD nodes`. See section 7.
- **#7 "Nodes 1 and 2 sit 2% idle"** → "sit near 2%" (2% idle would mean 98% busy).
- **#7 panel "key … increases every second"** → the key has minute resolution
  (`YYYYMMDDHHMM`). Line removed; the panel now shows two consecutive keys.
- **#7 box `key: 20261202#*`** did not match the key in the text. Now `key: time#sensor`.
- **#7 callout "…or constant prefixes"** → removed. A constant prefix does not change the
  sort order. The docs list "Row keys that start with a timestamp" and "Sequential numeric
  IDs" (docs `schema-design`, "Row keys to avoid").
- **#7 "Adding nodes helps nothing"** kept, with the reason: "If a certain tablet gets a
  spike of traffic, Bigtable splits the tablet in two" (docs `overview`), but the newest
  keys fall into the last piece again.
- **#8 title "Lead composite row keys with entity IDs or reverse timestamps".** A reversed
  timestamp in front is as monotonic as a timestamp: the docs say to avoid starting a row key
  with a reversed timestamp "so that you don't cause hotspots". Title is now "Lead the row
  key with the sensor ID"; quiz question 5 uses `reversed_timestamp#sensor_id` as the
  tempting wrong answer.
- **#8 "hash salt", panel "alt: salt_hash#domain#timestamp for mega tenants", short label
  "Salted keys", goal 5 "salted prefixes", #9 link "salted row key".** The schema design
  guide does not mention salting and lists "Hashed values" under row keys to avoid: "Hashing
  a row key removes your ability to take advantage of Bigtable's natural sorting order". What
  it recommends is "precede it with a high-cardinality value like a user ID". Salting removed
  everywhere; the panel now warns against hashed keys.
- **#8 `sensor_04#9999999999999-ts`** → a real value, `sensor_042#8203762479999`, with the
  subtraction shown in the panel (section 5).
- **#8 had no cost.** Callout now says what the new key gives up: one minute across all
  sensors is no longer one run of rows (docs `schema-design-time-series`: "consider storing
  your data in multiple tables, each with a row key designed for one of the queries").
- **#1 and #9 box sub `roles/datastore.user` on the path from phones and browsers.**
  End-user apps do not hold IAM roles: "use Firebase Authentication and Cloud Firestore
  Security Rules" for mobile and web client libraries, and "For server client libraries, use
  Identity and Access Management (IAM)" (docs `firestore/security/overview`). The role now
  sits on Fulfillment (server code) in #2 and in the #1 callout.
- **#1 callout "includes mobile/web SDK caching and offline write queueing out of the box"**
  → "For Android and Apple platforms, offline persistence is enabled by default. … For the
  web, offline persistence is disabled by default" (docs `enable-offline`). Now in the #2
  callout.
- **#1 panel "auto-indexed JSON docs"** → removed (not checked for every edition).
- **#2 "refresh within milliseconds", panel "pushes delta … in ~10 ms", metric 12 → 10 ms,
  ops 1200 → 1500.** The listener docs give no latency, and nothing in the step explains the
  metric moves. The claims are gone and the metrics stay at step 1's values.
- **#3 "Repeated reads saturate persistent stores at 45 ms", box `Firestore / SQL` with a
  load meter at 94% and "CPU hit".** Firestore has no CPU or capacity of yours to saturate.
  What the docs describe is contention: "if you have a counter based on single document and
  frequent enough increments to it you will eventually see contention" (docs
  `solutions/counters`), ending in "ABORTED: Too much contention on these documents. Please
  try again." (docs `transaction-data-contention`), and "Avoid high read or write rates to
  lexicographically close documents" (docs `best-practices`). The step is now about
  Firestore only, the 45 ms is marked "in this example", and the load meter is gone.
- **#3 metrics `Hot nodes: contention!`, `Data store: DB bottleneck`.** Neither is a value of
  its metric. See "metrics" in section 2.
- **#3, #7 traffic that arrives drawn as `denied` packets.** Reads in #3 are now `read`
  packets on an amber link; the counter link shows writes of which two in three fail
  (aborted). In #7 12 of 30 packets reach Colossus and 18 die at Node 3. `denied` is no
  longer in the legend. In #8 the writes were drawn as green `ack` dots; they are `write`
  packets as in #6.
- **#4 "Memorystore sits exclusively inside your VPC … workloads connect cleanly via Private
  Service Access", zone "Private VPC + Service Networking".** "By default, new instances are
  created using the direct peering connection mode"; "Memorystore creates a VPC peering
  between the customer VPC network and the VPC network in the Google managed project";
  "always uses internal IP addresses" (docs `redis/networking`; gcloud `--connect-mode`:
  `direct-peering`, `private-service-access`). The callout now says: private IP only, run in
  Google's network, peered with yours. The zone is `VPC: nimbus-vpc`, the label
  `hybrid-networking` uses.
- **#4 Firestore drawn inside the VPC zone, and the miss drawn Redis → Firestore.**
  Firestore is a Google API, not a VPC resource, and Redis does not fetch from a database:
  the application does. The miss link now goes Storefront Fleet → Firestore, which sits
  outside the zone.
- **#4 metric "Write ops/s 4000 → 25000"** had no source in the step. See section 2.
- **#9 "Each trades away multi-table relational SQL joins", callout "global multi-table ACID
  transactions and SQL joins across continents".** Firestore has ACID transactions,
  multi-region ones included. Now: "None is a relational database with a fixed schema,
  foreign keys and joins."
- **#9 metric "p99 latency 5 → 4"** for three stores at once → a dash, said in `changes`.

Checked and left as they were: `firestore.googleapis.com`, `redis.googleapis.com`,
`roles/datastore.user` ("Read/write access to data in a Firestore database. Intended for
application developers and service accounts"), `roles/bigtable.user` ("Provides read-write
access to the data stored within Bigtable tables"); Native mode exists and is the gcloud
default (`--type=TYPE; default="firestore-native"`), and "real-time updates, and mobile and
web client library features" are what Datastore compatibility lacks; listeners send an
initial snapshot and then one per change; Redis "sub-millisecond"; tablets, one node per
tablet, data in Colossus ("data is never stored in Bigtable nodes themselves"); rows sorted
"lexicographically from the lowest to the highest byte string"; throughput "scales linearly
as you add nodes"; the `next` callout names lesson 19 as in `subject.js`.

## 2. Learnability edits

- **Metrics.** `Write ops/s` (a number that had to cover reads, writes and three stores) is
  now `Load`, a string with its unit (`1,200 ops/s`, `50k reads/s`, `30k writes/s`,
  `12k of 30k`). `Hot nodes` (values such as `contention!` and `RAM cap!`) is now
  `Bottleneck` (`none`, `one document`, `RAM`, `Node 3`). `Data store` only ever names a
  store.
- Terms now defined where they first appear: `Firestore`, `document`, `collection`, `Native
  mode` (it was in the first title, undefined), `p99 latency` (no earlier lesson defines
  it), `real-time listener`, `Memorystore for Redis`, TTL (in words), `Bigtable`, `row key`,
  `wide-column store`, `tablets`, `Colossus`, `hot-spot`, `reversed timestamp`. Dropped:
  "NoSQL", "lexicographically", "monotonic", "high-cardinality", "LRU", "OOM", "stateless".
  "Cloud Firestore" and "Cloud Bigtable" are "Firestore" and "Bigtable", as in the lesson
  title and the current docs.
- First sentences now say what happens ("A flash sale starts.", "In production the row key
  starts with the time"). Titles fit one line. Bodies are 60–82 words so that the callout
  shows at 1440×900; the recap is 76 words so that the quiz header shows.
- #4 gives the cache numbers a reader can check: 99% hits, 1% of 50,000 = 500 reads/s still
  reach Firestore.
- #6 is a load test with random keys, so that #7 (the production key) changes one thing.
- #5 `Storefront Cache` → `Storefront Fleet` (the same box as in #3 and #4). The Redis box
  is amber, not red: it still serves; only the telemetry link fails.
- One panel id (`info`) through the lesson, so `changes` lists what the story changed, not
  panel bookkeeping. `changes` rewritten for every step.
- Steps 6–8 share `btNode`, `colossus`, `btLinks` and `spreadWrites` helpers; steps 9 and
  10 share `mapScene()`.
- Step 2 changes no metric (the scene changes). I found no honest number that a listener
  moves.

## 3. Quiz changes

Five questions, one per goal; answer positions 1, 0, 2, 1, 0 (were 2, 0, 1, 1).

- Q1: the wrong options were strawmen ("Redis exposed directly over public internet",
  "Bigtable queried straight from browsers"). Now: listener, polling, Memorystore publishing
  to browsers. Lengths 65/64/64.
- Q2 (new, goal 2): why checkouts abort with the contention error. The tempting wrong answer
  is provisioned write capacity, which Firestore does not have. 65/64/68.
- Q3 (was the 50,000-lookups question with two joke options): why the sensor history does
  not belong in Redis. 74/70/73.
- Q4: jokes ("Cloud SQL Auth Proxies per tablet") replaced; asks why a fourth node would not
  help. 64/67/65.
- Q5: asks for the key; the wrong options are a reversed timestamp in front and a hashed
  timestamp. 28/28/25.

## 4. Verification

- `npm run validate -- gcp/firestore-bigtable`: 0 errors, 0 warnings.
- `npm run content -- gcp/firestore-bigtable --all`: 0 likely mistakes, 0 to review. No
  `checks.ignore` entries.
- `npm run facts -- gcp`: 0 names not in the ground truth.
- Screenshots of all 10 steps at 1440×900, step 6 in dark mode, steps 4 and 7 at 390×844,
  written outside the repo (`--out`), read, deleted. Nothing left in `shots/`.

## 5. Experiments worth keeping

```sh
node -e "
const ts = Date.UTC(2026, 11, 2, 18, 52, 0);          // 1796237520000
console.log(9999999999999 - ts);                       // 8203762479999 (13 digits)
console.log(3 * 10000, 3 * 14000, 10000 / 14000);      // 30000 42000 0.714 (load meter)
console.log(3 * 5, 3 * 5 * 0.7, 10 / 15);              // 15 TB, 10.5 TB at 70%, 0.667
console.log(10000 / 300, 50000 * 0.01, 12000 / 30000); // 33.3, 500, 0.4
console.log(['202612021851#sensor_017', '202612021852#sensor_042',
  'sensor_017#8203762539999', 'sensor_042#8203762479999'].sort());
"
# the sort prints the two timestamp keys first, in time order (digits sort before letters,
# the newest last), then the sensor keys grouped by sensor
```

```sh
gcloud redis instances create --help      # --connect-mode: direct-peering | private-service-access;
                                          # --size default 1 (GiB); --tier default "basic"
gcloud firestore databases create --help  # --type default "firestore-native" | datastore-mode
gcloud bigtable instances create --help   # --cluster-storage-type default "ssd"; nodes default 1;
                                          # autoscaling-storage-target 2560–5120 GiB per SSD node
```

## 6. Open doubts

- **Every latency and the hot-spot throughput are illustrative**: 12, 45, 0.8, 5 and 140 ms,
  1,200 ops/s, 99% hits and "12,000 of 30,000 writes/s". Each is marked "in this example";
  none was measured. The 12,000 sits under the documented 14,000 per node, which is all I
  can say for it. The emulators in `content/gcp/lab/` do not model nodes or contention.
- **Step 3 cause and effect.** The docs support contention on the counter and warn about
  hot ranges of documents. That p99 rises to 45 ms because of it is the lesson's story, not
  an observation.
- **Firestore editions.** Standard edition uses pessimistic locking by default ("other
  writes must wait"); Enterprise edition defaults to optimistic concurrency, where
  transactions fail and retry without waiting. The lesson says "wait for each other, retry".
  Billing also differs by edition; the lesson says only "pay per use" and "billed".
- **Memorystore beyond one instance.** Memorystore for Redis Cluster and Memorystore for
  Valkey scale past 300 GB by sharding. The lesson's claim is about one Memorystore for
  Redis instance, and its argument (RAM for data that is rarely read) holds for a cluster
  too, but the lesson does not mention them. The cluster overview page gave no size limit.
  The Redis overview carried no notice steering new users to Valkey on the review date.
- **The sales counter lives in Redis** (#4) while #5 says to keep only copies in a cache. A
  real design would write the total back to Firestore; the lesson does not say so. I did not
  verify what a Basic Tier instance loses on a restart, so the lesson does not claim it.
- **"wide-column store".** The Bigtable overview calls a table "a sorted key-value map" and
  never says wide-column. A search result summary of the product page did ("wide-column,
  key-value store"), but the page itself did not render for the fetch tool. The subject
  blurb uses the term, so it stays, defined.
- **Reversed timestamp.** The docs subtract from the language's maximum long and count
  microseconds. The lesson subtracts milliseconds from `9999999999999` to keep the key
  readable; it stays 13 digits until 2286.
- **One node per third of the key space** is a simplification: a node serves many tablets,
  and they need not be neighbours.
- **10 TB / 300 GB** is 33 in decimal units and 34 in binary ones.
- **Step 2** moves no metric.

## 7. Outside my files (not changed)

- `content/gcp/facts/gcp-reference.json`: add `bigtable.googleapis.com` (the Bigtable data
  API; only `bigtableadmin.googleapis.com` is there, so the lesson cannot name the endpoint
  that reads and writes rows). Defaults worth adding, since this lesson now leans on them:
  Bigtable SSD node up to 14,000 writes/s and 17,000 reads/s (1 KB rows) and 5 TB of
  storage; Memorystore for Redis maximum 300 GB, `maxmemory-policy` default `volatile-lru`,
  connect mode default `DIRECT_PEERING`; Firestore database type default `firestore-native`.
- `content/gcp/pages/cheatsheet.js` line 176: "200k+ ops/s time-series / IoT" for Bigtable is
  about 15 SSD nodes of writes; worth a node count or "scales with nodes". Line 49 lists
  Private Service Access as how Memorystore is reached; it is optional there (direct peering
  is the default). Lines 24 and 175 say "inside the same VPC" / "inside your VPC".
- `content/gcp/lessons/design-web-platform.js` line 241 wraps `Memorystore` in
  `<span class="term">` again (defined here as `Memorystore for Redis`) and says "inside each
  region’s VPC".
- `content/gcp/lessons/bigquery-architecture.js` uses Colossus without defining it; it is now
  a glossary term from this lesson.
- `notes/gcp/plan.md` line 68 lists this lesson's metrics as "p99 latency, Write ops/s, Hot
  nodes" (now p99 latency, Load, Bottleneck, Data store); line 204 says "100k+ ops/s" and
  "salted/reversed row keys".
- Glossary terms removed by this review: `Cloud Firestore` (now `Firestore`), `documents`
  (now `document`), `Cloud Bigtable` (now `Bigtable`), `row-key hot-spotting` (now
  `hot-spot`) and `composite row key`. No other lesson or page of `content/gcp` wraps or
  links them (`grep`); the cheatsheet uses "hot-spotting" as a plain word.

## Second pass (2026-12-03)

First-pass fixes still hold. Reconfirmed against docs fetched this date
(`docs.cloud.google.com/firestore/native/docs/transaction-data-contention`,
`.../firestore/native/docs/editions` via search, `.../bigtable/docs/performance`,
`.../bigtable/docs/overview`, `.../bigtable/docs/schema-design`, `.../bigtable/quotas`,
`.../memorystore/docs/redis/memorystore-for-redis-overview`,
`.../memorystore/docs/redis/networking`,
`.../memorystore/docs/redis/supported-redis-configurations`,
`.../firestore/native/docs/manage-data/enable-offline`) and read-only
`gcloud 499.0.0` help. Nothing was created in a cloud project. Latencies and the
12,000-of-30,000 hot-spot figure were left as marked examples.

### Factual errors fixed

- **#3 "Transactions on the counter wait for each other, retry" as the only behaviour → Standard edition (the default) the fleet waits, then retries; Enterprise edition retries without waiting.** Docs `transaction-data-contention`: Standard defaults to `PESSIMISTIC` ("other write operations must wait"); Enterprise defaults to `OPTIMISTIC` (no locks; the handler retries, then fails). Mobile and web SDKs always emulate optimistic concurrency, so the sentence is about the fleet. The exact `ABORTED: Too much contention on these documents` line stays on the panel and in quiz 2. Did not add Enterprise’s byte-tranche prices. #1 panel and #3 now say **Standard edition** bills per read, write and GB stored (editions overview: documents read and written, plus storage).
- **#4 sales counter only in Redis, while #5 says a cache must not be the only copy → the fleet writes the total back to Firestore.** One sentence and the panel line. No new step.
- **#5 "33 times" and panel "10 TB = 33 ×" → "10,000 GB / 300 GB = 33.3".** `node -e`: `10000/300 = 33.333…`. "One instance" is already in the #5 body. Recap "300 GB at most" → "300 GB for one instance", so it is not a product ceiling. Overview still says one Redis instance is at most 300 GB; Redis Cluster shards past that.
- **#6 "hence the name wide-column store" → a sorted key-value map, and "people call a many-column row a wide-column store".** Overview: a table "is a sorted key-value map". It does not say wide-column. The subject blurb uses the term, so it stays, defined, and is not called the official name.
- **#6 "One node … serves each tablet" without "many" → "serves each tablet. A node serves many tablets."** Overview: each tablet is on one node, and each node has pointers to a set of tablets. Panel: key ranges "are a picture". #8 panel: "node ranges are a picture, not a fixed split".
- **#6 callout omits the 1 KB assumption → "up to 14,000 writes/s for 1 KB rows, and 5 TB per SSD node".** Performance page unchanged: SSD up to 14,000 writes/s or 17,000 reads/s, "each row contains 1 KB". Quotas: SSD "5 TB per node"; "1 TB is 2^40 bytes". Panel "up to 42,000 writes/s at 1 KB, 15 TB" is `3 × 14,000` and `3 × 5`. Reads/s not added; this story is writes. Lesson still does not name `bigtable.googleapis.com` (not in the facts file).
- **#8 reversed timestamp presented as the method → "simplified here: a large constant minus the time in milliseconds, not microseconds from the maximum long".** Schema design: subtract from `Long.MAX_VALUE`; "A timestamp is usually expressed as the number of microseconds". The 13-digit key stays. Panel line starts "simplified:".
- **#9 "foreign keys and joins" → "a fixed schema and foreign keys".** Enterprise’s query engine can join data (editions overview). None of the three is a relational database with a fixed schema and foreign keys.

### Learnability

- #6 body was shortened again after a 1440×900 shot clipped the 1 KB callout. #3 body was shortened the same way so the distributed-counter callout is fully on screen. The exact contention error remains in the panel.
- Glossary sentences for `wide-column store` and `reversed timestamp` are one sentence each and say what the term is.

### Quiz

- Q2 `why` only: waiting is Standard edition (the fleet), and Enterprise retries without waiting. Options unchanged. The right answer is still the shared counter document.

### Verification

- `npm run validate -- gcp/firestore-bigtable`: 0 errors, 0 warnings.
- `npm run content -- gcp/firestore-bigtable`: 0 likely mistakes, 0 to review. No `checks.ignore`.
- `npm run facts -- gcp`: 0 names not in the ground truth.
- Screenshots at 1440×900 of steps 1, 3, 4, 5, 6, 7 and 8, plus step 6 at 390×844, under `/tmp`, read, deleted. Nothing written to `shots/`. Step 6 on a phone still crops the cluster; that is the existing wide canvas, not a new overlap. Desktop callouts and panels for the edited steps are fully visible.

### Experiments worth keeping

```sh
node -e "
const ts = Date.UTC(2026, 11, 2, 18, 52, 0);
console.log(ts, 9999999999999 - ts);          // 1796237520000, 8203762479999
console.log(10000/300, (10*1024)/300);        // 33.333… decimal GB; 34.133 if both binary
console.log(3*14000, 3*5, 10000/14000);       // 42000, 15, 0.714
console.log(12000/30000, 1.2/(1.2+1.8));      // 0.4, 0.4
for (const [a,b] of [[0,333],[334,666],[667,999]]) console.log(a, b, b-a+1);
"                                             // 334, 333, 333 (sum 1000)
```

### Open doubts

- **33.3 vs about 34.** The printed ratio treats 10 TB as 10,000 GB. Bigtable’s quota page defines TB as 2^40 bytes. `gcloud redis instances create` says `--size` is GiB, while the overview says "300 GB". Both binary: `10 × 1024 / 300 = 34.1`. Left the checkable decimal ratio.
- **Node ranges `sensor_000–333` / `334–666` / `667–999` are 334, 333 and 333 keys.** All three load meters are 0.71. The panels now say the ranges are a picture. Not retuned; 1,000 does not divide by 3.
- **Mobile and web transactions never wait**, even on Standard edition. The lesson only says the fleet waits.
- **Enterprise Firestore billing** (bytes in tranches) is not described. Standard’s per-document price is the one named.
- **Basic tier and restarts** still unclaimed. The tiers page says a Basic instance can withstand a cold restart and a full cache flush; the overview also says console-created instances enable RDB snapshots by default. Neither is in the lesson.
- **Step 6 on a 390 px phone** does not show the three nodes. Desktop does. Not redrawn.
