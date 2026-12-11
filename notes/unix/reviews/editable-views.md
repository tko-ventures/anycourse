# Review: `unix/editable-views`

Independent review of `content/unix/lessons/editable-views.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/unix/plan.md`, `content/unix/subject.js`, `content/unix/facts/unix-reference.json`, `content/unix/lab/README.md`, `taoup.pdf` (Chapter 6), and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **TAOUP Ch. 6 page citations corrected (`taoup.pdf`)**:
  - **#3 (Textualizer)**: Updated `(TAOUP Ch. 6, pp. 171–173)` → `(TAOUP Ch. 6, pp. 174–176, 183–184)` (`terminfo`/`tic`/`infocmp` are on book pp. 174–176; `textualizer` is defined on pp. 183–184).
  - **#5 (SNG for PNG)**: Updated `(TAOUP Ch. 6, pp. 176–179)` → `(TAOUP Ch. 6, pp. 171–173)` (`SNG` is on book pp. 171–173; pp. 176–179 cover `Freeciv`). Also aligned SNG block syntax in the Step 5 panel (`IHDR: {` and `tEXt: {`) with TAOUP Example 6.2 (p. 172).
  - **#8 (Tables & fix)**: Updated `(TAOUP Ch. 6, pp. 174–176, 183–186)` → `(TAOUP Ch. 6, pp. 176–179, 185–186)` (`Freeciv` data files + fault recovery).
- **#6, #7, & Q3 `why` `audacity` attribution fix (`taoup.pdf` pp. 161–164, 175–185)**: TAOUP Ch. 6 pp. 161–164 discusses `audacity` as a case study of *UI waveform transparency*, not `.au` block files or `.aup` XML manifests. Updated Step 6 panel (`# giant blob lacks fault isolation`), Step 7 title/body/panel (`Combining TAOUP’s directory fault isolation (Ch. 6, pp. 175–185) with Audacity’s on-disk format`), and Q3 `why` to attribute `.au`/`.aup` accurately to classic Audacity’s on-disk project layout while citing TAOUP Ch. 6 for directory-based fault isolation.
- **Lab verification (`anycourse-unix-lab`)**: Verified `infocmp xterm-256color`, `tic -o`, `tic -c` (exit `0` on valid source, error diagnostic + non-zero exit on unknown capability), and lossless round-trip diff (`infocmp -x` + `tic -x` producing identical re-exported output excluding header comment; `x2` vs `x3` identical without `-x`).
- **Continuity & forward reference**: Follows `transparency-discoverability` and ends with an exact `next` callout to `Pipes, File Descriptors & Filter Pipelines` (`pipes-filters`).

## 2. Learnability, Glossary & Diagram Geometry

- **#1 (Binary cache) sentence length**: Split/tightened the 27-word second sentence into two 22-word sentences (`< 25` words each).
- **#7 & #8 diagram link-label spacing (visual inspection)**: Desktop shots of Steps 7 and 8 showed the midpoint packet on `aupToBlocks` (`refs A–F` / `skip E`) and `blocksToAudio` (`read .au` / `stream A–D, F`) colliding with static link labels. Shifted `blocks` from `y = 224` to `y = 238`, set `labelAt: 0.34` on `aupToBlocks`, shortened Step 8 `blocksToAudio` label to `'read A–D, F'`, and set `labelAt: 0.72` on `blocksToAudio`. Re-shot Steps 7 and 8 and confirmed clean label separation.
- **Glossary uniqueness**: Verified all 4 `<span class="term">` entries (`terminfo`, `textualizer`, `round-trip`, `block file`) are defined on first appearance and unique across Modules 01–04.
- **Body word counts & typography**: All steps are 43–66 words (Recap 90 words), 0 sentences > 25 words, 0 em-dashes, typographic quotes used throughout.

## 3. Quiz Review

- **Q1–Q4**: Verified scenario-grounded understanding questions, unambiguous answers, balanced option lengths (`57/63/71/67`, `58/61/67/58`, `60/75/65/69`, `72/71/73/73` chars), and varied `answer` indices (`0, 2, 1, 3`). Updated Q3 `why` to match the accurate Audacity attribution.

## 4. Verification

- `npm run validate -- unix/editable-views` → `10 steps · 0 errors · 0 warnings`
- `npm run content -- unix/editable-views --all` → `0 likely mistakes (!) · 0 to review (·)`
- `npm run facts -- unix` → `0 unknown names`
- Inspected all 10 desktop (`1440×900`) steps, Step 8 (`390×844` dark phone), and re-shot Steps 5–8; all temporary `shots/unix--editable-views--*.png` files deleted afterwards.
