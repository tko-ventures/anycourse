# Notes: `caching/caching-patterns`

Lesson: **Read-Through, Write-Behind & Refresh-Ahead** (`content/caching/lessons/caching-patterns.js`).

## Verified Facts & Ground Truth

- **Valkey `9.2.2` / Redis `8.12.2` defaults** checked against `content/caching/facts/caching-2026.json`:
  - `appendonly`: defaults to `no` (AOF persistence disabled by default).
  - `appendfsync`: defaults to `everysec` (even with AOF enabled, up to ~1 s of buffered writes remain vulnerable on sudden power loss unless `appendfsync always` or cross-node replication is used).
- **Architectural distinction (Step 3):** Standalone key-value stores (Valkey, Redis, Memcached) act as look-aside stores natively; read-through / write-through / write-behind / refresh-ahead loaders run inside an inline cache library (e.g., Caffeine) or cache proxy/integration layer.

## Numeric Examples Recomputed (`node -e`)

All traffic, latency, and queue numbers are marked illustrative and align with `why-cache` and `expiry-invalidation`:

- **Base read load (Steps 1–7):** `600 req/s × 0.05` ordinary miss rate `= 30 q/s` + `200 hot products ÷ 60 s TTL ≈ 3 q/s` = **`33 q/s`** DB reads.
- **Flash-sale write coalescing (Steps 2–5):** `400 writes/s` across `40` hot SKUs (`10` writes/s per SKU) coalesced over a `1 s` window → **`40` DB writes/s** (`10×` reduction; `400 > 300 q/s` DB ceiling overloaded sync writes to `180 ms`, while write-behind drops ack latency to `1 ms`).
- **Crash loss window (Step 6):** `400 writes/s × 0.8 s` since last flush = **`320` lost writes**.
- **Refresh-ahead (Step 8):** `60 s` TTL with refresh triggered inside the final `12 s` (`48 s` effective cycle) → `200 ÷ 48 ≈ 4 q/s` + `30` ordinary misses = **`34 q/s`** DB reads.
- **Idle-key waste (Step 9):** `1,440` cooling items each catching one stray read inside their final `12 s` window (`1,440 ÷ 48 = 30` wasted background refreshes/s) → `34 + 30 =` **`64 q/s`** DB reads.

## Checks Run

- `npm run validate -- caching/caching-patterns` → `0 errors · 0 warnings` (10 steps).
- `npm run content -- caching/caching-patterns --all` → `0 likely mistakes (!) · 0 to review (·)`.
- `npm run facts -- caching` → `84 mentions of known names · 0 names not in caching/facts/caching-2026.json`.
- `npm run shot -- caching/caching-patterns all` (1280×800 desktop) + steps `5` and `7` at `--size 390x844` (mobile): all PNGs inspected via `read_file` and deleted from `shots/` afterwards.
  - Visual polish applied from inspection: adjusted `chCache` (`labelAt: 0.20`) and `aCache` (`labelAt: 0.76`) away from corners/fail markers, replaced `Write queue` tag in Steps 7–10 with `sub: 'replicated buffer'` so the `replicate` arrow is unobstructed, and set explicit HUD tones on Step 7 (`dbWrites: { v: 40, tone: 'good' }`) and Step 8 (`dbReads: { v: 34, tone: 'none' }`) so crash recovery and refresh-ahead do not trigger false red chips.
