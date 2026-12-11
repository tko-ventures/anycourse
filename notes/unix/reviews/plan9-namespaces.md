# Review: `unix/plan9-namespaces`

Independent review of [plan9-namespaces.js](file:///Users/tko/.t3/projects/anycourse/content/unix/lessons/plan9-namespaces.js) against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/unix/plan.md`, `content/unix/facts/unix-reference.json`, `content/unix/lab/README.md`, `taoup.pdf`, and desktop/mobile screenshots.

## 1. Facts & Evidence Verification

- **TAOUP citations & claims**:
  - Ch. 20 (pp. 507–509, 514–515): Unix exceptions (`socket(2)`, `ioctl(2)`, `fcntl(2)`) and one global `/` mount namespace vs Plan 9 hierarchical file servers (`/net/tcp`, `/dev/draw`, `ftpfs`), `9P` (`walk`, `open`, `read`, `write`, `clunk`), per-process private namespaces (`bind`, `mount`, `unmount`), 1992 Plan 9 invention of UTF-8 (Ken Thompson & Rob Pike, Book p. 509 fn. 155 / PDF p. 511), and 9P path-walk/RPC cost on tight GUI loops vs shared-memory buffers verified against `taoup.pdf`.
- **Live Docker lab verification**: Ran `unshare --mount` in `anycourse-unix-lab` (`Linux 6.10.14-linuxkit`): mounting `tmpfs` at `/tmp/ns_mnt_test` printed `isolated_tmpfs_mounted=yes` and appeared in `/proc/self/mountinfo` inside the child namespace while the host `/proc/self/mountinfo` remained untouched.
- **Metric & `changes` consistency**: Verified custom syscalls (`2 → 3 → 0 → 2`), global conflicts (`0 → 2 → 0 → 2 → 0`), and `changes` lists across steps 1–10.

## 2. Learnability, Glossary & Visual Fixes

- **Sentence length tightening (#4, #9)**: Tightened Step 4's `9P` definition sentence (`26 → 23` words) and split Step 9's lab summary sentence (`30 → 19 + 13` words). All steps are 51–62 words with 0 em-dashes and typographic quotes.
- **#2 (`Syscall clash`) link routing (visual inspection)**: On `plan9-namespaces--2.png`, `bFile` (`prod`, `style: 'fail'`) placed its `✕` marker right on `aSock`'s path. Adjusted `bFile` to `mid: 0.42, labelAt: 0.16` and `aSock` to `mid: 0.78, labelAt: 0.58`, cleanly separating `staging`, `sock`, `prod`, and both `✕` badges with 0 validator warnings.
- **Glossary uniqueness**: Confirmed all 4 `<span class="term">` terms (`Plan 9`, `9P`, `private namespace`, `FUSE`) are defined on first use with zero duplicates across earlier lessons.

## 3. Quiz Verification

- **Q1–Q4**: Verified scenario-grounded questions, single unambiguous answers, balanced option lengths (`Q1: 69–77`, `Q2: 71–75`, `Q3: 70–83`, `Q4: 70–78` chars), varied `answer` indices (`1, 3, 0, 2`), and accurate `why` explanations.

## 4. Verification

- `npm run validate -- unix/plan9-namespaces` → `0 errors · 0 warnings`
- `npm run content -- unix/plan9-namespaces --all` → `0 likely mistakes (!) · 0 to review (·)`
- `npm run facts -- unix` → `618 mentions of known names · 0 names not in unix/facts/unix-reference.json`
- Screenshots inspected across steps 1–10 (`1440x900`), step 9 (`390x844 --dark`), and step 2 post-edit; generated PNGs removed from `shots/`.
