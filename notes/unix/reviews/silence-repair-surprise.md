# Review: `unix/silence-repair-surprise`

Independent review of `content/unix/lessons/silence-repair-surprise.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/unix/plan.md`, `content/unix/facts/unix-reference.json`, `taoup.pdf` (Ch. 1 pp. 42–45, Ch. 11 pp. 325–327), `anycourse-unix-lab`, and desktop/phone screenshots (`1440x900`, `390x844` dark).

## 1. Facts & Continuity Fixes

- **#4 (Wild flags) `-f` convention error**: Fixed `"expecting --file, the Unix convention used by tar, awk, and tail"` → `"...used by tar, awk, and sed"`. Verified in `anycourse-unix-lab`: `tar -f` (`--file=ARCHIVE`), `gawk -f` (`--file=progfile`), and `sed -f` (`--file=script-file`) take a file argument, whereas `tail -f` means `--follow`.
- **#5 (Silence) metric explanation**: Added `"Warnings on stderr trim detection from 9,000 ms to 4,000 ms, though silent drops remain."` so the metric transition `detectMs: 9000 → 4000` is explained in the body text instead of appearing unexplained in `changes`.
- **#8 (Conventions) `changes` accuracy**: Updated `changes` (`~ Valid draft.md enters silent pipeline`, `~ Predictable CLI flags panel replaces exit status`, `~ Exit status 2 → 0`) to reflect the scene changes from Step 7.
- **#9 (Human TTY) `isatty()` accuracy**: Updated callout `"Tools like curl and grep check isatty(): rich feedback for humans on a TTY..."` → `"Tools like curl and git check isatty()..."` because `grep` checks `isatty(1)` for `--color=auto`, not progress feedback on `stderr`.
- **Verified shell & POSIX behaviors (`anycourse-unix-lab`)**:
  - `bash`: `(exit 2) | true` → `0`; `set -o pipefail; (exit 2) | true` → `2`; `set -o pipefail; (exit 2) | (exit 5) | true` → `5` (rightmost non-zero exit code).
  - `stderr` pipe check: `python3 -c 'import os; print(os.isatty(2))' 2>&1 | cat` → `False`.
  - TAOUP Rule of Least Surprise, Rule of Silence, Rule of Repair (`taoup.pdf` pp. 42–45, 325–327), POSIX FDs `0`/`1`/`2`, and next-lesson link (`Encapsulation, Coupling & Module Size`).

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **Glossary sentence precision (`engine/digest.js`)**:
  - **#3 (`exit code`)**: Replaced `"returns an exit code of 0, the numeric status a process hands its parent to report success"` (which conflated `exit code` with `0` only) with `"returns a zero exit code: the numeric status a process hands its parent, where 0 means success."`
  - **#4 (`Least surprise`)**: Replaced `"This breaks the least surprise principle..."` with `"Least surprise means interfaces should match what Unix users already expect, so existing habits and muscle memory stay safe."`
  - **#7 (`pipefail`)**: Replaced trailing `"instead"` with `"of a pipeline"` so the glossary sentence stands alone.
- **#4 (`op2pub` overlap & packet occlusion, visual inspection)**: Moved `op` (`x=705 → 595`) and `board` (`x=320 → 260`), and set `op2pub` to `toShift: -48, labelAt: 0.28` so the red link enters `press-publish` cleanly to the left of the `6 corrupt` pill and `-f (--force!)` is not obscured by the animated `fail` packet.
- **#8 (`p2err` label placement, visual inspection)**: Added `labelAt: 0.7` to `p2err` (`FD 2 (quiet)`) so it sits cleanly on the horizontal segment instead of touching the vertical elbow below `silent FD 1`.

## 3. Quiz Check

- **Q1–Q4**: Verified all 4 questions test scenario understanding (FD `1` stream pollution, exit `0` masking silent drops in CI, `set -o pipefail`, and `isatty()` on FD `2`), balanced option lengths (`Q1: 52/56/51`, `Q2: 54/52/50`, `Q3: 55/59/52`, `Q4: 52/52/51/58`), varied `answer` indices (`2, 0, 1, 3`), and clear `why` explanations. No edits needed.

## 4. Verification

- `npm run validate -- unix/silence-repair-surprise` → `1 lessons checked, 10 steps · 0 errors · 0 warnings`
- `npm run facts -- unix` → `104 mentions of known names · 0 names not in unix/facts/unix-reference.json` (across Module 01)
- `npm run content -- unix/silence-repair-surprise --all` → `1 lesson · 0 likely mistakes (!) · 0 to review (·)`
- Digest/style check (`engine/digest.js`) → all 10 steps 52–84 body words, 0 sentences > 25 words, 0 em dashes, all 5 `<span class="term">` definitions unique and self-contained.
- Screenshots inspected for all 10 steps (`1440x900`) plus Step 7 (`390x844` dark), re-verified after edits on Steps 4 and 8; all `shots/unix--silence-repair-surprise--*.png` deleted afterwards.

## Second-Pass Review Fixes (2026-12-13)

- **Steps 6–7 (`Repair`, `Pipefail`) (`exitOk` timeline consistency)**: Changed Step 6's pipeline `Exit status` metric from `'2'` (good) to `{ v: '0', tone: 'warn' }` with `changes: '~ press-parse exits 2, pipeline still reports 0'` (because `bash` without `pipefail` still reports `press-publish`'s trailing `0`), and moved `~ Exit status 0 → 2` into Step 7 when `set -o pipefail` takes effect.
- **Step 4 (`Wild flags`) & Step 5 `changes` (`-n` dry-run vs `--now`)**: Replaced the ambiguous `-f` (`--file` vs `--force`) collision (which conflicted with POSIX `rm -f`, `cp -f`, `mv -f`, `ln -f`) with an unambiguous `-n` collision (`press-publish -n` expecting a `make`/`rsync` dry run, where `-n` ran `--now`). Updated `op` (`sub: 'runs -n'`), `op2pub` (`label: '-n (--now!)'`), Step 4 tag (`'expected dry run'`), `Unexpected flag behavior` panel, Step 4–5 `changes` (`Operator passes -n` / `− Operator -n call`), and rewrote Step 4's callout without claiming short destructive flags are universally wrong, while preserving `Least surprise`'s self-contained `<span class="term">` definition and aligning with Step 8 (`-n dry run`) and Step 10.
- **Step 9 (`Human TTY`) (`curl` vs `git` `isatty()` accuracy)**: Rewrote the callout to explain that `git` checks `isatty()` on FD `2` (progress on a TTY, silence in a pipe) and explicitly note `curl` as a counter-example that prints its meter in pipes unless `-s` is passed.
- **Verification**:
  - `npm run validate -- unix/silence-repair-surprise` → `1 lessons checked, 10 steps · 0 errors · 0 warnings`
  - `npm run facts -- unix` → `618 mentions of known names · 0 names not in unix/facts/unix-reference.json`
  - `npm run content -- unix/silence-repair-surprise --all` → `1 lesson · 0 likely mistakes (!) · 0 to review (·)`
  - Screenshots inspected for Steps 1–10 (`1440x900`) plus Steps 4 and 7 (`390x844` dark); `shots/unix--silence-repair-surprise--*.png` removed afterwards.
