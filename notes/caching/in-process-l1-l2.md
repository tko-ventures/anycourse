# caching/in-process-l1-l2: writer's notes

10 steps (`level: 'intermediate'`, `minutes: 10`): L2-only TCP+JSON baseline → sale spike JSON deserialization & RTT saturation → bounded W-TinyLFU in-process L1 (`Caffeine`, `Otter`, `Moka`) → `.NET 9 HybridCache` (`GetOrCreateAsync`) multi-tier lookup + single-flight coalescing → cross-node staleness split → short L1 TTL (`LocalCacheExpiration` vs `Expiration`) → push invalidation signal + safety TTL → on-heap 2M-object GC pause trap → bounded hot head + off-heap/byte-slab (`BigCache`/`FreeCache`) / Rust `Moka` fix → recap (`next` callout to `RESP3 Client-Side Caching (CLIENT TRACKING & BCAST)`).

World: `Shoppers` (`users`, orange), `App 1` & `App 2` zones (`blue`) wrapping `Product page` (`service`, blue) and in-process `L1` logs (`teal`), `Valkey L2` zone + `shared keys` log (`teal`), `Database` (`db`, violet), and `info` diagnostic panel.

## Facts and how they were checked

- **.NET 9 `HybridCache` (`Microsoft.Extensions.Caching.Hybrid`, Microsoft Learn):**
  - Unifies in-process L1 (`IMemoryCache` underneath) + optional L2 (`IDistributedCache`), with built-in per-process single-flight stampede protection via `GetOrCreateAsync`.
  - `HybridCacheEntryOptions` separates `Expiration` (overall/L2 distributed lifetime) from `LocalCacheExpiration` (per-node in-process L1 lifetime).
- **Caffeine (Java) & Otter (Go) & Moka (Rust):**
  - **Caffeine**: W-TinyLFU admission/eviction, bounded via `maximumSize`, TTL via `expireAfterWrite`, coalesced loading via `LoadingCache`.
  - **Otter**: Go concurrent cache using W-TinyLFU / S3-FIFO policies with generic API and minimal hit contention.
  - **Moka**: Rust lock-free concurrent hash table with TinyLFU eviction/admission, `max_capacity` (count or `.weigher()`), `get_with` coalescing, and zero garbage collection.
- **JVM/Go GC pause mitigation:**
  - Large on-heap maps with millions of object pointers increase mark-phase scan work and stop-the-world pauses (`BigCache` / `FreeCache` in Go serialize entries into large `[]byte` slices so the GC scans ~1 slice pointer instead of millions of objects; `.NET 9 HybridCache` uses pooled buffers).
- **Valkey / RESP3 continuity:**
  - `CLIENT TRACKING` verified in `content/caching/facts/caching-2026.json` (`cache-command`) and live lab logs (`notes/caching/lab.md`).

## Numbers (`node -e` verified)

All cluster sizes, latencies, payload sizes, and traffic figures are marked illustrative:

- **Step 1 (baseline):** `40,000 req/s` across `40` app servers (`1,000 req/s` each); `98%` L2 hit rate → `40,000 × 0.02 = 800 q/s` to DB; `40,000 × 4 KB = 160 MB/s` JSON decoded (`4 MB/s` per server); `l2Qps = 40`, `appCpu = 28%`, `p99Ms = 1.8`.
- **Step 2 (sale spike):** `4×` traffic = `160,000 req/s` (`4,000 req/s` per server); `160,000 × 4 KB = 640 MB/s` JSON (`16 MB/s` per server); `2%` DB miss = `3,200 q/s`; `l2Qps = 160`, `appCpu = 86%`, `p99Ms = 9.4`.
- **Step 3 / 4 (L1 + HybridCache):** `500` hot keys at `80%` L1 hit rate → `160,000 × 0.20 = 32,000 req/s` (`32 k/s`, `-80%`) reach L2; `JSON MB/s = 128`; `appCpu = 24%`, `p99Ms = 1.5 → 1.4`, `driftMs = 60000`.
- **Step 6 (5 s L1 TTL):** `500` keys ÷ `5 s` = `100` reads/s per server; `40 × 100 = 4,000` extra reads/s (`+4 k/s`); `l2Qps = 32 + 4 = 36 k/s`, `driftMs = 60,000 → 5,000 ms`.
- **Step 7 (push invalidation):** LAN push invalidation bounds cross-node drift to `25 ms` while retaining the `5 s` safety TTL (`l2Qps = 36 k/s`, `appCpu = 24%`).
- **Step 8 (GC trap):** `2,000,000` heap objects (~`2 KB` avg live object graph → `~4 GB` live heap) raises L1 hit rate to `95%` (`160,000 × 0.05 = 8 k/s` to L2), while GC scans raise `appCpu` to `68%` and `p99Ms` to `180 ms`.
- **Step 9 / 10 (bounded & slab):** `2,000` hot entries (`2,000 × 4 KB = 8 MB` buffer) at `85%` L1 hit rate → `160,000 × 0.15 = 24 k/s` to L2; `p99Ms = 1.4`, `appCpu = 22%`, `driftMs = 25 ms`.

## Checks & visual inspection

- `npm run validate -- caching/in-process-l1-l2`: `0 errors · 0 warnings`.
- `npm run content -- caching/in-process-l1-l2 --all`: `0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore` needed).
- `npm run facts -- caching`: `307 mentions of known names · 0 names not in caching/facts/caching-2026.json`.
- Inspected all 10 desktop PNGs (`1280×800`) plus mobile PNGs (`390×844` on steps 6 and 7): replaced `meta` with `beat` (`teal` ring) so `coalesced / TTL` is visually distinct from amber diamond `inval`, shortened zone subtitles to stay cleanly inside `224 px` zones, and marked Step 6 `l2Qps: { v: 36, tone: 'warn' }` with steady `appCpu: 24%` so the mild `+4 k/s` refresh cost shows amber rather than red.
- All temporary `shots/caching--in-process-l1-l2--*.png` screenshots deleted.
