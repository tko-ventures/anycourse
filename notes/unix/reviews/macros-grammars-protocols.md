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

## Second-Pass Review Fixes (2026-12-13)

Applied all 8 findings from `notes/unix/second-pass/m06.md` plus cross-lesson rules to `content/unix/lessons/macros-grammars-protocols.js`:

1. **Round-trip vs. "Language or Application Protocol?" citation (`Step 6`, `Step 7`, `Q3`)**: Removed the misread Ch. 8 pp. 247–248 reference from Step 6 and Q3; re-cited Steps 6–7 to TAOUP Ch. 12 (`p. 331`, avoiding protocol round trips) and Ch. 7 (`p. 210`, RPC latency), and rewrote Q3 (`answer: 0`) and Q3 `why` to test avoiding protocol round trips (Ch. 12).
2. **SQL Turing-completeness (`Step 9` callout, `safeScene` panel)**: Replaced the false "Non-Turing-complete queries (SQL, verified BPF)" claim with "Verified eBPF proves termination before it runs; SQL needs statement timeouts, because recursive CTEs can loop forever", and updated `safeScene` panel line 4 to `# eBPF verifies; SQL sets timeouts`. Verified bounded recursive CTE in `sqlite3` (`WITH RECURSIVE t(n) AS (SELECT 1 UNION ALL SELECT n+1 FROM t WHERE n < 5) SELECT count(*) FROM t;` → `5`).
3. **eBPF static verifier vs. runtime abort (`Step 9` body)**: Rewrote Step 9 paragraph 2 so it no longer claims eBPF uses Pressroom’s runtime 10,000-step abort model, explaining instead that eBPF’s static verifier proves termination and memory safety before loading bytecode.
4. **`m4` pipeline syntax (`Step 2` body & panel, `Step 3`, `Q1`)**: Replaced `#define SCALE(x) x * 10` (which `m4` treats as a `#` comment) with `define(\`SCALE', \`$1 * 10')` across Step 2 and Q1, and distinguished `m4` from C preprocessor `CPP` in Step 3. Verified `printf "define(\`SCALE', \`$1 * 10')\nSCALE(2 + 3)\n" | m4` → `2 + 3 * 10`.
5. **"Macros — Beware!" claims (`Step 3` callout & panel)**: Replaced the unverified `m4`/`sendmail.cf` lexical-scope claim with TAOUP Ch. 8 (pp. 246–247): precedence and double-evaluation surprises, worse hazards in powerful macro systems like TeX, and `m4` reporting errors against expanded text (unlike CPP `#line` directives).
6. **Tree-sitter (`Step 5` callout)**: Updated to note that modern `flex` and `bison` keep the `lex`/`yacc` split, whereas Tree-sitter generates scanner and parser together from one grammar file.
7. **PostScript infinite loop (`Step 8` panel)**: Replaced `! /bomb { bomb } def bomb   % hang` (which crashes with `execstackoverflow`) with `! { } loop                  % hang`.
8. **`MAX(i++, b)` conditional increment (`Step 3` body & panel)**: Changed "bumps `i` twice" to "can bump `i` twice" (matching TAOUP p. 246).
9. **Illustrative figures (`Steps 1–9`, `safeScene`)**: Marked invented bug counts, line numbers, `120-line spec -> ~2 kLOC`, `6` RTTs, and `10,000`-step limits as illustrative in Step 1 (`callout`, `body`), Steps 2–3, Step 5 (`body`, `panel`), Steps 6–7, Step 9 (`body`, `safeScene` panel).

### Verification (after final edit)
- `npm run validate -- unix/macros-grammars-protocols` → `10 steps · 0 errors · 0 warnings`
- `npm run facts -- unix` → `618 mentions of known names · 0 names not in unix/facts/unix-reference.json`
- `npm run content -- unix/macros-grammars-protocols --all` → `1 lesson · 0 likely mistakes (!) · 0 to review (·)`
- Inspected desktop (`1440×900`) screenshots for steps `2, 3, 5, 8, 9, 10` and dark phone (`390×844`) screenshots for steps `5, 9`; deleted all `shots/unix--macros-grammars-protocols--*.png` files afterward.
