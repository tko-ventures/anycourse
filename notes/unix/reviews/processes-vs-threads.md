# Review: `unix/processes-vs-threads`

Independent review of `content/unix/lessons/processes-vs-threads.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/unix/plan.md`, `content/unix/facts/unix-reference.json`, TAOUP Ch. 7 (pp. 189–190, 211–214), and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **#5 (`Crash blast`) em-dash removal**: Removed the em-dash from `“Threads — Threat or Menace?”` in the callout, rewriting cleanly to `"TAOUP Ch. 7 (pp. 211–212) warns that threads discard hardware memory protection between subsystems."` (0 em-dashes across the entire lesson).
- **#6 (`Partition`) TAOUP page refinement**: Updated citation from `pp. 212–214` to `pp. 213–214`, matching where *Process Partitioning at the Design Level* begins in `taoup.pdf` (PDF index 214 = book p. 213).
- **#8 (`2026 bridge`) Rust failure-mode precision**: Changed panel line `! pointer leaks/panics still share` to `! panics or OOM still crash all`, matching safe Rust semantics and Quiz Q5.
- **#9 (`Read-only`) & #10 (`Recap`) `changes` accuracy**: Fixed #9 `changes` (`worker-1, worker-2` → `press-parse, press-lint`) and updated #10 `changes` to include `worker-3, worker-4` and `~ press-parse → worker-1, press-lint → worker-2`.
- **Verified TAOUP citations & next-lesson link**: Ch. 7 pp. 189–190 (*Separating Complexity Control from Performance Tuning*) in #1, pp. 211–212 in #5, pp. 213–214 in #6 and #9; recap `next` callout matches `Minilanguages: Choosing the Right Power`.

## 2. Learnability, Glossary & Diagram Geometry

- **Glossary uniqueness & prose**: Verified all 4 `<span class="term">` entries (`address space` #2, `data race` #3, `mutex` #4, `process partitioning` #6) are unique across Modules 01–05; 0 sentences > 25 words, 0 em-dashes, 0 straight quotes.
- **Diagram inspection**: Inspected all 10 desktop PNGs (`1440x900`) and step 8 dark phone PNG (`390x844`), and re-verified step 8 after editing; all boxes, zones, panels, and links render cleanly without overlap.

## 3. Quiz Changes

- **Q2 & Q4 option rotation for answer variety**: Quiz answers were `[0, 0, 1, 1, 1]` (index `2` never used). Rotated Q2 options (answer `0 → 2`) and Q4 options (answer `1 → 2`) without altering option text so `answer` spans all positions (`[0, 2, 1, 2, 1]`).
- **Q1–Q5 quality**: Option lengths balanced (`ratio <= 1.21`), each testing scenario understanding with clear `why` explanations.

## 4. Verification

- `npm run validate -- unix/processes-vs-threads` → `0 errors · 0 warnings`
- `npm run facts -- unix` → `349 mentions of known names · 0 names not in unix/facts/unix-reference.json`
- `npm run content -- unix/processes-vs-threads --all` → `0 likely mistakes (!) · 0 to review (·)`
- Screenshots inspected across steps 1–10 (`1440x900`) and step 8 (`390x844` dark); step 8 re-shot and verified after edit; all `shots/unix--processes-vs-threads--*.png` deleted.
