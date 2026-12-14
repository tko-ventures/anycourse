# Review: `databases/sharding`

Independent review of `content/databases/lessons/sharding.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/databases/plan.md`, `content/databases/facts/db-reference.json`, `content/databases/lab/README.md`, earlier lessons in Modules 01–06, and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **#9 (Resharding) & Q5: fixed `hash(k) % 4` → `% 8` modulo fallacy**. Doubling from `% 4` to `% 8` leaves half of uniformly hashed keys (`(h % 8) < 4`) on their original shards rather than moving `"almost every key"`. Rewrote Step 9 `body`, `callout`, and Q5 (`q`, option `1`, and `why`) to state the real issues with static `hash(k) % N`: non-doubling growth (`4 → 5`) remaps `80%` of keys at once, and changing `% N` in place breaks routing mid-copy instead of moving virtual buckets online one by one via logical replication.
- **#8, #9, #10/11 shard load arithmetic (100% sum + ≤ 45,000 TPS per-primary ceiling)**:
  - **#8 (`Directory`)**: Adjusted shard shares from `38% / 21% / 20% / 21%` (`0.38 × 145,000 = 55,100 TPS > 45,000` single-primary wall from Step 1) to `30% / 24% / 23% / 23%` (`100%` total; max shard `43,500 TPS < 45,000`). Updated `metrics.hotPct` (`30`) and `changes`.
  - **#9 (`Resharding`)**: Fixed `20 + 19 + 18 + 18 + 19 + 18 + 18 + 17 = 147%` sum across Shards 1–8. Set post-split bucket target loads to `15% / 13% / 12% × 6` (`100%` total; max shard `0.15 × 290,000 = 43,500 TPS < 45,000`), labeled incoming `r2s1..4` links with pre-swap aggregate shares (`27%`, `25%`, `24%`, `24%` = `100%`), updated `metrics.hotPct` (`15`), and updated Step 9 & Step 10 `changes`.
  - **#10 & #11 (`step10Scene`)**: Renamed grouped boxes from misleading `Shard 1` (`sub: 'Shard 1 & 5 · 13%'`) to `Shards 1 & 5` (`sub: '13% each · ~38k'`), `Shards 2 & 6`, `Shards 3 & 7` (`12% each · ~35k`), and `Shards 4 & 8` with `r2s1..4` labels `'13% ea'` / `'12% ea'` (`4 × 13% + 4 × 12% = 100%`; `4 × 37.7k + 4 × 34.8k = 290k TPS`).
- **#6 (Scatter): scope of scatter-gather claim**. Changed `"Every read now pays four shard hops"` → `"Every lookup without the key hits all four shards"` so key-routed reads remain clearly 1-shard.
- **Term, default, & next-lesson verification**: Checked `wal_level = replica` (must be `logical`), `pg_stat_replication`, `shared_buffers = 128 MiB`, and `max_wal_senders = 10` against `content/databases/facts/db-reference.json`; verified exact `next` callout title **CAP, PACELC & Consistency Models**; verified zero duplicate `<span class="term">` tags across Modules 01–06 (`sharding`, `shard key`, `hot shard`, `scatter-gather`, `resharding`).

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **Glossary self-containment (`engine/digest.js`)**: Rewrote `<span class="term">` sentences for `sharding` (#2), `hot shard` (#4), `scatter-gather` (#6), and `resharding` (#9) into standalone, scenario-independent definitions while keeping all steps at 45–65 body words (Recap 69w), every sentence ≤ 24 words, 0 em dashes, and typographic quotes only.
- **Steps 2–11 link label clearance (`Shards 1–4` left border)**: In the original coordinates, `r2s2` and `r2s3` labels (`26%`, `25%`, `fan-out`, `shuffle`, `B, E`, `C`, `19%`, `18%`, `13%`, `12%`) and Step 9 `r2s4` crossed or touched the left border of `Shards 1–4`. Shifted `payments`/`fraud`/`reporting` (`x: 76`), `router`/`directory` (`x: 266`), `cluster` (`x: 500`), and `newCluster` (`x: 712, w: 166`), and tuned `r2s1..4` `labelAt` (`0.76 / 0.61 / 0.66 / 0.78`; Step 6 `0.72 / 0.56 / 0.64 / 0.74`; Step 9 `r2s4` `mid: 0.32, labelAt: 0.82`) so every label clears `router`, `directory`, and the `Shards 1–4` zone border cleanly. Also shortened Step 9 shard subtitles (`0–127 · 15%`, etc.) so `b1..b4` (`logical`) labels clear `s4`/`s8`.

## 3. Quiz Changes

- **Q5**: Rewrote stem, option `1`, and `why` to fix the `hash(k) % 4` → `% 8` math error while preserving balanced option lengths (`100 / 99 / 96 / 101` chars) and varied answer positions (`1, 2, 0, 3, 1`).
- **Q1–Q4**: Verified unambiguous single right answers, balanced lengths, scenario alignment, and accurate `why` explanations.

## 4. Verification

- `npm run validate -- databases/sharding` → `1 lessons checked, 11 steps · 0 errors · 0 warnings`
- `npm run facts -- databases` → `941 mentions of known names · 0 names not in databases/facts/db-reference.json`
- `npm run content -- databases/partitioning databases/sharding --all` → `0 likely mistakes (!) · 0 to review (·)`
- Screenshots inspected across steps 1–11 (`1440x900`) and step 9 (`390x844` phone) after final edits; `/tmp/shots-review-m06b` deleted afterwards.

## 5. Vitess & Neki Integration Addendum

- **#2 (`Hash shards`), #8 (`Directory`), #9 (`Resharding`), #10 (`When to shard`), #11 (`Recap`)**: Replaced static modulo conflation (`Citus or Vitess routes hash % 4`) with accurate architectural contrasts for **Vitess** (`VTGate`, `VTTablet`, `VSchema` key-range vindexes, lookup Vindexes, and `VReplication` `MoveTables`/`Reshard` over MySQL binlogs) and **Neki** (stateless router + sidecar on unmodified PostgreSQL, `Replicator` over `wal_level = logical`, start-unsharded workflow).
- Verified with `npm run validate -- databases/sharding` (`0` errors, `0` warnings), `npm run content -- databases/sharding --all` (`0` `!`, `0` `·`), `npm run facts -- databases` (`0` unknown names), and desktop/phone screenshots (`shots/` cleaned).
