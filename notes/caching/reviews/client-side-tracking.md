# Review: `caching/client-side-tracking`

Independent review against `docs/REVIEW.md`, `docs/GROUND-TRUTH.md`, `docs/AUTHORING.md`, `content/caching/facts/caching-2026.json`, and live isolated `valkey/valkey:9` (`9.2.2`) + `redis:8` (`8.12.2`) containers.

## 1. Factual & Continuity Fixes

- **#Step 5 (`Max keys cap`):** `random older entries (such as K3 and K4)` → `random entries (such as A, K3, and K4)`, and aligned diagram (`track` marks `A, K3, K4` as `gone`, `App 1 L1` drops `A` leaving `B` warm, flows push `A/K3` and `A/K4`) (evidence: live cap=3 probes showed `GET key:10` immediately evicted `key:9` in Redis `8.12.2` and `GET key:9`/`10` evicted `key:5`/`8` in Valkey `9.2.2`; tracking-table eviction uses radix-tree random walk without age ordering).
- **#Step 7 (`BCAST noise`):** App 2 tag `168/s uncached pushes` → `128/s uncached + peer` (only App 1 has `128/s uncached + 40/s self`; for App 2, the `40/s` writes originate from App 1).
- **#Step 8 (`Drop hazard`):** `keeps serving stale 24.90 for 3,000 ms or more` → `keeps serving stale 19.90 for 3,000 ms or more` (continuity: Step 3 invalidated `24.90` and Steps 4–7 refetched L2’s `19.90` before Step 8’s Admin write to `17.90`).
- **#Step 9 (`Flush+NOLOOP` & `settledScene`):**
  - `flush the entire L1 map before re-enabling tracking` → `re-enable tracking and flush the entire L1 map before serving from it again. Also flush L1 if L2 sends ["invalidate", null].` (avoids populating L1 from concurrent reads before `CLIENT TRACKING ON` takes effect, and separates `["invalidate", null]` handling from reconnect).
  - Clarified `180 → 140 /s` applies to `App 1` (`pushes to App 1 drop from 180 to 140 /s`, panel `+ App 1 skips echo (180 → 140/s)`), since `NOLOOP` only suppresses self-echoes on the writing socket while App 2 still receives App 1’s `40/s` writes (verified live with `b1` `NOLOOP` + `b2` receiving `b1`’s `product:Z`).
  - Added `{ path: ['-c1'], kind: 'inval', keys: ['Z'], rate: 0.6 }` to `settledScene` so App 1 visibly still receives external `BCAST` pushes while self-writes bounce only an `ack`.
- **#Step 10 (`Recap`):** Updated takeaway 5 to `re-track and flush L1 on socket reconnect (and flush on ["invalidate", null])` and panel lines to match Step 9 (`≤ 32` chars). Verified `next` callout matches `Event-Driven Invalidation with CDC, Outbox & Leases` in `subject.js` and `cdc-invalidation.js`.
- **Stale check ignore removed:** Dropped `checks: { ignore: ['continuity@step 5'] }`; `npm run content -- caching/client-side-tracking --all` passes with `0 likely mistakes (!) · 0 to review (·)`.

## 2. Learnability Edits

- **#Step 6 (`BCAST prefix`):** Rewrote the `<span class="term">broadcast mode</span>` sentence so the extracted glossary sentence (`engine/digest.js`) defines the term directly instead of only naming the command.
- **#Step 9 (`Flush+NOLOOP`):** Rewrote the `<span class="term">NOLOOP</span>` sentence so the extracted glossary sentence defines what `NOLOOP` does directly.

## 3. Quiz Changes

- **Q1 option 1:** `drops the push` → `sends no push` (matches live observation that RESP2 `CLIENT TRACKING ON` without `REDIRECT` keeps `tracking_total_keys: 0` and emits zero push frames).
- **Q2 `why`:** `older random entries` → `random entries` (matches option 3 and live Redis/Valkey eviction).
- **Q4 option 2:** `did not flush L1 first` → `did not clear its L1` (avoids ambiguity over flushing before vs after `CLIENT TRACKING ON`).

## 4. Verification & Arithmetic (`node -e` + Live Lab)

- **Arithmetic (`node -e`):**
  - `1,000,000 * 160 / (1024 ** 2) = 152.5879` (~`153 MiB`)
  - `12 + 40 + 128 = 180`; `40 + 128 = 168`; `180 - 40 = 140`
- **Live Valkey `9.2.2` & Redis `8.12.2` probes (isolated containers, removed after test):**
  - `CONFIG GET tracking-table-max-keys` → `1000000` on both.
  - RESP2 `CLIENT TRACKING ON` (no `REDIRECT`) → `OK`, `GET product:A` → `24.90`, `tracking_total_keys: 0`, zero invalidation frames on `SET`.
  - RESP3 `HELLO 3` (`proto: 3`) + `CLIENT TRACKING ON`: `GET` on existing and missing keys increments `tracking_total_keys`; `SET` pushes `>2\r\n$10\r\ninvalidate\r\n*1\r\n$9\r\nproduct:B\r\n` only to reader and deletes entry; `FLUSHDB` pushes `>2\r\n$10\r\ninvalidate\r\n_\r\n` (`["invalidate", null]`) in both default and `BCAST` modes.
  - Tracking RAM measured on 10k missing keys: `81.5 B/key` (1 client) to `265.5 B/key` (5 clients) on Valkey `9.2.2`; `90.8 B/key` to `274.8 B/key` on Redis `8.12.2` (confirming ~`160 B/key` illustrative figure).
  - `BCAST PREFIX product: NOLOOP`: `tracking_total_keys: 0`, `tracking_total_prefixes: 1`; self-writes suppressed on `b1` while delivered to `b2`; disconnect drops offline writes with zero replay on reconnect.
- **Checks & screenshots after final edit:**
  - `npm run validate -- caching/client-side-tracking` → `0 errors · 0 warnings`
  - `npm run content -- caching/client-side-tracking --all` → `0 likely mistakes (!) · 0 to review (·)`
  - `npm run facts -- caching` → `305 mentions of known names · 0 names not in caching/facts/caching-2026.json`
  - Inspected desktop PNGs (`1–10`, re-shot `5–10` after edits) and phone PNGs (`5, 6, 8` at `390x844`), then deleted all `shots/caching--client-side-tracking--*.png` files.

## 5. Open Doubts

- None.
