# caching/negative-caching-filters: writer's notes

Module 01, Lesson 4 of 4 (`level: 'beginner'`, 10 steps, `minutes: 10`).

Cast (from shared world in `notes/caching/plan.md`):
- `Shoppers` (`users`, `orange`, `200 req/s`) and `Bot traffic` (`alert`, `red`) on the left.
- `Product page` (`service`, `blue`) in the middle.
- `Cache` (`zone`, `teal`) with `entries` (`log`, `slots: 7`) top-right.
- `Bloom filter` (`filter`, `orange`) bottom-center (introduced step 6).
- `Database` (`db`, `violet`, `10,000 SKUs`) middle-right.
- Diagnostic `panel` bottom-center/right explaining each mechanism.

Arc:
1. `setup`: Normal cache-aside reads (`200 req/s`, 95% hit → `10 q/s` DB, `10 MiB` cache).
2. `problem`: Botnet penetration probes (`10,000 fake SKUs/s` → `10,010 q/s` DB overload).
3. `insight`: Why cache-aside only caches hits (empty DB query stores nothing).
4. `solution`: Negative caching (`NOT_FOUND` `∅` sentinel with `15 s` TTL) absorbs `300` retired SKUs (`300 / 15 = 20 q/s` + `10 q/s` = `30 q/s` DB).
5. `tradeoff`: Unique random IDs (`10,000/s`) miss first (`10,010 q/s`), bloat cache (`150,000` sentinels ≈ `+28.6 MiB` → `39 MiB`), evict real keys, and hide newly added SKUs for up to `15 s`.
6. `solution`: In-front Bloom filter (`100,000` bits, `k = 7` hashes) rejects `0`-bit misses before touching cache/DB (`10 MiB`, `93 q/s` DB, `0.83%` false positives).
7. `technique`: Lab simulation results (`0` false negatives vs `825 / 100,000 = 0.83%` false positives passing safely to DB).
8. `tradeoff`: Standard Bloom filters cannot delete cleanly without risking false negatives on colliding bits; fixes are periodic rebuilds, Counting Bloom filters (~4× RAM), or Cuckoo filters.
9. `insight`: Combining the in-front Bloom filter with a `15 s` negative TTL in cache stops repeated false-positive replays while capping sentinel memory (`≤ 1,245` keys ≈ `0.24 MiB`).
10. `recap`: 6 takeaways + `next` callout to `Beyond LRU: W-TinyLFU, S3-FIFO, SIEVE & LRM`.

## Facts and Numbers Checked

- **Ground truth (`content/caching/facts/caching-2026.json`, Redis `8.12.2`):**
  - Built-in `bf` module (`81200`) verified in `notes/caching/lab.md`; commands `BF.RESERVE`, `BF.ADD`, `BF.EXISTS` verified (`npm run facts -- caching`: `84 mentions of known names · 0 names not in caching/facts/caching-2026.json`).
  - `BF.RESERVE key error_rate capacity`, `BF.ADD key item`, `BF.EXISTS key item` syntax verified against RedisBloom documentation.
- **Measured Bloom simulation (`node content/caching/lab/run-experiments.mjs --sim-only`):**
  - `Real SKUs=10000, bits=100000 (12.21 KiB), hashes=7, falseNegatives=0, botProbes=100000, falsePositives=825 (0.83% reach DB)`
- **Recomputed arithmetic (`node -e`):**
  - Normal DB misses: `200 * 0.05 = 10 q/s`.
  - Step 4 repeated 300 retired SKUs with `15 s` TTL: `300 / 15 = 20 q/s` + `10 q/s` = `30 q/s`.
  - Step 5 illustrative random-ID bloat: `10,000 * 15 = 150,000` sentinel keys; `150000 * 200 / 1048576 = 28.61 MiB` (`10 + 29 = 39 MiB`).
  - Step 6–7 Bloom bit array: `100000 / 8 / 1024 = 12.21 KiB`; theoretical FP `(1 - exp(-7 * 10000 / 100000))^7 = 0.82%`, measured `825 / 100000 = 0.83%`; `10000 * 0.00825 = 82.5 ≈ 83` false positives/s + `10` normal misses = `93 q/s`.
  - Step 5 vs Step 6 memory ratio: `(150000 * 200) / (100000 / 8) = 2400×`.
  - Step 9 max concurrent false-positive negative keys: `83 * 15 = 1245` keys; `1245 * 200 / 1048576 = 0.24 MiB`.
  - `summary` length: `106` chars (`≤ 110`).

## Checks & Visual Inspection

- `npm run validate -- caching/negative-caching-filters` → `10 steps · 0 errors · 0 warnings`.
- `npm run content -- caching/negative-caching-filters --all` → `0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore` rules needed).
- `npm run facts -- caching` → `0 names not in caching/facts/caching-2026.json`.
- Inspected PNG screenshots for steps 1–10 at desktop size and step 6 at `390x844` mobile size (`shots/` PNGs deleted after inspection). Trimmed step 5 body/callout and step 10 recap bullets after the first screenshot pass so step 5's `WATCH OUT` callout and step 10's 6 takeaways fit cleanly above the navigation buttons without clipping.

## Doubts

- Illustrative ~200 B per sentinel key in Step 5 approximates key string + dict entry + `robj` + expire-table + allocator overhead in Redis/Valkey; labeled clearly as illustrative in Step 5's callout.
- In Step 9, `Database load` stays `93 q/s` because fresh unique random probes still cause `83` first-time false positives/s; the text and panel explain that adding the `15 s` negative sentinel absorbs *repeated* probes on any discovered colliding key (`10,000 → < 1 q/s`).
