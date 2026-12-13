# Caching Lab Log & Ground Truth Measurements

Reproduced on 2026-12-13 using `content/caching/lab/docker-compose.yml`, `content/caching/facts/dump-facts.mjs`, and `content/caching/lab/run-experiments.mjs`.

## Container Versions & Defaults (`caching-2026.json`, 588 entries)

- **Valkey `9.2.2`** (`valkey/valkey:9`):
  - `maxmemory`: `0`, `maxmemory-policy`: `noeviction`, `maxmemory-samples`: `5`, `hz`: `10`, `io-threads`: `1`, `activedefrag`: `no`, `tracking-table-max-keys`: `1000000`, `hash-max-listpack-entries`: `512`, `hash-max-listpack-value`: `64`, `cluster-node-timeout`: `15000`, `replica-read-only`: `yes`, `repl-compression`: `no`, `rdbcompression`: `yes`.
  - Valkey 9-specific defaults/commands verified: `forkless-infrastructure-enabled: no`, `forkless-policy: require-fork`, `hotkeys-sampling-percentage: 1`, `hotkeys-top-k: 0`, `hotkeys-window-seconds: 1`, `HOTKEYS GET/RESET`, `ACL SETROLE/GETROLE/DELROLE/ROLES`, `CLUSTER MIGRATESLOTS`, `PHSET/PHGET/PHPATHSCAN`.
- **Redis `8.12.2`** (`redis:8`):
  - Built-in modules verified via `MODULE LIST`: `search` (81201), `vectorset` (1), `timeseries` (81200), `bf` (81200), `ReJSON` (81200).
  - Eviction policies verified: supports `allkeys-lrm` / `volatile-lrm` (`CONFIG SET maxmemory-policy allkeys-lrm` → `OK`), unlike Valkey 9.2.2.
  - Commands verified: `HOTKEYS START/STOP/GET/RESET`, `DELEX ... IFEQ`, `HEXPIRE`, `HTTL`, `VADD`, `VSIM`, `FT.HYBRID`, `BF.RESERVE`, `BF.ADD`, `BF.EXISTS`.
- **Dragonfly `v2.2.0`** (`docker.dragonflydb.io/dragonflydb/dragonfly:latest`, `dragonfly_version: df-v2.2.0`, `redis_version: 7.4.0`, `multiplexing_api: iouring`):
  - Startup flags verified via `--helpfull`: `cache_mode: false` (`INFO memory` reports `cache_mode: store`, `maxmemory_policy: noeviction` by default; `CONFIG SET maxmemory-policy` is rejected), `proactor_threads: 0`, `tiered_prefix: (empty)`, `memcached_port: 0`, `cluster_mode: (empty)`, `snapshot_cron: (empty)`.
  - Runtime config defaults (`CONFIG GET *`): `tiered_min_value_size: 64`, `tiered_offload_threshold: 0.5`, `tiered_min_ttl_to_offload_ms: 5000`, `rss_oom_deny_ratio: 1.25`, `replica_partial_sync: true`, `pipeline_squash: 1`, `table_growth_margin: 0.15`, `max_segment_to_consider: 4`, `tracking_table_max_keys: -1`, `enable_heartbeat_eviction: true`, `enable_heartbeat_rss_eviction: true`.
  - Commands verified (`COMMAND`, 328 entries): supports `HEXPIRE`, `HTTL`, `DELEX`, `JSON.SET`, `FT.SEARCH`, `FT.HYBRID`, `BF.RESERVE`, `BF.ADD`, `BF.EXISTS`, `SADDEX`, `HSETEX`, `CLIENT TRACKING ON` / `OPTIN`; rejects `CLIENT TRACKING ... BCAST` (`ERR syntax error`); `VADD`, `VSIM`, and `HOTKEYS` absent. Dual protocol verified: Memcached port (`11211`) writes readable over RESP (`6379`). Dash table overhead measured across `50,000` 16 B + 20 B `EX 60` string keys: `74.8 B/key` (`table_used_memory=34.3 B`, `object_used_memory=40.0 B`).
