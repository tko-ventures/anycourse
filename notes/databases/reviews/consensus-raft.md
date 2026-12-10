# Review: `databases/consensus-raft`

Independent review of `content/databases/lessons/consensus-raft.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/databases/plan.md`, `content/databases/facts/db-reference.json`, `content/databases/lab/README.md`, Modules 01–07 lessons (including `databases/leaderless-quorums` for `next` continuity), and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **#4 (Raft `RequestVote` terminology): `entry epoch (1)` → `last entry term (1)`**. Aligned Step 4’s body and `RequestVote log check` panel (`> N2: T2, idx 3 (term 1)`, `N3: idx 2 (term 1 · behind)`) with Raft’s `lastLogTerm` check and Quiz Q2’s `why` (`"older last term or shorter index within the same term"`).
- **#5 (`changes` node status)**: Changed `'+ Payment API routes writes to Node 2'` to `'~ Payment API routes writes to Node 2'` because `Payment API` is an existing node from Steps 1–4.
- **#6–#7 (`Split vote` quorum metric accuracy): `1 of 3` → `1/3 (need 2)`**. Step 6’s `Quorum` metric previously displayed `1 of 3`, conflating votes received in a split tie with the cluster’s required majority quorum (`2 of 3`). Updated Step 6 `metrics.quorum` to `'1/3 (need 2)'` and updated Step 6 (`~ Votes split 1/3 each (need 2 of 3 quorum)`) and Step 7 (`~ Majority holds 2 of 3 quorum`) `changes` accordingly.
- **#7 (`Node 1` sublabel clarity)**: Updated Step 7 `n1` sublabel from `'isolated · T1'` to `'old Leader · T1'` so it is immediately clear why `Stale Client` sends writes to `Node 1` and why Step 8 refers to it as `stale old leader`.
- **#9 (`checks.ignore` justification & `epoch` wording)**: Replaced `"local epoch"` with `"local term"` in Step 9. Kept `checks: { ignore: ['continuity@step 9'] }` deliberately and verified why: Raft log repair on partition heal literally truncates uncommitted conflicting entry `F` at index 4 on `n1Log` (Step 8) and overwrites offset 4 with the majority’s committed entry `E` (Step 9), triggering `continuity` (`n1Log offset 4 changed key`) by design.
- **#10 (3 vs 4 vs 5 cluster sizing) & #8 (`ReadIndex` / leader leases)**: Re-verified arithmetic (`floor(3/2)+1 = 2`, `3-2 = 1` failure; `floor(4/2)+1 = 3`, `4-3 = 1` failure; `floor(5/2)+1 = 3`, `5-3 = 2` failures) and verified `ReadIndex` majority heartbeat confirmation vs bounded-clock-skew leader leases.
- **Verified continuity & exact `next` pointer**: Checked all 5 `<span class="term">` tags (`consensus`, `Raft`, `quorum`, `term`, `split vote`) against all 149 unique terms across Modules 01–07 (`0` duplicates). Verified exact `next` callout title (`Leaderless Replication, Quorums & Conflict Resolution`) against `content/databases/subject.js`.

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **Sentence tightening (#2, #4, #5, #7, #9)**: Split 23–25 word sentences in Steps 2, 4, 7, and Step 9’s callout and trimmed Step 5’s callout so every sentence across all 11 steps is `≤ 22` words (body lengths `55–91` words).
- **Link label placement (`p2n2` in Steps 5, 7, 8, 9 — visual inspection)**: Previously, `p2n2` (`labelAt: 0.52`) placed `writes` / `writes E` on the vertical drop where captured `D`/`E` flow packets sat directly over the label. Moved `p2n2` `labelAt` to `0.20` on the clean horizontal exit from `Payment API`, keeping the label unobstructed across Steps 5, 7, 8, and 9.
- **Glossary self-containment (`engine/digest.js`)**: Verified all 5 `<span class="term">` definitions stand alone cleanly and `0` em dashes exist anywhere in the lesson.

## 3. Quiz Changes

- **Q5 (`why` em-dash removal)**: Replaced two em dashes (`failure—the same as 3 nodes—while`) with commas (`failure, the same as 3 nodes, while`).
- **Q1–Q5 audit**: Verified scenario-based understanding (quorum overlap, `RequestVote` log recency, randomized split-vote recovery, `ReadIndex`/leader-lease stale-read prevention, 3 vs 4 vs 5 fault-tolerance math), single defensible right answers, plausible distractors of balanced length (`74–94` chars), varied answer indices (`1, 3, 0, 2, 1`), and accurate `why` explanations.

## 4. Verification

- `npm run validate -- databases/cap-pacelc-consistency databases/consensus-raft` → `2 lessons checked, 21 steps · 0 errors · 0 warnings`
- `npm run facts -- databases` → `954 mentions of known names · 0 names not in databases/facts/db-reference.json`
- `npm run content -- databases/cap-pacelc-consistency databases/consensus-raft --all` → `2 lessons · 0 likely mistakes (!) · 0 to review (·)` (`checks: { ignore: ['continuity@step 9'] }` deliberate)
- `engine/digest.js` & cross-module audit → `149` unique terms across Modules 01–07 (`0` duplicates), `consensus-raft` body `55–91` words, max sentence `22` words, `0` em dashes.
- Screenshots inspected across all 11 desktop steps (`1440×900`) and Step 7 phone size (`390×844`), including re-inspection of Steps 4–9 and phone Step 7 after final edits; `/tmp/shots-review-m07a` deleted afterwards.
