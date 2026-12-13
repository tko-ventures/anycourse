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

## Second-Pass Review Fixes (2026-12-13)

- **#8 (UID 0 hazard, `:386` & `:406`, noted as "step 9" in second-pass notes) `rwx` / groups attribution**:
  - Updated Step 8 body, callout, and panel: stopped crediting TAOUP Ch. 20 (pp. 514–515) with condemning `rwx`/group security; instead recorded that TAOUP notes the charge against `root` but calls it weak because groups can act as ACLs, while modern sandboxing reopens the question for per-task authority inside a process. Replaced `"! static user groups cannot scope"` with `"! no per-task scope inside process"`.
- **#9 (Capabilities, `:422` & `steadyCapScene` `:43`, noted as "step 10" in second-pass notes) path-scoped capabilities**:
  - Replaced `"Linux capabilities, seccomp filters, Capsicum, or scoped OAuth tokens"` in Step 9 with `"Capsicum capability mode, a read-only directory fd passed to a sandboxed child, Linux Landlock, or scoped OAuth tokens"`, since Linux capabilities split root privileges and `seccomp` filters syscalls rather than scoping path access.
  - Updated `steadyCapScene` scorecard (`board` line 4) from `"+ Caps   → scoped tokens, seccomp"` to `"+ Caps   → Landlock, Capsicum, dir fd"`, and folded `<span class="term">capability security</span>` in Step 9 so its glossary definition is self-contained.
- **#5 (Tight GUI, `:278`, noted as "step 6" in second-pass notes) TAOUP GUI citation**:
  - Replaced the misattributed `TAOUP Ch. 1 (p. 28)` citation with `TAOUP Ch. 20 (pp. 510–511)` (*Unix Support for GUIs Is Weak*), quoting `"Unix still supports this metaphor only poorly and grudgingly"`.
- **#7 (Kernel warts, `:346–347`, `unlinkNode` `:20`, `errnoNode` `:22`, panel `:362–367`, Recap, noted as "step 8" in second-pass notes)**:
  - Fixed `"static local disks"` → `"no standard change notification for long-lived programs"` (in body, `unlinkNode` `sub: 'no undo · no fs notify'`, panel, and Recap).
  - Fixed `"job control (SIGINT, SIGSTOP)"` → `"job control (SIGTSTP/SIGCONT) leaves screen restore to every application"` (and updated `errnoNode` `sub` from `global int · SIGSTOP` to `global int · SIGTSTP`, plus panel line `"! job ctrl punts screen restore"`).
- **#4 (Zero-copy, `:239–240`, panel `:258–262`, helpers `:11–12`, `changes` `:245`/`:282`, Q2 `why` `:101`, Recap)**:
  - Separated in-memory zero-copy formats (`Apache Arrow` / `FlatBuffers`) from on-disk columnar storage (`Parquet`) and query execution (`DuckDB` scanning Arrow columns in process); dropped `Protobuf`, `SQLite`, and `"DuckDB/SQLite scan mmap pages"`.
  - Renamed diagram nodes `Arrow / Parquet` → `Arrow buffers` and `DuckDB / Protobuf` → `DuckDB engine`, updated `changes` in Steps 4–5 to match, and folded `<span class="term">zero-copy</span>` in Step 4 into a self-contained definition.
- **Verification**:
  - `npm run validate -- unix/when-not-unix` → `10 steps · 0 errors · 0 warnings`
  - `npm run facts -- unix` → `614 mentions of known names · 0 names not in unix/facts/unix-reference.json`
  - `npm run content -- unix/when-not-unix --all` → `0 likely mistakes (!) · 0 to review (·)`
  - Inspected desktop (`1440x900`) screenshots for Steps 2, 4, 7, 8, 9, 10 and dark phone (`390x844`) screenshots for Steps 4, 9; deleted `shots/unix--when-not-unix--*.png` afterward.
