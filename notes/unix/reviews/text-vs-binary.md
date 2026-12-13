# Review: `unix/text-vs-binary`

Independent review of `content/unix/lessons/text-vs-binary.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/unix/plan.md`, `content/unix/facts/unix-reference.json`, `taoup.pdf` (Ch. 5, pp. 131–137, 147–148), `anycourse-unix-lab`, and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **#8 (PNG chunks) PNG magic signature byte count**: The panel previously wrote `# 8B magic: 89 50 4E 47 0D 0A`, listing only 6 bytes while labeling them 8B. Updated to `# 89 50 4E 47 0D 0A 1A 0A (8B)` so all 8 signature bytes match the PNG specification (and TAOUP Ch. 5, p. 137 / PDF p. 139).
- **#4 (Plain text) TAOUP citation alignment**: Moved `(TAOUP Ch. 5, pp. 133–134)` after `/etc/passwd` rather than directly after `Rule of Transparency` (which originates in Ch. 1, p. 40, while pp. 133–134 cover the `/etc/passwd` case study).
- **Verified byte math, metrics, and continuity**:
  - `node -e` + `anycourse-unix-lab` (`python3 struct.pack("<II", 42, 500).hex()` → `2a000000f4010000`; reading `2a 00 00 00` as big-endian `uint32` → `704,643,072`; ASCII `"42"` → `0x34 0x32`).
  - `1,600 KiB` → `320 KiB` (`5×` compression ratio).
  - Step-to-step `changes`, metrics, and recap `next` callout (`Data File Metaformats: DSV to Trees`) all align.

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **#1 (Binary struct) sentence length**: Split the 26-word sentence defining `<span class="term">serialization</span>` into two crisp sentences (12 and 15 words) so every sentence in the lesson is ≤ 25 words and body counts stay 58–87 words.
- **Term uniqueness**: Verified `<span class="term">` terms (`serialization`, `Endianness`, `self-describing`, `file compression`) do not duplicate any terms from Modules 01–02.
- **Visual inspection**: Inspected all 10 steps (`1440x900`) plus Step 8 (`390x844` dark) and re-verified Step 8 after the panel edit; zero overlaps, clean link labels, clear cell marks.

## 3. Quiz Changes

- **Q3**: Balanced option lengths (`[61, 63, 83, 72]` → `[69, 70, 76, 72]`) so the correct option (`answer: 2`) no longer stands out as the longest choice.
- **Q1–Q4**: Verified single unambiguous answers, realistic distractors, and varied `answer` indices (`1, 0, 2, 3`).

## 4. Verification

- `npm run validate -- unix/text-vs-binary unix/data-metaformats unix/wire-protocols` → `3 lessons checked, 32 steps · 0 errors · 0 warnings`
- `npm run facts -- unix` → `194 mentions of known names · 0 names not in unix/facts/unix-reference.json`
- `npm run content -- unix/text-vs-binary unix/data-metaformats unix/wire-protocols --all` → `3 lessons · 0 likely mistakes (!) · 0 to review (·)`
- Style check (`node -e`): all 10 steps 58–87 words, 0 sentences > 25 words, 0 em-dashes, 0 straight quotes.
- Screenshots (`shots/unix--text-vs-binary--*.png`) inspected and removed after verification.

## Second-Pass Review Fixes (2026-12-13)

- **#3 (`Endianness`)**: Replaced "One bad length byte also scrambles every record behind it." and panel `! 1 bad byte breaks trailing recs` with "One lost or inserted byte also shifts every record behind it." and `! 1 lost byte shifts later recs` (the struct dump has fixed-size records without length fields).
- **#6 (`Scale wall`)**: Fixed `.newsrc` citation (`pp. 134–135` → `pp. 135–136`) and removed the invented `30k groups` ceiling; now notes Pan switched to a private binary cache for startup lag while TAOUP still judges text the better default, with panel `# Pan: binary .newsrc cache`. Clarified `pwd.db` as `BSD’s pwd.db, built by pwd_mkdb`.
- **#8 (`PNG chunks`)**: Corrected PNG callout citation from `pp. 135–137` to `pp. 136–137`.
- **#9 (`Compression`), #10 (`Recap`), & `gzipScene`**: Replaced orphan `1,600 KiB` / `320 KiB` / `28 ms` figures and wrong "Repeated field names" with Step 4's `210 KiB` index shrinking `5×` to `42 KiB` and parsing in `22 ms` ("Repeated words and delimiters"), updating `gzipScene`, `changes`, and `metrics` on Steps 9–10. Kept the 900 KiB PNG referred to consistently as "hero cover images" (Step 7).
- **Quiz (Q3, Q4)**: Replaced standard `tEXt` in Q3 with private ancillary `prVt` (lowercase `p`, maintaining balanced option lengths `[69, 70, 76, 72]`); updated Q4's index size from `1,600 KiB` to `21,000 KiB` to match Step 6.
- **Verification**: `npm run validate -- unix/text-vs-binary` (`10 steps · 0 errors · 0 warnings`), `npm run facts -- unix` (`0 names not in unix/facts/unix-reference.json`), `npm run content -- unix/text-vs-binary --all` (`0 likely mistakes (!) · 0 to review (·)`), plus desktop (`1440x900`, steps `3,6,8,9,10`) and phone (`390x844` dark, steps `8,9`) screenshots inspected and removed.
