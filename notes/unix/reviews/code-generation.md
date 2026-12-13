# Review: `unix/code-generation`

Independent review of `content/unix/lessons/code-generation.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/unix/plan.md`, `content/unix/facts/unix-reference.json`, `taoup.pdf` (Ch. 1, Ch. 9 & Ch. 15), and desktop/phone screenshots.

## 1. Facts & TAOUP Citation Fixes

- **#6 page citation**: Updated `TAOUP Ch. 15 (pp. 391–396)` → `TAOUP Ch. 15 (pp. 392–396)` (`yacc and lex` starts on p. 392; `Glade` concludes on p. 396).
- **Verified arithmetic, terms & continuity**:
  - Step 1: `120 + 90 + 45 + 105 = 360` LOC.
  - Step 2: `130 + 100 + 45 + 105 = 380` LOC (`+20` LOC).
  - Step 3: `24 + 76 = 100` LOC; `120 + 60 = 180 ms`.
  - Step 5: `18 + 76 = 94` LOC.
  - Step 6 & 9: `18 + 58 = 76` LOC.
  - Step 8: `18 + 420 = 438` LOC.
  - All 3 `<span class="term">` terms (`canonical spec`, `code generator`, `table generation`) are unique across Modules 01–06; recap `next` callout points accurately to **Polyglot Craft: Glue Languages & Native Cores**.

## 2. Diagram & Visual Inspection

- **#8 (`Two traps`) overlapping link separation**: `lHotfix` (`Maintainer → parser.c`) previously overlapped the horizontal entry segment of `lC` (`gen-press → parser.c`). Added `toShift: -10` on `lHotfix` and `toShift: 10` on `lC` so both arrows arrive cleanly separated at `parser.c`.
- **Prose & screenshots**: All 10 steps have 43–84 body words, max sentence length 25 words, 0 em dashes, and 0 straight quotes. Inspected steps 1–10 (`1440x900`) and step 6 (`390x844` dark) plus re-shot step 8.

## 3. Quiz Changes

- **Q3 & Q4 option length balance**: Tightened Q3 option 3 (79 → 67 chars) and Q4 option 0 (74 → 71 chars) to match distractor lengths (`[73,64,60,70]`, `[67,69,76,74]`, `[63,69,67,67]`, `[71,71,69,69]`; `answers: [1, 2, 3, 0]`).

## 4. Verification

- `npm run validate -- unix/code-generation` → `10 steps · 0 errors · 0 warnings`
- `npm run facts -- unix` → `406 mentions of known names · 0 names not in unix/facts/unix-reference.json`
- `npm run content -- unix/code-generation --all` → `0 likely mistakes (!) · 0 to review (·)`
- Screenshots inspected before and after edits; `shots/unix--code-generation--*.png` deleted afterwards.

## Second-Pass Review Fixes (2026-12-13)

- **#4, Q2, Goal 3 & Recap (`ascii` case study)**:
  - Rewrote Step 4 (`ascii files`), Q2, Goal 3, and the Step 10 recap bullet so `ascii` accurately describes keeping `splashscreen` (verbatim as displayed) and `nametable` as two plain data files converted to `splashscreen.h` (`puts(...)`) and `nametable.h` (C initializer) by one-line `sed` rules in the `Makefile` (TAOUP Ch. 9, pp. 259–262).
  - Removed the claim that generating C tables from plain data "guarantees that CLI help matches accepted flags" from Step 4’s callout, and updated Q2’s answer and `why` to match.
- **#8 (`make` hotfix behavior)**:
  - Corrected Step 8 (`Two traps`) and `parser.c`’s tag/panel from `"wiped on make!"` to `"lost on next regen"` because editing `parser.c` makes it newer than `schema.spec`, so the patch survives `make` and vanishes silently on the next spec edit or clean build.
- **#6 (`Glade` vs `lex`/`yacc` on `parser.c`)**:
  - Updated Step 6 (`Glade/yacc`) to keep `Glade` in the TAOUP Ch. 15 example while having Pressroom adopt `lex`/`yacc` for `parser.c`, with `gen-press` emitting `.l`/`.y` specs from `schema.spec` (keeping `1` Truth file and `76` Hand-written LOC accurate).
- **#9 & `steadyScene` (full-build timing consistency)**:
  - Fixed the full spec rebuild timing in Step 9 (`Clean gen`) and `steadyScene` from `180 ms` to `210 ms` to stay consistent with Step 6’s `lex`/`yacc` build cost while incremental `make` stays `95 ms`.
- **Illustrative numbers & self-contained term definitions**:
  - Marked invented scenario LOC counts and build timings (`ms`) as illustrative across Steps 1–9, panels, and `steadyScene`.
  - Split `TAOUP Ch. ...` citations into separate sentences before `<span class="term">code generator</span>` (Step 3) and `<span class="term">table generation</span>` (Step 5) so glossary definitions extract cleanly as self-contained sentences.
- **Verification**:
  - `npm run validate -- unix/code-generation` → `10 steps · 0 errors · 0 warnings`
  - `npm run facts -- unix` → `618 mentions of known names · 0 names not in unix/facts/unix-reference.json`
  - `npm run content -- unix/code-generation --all` → `0 likely mistakes (!) · 0 to review (·)`
  - Inspected desktop (`1440x900`) screenshots for Steps 1–10 and dark phone (`390x844`) screenshots for Steps 6 and 8; deleted `shots/unix--code-generation--*.png` afterward.
