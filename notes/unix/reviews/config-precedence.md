# Review: `unix/config-precedence`

Independent review of `content/unix/lessons/config-precedence.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/unix/plan.md`, `content/unix/facts/unix-reference.json`, `content/unix/lab/README.md`, `taoup.pdf`, and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **#9 (`-a` to `-z` page range)**: Updated TAOUP Ch. 10 citation from `(pp. 277–286)` to `(pp. 277–283)`. Verified in `taoup.pdf` (PDF pp. 279–285) that *The -a to -z of Command-Line Options* runs through book p. 283, while pp. 284–286 cover *How to Choose among the Methods* and *Case Study: The XFree86 Server*.
- **#8 (Classic vs modern env vars)**: Clarified that `EDITOR`, `VISUAL`, `PAGER`, and `TERM` reflect TAOUP Ch. 10 (pp. 272–275), whereas `TMPDIR` and `LC_ALL` are POSIX conventions and `XDG_CONFIG_HOME` and `NO_COLOR` are modern Unix conventions (not in 2003 TAOUP).
- **#2 (Boolean state count accuracy)**: Adjusted `"4,096 untested states"` to `"4,096 states, leaving most untested"` (panel: `"4,096 states (untested)"`) so it does not claim literally zero states are tested.
- **Verified arithmetic, defaults & lab behavior**: `2 × 2 = 4` (#1), `2^10 = 1,024` and `4 × 1,024 = 4,096` (#2), `2 × 4 = 8` (#5). Verified `getopt` `--` end-of-options sentinel in `anycourse-unix-lab` (`python3 -c "import getopt; print(getopt.gnu_getopt(['-v', '--', '-draft.md'], 'v'))"` → `[('-v', '')], ['-draft.md']`), `.netrc` `0600` convention, and `next` callout to `Unix Interface Design Patterns`.

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **#1 (Sentence length)**: Tightened the 26-word sentence in Step 1 to 22 words so every non-recap step stays ≤ 25 words per sentence (`51–70` body words across #1–#9).
- **Glossary uniqueness**: Verified all 4 `<span class="term">` terms (`run-control file` #3, `environment variable` #3, `dotfile` #5, `end-of-options sentinel` #9) are unique against Modules 01–06 and defined inline.
- **#6 (Node label consistency & link clearance)**: Changed the `dotfile` node in Step 6 from `~/.config/pressroom` (`sub: '3. ~/.pressroomrc (0644)'`) to `label: '~/.pressroomrc'`, `sub: '3. user dotfile (0644)'` so it matches the step prose and panel. Adjusted `leakLink` to `mid: 0.52, labelAt: 0.72` so the `0644 read` label sits cleanly beside `Local reader` away from the `layers 1–4` elbow and packet.

## 3. Quiz Review

- **Q1–Q4**: Verified scenario grounding, balanced option lengths (`55–75` chars), varied `answer` indices (`[1, 2, 0, 1]`), and accurate `why` explanations.

## 4. Verification

- `npm run validate -- unix/config-precedence` → `0 errors · 0 warnings`
- `npm run content -- unix/config-precedence --all` → `0 likely mistakes (!) · 0 to review (·)`
- `npm run facts -- unix` → `0 names not in unix/facts/unix-reference.json`
- Inspected all 10 steps (`1440x900`), Step 9 (`--dark --size 390x844`), and re-verified Step 6 after final edit; temporary PNGs deleted from `shots/`.
