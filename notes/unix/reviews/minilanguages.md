# Review: `unix/minilanguages`

Independent review of `content/unix/lessons/minilanguages.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/unix/plan.md`, `content/unix/facts/unix-reference.json`, `taoup.pdf` (Ch. 8), and desktop/phone screenshots.

## 1. Facts & TAOUP Citation Fixes

- **#3, #6, #10, and Q2 (`pic` classification against TAOUP Fig. 8.1)**: `taoup.pdf` Ch. 8 (p. 232 and Example 8.4 / Fig. 8.1 on p. 233) explicitly classifies `pic` as a **declarative minilanguage** (constraint-based layout, alongside `m4`, `Yacc`, `Lex`, `make`, `XSLT`, `tbl`, `eqn`), while placing `awk`, `troff`, `Postscript`, `fetchmail`, and `bc`/`dc` in the imperative / interpreter-borderline tiers. Removed `pic` from the imperative DSL examples in Step 3 (`t3.sub`: `awk · pic · bc` → `awk · troff · bc`), Step 6 (body, callout, `spec.sub`, and `snippet` panel), Step 10 recap, and Q2 option 0 (`awk and pic` → `awk and bc`) plus Q2 `why`.
- **#4 page citation**: Updated `TAOUP Ch. 8 (pp. 219–222)` → `TAOUP Ch. 8 (pp. 219, 225–226)` (`sng` is p. 219; `Glade` is pp. 225–226, whereas pp. 220–225 cover Regular Expressions).
- **#5 page citation**: Updated `TAOUP Fig. 8.1 (pp. 222–223)` → `TAOUP Ch. 8 (pp. 220–225, Fig. 8.1)` (Fig. 8.1 is p. 217; the Regular Expressions case study spans pp. 220–225).
- **#6 page citation**: Updated `TAOUP Ch. 8 (pp. 224–235)` → `TAOUP Ch. 8 (pp. 234–239)` (`fetchmailrc` pp. 234–235, `awk` pp. 236–237, `bc`/`dc` pp. 238–239).
- **#7 page citation**: Updated `TAOUP Ch. 8 warns (pp. 235–236)` → `TAOUP Ch. 8 warns (pp. 242–243)` (*Choosing the Right Complexity Level* covers accidental Turing-completeness and ad-hoc control flow).
- **#8 page citations**: Fixed swapped/shifted ranges to `Emacs (Emacs Lisp, pp. 240–241), browsers (JavaScript, p. 241), or printers (PostScript, pp. 237–238)` and `Extending and Embedding Languages` (`pp. 244–245`).
- **Verified arithmetic & continuity**: `14 + 6 + 10 = 30` LOC total in Step 9; `next` callout points accurately to **Macro Traps, Grammars & Language vs Protocol**; all 4 `<span class="term">` terms (`embedded scripting`, `minilanguage`, `declarative`, `imperative DSL`) are unique across Modules 01–06.

## 2. Metrics, Learnability & Visual Inspection

- **#5 (Regex match) & #6 (Domain DSL) metric tones**: Adding bounded regexes (`20 LOC`, `hazard: 1`) and a domain DSL (`24 LOC`, `hazard: 2`) previously triggered automatic red `bad` metric chips on `technique` steps. Set explicit `{ tone: 'warn' }` so incremental power steps read as deliberate trade-offs rather than red failures.
- **Prose & screenshots**: All 10 steps have 46–86 body words, max sentence length 23 words, 0 em dashes, and 0 straight quotes. Inspected steps 1–10 (`1440x900`) and step 9 (`390x844` dark) plus re-shot steps 3 and 6; zero overlaps or clipped labels.

## 3. Quiz Changes

- **Q1, Q3, Q4 option length balance**: Trimmed the right answers on Q1 (78 → 73 chars), Q3 (73 → 67 chars), and Q4 (76 → 68 chars) so correct options do not stand out by length (`[73,68,73,72]`, `[61,57,68,63]`, `[69,63,69,67]`, `[74,68,70,68]`; `answers: [2, 0, 3, 1]`).

## 4. Verification

- `npm run validate -- unix/minilanguages` → `10 steps · 0 errors · 0 warnings`
- `npm run facts -- unix` → `406 mentions of known names · 0 names not in unix/facts/unix-reference.json`
- `npm run content -- unix/minilanguages --all` → `0 likely mistakes (!) · 0 to review (·)`
- Screenshots inspected before and after edits; `shots/unix--minilanguages--*.png` deleted afterwards.
