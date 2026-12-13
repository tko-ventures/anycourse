# Review: `unix/why-unix`

Independent review of `content/unix/lessons/why-unix.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/unix/plan.md`, `content/unix/facts/unix-reference.json`, `taoup.pdf` (Ch. 1, pp. 34–45), and desktop/phone screenshots (`1440x900`, `390x844` dark).

## 1. Facts & Continuity Fixes

- **#4 (Split) TAOUP attribution**: Updated `"Pressroom applies Doug McIlroy’s cure, the Rule of Modularity..."` → `"Pressroom applies the Unix cure, the Rule of Modularity..."`. Per `taoup.pdf` (pp. 34–36), Doug McIlroy formulated the classic Unix philosophy maxim ("do one thing well" / text streams), while Eric Raymond abstracted the **Rule of Modularity** (*"Write simple parts connected by clean interfaces"*) quoting Brian Kernighan and Fred Brooks.
- **#5 (Compose) text-to-diagram alignment**: Changed `"check output with wc"` → `"branch press-html into wc"` so the text accurately reflects the `tee` side-branch link from `press-html` to `wc -l` in the diagram, while preserving the metric (`effort: 3` h).
- **#9 (Seam cost) `changes` accuracy**: Added `~ Pipe seams labeled with v1 contracts` to `changes` so the list reflects the `parse · v1`, `v1 text`, `HTML`, and `rule v1` diagram updates since Step 8.
- **Verified TAOUP rules & next-lesson link**: Confirmed Rule of Modularity, Rule of Clarity, Rule of Composition, Rule of Separation, Rule of Simplicity, and Rule of Parsimony against `taoup.pdf` (Ch. 1, pp. 35–40) and `content/unix/facts/unix-reference.json`. Verified `next` callout matches `OS Styles: Byte Streams vs Record Worlds` (`unix/os-contrasts`).

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **Glossary sentence self-containment (`engine/digest.js`)**:
  - **#1 (`monolith`)**: Replaced `"At first, shipping a monolith feels fast."` (which did not define the term) with `"A monolith packs every routine into one combined program and address space, so early tweaks feel fast at about 2 hours in this scenario."`
  - **#5 (`Composition`)**: Replaced `"This is composition, the Rule of Composition in action."` with `"Composition means designing programs to connect with other tools over plain text streams, putting the Rule of Composition in action."`
  - **#6 (`mechanism`, `Policy`)**: Generalized both definitions from scenario-only phrasing (`"Delivery is the mechanism..."`, `"Who receives mail and when is policy."`) to standalone definitions (`"A mechanism is the stable engine logic..."`, `"Policy covers the fast-changing rules..."`).
  - **#7 (`Parsimony`)**: Ended the definition sentence cleanly at `"only when nothing else will do."` and moved the scenario impact (`9 APIs and 4 new bugs`) into the following sentence.
- **#2–#3 vertical spacing (`monoZone`, visual inspection)**: Increased `monoZone` height (`256 → 270`, centered at `y=215`) and separated `mParse`/`mMail` (`y=165 → 148`) from `mResize`/`mHtml` (`y=275 → 292`) so `Mailer`'s `bad headers` (#2) and `crash` (#3) tags no longer touch or cover the `✕` marker on `hToM`.
- **#1, #4–#6, #8–#10 link label offsets (visual inspection)**: Added `labelAt: 0.25` on `outMono` and `lOut` (`SMTP`), and `labelAt: 0.3` on `lRule` (`policy` / `rule v1`) so static link labels sit cleanly on straight segments instead of being obscured by animated packet rings.

## 3. Quiz Changes

- **Q1 (`answer: 1`)**: Replaced implausible distractor `'Separate processes run on faster hardware memory'` with `'Separate processes share global state only at startup'` (`53 / 52 / 49` chars).
- **Q4 (`answer: 2 → 3`)**: Removed the `'Rule of Parsimony:'` prefix giveaway and length skew (`51 / 51 / 60 / 43` chars), balanced all four options (`50 / 48 / 48 / 48` chars), and varied `answer` indices across Q1–Q4 (`1, 2, 0, 3`).

## 4. Verification

- `npm run validate -- unix/why-unix` → `1 lessons checked, 10 steps · 0 errors · 0 warnings`
- `npm run facts -- unix` → `104 mentions of known names · 0 names not in unix/facts/unix-reference.json` (across Module 01)
- `npm run content -- unix/why-unix --all` → `1 lesson · 0 likely mistakes (!) · 0 to review (·)`
- Digest/style check (`engine/digest.js`) → all 10 steps 46–74 body words, 0 sentences > 25 words, 0 em dashes, all 6 `<span class="term">` definitions unique and self-contained.
- Screenshots inspected for all 10 steps (`1440x900`) plus Step 5 (`390x844` dark), re-verified after edits on Steps 1, 2, 3, 6, 9; all `shots/unix--why-unix--*.png` deleted afterwards.

## Second-Pass Review Fixes (2026-12-13)

- **Step 4 (`Split`) & cross-lesson `stdin`/`|` gloss**: Separated plain-text stream handling from the Rule of Clarity (attributing clarity to small, readable stages while preserving `Modularity`'s self-contained definition) and removed the contradictory `"400-line"` callout claim in favor of `"Three readable programs with narrow seams beat one 14,000-line maze."` Added brief first-use glosses for `stdin` (`standard input`) and `|` (`pipe`) right where they appear on the Step 4 diagram without introducing `stdout` prematurely.
- **Resizer continuity (`pHtml`, Steps 4, 8–10, Q1 `why`)**: Documented thumbnail resizing inside `press-html` (`sub: 'render + resize'` and `'fast render + resize'` on `press-html2`, plus `(rendering and thumbnail resizing)` in Step 4 body), shifted `pParse` (`x: 175 → 165`) and `pSend`/`rules` (`x: 595 → 605`) so `lMid1` (`v1 text`) stays clear of the widened box in Steps 9–10, and updated Q1 `why` to refer to `"a bug inside one stage"`.
- **Step 5 (`Compose`) & Q2 alignment**: Relabeled `draft → press-parse` in Step 5 from `stdin` to `read` (matching `press-parse draft.md`), updated Step 5–6 `changes` arrays to track `stdin ↔ read`, explained `tee` in Step 5 prose, added `'  | press-html'` and `'  | tee >(wc -l) | press-send'` to the `Shell pipeline` panel, and updated Q2 + its `why` to reference `press-html` and `tee`.
- **Step 9 (`Seam cost`) seam/hour consistency**: Updated Step 9 prose to `"2 pipe seams and the rules.conf format"` and `"adds about 1 hour of contract care"` (matching the `1 → 2 h` metric delta).
- **Q3 & Q4 distractors**: Replaced absurd distractors in Q3 and Q4 with plausible Unix engineering/rule misconceptions while keeping option lengths balanced (`49/49/49` chars in Q3, `51/54/53/51` chars in Q4) and answer indices varied (`1, 2, 0, 3`).
- **Verification**:
  - `npm run validate -- unix/why-unix` → `1 lessons checked, 10 steps · 0 errors · 0 warnings`
  - `npm run facts -- unix` → `618 mentions of known names · 0 names not in unix/facts/unix-reference.json`
  - `npm run content -- unix/why-unix --all` → `1 lesson · 0 likely mistakes (!) · 0 to review (·)`
  - Screenshots inspected for Steps 1–10 (`1440x900`) and Step 5 (`390x844` dark); `shots/unix--why-unix--*.png` removed afterwards.
