# Review: `databases/cap-pacelc-consistency`

Independent review of `content/databases/lessons/cap-pacelc-consistency.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/databases/plan.md`, `content/databases/facts/db-reference.json`, `content/databases/lab/README.md`, Modules 01–07 lessons (including `databases/consensus-raft` for `next` continuity), and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **Metrics (`rtt` label): `Cross-region RTT` → `Write latency`**. Steps 7 and 8 previously displayed `Cross-region RTT: 2 ms` while describing local causal and eventual commits across the Atlantic (`70 ms` cross-region link). Renamed the metric label to `Write latency` (kept `ms`, `better: 'lower'`), added `rtt: 2` (`~ Write latency → 2 ms (local AP writes)`) on Step 4 (`CAP (AP)`) where both regions commit locally without cross-region round trips, and updated Step 5 (`~ Write latency 2 → 70 ms (EC cross-region sync)`), Step 7, and Step 9 `changes` to match.
- **#2 & #9 (`changes` em-dash removal)**: Replaced `blocked (—)` (#2) and `vary per table (—)` (#9) with `~ Cross-region link cut between US Node and EU Node` + `~ Write availability, Read staleness, and Write latency undecided on split` (#2) and `~ Read staleness and Write latency vary per table` (#9), eliminating all em dashes (`—`).
- **#3 (CAP CP fencing accuracy): `refuses writes` → `fenced · no r/w`**. Updated `euDb`’s tag in Step 3 so the diagram explicitly shows that CP fencing rejects both writes and stale reads on the isolated region (matching `changes` and CAP linearizability).
- **#6 (`synchronous_commit` & `synchronous_standby_names` precision)**: Clarified `"synchronous_commit = remote_apply (default on)"` to `"setting synchronous_commit (default is on) to remote_apply with synchronous_standby_names and leader fencing"` so `on` is unmistakably the default of `synchronous_commit` and the standby configuration requirement is explicit (`db-reference.json`: `synchronous_commit = on`, `synchronous_standby_names = (empty)`, `pg_stat_replication` view).
- **Verified continuity & exact `next` pointer**: Checked all 6 `<span class="term">` tags (`network partition`, `CAP theorem`, `PACELC`, `linearizability`, `causal consistency`, `eventual consistency`) against all 149 unique terms across Modules 01–07 (`0` duplicates). Verified exact `next` callout title (`Leader Election & Consensus with Raft`) against `content/databases/subject.js`.

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **#5–#6 (`EU Checkout` link clarity)**: Updated Step 5’s `euApi` sublabel (`standby gw` → `local writes off`) and `euW` label (`standby` → `writes off`) to reflect that `EU Checkout` is an API client rather than a standby database node. Removed the misleading off-state `euW` arrow into `EU Node` in Step 6 where `EU Checkout` `routes to US`, and recorded `− Local EU write link removed (EU Checkout routes to US)` in `changes`.
- **Glossary & prose metrics (`engine/digest.js`)**: Verified every `<span class="term">` sentence stands alone as a self-contained definition, with body lengths `42–71` words, max sentence length `22` words (`0` sentences `> 25`), `0` em dashes, and typographic `’ “ ”` throughout.

## 3. Quiz Changes

- **Q3 (`72 ms` → `70 ms` consistency)**: Updated `"take 72 ms with cross-region sync enabled"` to `"take 70 ms with cross-region sync enabled"` so the stem matches the `70 ms` cross-Atlantic round-trip metric in Steps 1, 5, 6 and the `"waiting 70 ms for remote acknowledgment"` explanation in Q3’s `why` and Q5’s `why`.
- **Q1–Q5 audit**: Verified scenario-grounded stems, single unambiguous right answers, realistic distractors of balanced length (`91–107` chars), varied answer indices (`1, 2, 0, 3, 1`), and accurate `why` explanations.

## 4. Verification

- `npm run validate -- databases/cap-pacelc-consistency databases/consensus-raft` → `2 lessons checked, 21 steps · 0 errors · 0 warnings`
- `npm run facts -- databases` → `954 mentions of known names · 0 names not in databases/facts/db-reference.json`
- `npm run content -- databases/cap-pacelc-consistency databases/consensus-raft --all` → `2 lessons · 0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore`)
- `engine/digest.js` & cross-module audit → `149` unique terms across Modules 01–07 (`0` duplicates), `cap-pacelc-consistency` body `42–71` words, max sentence `22` words, `0` em dashes.
- Screenshots inspected across all 10 desktop steps (`1440×900`) and Step 5 phone size (`390×844`), including re-inspection of Steps 3–6 and phone Step 5 after final edits; `/tmp/shots-review-m07a` deleted afterwards.
