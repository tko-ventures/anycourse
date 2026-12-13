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

## Second-Pass Review Fixes (2026-12-13)

Applied findings 1–9 from `notes/unix/second-pass/m08-cheatsheet.md` and updated `content/unix/lab/run-experiments.sh`:

- **Step 3 panel (`:261`)**: Replaced invalid `` echo connect > /net/tcp/ctl `` with Plan 9 `ip(3)` semantics (`+ open clone → write 'connect ...' to /net/tcp/N/ctl`).
- **Step 3 (`:240`, `:246`, `:258`), Step 4 (`:303`), `uiP9` (`:30`), Step 8 `changes`**: Corrected `/dev/draw` vs `rio` roles: `/dev/draw` is the kernel draw device (`#i`), while `rio` serves per-window `/dev/cons` and `/dev/mouse`; updated `uiP9` to `rio (/dev/cons)` (`9P window server`) and Step 3 `ui` to `/dev/draw · rio` (`cons · mouse · #i`).
- **Step 7 (`:424–468`) & Q3 (`:118–128`)**: Removed the misattributed TAOUP pp. 508, 514–515 performance-tax citation, attributed Plan 9's niche status to TAOUP Ch. 20's `"just good enough"` Unix codebase inertia, rebased the 9P RPC overhead onto remote user-level `ftpfs` over a WAN (`Prod ftpfs`, `WAN RTT`), and rewrote Q3 around remote WAN `ftpfs` `Twalk`/`Topen`/`Tread` round-trips.
- **Step 8 (`:470–517`), Goal 5 (`:92`), & Recap bullet 5 (`:542`)**: Replaced the claim that Linux borrowed `/proc` and `FUSE` from Plan 9 with accurate lineage: Linux absorbed Plan 9-like `/proc` files, `clone(2)` modeled on `rfork(2)`, and `v9fs`, while `FUSE` later brought user-space file trees separately.
- **Lab panel (`:47`)**: Fixed the mount command to match the lab script (`> mount -t tmpfs tmpfs /tmp/ns_mnt`).
- **`linuxLabSteadyScene` (`:38`, `:43`, `:57`) & Step 9 `changes` (`:528–532`)**: Relabeled `fuseFs` from `FUSE + tmpfs` to `tmpfs /tmp/ns_mnt` (`kernel tmpfs (ns A)`) and link label to `tmpfs`; renamed zone `nsB` from `unshare --mount B` to `Host namespace` and updated Step 9 `changes`.
- **Step 9 callout (`:526`)**: Distinguished Linux mount namespaces (from Plan 9's per-process namespaces) from container image overlay layers (union mounts, anticipated by Plan 9's `bind -a/-b`).
- **Step 1 callout (`:150`)**: Replaced the misattributed `"everything is a file"` quote with TAOUP Ch. 20's actual wording: `"everything is a byte stream"` (p. 509) and sockets living `"in a different namespace"` (p. 515).
- **Lab script & host-side verification (`content/unix/lab/run-experiments.sh`, Step 9 panel `:48–50`)**:
  - Updated Experiment 6 to pass `-x` on both `infocmp` and `tic` (`infocmp -x xterm-256color > "$TMP/xterm.src"` and `tic -x -o "$TMP/ti" "$TMP/xterm.src"`).
  - Updated Experiment 9 to run a host-side check after `unshare` (`grep -q ns_mnt /proc/self/mountinfo && echo "host_sees_ns_mnt=yes" || echo "host_sees_ns_mnt=no"`).
  - Note: `anycourse-unix-lab` Docker container was offline during this pass, so `content/unix/lab/run-experiments.sh` was verified for shell syntax with `bash -n content/unix/lab/run-experiments.sh` (exit 0) while the container was offline.

### Verification
- `npm run validate -- unix/plan9-namespaces` → `0 errors · 0 warnings`
- `npm run facts -- unix` → `609 mentions of known names · 0 names not in unix/facts/unix-reference.json`
- `npm run content -- unix/plan9-namespaces --all` → `0 likely mistakes (!) · 0 to review (·)`
- `bash -n content/unix/lab/run-experiments.sh` → exit `0`
- Screenshots inspected: steps `1, 3, 4, 5, 6, 7, 8, 9, 10` at `1440x900` (with re-shots on `3, 5, 6, 7` after label routing/ellipsis polish) and step `9` at `390x844 --dark`; cleaned up `shots/unix--plan9-namespaces--*.png`.
