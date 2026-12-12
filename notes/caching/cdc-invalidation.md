# caching/cdc-invalidation: writer's notes

10 steps (`level: 'intermediate'`, `minutes: 10`): healthy dual-write path → crash between SQL commit and cache `DEL` → transactional outbox (atomic commit) → Postgres WAL change data capture (`pgoutput` + Debezium in LSN order) → slow-reader race restoring stale `24.90` after CDC delete → monotonic version / LSN guard + Valkey 9.2 / Redis 8.4 `DELEX` → Facebook-style Memcache leases rejecting invalidated miss tokens → async CDC lag (150 ms) breaking read-your-own-write → session version token (`minVer=43`) bypass → recap (`next` callout to `HTTP Caching (RFC 9111): Freshness, Validation & Vary`).

World: `Shoppers` (`users`, orange), `Product page` (`service`, blue), `Admin` (`gear`, amber), `Cache` (`zone` + `entries` `log`, teal), `Database` (`db` + `WAL LSN` `log`, violet), `CDC / Outbox` (`stream`, pink), and `info` diagnostic panel. Uses custom packet kinds `cdc` and `inval` declared in `content/caching/subject.js`.

## Facts and how they were checked

- **Valkey `9.2.2` & Redis `8.12.2` `DELEX` (`DELEX key IFEQ <val>`):** Verified against `content/caching/facts/caching-2026.json` and `notes/caching/lab.md` (`DELEX(wrong)=0`, `DELEX(right)=1` on both Valkey `9.2.2` and Redis `8.12.2`; conditional delete without Lua).
- **Facebook Memcache Leases:** Verified against Nishtala et al., *"Scaling Memcache at Facebook"* (USENIX NSDI 2013): Memcache returns a 64-bit lease token on miss, invalidates active tokens for a key on `DELETE`, rejects stale `SET`s carrying an invalidated token, and rate-limits leases to at most one per key every 10 s.
- **Postgres Logical Decoding / `pgoutput` / Debezium / Outbox:** Verified against PostgreSQL documentation (`wal_level = logical`, native `pgoutput` logical decoding plugin, LSN-ordered replication slots) and Debezium Outbox / PostgreSQL connector behavior.
- **Async CDC lag & Read-Your-Own-Write (RYOW):** Illustrative ~50–200 ms async pipeline delay (`120 ms` polling outbox, `80 ms` streaming WAL CDC, `150 ms` burst lag), resolved per-writer via commit LSN / session version token (`42 < 43` triggers single bypass).

## Numbers (`node -e` verified)

All traffic, latency, and version numbers are clearly marked illustrative, extending `why-cache` and `expiry-invalidation`:

- **Base DB load (Steps 1–8):** `600 * (1 - 0.95) = 30` q/s base misses + `200 / 60 ≈ 3` q/s periodic 60 s TTL/price reloads = `33 q/s`.
- **Editor session bypass (Step 9):** `33 + 1 = 34 q/s` (`dbLoad: { v: 34, tone: 'none' }` kept neutral so a deliberate +1 q/s RYOW bypass does not flash red).
- **TTL backstop lag (Steps 2, 5):** `60 * 1000 = 60000 ms` (`60K ms` in HUD when `DEL` is lost or overwritten by a slow reader).
- **Version checks:** `41 <= 42` (`true`, slow reader rejected in Step 6); `42 < 43` (`true`, stale cache entry skipped for Admin's session token in Step 9).

## Checks & visual inspection

- `npm run validate -- caching/cdc-invalidation`: `0 errors · 0 warnings`.
- `npm run content -- caching/cdc-invalidation --all`: `0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore` needed).
- `npm run facts -- caching`: `307 mentions of known names · 0 names not in caching/facts/caching-2026.json`.
- Inspected all 10 desktop PNGs (`1280×800`) and phone PNGs (`390×844` on steps 4 and 6): rerouted `dualDel` (`fromSide: 't'`, `toSide: 'b'`, `mid: 0.68`, `labelAt: 0.74`) so `'DEL A'` / `'DEL lost'` sits cleanly above the horizontal segment clear of packets and `'on miss'`; widened `cdc` to `w: 148` for `'Debezium · 80 ms'`; kept `db` fixed at `w: 152`; set neutral `tone: 'none'` on Step 9/10 `dbLoad: 34` so the deliberate +1 q/s session bypass does not turn red. Deleted all `shots/caching--cdc-invalidation--*.png` screenshots afterwards.
