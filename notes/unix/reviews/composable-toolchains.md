# Review: `unix/composable-toolchains`

Independent review of [composable-toolchains.js](file:///Users/tko/.t3/projects/anycourse/content/unix/lessons/composable-toolchains.js) against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/unix/plan.md`, `content/unix/facts/unix-reference.json`, `content/unix/lab/README.md`, `taoup.pdf`, and desktop/mobile screenshots.

## 1. Facts & Continuity Fixes

- **#8 (`mtime trap`) `CFLAGS` behavior**: Previously wrote that changing `CFLAGS` from `-O0` to `-O2` causes `make` to `"skip compiling and link mismatched objects"`. Clarified that `make` skips unchanged `b.o` and `main.o` and links mismatched objects on the next edit (otherwise `'app' is up to date` skips linking too).
- **#9 (`2026 bridge`) `Ninja` vs `Bazel` hashing accuracy**: Previously grouped `Ninja` and `Bazel` as both hashing `"file bytes, compiler flags, and tool versions"`. Updated Step 9 prose and diagram (`hash cmds + src`) to distinguish that `Ninja` hashes build command lines (catching `CFLAGS` changes while using `mtime` for inputs), whereas `Bazel` hashes file bytes, flags, and tool versions.
- **Verified lab & TAOUP evidence**: Confirmed incremental `make` DAG (`a.o: a.c defs.h`, `b.o: b.c`, `main.o: main.c`, `app: a.o b.o main.o`) live in `anycourse-unix-lab` (`GNU Make 4.3` on `Linux 6.10.14-linuxkit`: `touch defs.h` runs only `gcc -c a.c` and `gcc -o app a.o b.o main.o`, skipping `b.o` and `main.o`), verified TAOUP Ch. 15 p. 413 (`"Like an IDE, Only Better"`, PDF p. 415), and verified illustrative 12 s → 2 s → 1 s metrics are explicitly labeled illustrative.

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **Sentence length tightening (#3, #9)**: Tightened Step 3 (`27 → 24` words) and split Step 9's `LSP` sentence (`27 → 15 + 14` words) so all sentences stay under 25 words and body word counts remain 49–74 words.
- **#3 `changes` accuracy**: Updated `changes` to reflect that `CI / Shell` was already introduced in Step 2 and is unblocked in Step 3 (`~ CI / Shell unblocked to run Makefile`, `+ Editor (vi / Emacs), Source tree, and make + gcc`).
- **#9 & #10 (`modernScene`) link crossing fix (visual inspection)**: `edToSrc` (`edits`, `mid: 0.35`) previously crossed `srcToLsp` (`index`, `mid: 0.68`) right at the `index` label. Adjusted both to `mid: 0.74` with `edToSrc` `labelAt: 0.22` and `srcToLsp` `labelAt: 0.50`, eliminating the crossing and label overlap completely.
- **Glossary uniqueness**: Confirmed all 4 `<span class="term">` terms (`composable toolchain`, `dependency graph`, `incremental build`, `unified diff`) are defined on first appearance with zero duplicates across earlier lessons.

## 3. Quiz Verification

- **Q1–Q4**: Verified scenario grounding, single unambiguous answers, balanced option lengths (`Q1: 61–73`, `Q2: 65–72`, `Q3: 66–68`, `Q4: 70–73` chars), varied `answer` indices (`1, 2, 0, 3`), and clear `why` explanations.

## 4. Verification

- `npm run validate -- unix/composable-toolchains` → `0 errors · 0 warnings`
- `npm run content -- unix/composable-toolchains --all` → `0 likely mistakes (!) · 0 to review (·)`
- `npm run facts -- unix` → `618 mentions of known names · 0 names not in unix/facts/unix-reference.json`
- Screenshots inspected across steps 1–10 (`1440x900`), step 9 (`390x844 --dark`), and step 9 post-edit; generated PNGs removed from `shots/`.

## Second-Pass Review Fixes (2026-12-13)

Applied findings 1–4 from `notes/unix/second-pass/m08-cheatsheet.md`:

- **Step 6 (`:403`) & `vcs` box (`:33`)**: Replaced the claim that `git` builds DAG history directly on the text-diff seam with accurate content-addressed snapshot semantics: `git` stores snapshots in a commit DAG while speaking unified diffs (`git diff`, `git apply`, `git format-patch`) so patches flow between tools; updated `vcs` node subtitle from `text diff history` to `diffs & commit DAG`.
- **Step 7 (`:446`), Q4 (`:184`), & Step 10 Recap title (`:532`)**: Replaced the misattribution of 5 separate tools to TAOUP Ch. 15 p. 413 (`"Like an IDE, Only Better"`). Step 7 now reflects TAOUP p. 413 accurately: an editor such as `Emacs` driving `make`, the debugger, and version control gives IDE capabilities without one vendor's limits while keeping 5 specialist tools swappable. Reworded Q4 to match and updated the Recap title to `"Composable tools beat closed IDEs"`.
- **Step 2 callout (`:236`)**: Replaced the unsupported `"automation and custom build rules fail first"` claim with TAOUP Ch. 15 (p. 388): IDEs struggle to control an open-ended variety of tools such as code generators and custom configurators.
- **Step 7 (`:445`)**: Added `(when built with -g)` after `` `gdb` reads DWARF symbols inside `app` `` because the lab's `Makefile` compiles with `gcc -c a.c` without `-g`.

### Verification
- `npm run validate -- unix/composable-toolchains` → `0 errors · 0 warnings`
- `npm run facts -- unix` → `618 mentions of known names · 0 names not in unix/facts/unix-reference.json`
- `npm run content -- unix/composable-toolchains --all` → `0 likely mistakes (!) · 0 to review (·)`
- Screenshots inspected: steps `2, 6, 7, 8, 9, 10` at `1440x900` and step `9` at `390x844 --dark`; cleaned up `shots/unix--composable-toolchains--*.png`.
