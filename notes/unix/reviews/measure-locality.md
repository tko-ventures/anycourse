# Review: `unix/measure-locality`

Independent review of `content/unix/lessons/measure-locality.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/unix/plan.md`, `content/unix/facts/unix-reference.json`, `content/unix/lab/README.md`, `taoup.pdf`, and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **#3 (Non-existent TAOUP quote removed)**: Replaced the fabricated quoted adage `"Rule of thumb from TAOUP: “A profiler is worth a thousand guesses.”"` (absent from `taoup.pdf`) with an accurate reference to TAOUP Ch. 12 (p. 328, PDF p. 330): `"TAOUP Ch. 12 (p. 328) warns that intuition is a poor guide to bottlenecks, even in code you know well: run a profiler first and revert failed micro-tweaks."`
- **#4, #7, #8, #9 (RPC breakdown arithmetic fixed)**: Previously Steps 4, 7, 8 reported `400 tiny RPCs · 720 ms` (`400 × 1.8 ms = 720 ms`), which left `1,200 - 720 = 480 ms` of non-RPC work in Step 8, contradicting Step 9 dropping runtime from `1,200 ms` to `300 ms` by batching only those RPCs. Updated the illustrative RPC cost to `400 × 2.25 ms = 900 ms`, aligning:
  - **#7 (`3,200 ms`)**: `40%` disk seeks + `32%` cache misses (`72%` total stall) + `28%` serial RPCs (`900 / 3,200 = 28.1%`) = `100%`.
  - **#8 (`1,200 ms`)**: `75%` time in 400 asset RPCs (`900 / 1,200 = 75%`), leaving `300 ms` local work.
  - **#9 (`300 ms`)**: batching eliminates the `900 ms` serial RPC cost (`1,200 → 300 ms`, `12,000 / 300 = 40×`).
- **Lab & arithmetic verification**: Confirmed `strace -e trace=read -c` in `anycourse-unix-lab` (`262,146` `read(2)` calls at `bs=1` → `66` at `bs=4096` → `6` at `bs=65536`; `262,146 / 6 = 43,691×`; `(262,146 - 66) / 262,146 = 99.97%`), `12,000 → 11,880 ms` (`1.01×`), `12,000 / 4,000 = 3×`, `12,000 / 3,200 = 3.75×`, `12,000 / 1,200 = 10×`, and `next` callout to `Throughput vs Latency: Batching, Overlap & Caching`.

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **#9 (Sentence length)**: Split the 27-word sentence in Step 9 into two sentences (`maxSent = 22` words). All steps now have `59–94` body words and ≤ 25 words per sentence.
- **Glossary uniqueness**: Verified all 4 `<span class="term">` terms (`Rule of Optimization` #1, `profiling` #3, `nonlocality` #4, `syscall overhead` #5) are unique against Modules 01–06 and earlier Module 07 lessons.
- **#3–#9 (`toProf` label clearance)**: Set `labelAt: 0.72` on `toProf` (`press-build` → `strace / perf`) so `samples`, `trace`, `strace -c`, `perf stat`, and `verified` sit cleanly below the profiler box instead of colliding with midpoint amber packets.

## 3. Quiz Review

- **Q1–Q4**: Verified scenario grounding, balanced option lengths (`61–77` chars), varied `answer` indices (`[1, 0, 1, 2]`), and accurate `why` explanations.

## 4. Verification

- `npm run validate -- unix/measure-locality` → `0 errors · 0 warnings`
- `npm run content -- unix/measure-locality --all` → `0 likely mistakes (!) · 0 to review (·)`
- `npm run facts -- unix` → `0 names not in unix/facts/unix-reference.json`
- Inspected all 10 steps (`1440x900`), Step 4 (`--dark --size 390x844`), and re-verified Steps 3, 7, 8, 9 after edits; temporary PNGs deleted from `shots/`.
