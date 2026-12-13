# Second-pass review: Module 08 + cheatsheet (2026-12-12; applied 2026-12-13 on fix/unix-course-review)

I found 30 problems across the six Module 08 lessons and the cheatsheet; I edited nothing. The worst is the TLS gatekeeper design, confirmed in design-unix-refactor and also present in the cheatsheet. Many TAOUP citations don't say what the lessons credit them with; worst is when-not-unix step 9, which credits TAOUP with an argument the book calls "weak". The cheatsheet also mislabels a measured 43,691× syscall cut as 65,000×, and its "verified" Rule of Parsimony badge misstates the rule ("resist big rewrites"). TAOUP page references use the extracted text (book page = PDF page − 2).

## unix/composable-toolchains

1. **`composable-toolchains.js:403`, step 6 "Version control composes via unified diffs"** (error, high)
   - Quoted: "modern `git` builds fast DAG history directly on the same text-diff seam".
   - Wrong: git stores content-addressed snapshots (blobs and trees) in a DAG of commits. It works out diffs when asked, and packfiles use binary deltas, not unified diffs.
   - Fix: "`git` stores snapshots in a commit DAG but speaks the same unified-diff format (`git diff`, `git apply`, `git format-patch`), so patches flow between tools."

2. **`:446`, step 7, plus Q4 (`:184`) and the recap title** (error, high)
   - Quoted: "editor + `make` + `git` + debugger + profiler form TAOUP Ch. 15's 'Like an IDE, Only Better' (p. 413): 5 swappable specialist tools".
   - Wrong: TAOUP p. 413 is about Emacs as the single integrating front-end that drives those tools: "You can run entire development projects from inside Emacs". On p. 413 it also says profiling is "perhaps the only phase … in which Emacs front-ending does not offer substantial help".
   - Fix: "TAOUP Ch. 15 (p. 413) argues an editor such as Emacs that drives `make`, the debugger and version control gives you an IDE's capabilities, 'only better': you aren't limited by what one IDE vendor foresaw." Reword Q4 to match.

3. **`:236`, step 2 callout** (error, medium)
   - Quoted: "TAOUP Ch. 15 warns that monolithic IDEs trap teams … automation and custom build rules fail first."
   - Wrong: TAOUP (p. 388) says IDEs "make a lot of sense for single-language programming in a tool-poor environment" and that it is "difficult to control an open-ended variety of programming tools with them". The "fail first" claim is not there.
   - Fix: "TAOUP Ch. 15 notes IDEs struggle to control an open-ended variety of tools such as code generators and custom configurators."

4. **`:446`** (learnability, medium)
   - Quoted: "`gdb` reads DWARF symbols inside `app`".
   - Wrong: the lab build compiles with `gcc -c a.c`, without `-g`, so there is no DWARF.
   - Fix: add "(when built with `-g`)".

## unix/portability-standards

1. **`:366`, step 7** (error, high)
   - Quoted: "Applying the SPOT Rule from TAOUP Ch. 18".
   - Wrong: the SPOT Rule is from Ch. 4 (p. 115). Ch. 18 covers DocBook as a single "master format" (p. 466).
   - Fix: "Applying the SPOT Rule (TAOUP Ch. 4) as Ch. 18's DocBook toolchain does, …".

2. **`:89`, Q1** (quiz, high)
   - Quoted: "A new FreeBSD release adds `poll(2)`".
   - Wrong: FreeBSD has had `poll(2)` since the late 1990s, so the premise is false.
   - Fix: a real case. "macOS 10.12 added `clock_gettime(2)`, yet `press-core` still uses its `gettimeofday` fallback. Why?" Answer: "the code tested `#ifdef __APPLE__` instead of `HAVE_CLOCK_GETTIME`".

3. **`:323` and panel `:339`, step 6** (error, medium)
   - Quoted: "Rule of Extensibility: open, documented wire standards let strangers replace any stage without breaking peers."
   - Wrong: the rule (TAOUP p. 48) is about version numbers and self-describing, extensible formats, not about swapping stages.
   - Fix: attribute it to the "standards-as-DNA attitude" (Ch. 17, pp. 446–448). Or keep the rule but say "version and self-describe formats so new clauses can be added without breaking readers."

