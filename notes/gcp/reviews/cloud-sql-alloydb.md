# Review notes: `gcp/cloud-sql-alloydb`

First pass, 2026-12-03. Reviewed against `docs/REVIEW.md`, `docs/AUTHORING.md`,
`docs/GROUND-TRUTH.md`, `content/gcp/subject.js`, `content/gcp/facts/gcp-reference.json` and the
notes of `hybrid-networking`, `service-accounts`, `why-gcp` and `gke-architecture`. Evidence:
local `gcloud` help (SDK 499.0.0, read-only) and the Google Cloud documentation pages listed at
the end, fetched on that date. Only `content/gcp/lessons/cloud-sql-alloydb.js` and this file
were edited. Almost every step changed and one step was added (10 → 11 steps), so the file was
replaced once and then corrected with small scripted edits.

## 1. Factual errors fixed (`#step: before → after (evidence)`)

Step numbers are the new ones; the old step 7 is now steps 7 and 8, old 8–10 are 9–11.

- **#3, #4: link "sync WAL" between primary and standby; legend "WAL replication".** Cloud SQL
  HA replicates at the disk level, not by shipping WAL to a second database (HA page: "Through
  synchronous replication to each zone's persistent disk, all writes made to the primary
  instance are replicated to disks in both zones before a transaction is reported as
  committed"). → link label `sync disk`, legend `replication`, text "writes every change to
  disks in both zones".
- **#3 callout: "keeps the same connection endpoint across failover, so app code reconnects
  automatically".** The address stays, the connections do not (HA page: "any existing
  connections to the primary instance and read replicas are closed"; "Your application
  reconnects using the same connection string or IP address"). → "the IP address stays the
  same, but open connections are closed: Checkout must reconnect".
- **#3 panel: "trade-off -> slight cross-zone commit hop"** (not found in the docs) → the
  documented cost: "price: about twice a single-zone instance" (HA page: "An HA-configured
  instance costs twice as much as a standalone instance").
- **#4 timeline label "Hot standby".** In PostgreSQL a hot standby is one that answers
  queries, the opposite of this step (MySQL HA page, same product behaviour: "The standby
  instance cannot be used for read queries"). → `No reads`.
- **#4: "Throughput drops back while the standby sits idle"** → "completes only about 2,000"
  of the 8,000 a second, which is what the metric shows. The read flow was 100% red packets;
  it is now 25% served, 75% not (`node -e "2000/8000"` → 0.25).
- **#6: lag and "public DB IPs invite outside scans" in one step**, with the `DB network`
  metric going `public IP → public IP!` although nothing had changed. → #6 is lag only. The
  exposure is its own problem step (#7), with a cause: authorized networks opened to
  `0.0.0.0/0` because Cloud Run has no fixed outbound address (`gcloud sql instances patch
  --help`: `--authorized-networks` "The list of external networks that are allowed to connect
  to the instance"; Cloud Run static outbound IP page: "By default, Cloud Run workloads connect
  to external endpoints on the internet using a regional pool of dynamic IP addresses").
  `why-gcp` quiz 3 uses the same mistake.
- **#6: the WAL link and the read were drawn with "blocked" packets.** The WAL still arrives
  (late) and the read succeeds (stale). → slow `replication` packets; the read goes out as a
  read and comes back as `not served / stale`.
- **#8 (old #7): "Enforce `constraints/sql.restrictPublicIp` … so Cloud SQL allocates only a
  VPC Private IP".** The constraint refuses public IPs; it allocates nothing and does not touch
  existing instances (org policy page: "This boolean constraint restricts configuring public IP
  on Cloud SQL instances"; "This constraint isn't retroactive"; "Cloud SQL instances with
  existing public IP access still work even after this constraint is enforced"). → the primary
  gets a private IP, its public IP is removed (`gcloud sql instances patch --help`:
  `--[no-]assign-ip`, `--network`), and the constraint "refuses new ones"; the callout says it
  "leaves existing public IPs alone". Quiz 4 no longer says the constraint alone gives
  "zero public IPs".
- **#8: "Private Service Access"** → "private services access" (private IP page writes it in
  lower case; `hybrid-networking` #6 defines it). Zone "Private VPC + Peering" held the
  database; the instance lives in Google's network. → zone `Google service network`,
  sub `10.88.0.0/20`, the range `hybrid-networking` settled. `node -e` check: 10.88.0.3,
  10.88.0.4 and 10.88.0.5 are all inside 10.88.0.0/20.
- **#8: "auto-rotated mTLS tunnels", tag "IAM + mTLS", "verifying caller IAM identity on every
  tunnel".** The Cloud SQL page does not say mTLS (Auth Proxy page: "automatically encrypts
  traffic to and from the database using TLS 1.3"; "uses IAM permissions to control who and
  what can connect"; "Ephemeral SSL certificates expire in approximately an hour. Cloud SQL
  Auth Proxy refreshes these certificates before they expire"). → "TLS 1.3 tunnel with a
  short-lived certificate it renews itself", tag `IAM + TLS 1.3`. Added the limit the page
  states: "does not provide a new connectivity path; it relies on existing IP connectivity".
  The role is tied to `checkout-sa`, the account `service-accounts` gave it to.
- **#8: box "Cloud SQL Proxy" drawn between Checkout and the VPC like a network hop**, the
  scanner box red. → `Cloud SQL Auth Proxy`, sub "runs beside Checkout"; the scanner is slate
  (red is for the failed link only).
- **#9 (old #8): Analytics queried the primary, "tens of thousands of writes per second", and
  Catalog QPS fell 8000 → 1200 although the catalog was on replicas that the step had removed
  from the diagram.** The obvious answer (use a replica) was ignored, so the case for AlloyDB
  rested on a problem Cloud SQL already solves. → Analytics queries the read replicas, its
  scans push catalog pages out of their memory (hence 1,200, `node -e "1200/8000"` → 0.15 of the
  packets are served), and one more replica is one more full copy. "HTAP", "OLTP" and "buffer
  pool" (never defined) are gone.
- **#10 (old #9): tag "zero copy lag", callout "eliminating … cross-node WAL bottlenecks".**
  Read pools lag too (AlloyDB replication troubleshooting: "While the primary and read pool
  instances share the same underlying storage, replication is still a crucial process";
  "results in stale data on your read replicas"). → tag `no copy per pool`; the callout says
  read pools can lag and My Orders stays on the primary.
- **#10: metrics `Failover ~60 s auto → < 60 s fast` (green), `Write RPO 0 (sync) → 0 (shared
  pool)`, `Catalog QPS 1200 → 45000`.** AlloyDB HA page: detection "can take up to 30 seconds",
  start on the standby "typically takes less than 30 seconds"; "No data loss occurs during
  failover due to synchronous WAL writes". That is the same about-a-minute and the same zero as
  Cloud SQL, so both metrics now stay unchanged. 45,000 had no source; the catalog returns to
  the 8,000 it had before the scans.
- **#10: "Primary Compute — stateless OLTP", "share one storage pool via log shipping rather
  than copying databases".** → `Primary instance — the only writer` (overview: "Every cluster
  has exactly one primary instance"), two read pools (overview: "AlloyDB automatically
  load-balances requests across the nodes in a read pool"; sizing page: "Enable columnar engine
  in read pool instances where you run your analytical queries"), one `Storage layer`
  (overview: "a disaggregated architecture, where compute and storage layers are separate and
  scale independently"). Columnar engine: "storing selected columns in memory in a
  column-oriented format". Storefront is now in the scene, since the metric is about its reads.
- **#10: "accessed via `roles/alloydb.client`"** → "AlloyDB Auth Proxy checks
  roles/alloydb.client" (panel). See open doubts for the second role.
- **#1: zone subtitle `sqladmin.googleapis.com`** (an API is not a property of a zone) → "the
  only zone". "Google automates … backups" → "runs the backups you schedule" (the backups page
  does not say they are on by default). The catalog reads had no sender: Storefront is drawn
  from #1 on.
- **#2: "manual restore" story.** → point-in-time recovery, with what it needs and loses (PITR
  page: "A point-in-time recovery always creates a new instance"; unavailable-instance case
  "The zone in which the instance is configured isn't accessible"; "the instance logs are
  stored in Cloud Storage"; `gcloud sql instances create --help`:
  `--enable-point-in-time-recovery` "via write-ahead logs. Must have automatic backups enabled").
- **Metrics.** `Write RPO` (RPO was never defined, here or earlier) → `Data at risk`
  (`last minutes`, `minutes lost`, `none`); RPO is now a defined term in #3, because four later
  lessons use it. `Failover: manual / offline!` → `Zone failover: none` (there is nothing to
  fail over to). `DB network` → `DB address` (`public IP`, `open to all`, `private IP`). New
  metric `Replica lag` (—, `low`, `400 ms`), so that #6 moves a number.
- **`changes`** rewritten in every step. One panel id (`info`) in all steps, so the panel
  updates instead of being listed as removed and added each time.

Checked and left as they were: Cloud SQL engines (PostgreSQL, MySQL, SQL Server);
`sqladmin.googleapis.com`, `alloydb.googleapis.com`, `roles/cloudsql.client`,
`roles/alloydb.client`, `constraints/sql.restrictPublicIp` (all in the facts file);
PostgreSQL 16 (`POSTGRES_16` in the local SDK); "about 60 seconds" (HA page: "you can expect
the instance to be unavailable for about sixty seconds"); replicas are asynchronous and can be
cross-region (replication page: "asynchronously replicated and applied"; "Provide additional
disaster recovery capability"); `10.88.0.3`; the next-lesson title.

## 2. Learnability edits

- One idea per step: old #6 (lag + exposure) and old #7 (problem missing, four mechanisms in
  two sentences) became #6 lag, #7 the exposed public IP, #8 the fix in two labelled halves
  ("First the address", "Then the caller").
- Terms defined where first used, in a sentence that works in the glossary: point-in-time
  recovery, write-ahead log (WAL), Regional HA, recovery point objective, read replicas,
  replication lag, authorized networks, Cloud SQL Auth Proxy, read pool, columnar engine. "QPS"
  is spelled out in #1.
- Timeline labels shortened (`Zone down`, `HA standby`, `No reads`, `Auth Proxy`): with 11
  steps the old ones were cut off ("Zone out…", "Regional …").
- Bodies 54–71 words (recap 119), no sentence over 24 words, callouts 17–27 words. Title, body
  and callout fit the step card at 1440×900 in every step; #8 and #10 got one-line titles for
  that.
- Every illustrative number says "in this example" (2,000, 8,000, 95%, 400 ms, 1,200).
- Summary and goals reworded to match the steps (summary 96 characters); `minutes` 10 → 11.
- #5 callout now gives the limit a reader hits first: "Cloud SQL doesn't provide load balancing
  between replicas" (replication page).

## 3. Quiz changes

All four rewritten and one added (goal 1 had none). Old distractors were not beliefs anyone
holds ("Disable automated backups so WAL segments flush faster", "Move every relational
checkout table into unauthenticated Cloud Storage buckets", "Remove all database indexes").
New ones: PITR replays up to the failure; the WAL dies with the zone; the standby shares reads;
a third replica lags less; HA on a replica makes it synchronous (replication page: "Read
replicas allow you to enable high availability on the replicas"); a tighter allowlist; one
client certificate per service; AlloyDB replicates synchronously or adds a second primary.
Answers 2, 1, 0, 2, 1. Option lengths 67/74/71, 63/61/64, 74/72/79, 77/72/67, 76/77/79.

## 4. Verification

- `npm run validate -- gcp/cloud-sql-alloydb`: 11 steps, 0 errors, 0 warnings.
- `npm run content -- gcp/cloud-sql-alloydb -- --all`: 0 likely mistakes, 0 to review. No
  `checks.ignore`.
- `npm run facts -- gcp`: 0 unknown names (the lesson now repeats fewer names).
- Screenshots of all 11 steps at 1440×900 (before and after) and step 10 at 390×844, read and
  deleted. A faded "Standby" box in some PNGs is the previous shot's node still fading out
  (the tool reuses one browser); it is not in those scenes.

## 5. Open doubts

- **Private Service Connect is now the recommended way** to give Cloud SQL a private IP
  (private IP page: "Private services access is an earlier type of private IP connectivity";
  "Private Service Connect is recommended over private services access"). The lesson keeps
  private services access, to stay with `hybrid-networking` #6 and `10.88.0.3`.
- **AlloyDB Auth Proxy needs two roles** (Auth Proxy overview: "AlloyDB Client
  (roles/alloydb.client) and Service Usage Consumer (roles/serviceusage.serviceUsageConsumer)").
  The second is not in the facts file, so the lesson names only the first.
- **Whether automated backups and point-in-time recovery are on by default** is not stated on
  the pages I fetched; the lesson says "the backups you schedule" and the quiz states both as
  given. How old the last archived WAL can be is not stated either, so "minutes" has no number.
- **"A new pool copies no data"**: the docs sentence is "share the same underlying storage";
  the "without data copying" wording comes from a Google blog post that would not load, seen
  only as a search summary.
- **Cloud SQL Enterprise Plus** (read pools with one load-balanced endpoint, under a second of
  planned downtime, 99.99% SLA; editions page) is not taught. #5's "does not load-balance
  between replicas" is about plain read replicas.
- **#9's mechanism** (scans evicting catalog pages on a shared replica) is a plausible example,
  not a measurement, and a dedicated Cloud SQL replica for Analytics would also fix the
  catalog. The step says so and rests the AlloyDB case on the extra full copy and row-by-row
  scans.
- **Continuity:** `hybrid-networking` #6 already shows Checkout reaching Cloud SQL at
  `10.88.0.3`; this lesson starts again from a public IP. `why-gcp` draws the database as
  "Cloud SQL · HA" from the start.
- **Phone width:** five metric chips scroll sideways, and the diagram opens zoomed in.
- **"What changed" needs a scroll** in most steps at 1440×900, as in other lessons.

## 6. Outside my files (not changed)

- `content/gcp/pages/cheatsheet.js` line 49: "Private Service Access" → "private services
  access" (already raised by `hybrid-networking`). Line 29 says `roles/cloudsql.client`
  "removes public IP exposure"; the role only allows connecting.
- `content/gcp/facts/gcp-reference.json`: optional `roles/serviceusage.serviceUsageConsumer`
  and `constraints/sql.restrictAuthorizedNetworks` (org policy page), if a lesson is to name
  them.
- `notes/gcp/plan.md` lists this lesson's metrics as "Write RPO, Read QPS, Failover s"; they
  are now Data at risk, Catalog QPS, Replica lag, Zone failover, DB address.

## Sources

- https://docs.cloud.google.com/sql/docs/postgres/high-availability
- https://docs.cloud.google.com/sql/docs/mysql/high-availability
- https://docs.cloud.google.com/sql/docs/postgres/replication
- https://docs.cloud.google.com/sql/docs/postgres/about-read-pools
- https://docs.cloud.google.com/sql/docs/postgres/editions-intro
- https://docs.cloud.google.com/sql/docs/postgres/backup-recovery/backups
- https://docs.cloud.google.com/sql/docs/postgres/backup-recovery/pitr
- https://docs.cloud.google.com/sql/docs/postgres/sql-proxy
- https://docs.cloud.google.com/sql/docs/postgres/private-ip
- https://docs.cloud.google.com/sql/docs/postgres/configure-private-services-access
- https://docs.cloud.google.com/sql/docs/postgres/org-policy/org-policy
- https://docs.cloud.google.com/sql/docs/postgres/authorize-networks
- https://docs.cloud.google.com/sql/docs/postgres/connect-run
- https://docs.cloud.google.com/run/docs/configuring/static-outbound-ip
- https://docs.cloud.google.com/alloydb/docs/overview
- https://docs.cloud.google.com/alloydb/docs/high-availability
- https://docs.cloud.google.com/alloydb/docs/columnar-engine/about
- https://docs.cloud.google.com/alloydb/docs/use-sizing-recommendations
- https://docs.cloud.google.com/alloydb/docs/instance-read-pool-create
- https://docs.cloud.google.com/alloydb/docs/troubleshoot/replication-issues
- https://docs.cloud.google.com/alloydb/docs/auth-proxy/overview
- `gcloud sql instances create --help`, `gcloud sql instances patch --help`,
  `gcloud sql instances failover --help`, `gcloud alloydb instances create --help`

## Second pass (2026-12-03)

Rechecked the first-pass fixes against the pages below (fetched this date) and read-only
`gcloud` 499.0.0. They still hold: disk-level HA (commit only after both zones), failover
closes connections but keeps the IP, standby serves no reads, plain replicas are async and
not a load-balanced pool, `10.88.0.3` is inside `10.88.0.0/20`, private services access is
the lowercase name, `roles/cloudsql.client` only allows connecting, `constraints/sql.restrictPublicIp`
is not retroactive, Auth Proxy is TLS 1.3 with a certificate it renews and adds no path,
AlloyDB has one primary, read pools share storage and can still lag. No new names.

### Factual errors fixed (`#step: before → after (evidence)`)

- **#1–#2, recap: Data at risk “last minutes” / “minutes lost”.** HA page, recovery for a
  standalone instance: “For PITR recovery, the RPO is typically five minutes or less.”
  → metric `up to 5 min` → `up to 5 min lost`, body “typically five minutes or less”,
  recap the same. Not a backup default.
- **#3 panel, recap: “about twice”.** HA page: “An HA-configured instance costs twice as
  much as a standalone instance.” → “twice”.
- **#5 callout: “Cloud SQL does not load-balance between replicas”.** Still true of plain
  replicas (replication page, 2026-11-20). Read pools, Enterprise Plus only, do load-balance
  (about-read-pools, 2026-12-02). → “These replicas are not a load-balanced pool”.
- **#8: no mention of Private Service Connect.** Private IP page: “Private Service Connect
  is recommended over private services access” and is the console default for new projects.
  → one sentence: recommended now; Nimbus keeps this peering. Diagram stays on private
  services access and `10.88.0.3`.
- **#8 panel: “constraints/sql.restrictPublicIp: none again”.** Read as if the constraint
  cleared existing IPs. Org policy page: it is not retroactive. → “restrictPublicIp blocks
  new public IPs”.
- **#10 body and quiz 5 why: “copies no data”.** Replication troubleshooting: primary and
  read pools “share the same underlying storage”, and the WAL is still flushed and replayed.
  → “adds no full copy”. The quiz option already said they share storage.

### Learnability

- **#7:** the authorized-networks sentence said “on one”, which does not stand alone in the
  glossary. → “on a public IP only”.

### Quiz

No new question. Quiz 5 `why` only: “copies no data” → “adds no full copy”. Answers still
2, 1, 0, 2, 1.

### Verification

- `npm run validate -- gcp/cloud-sql-alloydb`: 11 steps, 0 errors, 0 warnings.
- `npm run content -- gcp/cloud-sql-alloydb -- --all`: 0 likely mistakes, 0 to review.
- `npm run facts -- gcp`: 0 unknown names.
- `node -e`: `2000/8000 = 0.25`, `1200/8000 = 0.15`, `200 < 400`, and `10.88.0.3`, `.4`,
  `.5` are inside `10.88.0.0/20` (`10.88.16.0` is not).
- Screenshots of steps 1, 2, 3, 8, 9, 10 at 1440×900 and step 10 at 390×844, read, deleted.
  A faded extra Standby on some frames is the previous shot fading out, not a node.
  Step 8’s first PSC sentence clipped the callout; the address paragraph was shortened
  until the callout fit.

### Open doubts

- **PSC** is still not the path this lesson draws. One sentence records that it is
  recommended. Not rebuilt, and `hybrid-networking.js` was not edited.
- **`roles/serviceusage.serviceUsageConsumer`** is still required with `roles/alloydb.client`
  for the AlloyDB Auth Proxy, and is still absent from `gcp-reference.json`, so it is not
  printed.
- **Backup and PITR defaults.** `gcloud sql instances create --help` (SDK 499.0.0):
  `--backup` “Enabled by default”; `--availability-type` default `zonal`;
  `--enable-point-in-time-recovery` does not say it is on, and requires automatic backups.
  The 2026 backups page describes a cadence you configure and does not state one default
  for console, gcloud and both editions. PITR is on by default for some console and
  Enterprise Plus creates, off for Enterprise via gcloud. The lesson still says “the
  backups you schedule” and states PITR only as given.
- **AlloyDB zone failover stays `~60 s auto`.** AlloyDB HA: detection “up to 30 seconds”,
  startup “typically less than 30 seconds”, and “No data loss” from synchronous WAL. That
  is the same minute and the same zero, not a quoted “about sixty seconds”. Cloud SQL’s
  “about sixty seconds” is unchanged.
- **Standby cannot serve reads** is explicit on the MySQL HA page (“The standby instance
  cannot be used for read queries”), not on the PostgreSQL HA page. The PostgreSQL page
  describes the same regional-disk standby and one shared IP. Left as written.
- **Enterprise Plus** read pools, sub-second planned maintenance, and the 99.99% story are
  still not taught. #5 is only about the two replicas in the scene.
- **#9’s eviction story**, the public-IP restart versus `hybrid-networking` #6, phone
  metrics scrolling sideways, and “What changed” needing a scroll are unchanged.
- SDK 499 lists `POSTGRES_16` and `POSTGRES_17`, not 18. A 2026 read-pools page mentions
  PostgreSQL 18. The lesson’s PostgreSQL 16 is still a version the pinned CLI accepts.

### Sources added this pass

- https://docs.cloud.google.com/sql/docs/postgres/about-read-pools
- https://docs.cloud.google.com/sql/docs/postgres/backup-recovery/configure-pitr
- https://docs.cloud.google.com/sql/docs/postgres/availability
- `gcloud sql instances create --help` (`--backup`, `--availability-type`, `--enable-point-in-time-recovery`, `POSTGRES_16`)
