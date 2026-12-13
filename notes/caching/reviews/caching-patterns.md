# Review: caching/caching-patterns

Reviewer: independent review agent (2026-12-12).

## 1. Facts checked

- **Ground truth (`content/caching/facts/caching-2026.json`):**
  - `appendonly` (Step 7): `default: "no"`, `scope: "valkey-redis-config"`, `provenance: "live-valkey-9.2.2-redis-8.12.2"`.
  - `appendfsync` (Step 7): `default: "everysec"`, `scope: "valkey-redis-config"`, `provenance: "live-valkey-9.2.2-redis-8.12.2"`.
  - `GET`, `DEL` (Steps 1–4): `Valkey 9.2.2 & Redis 8.12.2`.
  - Note: `subject.js` `facts.pattern` does not currently match `appendonly` or `appendfsync`, so `npm run facts` does not inspect those two names automatically; both were verified directly in `content/caching/facts/caching-2026.json`.
- **Next lesson pointer (`content/caching/subject.js`):**
  - Step 10 `next` callout matches `negative-caching-filters` title verbatim (`Penetration, Negative Caching & Bloom Filters`, Lesson 4 of 4 in Module 01).
- **Numbers recomputed (`node -e`):**
  - Step 1 base DB reads: `600 × 0.05 = 30` ordinary misses + `200 ÷ 60 = 3.33` (~3 TTL reloads) = `33.33` (`33 q/s`).
  - Steps 2–5 write coalescing: `400 writes/s ÷ 40 SKUs = 10` updates/SKU/s → `1 s` flush coalesces to `40` DB writes/s (`10×` reduction; `400 > 300 q/s` DB ceiling).
  - Step 6 crash loss: `400 writes/s × 0.8 s = 320` lost acknowledged writes.
  - Step 8 refresh-ahead: `200 ÷ (60 - 12) = 200 ÷ 48 = 4.17` (~4 q/s) vs `200 ÷ 60 = 3.33` (~3 q/s) → `+0.83` (`~1 q/s` delta, `33 → 34 q/s` total DB reads).
  - Step 9 idle waste (fixed): `1,800 ÷ 60 = 30` wasted DB reads/s → `34 + 30 = 64 q/s`.

## 2. Fixes made

- **#step 9 & #quiz Q4 (math/logic fix):** `1,440` cooling items `÷ 48 = 30/s` → `1,800` cooling items over `60 s` (`1,800 ÷ 60 = 30/s`) (evidence: keys receiving one stray view before going idle do not cycle on the `48 s` hot-key refresh period; `1,800 ÷ 60 s = 30/s` matches `node -e` and the `60 s` TTL).
- **#step 3 & #step 4 (factual consistency):** Step 3 `staleReads` `race risk` → `high risk` and updated Step 3/4 `changes` (`high risk → none` in Step 4). Because Checkout and Admin still bypass Cache and send separate `DEL`s at 400 writes/s in Step 3, invalidation/race risk remains high until Step 4 routes writes through Cache.
- **#step 3 (diagram/text alignment):** `'Product page, Checkout, and Admin simply send GET to Cache'` → `'Read callers simply send GET to Cache'` (diagram only animates reads from `Product page`; `Checkout` and `Admin` send `DEL`).
- **#step 1 & #step 8 (arithmetic clarity):** Clarified Step 1 `33 reads/s` as `(30 misses plus ~3 TTL reloads)`, and Step 8 `+1 q/s` delta as shifting `200` hot keys from `60 s` (`~3 q/s`) to `48 s` (`~4 q/s`), matching the Step 8 panel (`200 hot keys / 48 s ≈ 4 q/s`).
- **#step 5, #step 7, #step 8 (glossary & term definitions):**
  - Defined `<span class="term">AOF</span> (append-only file)` in Step 7 before `appendonly no` / `appendfsync everysec`.
  - Rewrote single-sentence definitions around `<span class="term">write-behind</span>`, `<span class="term">dirty</span>` (Step 5), and `<span class="term">refresh-ahead</span>` (Step 8) so `engine/digest.js` extracts complete standalone definitions for the built-in Glossary.
- **#step 7 (`changes` completeness):** Added `'~ Write latency — → 2 ms'` and `'~ DB writes 0 → 40 q/s'` to `changes`.
- **#step 8 (HUD tone):** Set `dbWrites: { v: 40, tone: 'none' }` so jumping directly from Step 6 (`0 q/s`) to Step 8 (`40 q/s`) does not flash a false red chip.
- **Diagram (`qDb` & Step 6 `fail` links):** Changed `qDb` `toShift: 12` → `toShift: -15` so `qDb` runs horizontally level (`y = 210`) and places `'batch'` above the link line, clear of `batch` packets (observed colliding in initial Steps 5, 7–10 desktop and Step 5 mobile screenshots). Cleared labels on failed links (`pCache`, `cQueue`, `qDb`) in Step 6 so the `✕` markers at `0.55` are never obscured.

## 3. Quiz & checks

- Quiz answers (`1, 2, 0, 3`) verified balanced (`optLens` 66–76 chars); expanded Q3 `why` to address both tempting distractors (DB WAL and Checkout retry) and updated Q4 to `1,800` over `60 s` (`1,800 ÷ 60 = 30/s`).
- `npm run validate -- caching/caching-patterns` → `1 lessons checked, 10 steps · 0 errors · 0 warnings`
- `npm run content -- caching/caching-patterns --all` → `1 lesson · 0 likely mistakes (!) · 0 to review (·)`
- `npm run facts -- caching` → `84 mentions of known names · 0 names not in caching/facts/caching-2026.json`
- Inspected desktop PNGs (`1, 3, 5, 6, 7, 8, 9, 10`) and phone PNG (`5 --size 390x844`) after final edits; verified clear `'batch'` label placement, visible Step 6 `✕` markers, neutral Step 8 `DB WRITES` chip, and legible Step 1/3 callouts. Deleted all `shots/caching--caching-patterns--*.png`.

## 4. Open doubts

- Live Docker containers were not running during this review, so `appendonly` / `appendfsync` defaults rely on the 2026-12-12 `caching-2026.json` dump from `valkey/valkey:9` (`9.2.2`) and `redis:8` (`8.12.2`).
- In Step 3, `cacheHitMiss(0.08, 2.2)` animates an 8% miss rate on the diagram for visual clarity while `dbReads` reports the steady-state `33 q/s` (5% miss + TTL reloads), matching Step 1 and Step 4.
- In Step 5–10, `cQueue` (`dirty`) is a short vertical link so packets travelling down it in Step 5 cross the vertical label in transit; in Steps 7–10 packets flow on `qRepl` instead.