4. **`:321`, step 6, and Q2 `:100`** (learnability, medium)
   - Quoted: "TAOUP calls open specifications 'DNA' and codebases 'RNA'" (lesson); "Why does TAOUP call IETF RFCs 'Specifications as DNA, Code as RNA'?" (Q2).
   - Wrong: TAOUP's point (p. 446) is that code is disposable, a "scrap-and-rebuild" culture, while standards persist. Its examples include ANSI C, the Single Unix Specification and X11, not only RFCs.
   - Fix: add "so Unix programmers scrap and rewrite code freely while the standard carries continuity". In Q2, say "open standards (IETF RFCs, ANSI C)".

5. **`:463`, step 9 callout** (error, medium)
   - Quoted: "A Unix pipe or CLI boundary isolates license scope as cleanly as it isolates process memory."
   - Wrong: TAOUP p. 429 only says it "is generally believed" that running a subprocess creates no derivative work. The FSF FAQ says intimate exchange of complex internal data structures over pipes can still make one combined program.
   - Fix: "A process boundary is generally believed not to create a derivative work (TAOUP p. 429), as long as the programs exchange ordinary data rather than intimate internal structures."

## unix/plan9-namespaces

1. **`:261`, step 3 panel** (error, high)
   - Quoted: "`echo connect > /net/tcp/ctl`".
   - Wrong: per Plan 9 ip(3) there is no `/net/tcp/ctl`. You open `/net/tcp/clone`, which allocates conversation `N`, then write `connect host!port` to `/net/tcp/N/ctl` while keeping it open. The callout's `/net/tcp/0/ctl` is right.
   - Fix: "+ open clone → write 'connect …' to /net/tcp/N/ctl".

2. **`:240`, plus box `uiP9` `:28`** (error, high)
   - Quoted: "the `rio` window system lives at `/dev/draw`" (lesson); the `/dev/draw` box is subtitled "9P file server".
   - Wrong: `/dev/draw` is the kernel draw device (`#i`). rio serves `/dev/cons`, `/dev/mouse`, `/dev/wctl`, `/dev/winname` and similar.
   - Fix: "the kernel draw device at `/dev/draw` and rio's per-window `/dev/cons` and `/dev/mouse`".

3. **`:428–429`, step 7, and Q3 `:119–127`** (error and quiz, medium)
   - Quoted: "Everything-as-a-file carries a real performance tax (TAOUP Ch. 20, pp. 508, 514–515)".
   - Wrong on attribution: TAOUP makes no such claim. p. 508 says ftpfs users notice only "retrieval speed". TAOUP's reason for Plan 9's failure is that it "fell short of being a compelling enough improvement … an existing codebase that is just good enough" (p. 508). pp. 514–515 are about ioctl, security and names.
   - Wrong on mechanism: local `/dev/draw` is a kernel device, so there is no 9P marshalling, and libdraw batches drawing ops into large writes. Q3's marked answer ("framing 9P RPCs … on tiny updates") is therefore not well founded.
   - Fix: drop the page citation and attribute failure to "just good enough" inertia. Rebase the tax on a remote, user-level 9P server (for example ftpfs over a WAN), and rewrite Q3 around that.

4. **`:472–477`, step 8 title, body and callout** (error, high)
   - Quoted: "Linux borrowed /proc and FUSE from Plan 9"; "its best interfaces moved straight into Linux via `/proc` and `FUSE`".
   - Wrong: FUSE (merged in Linux 2.6.14, 2005) postdates TAOUP and is not a Plan 9 import. `/proc` began in 8th Edition Research Unix (Killian, 1984). TAOUP p. 508 says FreeBSD's `/proc` is "modeled exactly" on Plan 9's and Linux's holds "Plan 9-like" files, and that `clone(2)` is modeled on `rfork(2)`.
   - Fix: "Linux absorbed Plan 9 ideas: a Plan 9-like `/proc`, `clone(2)` modeled on `rfork(2)`, and even a 9P client (v9fs). FUSE later brought the same user-space file-server idea."

