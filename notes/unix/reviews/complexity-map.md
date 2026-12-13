# Review: `unix/complexity-map`

Independent review of `content/unix/lessons/complexity-map.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/unix/plan.md`, `content/unix/facts/unix-reference.json`, `taoup.pdf`, earlier lessons, and desktop/phone screenshots.

## 1. Facts & Continuity Check

- **TAOUP Ch. 13 verification (`taoup.pdf` PDF pp. 338–344 = book pp. 336–342)**:
  - Three sources (`Implementation`, `Interface`, `Codebase size`, p. 336) and three tradeoff traps (`manularity`, `blivet`, `adhocity`, p. 337) verified.
  - Figure 13.1 (p. 341) inspected directly via rendered PDF page: rows top-to-bottom (`Accidental`, `Optional`, `Essential`), columns left-to-right (`Codebase size`, `Implementation complexity`, `Interface complexity`), middle Optional cell `"EVERYTHING ELSE!"`, and the three accidental cells (`SPOT rule`, `Premature optimization`, `non-orthogonality`) match the lesson’s 3×3 diagram and prose.
  - `"When Simplicity Is Not Enough"` / `"mere hair shirt"` and cutting essence via epiphany verified on p. 342.
- **Arithmetic & `changes` check**: Verified `18 + 3 = 21` bugs (#1–#2); `3` Essential (`1` bug) + `4` Optional (`3` bugs) + `5` Accidental (`17` bugs) = `12` items, `21` bugs (#3); `21 - 6 = 15` (#4); `15 - 5 = 10` (#5); `10 - 6 = 4` (#6); `4 - 2 = 2` (#7); `2 - 1 = 1` (#8); `1 + 1 = 2` (#9). Recap `next` callout matches `The Right Size of Software: Five Editors`.

## 2. Learnability, Glossary & Visual Inspection

- **Glossary uniqueness**: Verified `<span class="term">` terms (`Essential complexity`, `Optional complexity`, `Accidental complexity`) have zero duplicates with Module 01 or earlier Module 02 lessons.
- **Style check**: All 10 steps stay within 57–71 body words, max sentence length 23 words (<25), 0 em dashes, 0 straight quotes.
- **Visual inspection**: Inspected steps 1–10 (`1440x900`) and step 3 (`390x844` dark). All 3×3 boxes, tags, and notes fit inside their zones cleanly without overlaps.

## 3. Quiz Changes

- **Q3**: Balanced option lengths (`61 / 62 / 64 / 65` stripped chars, previously `73 / 53 / 64 / 65`).
- **Q4 formatting & balance**: Replaced literal markdown backticks `` `--dry-run` `` with `<code>--dry-run</code>` in `q` and all four `options` (consistent with HTML rendering in the quiz card), and balanced option lengths (`75 / 80 / 75 / 75` stripped chars, previously `88 / 104 / 83 / 77`).
- **Q1–Q4**: Verified single unambiguous right answers and varied `answer` indices (`1, 0, 2, 1`).

## 4. Verification

- `npm run validate -- unix/complexity-map` → `0 errors · 0 warnings`
- `npm run facts -- unix` → `109 mentions of known names · 0 names not in unix/facts/unix-reference.json`
- `npm run content -- unix/complexity-map --all` → `0 likely mistakes (!) · 0 to review (·)`
- Screenshots inspected across steps 1–10 and phone step 3; PNGs deleted from `shots/`.

## Second-Pass Review Fixes (2026-12-13)

- **Steps 3–10 Optional row & Step 7 prose (`complexity-map.js`)**: Corrected TAOUP Fig. 13.1 / p. 342 classification so the middle Optional cell (`IMPLEMENTATION`) holds genuine optional implementation complexity (`Everything else`: `legacy v1 compat`, `1 item · 2 bugs`, trimmed in Step 7 to `v1 compat cut`, `0 items · -2 bugs`), while user-facing convenience UX (`preview + --verbose`, `2 items · 1 bug`) sits in `INTERFACE` (`Convenience UX`) and absorbs the Step 8 hair-shirt / manularity cut (`UX features cut`) before restoration in Step 9. Updated Step 7 prose to state that the middle Optional cell, implementation, is driven by “everything that touches a project.”
- **Steps 2, 3–6, & `clearedAccRow` (`complexity-map.js`)**: Unified the parser count and subsystem across Step 2 (`copy-pasting the theme config parser into two tools`), Steps 3–5 (`2 dup theme-cfg parsers`), and Step 6 / `clearedAccRow` (`press-export` and `press-preview` theme-config parsers folded into `press-theme-cfg`, explicitly distinct from core's `press-cfg` in `modularity-size`). Updated `changes` arrays to match every label and item diff.
- **Step 8 prose (`complexity-map.js`)**: Replaced `run dot and manual diffs by hand` with `re-render previews and diff traces by hand` so no unintroduced tool (`dot`) appears.
- **Q1 (`complexity-map.js`)**: Shortened correct option 1 to `Blivet: shrinking code size by making it undebuggable.` (54 chars, balanced with 58 / 61 / 64 chars so it is no longer the longest option).
- **Verification**:
  - `npm run validate -- unix/complexity-map` → `0 errors · 0 warnings`
  - `npm run facts -- unix` → `618 mentions of known names · 0 names not in unix/facts/unix-reference.json`
  - `npm run content -- unix/complexity-map --all` → `0 likely mistakes (!) · 0 to review (·)`
  - Screenshots inspected for Steps 2, 3, 6, 7, 8, 9, 10 (`1440x900`) and Step 3 (`390x844 --dark`); all clean and deleted from `shots/`.
