# The Caching Local Lab

Private local **Valkey 9.2.2**, **Redis 8.12.2**, and **Memcached 1.6.46** containers (`valkey/valkey:9`, `redis:8`, `memcached:1.6-alpine`) alongside deterministic Node 18+ trace simulations for eviction algorithms, Miss Ratio Curves, consistent hashing, and Bloom filter penetration defense.

```sh
docker compose -f content/caching/lab/docker-compose.yml up -d --wait
node content/caching/lab/run-experiments.mjs
```

Without Docker, run only the deterministic simulations:

```sh
node content/caching/lab/run-experiments.mjs --sim-only
node notes/caching/lab/consistent-hashing-sim.mjs
```

Ports bind strictly to loopback:
- Valkey 9.2.2 (`anycourse-cache-valkey`): `127.0.0.1:16379`
- Redis 8.12.2 (`anycourse-cache-redis`): `127.0.0.1:16380`
- Memcached 1.6.46 (`anycourse-cache-mc`): `127.0.0.1:16211`

Clean up when done:

```sh
docker compose -f content/caching/lab/docker-compose.yml down -v
```

## Ground Truth & Provenance

`content/caching/facts/caching-2026.json` (508 entries) backs `npm run facts -- caching` and `content/caching/pages/cheatsheet.js`. Rebuild it from the running containers:

```sh
node content/caching/facts/dump-facts.mjs
npm run facts -- caching
```

## Verified Observations

| Experiment | Observed Result |
| --- | --- |
| Hash-field TTL & conditional delete (Valkey 9.2.2 & Redis 8.12.2) | `HEXPIRE` sets field TTL independently (`HTTL` returned `-1` for `price`, `60` for `stock`); `DELEX ... IFEQ` returned `0` on mismatched token and `1` on matching token |
| `maxmemory-policy` `allkeys-lrm` | Accepted (`OK`) on Redis 8.12.2; rejected on Valkey 9.2.2 (`ERR ... must be one of volatile-lru, volatile-lfu, volatile-random, volatile-ttl, allkeys-lru, allkeys-lfu, allkeys-random, noeviction`) |
| `maxmemory 2mb` `noeviction` vs `allkeys-lru` (Valkey 9.2.2) | `noeviction` refused `938/1200` 2 KiB writes with OOM errors; switching to `allkeys-lru` accepted `300/300` writes (`evicted_keys=301`) |
| RESP3 `HELLO 3` + `CLIENT TRACKING ON BCAST PREFIX lab:ac:prod:` | Both Valkey 9.2.2 and Redis 8.12.2 pushed `["invalidate",["lab:ac:prod:B"]]` over the primary socket on `SET`/`DEL` from a second client |
| Memcached 1.6.46 Meta Protocol (`ms`/`mg`/`md`) | `ms ... T60` → `HD`, `mg ... v t h` → `VA 5 t60 h0` (`19.90`), `md` → `HD`, `mg ... v` → `EN` |
| Eviction trace (200k reqs: 85% Zipf + 15% cold scans) | Cap 500: `LRU 54.3%` (`108,502` hit list moves) vs `LFU 62.4%`, `W-TinyLFU 61.3%`, `S3-FIFO 61.0%` (`0` hit moves), `SIEVE 61.0%` (`0` hit moves); Cap 1000: `LRU 59.7%`, `LFU 67.1%`, `W-TinyLFU 66.4%`, `S3-FIFO 66.1%`, `SIEVE 66.1%`; Phase-shift Cap 250: `W-TinyLFU 79.1%`, `SIEVE 78.8%`, `LFU 77.9%`, `S3-FIFO 77.8%`, `LRU 73.8%` |
| Miss Ratio Curve & Cache Cliff | Cap 1500 (`0.1%`), 1900 (`0.2%`), 2000 (`83.4%` LRU / `75.9%` S3-FIFO), 2100 (`83.4%` / `81.8%`), 2500 (`90.7%` / `89.2%`), 4000 (`92.1%` / `90.2%`) |
| Bloom filter vs bot penetration (`10,000` SKUs, `12.21 KiB`, `k=7`) | `0` false negatives; `825/100,000` (`0.83%`) false positives reached DB |
