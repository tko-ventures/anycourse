# caching/consistent-hashing: review

Reviewer: independent 2026+ review against `docs/REVIEW.md`, `docs/GROUND-TRUTH.md`, `docs/AUTHORING.md`, `content/caching/facts/caching-2026.json`, `notes/caching/lab.md`, and `content/caching/subject.js` (following the initial 2026-12-05 review).

## Checks after final edit

- `npm run validate -- caching/consistent-hashing`: `1 lessons checked, 11 steps · 0 errors · 0 warnings`
- `npm run content -- caching/consistent-hashing --all`: `1 lesson · 0 likely mistakes (!) · 0 to review (·)`
- `npm run facts -- caching`: `270 mentions of known names · 0 names not in caching/facts/caching-2026.json`
- Screenshots inspected (`read_file`) and deleted from `shots/`: desktop Steps `1–11` (post-edit `5, 10, 11`) and phone `--size 390x844` (`5, 10`, and sequential `9, 10`). Step 10 `slots` panel (`w: 300`, 5 lines, max 32 chars / 240 px, `y: 5.5..134.5`) renders without wrapping, clipping, or touching `Cache 0` (`y: 155+`); on sequential `9 → 10` phone transition it centres cleanly in frame.

## Facts & 2026+ updates verified

- **Step 10 & Recap (Valkey & Redis Cluster hash slots):**
  - `16384` fixed hash slots, `HASH_SLOT = CRC16(key) mod 16384`, primary ownership, and `-MOVED <slot> <ip>` redirects match the Valkey Cluster and Redis Cluster specifications (`valkey.io`, `redis.io`) and `subject.js` `claims` (`cluster-hash-slots`).
  - `CLUSTER MIGRATESLOTS` (Valkey 9.0+ Atomic Slot Migration) verified in `content/caching/facts/caching-2026.json` (`desc: "atomic slot migration in Valkey 9.0+"`), `notes/caching/lab.md` (live Valkey `9.2.2`), and Valkey 9.0 docs (`valkey.io`): streams whole slot ranges asynchronously with incremental updates and atomic ownership flip, avoiding key-by-key `MIGRATE` overhead and large/hot-key stalls. (Note: Redis 8.4+ separately introduced `CLUSTER MIGRATION`; `consistent-hashing.js` accurately scopes `CLUSTER MIGRATESLOTS` to Valkey 9.0+.)
- **Step 10 (`memcached` & Ketama):**
  - `memcached` servers remain unaware of one another by default (`proxy_enabled: no` in `caching-2026.json`); client libraries select the server. `libmemcached` uses `MEMCACHED_POINTS_PER_SERVER` (`100`) or `MEMCACHED_POINTS_PER_SERVER_KETAMA` (`160`), matching `"100 or 160 points per server, depending on its settings"`. Ketama (Last.fm, 2007) verified.
- **Step 11 (`next` callout):** Matches `content/caching/subject.js` verbatim: `Stampedes & Hot Keys` (next lesson in Module 03).
- **Cross-references & World:** Step 1 `600 req/s`, `95%` hits → `30 q/s`, and Step 4 `400` DB limit match `why-cache.js`; icons and tones match `notes/caching/plan.md`.

## Arithmetic & simulations recomputed

- Re-ran `node notes/caching/lab/consistent-hashing-sim.mjs`:
  - `mod 3 -> mod 4`: `75.2%`; `mod 4 -> mod 3`: `75.2%`; `mod 10 -> mod 11`: `90.8%` (Quiz Q1).
  - Ring, 1 pt/server (200 layouts): add 4th mean `23.9%` (median `18.2%`, `0.1%–78.2%`); busiest/least of 4: `52.8% / 6.2%`; lost server's keys biggest single receiver: `100.0%`.
  - Ring, 10 pts/server: busiest/least `33.5% / 17.5%`.
  - Ring, 160 pts/server: add 4th mean `25.1%`; busiest/least `27.1% / 22.9%`; lost server's keys biggest receiver: `39.5%`.
- Recomputed via `node -e`:
  - `HASH mod 16`: `{ A: 15, B: 4, C: 10, D: 2, E: 6, F: 9, G: 8, H: 12 }`.
  - `mod 3`: `ABF / CEG / DH`; `mod 4`: `BGH / F / CDE / A` (`A, C, E, F, G, H` moved = 6 of 8).
  - `ring3`: `ABD / EFG / CH`; `ring4`: `ABD / F / CH / EG`; `ring4less2`: `ABCDH / F / EG`; `vnodes`: `DF / BG / EH / AC`; `vnodesLess2`: `DF / BEG / ACH`.
  - Illustrative hit/DB math: Step 1 `600 × 0.05 = 30`; Step 2 `600 × 0.20 = 120` (`4×` 30); Step 4 `95 × 0.25 = 23.75 → 24`, `600 × 0.76 = 456`; Step 6 `95 × 0.75 = 71.25 → 71`, `600 × 0.29 = 174`.

## Edits in this review

- `#5`: `"Below, a ring of 16 positions…"` → `"Here, a ring of 16 positions…"` (the ring sits at the top of the diagram—left of text on desktop, above text on phone—never below).
- `#10`: `"Valkey 9.0+ adds atomic slot migration (<code>CLUSTER MIGRATESLOTS</code>), streaming whole slots cleanly instead of stalling on large or hot keys key-by-key."` → `"Valkey 9.0+ adds atomic slot migration (<code>CLUSTER MIGRATESLOTS</code>). It streams whole slots cleanly instead of migrating key-by-key and stalling on large or hot keys."` (cleaner phrasing without `"keys key-by-key"` and two crisp sentences ≤ 17 w).

## Deliberate ignores & learnability / quiz

- `checks.ignore`: `continuity@step 3/5/7/9` (server `log` rows purposefully grow/shrink and reassign keys as the partitioning scheme changes) and `goal-step@goal 5` (word-overlap heuristic guesses step 1 because `"memcached"`/`"Valkey"`/`"Redis"` are absent from Step 10's title and `<span class="term">` spans, though Step 10 teaches the goal).
- Body word counts 60–109 words across all 11 steps; max sentence 25 words; all `<span class="term">` definitions (`hash function`, `miss storm`, `hash ring`, `consistent hashing`, `virtual node`, `Ketama`, `hash slots`) defined at first use.
- Quiz: 4 understanding questions, balanced option lengths (`[37, 42, 37]`, `[40, 37, 44]`, `[46, 43, 41]`, `[32, 42, 46]`), varied answers (`1, 0, 2, 1`), accurate `why` explanations.

## Open doubts

- Step 8 resets `hit` to `95%` right after switching to virtual nodes (as a fresh warm layout rather than counting the scheme change itself as a migration); left as is.
- Step 10 keeps the Step 9 `lostScene` servers/metrics (`3` servers, `Cache 2` down, `71%` hit) underneath the `Valkey & Redis Cluster: hash slots` panel so only the top rule panel swaps in; clear as an architectural contrast, though readers shouldn't read the 8-key rows below as literal 16,384-slot shards.
- On `390×844` phone view, jumping directly from a far step (e.g. Step 5 → Step 10) widens `changedSpan` to the server rows and partially shifts the `slots` panel right; sequential navigation (`Step 9 → Step 10`) pans cleanly onto `slots`.
