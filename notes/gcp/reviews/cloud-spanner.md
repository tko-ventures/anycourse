# Review notes: `gcp/cloud-spanner`

First pass, 2026-12-03. Reviewed against `docs/REVIEW.md`, `docs/AUTHORING.md`,
`docs/GROUND-TRUTH.md`, `content/gcp/subject.js`, `content/gcp/facts/gcp-reference.json`,
local `gcloud 499.0.0` help text (read-only) and the Spanner documentation fetched on the
review date (`docs.cloud.google.com/spanner/docs/...`). Quoted doc phrases are as the fetch
tool returned them; I did not compare them with the pages character by character.

## 1. Factual errors fixed

- **#6 `nam-eur-asia1` was drawn with voters on three continents** (`US Leader (nam)`,
  `EU Voter (eur)`, `Witness / Asia`, "85 ms WAN Paxos quorum", "across ocean links").
  Every voting replica of that configuration is in North America. Docs
  `instance-configurations`: read-write `us-central1` (Iowa, default leader) and
  `us-central2` (Oklahoma), witness `us-east1` (South Carolina); read-only `europe-west1`
  (Belgium) and `asia-east1` (Taiwan); five voting replicas (2 + 2 + 1). The step now
  draws Iowa, Oklahoma and the witness, with `quorum = 3 of 5`, and says what a write from
  Belgium really pays: the Atlantic round trip to the leader, then votes from a second US
  region. Docs: "For optimal write latency, place compute resources for write-heavy
  workloads within or close to the default leader region"; the quorum itself costs "a small
  increase in write latency".
- **#6 number 85 ms → 115 ms (illustrative).** 85 ms was below the 90 ms Iowa–Belgium
  round trip that `regions-zones` established. Now 90 (Atlantic) + 25 (quorum between US
  regions, illustrative) = 115.
- **#6 title "continent survival" → "region survival".** The configuration does not
  survive the loss of North America for writes; it survives one region.
- **#6 witness** was "quorum tie-break" in Asia. Docs `replication`: witness replicas
  "Don't maintain a full copy of data", vote, and "aren't eligible to become a leader".
  Defined that way in the text.
- **#6 callout "cross-region network egress"** removed (not verified). The
  `constraints/gcp.resourceLocations` point is kept, in the panel: docs
  `defining-locations-supported-services`, Spanner: "Organization policy is enforced when
  you create an instance."
- **#5 `EU Paxos Leader` + `Asia Read Replica` under metric `multi-region`, while #6 then
  said "if Nimbus Shop switches from a regional config".** No such configuration exists:
  `regional-europe-west1` offers optional read-only replicas only in `us-central1` and
  `us-west1` (same docs page). Step 5 is now the move to `nam-eur-asia1` (leader in Iowa,
  read-only replica in Taiwan serving Tokyo), and step 6 is its cost.
- **#5 "bounded staleness skips leader checks completely"** → a strong read asks the
  leader for the latest timestamp; a stale read needs only the nearest replica. Docs
  whitepaper `life-of-reads-and-writes`: "the serving replica typically makes an RPC to
  the leader"; "reads at a stale timestamp may avoid an extra RPC to the leader"; "reads
  do not acquire any locks in read-only transactions". The 15 seconds is from docs `reads`:
  "15 seconds is a reasonable staleness value".
- **#4 Write p99 12 → 14 because of TrueTime.** Nothing was added to the system in step 4
  (Spanner used TrueTime in steps 2–3 as well), and the wait "typically overlaps with the
  replica communication in the previous step, so its actual latency cost is minimal"
  (same whitepaper). Write p99 stays 12; the callout says why.
- **#4 "without central lock servers", "fragile central timestamp lock servers"** → "one
  central clock" / "no central timestamp server". A lock server is not what TrueTime
  replaces. `commit-wait 2ε` (ε never defined) → "stamp, then wait".
