# caching/modern-cache-engines: writer’s notes

Module 03, Lesson 3 of 4 (`level: 'intermediate'`, 11 steps, `minutes: 11`).

Cast (from shared world in `notes/caching/plan.md`, using only valid `engine/icons.js` glyphs):
- `Shoppers` (`users`, `orange`) and `Product page` (`service`, `blue`, `40 app servers`) middle-left.
- `Admin` (`gear`, `amber`, `ops & licensing`) top-left.
- `Cache · 64-core host` (`zone`, `teal`) top-right, showing two internal worker/engine boxes (`layers`/`broker`/`search`/`split`/`shield`/`disk`) plus a 6-slot `keyspace` / `shard` `log` (`A`–`F`).
- `Database` (`db`, `violet`, `10,000 SKUs`) middle-right.
- Diagnostic `panel` bottom-center (`w: 390`).

Arc:
1. `setup`: Single event loop on a 64-core host serving `80 k ops/s` illustrative baseline at `0.4 ms` p99 (`1 / 64` active cores, 63 idle).
2. `problem`: Sale demand rises to `180 k ops/s`; core 0 saturates at `~100 k ops/s` illustrative ceiling while 63 cores idle (`1 / 64` saturated, `14 ms` p99).
3. `tradeoff`: Enabling `io-threads 4` (default `1` in Valkey 9.2.2 and Redis 8.12.2) + client pipelining offloads socket reads, writes, and parsing (`1 + 3 I/O`), raising illustrative single-shard capacity to `130 k ops/s` (`6.5 ms` p99), while command execution stays single-threaded.
4. `problem`: 2024 license split — Redis shifted from BSD-3 to dual source-available licenses (`RSALv2` / `SSPLv1`), freezing the BSD-3 branch at 7.2 and triggering ecosystem divergence.
5. `solution`: **Valkey 9.2.2** (Linux Foundation, `BSD-3`): permissive open-source drop-in RESP fork adding forkless snapshot support (`forkless-policy`, default `require-fork`), B+Tree sorted sets, Path Hash (`PHSET` / `PHPATHSCAN`), `ACL SETROLE`, `CLUSTER MIGRATESLOTS`, and `HOTKEYS GET`. Single-shard execution still runs on one main thread (`1 + 3 I/O`, `130 k ops/s` illustrative) and scales out via cluster shards.
6. `technique`: **Redis 8.12.2** (tri-licensed `AGPLv3 / RSALv2 / SSPLv1`): merges `ReJSON`, `search` (`FT.HYBRID`), `bf` (`BF.ADD`), and `timeseries` into core, adds native Vector Sets (`VADD` / `VSIM`), `HOTKEYS START`, `allkeys-lrm` / `volatile-lrm` eviction, and rewritten `io-threads` (command execution stays 1 main thread per shard).
7. `solution`: **Memcached 1.6.46** (`BSD-3`): true multi-threaded worker pool (`num_threads` defaults to `4`), clearing `180 k ops/s` at `0.4 ms` p99 (`4 / 64` cores). Adds pipelined `meta` protocol (`mg` / `ms` / `md`), `extstore` SSD tiering (`ext_item_size` `512`), and optional compiled-in Lua proxy (`--enable-proxy`, `proxy_enabled` defaults to `no`).
8. `solution`: **Dragonfly** (`BSL 1.1`): shared-nothing per-core sharded threads owning isolated **Dash tables** with fibers and forkless shard-local snapshots (`64 / 64` cores, `180 k ops/s`, `0.4 ms` p99), trading Redis Cluster/module parity for vertical single-node scale.
9. `solution`: **Microsoft Garnet** (`MIT`): C#/.NET RESP engine on **Tsavorite** with lock-free epoch-based protection and unified RAM + SSD tiering (`64 / 64` cores, `180 k ops/s`, `0.4 ms` p99), trading Redis Stack module parity.
10. `tradeoff`: Side-by-side comparison table & decision matrix contrasting ecosystem/module parity (Valkey 9, Redis 8) against single-node multi-core scaling (Memcached 1.6, Dragonfly, Garnet) and licensing.
11. `recap`: 5 takeaways + `next` callout to `Replication, Failover, Forkless Sync & NVMe Tiering`.

## Facts and Numbers Checked

