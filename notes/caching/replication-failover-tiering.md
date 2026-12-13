# caching/replication-failover-tiering: writer's notes

11 steps (`level: 'intermediate'`, `minutes: 11`): single primary → cold crash miss storm → async replica (`replica-read-only: yes`) → automatic failover (`cluster-node-timeout: 15000` ms) → partition split-brain & lost tail writes → copy-on-write `fork()` OOM spike → Valkey 9.2 forkless snapshots & Zstd streaming → 1 TiB pure-DRAM cost wall → NVMe tiering (Memcached `extstore` & Garnet `Tsavorite`) → NVMe tail latency & `ext_max_frag` compaction tradeoff → recap (`next` callout to `Multi-Tier L1 + L2 (HybridCache, Caffeine & Moka)`).

World: `Shoppers` (`users`, orange), `Admin` (`gear`, amber), `Product page` (`service`, blue), `Shard 1` / `8 shards` zone (`teal`) containing `Primary` and `Replica` (`broker`, teal), `NVMe flash` (`disk`, teal), `Database` (`db`, violet), and `info` diagnostic panel.

## Facts and how they were checked

All Valkey/Redis/Memcached defaults cross-checked against `content/caching/facts/caching-2026.json` (`notes/caching/lab.md`), plus direct live probes on `valkey/valkey:9` (`9.2.2`) and `memcached:1.6-alpine` (`1.6.46`):

- **Valkey 9.2.2 live container checks (`docker run --rm valkey/valkey:9 ...`):**
  - `cluster-node-timeout`: `15000` ms default.
  - `replica-read-only`: `yes` default.
  - `repl-diskless-sync`: `yes` default.
  - `min-replicas-to-write`: `0` default (confirmed in `caching-2026.json`).
  - `forkless-infrastructure-enabled`: `no` default; immutable at runtime (`ERR CONFIG SET failed ... - can't set immutable config`), must be passed at startup (`--forkless-infrastructure-enabled yes` / `valkey.conf`), allocating ~4 bytes per key (Valkey 9.2 docs).
  - `forkless-policy`: `require-fork` default; `CONFIG SET forkless-policy bad` reported valid values `require-fork, prefer-forkless`. With `--forkless-infrastructure-enabled yes` and `CONFIG SET forkless-policy prefer-forkless`, `BGSAVE` recorded `rdb_last_bgsave_type:forkless` in `INFO persistence`.
  - `repl-compression`: `no` default; `CONFIG SET repl-compression bad` reported valid values `no, yes, lz4, zstd`; `CONFIG SET repl-compression zstd` returned `OK`.
  - `rdbcompression`: `yes` default; `CONFIG SET rdbcompression bad` reported valid values `no, yes, lzf, lz4, zstd`; `CONFIG SET rdbcompression zstd` returned `OK`.
- **Memcached 1.6.46 live container check (`docker run --rm memcached:1.6-alpine memcached -h`):**
  - `ext_item_size`: default `512` bytes (`store items larger than this`).
  - `ext_max_frag`: default `0.80` (`only defrag pages if they are less full than this pct-wise`).
- **Garnet Tsavorite:** Hybrid log storage engine (forked from FASTER) spanning DRAM and SSD/NVMe tiers with lock-free epoch protection (`notes/caching/plan.md`, Microsoft Garnet docs).

## Numbers (`node -e` verified)

All cluster sizes, dollar prices, and latency figures are clearly marked illustrative:

- **Step 1 / 3:** Single 128 GiB shard on 192 GiB RAM host = `$1,200/mo`; Primary + Replica = 2 × `$1,200` = `$2,400/mo`.
- **Step 4 / 5:** `cluster-node-timeout` = `15000` ms (`15 s`) + `1 s` election/routing = `16 s` failover (vs `300 s` cold rebuild).
- **Step 6:** `128 GiB + 0.75 × 128 GiB = 128 + 96 = 224 GiB > 192 GiB` host RAM → OOM kill.
- **Step 7:** `250,000,000 keys × 4 B / 1024^3 = 0.93 GiB` (~1 GiB overhead, ~550 B average payload), keeping total RAM at `129 GiB`.
- **Step 8:** `8 shards × 128 GiB = 1,024 GiB` (`1 TiB`); `8 × $2,400 = $19,200/mo` across 16 RAM hosts. `160 GiB` hot (92% reads) + `864 GiB` cold tail (8% reads).
- **Step 9:** Tiered fleet keeps `160 GiB` hot values + `32 GiB` key indexes/buffers = `192 GiB` RAM (`-81.25%`) and spills `864 GiB` cold values to local NVMe across 16 smaller hosts at `$300/mo` = `$4,800/mo` (`-75%`).

## Checks & visual inspection

- `npm run validate -- caching/replication-failover-tiering`: `0 errors · 0 warnings`.
- `npm run content -- caching/replication-failover-tiering --all`: `0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore` needed).
- `npm run facts -- caching`: `270 mentions of known names · 0 names not in caching/facts/caching-2026.json`.
- Inspected all 11 desktop PNGs (`1280×800`) and phone PNGs (`390×844` on steps 6 and 9): moved `pNvme`/`rNvme` labels onto horizontal segments (`mid: 0.72, labelAt: 0.30`) so packets never cross label pills, shifted `repl` fail labels (`labelAt: 0.75`) clear of the red `✕` badge, widened gap between `Shard` and `info` to 17 px, and stabilized `Admin` so mobile `changedSpan` on step 6 centers cleanly on the OOM shard.
