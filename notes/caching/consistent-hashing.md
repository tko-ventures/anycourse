# caching/consistent-hashing: writer's notes

Lesson: `content/caching/lessons/consistent-hashing.js`, 11 steps, intermediate.
Arc: one server fills up → `hash(key) mod 3` over three servers → adding a fourth under
mod 4 moves 6 of 8 keys (miss storm) → hash ring (16 positions unrolled into a row;
servers are marks, a key goes to the first mark to its right, wrapping) → adding Cache 3
moves only its arc → losing Cache 2 dumps its keys on one neighbour → virtual nodes →
losing a server with vnodes spreads its keys → memcached ketama vs Valkey & Redis Cluster slots → recap.

## World

Same shop as `why-cache`: Shoppers, Product page (app server), Database, products A–H as
keys, 600 req/s, 95% hit rate → 30 q/s, Database limit about 400 reads/s (from lesson 1).
Cache servers are rows (`log`) named Cache 0…3, each showing the keys it holds; moved keys
are `hot` cells.

## Illustrative vs measured

- Key hashes (A 63, B 36, C 58, D 98, E 70, F 57, G 88, H 92) are invented two-digit numbers,
  picked so that mod 3 gives a 3/3/2 split and mod 3 → mod 4 moves 6 of 8 (75%, matching the
  simulation). Ring position = hash mod 16. Server points on the ring are hand-placed.
  The lesson says the hashes are illustrative (step 3 callout).
- Hit rate / Database load after a move are illustrative: hit = 95% × (1 − fraction moved),
  db = 600 × (1 − hit). 95 × 0.25 ≈ 24 → 600 × 0.76 = 456; 95 × 0.75 ≈ 71 → 600 × 0.29 = 174.
- Step 2's 80% hit rate / 120 q/s is labelled "in this example".

## Simulation (measured)

Script: `notes/caching/lab/consistent-hashing-sim.mjs` (Node 18+, no deps; `node` it).
100,000 keys `product:<i>`, hash = first 32 bits of MD5. Ring points = MD5 of
`<salt>-<server>-<i>`, 200 random layouts (salts) per setting. Deterministic: two runs gave
identical output.

| measurement | result |
| --- | --- |
| mod 3 → mod 4 moved | 75.2% |
| mod 4 → mod 3 moved | 75.2% |
| mod 10 → mod 11 moved | 90.8% (used in quiz Q1) |
| ring, 1 point/server, add 4th to 3: moved | mean 23.9%, median 18.2%, min 0.1%, max 78.2% |
| ring, 1 point, 4 servers: busiest / least busy share | 52.8% / 6.2% (means) |
| ring, 10 points: busiest / least | 33.5% / 17.5% |
| ring, 160 points: busiest / least | 27.1% / 22.9% |
| ring, 160 points: add 4th moved | mean 25.1% |
| lost server's keys, biggest single receiver | 1 point: 100%; 160 points: 39.5% |

## Facts checked against sources

- Valkey & Redis Cluster: 16384 fixed hash slots, `HASH_SLOT = CRC16(key) mod 16384`, each primary handles a
  subset of slots, adding a node = moving slots to it, `-MOVED 3999 127.0.0.1:6381` reply.
  Source: redis.io cluster spec
  (https://redis.io/docs/latest/operate/oss_and_stack/reference/cluster-spec/), read 2026-12-05.
  The lesson says "primary" where the older Redis spec said "master".
- Valkey 9.0+ atomic slot migration (`CLUSTER MIGRATESLOTS`): moves whole slots via snapshot +
  write staging + atomic handover instead of stalling on large/hot keys key-by-key.
  Verified in `content/caching/facts/caching-2026.json` (`CLUSTER MIGRATESLOTS`, live Valkey `9.2.2`
  in `notes/caching/lab.md`) and Valkey 9.0 documentation (2026-12-12).
- Note on `caching-2026.json` provenance: `dump-facts.mjs` checks command names by splitting on
  spaces (`CLUSTER`), so it tags `CLUSTER MIGRATESLOTS` as shared with Redis 8.12.2 even though
  `desc` notes Valkey 9.0+ specifically; the lesson attributes `CLUSTER MIGRATESLOTS` strictly to Valkey 9.0+.
- memcached servers are unaware of each other; the client picks the server by hashing the
  key: https://docs.memcached.org/ (quoted on the front page).
- libmemcached ketama points: `include/libmemcached-1.0/defaults.h` in
  awesomized/libmemcached v1.x: `MEMCACHED_POINTS_PER_SERVER 100`,
  `MEMCACHED_POINTS_PER_SERVER_KETAMA 160`; `src/libmemcached/hosts.cc` uses 160 (40 MD5
  hashes × 4 points, equal weights) when weighted ketama is on, else 100. Hence "100 or 160
  points per server, depending on its settings".
- Ketama published by Last.fm (Richard Jones) in April 2007: github.com/RJ/ketama,
  memcached mailing list 2007-04, metabrew.com article.

## Deliberate content-check silences

`continuity@step 3/5/7/9`: server rows change keys and shrink on purpose (they show what
each server holds now). `goal-step@goal 5`: the checker's best guess (step 1) is wrong; the
goal is covered in step 10.

## Doubts

- Phone size: the canvas is wide, so at 390×844 the right half of the server rows is cropped
  (same as other lessons with a full-width scene); the ring is below the fold of the diagram.
- "Ketama" naming: the lesson uses the word for the general scheme many clients implement;
  libmemcached's non-weighted ketama distribution uses its configured hash rather than MD5
  for points, so the lesson does not claim MD5.
