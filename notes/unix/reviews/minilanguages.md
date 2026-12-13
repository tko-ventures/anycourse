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

## Second-Pass Review Fixes (2026-12-13)

Applied all 10 findings from `notes/unix/second-pass/m06.md` plus cross-lesson rules to `content/unix/lessons/minilanguages.js`:

1. **Fig. 8.1 taxonomy (`Step 3`, `Q2`)**: Replaced the 4-tier ladder with TAOUP Fig. 8.1’s 6-group spectrum (data formats → data/DSL border → declarative minilanguages → imperative minilanguages → DSL/interpreter border → interpreters) across the diagram and prose, cited `p. 242` ("keep your design as far toward the left-hand edge as possible"), moved `<span class="term">declarative</span>` to Step 3 where declarative minilanguages appear, and rewrote Q2 (`answer: 0`, balanced 63-char options) and Q2 `why` to match.
2. **`awk` cautionary tale (`Step 6`, `Step 9`, `Step 10`)**: Noted that TAOUP (p. 236) presents `awk` as a cautionary tale rather than a model and that real `awk` (`system()`, file I/O) and GNU `dc` (`!`) reach the host; renamed `Imperative DSL sweet spot` → `Restricted imperative DSL`, renamed `num.awk` → `num.dsl`, and updated Step 10’s imperative DSL bullet (`awk shows the trap of a noncompact language in a narrow frame`). Empirically checked `awk 'BEGIN{system("echo hi from awk")}'` → `hi from awk`.
3. **Termination vs. declarative (`Step 4`, `Q1`, `Step 10`)**: Rewrote Step 4’s callout to explain that a flat data spec terminates because it has no loops, whereas `m4` and `XSLT` are declarative and Turing-complete; adjusted Step 4 prose/panel and Q1 wording to specify static data specs.
4. **BRE `sed` snippet (`Step 5`)**: Fixed `s/^### (.*)$/<h4>\1<\/h4>/` → `s/^### \(.*\)$/<h4>\1<\/h4>/` (verified on macOS `sed` with `printf '### Title\n'`).
5. **Lua attribution (`Step 8`, `Step 10`)**: Credited TAOUP Ch. 8 (pp. 244–245) with Tcl, Python, and Guile while presenting Lua explicitly as Pressroom’s choice; updated Step 8 panel titles/lines and Recap bullet.
6. **Q4 contrast (`Q4`, `Step 8`)**: Removed the unverified "According to TAOUP Ch. 8" / "TAOUP contrasts" framing; grounded Q4 `why` in `p. 235` (`fetchmailrc`) and `p. 242` (primitives vs. combinations) with balanced option lengths (`[68, 68, 67, 67]`).
7. **Patch-creep citation (`Step 7`)**: Updated Step 7 to cite TAOUP Ch. 8 (`pp. 216, 243`) on patch-by-patch growth yielding weak, ad-hoc control structures and poor procedure facilities, with `sendmail.cf` as the classic example.
8. **Unmarked "80%" & direction (`Step 9` callout)**: Replaced "down" and "keep 80%" with "Push logic toward the left of TAOUP Fig. 8.1: keep most rules in static data, and use regexes or tiny DSLs at the edges."
9. **Engine size & DSL shrink (`Step 9`, `Step 10`, `tieredScene`)**: Raised tiered engine size from `540` to `700 LOC` (`>= 620`), explained why moving layout/rewrites back into static data and regexes trims the DSL to `10 LOC` (`num.dsl`) at Hazard risk `1`, and updated `changes` arrays across steps.
10. **Inline definitions & illustrative figures (`Steps 1–9`)**: Defined `Turing-complete` inline at first use in Step 2 (`p. 219`) while preserving `<span class="term">embedded scripting</span>` as a self-contained sentence; glossed `Rule of Economy` in Step 9 without `<span class="term">`; marked all invented LOC and `0–9` hazard figures as illustrative in Step 1 and beside TAOUP citations.

### Verification (after final edit)
- `npm run validate -- unix/minilanguages` → `10 steps · 0 errors · 0 warnings`
- `npm run facts -- unix` → `619 mentions of known names · 0 names not in unix/facts/unix-reference.json`
- `npm run content -- unix/minilanguages --all` → `1 lesson · 0 likely mistakes (!) · 0 to review (·)`
- Inspected desktop (`1440×900`) screenshots for steps `3, 4, 5, 6, 8, 9, 10` and dark phone (`390×844`) screenshots for steps `3, 9`; deleted all `shots/unix--minilanguages--*.png` files afterward.
