# caching/multi-region-caching: writer’s notes

10 steps (`level: 'advanced'`, `minutes: 10`): single `us-east` cluster serving US (4 ms) and EU (140 ms WAN) → anti-pattern of `eu-west` app servers calling `us-east` Valkey synchronously (still 140 ms RTT) → regional read-aside (`eu-west` Valkey + async Postgres `Read Replica`, 5 ms local hits, 45% US load) → Admin price update in `us-east` leaving `eu-west` Valkey stale for 60 s TTL (`60,000 ms`) → async cross-region `Invalidation bus` fanning out `DEL` metadata keys (`~100 B`) to `eu-west` and `ap-south` in `~200 ms` (`80×` less WAN bandwidth than pushing 8 KB payloads) → cold-region failover trap (`eu-west` down, 100% EU dumped on cold `us-east`, hit rate `95% → 75%`, DB misses `250 → 2,500 q/s`, `105%` load) → shadow hot-key warming (`top 500` EU keys pre-warmed, `95%` hit holds, `105% → 90%`) → graded traffic shifting (`10% → 25% → 50%` split across `us-east` & `ap-south`, `90% → 68%` load) → recovery + monotonic `min_ver = 43` floor against lagging replicas and cross-region RYOW session version tokens → recap (`next` callout to `Content-Addressed & Immutable Artifact Caching`).

World: `US Shoppers` & `EU Shoppers` (`users`, `orange`), `US Region` (`slate` zone) & `EU Region` (`blue` zone) containing regional `Product page` (`service`, `blue`), `Valkey` (`layers`, `teal`), `Primary DB` / `Read Replica` (`db`, `violet`), `Admin` (`gear`, `amber`), `AP Region` (`layers`, `teal`), `Invalidation bus` (`stream`, `pink`), and `info` diagnostic panel. Uses custom packet kinds `cdc` and `inval` from `content/caching/subject.js` and valid `engine/icons.js` glyphs only.

## Facts and how they were checked

- **Cross-region WAN vs regional read-aside latency:** Illustrative global storefront latency model (`4–5 ms` intra-region cache hit vs `140 ms` cross-Atlantic RTT), showing why local compute calling a remote cache still pays full WAN latency per lookup.
- **Invalidation bus vs full-value replication:** Standard Outbox/CDC key-invalidation fan-out pattern (analogous to Meta Memcache *McDipper* / *mcsqueak* invalidation streams and multi-region Redis/Valkey invalidation relays): shipping metadata keys (`~100 B`) rather than values (`8 KB`) avoids replicating cold tail writes across WAN links and reduces invalidation bandwidth by `80×`.
- **Replica lag + monotonic version guards / RYOW session tokens:** Extends `caching/cdc-invalidation` monotonic `min_ver` floors and writer session tokens (`Nishtala et al., NSDI 2013` / Postgres LSN propagation) across cross-region read replicas where invalidation (`~200 ms`) can outrace WAL replication (`~250 ms`).
- **Failover protection (shadow warming + graded shifting):** Standard multi-region resilience practice: pre-warming top hot keys (`~500` Zipf head keys) prevents cold-miss DB storms, while staged DNS/Anycast weight shifting avoids overloading a single neighbor region.

## Numbers (`node -e` verified)

All traffic, payload, and latency figures are explicitly labeled illustrative:

- **Cross-Atlantic WAN read bandwidth (Steps 1–2, 6–8):** `5,000 req/s × 8 KB = 40,000 KB/s = 40 MB/s` (decimal MB).
- **Steady-state DB misses per region (Steps 3–5, 9–10):** `5,000 × (1 - 0.95) = 250 q/s`.
- **Metadata invalidations vs full values (Step 5):** `2,000 writes/s × 100 B = 0.2 MB/s` vs `2,000 × 8,000 B = 16 MB/s` (`80×` reduction); combined with `2 MB/s` WAL = `2.2 MB/s` (`tone: 'none'` on Step 5 so intentional `+0.2 MB/s` bus overhead does not flash red).
- **Cold-region failover miss surge (Step 6):** `10,000 req/s × (1 - 0.75) = 2,500 q/s` (`10×` steady-state single-region DB load, `5×` warm global misses of `500 q/s`), saturating `usLoad` at `105%`.
- **Graded 50/50 failover (Step 8):** `5,000 + 2,500 = 7,500 req/s` on `us-east` → `45% × 1.5 = 67.5 ≈ 68%` `usLoad`.
- **Steady-state total WAN (Steps 9–10):** `2 MB/s` WAL + `0.2 MB/s` invalidations + `2 MB/s` shadow hot-key warming = `4.2 MB/s`.

## Checks & visual inspection

- `npm run validate -- caching/multi-region-caching`: `0 errors · 0 warnings`.
- `npm run content -- caching/multi-region-caching --all`: `0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore` needed).
- `npm run facts -- caching`: `599 mentions of known names · 0 names not in caching/facts/caching-2026.json`.
- Inspected all 10 desktop PNGs (`1280×800`) and mobile PNGs (`390×844` on steps 6, 8, and 9): raised `usCache` (`y: 118 → 110`) and lowered `invalBus` (`y: 232 → 248`) with `busToUs` `labelAt: 0.34` so `'DEL A'` / `'v43'` clears `usCache` tags; moved `walRepl` `labelAt: 0.72` clear of `busToAp`; moved `dbToBus` `labelAt: 0.80` clear of `usCache` tags; widened `euDb` (`w: 146`) and `invalBus` (`w: 176`) for crisp text padding. Deleted all `shots/caching--multi-region-caching--*.png` files afterwards.
