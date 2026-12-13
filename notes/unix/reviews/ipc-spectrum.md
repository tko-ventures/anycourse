# Review: `unix/ipc-spectrum`

Independent review of `content/unix/lessons/ipc-spectrum.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/unix/plan.md`, `content/unix/facts/unix-reference.json`, TAOUP Ch. 7 (pp. 200–211), and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **#3 (`Signals`) & #8 (`Shared mem`) illustrative latency labels**: Marked `8 µs (illustrative)` in #3 and `1 µs (illustrative)` in #8 to match the explicit `(illustrative)` markers already present in #1 (`4,500 µs`) and #7 (`650 µs`).
- **Verified TAOUP & POSIX facts**:
  - TAOUP Ch. 7 p. 202 (`taoup.pdf` PDF index 203): V7 / System III / early System V `signal()` reset handlers to `SIG_DFL` on fire, fixed by reliable non-resetting BSD / POSIX `sigaction()`.
  - TAOUP Ch. 7 p. 204: `AF_UNIX` (`AF_LOCAL`) uses pathname endpoints and supports `SCM_RIGHTS` FD passing; `socketpair(2)` creates unnamed local pairs.
  - TAOUP Ch. 7 pp. 210–211: Tanenbaum & van Renesse (*A Critique of the Remote Procedure Call Paradigm*) warning against opaque binary RPC.
  - `SIGHUP` (`1`), `SIGTERM` (`15`), `SIGKILL` (`9`), `O_CREAT | O_EXCL` verified against `unix-reference.json`; recap `next` callout matches `Processes vs Threads: Complexity Control First`.

## 2. Learnability, Glossary & Diagram Geometry

- **#3 (`Signals`) label separation (visual inspection)**: Initial desktop shot showed red signal diamond packets sitting directly on top of `SIGHUP (1)`, `SIGTERM (15)`, and `SIGKILL (9)` at `labelAt: 0.5`. Moved `sRender`, `sLint`, and `sPub` (`mid: 0.42`) to `labelAt: 0.72 / 0.75 / 0.75` so all three labels sit clear of both animated diamonds and each other.
- **#4 (`Pipes limit`) fail-marker clearance**: Moved `pubFail` (`no path`) from `labelAt: 0.5` to `0.22` so the red `✕` fail marker no longer overlaps the label.
- **Glossary uniqueness & prose**: Verified all 4 `<span class="term">` entries (`IPC` #1, `lockfile` #2, `Unix domain socket` #5, `Shared memory` #8) are unique across Modules 01–05; 0 em-dashes, 0 sentences > 25 words, all steps 50–80 body words.

## 3. Quiz Verification

- **Q1–Q4**: Tested `SIGKILL` leaving stale lockfiles, `SIGHUP` + System III `signal()` reset vs `sigaction()`, `AF_UNIX` + text protocol advantages over pipes/binary RPC, and shared-memory failure modes. Option lengths balanced (`ratio <= 1.27`); answer indices varied (`[1, 2, 0, 2]`).

## 4. Verification

- `npm run validate -- unix/ipc-spectrum` → `0 errors · 0 warnings`
- `npm run facts -- unix` → `349 mentions of known names · 0 names not in unix/facts/unix-reference.json`
- `npm run content -- unix/ipc-spectrum --all` → `0 likely mistakes (!) · 0 to review (·)`
- Screenshots inspected across steps 1–10 (`1440x900`) and step 7 (`390x844` dark); steps 3 and 4 re-shot and verified after edits; all `shots/unix--ipc-spectrum--*.png` deleted.

## Second-Pass Review Fixes (2026-12-13)

Applied findings from `notes/unix/second-pass/m05.md`:

- **Latencies, copy counts, and ordering (#1, #3, #4, #5, #6, #7, #10, Goal 3)**:
  - Marked scenario latencies and copy counts explicitly as illustrative across #1 (`4,500 µs and 2 buffer copies (illustrative)`), #3 (`2 µs with 0 data copies (illustrative)`), #4 (`5 µs ... and 2 kernel copies ... (illustrative)`), #5 (`6 µs (2 copies, illustrative)`), #6 (`copies to 3 and latency to 60 µs (illustrative)`), #7 (`about 4 kernel copies and 650 µs latency (illustrative LAN)`), and #10 (`~1 µs (illustrative)`).
  - Fixed latency ordering so `AF_UNIX` (`6 µs`) sits just above an anonymous pipe (`5 µs`), with signals at `2 µs` (`4500 → 2 → 5 → 6 → 60 → 650 → 1`, Recap at `6 µs`), and reworded #5 and Goal 3 (`"How Unix domain sockets match pipes while adding paths and FD passing"`) to explain that `AF_UNIX` matches pipe speed while adding pathname binding, duplex channels, and `SCM_RIGHTS` FD passing.
- **#5 (`Unix socket`) syscalls**: Fixed `AF_UNIX` creation vs binding (`created with socket(2) (AF_UNIX) and bound to a path with bind(2)`) and client connection (`connect(2)` to `/run/press.sock` instead of `open(2)`).
- **#6 (`Binary RPC`) attribution**: Clarified that Tanenbaum and van Renesse's RPC critique shows the local-call illusion breaking on pointers, parameters, and partial failures, while TAOUP adds version skew and monitoring resistance.
- **#2 (`Lock race`) & #10 (`Recap`) locks**: Separated atomic file creation (`open(2)` with `O_CREAT | O_EXCL`) from kernel-released `fcntl(2)`/`flock(2)` locks that do not go stale on `SIGKILL`, and fixed #10's summary wording so `O_CREAT | O_EXCL` is clearly the race fix and `fcntl(2)` locks are the stale-lock fix.
- **#3 (`Signals`) & Q2 `why` consistency**: Aligned both to say standard signals carry only their signal number with no byte payload and repeated signals can coalesce/merge into one delivery.
- **#9 (`Shm hazard`) partial crash isolation**: Changed crash isolation from `No` to `Partial` (`{ v: 'Partial', tone: 'warn' }`) — `press-lint`'s crash cannot kill `press-render`, though torn bytes in `shared pages` can crash it — and updated the #9 panel line to `! shared segment is a shared fault zone`, plus #9/#10 `changes` and Q4 `why`.
- **Quiz (Q1–Q3)**: Replaced implausible distractors in Q1 and Q3 with realistic Unix misconceptions, and balanced all three Q2 options to have two matching clauses of nearly equal length (67–69 chars).
- **Verification**:
  - `npm run validate -- unix/ipc-spectrum` → `0 errors · 0 warnings`
  - `npm run facts -- unix` → `620 mentions of known names · 0 names not in unix/facts/unix-reference.json`
  - `npm run content -- unix/ipc-spectrum --all` → `0 likely mistakes (!) · 0 to review (·)`
  - Inspected desktop (`1440x900`) screenshots for steps 3, 4, 5, 7, 9, 10 and dark phone (`390x844`) screenshots for steps 7, 9; verified #9 `Partial` metric chip and panel width; deleted all `shots/unix--ipc-spectrum--*.png`.
