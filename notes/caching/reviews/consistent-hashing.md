# caching/consistent-hashing: review

Reviewer: a different agent from the writer, 2026-12-05. Status: passes after the fixes below.
`npm run validate -- caching/consistent-hashing` 0/0; `npm run content -- caching/consistent-hashing`
0 likely mistakes, 0 to review.

## Facts checked

- Simulation re-run (`node notes/caching/lab/consistent-hashing-sim.mjs`): identical to the
  writer's table. mod 3→4 75.2%, 4→3 75.2%, 10→11 90.8%; ring 1 point add-4th mean 23.9%
  (median 18.2%, range 0.1–78.2%); busiest/least of 4: 1 pt 52.8/6.2%, 10 pts 33.5/17.5%,
  160 pts 27.1/22.9%; biggest receiver of a lost server's keys: 1 pt 100%, 160 pts 39.5%.
- Diagram recomputed with `node -e` from HASH and the point maps, using the engine's mark
  semantics (`mark.at` = the boundary in front of cell `at`, so a key at position p goes to
  the first mark with at > p, wrapping):
  mod 3 = ABF / CEG / DH; mod 4 = BGH / F / CDE / A, moved A C E F G H = 6 of 8 (step 4 hot
  cells right). Ring3 = ABD / EFG / CH; ring4 moves E, G to C3; minus C2 → C, H to C0 (5 of 8);
  vnodes = DF / BG / EH / AC; minus C2 → E to C1, H to C3. All match rows, text and changes.
- Hit/DB numbers: 95×0.25 = 23.75 → 24, 600×0.76 = 456; 95×0.75 = 71.25 → 71, 600×0.29 = 174;
  600×0.2 = 120 (4× 30). 600 req/s and the ~400 reads/s limit match why-cache.
- Redis Cluster spec (redis.io cluster-spec, fetched 2026-12-05): "key space is split into
  16384 slots", `HASH_SLOT = CRC16(key) mod 16384`, `-MOVED 3999 127.0.0.1:6381`, "To add a
  new node … some set of hash slots are moved from existing nodes to the new node". OK.
- libmemcached (awesomized/libmemcached v1.x): defaults.h `MEMCACHED_POINTS_PER_SERVER 100`,
  `MEMCACHED_POINTS_PER_SERVER_KETAMA 160`; hosts.cc picks 160 when `memcached_is_weighted_ketama`
  (floor(pct·160/4·live)·4 = 160 for equal weights), else 100. "100 or 160 depending on its
  settings" is right.
- Ketama/Last.fm/2007: memcached list announcement 2007-04-11
  (lists.danga.com/pipermail/memcached/2007-April/003853.html), metabrew article, github.com/RJ/ketama.

## Errors fixed

- #4: "each moved key misses until it is read again" → "misses the next time it is read"
  (it misses on that read, then is refilled).
- #4, #6: hit rate / DB load come from the writer's illustrative model (hit = 95% × unmoved
  share) but were stated as fact → prefixed "In this example … about 24% / about 71%".
- Quiz Q1 why: "Only a ring limits the move…" → "A ring, or Redis Cluster's fixed slots,
  limits…" (the lesson itself teaches slots as the other way).

## Layout (phone)

At 390×844 the ring (the subject of steps 5–9) and the mod table were never on screen: the
pinned phone diagram is ~300 px tall and pans to the top-left of the changed span, which
always started at the server rows / Product page, with the ring at y 430 below. Not
acceptable, so the scene was re-laid: placement rule (ring, mod table, Redis panel) moved to
the top-left (ring `log(420, 70)`, `labelAt: 'top'`; panels at `(420, 70)`), servers to
y 170–380, Shoppers/Product page to y 275, Database to y 415. Phone now shows the ring
positions 0–9 with the C0/C1 marks, or the whole mod table, plus Cache 0/1; the rest of the
ring needs a swipe or "Whole". Desktop still reads well; steps 1–2 have empty space at the top.

## Quiz

Four questions, answers at 1/0/2/1, distractors plausible, similar lengths. Kept.

## Open doubts

- Step 8 resets hit rate to 95% right after switching to vnodes (that switch would itself move
  keys); read as a fresh, warm layout. Left as is.
- `npm test` has 4 failing engine property tests (B02b, B21, B22, G3c, all marked "open"),
  unrelated to this lesson.