- **#3 "across three or more zones"** → three. Docs: "Spanner maintains three read-write
  replicas, each within a different Google Cloud zone in that region."
- **#7 panel "AUTO_INCREMENT / timestamps always hit the max key edge".** In Spanner
  `AUTO_INCREMENT` and `SERIAL` "are DDL aliases to IDENTITY columns", which are
  bit-reversed, and "Spanner doesn't support a way to generate monotonic values" (docs
  `primary-key-default-value`). The hot-spot comes from a counter or timestamp the
  application supplies; panel and #8 callout say so.
- **#8 "eliminate cross-split joins"** → "normally stays in one split". Docs
  `schema-and-data-model`: locality holds while the parent row and its child rows stay
  below the split size limit. The panel now shows the rule the text left out: the child
  key starts with the parent key (`PRIMARY KEY (OrderId, ItemId)`).
- **#9 "supports full Postgres extensions"** → "PostgreSQL with extensions"; and the
  reason to stay is now stated from the Spanner side. Docs `postgresql-interface`:
  "extensions, user-defined data types, user-defined stored procedures, and other
  features aren't supported"; "a subset of the PostgreSQL SQL dialect".
- **#9 "under 10 TB" presented as a boundary** → "this course's rule of thumb, not a
  limit: Cloud SQL stores up to 64 TB" (docs `sql/docs/postgres/quotas`, dedicated-core
  instances). "costs far less" → "usually cheaper" (no price verified, see section 6).
- **#1 `wUs` drawn as a failed link (`style: 'fail'`, "140 ms / fail") and #1, #6, #7
  drawn with `denied` / `fail` packets on paths that succeed** (slow writes, quorum
  votes, hot-split inserts). Now `http` requests with an `ack`; slow paths are amber and
  slower. `denied` and `fail` are gone from the legend: nothing fails in this lesson.
- **#1 "zero region DR"**, "write lock", "WAL limits", "140 ms WAN!" on the primary:
  replaced by what the step shows (one writer, an ocean away, region down stops writes).
  The text now ties 140 ms to the 90 ms Iowa–Belgium round trip of `regions-zones`.
- **#2 Write p99 140 → 12 read as if Spanner had removed the distance.** The instance in
  step 2 is regional in Belgium. The callout now says the 12 ms is the EU checkout's and
  that Iowa and Tokyo are as far away as before. The checkout box is `EU Checkout` in
  every step (it was `Global Checkout`).
- **Quiz Q2** said the instance moves "from `europe-west1`"; the configuration name is
  `regional-europe-west1` (gcloud help: `--config=regional-us-east1`). Its right answer
  ("quorums must cross distant regions") had the same error as step 6.

Checked and left: `spanner.googleapis.com`, `roles/spanner.databaseUser` (ground truth);
splits are contiguous key ranges, split by size and load; majority quorum; leader per
Paxos group; TrueTime "within a few milliseconds"; multi-split transactions (two-phase
commit); UUIDv4 and bit-reversed sequence as the recommended keys (docs `schema-design`);
`INTERLEAVE IN PARENT`; foreign keys and secondary indexes exist; the `next` callout
names lesson 20 as in `subject.js`; the Bigtable pointer in #7 names the earlier lesson.

## 2. Learnability edits

- Metrics. `Consistency` went `single primary → ACID splits → Paxos quorum → external
  ACID → lock-free reads → external ACID → right-sized`; most of those are not
  consistency levels. Now `single primary → ACID across splits → external`. `Split load`
  (`read local`, `multi-region`, `matched tier`) is `Writes land on`: `1 primary`,
  `3 splits`, `1 split`. `Write scope` is where a write is agreed: `1 region`, `3 zones`,
  `nam-eur-asia1`, `3 US regions`, `by workload`.
- #5 shows Write p99 as a dash on purpose: the step asks the reader to predict it and #6
  gives the number. `changes` says "not shown yet".