- **Ground truth (`content/caching/facts/caching-2026.json` & `notes/caching/lab.md`):**
  - Valkey `9.2.2` & Redis `8.12.2`: `io-threads` default `1`.
  - Valkey `9.2.2`: `forkless-policy` default `require-fork`, `forkless-infrastructure-enabled` default `no`; `PHSET`, `PHPATHSCAN` (`Valkey 9.2.2 only`); `ACL SETROLE`, `CLUSTER MIGRATESLOTS`, `HOTKEYS` (`GET/RESET` in Valkey 9.2).
  - Redis `8.12.2`: `MODULE LIST` includes `search`, `vectorset`, `timeseries`, `bf`, `ReJSON`; `VADD`, `VSIM`, `FT.HYBRID`, `BF.ADD` (`Redis 8.12.2 only`); `allkeys-lrm` / `volatile-lrm` accepted by `CONFIG SET maxmemory-policy` on Redis `8.12.2`, rejected (`ERR`) on Valkey `9.2.2`; `HOTKEYS` (`START/STOP/GET` in Redis 8).
  - Memcached `1.6.46`: `num_threads` default `4`, `ext_item_size` default `512`, `proxy_enabled` default `no` (`--enable-proxy` compile flag), `meta` commands `mg`, `ms`, `md`.
  - `npm run facts -- caching`: `233 mentions of known names · 0 names not in caching/facts/caching-2026.json`.
- **Primary architecture & licensing specs verified:**
  - Valkey 9.2: Linux Foundation, `BSD-3-Clause`, B+Tree (`fbtree`) sorted sets, Path Hash (`PH*`), forkless snapshots.
  - Redis 8: tri-licensed `AGPLv3 / RSALv2 / SSPLv1`; rewritten concurrent `io-threads` reading/parsing/writing sockets while main thread executes commands sequentially.
  - Dragonfly: `BSL 1.1` (Business Source License 1.1), shared-nothing per-core threads, Dash tables, fiber concurrency, forkless shard-local snapshots.
  - Microsoft Garnet: `MIT` license, .NET/C# RESP server over Tsavorite storage engine with epoch-based protection and RAM + SSD tiering.
- **Illustrative capacity numbers (explicitly labeled as illustrative, no unverified benchmark ratios):**
  - Shop workload model: `80 k ops/s` baseline demand, `180 k ops/s` flash-sale demand, `~100 k ops/s` illustrative 1-core loop ceiling (`14 ms` p99 when saturated), `~130 k ops/s` with `io-threads 4` (`6.5 ms` p99), `180 k ops/s` served cleanly at `0.4 ms` p99 on multi-threaded / shared-nothing engines.
- **Readability & quiz balance (`node -e`):**
  - `summary`: `106` chars (`≤ 110`); `short` labels: `5–12` chars (`≤ 13`); `0` em dashes; `0` invalid icons.
  - Step body word counts: `29–83` words across all 11 steps.
  - Quiz answers: `[1, 0, 3, 2]`, option lengths `62–81` chars (`max/min ≤ 1.14×` per question).

## Checks & Deliberate Ignores

- `checks: { ignore: ['long-text@step 10'] }`: Step 10 contains a compact 5-row comparison `<table>` whose cells lack trailing periods, which `long-text` joins into one synthetic sentence.
- `npm run validate -- caching/modern-cache-engines` → `11 steps · 0 errors · 0 warnings`.
- `npm run content -- caching/modern-cache-engines --all` → `0 likely mistakes (!) · 0 to review (·)`.
- `npm run facts -- caching` → `233 mentions of known names · 0 names not in caching/facts/caching-2026.json`.
- Inspected all 11 desktop screenshots + mobile (`390x844`) Step 6 & Step 10 screenshots via `read_file`; tightened copy on Steps 2, 4, 7 so `WHAT CHANGED` lines fit above the nav bar, condensed Step 10 table to 3 columns so all 5 engines appear cleanly, shortened `short` labels (`Licenses`, `MC 1.6`) to prevent timeline ellipsis truncation, shifted `toDb` `labelAt` to `0.38` clear of packets, and aligned `panel` (`x=415, w=390`). Deleted all `shots/caching--modern-cache-engines--*.png` files afterward.

## Doubts

- Rewritten `io-threads` in Redis 8 improves I/O-bound pipelined throughput significantly over Redis 6/7, though exact speedups vary heavily by command mix and payload size; rather than citing unverified hardware benchmarks, Step 6 keeps the same `130 k ops/s` illustrative cap on CPU-serial single-shard commands while highlighting the rewritten I/O pipeline.