5. **`:47`, lab panel** (error, high)
   - Quoted: "`> mount -t tmpfs /tmp/ns_mnt`".
   - Wrong: with no source argument, util-linux mount looks `/tmp/ns_mnt` up in fstab and fails. The lab script uses `mount -t tmpfs tmpfs /tmp/ns_mnt`.
   - Fix: use the lab's exact command.

6. **`:43` (box "FUSE + tmpfs") and `:530`, step 9** (inconsistency, high)
   - Quoted: the box label "FUSE + tmpfs" and the change "~ FUSE daemon gains tmpfs at /tmp/ns_mnt".
   - Wrong: tmpfs is a kernel filesystem, not FUSE. Also, the zone "unshare --mount B" holds `press-worker B`, labelled "host namespace", which contradicts itself.
   - Fix: relabel the box "tmpfs /tmp/ns_mnt" and rename zone B to "Host namespace".

7. **`:526`, step 9 callout** (error, medium)
   - Quoted: "Every container image overlay today is a direct descendant of Plan 9's per-process private mount table."
   - Wrong: image overlays are union mounts (overlayfs), a separate mechanism from mount namespaces.
   - Fix: "Every container's private mount table descends from Plan 9's per-process namespaces; image layers come from union mounts, which Plan 9's `bind -a/-b` union directories also anticipated."

8. **`:150`, step 1 callout** (error, medium)
   - Quoted: "TAOUP Ch. 20 notes that Unix never finished 'everything is a file'".
   - Wrong: that phrase is not in TAOUP. It says "everything is a byte stream" (p. 509) and that sockets live "in a different namespace" (p. 515).
   - Fix: quote one of those phrases instead.

9. **`:524` and Q4 `:130`** (minor)
   - Quoted: "while the host stays untouched".
   - Wrong: this is true (util-linux defaults to private propagation), but `run-experiments.sh` never checks the host side, although the notes call it verified. Q4 tests exactly this.
   - Fix: add a host-side `grep ns_mnt /proc/self/mountinfo` to the lab.

## unix/design-unix-refactor

1. **`:334`, step 6 (also panel `:352–355`, callout `:336`, Q3 `:88–96`, recap)** (error, high; confirms the known bernstein-chaining issue)
   - Quoted: "press-gate binds port 443 and reads tls.key on FD 3. It closes FD 3 …, drops to UID 1001 …, and calls execve(2) into press-parse."
   - Wrong: once the gate execs, nothing keeps terminating TLS. The session keys die with the wiped address space and `press-parse` has no key, so it receives undecryptable ciphertext. Q3's scenario is built on this broken design.
   - Fix: keep a long-lived TLS terminator holding the key, for example an unprivileged `press-tls` proxy or stunnel/hitch. It forwards plaintext over a pipe or socketpair to the parser, which is the stage that gets setuid plus exec. Rewrite Q3 so FD 3 is the key fd leaking into a plaintext-only child.

2. **`:354`, panel** (error, medium)
   - Quoted: "setuid(1001) drops root forever".
   - Wrong: root's GID 0 and supplementary groups survive. The correct order (as in qmail and djb's `setuidgid`) is `setgroups()`, `setgid()`, then `setuid()`.
   - Fix: "+ setgroups + setgid + setuid(1001): root gone for good".

3. **`:206` and metrics `:216–298`, steps 3–5** (inconsistency, high)
   - Quoted: "Monolith size drops from 12 to 4 kLOC" after extracting 320 + 280 + 360 = 960 LOC "without a big-bang rewrite".
   - Wrong: about 7 kLOC vanish. Separately, `privLoc` stays at 12,000 while total code is about 3 kLOC, and step 6's "12,000 → 180" and the "11,820 lines" callout inherit the error.
   - Fix: make the arithmetic close (for example 12 → 11 kLOC after extraction), or explicitly say dead code was deleted. Keep `privLoc` equal to the code actually running as root at each step.