- **Memcached `1.6.46`** (`memcached:1.6-alpine`):
  - `maxbytes`: `67108864` (64 MiB with `-m 64`), `growth_factor`: `1.25`, `chunk_size`: `48`, `num_threads`: `4`, `item_size_max`: `1048576` (1 MiB), `hash_algorithm`: `murmur3`, `slab_reassign`: `yes`, `slab_automove`: `1`, `lru_segmented`: `yes`, `hot_lru_pct`: `20`, `warm_lru_pct`: `40`, `ext_item_size`: `512`, `ext_max_frag`: `0.80`, `proxy_enabled`: `no` (requires `--enable-proxy` compile flag).

## Full Run Output (`node content/caching/lab/run-experiments.mjs`)

```text
=== 1. LIVE CONTAINER EXPERIMENTS (Valkey 9.2.2, Redis 8.12.2, Dragonfly v2.2.0, Memcached 1.6.46) ===
Valkey: HEXPIRE=1, HTTL(price/stock)=-1/60, DELEX(wrong)=0, DELEX(right)=1
Redis: HEXPIRE=1, HTTL(price/stock)=-1/60, DELEX(wrong)=0, DELEX(right)=1
Dragonfly: HEXPIRE=1, HTTL(price/stock)=-1/61, DELEX(wrong)=0, DELEX(right)=1
Eviction policy allkeys-lrm: Redis=OK, Valkey=ERR CONFIG SET failed (possibly related to argument 'maxmemory-policy') ...
Dragonfly default mode=store/noeviction; CONFIG SET maxmemory-policy -> ERR Unknown option or number of arguments for CONFIG SET - 'maxmemory-policy'
Valkey maxmemory 2mb: noeviction refused 957/1200 writes; allkeys-lru accepted 300/300 (evicted_keys=301)
Valkey RESP3 (proto=3): TRACKING BCAST=OK, pushes received=[["invalidate",["lab:ac:prod:B"]],["invalidate",["lab:ac:prod:B"]],["invalidate",["lab:ac:prod:B"]]]
Redis RESP3 (proto=3): TRACKING BCAST=OK, pushes received=[["invalidate",["lab:ac:prod:B"]],["invalidate",["lab:ac:prod:B"]],["invalidate",["lab:ac:prod:B"]]]
Dragonfly RESP3 (proto=3): TRACKING ON=OK, pushes=[["invalidate",["lab:ac:prod:B"]]], BCAST=ERR syntax error
Memcached meta: HD | VA 5 t60 h0 | 19.90 | HD | EN
Dragonfly Memcached+RESP shared keyspace: MC=HD | VA 5 t60 | 24.90 -> RESP GET="24.90"
Dragonfly Dash table (50k 16B+20B EX60 keys): 74.8 B/key (table=34.3 B, object=40.0 B)

=== 2. EVICTION ALGORITHM TRACE SIMULATION (200k reqs: 85% Zipf + 15% cold scan bursts) ===
Capacity=500: LRU=54.3% (hitListMoves=108502) | LFU=62.4% | W-TinyLFU=61.3% | S3-FIFO=61.0% (hitListMoves=0) | SIEVE=61.0% (hitListMoves=0)
Capacity=1000: LRU=59.7% (hitListMoves=119319) | LFU=67.1% | W-TinyLFU=66.4% | S3-FIFO=66.1% (hitListMoves=0) | SIEVE=66.1% (hitListMoves=0)
Phase-shift (cap=250): LRU=73.8% | LFU=77.9% | W-TinyLFU=79.1% | S3-FIFO=77.8% | SIEVE=78.8%

=== 3. MISS RATIO CURVE (MRC) & CACHE CLIFF SIMULATION ===
Cap=1500 | LRU hit=0.1% (miss=99.9%) | S3-FIFO hit=0.1%
Cap=1900 | LRU hit=0.2% (miss=99.8%) | S3-FIFO hit=0.1%
Cap=2000 | LRU hit=83.4% (miss=16.6%) | S3-FIFO hit=75.9%
Cap=2100 | LRU hit=83.4% (miss=16.6%) | S3-FIFO hit=81.8%
Cap=2500 | LRU hit=90.7% (miss=9.3%) | S3-FIFO hit=89.2%
Cap=4000 | LRU hit=92.1% (miss=7.9%) | S3-FIFO hit=90.2%

=== 4. BLOOM FILTER vs PENETRATION SIMULATION ===
Real SKUs=10000, bits=100000 (12.21 KiB), hashes=7, falseNegatives=0, botProbes=100000, falsePositives=825 (0.83% reach DB)
```