- Terms defined at first use: ACID (#2; never defined earlier in the course), Paxos,
  quorum, leader (#3), commit wait (#4), read-only replica, stale read (#5), witness (#6),
  UUIDv4, bit-reversed sequence (#8). p99 is glossed in #1. RPO (defined in lesson 31)
  removed from #3 and #9 panels.
- #2 no longer labels splits `Paxos group 1` before Paxos is introduced.
- #3 votes came back as `commit` packets labelled "TrueTime commit" one step before
  TrueTime; they are `ack` now. Legend: `commit` is "commit timestamp" (only #4 uses it).
- #7 gives the reason the story is back on a regional instance.
- Bodies kept to 61–77 words so that no callout is clipped at 1440×900 (my first drafts of
  #2, #4, #5, #6 and #8 were clipped and were cut back). No sentence over 25 words.
- Steps 9 and 10 share one `fitScene()` helper instead of two copies.
- Node ids: the EU checkout is `chk` in every step, and the leader and zone keep their ids
  from #5 to #6, so they slide instead of being replaced.
- Recap rewritten to match and shortened: the quiz header shows at 1440×900.

## 3. Quiz changes

Five questions, answers at 1, 2, 0, 2, 1; option lengths 69/75/71, 73/72/70, 72/71/69,
72/71/72, 71/72/70.

- Q1 was recall with two joke options (TrueTime "translates MySQL dialects"). Now a
  scenario; distractors are one exact shared clock and a central timestamp server.
- Q2 corrected (section 1); distractors are commit-locally-replicate-later and the
  one-voter-per-continent picture the lesson itself used to draw.
- Q3: joke options (1,000 rows per minute, Paxos disabled for integer keys) → new nodes
  are read-only, one leader per table.
- Q4 is new, for interleaving (goal 5).
- Q5 (was Q4): "always cheaper and faster" and "turn off transactions" → Spanner as the
  only synchronous option, and a 1 TB Cloud SQL limit.

## 4. Verification

- `npm run validate -- gcp/cloud-spanner`: 0 errors, 0 warnings.
- `npm run content -- gcp/cloud-spanner --all`: 0 likely mistakes, 0 to review. No
  `checks.ignore` entries.
- `npm run facts -- gcp`: 0 names not in the ground truth.
- `node -e`: 90 + 25 = 115; 3 of 5 and 2 of 3 are majorities; body word counts and
  sentence lengths as above; kinds used = legend.
- Screenshots of all 10 steps at 1440×900 (twice) and steps 6 and 8 at 390×844, written
  outside the repo (`--out`), read; nothing left in `shots/`.

## 5. Experiments

None run. The lab's Spanner emulator (`content/gcp/lab/docker-compose.yml`) needs Docker,
and the Docker daemon was not running; I did not start it. Worth doing there:
`CREATE TABLE OrderItems (...) PRIMARY KEY (OrderId, ItemId), INTERLEAVE IN PARENT Orders`
and a `bit_reversed_positive` sequence.

## 6. Open doubts

- **All latencies are illustrative** (12, 140, 115, 180 ms). Only the 90 ms Iowa–Belgium
  round trip comes from elsewhere in the course; the 25 ms for a quorum between US
  regions is my assumption. The docs only say "a small increase".
- **Cost.** "Usually cheaper" on Cloud SQL is not backed by a price. Spanner can be
  bought in 100 processing-unit steps (docs `compute-capacity`), so a small instance is
  not expensive in itself; other lessons give "$2,800 vs $420" (`when-not-gcp`).
- **10 TB** is the course's own figure. The nearest real number is that one Spanner node
  holds 10 TiB (docs `compute-capacity`); Cloud SQL's limit is 64 TB.
- **Step 8 teaches two things** (spread keys, interleaving). Splitting it would make 11
  steps; left as written.
- **Going back to regional in #7** is a story device. The better answer for a shop that
  writes from Belgium and wants region survival is `eur3` (named in the #6 callout).
- **Product name.** The docs now say "Spanner"; gcloud 499 and the lesson title say
  "Cloud Spanner". Left, because the title is fixed in `subject.js`.
- **`IDENTITY`** needs `default_sequence_kind` set (or an explicit
  `BIT_REVERSED_POSITIVE`) and `bit_reversed_positive` is the only sequence kind the page
  names; I did not find a sentence saying no other kind exists.
- **Step 9 metrics** barely move (only Write scope → `by workload`); the step compares
  two products rather than changing the instance.

## 7. Outside my files (not changed)

- `content/gcp/lessons/design-web-platform.js` line 293 (`nam-eur-asia1 quorum`) and
  `multi-region-dr.js` (Active-Active with EU and US Cloud Run on multi-region Spanner):
  with `nam-eur-asia1`, EU writes travel to the leader in Iowa. Either say so or name a
  configuration that fits; nothing there is false as worded, but "active-active" suggests
  local writes on both sides.
- `content/gcp/pages/cheatsheet.js` line 162 calls multi-region Spanner "Continent-wide";
  `nam-eur-asia1` spans three continents for reads and one for votes. Line 80 repeats
  "For < 10 TB ... costs far less and runs standard Postgres".
- `content/gcp/facts/gcp-reference.json`: consider adding what this lesson now leans on:
  the replica layout of `nam-eur-asia1` and `eur3`, "regional = 3 read-write replicas in
  3 zones", witness = votes without a full copy, stale-read guidance 15 s, Cloud SQL
  storage limit 64 TB.
- `notes/gcp/plan.md` line 69 lists this lesson's metrics as "Write region, Consistency,
  Split load"; they are Write scope, Consistency, Write p99, Writes land on.
- `design-web-platform.js` line 278 wraps `Cloud Spanner` in `<span class="term">` again;
  it is defined here first.

## Second pass (2026-12-03)

Rechecked the first-pass fixes against current docs (`docs.cloud.google.com/spanner/...`, fetched this date), `gcloud 499.0.0` help (read-only), and `content/gcp/facts/gcp-reference.json`. They still hold. No scene rewrite.

### Still true

- `nam-eur-asia1` (instance-configurations, three-continents table): default leader Iowa `us-central1` L, 2 read-write; Oklahoma `us-central2` 2 read-write; witness South Carolina `us-east1`; read-only Belgium `europe-west1` 2 and Taiwan `asia-east1` 2. Resource location `global`. A write quorum is one replica from the default leader region plus any two of the other four voting replicas (3 of 5), so a second US region must answer. Losing the leader region fails over to the other read-write region.
- `eur3`: default leader Belgium, Netherlands 2 read-write, witness Finland. Resource location `eu`. Callout left as written.
- Regional: exactly three read-write replicas, one per zone; quorum 2 of 3 (replication page).
- Witness: votes, no full copy, not eligible to be leader, does not serve reads (replication table).
- One node (1000 PU) allots 10 TiB. Under 1000 PU, 1024.0 GiB per 100 PU. Capacity changes are in 100 PU steps (`compute-capacity`). The lesson still does not state the node allotment.
- Cloud SQL: instances with at least one unshared vCPU store up to 64 TB (`sql/docs/postgres/instance-settings`). Regional HA replicates writes to both zones’ disks before commit (`sql/docs/postgres/high-availability`).
- PostgreSQL interface: “extensions, user-defined data types, user-defined stored procedures, and other features aren’t supported”; “a subset of the PostgreSQL SQL dialect”.
- Reads page: “15 seconds is a reasonable staleness value”. Strong reads on a non-leader replica ask the leader for the timestamp. Read-only transactions are lock-free (life-of-reads-and-writes).
- TrueTime whitepaper: “within a few milliseconds”; commit wait “typically overlaps” the Paxos round. Interleave: child rows are usually in the same split as the parent, while they stay under the split size (`schema-and-data-model`). `gcloud spanner instances create` help still says “Cloud Spanner” and shows `--config=regional-us-east1`. `instance-configs describe` help names `nam-eur-asia1`.
- `node -e`: `90 + 25 = 115`; 2 of 3 and 3 of 5 are majorities. No em dashes. Bodies 58–79 words. No sentence over 25 words.

### Fixed this pass

- **#9 “usually cheaper” dropped.** No price was checked. Left “simpler on Cloud SQL or AlloyDB”. Processing units in 100 PU steps are why a small Spanner instance is not assumed expensive; that fact is not added to the lesson.
- **#6 “an illustrative 115 ms” → “In this example write p99 rises from 12 ms to 115 ms.”** 115 is 90 (the course’s Iowa–Belgium round trip) plus an assumed quorum wait between US regions. The docs only say “a small increase”. Not a measured RTT.
- **#5 and #6 “the leader” → “the default leader”.** The configurations page marks Iowa `L` (default leader region) and says the leader region can be changed. The picture is still that default.
- **#2 names the product once as Spanner (Cloud Spanner).** Current docs titles say “Spanner”. The lesson title stays “Cloud Spanner”, matching `subject.js` and gcloud 499.
- **#3 quorum.** “That majority is the quorum.” did not define the term by itself. Now: a write counts once a majority, the quorum, has stored it. Same sentence defines Paxos.
- **#8 interleaved table.** The glossary sentence only named `INTERLEAVE IN PARENT`. It now says the rows sit right after the order, normally in one split.
- **Quiz Q2 why.** “Spanner never commits locally and copies later” was too broad: non-witness replicas, including read-only ones, log the write in the background (replication page). Now: it does not commit in Belgium and copy to the other continents afterwards. Voting replicas unchanged (Iowa, Oklahoma, South Carolina).

### Left on purpose

- **IDENTITY callout.** Explicit `IDENTITY (BIT_REVERSED_POSITIVE)` does not need `default_sequence_kind`. `SERIAL` and `AUTO_INCREMENT` do, and the primary-key page sets that option to `bit_reversed_positive`. The PostgreSQL DDL page says that kind is the only valid one; the lesson does not say “only”. Generated keys are bit-reversed, so the callout stays.
- **About 10 TB** stays a labeled rule of thumb, not the 10 TiB-per-node allotment, and not Cloud SQL’s 64 TB cap.
- **Step 8 still teaches spread keys and interleaving.** Not split into an 11th step.
- **`stale read`** is defined in the step 5 callout, so the glossary (body only) does not list it. Moving it into the body would lengthen a step sized so the callout fits.
- **12, 140, and 180 ms** stay illustrative. Step 1 already says “in this example” for 140.
- **Multi-region and dual-region need Enterprise Plus.** Not added; the story does not claim every edition can select `nam-eur-asia1`.
- **Leader-aware routing** can shorten the path for a client outside the leader region, but the write is still processed at the leader. No new latency number.
- **TrueTime “GPS + atomic clocks”.** The whitepaper prose names atomic clocks. The OSDI paper linked from the TrueTime page also describes GPS receivers on time masters. Left.

### Outside these files (not edited)

- `design-web-platform.js` and `multi-region-dr.js` now say `nam-eur-asia1` voters sit in North America and EU writes cross the Atlantic (or to Iowa). They still call the serving pattern Active-Active, but they do not treat EU writes as local.
- `content/gcp/pages/cheatsheet.js` still says multi-region Spanner is “Continent-wide” and, for under 10 TB, that Cloud SQL or AlloyDB “costs far less”.

### Verification

- `npm run validate -- gcp/cloud-spanner`: 0 errors, 0 warnings.
- `npm run content -- gcp/cloud-spanner`: 0 likely mistakes, 0 to review. No `checks.ignore`.
- `npm run facts -- gcp`: 0 names missing.
- Screenshots of steps 2, 3, 4, 5, 6, 8, 9 at 1440×900 and step 6 at 390×844, read, then deleted from `/tmp`. Nothing written under `shots/`.

