# Review: caching/expiry-invalidation

Reviewer: a different agent than the writer. 2026-12-05.

## Facts checked

- redis.io EXPIRE page ("How Redis expires keys"): passive expiry on access plus periodic
  random testing of keys with an expire. It also says the timeout is cleared by DEL, SET,
  GETSET and *STORE. This matches step 3 and the new note in step 8.
- redis.io key-eviction page: the policy names, "volatile-xxx behave like noeviction if no keys
  have an expiration", noeviction refuses writes but reads still work, and maxmemory 0 (no
  limit) is the default on 64-bit. This matches step 9 and quiz 5. The lesson names no 8.6+ `*-lrm` policies.
- Lab: `redis:7.4` (7.4.12) in the throwaway container `cr-exp-redis`, run from `/tmp/cr-exp-lab`.
  The container and the directory were removed afterwards.
  - `SET product:A 24.90 EX 60` → TTL 60; `SET product:A 19.90` → TTL -1
  - `CONFIG GET maxmemory-policy` → noeviction; `maxmemory` → 0
  - `maxmemory 2mb`, 20000 SETs → 6112 OK, 13888 `OOM command not allowed when used memory > 'maxmemory'.`
    `GET k1` still worked. After switching to `allkeys-lru`, a SET succeeded and `evicted_keys:251`.
- Numbers: db = 30 + 200/TTL, hit = 1 − db/600 (node): 60 → 33.3/94.4%; 5 → 70/88.3%;
  1 → 230; 300 → 30.7. Quiz 1: 60 − 10 = 50 s. All agree with the metrics and panels, and
  step 4's callout says the numbers are illustrative.
- Races (steps 6–7): I checked each interleaving by hand. Both are the standard
  cache-aside races and are stated correctly.

## Errors fixed

- #step 6: "the cache ends at 22.00, with nothing to correct it" → "It stays wrong until
  the entry expires." The old text contradicted the TTL backstop taught in steps 2 and 7.
- #step 8 changes: added "~ Stale for up to 60 s → under 1 s". The metric changed but was not listed.

## Learnability

- #step 8: added "Keep the `EX`: a plain SET removes the key's TTL." This is a verified,
  practical trap for write-through.

## Quiz

- Q3: the right answer was much the longest option. All three options now have similar lengths.
- The other questions are fine: they are scenario-based and the answer positions vary (1, 0, 2, 1, 0).

## Screenshots

I read all 10 steps at desktop size, and steps 7 and 9 at 390x844. Nothing overlaps. On
steps 4 and 8 the "what changed" list scrolls inside the text card at desktop height. This
is the engine's normal behaviour, so I left it.

## Open doubts

- Step 9 puts H into slot 4, which has shown as empty since why-cache, and marks D evicted.
  It reads as "H in, D out", but a sharp reader may ask why a cache with an empty slot is
  "full". The writer chose this deliberately (continuity ignore). I left it.
- Step 7 replays the 24.90 → 19.90 change, even though the database already held 19.90 in
  earlier steps. This is fine as an illustration.
- Write-through is described loosely: it includes the app writing both. This matches AWS
  ElastiCache's usage.
