# Review: `unix/os-contrasts`

Independent review of `content/unix/lessons/os-contrasts.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/unix/plan.md`, `content/unix/facts/unix-reference.json`, `taoup.pdf` (Ch. 3, pp. 76–106), and desktop/phone screenshots (`1440x900`, `390x844` dark).

## 1. Facts & Continuity Fixes

- **#2 (Schema lock) metric & `changes` alignment**: Updated `"Adding a custom adapter takes 140 lines of glue code"` → `"Writing custom record adapters drives glue code to 140 LOC"` so the text aligns with total `glue: 140` (`20 → 140 LOC`) rather than implying a +140 delta. Normalized `changes` (`− press-view`, `+ text-search (blocked by schema mismatch)`).
- **#8 (Blind cat) packet & link semantics**: Changed `l3` (`cat → merged.out`) from `style: 'fail'` / `kind: 'fail'` (which renders packets dying halfway at a `✕`, contradicting `"the kernel stayed silent"`) to `style: 'dashed', tone: 'red', label: 'no error!'` with `pattern: ['bin', 'line']` so the diagram accurately shows incompatible bytes fusing into `merged.out` without kernel error.
- **Verified TAOUP Ch. 3 claims & next-lesson link**: Confirmed record-oriented OS characteristics (VMS expensive process spawn & file record types, `taoup.pdf` p. 88; IBM MVS 80-byte fixed-length records from punched cards, p. 99), single-user flat memory (classic MacOS weak internal boundaries, pp. 90–91), Unix `read(2)`/`write(2)` byte streams and magic numbers (p. 81), and `next` callout (`Silence, Repair & Least Surprise`).

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **Glossary sentence precision (`engine/digest.js`)**:
  - **#1 (`record-oriented`)**: Replaced `"On the record-oriented host (like classic VMS or IBM mainframes)..."` with `"A record-oriented OS (like classic VMS or IBM MVS) stores files in the kernel as structured records with enforced field layouts."`
  - **#4 (`file descriptor`)**: Replaced usage-only phrasing with a direct definition: `"A file descriptor is an integer handle representing an open file, pipe, or socket for uniform read(2) and write(2) calls."`
- **#6 (Boundaries) beginner clarity**: Changed `MMU walls` / `Unix MMU` to `memory walls` / `Unix walls` so beginner readers do not encounter an unexplained hardware acronym.
- **#2, #5, #8, #9 link label offsets (visual inspection)**:
  - Set `labelAt: 0.35` on `rw` (`put`) in #1–#2 so purple `bin` packets do not overlap `"put"`.
  - Set `labelAt: 0.25` on `s1`, `s2`, `s3` (`spawn`) in #5 so `cmd` packet rings do not cover `"spawn"`.
  - Set `labelAt: 0.25` on `l1`, `l2` (`bytes`) in #8 and `in1`, `in2` (`PNG`, `text`) in #9, plus moved `catTool` (`x=345 → 330`) and `badOut` (`x=620 → 635`) with `labelAt: 0.25` on `l3` (`no error!`) in #8 so labels stay clear of both packet markers and `merged.out`'s bounding box.

## 3. Quiz Changes

- **Q1, Q3, Q4 option length balance**: Tightened the right answer options in Q1 (`65 → 60` chars), Q3 (`69 → 61` chars), and Q4 (`69 → 59` chars) so none stand out by length (`Q1: 54/60/53/58`, `Q2: 60/58/61/54`, `Q3: 60/64/61`, `Q4: 52/58/53/59`). Verified `answer` indices (`1, 0, 2, 3`).

## 4. Verification

- `npm run validate -- unix/os-contrasts` → `1 lessons checked, 10 steps · 0 errors · 0 warnings`
- `npm run facts -- unix` → `104 mentions of known names · 0 names not in unix/facts/unix-reference.json` (across Module 01)
- `npm run content -- unix/os-contrasts --all` → `1 lesson · 0 likely mistakes (!) · 0 to review (·)`
- Digest/style check (`engine/digest.js`) → all 10 steps 48–85 body words, 0 sentences > 25 words, 0 em dashes, all 4 `<span class="term">` definitions unique and self-contained.
- Screenshots inspected for all 10 steps (`1440x900`) plus Step 6 (`390x844` dark), re-verified after edits on Steps 2, 5, 6, 8, 9; all `shots/unix--os-contrasts--*.png` deleted afterwards.
