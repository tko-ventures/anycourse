# Review: `unix/design-modern-cli`

Independent review of `content/unix/lessons/design-modern-cli.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/unix/plan.md`, `content/unix/facts/unix-reference.json`, `content/unix/lab/README.md`, `taoup.pdf`, and desktop/mobile screenshots.

## 1. Facts & Clarity Fixes

- **#6 (Config stack) `.netrc` permissions wording**: Fixed inverted callout phrasing from `(mode stricter than 0600)` to `(require mode 0600 or stricter)` so rejecting group/world-readable modes like `0644` is stated accurately.
- **Verified citations, ground truth, and continuity**: Confirmed TAOUP Ch. 11 p. 320 (`Polyvalent-Program Pattern`), Ch. 10 (5-layer stack, `XDG_CONFIG_HOME`, `.netrc` `0600`), `isatty(1)` + `NO_COLOR` (`FD 1` vs `FD 2`), POSIX `--` end-of-options sentinel (`content/unix/lab/README.md` `getopt` experiment), unique `<span class="term">` definitions (`agent-friendly CLI`, `TTY`, `dry run`, `idempotency`) with zero duplicates against Modules 01–08, and recap `next` callout pointing to **When Not to Follow the Unix Way**.

## 2. Learnability & Diagram Geometry Fixes

- **#2 (ANSI choke) sentence length**: Split the 28-word sentence defining `TTY` into two short sentences (`"A <span class="term">TTY</span> is an interactive terminal device. Because pressctl never checks whether FD 1 (stdout) is a TTY, it writes ANSI color escapes and spinners into the pipe."`) so every sentence in the lesson is ≤ 25 words.
- **Link label placement across Steps 1–11 (visual inspection)**:
  - Set `agCmd` `labelAt: 0.25` (clears `pipe loop` / `bad flag` / `retry publish` from midpoint packets).
  - Set `cfgLink` `labelAt: 0.30` (clears `5 layers` from midpoint blue ring packets in Steps 6 and 8).
  - Set `toOut` `labelAt: 0.72` and `toErr` `labelAt: 0.68` (moves `NDJSON`, `table + color`, `quiet on ok`, and `FD 2 if TTY` onto clean horizontal runs away from adjacent parallel link stubs and midpoint packets).
- **Style & readability**: Verified all 11 steps stay at 51–104 body words, 0 sentences > 25 words, 0 em dashes, and 0 straight quotes in prose.

## 3. Quiz Review

- Verified all 5 questions test scenario judgment (`isatty(1)` + `NO_COLOR` + `stderr`, exit code `2` vs `1` retry semantics, `PRESSCTL_API_KEY` precedence + `0600` `.netrc`, `--dry-run -- -notes.md`, and `--idempotency-key` deduplication).
- Balanced option lengths (`56–63`, `45–54`, `60–72`, `28–39`, `51–61` chars) and varied answer indices (`2, 1, 3, 0, 2`).

## 4. Verification

- `npm run validate -- unix/design-modern-cli` → `11 steps · 0 errors · 0 warnings`
- `npm run facts -- unix` → `618 mentions of known names · 0 names not in unix/facts/unix-reference.json`
- `npm run content -- unix/design-modern-cli --all` → `0 likely mistakes (!) · 0 to review (·)`
- Screenshots inspected across steps 1–11 (`1440×900`), step 6 (`390×844` dark), and re-verified steps 2, 6, 8, 10 after final edits; review PNGs removed from `shots/`.
