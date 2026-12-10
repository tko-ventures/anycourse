# Review: `databases/isolation-levels`

Independent review of `content/databases/lessons/isolation-levels.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/databases/plan.md`, `content/databases/facts/db-reference.json`, earlier lessons (`acid-locking.js`, `mvcc-snapshots.js`, Modules 01–03), and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **Defaults & PostgreSQL 17.12 / InnoDB 8.4 behavior verified**: Confirmed `default_transaction_isolation = read committed` in `content/databases/facts/db-reference.json`, promotion of `READ UNCOMMITTED` to `READ COMMITTED` in PostgreSQL MVCC, per-statement vs per-transaction snapshots, `SELECT ... FOR UPDATE` / atomic `UPDATE` re-evaluation under `READ COMMITTED`, PostgreSQL `REPEATABLE READ` Snapshot Isolation blocking phantom reads and aborting concurrent same-row writers with SQLSTATE `40001` (contrasted with InnoDB 8.4 next-key gap locks), `SERIALIZABLE` SSI predicate tracking via `SIReadLock` in `pg_locks`, and full-transaction `40001` retry from `BEGIN`.
- **Cross-lesson term continuity verified**: Checked all `<span class="term">` definitions across Modules 01–03, `acid-locking.js`, and `mvcc-snapshots.js`; no previously defined terms (`lost update`, `MVCC`, `snapshot`, `tuple`, `row lock`, `deadlock`) are re-wrapped.
- **Next-lesson pointer verified**: Step 11 (`Recap`) `next` callout points to `Vacuum, Bloat & Transaction ID Wraparound`, matching `content/databases/subject.js`.
- **Step 9 (`Retry loop`) flow accuracy**: Removed the conflicting reverse `{ path: ['-t2ToDb'], kind: 'abort', rate: 0.4 }` flow on the teal `retry BEGIN` link so the diagram consistently depicts a clean retry reading fresh balances (`A=$0`, `B=$100`).

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **Glossary term capitalization & self-contained sentences (`engine/digest.js`)**:
  - **#6 (`Repeatable read`)**: Rewrote `<span class="term">Repeatable read</span>` mid-sentence as `At <span class="term">repeatable read</span>, PostgreSQL freezes a transaction’s snapshot at its first query, so every statement sees the same committed state.` (21 words).
  - **#7 (`Write skew`)**: Split into a 16-word narrative sentence plus a self-contained 22-word glossary sentence: `Disjoint updates allow <span class="term">write skew</span>, an anomaly where concurrent transactions read overlapping snapshots and modify separate rows to break an invariant.`
  - **#8 (`Serializable`)**: Rewrote mid-sentence as `SQL’s strictest isolation level is <span class="term">serializable</span>, committing concurrent transactions only when their result matches some serial one-by-one execution order.` (21 words).
  - Verified all 11 step bodies stay at 56–90 words, every sentence ≤ 23 words, zero em dashes, and typographic quotes/apostrophes outside SQL `<code>` literals.
- **Diagram geometry fix across Steps 1–11 (`accounts` log)**: `accounts` previously used `labelAt: 'top'` alongside `sub` text and top `marks`, causing every top `mark` stem (`$500`, `T2: $300 ABORT`, `A: $500→$300`, `$400 · -$100 lost`, `locked → $300`, `T1 ok · T2 40001`, `T1: A→$0`, `SIREAD · $0`, `A=$0`, `locked / SSI`) to cut straight through the `'accounts'` label and `sub` string. Switched `accounts` to `labelAt: 'left'` at `x = 714` (with `gate`, `db`, and `snap` shifted left 8 px to `x = 374` and concise `accounts` `sub` labels) so top and bottom marks render completely clear of labels while keeping ample horizontal margin for `gateToAcc`.

## 3. Quiz Changes

- **Q2**: Replaced option 3 (`'T2 should have set READ UNCOMMITTED so it could subtract $100 from T1’s uncommitted write'`, phrased as advice rather than a causal answer to `"Why is $100 lost?"`) with `'MVCC appends T2’s new tuple without checking row locks, leaving $400 visible while hiding T1'` (93 chars, matching options 0–2 at 91–99 chars).
- **Q3**: Tightened the stem so all three sessions (`Checkout T1`, `Settlement T2`, `Fraud Audit`) explicitly run at `REPEATABLE READ` and `T1` commits before `T2` updates `A` (if `T1` and `T2` had remained at `READ COMMITTED`, `T2` would wait and overwrite rather than aborting with SQLSTATE `40001`).
- **Q1, Q4, Q5**: Verified unambiguous single right answers, balanced option lengths, varied `answer` indices (`2, 1, 0, 3, 2`), and accurate `why` explanations.

## 4. Verification

- `npm run validate -- databases/isolation-levels` → `1 lessons checked, 11 steps · 0 errors · 0 warnings`
- `npm run facts -- databases` → `671 mentions of known names · 0 names not in databases/facts/db-reference.json`
- `npm run content -- databases/isolation-levels databases/vacuum-bloat --all` → `2 lessons · 0 likely mistakes (!) · 0 to review (·)` (0 `checks.ignore` needed for `isolation-levels`)
- `engine/digest.js` check → all 11 steps 56–90 body words, max sentence 23 words, 0 em dashes, all 7 `<span class="term">` glossary sentences lowercase mid-sentence and self-contained.
- Screenshots inspected across steps 1–11 (`1440×900`) and step 7 (`390×844` phone), re-verified after all edits; `/tmp/shots-review-m04b` deleted afterwards.
