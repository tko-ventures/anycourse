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

## Second-Pass Review Fixes (2026-12-13)

- **Steps 1–3 (`Two worlds`, `Schema lock`, `Heavy IPC`), `recZone`, `goal 1`, & Q1 (record-OS accuracy)**: Removed the inaccurate claim that the kernel blocks tools on an 80-byte record header. Updated Step 1 to describe OS-managed fixed/variable record structures that generic tools often cannot read as intended (`recZone` sub `'OS record formats'`), updated Step 2 (`Record formats foil generic tools`) to explain that the record library hands out fixed 80-byte records that tools cannot interpret (`sub: 'garbled read'`, tag `'opaque records'`, link `'80B records'`, metric `Records`), updated Step 3 `changes` (`Records → Locked`), and aligned Q1 + `why` + `goal 1` accordingly.
- **Step 4 (`Byte stream`), Q2, & Step 10 (`(2)` gloss & stream sockets)**: Narrowed `"Every file, pipe, and socket"` to `"Every file, pipe, and stream socket (TCP)"` in Step 4, Q2, and Step 10 (since datagram sockets keep message boundaries), and added a crisp first-use gloss for the `(2)` man-page section notation (`"In Unix notation, (2) marks manual section 2, kernel syscalls."`) right after `read(2)` and `write(2)` in Step 4 while keeping `file descriptor`'s `<span class="term">` sentence self-contained.
- **Step 6 (`Boundaries`), Step 7 (`changes`), & Q3 (`meta` metric, PIDs, MMU)**: Kept `meta: 'In-band'` in Step 6 (removing `In-band → UID/Perm` from Step 6 and updating Step 7 `changes` to `In-band → Header`), renumbered Step 6's `press-lint`/`press-send` PIDs from `411`/`412` to `420`/`421` so they do not collide with `grep`/`wc` in Step 5, and updated Q3 `why` to attribute crash isolation to each process's MMU-protected (memory management unit) address space.
- **Step 8 (`Blind cat`) & Q4 (`cat notes.txt cover.png`)**: Reversed the example to `cat notes.txt cover.png > merged.out` (since appending text after PNG's `IEND` chunk still leaves a valid PNG, whereas prepending text hides the PNG magic bytes so viewers reject it), swapped node/flow order (`notes.txt` + `cover.png`), updated `merged.out` to `keys: 'TTTTPP'`, `cells: { '4-5': 'abort' }`, `marks: [mark(4, 'buried PNG', 'red', 'bottom')]`, updated `Why the kernel stayed silent` panel lines, and updated Q4 + `why`.
- **Steps 9–10 (`Opt-in types`, `Recap`) (NDJSON self-description)**: Clarified `"NDJSON"` to `"NDJSON records with a version and type field"` in Step 9 and `"versioned NDJSON"` in Step 10.
- **Verification**:
  - `npm run validate -- unix/os-contrasts` → `1 lessons checked, 10 steps · 0 errors · 0 warnings`
  - `npm run facts -- unix` → `618 mentions of known names · 0 names not in unix/facts/unix-reference.json`
  - `npm run content -- unix/os-contrasts --all` → `1 lesson · 0 likely mistakes (!) · 0 to review (·)`
  - Screenshots inspected for Steps 1–10 (`1440x900`) plus Steps 6 and 8 (`390x844` dark); `shots/unix--os-contrasts--*.png` removed afterwards.
