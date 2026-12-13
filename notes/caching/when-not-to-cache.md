# caching/when-not-to-cache: writer's notes

10 steps (`level: 'intermediate'`, `minutes: 10`, final lesson 30 of 30): blanket cache-aside mandate on skewed catalog `A–D` (`94%` hit, `2` ops layers) → Case 1 uniform one-time UUID tokens (`3%` hit, `+0.8 ms` extra hop, `1.964 ms` avg vs `1.2 ms` direct) → Case 2 caching `stock:A = 1` / balances breaks strict invariants (`4` oversells) → direct Postgres ACID transactions (`SELECT ... FOR UPDATE`, `SERIALIZABLE`, atomic `WHERE stock >= 1`, `0` oversells, `1` ops layer) → Case 3 write-heavy telemetry (`500 writes/s` vs `100 reads/s`, `5:1` write churn, `5%` hit, `+0.8 ms` hop) → Case 4 unbounded personalized key cardinality (`6%` hit, eviction thrash) → Case 5 warm `15 GiB` working set in `64 GiB` Postgres `shared_buffers` + OS page cache answering indexed PK lookups in `0.4 ms` (`1` ops layer beats `0.8 ms` L2 hop) → 5-question caching gate removing unnecessary cache hops (`0 ms` extra hop, `0` oversells, `1` ops layer) → split-vs-skip playbook (`No-Vary-Search` / splitting static specs from ACID `stock`) → recap with course-closing `insight` callout (no `next` callout).

World: `Shoppers` (`users`, orange), `Product page` / `Session API` / `Checkout` / `Telemetry API` / `Filter API` / `Catalog PK API` (`service`, blue), `Admin` (`gear`, amber), `Cache` zone (`Valkey L2` `layers` + `cached keys` `log`, teal) in Steps 1–7 replaced by `5-question gate` (`filter`, amber) in Steps 8–10, `Database` zone (`Postgres` `db` + `shared_buffers` `layers`, violet), and `info` diagnostic panel.

## Facts and how they were checked

- **PostgreSQL `shared_buffers` & `BLCKSZ`:** Verified from PostgreSQL documentation and `notes/caching/db-internals-query-caching.md`: default block size is `8 KiB`, `shared_buffers` defaults to `128MB` and is typically tuned to ~`25%` of host RAM (`16 GiB` on a `64 GiB` host) alongside the OS page cache, easily holding a `15 GiB` working set in RAM.
- **PostgreSQL atomic decrements & locking:** Verified from PostgreSQL concurrency-control semantics (`READ COMMITTED` / `SERIALIZABLE` / `SELECT ... FOR UPDATE`): under `READ COMMITTED`, concurrent `UPDATE products SET stock = stock - 1 WHERE id = $1 AND stock >= 1` statements serialize on the row lock and re-evaluate `WHERE` against the newly committed row version, preventing negative stock / oversells.
- **Ground-truth names (`npm run facts -- caching`):** `No-Vary-Search` verified in `content/caching/facts/caching-2026.json` (`837` mentions of known names, `0` unknown across `caching`).

## Numbers (`node -e` verified)

All traffic, hit-rate, and latency figures are marked illustrative in Step 1:

- **Uniform-key latency penalty (Step 2 & Quiz 1):** `0.97 × 1.2 = 1.164 ms` DB fallback + `0.8 ms` Valkey hop (`0.03 × 0.8 + 0.97 × (0.8 + 1.2) = 1.964 ms` total average vs `1.2 ms` direct DB, adding `+0.764 ms ≈ +0.8 ms`).
- **Write-to-read ratio (Step 5 & Quiz 3):** `500 writes/s ÷ 100 reads/s = 5:1` write churn (`5%` hit + `95%` miss = `100%`).
- **Buffer pool headroom (Step 7):** `0.25 × 64 GiB = 16 GiB` `shared_buffers` (`15 GiB` hot working set fits in RAM).
- **Text & quiz balance (`node -e`):** `summary` = `107` chars (`≤ 110`); `short` labels = `5–11` chars (`≤ 13`); step 1–9 bodies = `59–77` words (`step 10` recap = `101` words); quiz option lengths `[67,64,65,64]`, `[63,63,66,64]`, `[63,69,67,66]`, `[63,65,60,67]` with answers at indices `1, 2, 0, 3`.

## Checks & visual inspection

- `npm run validate -- caching/when-not-to-cache`: `0 errors · 0 warnings` (verified no `next` callout on final lesson 30 of 30).
- `npm run content -- caching/when-not-to-cache --all`: `0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore` needed).
- `npm run facts -- caching`: `837 mentions of known names · 0 names not in caching/facts/caching-2026.json`.
- Visual inspection of all 10 desktop (`1280×800`) PNGs and phone (`390×844` on Step 6): widened box/zone widths (`shoppers: 124`, `app: 160`, `admin: 160`, `cacheZone: 214`, `cache: 192`, `dbZone: 204`, `pg/sharedBuf: 184`), shortened metric labels (`Added cache hop` → `Extra hop`, `Oversold orders` → `Oversells`) and timeline `short` labels (`Blanket rule` → `Default`, `Uniform keys` → `Uniform`, `ACID direct` → `ACID DB`, `Cardinality` → `Key bloat`, `Warm buffers` → `Warm RAM`) so HUD chips and pills fit cleanly on `390×844` mobile and `1280×800` desktop. Deleted all `shots/caching--when-not-to-cache--*.png` files afterwards.
