# Review: `unix/data-driven`

Independent review of `content/unix/lessons/data-driven.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/unix/plan.md`, `content/unix/facts/unix-reference.json`, `taoup.pdf` (Ch. 1 & Ch. 9), and desktop/phone screenshots.

## 1. Facts & TAOUP Citation Fixes

- **#4 page citation**: Updated `TAOUP Ch. 9 (pp. 249–252)` → `TAOUP Ch. 9 (pp. 251–252)` (*Case Study: ascii* starts on p. 251).
- **#5 page citation**: Updated `TAOUP Ch. 9 (pp. 252–255)` → `TAOUP Ch. 9 (pp. 252–253)` (*Case Study: Statistical Spam Filtering* spans pp. 252–253).
- **#7 page citation & sentence length**: Updated `TAOUP Ch. 9 (pp. 255–258)` → `TAOUP Ch. 9 (pp. 253–259)` (*Case Study: Metaclass Hacking in fetchmailconf* starts on p. 253 and concludes on p. 259) and split the 26-word first sentence into two crisp sentences (≤ 18 words each).
- **Verified arithmetic, terms & continuity**: `60 + 80 = 140` LOC in Step 9; all 4 `<span class="term">` terms (`data-driven programming`, `lookup table`, `introspection`, `metaclass`) are unique across Modules 01–06; recap `next` callout points accurately to **Code Generation & Single Source of Truth**.

## 2. Metrics & Visual Inspection

- **#4 (`ascii tool`), #8 (`Table trap`), #9 (`Right split`) metric tones**:
  - Step 4 previously flashed red `bad` chips for `Logic branches: 4` and `Code size: 120 LOC` when switching from Pressroom to the `ascii` case study; set `{ tone: 'good' }` to reflect a compact 128-entry table engine.
  - Step 8 previously flashed green `good` chips for `2` branches and `95` LOC even though control flow was buried inside cryptic table bitmasks; set `{ tone: 'warn' }`.
  - Step 9 (`Right split`) previously flashed red `bad` chips for `8` branches and `140` LOC when restoring explicit workflow code; set `{ tone: 'good' }` so the clean boundary reads positively.
- **Prose & screenshots**: All 10 steps have 42–85 body words, max sentence length 25 words, 0 em dashes, and 0 straight quotes. Inspected steps 1–10 (`1440x900`) and step 9 (`390x844` dark) plus re-shot steps 4, 8, and 9; zero overlaps.

## 3. Quiz Changes

- **Varied `answer` indices & balanced lengths**: Replaced sequential `answers: [0, 1, 2, 3]` with `[2, 0, 3, 1]` and trimmed Q1, Q3, and Q4 right answers so lengths stay balanced across all options (`[66,66,70,65]`, `[79,76,75,75]`, `[70,72,71,68]`, `[73,69,73,70]`).

## 4. Verification

- `npm run validate -- unix/data-driven` → `10 steps · 0 errors · 0 warnings`
- `npm run facts -- unix` → `406 mentions of known names · 0 names not in unix/facts/unix-reference.json`
- `npm run content -- unix/data-driven --all` → `0 likely mistakes (!) · 0 to review (·)`
- Screenshots inspected before and after edits; `shots/unix--data-driven--*.png` deleted afterwards.
