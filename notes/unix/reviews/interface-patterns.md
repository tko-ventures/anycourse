# Review: `unix/interface-patterns`

Independent review of `content/unix/lessons/interface-patterns.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/unix/plan.md`, `content/unix/facts/unix-reference.json`, `taoup.pdf`, and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **#5 (`ed` pattern page citation)**: Updated `(TAOUP Ch. 11, p. 306)` to `(TAOUP Ch. 11, pp. 306–307)`. Verified in `taoup.pdf` that `ed` is introduced in the Sink section on p. 306 (PDF p. 308) and *The ed Pattern* section runs on p. 307 (PDF p. 309).
- **Verified TAOUP citations & continuity**: Source/Filter/Sink (`pp. 302–305`, PDF pp. 304–307), Cantrip (`p. 304–305`), Compiler (`p. 306`), Roguelike (`pp. 307–310`), CLI server (`pp. 318–320`), Polyvalent (`pp. 321–322`), Web-browser frontend (`pp. 322–325`, PDF pp. 324–327), and `next` callout to `Separating Engine from Interface`.

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **Glossary uniqueness & style**: Verified all 4 `<span class="term">` terms (`cantrip` #4, `roguelike pattern` #6, `CLI server` #7, `polyvalent program` #8) are unique against Modules 01–06 and earlier Module 07 lessons. All steps `51–77` body words, max sentence length `23` words, 0 em dashes, 0 straight quotes.
- **#2, #6, #8 (Link label & packet clearance)**:
  - **#2**: Moved `userIn` (`18 keystrokes`) `labelAt` to `0.32` to clear the midpoint packet.
  - **#6**: Separated `humanKey` (`toShift: -10, labelAt: 0.34`) and `ciFail` (`toShift: 10, labelAt: 0.2`) entering `press-watch` so the red `✕` and diamond packet no longer collide with `single keys` / `blocked` labels or the blue packet.
  - **#8**: Moved `toFilter`, `toTui`, and `toWeb` `labelAt` to `0.72` so `--tui` clears the midpoint packet at the branch point.

## 3. Quiz Changes

- **Q2–Q5 answer index variation**: Previously `answer` indices were `[1, 1, 1, 2, 0]` (three `1`s in a row). Reordered options in Q2–Q5 so `answer` indices vary cleanly across all four positions (`[1, 2, 3, 0, 1]`) with balanced option lengths (`63–78` chars).

## 4. Verification

- `npm run validate -- unix/interface-patterns` → `0 errors · 0 warnings`
- `npm run content -- unix/interface-patterns --all` → `0 likely mistakes (!) · 0 to review (·)`
- `npm run facts -- unix` → `0 names not in unix/facts/unix-reference.json`
- Inspected all 10 steps (`1440x900`), Step 9 (`--dark --size 390x844`), and re-verified Steps 2, 6, 8 after edits; temporary PNGs deleted from `shots/`.
