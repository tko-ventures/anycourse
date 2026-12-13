# Review: `unix/engine-interface`

Independent review of `content/unix/lessons/engine-interface.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/unix/plan.md`, `content/unix/facts/unix-reference.json`, `taoup.pdf`, and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **#4 (`cdrtools`/`xcdroast` page range)**: Fixed `TAOUP Ch. 11 (pp. 311–312)` → `(pp. 313–317)`. Verified in `taoup.pdf` (PDF pp. 315–319) that *Driver/Engine Pair* (`xcdroast` over `cdrtools`) runs from the bottom of book p. 313 through p. 317.
- **#5 (`fetchmailconf`/`fetchmail` page range)**: Fixed `TAOUP Ch. 11 (pp. 312–315)` → `(pp. 311–312)`. Verified in `taoup.pdf` (PDF pp. 313–314) that *Configurator/Actor Pair* (`fetchmailconf`/`fetchmail`) spans book pp. 311–312.
- **#6 (`lpd`/`gs`/`gv` page range & CUPS wording)**: Fixed `Like lpd and cups feeding Ghostscript (gs) with previewer gv (TAOUP Ch. 11, pp. 315–317)` → `Like lpr/lpd (or modern CUPS) queuing jobs and Ghostscript (gs) with previewer gv (TAOUP Ch. 11, pp. 312–313)`. Verified in `taoup.pdf` (PDF pp. 314–315) that *Spooler/Daemon Pair* (`lpr`/`lpd`) is on book pp. 312–313, `gs`/`gv` is on p. 313, and CUPS does not appear in TAOUP (retained only as a modern equivalent).
- **Verified TAOUP & continuity**: Rule of Separation (`Ch. 1, p. 38`), Separated Engine and Interface (`Ch. 11, p. 310`), Web-browser frontend (`Ch. 11, pp. 322–325`), and `next` callout to `Measure First: Profiling & Locality`.

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **Glossary uniqueness & style**: Verified all 4 `<span class="term">` terms (`separated engine and interface` #3, `configurator` #5, `actor` #5, `spooler` #6) are unique against Modules 01–06 and earlier Module 07 lessons. All steps `46–79` body words, max sentence length `25` words, 0 em dashes, 0 straight quotes.
- **#5 (Link label placement)**: Set `readCfg` (`press.conf` → `press-engine`) `labelAt: 0.72` so `reads` clears the midpoint packet. (Tested `write` `labelAt: 0.32` in Step 1, which triggered a validator overlap warning with `renderLogic`, and reverted `write` to default `0.5` for `0 warnings`.)

## 3. Quiz Review

- **Q1–Q5**: Verified scenario grounding, balanced option lengths (`60–78` chars), varied `answer` indices (`[0, 1, 2, 3, 1]`), and accurate `why` explanations.

## 4. Verification

- `npm run validate -- unix/engine-interface` → `0 errors · 0 warnings`
- `npm run content -- unix/engine-interface --all` → `0 likely mistakes (!) · 0 to review (·)`
- `npm run facts -- unix` → `0 names not in unix/facts/unix-reference.json`
- Inspected all 10 steps (`1440x900`), Step 7 (`--dark --size 390x844`), and re-verified Steps 1 and 5 after edits; temporary PNGs deleted from `shots/`.

## Second-Pass Review Fixes (2026-12-13)

- **Step 1 continuity bridge:** Replaced `"Pressroom starts as press-gui"` with a bridging sentence connecting `press-gui` to the Pressroom suite split out of `press-studio` in `interface-patterns`.
- **Step 4 `mkisofs` accuracy:** Clarified that `cdrecord` burns discs and `mkisofs` builds ISO-9660 disc images (rather than claiming `mkisofs` burns).
- **Q3 `fetchmailconf`/`fetchmail` decoupling:** Replaced the false `"only through a declarative config file"` option with `"The actor runs from its config file and needs no UI at runtime"`, noting in `why` that `fetchmailconf` can also launch `fetchmail` and invoke `fetchmail --configdump`.
- **Spooler/daemon & driver/engine roles (Step 6, goal 5, Q4, Step 7 `changes`, Recap):** Separated TAOUP's spooler/daemon pair (pp. 312–313: `lpr`-style front-end spooler dropping jobs into a spool directory, `lpd`-style background daemon polling the queue) and driver/engine pair (p. 313: `gv`-style driver front-ending a `gs`-style engine). Updated Step 6 diagram flow (`CLI / Cron` & `press-gui` spoolers → `spool queue` → `press-spoold` `daemon (lpd-style)` → `press-render` `engine (gs-style)` ↔ `press-view` `driver (gv-style)`), panel, goal, Q4 option/`why`, Step 7 `changes`, and Recap bullet 4.
- **Verification:** `npm run validate -- unix/engine-interface` (`10 steps · 0 errors · 0 warnings`), `npm run facts -- unix` (`620 mentions · 0 names not in unix/facts/unix-reference.json`), and `npm run content -- unix/engine-interface --all` (`0 likely mistakes (!) · 0 to review (·)`) all passed; inspected desktop (`1440×900`) screenshots for Steps 1, 4, 6, 7, and 10 and phone dark (`390×844`) screenshots for Steps 6 and 9 (plus re-shot Step 6 after geometry adjustments), then removed temporary `shots/unix--engine-interface--*.png` files.
