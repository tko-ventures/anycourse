# Review: `unix/polyglot-glue`

Independent review of `content/unix/lessons/polyglot-glue.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/unix/plan.md`, `content/unix/facts/unix-reference.json`, `taoup.pdf` (Ch. 1, Ch. 4, Ch. 8 & Ch. 14), and desktop/phone screenshots.

## 1. Facts & TAOUP Citation Fixes

- **#4 page citations**: Updated `TAOUP Ch. 14, pp. 364–375` → `TAOUP Ch. 14, pp. 363–364, 376–379` (*Interpreted Languages and Mixed Strategies* is pp. 363–364; the Python section is pp. 376–379).
- **#5 page citation**: Updated `TAOUP Ch. 14, pp. 364–367` → `TAOUP Ch. 14, pp. 363–364` (pp. 365–367 cover C/C++ case studies rather than mixed strategies).
- **#6 page citation**: Updated `TAOUP Ch. 14 (pp. 367–385)` → `TAOUP Ch. 14 (pp. 364–385)` to include the Language Evaluations introduction and C evaluation starting on p. 364.
- **#7 citation correction**: Replaced `TAOUP Ch. 4, pp. 122–124` (which discusses C as thin glue over classical architectures and shared libraries, not FFI vs pipes) with `TAOUP Ch. 4, p. 124; Ch. 8, pp. 244–245` (shared libraries + extending/embedding scripting languages with C vs slave processes) and clarified `"calling a compiled library in-process via FFI"`.
- **Verified arithmetic, terms & continuity**: `1,900 / 2,800 = 67.9% ≈ 68%`; `18 ms / 0.94 ≈ 19.1 ms`; `420 + 280 = 700` LOC (#5); `700 + 40 = 740` LOC (#6); `740 + 60 = 800` LOC (#7); `420 + 40 + 60 + 260 = 780` LOC (#9). All 4 `<span class="term">` terms (`Rule of Economy`, `glue language`, `mixed strategy`, `FFI`) are unique across Modules 01–06; recap `next` callout points accurately to **The Configuration Precedence Stack** (Module 07).

## 2. Metrics, Label Placement & Visual Inspection

- **#5, #6, #7 metric tones**: Added explicit `{ tone: 'warn' }` on deliberate LOC and dev-day increases (`700 / 9d`, `740`, `800 / 10d`) so `solution` and `technique` steps show amber trade-off chips rather than red failure chips (reserving red strictly for #2 and #8 failures).
- **#5 & #6 `toCore` link label**: Set `labelAt: 0.35` on `pyGlue → C native core` so the `pixels` label sits cleanly above the midpoint packet bounce.
- **Prose & screenshots**: All 10 steps have 46–77 body words, max sentence length 24 words, 0 em dashes, and 0 straight quotes. Inspected steps 1–10 (`1440x900`) and step 9 (`390x844` dark) plus re-shot steps 5, 6, and 7.

## 3. Quiz Changes

- **Option length balance & non-repeating answer pattern**: Trimmed the right answers across all 4 questions (previously 15–27 chars longer than every distractor) and varied answers to `[1, 2, 0, 1]` (`[73,72,72]`, `[78,73,71]`, `[70,75,75]`, `[67,70,66]`).

## 4. Verification

- `npm run validate -- unix/polyglot-glue` → `10 steps · 0 errors · 0 warnings`
- `npm run facts -- unix` → `406 mentions of known names · 0 names not in unix/facts/unix-reference.json`
- `npm run content -- unix/polyglot-glue --all` → `0 likely mistakes (!) · 0 to review (·)`
- Screenshots inspected before and after edits; `shots/unix--polyglot-glue--*.png` deleted afterwards.

## Second-Pass Review Fixes (2026-12-13)

- **#5, Q2 & Recap (`85% glue` vs lesson arithmetic)**:
  - Replaced `"85% to 90%"` / `"85%"` / `"85%–90%"` in Step 5’s callout, Q2’s right answer, and Step 10’s recap bullet with `"Keep most of the program in readable glue; compile only the part profiling proves hot (here an illustrative 280 of 700 LOC)"` and `"Keep the CLI, JSON, and I/O in safe glue and compile only the measured hot loop"` so there is no contradiction with the lesson’s `420/700` (`60%`) and `460/740` (`62%`) splits and no invented percentage attributed to TAOUP Ch. 14.
- **#6 (`sh` & `Java` claims against TAOUP Ch. 14)**:
  - Dropped `"under 100 lines"` / `"<100 LOC"` for shell in Step 6’s body and panel (`sh small scripts & wrappers`, matching p. 370).
  - Replaced `"Java trades pipe ergonomics for portable bytecode"` with `"Java scales to big projects but sits awkwardly with Unix (no signals, poll, or select in stock Java)"` (matching p. 380).
- **#7 (pipe/slave-process citation)**:
  - Fixed Step 7’s citation from `TAOUP Ch. 4, p. 124; Ch. 8, pp. 244–245` to `TAOUP Ch. 7, p. 199; Ch. 8, pp. 244–245` (*Slave Processes*, p. 199).
- **Illustrative numbers & self-contained term definitions**:
  - Explicitly marked invented scenario LOC counts, dev days, percentages, and ms timings as illustrative across Steps 1–9, box subtitles, panels, and `modernScene`.
  - Split `TAOUP Ch. ...` citations and folded `<span class="term">glue language</span>` (Step 4) alongside `<span class="term">Rule of Economy</span>` (Step 3), `<span class="term">mixed strategy</span>` (Step 5), and `<span class="term">FFI</span>` (Step 7) so all glossary definitions extract as self-contained sentences.
- **Verification**:
  - `npm run validate -- unix/polyglot-glue` → `10 steps · 0 errors · 0 warnings`
  - `npm run facts -- unix` → `618 mentions of known names · 0 names not in unix/facts/unix-reference.json`
  - `npm run content -- unix/polyglot-glue --all` → `0 likely mistakes (!) · 0 to review (·)`
  - Inspected desktop (`1440x900`) screenshots for Steps 1–10 and dark phone (`390x844`) screenshots for Steps 6 and 9; deleted `shots/unix--polyglot-glue--*.png` afterward.
