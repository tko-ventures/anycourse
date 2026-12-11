# Review: `unix/data-metaformats`

Independent review of `content/unix/lessons/data-metaformats.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/unix/plan.md`, `content/unix/facts/unix-reference.json`, `taoup.pdf` (Ch. 5, pp. 137–147 / PDF pp. 139–149), and desktop/phone screenshots.

## 1. Facts & Continuity Check

- **TAOUP Ch. 5 alignment**: Verified DSV (`/etc/passwd`, pp. 137–138), RFC 822 (`Key: Value`, folded continuation lines, blank line terminator/body boundary, pp. 138–139), Cookie-Jar & Record-Jar (`%%` separators, `fortune(1)` lineage, pp. 140–142), XML tree verbosity/escaping and incompatibility with `grep`/`awk` (pp. 142–144), and INI two-level `[section]` limit (p. 145).
- **Modern bridge & continuity**: Verified TOML/JSON (Step 7) → multi-line JSON array breaking streaming tools (Step 8) → NDJSON restoring one-record-per-line `O(1)` streaming (Step 9) → shape-to-format chooser (Step 10) → recap `next` callout (`Textual Application Protocols on the Wire`, Step 11).
- **`changes` & metrics**: Every step's `changes` list accurately tracks node/file transitions, parser LOC (`6 → 18 → 24 → 28 → 420 → 12 → 6`), escaping bugs (`0 → 2 → 0 → 3 → 0`), nesting depth (`1 → 4 → 2 → 1`), and tooling fit.

## 2. Learnability, Glossary & Diagram Geometry Check

- **Term uniqueness & style**: Verified `<span class="term">` terms (`metaformat`, `DSV`, `RFC 822`, `record-jar`, `NDJSON`) do not duplicate Modules 01–02 or `text-vs-binary`. All 11 steps are 50–98 body words, 0 sentences > 25 words, 0 em-dashes, 0 straight quotes.
- **Visual inspection**: Inspected all 11 steps (`1440x900`) and Step 10 (`390x844` dark). Noticeably clean spacing in `chooserScene` (Steps 10–11): `flat`, `blocks`, and `trees` labels sit cleanly at `labelAt: 0.72` ahead of the `Format family` zone with zero collisions.

## 3. Quiz Changes

- **Q2**: Expanded option 1 slightly (`Record-jar blocks separated by %% lines` → `Record-jar header blocks separated by %% lines`) so option lengths stay balanced (`[50, 46, 45]` instead of `[50, 39, 45]`).
- **Q3**: Replaced the awkward distractor `'Multi-line JSON lacks valid syntax for Unix shells'` with `'Unix pipes require closing brackets before reading line one'`, a realistic misconception that also balances option lengths (`[52, 59, 56]`).
- **Q1–Q4**: Verified single unambiguous answers and varied `answer` indices (`0, 1, 2, 3`).

## 4. Verification

- `npm run validate -- unix/text-vs-binary unix/data-metaformats unix/wire-protocols` → `3 lessons checked, 32 steps · 0 errors · 0 warnings`
- `npm run facts -- unix` → `194 mentions of known names · 0 names not in unix/facts/unix-reference.json`
- `npm run content -- unix/text-vs-binary unix/data-metaformats unix/wire-protocols --all` → `3 lessons · 0 likely mistakes (!) · 0 to review (·)`
- Style check (`node -e`): all 11 steps 50–98 words, 0 sentences > 25 words, 0 em-dashes, 0 straight quotes.
- Screenshots (`shots/unix--data-metaformats--*.png`) inspected and removed after verification.
