# Review: `caching/multi-region-caching`

**Status:** Approved with minor factual/learnability fixes applied (`0 errors`, `0 warnings`, `0 !`, `0 ·`).

## 1. Factual & Arithmetic Checks

Verified all illustrative numbers via `node -e`:
- `5,000 req/s × 8 KB = 40,000 KB/s = 40 MB/s` (decimal MB, Steps 1–2, 6–8).
- `5,000 × (1 − 0.95) = 250 q/s` steady-state misses per region (Steps 3–5, 9–10).
- `2,000 writes/s × 8,000 B = 16 MB/s` vs `2,000 × 100 B = 0.2 MB/s` (`80×` reduction); `2 + 0.2 = 2.2 MB/s` (Step 5); `+ 2 MB/s` shadow warming = `4.2 MB/s` (Steps 9–10).
- Cold failover (`10,000 req/s`, combined `0.5 × 0.95 + 0.5 × 0.55 = 75%` hit rate → `2,500 q/s` misses, `usLoad = 105%`, `180 ms` latency with DB queuing) vs shadow warming (`95%` hit → `500 q/s`, `usLoad = 90%`, `140 ms`).
- 50/50 graded failover (`5,000 + 2,500 = 7,500 req/s` on `us-east`): `45% × 1.5 = 67.5% ≈ 68%` `usLoad` (`375 q/s` misses, `load: 0.2`).
- Monotonic floor `min_ver = 43` rejects `v42 < 43` from lagging replica.

Fixes applied:
- `#1`: `'across two oceans'` → `'across the Atlantic'` (`title`), matching Step 1 (`us-east` + EU shoppers; `ap-south` appears in Step 5).
- `#4`: `'~150 ms later'` → `'~250 ms later'` (`body`), matching Step 9 and Quiz Q4 (`250 ms` WAL lag vs `200 ms` invalidation).
- `#6`: Added explicit DB-queuing cause for `180 ms` EU latency (`140 ms` pure WAN in Steps 1–2 and 7).

## 2. Learnability & Glossary Edits

- `#3, #5, #6, #7, #9`: Rewrote the sentences containing `<span class="term">` (`regional cache`, `read replica`, `invalidation bus`, `cold-region failover`, `shadow hot-key warming`, `session version token`) so each extracted Glossary sentence is self-contained.
- `#9`: Spelled out `read-your-own-write (RYOW)` in the body to match `short: 'Lag & RYOW'`, `euApp` tag `'min_ver=43 RYOW'`, and `info` title `'Lag & RYOW tokens'` (kept `read-your-own-write` untagged because `caching/cdc-invalidation` already defines it).
- `#10`: Verified exact `next` callout title `'Content-Addressed & Immutable Artifact Caching'` matches `content/caching/subject.js`.

## 3. Quiz Changes

- `Q3`: `'sized for 90% normal traffic'` → `'running at 45% load'` (`usLoad` is `45%` in Steps 3–5; `90%` is `2×` warm load), and replaced distractor `'DNS health checks keep routing writes back to the dead EU read replica'` (which conflicted with `'DNS shifts 100%'`) with `'US Product page retries failed calls to the dead EU replica for 60 s'`.
- `Q4`: `'Reject writes older than v43 and let min_ver tokens skip stale copies'` → `'Reject cache fills under v43 and let session tokens skip stale copies'`.
- Option lengths balanced (`Q1 [63,69,69,66]`, `Q2 [64,70,67,65]`, `Q3 [68,68,66,70]`, `Q4 [69,70,69,69]`), answers distributed (`1, 3, 0, 2`).

## 4. Verification & Open Doubts

- `npm run validate -- caching/multi-region-caching` → `0 errors · 0 warnings`
- `npm run content -- caching/multi-region-caching --all` → `0 likely mistakes (!) · 0 to review (·)`
- `npm run facts -- caching` → `600 mentions of known names · 0 names not in caching/facts/caching-2026.json`
- Inspected desktop PNGs (`1,3,4,5,6,7,8,9,10`) and mobile PNG (`6 --size 390x844`); deleted all `shots/caching--multi-region-caching--*.png` files.
- Open doubt: None on correctness. Step 8 (`Graded shift`) scrolls its `WHAT CHANGED` list below the fold at `1440×900` due to the callout box (standard `.card__scroll` behavior shared with other callout-heavy steps).
