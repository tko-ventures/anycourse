# Review: `unix/pipes-filters`

Independent review of `content/unix/lessons/pipes-filters.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/unix/plan.md`, `content/unix/facts/unix-reference.json`, `content/unix/lab/README.md`, `anycourse-unix-lab` live container measurements, TAOUP Ch. 7 (pp. 188–197), and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **#1 (`Load-all`) illustrative memory clarity**: Clarified `"In this example, a 1 MiB daily export uses 18 MiB peak RAM"` and added that every line stays pinned in memory until exit, framing the 1 MiB baseline clearly as an example alongside the measured 27 MiB lab numbers in #2–#3.
- **#9 (`Exit 141`) zone vs writer state consistency**: `shellZone` previously displayed `sub: 'PIPESTATUS: [141, 0]'` while `grepBox` showed `handles EPIPE → 0` and `Exit status` read `0`. Updated `shellZone` `sub` to `'EPIPE caught or 141 allowed'` so the zone, `grepBox`, panel, and metric agree.
- **Verified lab & arithmetic claims**:
  - `docker exec anycourse-unix-lab`: `getconf PIPE_BUF /` → `4096`; `fcntl(w, 1032)` (`F_GETPIPE_SZ`) → `65536` (`64 KiB`); `kill -l SIGPIPE` → `13`; `yes | head -n 1 >/dev/null; echo "${PIPESTATUS[0]}"` → `141` (`128 + 13`).
  - `node -e` vs `content/unix/lab/README.md`: `158,572 KiB / 1024 = 154.86 MiB` (`~155 MiB`), `2,984 KiB / 1024 = 2.91 MiB` (`~2.9 MiB`), `158572 / 2984 = 53.14` (`53x`), `64 - 16 = 48 KiB` free, `3,072 + 5,120 = 8,192 B` (`8 KiB` in #7).
  - Verified next-lesson pointer (`Wrappers, Co-Processes & Bernstein Chaining`) matches `content/unix/subject.js`.

## 2. Learnability, Glossary & Diagram Geometry

- **Sentence-length & word-count tightening**: Split 27–28 word sentences in **#4** (`FD wiring`) and **#8** (`SIGPIPE`) into pairs of ≤ 18-word sentences, and expanded **#1** (44 → 55 words) and **#10** (46 → 52 words) into the 50–110 word range.
- **Glossary uniqueness**: Verified all 4 `<span class="term">` definitions (`pipe` #3, `Backpressure` #6, `PIPE_BUF` #7, `SIGPIPE` #8) are unique across Modules 01–05.
- **Diagram & `changes` check**: Inspected all 11 desktop PNGs (`1440x900`), step 4 dark phone PNG (`390x844`), and re-verified step 9 after editing; zero node/link overlaps.

## 3. Quiz Verification

- **Q1–Q5**: Tested scenario understanding across load-all vs streaming RAM, unclosed shell write FD stalling EOF, `64 KiB` backpressure, `PIPE_BUF` (`4096` B) interleaving, and `SIGPIPE` (`13` → `141`) under `pipefail`. Option lengths balanced (`ratio <= 1.11`); answer indices varied (`[1, 0, 2, 3, 1]`).

## 4. Verification

- `npm run validate -- unix/pipes-filters` → `0 errors · 0 warnings` (with Module 05 batch: `4 lessons checked, 41 steps · 0 errors · 0 warnings`)
- `npm run facts -- unix` → `349 mentions of known names · 0 names not in unix/facts/unix-reference.json`
- `npm run content -- unix/pipes-filters --all` → `0 likely mistakes (!) · 0 to review (·)`
- Screenshots inspected across steps 1–11 (`1440x900`) and step 4 (`390x844` dark); step 9 re-shot and verified after edit; all `shots/unix--pipes-filters--*.png` deleted.

## Second-Pass Review Fixes (2026-12-13)

Applied findings from `notes/unix/second-pass/m05.md` and cross-lesson consistency checks:

- **#4 (`FD wiring`, `steadyLinks`, #8, #9)**: Relabeled `a2g` (`archive.txt` → `grep`) from `FD 0` to `open() → FD 3` across `steadyLinks` (#3–#6, #11), #8, and #9 because `grep -F alpha archive.txt` takes a filename argument and opens the file itself on FD `3` rather than reading FD `0`. Added the missing parent-close rule in #4 body (`"The parent shell closes both of its copies too; otherwise awk never sees EOF."`), explained `grep` opening `archive.txt` on FD `3`, and added `5. shell: close(r, w)` to the #4 panel.
- **#7 (`PIPE_BUF`)**: Replaced the deterministic claim that Worker 2's 5,120-byte write `"splits around it"` with `"so the kernel may split it around A"` and noted that on Linux interleaving typically happens when the writer must wait for buffer space.
- **#8 (`SIGPIPE`)**: Corrected `$?` vs `PIPESTATUS` so #8 states that `grep` gets `SIGPIPE` with exit status `141` (`${PIPESTATUS[0]}`), while `$?` in a default pipeline still returns `head`'s `0` (`Exit status` metric updated to `'0 (grep 141)'`, panel updated to `# PIPESTATUS=[141, 0], $? is 0`, `g2p` link relabeled `'SIGPIPE'`).
- **#9 (`Exit 141`)**: Removed the false claim that handling `EPIPE` makes `grep` exit `0` (`grep` only sees `EPIPE` when ignoring `SIGPIPE` and exits `2`). Updated #9 to explain that `set -o pipefail` surfaces `141` (`Exit status` metric `141`, `shell` sub `PIPESTATUS: [141, 0]`, `grep` sub `exit 141 allowed` with `SIGPIPE (13)` tag), and advised checking `PIPESTATUS` to allow `141` only upstream of `head`. Updated #10 `changes` lines accordingly.
- **#10 (`Deadlock`)**: Aligned deadlock mitigation in #10 callout, panel (`# fix: lockstep, poll(2), or DAG`), #11 recap, and Goal 6 with `bernstein-chaining` Step 9 (lockstep request/reply protocol, `poll(2)`/`select(2)` multiplexing, or one-way chain).
- **Quiz (Q1 & Q3)**: Replaced implausible distractors in Q1 (`memory-mapped copy` and `awk pauses until grep finishes`) and Q3 (`buffers unwritten lines in its own heap` and `spins in a non-blocking write(2) retry loop`) while keeping option lengths balanced.
- **Verification**:
  - `npm run validate -- unix/pipes-filters` → `0 errors · 0 warnings`
  - `npm run facts -- unix` → `624 mentions of known names · 0 names not in unix/facts/unix-reference.json`
  - `npm run content -- unix/pipes-filters --all` → `0 likely mistakes (!) · 0 to review (·)`
  - Inspected desktop (`1440x900`) screenshots for steps 3, 4, 5, 6 (also used for `content/unix/banner.png`), 8, 9, 10, 11 and dark phone (`390x844`) screenshots for steps 4, 6, 9; verified `open() → FD 3`, 5-line #4 panel, and #9 layout; deleted all `shots/unix--pipes-filters--*.png`.
