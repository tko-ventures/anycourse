# Review: `unix/macros-grammars-protocols`

Independent review of `content/unix/lessons/macros-grammars-protocols.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/unix/plan.md`, `content/unix/facts/unix-reference.json`, `taoup.pdf` (Ch. 8 & Ch. 15), and desktop/phone screenshots.

## 1. Facts & TAOUP Citation Fixes

- **#1 callout page citation**: Updated `TAOUP Ch. 8 (Macros: Beware!, pp. 235–238)` → `TAOUP Ch. 8 (Macros — Beware!, pp. 246–247; m4, p. 227)` to match actual printed book pages in `taoup.pdf`.
- **#3 error phrasing**: Changed `"Compiler errors point at expanded line 412"` → `"Diagnostic errors point at expanded line 412"` so it accurately covers `m4` preprocessors as well as C preprocessor pipelines.
- **#5 page citation**: Updated `TAOUP Ch. 15 (pp. 391–395)` → `TAOUP Ch. 15 (pp. 392–395)` (`yacc and lex` starts on p. 392).
- **#6 callout page citation**: Updated `TAOUP Ch. 8 (Language or Application Protocol?, pp. 245–248)` → `TAOUP Ch. 8 (Language or Application Protocol?, pp. 247–248)`.
- **Verified arithmetic, terms & continuity**: `SCALE(2 + 3)` expands to `2 + 3 * 10 = 32` instead of `(2 + 3) * 10 = 50`; all 4 `<span class="term">` definitions (`macro expansion`, `grammar`, `parser generator`, `wire language`) are unique across Modules 01–06; recap `next` callout points accurately to **Data-Driven Programming (Rule of Representation)**.

## 2. Learnability & Diagram Polish

- **#9 (`safeScene`) link spacing**: Shifted `wire` slightly left (`x: 268` → `x: 254`) so the `verify` link into `Verifier` has extra horizontal clearance around the bouncing packet `E`.
- **Prose & screenshots**: All 10 steps have 47–94 body words, max sentence length 24 words, 0 em dashes, and 0 straight quotes. Inspected steps 1–10 (`1440x900`) and step 9 (`390x844` dark) plus re-shot step 9; layout is crisp at both sizes.

## 3. Quiz Changes

- **Q2, Q3, Q4 option length balance**: Tightened the right options in Q2 (82 → 63 chars), Q3 (98 → 79 chars), and Q4 (96 → 74 chars) so correct choices no longer stand out by length (`[71,76,78]`, `[62,63,63,74]`, `[79,77,76]`, `[80,74,72,74]`; `answers: [1, 2, 0, 3]`).

## 4. Verification

- `npm run validate -- unix/macros-grammars-protocols` → `10 steps · 0 errors · 0 warnings`
- `npm run facts -- unix` → `406 mentions of known names · 0 names not in unix/facts/unix-reference.json`
- `npm run content -- unix/macros-grammars-protocols --all` → `0 likely mistakes (!) · 0 to review (·)`
- Screenshots inspected before and after edits; `shots/unix--macros-grammars-protocols--*.png` deleted afterwards.
