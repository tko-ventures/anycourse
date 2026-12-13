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

## Second-Pass Review Fixes (2026-12-13)

- **#5, #9, #10, #11, goals & Q2 (`exit 1` vs `75 EX_TEMPFAIL` and `64 EX_USAGE`)**:
  - Updated Step 5 prose, `changes`, and `Deterministic exit codes` panel, plus `goals`, Q2 `why`, and Step 11 recap: `1` is a generic failure (do not blindly retry), `2` (or `64` `EX_USAGE`) signals invalid usage, and `75` (`EX_TEMPFAIL`) signals a transient failure safe to retry once calls carry a request/idempotency key (without introducing `idempotency` before its `<span class="term">` definition in Step 10).
  - Updated Step 9 prose, `changes`, tags (`retries exit 75`, `timeout exit 75`), and panel (`! pressctl exits 75 (EX_TEMPFAIL)`) plus Step 10 follow-through so Step 9's timeout triggers `EX_TEMPFAIL` and illustrates why retrying without a request key still causes a duplicate write.
- **#5 `changes` (`sig 2` → `exit 2`)**:
  - Replaced `"Usage error sends sig 2 to AI Agent"` with `"Usage error returns exit 2 to AI Agent"` so exit status `2` is not conflated with `SIGINT` (`sig 2`).
- **#1 callout & `finalScene` (`Polyvalent-Program Pattern`)**:
  - Reframed Step 1's callout to explain that `pressctl` is the CLI front-end of a polyvalent design (TAOUP Ch. 11, p. 321: engine library behind CLI, TUI, and web UIs), rather than claiming a single TTY-aware CLI is itself polyvalent; updated `finalScene` tag from `polyvalent OK` to `CLI + agent OK` and folded Step 1's `<span class="term">agent-friendly CLI</span>` sentence so its glossary definition is self-contained.
- **#3, Q1 `why` & Recap (`isatty(1)` vs `NO_COLOR`)**:
  - Clarified across Q1 `why`, Step 3 body/panel, and Step 11 recap that `isatty(1)` shuts off spinners and escapes in pipes, while a non-empty `NO_COLOR` disables ANSI color even on a TTY.
- **#7 (`-draft.md` `getopt` scanning)**:
  - Updated Step 7's panel line from `"# parsed as -d -r -a -f -t!"` to `"# getopt reads -d -r -a -f -t -. -m -d"` and clarified in Step 7 prose that `getopt` reads `-draft.md` as short flags and stops on the first unknown letter.
- **Verification**:
  - `npm run validate -- unix/design-modern-cli` → `11 steps · 0 errors · 0 warnings`
  - `npm run facts -- unix` → `618 mentions of known names · 0 names not in unix/facts/unix-reference.json`
  - `npm run content -- unix/design-modern-cli --all` → `0 likely mistakes (!) · 0 to review (·)`
  - Inspected desktop (`1440x900`) screenshots for Steps 3, 5, 7, 9, 10, 11 and dark phone (`390x844`) screenshots for Steps 5, 10; deleted `shots/unix--design-modern-cli--*.png` afterward.
