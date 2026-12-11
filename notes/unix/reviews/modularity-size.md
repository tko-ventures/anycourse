# Review: `unix/modularity-size`

Independent review of `content/unix/lessons/modularity-size.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/unix/plan.md`, `content/unix/facts/unix-reference.json`, `taoup.pdf`, Module 01 lessons, and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **#4 & Q3 TAOUP citation precision**: Changed `(TAOUP Ch. 4, pp. 108–111)` → `(TAOUP Ch. 4, pp. 109–111)`. Verified in `taoup.pdf` (PDF pp. 111–113 = book pp. 109–111) that "Encapsulation and Optimal Module Size", Hatton’s U-curve (Fig. 4.1, p. 110), and the `200–400` logical lines / `400–800` physical lines rule (p. 111) span pp. 109–111.
- **#8 `changes` accuracy**: Added `direct bypass (press-cfg → press-parse)` removal to `changes` so the step diff explicitly accounts for removing the dashed `direct` link shown in #6–#7.
- **Arithmetic & claims check**: Verified `6` representative micro-modules average `(24+22+26+25+28+25)/6 = 25` LOC (#3), `6` consolidated modules at `300` logical LOC (~`600` physical LOC) + `20` validation LOC → `320` LOC (#6–#9), SPOT Rule `Ch. 4, p. 115` (`taoup.pdf` PDF p. 117), and recap `next` callout to `Compactness, Orthogonality & Thin Glue`.

## 2. Learnability, Glossary & Diagram Geometry

- **Glossary uniqueness**: Verified `<span class="term">` terms (`coupling`, `encapsulation`, `defect density`, `SPOT`) do not duplicate any terms from Module 01 (`why-unix`, `os-contrasts`, `silence-repair-surprise`).
- **Style check**: All 10 steps stay within 55–73 body words, max sentence length 23 words (<25), 0 em dashes, 0 straight quotes.
- **Visual inspection**: Inspected steps 1–10 (`1440x900`) and step 6 (`390x844` dark). No overlaps, cramped labels, or crossed nodes.

## 3. Quiz Changes

- **Q2**: Tightened option 0 (`98` → `75` chars) to balance option lengths (`75 / 79 / 75`).
- **Q3**: Reframed from pure number recall into choosing the right refactoring target on Hatton’s U-curve for Pressroom, with balanced option lengths (`49 / 48 / 46 / 49` chars) and updated `why`.
- **Q4**: Balanced option lengths (`63 / 65 / 67 / 63` chars, previously `84 / 55 / 69 / 86`).
- **Q1–Q4**: Verified single unambiguous right answers and varied `answer` indices (`2, 0, 1, 3`).

## 4. Verification

- `npm run validate -- unix/modularity-size` → `0 errors · 0 warnings`
- `npm run facts -- unix` → `109 mentions of known names · 0 names not in unix/facts/unix-reference.json`
- `npm run content -- unix/modularity-size --all` → `0 likely mistakes (!) · 0 to review (·)`
- Screenshots inspected across steps 1–10 and phone step 6; PNGs deleted from `shots/`.