4. **`:375` and panel `:391`** (learnability, medium)
   - Quoted: "finally CLI flags with `--`" and "5. CLI flags + --".
   - Wrong: `--` marks the end of options. It is not a precedence layer.
   - Fix: "finally CLI flags".

## unix/design-modern-cli

1. **`:287`, `:301`, Q2 why `:95`, step 9 `:448`** (inconsistency and learnability, high)
   - Quoted: "`1` for transient runtime or API errors (safe to retry)" and "Only exit code 1 … warrants an unchanged retry".
   - Wrong: step 9 then shows exactly that retry creating a duplicate. By convention 1 is a generic failure (grep no-match, diff found differences, 404). `sysexits.h` defines `EX_TEMPFAIL 75` ("temp failure; user is invited to retry") and `EX_USAGE 64`.
   - Fix: "1 = generic failure (don't blindly retry), 2 = usage (or 64 `EX_USAGE`), 75 `EX_TEMPFAIL` = transient, retry with an idempotency key". Update Q2's why.

2. **`:289`, changes** (error, high)
   - Quoted: "Usage error sends sig 2 to AI Agent".
   - Wrong: an exit status is not a signal, and signal 2 is SIGINT.
   - Fix: "Usage error returns exit 2 to AI Agent".

3. **`:140`, step 1 callout** (error, medium)
   - Quoted: "TAOUP's Polyvalent-Program Pattern (Ch. 11) bridges interactive use and scriptability in one clean interface."
   - Wrong: TAOUP p. 321 defines it as domain logic in a library with several thin UIs (batch CLI, GUI, scripting). A single TTY-aware CLI isn't that.
   - Fix: cite the Filter pattern or Rule of Composition, or say "pressctl is the CLI mode of a polyvalent design: an engine library behind CLI, TUI and web front-ends".

4. **`:84` Q1 why and `:209`** (learnability, medium)
   - Quoted: "honoring `NO_COLOR` suppresses spinners and ANSI escapes"; "Whenever … `NO_COLOR` is set".
   - Wrong: per no-color.org, NO_COLOR disables color only, and only when set to a non-empty value. The spinner is turned off by the `isatty` check.
   - Fix: "`isatty(1)` turns off spinners; a non-empty `NO_COLOR` turns off color."

5. **`:383`, panel** (minor)
   - Quoted: "parsed as -d -r -a -f -t!"
   - Wrong: `-draft.md` gives `d r a f t . m d`, and getopt stops with "invalid option" on the first unknown letter.
   - Fix: "# getopt reads -d -r -a -f -t -. -m -d".

## unix/when-not-unix

1. **`:386` and panel `:406`, step 9** (error, high)
   - Quoted: "TAOUP Ch. 20 (pp. 514–515) flags another structural flaw: Unix's coarse user-ID and `rwx` bitmask security" (lesson); "! static user groups cannot scope" (panel).
   - Wrong: TAOUP raises the "too primitive" charge and then rejects it (pp. 514–515): "This argument is weak, however… each group can in effect function as an ACL". The panel contradicts the book directly.
   - Fix: "TAOUP Ch. 20 (pp. 514–515) records the charge that root is too powerful but calls it weak, since groups can act as ACLs. Modern sandboxing reopens the question for per-task authority."

2. **`:422`, step 10** (error, high)
   - Quoted: "With Linux capabilities, seccomp filters, Capsicum, or scoped OAuth tokens, `preview-plugin` holds read-only access to `/drafts`".
   - Wrong: Linux capabilities split root's privileges into parts, they are not object capabilities. seccomp filters syscalls and can't scope access to a path.
   - Fix: "Capsicum capability mode, a read-only directory fd passed to a sandboxed child, Linux Landlock, or scoped OAuth tokens".

3. **`:278`, step 6** (error, high)
   - Quoted: "TAOUP Ch. 1 (p. 28) notes that Unix excels at batch and text tools, yet lagged at … direct-manipulation graphical interfaces."
   - Wrong: p. 28 is about "mechanism, not policy" and how many options overwhelm users.
   - Fix: cite Ch. 20 pp. 510–511, "Unix Support for GUIs Is Weak": "Unix still supports this metaphor only poorly and grudgingly".

