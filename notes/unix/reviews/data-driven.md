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

## Second-Pass Review Fixes (2026-12-13)

- **#7, Q3, Goal 5 & Recap (`fetchmailconf` case study & `metaclass` definition)**:
  - Rewrote Step 7 (`Introspect`) so `fetchmailconf` is retold accurately from TAOUP Ch. 9 (pp. 253–259): reusing `fetchmail --configdump` plus the 40-line generic `copy_instance` helper via runtime introspection (`__dict__`/`setattr`) to avoid a second Python parser, while clearly framing `press-ui` inspecting `config.tbl` as Pressroom’s extension of that idea.
  - Corrected the `<span class="term">metaclass</span>` definition to TAOUP’s loose label for introspective tricks while noting strictly that a metaclass is the class of a class, in a self-contained sentence.
  - Fixed the Python snippet in Step 7’s panel (`for name, typ in obj.__dict__.items():` and removed the trailing `;` on `ui.add_widget(name, typ)`).
  - Rewrote Q3 (kept balanced options and `answer: 3`), updated Goal 5, and updated the Step 10 recap bullet to match.
- **#4 & Q2 (`ascii` case study)**:
  - Updated Step 4 (`ascii tool`) to describe `nametable` holding only character names (official, C escape, slang) across 128 rows while code navigates the table and computes radix conversions; replaced numeric hex/dec/oct columns in the panel with name-only rows and marked the `120 LOC` / `4 branches` figures as illustrative.
- **#8, #9, Q4 & Goal 6 (Rule of Representation boundary & Step 9 totals)**:
  - Updated Step 8 (`Table trap`) and Q4 to align with TAOUP Ch. 9 (p. 250) and Ch. 8 (pp. 216, 243): named, validated state tables often beat rigid branching code, and data-driven tables fail when packed with cryptic flags without names or validation (turning into an undocumented ad-hoc interpreter).
  - Updated Step 9 (`Right split`) and `splitScene` to close with *"Data holds the rules and transitions; keep it readable and validated."* and to accurately sum Pressroom’s earlier components (`40 + 2,500 + 40 = 2,580` Data rows; `60 + 85 + 110 = 255` LOC / `11` branches in table engines + `80` LOC / `8` branches in webhook code = `335` LOC / `19` branches).
- **Illustrative scenario numbers**:
  - Explicitly marked invented scenario LOC, branch counts, and change times as illustrative across Steps 1–9, box subtitles, and panels.
- **Verification**:
  - `npm run validate -- unix/data-driven` → `10 steps · 0 errors · 0 warnings`
  - `npm run facts -- unix` → `619 mentions of known names · 0 names not in unix/facts/unix-reference.json`
  - `npm run content -- unix/data-driven --all` → `0 likely mistakes (!) · 0 to review (·)`
  - Inspected desktop (`1440x900`) screenshots for Steps 1–10 and dark phone (`390x844`) screenshots for Steps 7 and 9; deleted `shots/unix--data-driven--*.png` afterward.
