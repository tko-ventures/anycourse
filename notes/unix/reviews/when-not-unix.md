# Review: `unix/when-not-unix`

Independent review of `content/unix/lessons/when-not-unix.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/unix/plan.md`, `content/unix/facts/unix-reference.json`, `content/unix/lab/README.md`, `taoup.pdf`, and desktop/mobile screenshots.

## 1. Facts & Continuity Fixes

- **#2 (Bag of bytes) TAOUP page citation**: `p. 513` → `p. 509` (verified via `taoup.pdf` PDFKit: *A Unix File Is Just a Big Bag of Bytes* begins on book p. 509, whereas p. 513 covers job control and exceptions). Also expanded `"corrupt rows"` → `"corrupt binary rows"` so Step 2 body reaches 51 words.
- **#7 (Kernel warts) TAOUP page citation**: `pp. 510–518` → `pp. 511–514` (verified via `taoup.pdf`: *File Deletion Is Forever* p. 511, *Unix Assumes a Static File System* p. 512, *The Design of Job Control Was Badly Botched* pp. 512–513, *The Unix API Doesn’t Use Exceptions* pp. 513–514, and *ioctl(2) and fcntl(2) Are an Embarrassment* p. 514; pp. 516–518 cover open-source economic/environment issues).
- **#8 (UID 0 hazard) TAOUP page citation**: `p. 519` → `pp. 514–515` (verified via `taoup.pdf`: *The Unix Security Model May Be Too Primitive* is on book pp. 514–515, whereas p. 519 covers cultural elitism).
- **Verified citations, numbers, and final-lesson recap**: Confirmed Ch. 1 p. 28 (*What Unix Gets Wrong*), Ch. 13 pp. 355–357 (Emacs integrated context), `1,000 events/s` and `500,000 events/s` marked `(illustrative)`, `60 Hz` = `16.67 ms` (`16 ms budget`), unique `<span class="term">` definitions (`bag of bytes`, `zero-copy`, `capability security`) across Modules 01–08, and **no `next` callout** on Step 10 Recap (final lesson of `unix`).

## 2. Learnability & Diagram Geometry Check

- **Style & readability**: All 10 steps are 50–78 body words, 0 sentences > 25 words, 0 em dashes, and 0 straight quotes in prose.
- **Visual inspection**: Inspected steps 1–10 (`1440×900`) and step 8 (`390×844` dark); every node, `log`, zone, link label, and scorecard panel renders cleanly with zero overlaps or crowding.

## 3. Quiz Changes

- **Q3**: Tightened and balanced option lengths (`83 / 72 / 61 / 62` → `67 / 67 / 64 / 64` chars, spread `3`) so right option `0` does not stand out by length.
- **Q4**: Tightened and balanced option lengths (`62 / 62 / 70 / 77` → `63 / 62 / 63 / 63` chars, spread `1`) so right option `3` does not stand out by length.
- **Q1–Q4**: Verified single unambiguous answers across varied `answer` indices (`1, 2, 0, 3`).

## 4. Verification

- `npm run validate -- unix/when-not-unix` → `10 steps · 0 errors · 0 warnings`
- `npm run facts -- unix` → `618 mentions of known names · 0 names not in unix/facts/unix-reference.json`
- `npm run content -- unix/when-not-unix --all` → `0 likely mistakes (!) · 0 to review (·)`
- Screenshots inspected across steps 1–10 (`1440×900`) and step 8 (`390×844` dark); review PNGs removed from `shots/`.
