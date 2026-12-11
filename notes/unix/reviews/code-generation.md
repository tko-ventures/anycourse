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
