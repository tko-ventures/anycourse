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
