# Review: `unix/transparency-discoverability`

Independent review of `content/unix/lessons/transparency-discoverability.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/unix/plan.md`, `content/unix/subject.js`, `content/unix/facts/unix-reference.json`, `content/unix/lab/README.md`, `taoup.pdf` (Chapter 6), and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **#3 (Two axes), Q1 `why`, & #10 (Recap) `kmail` factual inversion (TAOUP Ch. 6, pp. 168–171, 185; PDF pp. 170–173, 187)**: The original Step 3 body (`"Classic kmail has high GUI discoverability yet hides protocol failures"`), panel (`! kmail: high GUI, opaque wire`), Q1 `why`, and Recap bullet 2 inverted TAOUP’s actual `kmail` case study. TAOUP praises `kmail` for pairing a friendly GUI with an unobtrusive status bar that echoes live SMTP transaction lines and obeys the Rule of Repair (contrasting it against typical end-user GUIs that suppress wire errors). Updated Step 3 body/panel, Q1 `why`, and Step 10 Recap bullet 2 to contrast typical opaque GUIs against `kmail`’s status-bar transparency and `fetchmail -v`.
- **Verified TAOUP & lab facts**:
  - `fetchmail -v` live IMAP/SMTP wire transcript and password masking (TAOUP Ch. 6, pp. 164–166; PDF pp. 166–168).
  - `gcc -E` (`744` preprocessed C lines on `hello.c` in `content/unix/lab/README.md`), `gcc -S` (`.s` assembly text), `gcc -v` (`cc1` and `collect2` sub-invocations), also re-verified live via `docker exec anycourse-unix-lab` (`gcc 12.2.0` on `aarch64-linux-gnu`).
  - Zen of Transparency & avoiding overprotectiveness (TAOUP Ch. 6, pp. 180–185; PDF pp. 182–187), Rule of Silence (Ch. 1, p. 43).
- **Continuity & forward reference**: Builds on `wire-protocols` (`A001`/`A002` IMAP commands) and ends with an exact `next` callout to `Editable Views & Lossless Textualizers` (`editable-views`).

## 2. Learnability, Glossary & Diagram Geometry

- **#2 (Silent hang) sentence length**: Shortened the 26-word sentence (`"With 0 KiB of diagnostic output and 3 opaque stages..."`) to 20 words (`"With 0 KiB of traces and 3 opaque stages, the operator cannot tell whether IMAP, gcc, or the cache stalled."`).
- **Glossary uniqueness**: Verified all 4 `<span class="term">` entries (`Discoverability`, `Transparency`, `verbose tracing`, `overprotectiveness`) are defined on first appearance and do not duplicate any term in Modules 01–03.
- **Body word counts & typography**: All steps are 49–71 words (Recap 97 words), 0 sentences > 25 words, 0 em-dashes, typographic quotes used throughout.
- **Visual inspection**: Inspected all 10 desktop (`1440×900`) steps and Step 7 (`390×844` dark phone) plus re-shot Steps 3 and 10 after edits; zero overlaps, clean `Safety guard` zone framing, readable labels and panels.

## 3. Quiz Review

- **Q1–Q4**: Verified scenario-grounded understanding questions, unambiguous answers, balanced option lengths (`42/38/38/39`, `55/53/46/45`, `54/52/54/48`, `61/52/51/63` chars), and varied `answer` indices (`1, 0, 2, 3`). Fixed Q1 `why` regarding `kmail`.

## 4. Verification

- `npm run validate -- unix/transparency-discoverability` → `10 steps · 0 errors · 0 warnings`
- `npm run content -- unix/transparency-discoverability --all` → `0 likely mistakes (!) · 0 to review (·)`
- `npm run facts -- unix` → `0 unknown names`
- All temporary `shots/unix--transparency-discoverability--*.png` files deleted after visual inspection.

## Second-Pass Review Fixes (2026-12-13)

- **Ch. 6 definitions, Q1, & Ch. 11 bridge (`transparency-discoverability.js` Q1, Steps 3–5, Step 10):** Replaced the UI-ease framing of discoverability with TAOUP Ch. 6 definitions (pp. 159–160): **transparency** as the passive quality (forming a simple, predictive mental model) and **discoverability** as the active quality (docs, `fetchmail -v`, `gcc -E/-S/-v` that help build that model). Rewrote Q1 around TAOUP's Linux kernel (transparent, not discoverable) vs Emacs Lisp libraries (discoverable, not transparent) pair, updated Step 3 text/tags/panel to match, noted that `-v` is an active discoverability feature making behavior transparent, and added a one-sentence bridge explaining that Ch. 11 uses "discoverability" in a narrower UI-help sense and excludes it as a metric.
- **Step 1 IMAP/SMTP accuracy:** Corrected Step 1 so `press-sync` pulls drafts over IMAP and sends notices over SMTP (since SMTP is push-only).
- **Step 4 wire transcript panel:** Retitled the panel `press-sync -v transcript`, moved `< * OK IMAP ready` before client commands, redacted login credentials (`****`), and used valid `UID FETCH 412 (BODY.PEEK[])`.
- **Step 6 Zen of Transparency & Recap:** Updated Step 6 body, callout, panel, and Recap bullet 4 to state TAOUP's Zen of Transparency (Ch. 6, p. 180: do not layer too much abstraction over what your code manipulates).
- **Step 7 overprotectiveness:** Updated the definition of overprotectiveness (and Step 7 goal/title/callout/Q3 `why`/Recap) to distinguish hiding details by default from making internal state, OS errors, and manual overrides inaccessible (TAOUP Ch. 6, p. 182).
- **Verification:** `npm run validate -- unix/transparency-discoverability` (`10 steps · 0 errors · 0 warnings`), `npm run facts -- unix` (`618 mentions · 0 names not in unix/facts/unix-reference.json`), and `npm run content -- unix/transparency-discoverability --all` (`0 likely mistakes (!) · 0 to review (·)`) all passed; inspected desktop (`1440×900`) screenshots for Steps 3, 4, 6, 7, and 10 and phone dark (`390×844`) screenshots for Steps 4 and 7, then removed temporary `shots/unix--transparency-discoverability--*.png` files.
