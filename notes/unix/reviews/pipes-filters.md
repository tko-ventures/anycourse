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
