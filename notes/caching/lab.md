# Caching Lab Log & Ground Truth Measurements

Reproduced on 2026-12-12 using `content/caching/lab/docker-compose.yml`, `content/caching/facts/dump-facts.mjs`, and `content/caching/lab/run-experiments.mjs`.

## Container Versions & Defaults (`caching-2026.json`)

- **Valkey `9.2.2`** (`valkey/valkey:9`):
  - `maxmemory`: `0`, `maxmemory-policy`: `noeviction`, `maxmemory-samples`: `5`, `hz`: `10`, `io-threads`: `1`, `activedefrag`: `no`, `tracking-table-max-keys`: `1000000`, `hash-max-listpack-entries`: `512`, `hash-max-listpack-value`: `64`, `cluster-node-timeout`: `15000`, `replica-read-only`: `yes`, `repl-compression`: `no`, `rdbcompression`: `yes`.
  - Valkey 9-specific defaults/commands verified: `forkless-infrastructure-enabled: no`, `forkless-policy: require-fork`, `hotkeys-sampling-percentage: 1`, `hotkeys-top-k: 0`, `hotkeys-window-seconds: 1`, `HOTKEYS GET/RESET`, `ACL SETROLE/GETROLE/DELROLE/ROLES`, `CLUSTER MIGRATESLOTS`, `PHSET/PHGET/PHPATHSCAN`.
- **Redis `8.12.2`** (`redis:8`):
  - Built-in modules verified via `MODULE LIST`: `search` (81201), `vectorset` (1), `timeseries` (81200), `bf` (81200), `ReJSON` (81200).
  - Eviction policies verified: supports `allkeys-lrm` / `volatile-lrm` (`CONFIG SET maxmemory-policy allkeys-lrm` → `OK`), unlike Valkey 9.2.2.
  - Commands verified: `HOTKEYS START/STOP/GET/RESET`, `DELEX ... IFEQ`, `HEXPIRE`, `HTTL`, `VADD`, `VSIM`, `FT.HYBRID`, `BF.RESERVE`, `BF.ADD`, `BF.EXISTS`.
- **Memcached `1.6.46`** (`memcached:1.6-alpine`):
  - `maxbytes`: `67108864` (64 MiB with `-m 64`), `growth_factor`: `1.25`, `chunk_size`: `48`, `num_threads`: `4`, `item_size_max`: `1048576` (1 MiB), `hash_algorithm`: `murmur3`, `slab_reassign`: `yes`, `slab_automove`: `1`, `lru_segmented`: `yes`, `hot_lru_pct`: `20`, `warm_lru_pct`: `40`, `ext_item_size`: `512`, `ext_max_frag`: `0.80`, `proxy_enabled`: `no` (requires `--enable-proxy` compile flag).

## Full Run Output (`node content/caching/lab/run-experiments.mjs`)

```text
=== 1. LIVE CONTAINER EXPERIMENTS (Valkey 9.2.2, Redis 8.12.2, Memcached 1.6.46) ===
Valkey: HEXPIRE=1, HTTL(price/stock)=-1/60, DELEX(wrong)=0, DELEX(right)=1
Redis: HEXPIRE=1, HTTL(price/stock)=-1/60, DELEX(wrong)=0, DELEX(right)=1
Eviction policy allkeys-lrm: Redis=OK, Valkey=ERR CONFIG SET failed (possibly related to argument 'maxmemory-policy')...
Valkey maxmemory 2mb: noeviction refused 938/1200 writes; allkeys-lru accepted 300/300 (evicted_keys=301)
Valkey RESP3 (proto=3): TRACKING=OK, pushes received=[["invalidate",["lab:ac:prod:B"]],["invalidate",["lab:ac:prod:B"]],["invalidate",["lab:ac:prod:B"]]]
Redis RESP3 (proto=3): TRACKING=OK, pushes received=[["invalidate",["lab:ac:prod:B"]],["invalidate",["lab:ac:prod:B"]],["invalidate",["lab:ac:prod:B"]]]
Memcached meta: HD | VA 5 t60 h0 | 19.90 | HD | EN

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
