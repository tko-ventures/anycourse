# Review: `unix/portability-standards`

Independent review of [portability-standards.js](file:///Users/tko/.t3/projects/anycourse/content/unix/lessons/portability-standards.js) against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/unix/plan.md`, `content/unix/facts/unix-reference.json`, `taoup.pdf`, and desktop/mobile screenshots.

## 1. Facts & Evidence Verification

- **TAOUP citations & claims**:
  - Ch. 17 POSIX (IEEE 1003.1) & ISO C baseline (`poll(2)` replacing Linux-specific `epoll(2)`, `TMPDIR`, `getopt`), `LC_ALL` / `LANG` and UTF-8 self-synchronizing ASCII-compatible streams, and `"Specifications as DNA, Code as RNA"` verified against `taoup.pdf` (Book p. 446 / PDF p. 448) and `Rule of Extensibility` (Ch. 1 p. 48).
  - Ch. 17 feature probing (`HAVE_*` capability checks over OS-name `#ifdef` guesses) verified against `taoup.pdf` (Book p. 492 / PDF p. 494: `"Always write your portability layer to select based on a feature, never based on a platform"`).
  - Ch. 18 single-source XML documentation (`docs.xml` → `man`, HTML, PDF) and `SPOT Rule` verified against `taoup.pdf` (Book pp. 466–470 / PDF pp. 468–472) and `unix-reference.json` (`SPOT Rule`, Ch. 4 p. 115).
  - Ch. 16 & 19 reuse and license boundaries (MIT/BSD permissive vs GPL copyleft vs LGPL/MPL scope; subprocess pipe boundary avoiding linked derivative works) verified against `taoup.pdf` (Book pp. 428–429 / PDF pp. 430–431).
- **Metric & arithmetic consistency**: Verified bug counts (`0 → 6 → 3 (2 macOS + 1 BSD quirks) → 1 → 0`), `#ifdef` counts (`0 → 14 → 4 (14 − 10 dropped) → 0`), and reuse blockers (`0 → 3 → 0`) across steps 1–10.

## 2. Learnability, Glossary & Visual Check

- **Style & readability**: All 10 steps stay within 48–70 body words, 0 sentences > 25 words, 0 em-dashes, and typographic quotes throughout. `changes` accurately track every added/removed/updated node and metric transition.
- **Glossary uniqueness**: Confirmed all 4 `<span class="term">` terms (`POSIX`, `feature probing`, `open standard`, `copyleft`) are defined in context on first use with zero duplicates across earlier lessons.
- **Visual inspection**: Inspected steps 1–10 (`1440x900`) and step 9 (`390x844 --dark`); all layouts, tags, panels, and links render cleanly with no overlaps or crossed labels.

## 3. Quiz Changes

- **Q4 answer index variation**: Reordered Q4 options (swapping options 1 and 3) and updated `answer: 3` so answer indices span all four positions (`0, 1, 2, 3`) across Q1–Q4 instead of `[0, 1, 2, 1]`. Option lengths remain balanced (`Q1: 58–73`, `Q2: 62–67`, `Q3: 58–71`, `Q4: 56–66` chars) with clear `why` rationales.

## 4. Verification

- `npm run validate -- unix/portability-standards` → `0 errors · 0 warnings`
- `npm run content -- unix/portability-standards --all` → `0 likely mistakes (!) · 0 to review (·)`
- `npm run facts -- unix` → `618 mentions of known names · 0 names not in unix/facts/unix-reference.json`
- Screenshots inspected across steps 1–10 (`1440x900`) and step 9 (`390x844 --dark`); generated PNGs removed from `shots/`.
