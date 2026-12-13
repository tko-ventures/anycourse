# Review: caching/when-not-to-cache

Reviewed independently against `docs/REVIEW.md`, `docs/GROUND-TRUTH.md`, `docs/AUTHORING.md`, PostgreSQL documentation (`transaction-iso.html` and resource configuration), `content/caching/facts/caching-2026.json`, `content/caching/subject.js`, `notes/caching/plan.md`, and `notes/caching/lab.md`.

## Factual & Terminology Fixes

- **#4 (Glossary truncation & ACID definition):** `Checkout now runs an <span class="term">ACID transaction</span> directly against Postgres, using row locking (<code>SELECT ... FOR UPDATE</code>)...` → split so `<span class="term">ACID transaction</span>` is explicitly defined as `(atomic, consistent, isolated, durable work)` and `SELECT ... FOR UPDATE` sits in the next paragraph. Previously `engine/digest.js` truncated the Glossary sentence at `SELECT ...` (due to `. ` inside `...`).
- **#4 (Row-lock serialization accuracy):** `serializes concurrent buyers at commit time` → `serializes buyers on the row lock` (PostgreSQL Transaction Isolation docs: under default `READ COMMITTED`, concurrent `UPDATE ... WHERE stock >= 1` statements acquire the row lock, wait for commit/rollback, and re-evaluate `WHERE` against the committed tuple via EvalPlanQual; `SELECT ... FOR UPDATE` locks and returns the updated version under `READ COMMITTED`, while `REPEATABLE READ` / `SERIALIZABLE` abort concurrent updates with serialization error `40001`).
- **#7 & Quiz Q4 (`shared_buffers` scope & first-use rule):** `<span class="term">shared_buffers</span>` → `<code>shared_buffers</code>` (buffer pool / `shared_buffers` was already introduced in Lesson 18 `caching/db-internals-query-caching`, and Step 7 did not define what `shared_buffers` is); aligned Quiz Q4 wording from `A 15 GiB indexed profile table` to `A 15 GiB working set sits in RAM on a 64 GiB Postgres instance` so working set + index fit cleanly within `16 GiB` `shared_buffers` (`25%` of `64 GiB` RAM) + OS page cache.
- **#2 (`uniform access` precision):** `every token is read roughly once and never repeated` → `reads spread evenly across a vast keyspace with almost no repeats` (uniform access is equal request probability across keys; a huge keyspace causes negligible reuse).
- **#5 (`write churn` definition):** Added inline glossary definition `(invalidating keys before reuse)` while keeping sentences under 20 words.
- **#3 (`strict invariant` grammar):** `rules like` → `a rule like` to agree with singular `a strict invariant`.

## Verified Defaults & Standards

- **PostgreSQL `shared_buffers`:** Official PostgreSQL documentation defaults `shared_buffers` to `128MB` (`BLCKSZ = 8 KiB`) and recommends `25%` of system RAM (`16 GiB` on a `64 GiB` dedicated server) alongside the OS page cache, comfortably holding a `15 GiB` working set.
- **PostgreSQL concurrency control (`READ COMMITTED` vs `SELECT ... FOR UPDATE` vs `SERIALIZABLE`):** Verified against PostgreSQL Transaction Isolation documentation.
- **`No-Vary-Search`:** Verified in `content/caching/facts/caching-2026.json` (`httpbis / Chromium`: controls which URL query parameters/order affect HTTP cache keys).
- **Final lesson check:** Confirmed `caching/when-not-to-cache` is Lesson 30 of 30 (Module 09, Lesson 3 of 3) in `content/caching/subject.js`, Step 10 (`Recap`) has NO `next` callout, and closes with an `insight` callout summarizing all 9 modules / 30 lessons.

## Diagram, Learnability & Quiz Edits

- **Diagram (`pgBuf` label vs packet collision):** In Steps 1–10 desktop screenshots, the animated `meta` diamond on vertical `pgBuf` sat directly on top of the centered `RAM page` / `15 GiB fit` pill (`RAM◆age`, `15 G◆B fit`). Lowered `sharedBuf` (`y: 312 → 344`), expanded `dbZone` (`y: 224, h: 268 → y: 237, h: 294`), and set `labelAt: 0.78` on `pgBuf` so the packet and label stay cleanly separated across every step.
- **`changes` fidelity:** Updated Step 3 (`Admin shifts to Buyer 1 committing stock = 0 directly to Postgres`), Step 4 (`− Buyer 1 write link removed as Checkout serializes writes`), Step 6 (`− Writers 500 w/s telemetry link stopped`), and Step 9 (`~ App routes Checkout / PK directly to Postgres`).
- **Quiz Q1 & Q2:** Replaced weak Q1 distractor (`Postgres drops those lookups from shared_buffers to match Valkey`) with a realistic misconception (`Valkey forwards misses internally so average latency matches 1.2 ms`), and updated Q2 `why` to explain why shrinking TTL to `1 s` or switching to `read-through` still leaves a race window for buyers `40 ms` apart. Option lengths remain balanced (`[67,64,65,67]`, `[63,63,66,64]`, `[63,69,67,66]`, `[63,65,60,67]`; answers at `1, 2, 0, 3`).

## Calculations & Verification

- **Arithmetic (`node -e`):**
  - Step 2 & Quiz Q1: `0.97 × 1.2 = 1.164 ms`; `0.8 + 0.97 × 1.2 = 0.03 × 0.8 + 0.97 × (0.8 + 1.2) = 1.964 ms` (`+0.764 ms ≈ +0.76 ms` slower than `1.2 ms` direct DB).
  - Step 5 & Quiz Q3: `500 writes/s ÷ 100 reads/s = 5:1` write churn (`5%` hit + `95%` miss = `100%`).
  - Step 6: `6%` hit + `94%` miss = `100%`.
  - Step 7 & Quiz Q4: `0.25 × 64 GiB = 16 GiB` `shared_buffers` (`15 GiB ≤ 16 GiB`).
  - Step word counts (`node -e`): Steps 1–9 are `60–77` words (max sentence `18–24` words); Step 10 recap is `101` words (max sentence `24` words); `summary` is `107` chars.
- `npm run validate -- caching/when-not-to-cache`: `0 errors · 0 warnings`.
- `npm run content -- caching/when-not-to-cache --all`: `0 likely mistakes (!) · 0 to review (·)`.
- `npm run facts -- caching`: `848 mentions of known names · 0 names not in caching/facts/caching-2026.json`.
- **Visual inspection:** Inspected desktop PNGs (`1,3,5,7,8,9,10`) and phone PNGs (`6,8` at `390x844`) after edits — confirmed `pgBuf` labels and packets are cleanly separated, zero overlaps or clipped text, and deleted all `shots/caching--when-not-to-cache--*.png` files afterwards.

## Open Doubts

- None.
