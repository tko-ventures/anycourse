# Review: `unix/processes-vs-threads`

Independent review of `content/unix/lessons/processes-vs-threads.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/unix/plan.md`, `content/unix/facts/unix-reference.json`, TAOUP Ch. 7 (pp. 189–190, 211–214), and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **#5 (`Crash blast`) em-dash removal**: Removed the em-dash from `“Threads — Threat or Menace?”` in the callout, rewriting cleanly to `"TAOUP Ch. 7 (pp. 211–212) warns that threads discard hardware memory protection between subsystems."` (0 em-dashes across the entire lesson).
- **#6 (`Partition`) TAOUP page refinement**: Updated citation from `pp. 212–214` to `pp. 213–214`, matching where *Process Partitioning at the Design Level* begins in `taoup.pdf` (PDF index 214 = book p. 213).
- **#8 (`2026 bridge`) Rust failure-mode precision**: Changed panel line `! pointer leaks/panics still share` to `! panics or OOM still crash all`, matching safe Rust semantics and Quiz Q5.
- **#9 (`Read-only`) & #10 (`Recap`) `changes` accuracy**: Fixed #9 `changes` (`worker-1, worker-2` → `press-parse, press-lint`) and updated #10 `changes` to include `worker-3, worker-4` and `~ press-parse → worker-1, press-lint → worker-2`.
- **Verified TAOUP citations & next-lesson link**: Ch. 7 pp. 189–190 (*Separating Complexity Control from Performance Tuning*) in #1, pp. 211–212 in #5, pp. 213–214 in #6 and #9; recap `next` callout matches `Minilanguages: Choosing the Right Power`.

## 2. Learnability, Glossary & Diagram Geometry

- **Glossary uniqueness & prose**: Verified all 4 `<span class="term">` entries (`address space` #2, `data race` #3, `mutex` #4, `process partitioning` #6) are unique across Modules 01–05; 0 sentences > 25 words, 0 em-dashes, 0 straight quotes.
- **Diagram inspection**: Inspected all 10 desktop PNGs (`1440x900`) and step 8 dark phone PNG (`390x844`), and re-verified step 8 after editing; all boxes, zones, panels, and links render cleanly without overlap.

## 3. Quiz Changes

- **Q2 & Q4 option rotation for answer variety**: Quiz answers were `[0, 0, 1, 1, 1]` (index `2` never used). Rotated Q2 options (answer `0 → 2`) and Q4 options (answer `1 → 2`) without altering option text so `answer` spans all positions (`[0, 2, 1, 2, 1]`).
- **Q1–Q5 quality**: Option lengths balanced (`ratio <= 1.21`), each testing scenario understanding with clear `why` explanations.

## 4. Verification

- `npm run validate -- unix/processes-vs-threads` → `0 errors · 0 warnings`
- `npm run facts -- unix` → `349 mentions of known names · 0 names not in unix/facts/unix-reference.json`
- `npm run content -- unix/processes-vs-threads --all` → `0 likely mistakes (!) · 0 to review (·)`
- Screenshots inspected across steps 1–10 (`1440x900`) and step 8 (`390x844` dark); step 8 re-shot and verified after edit; all `shots/unix--processes-vs-threads--*.png` deleted.

## Second-Pass Review Fixes (2026-12-13)

Applied findings from `notes/unix/second-pass/m05.md`:

- **#4 (`Mutex wait`) wall-time phrasing**: Changed panel line `! 48% CPU time spent waiting` to `! threads blocked 48% of wall time` (blocked threads sleep in the kernel rather than burning CPU time).
- **#7 (`Event loop`) thread overhead & 4-worker consistency**:
  - Replaced `"while 10,000 threads thrash locks"` with `"10,000 threads each cost a stack and scheduler overhead, and any shared state needs locks."`
  - Restored all four worker processes (`proc 1`–`proc 4` / `worker-1`–`worker-4`) in the #7 diagram alongside `Clients` and `Event loop` so the scene matches the 4-worker cast and Quiz Q4 (`"four cores"`), and explained why throughput triples from `800` to `2,400 req/s` (`"Because workers no longer block on slow clients"`). Updated #7 and #8 `changes` accordingly.
- **#8 (`2026 bridge`) & #10 (`Recap`) Go channels / Rust failure modes**:
  - Corrected the claim that Go CSP channels eliminate data races (`cutting races to 0`) — Go's compiler does not forbid sharing pointers or captures, so Go relies on `-race`. Changed `Data races` metric in #8 to `'Fewer'` (`warn`), updated Go zone sub to `'1 process · check with -race'`, marked `2%` channel overhead as `(illustrative)`, updated #8/#9 `changes` (`0 → Fewer`, `Fewer → 0`), and updated #10 recap and Goal 5 (`How Go channels and Rust ownership help tame thread races`).
  - Refined Rust failure modes in #8 (`! abort, OOM or unsafe crash all`, zone sub `1 process · 0 safe races`, body `Safe Rust's ownership`) and Q5 (`An abort, OOM, or memory bug in unsafe code still brings down the whole process`) so normal `panic=unwind` in a spawned thread is not conflated with process-killing abort/OOM/`unsafe` memory corruption.
- **#9 (`Read-only`) TAOUP Ch. 7 pp. 213–214 fidelity**: Rewrote to reflect what TAOUP actually says — threads are a last-resort performance hack to try only after shared memory, `SIGIO`, or `poll(2)`/`select(2)`, and when used, sharing only read-only data keeps locking near zero.
- **Quiz (Q3)**: Shortened the correct option to `"Process boundaries contain memory bugs and keep interfaces narrow"` (65 chars), removed `"always"`/`"cannot"` tells from distractors, and replaced distractors with plausible TAOUP-era claims (60–64 chars).
- **Verification**:
  - `npm run validate -- unix/processes-vs-threads` → `0 errors · 0 warnings`
  - `npm run facts -- unix` → `620 mentions of known names · 0 names not in unix/facts/unix-reference.json`
  - `npm run content -- unix/processes-vs-threads --all` → `0 likely mistakes (!) · 0 to review (·)`
  - Inspected desktop (`1440x900`) screenshots for steps 4, 7, 8, 9 and dark phone (`390x844`) screenshots for steps 7, 8; verified the restored 4-worker #7 layout and #8 panel fit; deleted all `shots/unix--processes-vs-threads--*.png`.
