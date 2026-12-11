# Review: `unix/orthogonality-glue`

Independent review of `content/unix/lessons/orthogonality-glue.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/unix/plan.md`, `content/unix/facts/unix-reference.json`, `taoup.pdf`, earlier lessons, and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **#5 TAOUP OOP citation**: Changed `TAOUP Ch. 4 (pp. 124–127)` → `TAOUP Ch. 4 (pp. 126–128)`. Verified in `taoup.pdf` (PDF pp. 128–130 = book pp. 126–128) that "Unix and Object-Oriented Languages" and the abstract-subclass/mixin critique span pp. 126–128.
- **#6 TAOUP glue-layer citation**: Narrowed `TAOUP Ch. 4, pp. 117–124` → `TAOUP Ch. 4, pp. 121–124` next to `<span class="term">glue layer</span>` (`taoup.pdf` book pp. 121–124 cover "Glue Layers" and "Case Study: C Considered as Thin Glue").
- **#7 TAOUP GIMP citation**: Changed `TAOUP Ch. 4, pp. 127–130` → `TAOUP Ch. 4, pp. 125–126`. Verified in `taoup.pdf` (PDF pp. 127–128 = book pp. 125–126) that "Case Study: GIMP Plugins" and Fig. 4.2 sit on pp. 125–126.
- **#9 GIMP process-isolation phrasing**: Clarified `matching GIMP’s out-of-process model` → `matching real-world GIMP’s out-of-process pipe model` (since TAOUP p. 125 describes plugins as dynamically loaded, whereas real GIMP isolates plugins in child processes).
- **#9 `changes` accuracy**: Added `~ Outputs restored over isolated plugin pipes` to reflect `Outputs` recovering from `state: 'down'` in #8.
- **Arithmetic & citations check**: Verified `3 + 3 + 3 = 9` primitives yielding `3 × 3 × 3 = 27` modes (#4), `+ 3` plugins → `36` capabilities (#7), Compactness `pp. 111–113` (#1), Orthogonality `pp. 113–115` (#4), and recap `next` callout to `Essential, Optional & Accidental Complexity`.

## 2. Learnability, Glossary & Diagram Geometry

- **Sentence length trims**: Shortened #4 sentence 2 (`26` → `18` words) and #7 sentence 1 (`25` → `24` words) so all sentences stay under 25 words; body counts 47–82 words.
- **Glossary uniqueness**: Verified `<span class="term">` terms (`compactness`, `orthogonality`, `glue layer`, `plugin`) have zero duplicates with Module 01 or `modularity-size`.
- **Visual inspection fixes**: In `centerLinks`, shifted `axesCore` (`flags`) `labelAt` to `0.28` so the animated `cmd` packet no longer sits over `flags` in #6–#10. In #8, shifted `toChart` (`overwrites`) `labelAt` to `0.32` so the red failure marker does not touch the label. Re-verified updated #6, #8, #9 PNGs and phone #9 (`390x844` dark).

## 3. Quiz Review

- **Q1–Q4**: Verified scenario framing, single unambiguous answers, balanced option lengths (`79/76/75`, `73/74/71`, `77/74/69`, `79/72/71/73` chars), and varied `answer` indices (`0, 1, 2, 3`).

## 4. Verification

- `npm run validate -- unix/orthogonality-glue` → `0 errors · 0 warnings`
- `npm run facts -- unix` → `109 mentions of known names · 0 names not in unix/facts/unix-reference.json`
- `npm run content -- unix/orthogonality-glue --all` → `0 likely mistakes (!) · 0 to review (·)`
- Screenshots inspected across steps 1–10, re-checked #6, #8, #9 after edits and phone #9; PNGs deleted from `shots/`.
