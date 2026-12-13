# caching/client-side-tracking: writer’s notes

10 steps (`level: 'intermediate'`, `minutes: 10`): blind 5 s L1 TTL → manual RESP2 Pub/Sub (extra socket + missed direct writers) → RESP3 `HELLO 3` (`proto=3`) + `CLIENT TRACKING ON` (same-socket `["invalidate", [key]]` push frames) → default tracking table (`tracking_total_keys`) → `tracking-table-max-keys` (`1000000`) RAM & random eviction churn → `CLIENT TRACKING ON BCAST PREFIX product:` (`0` tracked keys / `0 MiB`) → broadcast fan-out noise (`180 /s` including uncached keys) → silent TCP disconnect losing pushes (`3,000 ms` stale) → flush L1 on reconnect + `["invalidate", null]` handling + `NOLOOP` → recap (`next` callout to `Event-Driven Invalidation with CDC, Outbox & Leases`) + 4 scenario quiz questions.

World: `Shoppers` (`users`, orange), `Admin` (`gear`, amber), `App 1` & `App 2` (`blue` zones holding `Product page` `service` boxes and `L1` `log` rows), `Valkey / Redis L2` (`teal` zone holding `Cache engine` `broker` and `tracking` `log`), and top-right `info` diagnostic `panel`, using custom packet kind `inval` (`invalidation`).

## Facts and how they were checked

All defaults and behaviors verified against `content/caching/facts/caching-2026.json` (`notes/caching/lab.md`) plus live `valkey/valkey:9` (`9.2.2`) and `redis:8` (`8.12.2`) TCP/RESP3 socket probes:

- **RESP2 without `REDIRECT`:** Sending `CLIENT TRACKING ON` on a RESP2 connection returns `+OK`, yet raw wire inspection shows zero invalidation frames delivered when keys change (`["+OK\r\n", "$5\r\n24.90\r\n", "+PONG\r\n"]`).
- **RESP3 (`HELLO 3`):** Returns `proto=3` on both Valkey `9.2.2` and Redis `8.12.2`. Mutations (`SET`, `DEL`) push `>2\r\n$10\r\ninvalidate\r\n*1\r\n$<len>\r\n<key>\r\n` (`["invalidate", ["product:A"]]`) onto the same command socket; `FLUSHDB` pushes `>2\r\n$10\r\ninvalidate\r\n_\r\n` (`["invalidate", null]`).
- **Default tracking table & `tracking-table-max-keys`:** `CONFIG GET tracking-table-max-keys` returned `1000000` on both Valkey `9.2.2` and Redis `8.12.2`. Default mode tracks every read key (including missing keys) in `tracking_total_keys`, removes a key from the table after invalidating it until re-read, and when capped (tested with `tracking-table-max-keys = 3` across 5 `GET`s) evicts random older entries (`K3`, `K4` on Valkey; `K2`, `K3` on Redis) and pushes invalidations for those evicted keys.
- **`BCAST PREFIX`:** `CLIENT TRACKING ON BCAST PREFIX product:` keeps `tracking_total_keys: 0` (`tracking_total_prefixes: 1`) on a fresh server and pushes invalidations for every matching write (including keys the client never read, verified with `product:Z`), while ignoring non-matching prefixes (`other:1`).
- **`NOLOOP` & disconnect behavior:** `CLIENT TRACKING ON BCAST PREFIX product: NOLOOP` (`CLIENT TRACKINGINFO` → `flags: ["on", "bcast", "noloop"], redirect: 0, prefixes: ["product:"]`) suppressed self-write echoes while still delivering writes from other connections; in default mode, a self-write with `NOLOOP` also cleared the key from `tracking_total_keys`. Dropping and reconnecting the socket loses writes made while offline with zero replay upon reconnect.

## Numbers (`node -e` verified)

Traffic rates (`20` app servers, `94%`–`96%` L1 hit rate, `12/s`–`180/s` writes) and server tracking memory (`~160 B`/entry) are clearly marked illustrative:

- **Step 5:** `1,000,000 × 160 / (1024 * 1024) = 152.59 MiB` (~`153 MiB`).
- **Step 7:** `12 + 40 + 128 = 180` invalidations/s (`12` hot + `40` App 1 self-writes + `128` uncached `product:*` keys).
- **Step 9:** `180 - 40 = 140` invalidations/s after `NOLOOP` skips App 1’s self-writes.

## Checks & visual inspection

- `npm run validate -- caching/client-side-tracking`: `0 errors · 0 warnings`.
- `npm run content -- caching/client-side-tracking --all`: `0 likely mistakes (!) · 0 to review (·)`. (`checks.ignore: ['continuity@step 5']` only for the `tracking` log expanding from 2 to 4 entries `A,B,K3,K4` at `1,000,000` cap).
- `npm run facts -- caching`: `307 mentions of known names · 0 names not in caching/facts/caching-2026.json`.
- Inspected all 10 desktop PNGs (`1440×900`) and phone PNGs (`390×844` on steps 5 and 6): moved `r1`, `c1`, `c2` labels onto horizontal/corridor runs clear of nodes, `VALKEY / REDIS L2` zone border, and Step 8’s red `✕` badge; deleted all `shots/caching--client-side-tracking--*.png` files afterward.
