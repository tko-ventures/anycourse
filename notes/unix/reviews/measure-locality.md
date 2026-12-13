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

## Second-Pass Review Fixes (2026-12-13)

Applied all findings from `notes/unix/second-pass/m07.md`:

- **#4, Q2, & #10 (`strace` overhead vs untraced time & mode-switch phrasing)**: Updated Step 4 body and Recap bullet 3 to distinguish `~0.12 s` untraced runtime (still roughly `1,000×` the 64 KiB run) from `3.30 s` reported under `strace -e trace=read -c`. Rewrote Q2 stem, option 0 (`Paying a user→kernel→user crossing for every single byte`), and `why` to describe syscalls as mode switches rather than context switches and note `strace` tracer inflation.
- **#6 (Pipe capacity vs readahead default)**: Updated Step 6 body to state that `65,536 B` (`64 KiB`) matches Linux's default `64 KiB` pipe capacity, while noting that readahead defaults to `128 KiB`.
- **#4 (`nonlocality` TAOUP scope)**: Clarified in Step 4 that TAOUP Ch. 12 (pp. 330–331) defines `nonlocality` across the memory hierarchy (CPU cache, RAM, disk), with the same penalty extending to kernel crossings and network round trips (p. 331).
- **#3 (`gprof` citation & callout attribution)**: Updated Step 3 body to cite TAOUP Ch. 12 (p. 328) and Ch. 15 (p. 410, naming `gprof`) and frame `strace -c` and `perf` as modern Linux equivalents; updated Step 3 callout to reflect TAOUP Ch. 12 (p. 328) without attributing `"revert failed micro-tweaks"` to the book.
- **Q3 (`2,300 ms` local stall arithmetic)**: Fixed Q3 stem from `2,900 ms` to `2,300 ms`, matching Step 7 (`3,200 ms - 900 ms RPCs = 2,300 ms`).
- **#3 panel (`~8%` RPC breakdown)**: Rebalanced Step 3's `perf + strace breakdown` panel from `62/30/6/2` to `62/28/~8/2` (`900 / 12,000 = 7.5% ≈ 8%`).
- **#7 & #8 (`off-CPU + perf` attribution)**: Retitled Step 7 and Step 8 profiler sublabels, link labels (`perf + strace`), and panels (`off-CPU + perf profile` and `off-CPU + perf (after locality fix)`), attributing disk seek and RPC waits to `strace -T` while keeping `cache misses (perf stat)` for on-CPU `perf`.
- **#10 (`next` callout alignment)**: Updated Recap `next` callout to accurately summarize `throughput-latency`: `"How batching, overlap, and caching cut latency and raise throughput, and where each one bites."`
- **Verification**:
  - `npm run validate -- unix/measure-locality` → `10 steps · 0 errors · 0 warnings`
  - `npm run facts -- unix` → `622 mentions of known names · 0 names not in unix/facts/unix-reference.json`
  - `npm run content -- unix/measure-locality --all` → `1 lesson · 0 likely mistakes (!) · 0 to review (·)`
  - Visual inspection passed for desktop (`1440×900`) Steps 3, 4, 7, 8, 9 and phone (`390×844` dark) Step 7; temporary `shots/unix--measure-locality--*.png` files deleted.
