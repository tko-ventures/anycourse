# Review: `databases/leaderless-quorums`

Independent review of `content/databases/lessons/leaderless-quorums.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/databases/plan.md`, `content/databases/facts/db-reference.json`, `content/databases/lab/README.md`, Modules 01–07 lessons (including `cap-pacelc-consistency.js` and `consensus-raft.js`), and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **#1 (Leaderless scope & wording): `every replica` / `counter A1 writes concurrently` → `a key’s replicas` / `writes like A1 fan out to all three nodes`**. Clarified that clients fan writes out to a key’s `N` home replicas rather than every machine in a larger cluster, and fixed awkward wording where value `A1` was described as writing concurrently.
- **#4 (Dimmed `Payment API` sublabel & repair count alignment): `writes A3 (W=2)` → `next write: W=2`**. Step 3 wrote `A3` under `W = 1`, whereas Step 4 restores `W = 2` while `Fraud Reader` runs read repair (`Read repairs 0 → 2`). Updated Step 4’s body to specify pushing missing `A2` and `A3` to `Node 3` and updated dimmed `Payment API`’s sublabel accordingly.
- **#7 (LWW engine accuracy): `Cassandra or Dynamo` → `Cassandra`**. The original Dynamo design used vector clocks to detect conflicts rather than Last-Write-Wins (`LWW`) timestamps, whereas Cassandra resolves column writes via `LWW`.
- **#9 (Linearizability & quorum read repair): split linearizability and multi-key transactions**. Separated `"breaking real-time linearizability"` in the body from multi-key transactions in the callout (`"complete synchronous read repair across a quorum before replying; multi-key transactions still require consensus"`), matching ABD-style single-key quorum register semantics.
- **#10 (Consensus SQL engines): `consensus-backed SQL engines like Raft or PostgreSQL` → `Raft-backed distributed SQL or single-primary PostgreSQL`**. Raft is a consensus algorithm rather than a SQL engine, and PostgreSQL is single-primary rather than Raft-backed.
- **Verified continuity & exact `next` pointer**: Checked all 6 `<span class="term">` tags (`leaderless replication`, `read repair`, `anti-entropy`, `sloppy quorum`, `hinted handoff`, `version vector`) against all 149 unique terms across Modules 01–07 (`0` duplicates). Verified exact `next` callout title (`2PC, Distributed SQL & Sagas`) against `content/databases/subject.js`.

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **Glossary self-containment (`engine/digest.js`)**: Rewrote `<span class="term">` sentences for `anti-entropy` (#4, removed diagram-specific `on Node 2`), `sloppy quorum` (#6, generalized `W = 2` to `W`), `hinted handoff` (#6, removed diagram-specific `Node 4`, `A4`, `Node 2`), and `version vector` (#8, turned imperative phrasing into an encyclopedic definition), while keeping all steps at `47–95` body words, max sentence length `25` words (`0` sentences `> 25`), `0` em dashes, and typographic `’ “ ”`.
- **#2, #3, #8 (Clarity & jargon expansion)**: Changed `"checks versions"` → `"compares their versions"` (#2), `! {N1} n {N3} = empty` → `! {N1} & {N3}: empty` (#3 `stalePanel`), and expanded `CRDTs` to `conflict-free replicated data types (CRDTs)` while removing unexplained `OR-Sets and G-Counters` jargon (#8).
- **#5, #6, #9 (Diagram routing & label overlap — visual inspection)**:
  - Step 5: Moved `w2` (`mid: 0.44, labelAt: 0.66`) and `w3` (`mid: 0.80`) apart by `37 px` so `w3`’s dashed red line no longer clips the right edge of `w2`’s `blocked` label pill.
  - Step 6: Moved `Stand-in` zone (`z4`), `Node 4` (`n4`), and `hints` log (`n4Log`) right (`x = 708`) and aligned `n4Log` to `y = 254` (matching `n2Log`), so `handoff` runs horizontally across a clear `95 px` gap without covering `n2Log`’s 4th dashed slot; set `w4` `mid: 0.14` (`x ≈ 258`) so its vertical bend sits cleanly left of `Home Ring`’s `x = 290` border and its `sloppy W=2` label sits in the open middle corridor.
  - Step 9: Adjusted `w1` `labelAt: 0.36` so `landed v2` clears the static `A` packet at rest.

## 3. Quiz Changes

- Audited all 5 questions (`Q1–Q5`): verified scenario-grounded stems (`N = 5, W = 2` quorum math, cold-key Merkle anti-entropy vs read repair, sloppy-quorum / hinted-handoff stale read risk, LWW NTP skew vs version vectors, non-linearizable `W + R > N` partial write), single defensible right answers, plausible distractors of balanced length (`62–95` chars), varied answer indices (`2, 0, 3, 1, 2`), and accurate `why` explanations.

## 4. Verification

- `npm run validate -- databases/leaderless-quorums` → `1 lessons checked, 11 steps · 0 errors · 0 warnings`
- `npm run facts -- databases` → `954 mentions of known names · 0 names not in databases/facts/db-reference.json`
- `npm run content -- databases/leaderless-quorums databases/distributed-transactions --all` → `2 lessons · 0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore` needed)
- `engine/digest.js` & cross-module audit → `149` unique terms across Modules 01–07 (`0` duplicates), body `47–95` words, max sentence `25` words, `0` em dashes, `0` straight quotes.
- Screenshots inspected across all 11 desktop steps (`1440×900`) and Step 8 phone size (`390×844`), including re-inspection after final edits; `/tmp/shots-review-m07b` deleted afterwards.
