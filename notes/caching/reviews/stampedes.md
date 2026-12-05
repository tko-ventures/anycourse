# caching/stampedes: review

Reviewer: a different agent from the writer. Validate 0/0, content 0 likely / 0 review after edits.

## Facts checked (all held)

- XFetch: paper PDF (vldb.org/pvldb/vol8/p886-vattani.pdf), text extracted with pypdf.
  Fig. 3: `if !value or Time() − ∆β log(rand()) ≥ expiry then recompute`; "The parameter β
  defaults to 1 … can be increased … if earlier expirations are not a concern"; gap is
  Exp(1/β) scaled by ∆, so mean ∆β. Lesson's formula, default and "larger refreshes earlier" match.
- singleflight (pkg.go.dev, v0.25.0): `Do(key, fn) (v, err, shared)`, "only one execution is
  in-flight for a given key at a time … duplicate caller waits … receives the same results".
- Redis SET (redis.io): NX = set only if absent; PX ms; null reply when NX blocks. Docs show
  `SET … NX EX` as a simple lock, discourage it in favour of Redlock, and recommend a random
  token + compare-and-delete release script.
- Facebook leases (NSDI 2013 PDF, §3.2.1): "return a token only once every 10 seconds per key";
  for "keys particularly susceptible to thundering herds", peak DB rate 17K/s → 1.3K/s. Verified, kept.
- RFC 5861 §3: "MAY serve … after it becomes stale, up to the indicated number of seconds",
  "SHOULD attempt to revalidate … without blocking". Matches.
- Arithmetic (node): 4,000×0.2=800; 800×0.2/8=20 s; 40×0.2/8=1 s; 1,000×0.2/8=25 s;
  1,000/60≈17/s; (4,000+5,333)/100k≈9%; 116,667→117%; 16,667/100k→17%; 16,707→17%;
  33,333+16,667=50k→50%. All illustrative numbers are flagged in step 1 and step 9's panel.
- Re-simulated (scratch sim, 8 DB workers FIFO, other misses Poisson 100/s × 20 ms):
  jitter ±10% peak 10–13 outstanding, slowest 0.30–0.34 s; no jitter 1,000 / 25.0 s;
  XFetch β=1 at 4,000/s, ∆=0.2 s: mean 2.68 refreshes, mean 1.46 s early. Lesson's
  "about 3", "1.4 s", "about 11", "0.33 s" stand.
- Recap callout vs earlier lessons: why-cache teaches skew; expiry-invalidation stale copies;
  consistent-hashing teaches rings and Redis's 16384 fixed slots.

## Edits

- #4: added why the lock value is a random token (holder deletes only its own lock), per the
  redis.io caveat; `<token>` was otherwise unexplained.
- #7: "Say every key has a lock and serves its old copy, as in step 5." Step 6 had removed the
  lock and stale copy, yet step 7 relies on both (dim cells, held 0, "shoppers get old copies").
- #11: "Instead of an L1, another fix…"; "higher than with an L1" → "more than the L1’s 17%,
  because every request for A still reaches the cache"; changes "− L1 caches: the copies
  replace them". Makes clear 17% → 50% is an alternative, not a regression on top of the L1.
- #12 callout: "Spread over servers, it needs consistent hashing" → "a way to place keys that
  survives adding one: a hash ring or fixed slots" (consistent-hashing also teaches Redis slots).

## Quiz

Unchanged: four scenario questions, one defensible answer each, answer positions 1/2/0/1.

## Open doubts

- #4 slowest read 0.2 s ignores the 50 ms poll granularity (a waiter may see ~0.25 s).
- #6 metrics 3/3 turn red against step 5's 1/0; fair, but XFetch can look "worse".
- Phone (390×844): the diagram is cropped/zoomed by the engine; panels on steps 9 and 11 are
  cut at the right edge. Engine behaviour, not changed here.
- 100,000 req/s per cache server and "8 at a time" DB remain invented round numbers (flagged).
