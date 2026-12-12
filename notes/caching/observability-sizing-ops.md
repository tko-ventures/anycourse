# caching/observability-sizing-ops: writer’s notes

Module 08, Lesson 2 of 3 (`level: 'intermediate'`, 10 steps, `minutes: 10`).

Cast (from shared world in `notes/caching/plan.md`, using only valid `engine/icons.js` glyphs):
- `Shoppers` (`users`, `orange`, `browsers`) and `Product page` (`service`, `blue`, `40 app servers`) lower-left.
- `Ops Monitor` (`chart`, `amber`, `INFO & CLI`) top-left.
- `Valkey / Redis` (`zone`, `teal`, `3 shards · 4M keys`) top-center-right in Steps 1–7, containing prefix `log` rows `img:*`, `product:*`, `checkout:*`.
- `Blue cluster` (`zone`, `teal`, `4 GiB · live`) and `Green cluster` (`zone`, `teal`, `0% warm` → `96% warm`) side-by-side in Steps 8–10.
- `Database` (`db`, `violet`, `products`) lower-right.
- Diagnostic `panel` bottom-center (`w: 340`).

Arc:
1. `setup` (`Dashboard`): Overall `INFO stats` reports `94%` global hit rate (`15,792` hits/s, `1,008` misses/s), yet Database load climbs past `70%`.
2. `problem` (`Masked miss`): Segmenting by prefix exposes `img:*` (`15,800/s` at `99%` → `158` misses/s) masking `checkout:*` (`1,000/s` at `15%` → `850` misses/s = `84.3%` of DB reads).
3. `technique` (`INFO stats`): `INFO stats` (`evicted_keys +420/s` vs `expired_keys +18/s`) and `INFO memory` (`mem_fragmentation_ratio 1.09`) isolate `maxmemory` pressure caused by oversized keys rather than short TTLs or jemalloc fragmentation.
4. `problem` (`KEYS * stall`): Running `KEYS product:*` on 4M keys blocks the shard’s single-threaded event loop for an illustrative `4,200 ms`, timing out all 40 app servers.
5. `solution` (`Use SCAN`): Cursor-based `SCAN 0 MATCH product:* COUNT 200` yields between tiny batches (`2 ms` pause); trimming bloated `product:*` JSON stops evictions (`checkout:*` `15% → 85%`, `globalHit` `94% → 98%`, DB `308 q/s`).
6. `problem` (`Blind spot`): A flash-sale hot key floods Shard 1 (`85 ms` pause); `redis-cli --hotkeys` fails because `maxmemory-policy` is `allkeys-lru` instead of `allkeys-lfu` / `volatile-lfu`.
7. `solution` (`HOTKEYS`): Valkey 9.2+ `HOTKEYS GET` / `HOTKEYS RESET` (raise `hotkeys-top-k` above default `0`; defaults `hotkeys-sampling-percentage: 1`, `hotkeys-window-seconds: 1`), Redis 8.6+ `HOTKEYS START` / `STOP` / `GET` (`CPU` & `NET`), and app-side Count-Min sketch + 1 s L1 copy isolate `prod:A` (`2 ms` pause).
8. `problem` (`Cold cutover`): Flipping DNS directly onto a fresh `8 GiB` Green cluster (`0%` warm) crashes `globalHit` and `apiHit` to `0%`, slamming Database with `16,800 q/s`.
9. `solution` (`Warming`): Shadow-replaying mirrored live reads, dual-writes, and `HOTKEYS GET` top-key prefill warm Green to `96%` while Blue serves live reads (`98%` hit rate), enabling gradual `10% → 50% → 100%` cutover.
10. `recap` (`Recap`): 5 takeaways + `next` callout to `Cache Avalanches, Circuit Breakers & Origin Protection` + 4 scenario quiz questions.

## Facts and Numbers Checked

- **Live container verification (`valkey/valkey:9` `9.2.2` and `redis:8` `8.12.2`, ephemeral private containers):**
  - Valkey `9.2.2` `CONFIG GET hotkeys-*`: `hotkeys-sampling-percentage: 1`, `hotkeys-top-k: 0`, `hotkeys-window-seconds: 1` (matches `content/caching/facts/caching-2026.json`).
  - Valkey `9.2.2` `HOTKEYS HELP` & live test (`CONFIG SET hotkeys-top-k 5`, `sleep 1.2`): `HOTKEYS GET` returns `key`, `db`, and estimated `qps` for the last completed window; `HOTKEYS RESET` clears stats.
  - Redis `8.12.2` `HOTKEYS HELP` & live test (`HOTKEYS START METRICS 2 CPU NET COUNT 5 SAMPLE 1`): `HOTKEYS GET` reports `by-cpu-time-us` and `by-net-bytes`; `HOTKEYS STOP` / `RESET` verified.
  - Legacy `redis-cli --hotkeys` / `valkey-cli --hotkeys` under `noeviction`: errors with `ERR An LFU maxmemory policy is not selected, access frequency not tracked`.
  - `INFO stats` (`keyspace_hits`, `keyspace_misses`, `expired_keys`, `evicted_keys`), `INFO memory` (`mem_fragmentation_ratio`), `SCAN 0 MATCH prod:* COUNT 2`, and `KEYS` verified in live containers and `caching-2026.json`.
- **Arithmetic recomputed (`node -e`):**
  - Step 1–2: `15,800 × 0.99 + 1,000 × 0.15 = 15,642 + 150 = 15,792` hits / `16,800` req/s = `94.00%`; `850 / 1,008 = 84.33%` of misses from `checkout:*`.
  - Step 3: `4.14 / 3.80 = 1.09` (`mem_fragmentation_ratio`).
  - Step 5: `15,800 × 0.99 + 1,000 × 0.85 = 15,642 + 850 = 16,492` hits / `16,800` req/s = `98.17%` (`98%`); misses = `158 + 150 = 308 q/s`.
- **Readability & quiz balance (`node -e`):**
  - `summary`: `109` chars (`≤ 110`); `short` labels: `5–12` chars (`≤ 13`); `0` em dashes; `0` invalid icons.
  - Step body word counts: `44–82` words (`17–24` max words per sentence).
  - Quiz answers: `[0, 3, 1, 2]`, option lengths `64–70` chars (`1.03×–1.08×`).

## Checks & Visual Inspection

- `npm run validate -- caching/observability-sizing-ops` → `10 steps · 0 errors · 0 warnings`.
- `npm run content -- caching/observability-sizing-ops --all` → `1 lesson · 0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore` needed).
- `npm run facts -- caching` → `743 mentions of known names · 0 names not in caching/facts/caching-2026.json`.
- Inspected desktop PNGs for all 10 steps (`1–10`, re-shooting `4, 5, 7, 9, 10` after fixes) plus mobile (`390x844`) Step 6 via `read_file`. Fixed `toOps` routing in Steps 9–10 (`ops` `y=58`, `fromSide: 'r', toSide: 't'` over `Blue cluster` cleanly), removed `prodLog` colliding mark in Step 6, shortened `short` labels (`INFO stats`, `Warming`) to avoid timeline truncation, and tightened copy so callouts and `WHAT CHANGED` lines fit above `Back/Next` at `1280×800`. Deleted all `shots/caching--observability-sizing-ops--*.png` files afterward.

## Doubts

- `4,200 ms` (`KEYS *`), `85 ms` (hot-key pause), `95,000 req/s` hot-key rate, `16,800 req/s` total traffic, and `96%` warm fill are illustrative scenario numbers tuned to demonstrate the mechanics clearly and are marked illustrative in Step 1 (`INFO stats · cluster total (illustrative)`).
