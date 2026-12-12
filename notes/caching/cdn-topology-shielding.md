# caching/cdn-topology-shielding: writer's notes

10 steps (`level: 'intermediate'`, `minutes: 10`): 200 warm edge PoPs serving in 18 ms p95 → 20-page purge causing 200× cold-cache miss amplification (4,200 req/s) → Origin Shield L2 tier collapsing 200 PoP misses to 1× → intra-millisecond 5,000-request edge stampede tunneling through an uncoalesced Shield → collapsed forwarding holding 4,999 callers for 1 origin reply → soft purge + `stale-while-revalidate` (18 ms flat p95) → tag-based Incremental Static Regeneration (`Cache-Groups` / `Cache-Group-Invalidation`) → trade-off: +25 ms regional hop and health-checked shield failover → trade-off: disabling coalescing for unsafe (`POST`/`PUT`) and `private`/`no-store` routes → recap (`next` callout to `DB Buffer Pools, OS Page Cache & Incremental SQL Caches`).

World: `Shoppers` (`users`, orange), `US PoPs` / `EU PoPs` / `AP PoPs` (`globe`, teal), `Origin Shield` / `Failover Shield` (`layers`, teal), `Admin` (`gear`, amber), `Origin API` (`service`, blue), `Database` (`db`, violet), and `info` diagnostic panel. Uses custom packet kinds `http` and `inval` from `content/caching/subject.js`.

## Facts and how they were checked

- **HTTP Standards (`Cache-Control`, `s-maxage`, `private`, `no-store`, `stale-while-revalidate`, `stale-if-error`, `CDN-Cache-Control`, `Cache-Status`, `Cache-Groups`, `Cache-Group-Invalidation`):** Verified against `content/caching/facts/caching-2026.json` and `content/caching/subject.js` `claims` (`RFC 9111`, `RFC 5861`, `RFC 9213`, `RFC 9211`, `RFC 9875`).
- **Origin Shield & Collapsed Forwarding:** Grounded in multi-tier CDN caching architecture (Cloudflare Tiered Cache / Request Collapsing, Fastly Origin Shielding / Collapsed Forwarding, AWS CloudFront Origin Shield): L2 shield caches near origin deduplicate cross-PoP cold misses while request coalescing deduplicates simultaneous intra-millisecond misses; private/authenticated/`POST` traffic must bypass coalescing to prevent cross-user leakage or dropped mutations.
- **Tag-based ISR:** Grounded in RFC 9875 `Cache-Groups` / `Cache-Group-Invalidation` + RFC 5861 `stale-while-revalidate` soft invalidation.

## Numbers (`node -e` verified)

All traffic, latency, and capacity numbers are marked illustrative in Step 1:

- **Warm baseline (Step 1):** `10000 * (1 - 0.98) = 200` req/s long-tail misses at Origin API; `18 ms` warm PoP p95.
- **200× miss amplification (Step 2):** `20 * 200 = 4000` extra fetches; `200 + 4000 = 4200` req/s hitting Origin API (`p95Ms: 420`).
- **Origin Shield (Step 3):** `20 * 1 = 20` extra fetches; `200 + 20 = 220` req/s (`missFanout: 1`, `p95Ms: 68`).
- **Edge stampede (Step 4):** `200 + 5000 = 5200` req/s during uncoalesced 100 ms burst (`missFanout: 5000`, `p95Ms: 610`).
- **Collapsed forwarding (Step 5):** `200 + 1 = 201` req/s (`missFanout: 1`, `p95Ms: 185` cold burst).
- **Soft purge + SWR (Step 6):** `201` req/s, `18 ms` p95.
- **Tag-based ISR (Step 7):** `200 + 3 = 203` req/s (neutral `tone: 'none'`).
- **Shield failover (Step 8):** `10 * 2 = 20` failover misses; `200 + 20 = 220` req/s (`missFanout: 2`, `p95Ms: 95`, +25 ms regional hop penalty).
- **Private/POST bypass (Step 9):** `200 + 40 = 240` req/s uncached bypass (`tone: 'none'`), `missFanout: 1`, `p95Ms: 18`.

## Checks & visual inspection

- `npm run validate -- caching/cdn-topology-shielding`: `0 errors · 0 warnings`.
- `npm run content -- caching/cdn-topology-shielding --all`: `0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore` needed).
- `npm run facts -- caching`: `568 mentions of known names · 0 names not in caching/facts/caching-2026.json`.
- Inspected all 10 desktop PNGs (`1280×800`) and mobile PNGs (`390×844` on steps 5 and 8): moved `u2s` `toSide: 'l', toShift: -14, labelAt: 0.50` to clear `admin` in Step 7 and `popUs` on `u2s`; adjusted Step 8 `u2s2` (`mid: 0.35, labelAt: 0.38`) and dropped the label on failed `e2s` so `'failover'` clears `rerouted to L2` and the red `✕` badge stays clean; merged multi-line `changes` in Steps 8–9. Deleted all `shots/caching--cdn-topology-shielding--*.png` files afterwards.