4. **`:346–347`, step 8** (error, high)
   - Quoted: "filesystem APIs assume static local disks" and "job control (`SIGINT`, `SIGSTOP`)".
   - Wrong: TAOUP p. 512's "static file system" means no notification when files change for long-lived programs; it says nothing about local disks. Job control uses SIGTSTP, SIGTTIN, SIGTTOU and SIGCONT. SIGINT is not job control, and SIGSTOP is not generated by the terminal. TAOUP's complaint is that job control "punts … saving and restoring the state of the screen, to the application".
   - Fix: "no standard change notification for long-lived programs", and "job control (`SIGTSTP`/`SIGCONT`) leaves screen restore to every application".

5. **`:239–240`, panel `:259–260`, Q2 why `:101`** (error, medium-high)
   - Quoted: Protobuf, Arrow and Parquet listed as zero-copy; "DuckDB/SQLite scan mmap pages".
   - Wrong: Protobuf requires parsing (FlatBuffers and Cap'n Proto are the zero-copy ones). Parquet is encoded and compressed on disk. Arrow is the zero-copy in-memory format. DuckDB uses its own buffer manager, and SQLite's mmap is off by default (`mmap_size=0`).
   - Fix: "Arrow (or FlatBuffers) buffers read in place; Parquet for compact storage; DuckDB queries Arrow columns in process." Change Q2's why to "Arrow, FlatBuffers".

## Cheatsheet (`content/unix/pages/cheatsheet.js`)

1. **`:99`** (error, high)
   - Quoted: "slash syscall counts by 4,000×–65,000×".
   - Wrong: the lab measured 262,146 → 66 (about 3,972×) and → 6 (about 43,691×).
   - Fix: "≈4,000×–44,000× (lab)".

2. **`:67`** (error, high)
   - Quoted: "privileged listener -> TLS -> setuid(2) drop -> untrusted parser".
   - Wrong: the same TLS flaw as design-unix-refactor. An exec'd TLS stage can't keep terminating TLS.
   - Fix: "privileged listener -> setuid drop -> parser, with TLS terminated by a persistent proxy".

3. **`:43`, and the facts default** (error, medium)
   - Quoted: "Avoid mid-size compromises ('mushy middle')".
   - Wrong: "mushy middle" is not in TAOUP. Ch. 13 (p. 354) says "the middle ground is unstable", about editors, not Parsimony.
   - Also wrong: the "verified" badge reads "resist big rewrites" (`unix-reference.json:418`, `dump-facts.mjs:152`). The rule is "Write a big program only when it is clear by demonstration that nothing else will do" (p. 40).
   - Fix: badge "Ch. 1 p. 40 · big only when proven necessary". Drop the quoted phrase.

4. **`:101`** (error, medium)
   - Quoted: "typed binary (Parquet/Protobuf) … for ultra-low-latency zero-copy paths".
   - Fix: "Arrow/FlatBuffers zero-copy; Parquet for columnar storage".

5. **`:100`** (minor)
   - Quoted: "namespaces and /proc continue Plan 9's 'everything is a file' model".
   - Fix: "namespaces continue Plan 9's private namespaces; /proc its file-based control".

6. **Rule names** — all 17 match TAOUP Ch. 1 and the signal numbers check out.

## Cross-lesson observations
- **Credited claims not in the cited text.** Seven TAOUP citations credit wording or views that aren't on the cited pages: composable-toolchains 2–3, plan9-namespaces 3 and 8, portability-standards 3, and when-not-unix 1 and 3. Most come from loose paraphrase attached to an exact page number.
- **TLS design reused.** The bernstein-chaining TLS design appears in three places: bernstein-chaining, design-unix-refactor and the cheatsheet. Fix it in all three together, along with the order of setgroups, setgid and setuid.
- **"Rule of …" labels.** Several rules are cited for ideas they don't state (Extensibility, Polyvalent pattern, Parsimony). A check of every such label against the rule's own text on pp. 36–48 would catch more of these.
