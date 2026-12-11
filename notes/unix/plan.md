# The Art of Unix Programming — Course Plan & Shared World

## 1. Scope, Sources & Empirical Ground-Truth Plan

- **Primary design source:** Eric S. Raymond, *The Art of Unix Programming* (Addison-Wesley, 2003; `taoup.pdf`, Parts I–IV + Appendix D *Rootless Root*). Every architectural principle, rule, taxonomy, and classic case study cites exact TAOUP chapters and **book page numbers** (in `taoup.pdf`, PDF page ≈ book page + 2 starting at Ch. 1 p. 25 / PDF p. 27).
- **Modern 2026 bridge:** Stay faithful to TAOUP’s timeless engineering craft and classic case studies (`grep`, `awk`, `sed`, `make`, `gcc`, `fetchmail`, `SMTP`/`POP3`/`IMAP`, `terminfo`/`SNG`, `qmail`/Bernstein chains, `cdrtools`/`xcdroast`, `ed`/`vi`/`Sam`/`Emacs`/`Wily`, `Plan 9`), while explicitly bridging how those ideas evolved into modern practice:
  - DSV / RFC 822 / Record-Jar / XML → JSON, NDJSON, TOML, YAML, and schema-versioned binary envelopes (Protobuf / Parquet).
  - RCS / CVS / manual patch tarballs → Git, unified diffs, and automated CI checks.
  - Plan 9 per-process mount namespaces → Linux `unshare` mount namespaces, `/proc`, FUSE, and OCI containers.
  - Multiprogramming & IPC → process pipelines, Unix domain sockets, Go/CSP channels, and modern thread safety (Rust) vs shared-memory mutexes.
  - Classic Unix CLI rules → modern terminal ergonomics (`XDG_CONFIG_HOME`, `--json`, `NO_COLOR`, dry-run, deterministic exit codes) built for both humans and coding/AI agents.
- **Empirical ground truth:** Private Docker Linux lab (`content/unix/lab/`, `debian:bookworm-slim` container `anycourse-unix-lab`) + live POSIX/Linux measurements (`PIPE_BUF`, Linux pipe buffer capacity via `F_GETPIPE_SZ`, `SIGPIPE` signal `13` / shell exit `141`, standard FDs `0`/`1`/`2`, `strace -c` syscall counts for 1-byte vs 4 KiB / 64 KiB reads, streaming pipeline RSS vs load-all RSS, `gcc -v -E -S`, `infocmp`/`tic`, `make` incremental DAG, `.netrc` `0600`, `unshare --mount`) + `content/unix/facts/dump-facts.mjs` → `content/unix/facts/unix-reference.json` covering verified POSIX/Linux tools, syscalls, signals, env vars, and TAOUP’s 17 rules, interface patterns, IPC taxonomy, and complexity terms.
- **Audience:** Software engineers comfortable writing application code and working in a terminal who want a deep, visual, architectural command of Unix software design craft.
- **Structure:** 8 modules, 32 lessons (10–11 steps each, 4–5 quiz questions each), 1 interactive Cheatsheet (`content/unix/pages/cheatsheet.js`), auto-generated Glossary (`#/unix/glossary`), ground-truth reference (`content/unix/facts/`), and private Docker lab (`content/unix/lab/`).

---

## 2. One Shared World: Pressroom

Every lesson follows **Pressroom**, a technical publishing, asset-processing, and build distribution toolchain (echoing Unix’s Bell Labs document-processing origin). Across the course, Pressroom evolves from a hacked-together single-binary document converter into a clean suite of composable filters, text formats, privilege-separated daemons, minilanguages, generators, and separated frontends. Classic Unix systems (`grep`, `awk`, `sed`, `make`, `gcc`, `fetchmail`, `mutt`, `SMTP`/`IMAP`, `terminfo`, `SNG`, `qmail`, `cdrtools`/`xcdroast`, `ed`/`vi`/`Sam`/`Emacs`/`Wily`, `Plan 9`) anchor the real-world comparisons.

Icons and tones stay fixed across all 32 lessons (only glyphs from `engine/icons.js`):

| Cast / Concept | Drawn as |
| --- | --- |
| Authors / Operators / CLI Users | `icon: 'user'` or `'users'`, `tone: 'slate'` |
| Source Docs / Text Files / Config / Specs | `icon: 'file'`, `tone: 'blue'` |
| Filter / Pipeline Stage (`press-fmt`, `press-lint`, `grep`, `awk`) | `icon: 'filter'`, `tone: 'green'` |
| Core Engine / Compiler / Generator (`press-core`, `make`, `gcc`) | `icon: 'gear'` or `'code'`, `tone: 'teal'` |
| Shell / Orchestrator / Router / Dispatcher | `icon: 'split'` or `'merge'`, `tone: 'blue'` |
| Pipe / Stream / Ring Buffer / FD Channel | `log(...)` (`offsets: false` for buffers) or `icon: 'stream'`, `tone: 'green'` |
| Web Preview / GUI Frontend / Editor (`press-ui`, browser) | `icon: 'globe'` or `'layers'`, `tone: 'violet'` |
| Mail / Protocol Server / Network Peer (`SMTP`/`IMAP`/`HTTP` daemon) | `icon: 'mail'` or `'service'`, `tone: 'orange'` |
| Gatekeeper / Security Wrapper / Auth / Sandbox (`setuid`, TLS, `.netrc`) | `icon: 'shield'` or `'lock'`, `tone: 'amber'` |
| Disk / Cache / Compiled Binary / Terminfo / Archive | `icon: 'disk'` or `'box'`, `tone: 'teal'` |
| Profiler / Telemetry / `-v` Trace / Debugger | `icon: 'search'` or `'chart'`, `tone: 'pink'` |
| Data Table / Lookup Registry / Grammar Spec | `icon: 'table'` or `'registry'`, `tone: 'violet'` |
| Process / Host / Sandbox / Namespace / Module Boundary | `zone(...)` in `slate`, `green`, `blue`, `amber`, or `violet` |
| Failure, Corruption, `SIGPIPE`, Race/Deadlock, Exploit, Drift | `tone: 'red'` / `state: 'down'` (failure only) |

Custom packet `kinds` in `content/unix/subject.js`:
- `line`: `{ shape: 'sq', tone: 'green', label: 'text line / stream' }`
- `bin`: `{ shape: 'big', tone: 'violet', label: 'binary blob' }`
- `diag`: `{ shape: 'dot', tone: 'amber', label: 'stderr / trace' }`
- `sig`: `{ shape: 'diamond', tone: 'red', label: 'signal / exit' }`
- `cmd`: `{ shape: 'ring', tone: 'blue', label: 'protocol / command' }`

Record/item keys use single letters `A`…`F` so each letter keeps a consistent color across `log(...)` and animated flows. Red is reserved strictly for failures, crashes, corruption, races, exploits, and non-zero failure signals.

---

## 3. Phase 2 Blueprint: Lab, Ground Truth & Cheatsheet

Before writing lessons in Module 01, a dedicated setup commit builds the empirical lab, ground-truth reference, and interactive Cheatsheet:

### A. Private Container Lab (`content/unix/lab/`)
- `Dockerfile`: `FROM debian:bookworm-slim`, installs `bash`, `dash`, `coreutils`, `diffutils`, `gawk`, `sed`, `grep`, `gcc`, `make`, `ncurses-bin`, `strace`, `python3`, `socat`, `procps`, `file`, `gzip`, `man-db`, `perl`, `time`.
- `docker-compose.yml`: defines private service `anycourse-unix-lab` (isolated container name, sleep infinity entrypoint for `docker exec`).
- `README.md`: exact commands to start, run experiments, inspect results, and tear down without touching host state.
- `run-experiments.sh`: reproducible verification harness (timing benchmarks run 3× and report median):
  1. **Pipe atomicity & ring capacity:** `getconf PIPE_BUF /` (`4096` B) and Linux `fcntl(fd, F_GETPIPE_SZ)` via `python3` (`65536` B = `64 KiB`).
  2. **`SIGPIPE` & shell exit code:** `bash -c 'yes | head -n 1; echo "${PIPESTATUS[@]}"'` verifying `SIGPIPE` (`13`) produces `141` (`128 + 13`).
  3. **Streaming pipeline RAM vs load-all RAM:** 50 MiB generated text stream through `grep | awk | wc -l` vs Python `read()` load-all via `/usr/bin/time -v` peak RSS.
  4. **Syscall locality & batching:** `strace -c` on C/Python loops reading a 1 MiB file 1 byte at a time vs 4096 B vs 65536 B, demonstrating the 4096× / 65536× syscall drop.
  5. **Compiler transparency:** `gcc -v`, `gcc -E`, `gcc -S` on a minimal C helper showing preprocessor, assembly, and linker sub-invocations.
  6. **Lossless textualizer round-trip:** `infocmp xterm-256color > term.src`, inspect textual fields, recompile with `tic -o /tmp/ti term.src`, verify binary output.
  7. **Incremental `make` DAG:** build a 3-file C target, `touch` one header, confirm `make` rebuilds only dependent `.o` targets while skipping unchanged modules.
  8. **POSIX `getopt` & config conventions:** `--` end-of-options sentinel, `-` stdin pseudo-filename, `.netrc` `0600` permission check, and env-vs-flag precedence.
  9. **FD tables & Linux mount namespaces:** inspect `/proc/$$/fd` (`0`, `1`, `2`) and `unshare --mount` (when run with user/mount namespace capability or documented container behavior) illustrating Plan 9 private namespace lineage.

### B. Ground Truth (`content/unix/facts/`)
- `dump-facts.mjs`: queries the running `anycourse-unix-lab` container (`uname -r`, `bash --version`, `gcc --version`, `make --version`, `gawk --version`, `getconf PIPE_BUF /`, `F_GETPIPE_SZ`, `kill -l` signals) and merges verified POSIX utilities, C syscalls (`man 2`), standard env vars, and TAOUP canonical rules/taxonomies into `content/unix/facts/unix-reference.json`.
- `content/unix/subject.js` `facts` config:
  - `source: 'facts/unix-reference.json'`
  - `pattern` carefully scoped to real Unix identifiers (`SIG(?:HUP|INT|QUIT|KILL|PIPE|TERM|CHLD|STOP|CONT|USR1|USR2)`, uppercase standard env vars `PATH|HOME|EDITOR|VISUAL|PAGER|TMPDIR|LANG|LC_ALL|TZ|TERM|SHELL|USER|PWD|XDG_CONFIG_HOME|NO_COLOR`, `PIPE_BUF|F_GETPIPE_SZ`, syscall syntax `[a-z][a-z0-9_]*\\(2\\)`, and `Rule of [A-Z][a-z]+(?: [A-Z][a-z]+)?`) so `npm run facts -- unix` catches misspelled names without noisy false positives on ordinary English words.
- `content/unix/subject.js` `claims` (canonical shared facts checked by `npm run content`):
  - `pipe-buf`: `PIPE_BUF` guarantees atomic pipe writes up to `4096` bytes on Linux (POSIX minimum `512` bytes).
  - `pipe-cap`: Linux default pipe buffer capacity is `64 KiB` (`65536` bytes).
  - `sigpipe-exit`: `SIGPIPE` is signal `13`, causing standard shells to report exit code `141` (`128 + 13`).
  - `hatton-size`: Hatton’s optimal module size is `200–400` logical lines (`400–800` physical lines).
  - `std-fds`: Standard Unix processes open file descriptors `0` (`stdin`), `1` (`stdout`), and `2` (`stderr`).
  - `config-layers`: Classic Unix startup reads `5` configuration layers (system `/etc` → system env → user dotfile → user env → CLI flags).

### C. Interactive Cheatsheet (`content/unix/pages/cheatsheet.js`)
- Title: **Unix Design & Pattern Playbook** (`#/unix/cheatsheet`).
- Browser-safe ES module (NO `node:` imports) exporting `factNames({ truth, lessons, subject })` so `npm run facts -- unix` verifies every ground-truth reference and lesson slug.
- Sections:
  1. **Design-Smell Diagnostic Cards:** *"Pipeline chokes on chatter or format drift"*, *"Opaque production hang"*, *"Monolith runs everything as root"*, *"Flag/knob explosion breaks tests"*, *"GUI blocks automation"*, *"Premature micro-optimization"*, *"Mid-size compromise editor/tool"* → matching TAOUP rules, patterns, tools, and lessons.
  2. **The 17 Rules of the Unix Philosophy** grouped by concern (Structure, Representation, Failure, Economics) with book page citations.
  3. **Metaformat & Wire Protocol Chooser** (DSV → RFC 822 → Record-Jar → INI → JSON/NDJSON/TOML → XML/Binary).
  4. **IPC Spectrum & Interface Pattern Matrices** (`exec` chain → pipe → tempfile → Unix socket → TCP → shm; Filter, Cantrip, Source, Sink, Compiler, `ed`, Roguelike, Separated Engine/UI, Polyvalent).
  5. **Verified POSIX / Linux Reference Defaults** (`0`/`1`/`2`, `PIPE_BUF`, `64 KiB` pipe ring, signals, standard env vars).

---

## 4. Complete Module & Lesson Map (8 Modules · 32 Lessons)

### Module 01 · Philosophy & OS Context (`philosophy` · `slate`)
1. `why-unix` — **Why the Unix Way Survives** (`beginner` · 10 steps · 4 quiz)
   - *TAOUP:* Ch. 1 (pp. 25–41, 48–50): Durability, Rules of Modularity, Clarity, Composition, Separation, Simplicity, Parsimony.
   - *Why here:* Starts with Pressroom’s single monolithic `press-all` converter collapsing under changing requirements and shows why small, sharp, composable tools outlive grand rewrites.
   - *Metrics:* Modules (`parts`), Interface surface (`apis`, `better: 'lower'`), Build effort (`effort`, hrs, `better: 'lower'`), Broken links (`bugs`, `better: 'lower'`).
2. `os-contrasts` — **OS Styles: Byte Streams vs Record Worlds** (`beginner` · 10 steps · 4 quiz)
   - *TAOUP:* Ch. 3 (pp. 76–105): Unifying ideas, byte streams vs file attributes/record formats, cheap processes vs heavy IPC, entry barriers.
   - *Why here:* Explains *why* Unix’s "everything is an unstructured byte stream" and cheap `fork`/`exec` differ from VMS/MVS/classic MacOS/Windows worlds, and what that enables and trades off.
   - *Metrics:* Record glue (`glue`, LOC, `better: 'lower'`), Schema rigidity (`rigid`, %, `better: 'lower'`), Tool reuse (`reuse`, `×`, `better: 'higher'`), Typed metadata (`meta`).
3. `silence-repair-surprise` — **Silence, Repair & Least Surprise** (`beginner` · 10 steps · 4 quiz)
   - *TAOUP:* Ch. 1 (pp. 41–45), Ch. 11 (p. 290, pp. 325–326): Rules of Robustness, Least Surprise, Silence, Repair.
   - *Why here:* Fixes real pipeline failures caused by chatty `stdout` banners, swallowed errors causing silent corruption, and destructive flag defaults before diving into modular design.
   - *Metrics:* Corrupt outputs (`corrupt`, `better: 'lower'`), Silent failures (`silent`, `better: 'lower'`), Detection delay (`detectMs`, ms, `better: 'lower'`), Exit clarity (`exitOk`).

### Module 02 · Modularity & Complexity (`modularity` · `blue`)
4. `modularity-size` — **Encapsulation, Coupling & Module Size** (`beginner` · 10 steps · 4 quiz)
   - *TAOUP:* Ch. 4 (pp. 107–116): Encapsulation, Hatton’s defect-density U-curve (200–400 logical LOC / 400–800 physical LOC), SPOT rule.
   - *Why here:* Translates "write simple parts" into measurable module boundaries: avoiding both 5,000-line monoliths and over-fragmented 15-line micro-files, and eliminating duplicated knowledge via SPOT.
   - *Metrics:* Module size (`loc`, LOC), Defect risk (`defects`, `better: 'lower'`), Coupling edges (`edges`, `better: 'lower'`), Truth copies (`copies`, `better: 'lower'`).
5. `orthogonality-glue` — **Compactness, Orthogonality & Thin Glue** (`intermediate` · 10 steps · 4 quiz)
   - *TAOUP:* Ch. 4 (pp. 111–130): Compactness, Orthogonality (one action without hidden side effects), Strong Single Center, Thin Glue layers, GIMP plugins vs deep OOP trees.
   - *Why here:* Shows how orthogonal flags/primitives multiply power without bloating code, and how thin glue + plugin seams scale better than deep inheritance hierarchies.
   - *Metrics:* Commands (`cmds`, `better: 'lower'`), Capabilities (`caps`, `better: 'higher'`), Side-effect bugs (`leaks`, `better: 'lower'`), Glue depth (`layers`, `better: 'lower'`).
6. `complexity-map` — **Essential, Optional & Accidental Complexity** (`intermediate` · 10 steps · 4 quiz)
   - *TAOUP:* Ch. 13 (pp. 335–342, Fig. 13.1): Three sources (Implementation, Interface, Codebase) × three kinds (Essential, Optional, Accidental).
   - *Why here:* Stops unfocused "make it simpler" debates by separating complexity you *cannot* remove (essential) from bloat caused by poor factoring, premature optimization, and SPOT drift (accidental).
   - *Metrics:* Essential (`ess`), Optional (`opt`), Accidental (`acc`, `better: 'lower'`), Bug surface (`bugs`, `better: 'lower'`).
7. `five-editors` — **The Right Size of Software: Five Editors** (`intermediate` · 10 steps · 4 quiz)
   - *TAOUP:* Ch. 13 (pp. 343–358): `ed`, `vi`, `Sam`, `Emacs`, `Wily`; why mid-size compromises fail; when Emacs earns its size.
   - *Why here:* Tests the complexity map against five real editors to show why the "mushy middle" delivers neither compactness nor full programmability — and when a programmable host actually wins.
   - *Metrics:* Manual size (`pages`), Codebase (`kLoc`, kLOC), Task steps (`steps`, `better: 'lower'`), Fit score (`fit`).

### Module 03 · Textuality, Formats & Protocols (`textuality` · `green`)
8. `text-vs-binary` — **Why Text Beats Binary (Until It Doesn’t)** (`beginner` · 10 steps · 4 quiz)
   - *TAOUP:* Ch. 5 (pp. 131–137, 147–148): Case studies (`passwd`, `.newsrc`, PNG self-describing chunks), compression trade-offs.
   - *Why here:* Steps from a fragile C-struct binary file (broken by padding, endianness, schema v2, and partial corruption) to inspectable text — and defines the exact performance/size ceiling where compressed or chunked binary wins.
   - *Metrics:* Readability (`inspect`), Schema breakages (`breaks`, `better: 'lower'`), Parse time (`parseMs`, ms, `better: 'lower'`), File size (`sizeKb`, KiB).
9. `data-metaformats` — **Data File Metaformats: DSV to Trees** (`intermediate` · 11 steps · 4 quiz)
   - *TAOUP:* Ch. 5 (pp. 137–147): DSV, RFC 822, Cookie-Jar, Record-Jar, XML, INI, plus modern JSON/NDJSON/TOML/YAML.
   - *Why here:* Walks Pressroom’s metadata from flat colon-separated DSV lines up to email headers, record-jars, and nested trees, showing parser complexity and escaping bugs when picking an overpowered or underpowered format.
   - *Metrics:* Parser code (`parserLoc`, LOC, `better: 'lower'`), Escaping bugs (`escapeBugs`, `better: 'lower'`), Nesting depth (`depth`), Tooling fit (`fit`).
10. `wire-protocols` — **Textual Application Protocols on the Wire** (`intermediate` · 11 steps · 4 quiz)
    - *TAOUP:* Ch. 5 (pp. 148–158): SMTP, POP3, IMAP tagged pipelining, HTTP as universal metaprotocol, RPC/XML-RPC warnings.
    - *Why here:* Applies textuality to network boundaries: animating lockstep SMTP vs POP3 vs IMAP’s out-of-order tagged commands vs HTTP, measuring RTTs, pipelining, and wire debuggability.
    - *Metrics:* Round trips (`rtts`, `better: 'lower'`), Wire inspect (`inspect`), Pipelined cmds (`inFlight`), Blocked ops (`blocked`, `better: 'lower'`).

### Module 04 · Transparency & Observability (`transparency` · `teal`)
11. `transparency-discoverability` — **Transparency vs Discoverability** (`intermediate` · 10 steps · 4 quiz)
    - *TAOUP:* Ch. 6 (pp. 159–171, 179–186): `fetchmail -v`, `gcc -v/-E/-S`, `kmail`, Zen of Transparency, avoiding overprotectiveness.
    - *Why here:* Distinguishes static *discoverability* (can a newcomer understand the files/UI?) from runtime *transparency* (can an operator see live state and wire transcripts with `-v` and intermediate stages during failure?).
    - *Metrics:* MTTR (`mttrMin`, min, `better: 'lower'`), Opaque steps (`opaque`, `better: 'lower'`), Trace volume (`traceKb`, KiB), Silent hangs (`hangs`, `better: 'lower'`).
12. `editable-views` — **Editable Views & Lossless Textualizers** (`intermediate` · 10 steps · 4 quiz)
    - *TAOUP:* Ch. 6 (pp. 161–164, 171–179, 183–186): `audacity`, `SNG` (PNG textualizer), `terminfo` (`tic`/`infocmp`), `Freeciv`, fault recovery.
    - *Why here:* Resolves the tension when binary storage *is* necessary (images, terminal tables, audio blocks) by pairing fast binary caches with lossless `compile`/`decompile` textual views and lock-free repair.
    - *Metrics:* Lookup speed (`readUs`, µs, `better: 'lower'`), Diffable (`diffOk`), Round-trip loss (`loss`, bytes, `better: 'lower'`), Repair time (`repairS`, s, `better: 'lower'`).

### Module 05 · Multiprogramming & IPC (`multiprogramming` · `orange`)
13. `pipes-filters` — **Pipes, File Descriptors & Filter Pipelines** (`beginner` · 11 steps · 5 quiz)
    - *TAOUP:* Ch. 7 (pp. 188–197): Pipes, redirection, FDs `0`/`1`/`2`, streaming filters.
    - *Lab ground truth:* `PIPE_BUF = 4096` B, Linux pipe ring buffer `64 KiB` (`65536` B), `SIGPIPE` (`13` → exit `141`), streaming RSS vs load-all RAM.
    - *Why here:* Opens the hood on Unix’s signature mechanism: file descriptor wiring (`pipe`, `dup2`, `exec`), finite 64 KiB kernel ring buffers providing automatic backpressure, `SIGPIPE` clean shutdown, and constant-RAM streaming.
    - *Metrics:* Peak RAM (`ramMb`, MiB, `better: 'lower'`), Pipe fill (`pipeKb`, KiB), Writer state (`writer`), Exit status (`exit`).
14. `bernstein-chaining` — **Wrappers, Co-Processes & Bernstein Chaining** (`intermediate` · 10 steps · 4 quiz)
    - *TAOUP:* Ch. 7 (pp. 197–200): Wrappers, `EDITOR` tempfiles, security wrappers, Bernstein chaining (`exec` handoff, `qmail` lineage), slave co-processes.
    - *Why here:* Shows how Unix runs untrusted parsers safely without keeping root privileges in memory: short-lived gatekeeper stages authenticate, drop privileges, hand open FDs across `execve`, and vanish.
    - *Metrics:* Privileged LOC (`privLoc`, LOC, `better: 'lower'`), Active procs (`procs`), Exposed FDs (`fds`, `better: 'lower'`), Blast radius (`blast`, `better: 'lower'`).
15. `ipc-spectrum` — **The IPC Spectrum: Sockets, Signals & Shared Memory** (`intermediate` · 10 steps · 4 quiz)
    - *TAOUP:* Ch. 7 (pp. 200–211): Tempfiles/lockfiles, signals, BSD/Unix domain sockets, TCP sockets, shared memory, RPC warnings (Tanenbaum/van Renesse).
    - *Why here:* Maps every IPC choice on Pressroom’s multi-service pipeline — trading copy overhead and latency against crash isolation, network transparency, and schema brittleness (why transparent sockets beat opaque binary RPC).
    - *Metrics:* Msg latency (`latUs`, µs, `better: 'lower'`), Copy ops (`copies`, `better: 'lower'`), Crash isolation (`isolated`), Network ready (`remote`).
16. `processes-vs-threads` — **Processes vs Threads: Complexity Control First** (`intermediate` · 10 steps · 4 quiz)
    - *TAOUP:* Ch. 7 (pp. 189–190, 211–214): Separating complexity control from performance tuning; Threads — Threat or Menace?; process partitioning.
    - *Why here:* Animates why shared-address-space threads turn local bugs into global memory corruption, lock contention, and Heisenbugs — vs isolated processes passing messages (and where modern Go channels, async I/O, or Rust change the trade-off).
    - *Metrics:* Data races (`races`, `better: 'lower'`), Lock wait (`lockPct`, %, `better: 'lower'`), Crash blast (`blast`, procs), Throughput (`rps`, req/s, `better: 'higher'`).

### Module 06 · Minilanguages, Representation & Generation (`languages` · `violet`)
17. `minilanguages` — **Minilanguages: Choosing the Right Power** (`intermediate` · 10 steps · 4 quiz)
    - *TAOUP:* Ch. 8 (pp. 215–245, Fig. 8.1): Taxonomy of languages (declarative → regexes → DSLs like `awk`, `pic`, `fetchmailrc` → embedded interpreters).
    - *Why here:* Places Pressroom’s formatting rules along TAOUP’s language taxonomy — avoiding both rigid hardcoded flags and over-engineered Turing-complete config traps.
    - *Metrics:* Config LOC (`cfgLoc`, LOC, `better: 'lower'`), Engine LOC (`engLoc`, LOC), Expressiveness (`power`), Hazard risk (`hazard`, `better: 'lower'`).
18. `macros-grammars-protocols` — **Macro Traps, Grammars & Language vs Protocol** (`intermediate` · 10 steps · 4 quiz)
    - *TAOUP:* Ch. 8 (pp. 227–248): `m4`, `lex`/`yacc` grammars, *Macros — Beware!*, PostScript/SQL/Emacs Lisp, *Language or Application Protocol?*.
    - *Why here:* Demonstrates why textual macro expansion (`m4`, C macros) silently corrupts quoting and scope, how declarative grammars (`lex`/`yacc`) fix it, and when to send a small program (PostScript/SQL) instead of chatty protocol round trips.
    - *Metrics:* Macro bugs (`macroBugs`, `better: 'lower'`), Grammar clarity (`clarity`), Wire RTTs (`rtts`, `better: 'lower'`), Sandbox cost (`sandbox`).
19. `data-driven` — **Data-Driven Programming (Rule of Representation)** (`beginner` · 10 steps · 4 quiz)
    - *TAOUP:* Ch. 1 (p. 42), Ch. 9 (pp. 249–259): `ascii`, Bayesian spam filtering, `fetchmailconf` metaclass introspection, Rule of Representation.
    - *Why here:* Collapses Pressroom’s 900-line branching dispatch maze into a 60-line table-driven engine + declarative data structure, proving how folding knowledge into data makes logic simple and testable.
    - *Metrics:* Logic branches (`branches`, `better: 'lower'`), Code size (`codeLoc`, LOC, `better: 'lower'`), Data rows (`rows`), Change time (`editMin`, min, `better: 'lower'`).
20. `code-generation` — **Code Generation & Single Source of Truth** (`intermediate` · 10 steps · 4 quiz)
    - *TAOUP:* Ch. 1 (p. 45), Ch. 9 (pp. 259–264), Ch. 15 (pp. 391–396): Rule of Generation, `ascii` codegen, HTML table generation, `Glade` XML generator, `lex`/`yacc`.
    - *Why here:* Fixes drift between Pressroom’s parser, CLI help, JSON validator, and reference docs by compiling all four from one canonical schema (SPOT + Rule of Generation).
    - *Metrics:* Drift bugs (`drift`, `better: 'lower'`), Hand-written LOC (`handLoc`, LOC, `better: 'lower'`), Truth files (`sources`, `better: 'lower'`), Build time (`buildMs`, ms).
21. `polyglot-glue` — **Polyglot Craft: Glue Languages & Native Cores** (`intermediate` · 10 steps · 4 quiz)
    - *TAOUP:* Ch. 1 (p. 45), Ch. 4 (p. 122), Ch. 14 (pp. 360–385): Rule of Economy, *Why Not C?*, Interpreted Languages and Mixed Strategies, C/Shell/Python/Perl/Tcl/Java/Lisp evaluations.
    - *Why here:* Replaces an all-C prototype (slow to write, memory bugs in string parsing) with high-level Python/shell glue + a tiny native C/Rust hot-loop core only where profiling proves it needed.
    - *Metrics:* Dev time (`devDays`, days, `better: 'lower'`), Total LOC (`loc`, LOC, `better: 'lower'`), Memory bugs (`memBugs`, `better: 'lower'`), Hot-path ms (`hotMs`, ms, `better: 'lower'`).

### Module 07 · Configuration, Interfaces & Optimization (`interfaces` · `amber`)
22. `config-precedence` — **The Configuration Precedence Stack** (`beginner` · 10 steps · 4 quiz)
    - *TAOUP:* Ch. 10 (pp. 265–288): What should be configurable (Steve Johnson’s 10-options → 1024× test-matrix warning), 5 configuration layers, `.netrc` (`0600`), env vars, `-a` to `-z` flags, `--`, `-`.
    - *Why here:* Resolves conflicting settings across `/etc`, system env, `~/.rc` / XDG dotfiles, user env, and CLI flags, eliminates `argv` secret leaks (`ps` exposure), and trims combinatoric flag bloat.
    - *Metrics:* Test states (`states`, `better: 'lower'`), Secret leaks (`leaks`, `better: 'lower'`), Active layer (`layer`), Config surprises (`surprises`, `better: 'lower'`).
23. `interface-patterns` — **Unix Interface Design Patterns** (`intermediate` · 10 steps · 4 quiz)
    - *TAOUP:* Ch. 11 (pp. 289–310, 318–326): Evaluating UIs (concision vs expressiveness vs discoverability), Filter, Cantrip, Source, Sink, Compiler, `ed`, Roguelike/TUI, CLI Server, Polyvalent, Web-browser frontend.
    - *Why here:* Shows how choosing the wrong interface pattern locks users out of either automation or interactivity, and matches Pressroom tasks to the right Unix interface topology.
    - *Metrics:* Scriptability (`script`), Interactive flow (`tui`), Mnemonic load (`mem`, `better: 'lower'`), Shell steps (`steps`).
24. `engine-interface` — **Separating Engine from Interface** (`intermediate` · 10 steps · 4 quiz)
    - *TAOUP:* Ch. 1 (p. 38), Ch. 11 (pp. 310–318, 322–325): Rule of Separation, `cdrtools`/`xcdroast`, `fetchmail`/`fetchmailconf`, `gs`/`gv`, configurator/actor/spooler/driver patterns.
    - *Why here:* Breaks apart Pressroom’s frozen desktop GUI into a headless engine + scriptable CLI + swappable TUI/Web UI (`xcdroast` over `cdrecord`), unlocking CI automation and remote SSH workflows.
    - *Metrics:* UI-locked ops (`locked`, `better: 'lower'`), Testable core (`corePct`, %, `better: 'higher'`), Frontends (`uis`, `better: 'higher'`), Coupling (`coupling`, `better: 'lower'`).
25. `measure-locality` — **Measure First: Profiling & Locality** (`intermediate` · 10 steps · 4 quiz)
    - *TAOUP:* Ch. 1 (p. 46), Ch. 12 (pp. 327–331), Ch. 15 (p. 410): Rule of Optimization, *Measure before Optimizing*, *Nonlocality Considered Harmful*.
    - *Lab ground truth:* `strace -c` syscall overhead (1 B vs 4096 B vs 65536 B reads) and runtime profiling.
    - *Why here:* Stops engineers from micro-tuning cold arithmetic loops for 1% gains while missing the real 50× bottleneck: nonlocality (1-byte syscalls, cache misses, random disk seeks, chatty RPCs).
    - *Metrics:* Syscalls (`syscalls`, `better: 'lower'`), Runtime (`timeMs`, ms, `better: 'lower'`), Code complexity (`cplx`, `better: 'lower'`), Speedup (`speedup`, `×`, `better: 'higher'`).
26. `throughput-latency` — **Throughput vs Latency: Batching, Overlap & Caching** (`intermediate` · 10 steps · 4 quiz)
    - *TAOUP:* Ch. 12 (pp. 331–334): Throughput vs Latency, Batching operations, Overlapping operations (pipelining/async), Caching operation results.
    - *Why here:* Applies TAOUP’s three legitimate structural optimizations to Pressroom’s publisher — exposing how batching lifts throughput while potentially raising single-item latency, overlapping hides RTTs, and caching trades RAM for invalidation risk.
    - *Metrics:* Throughput (`itemsS`, items/s, `better: 'higher'`), P99 latency (`p99Ms`, ms, `better: 'lower'`), Cache hit (`hitPct`, %, `better: 'higher'`), Stale reads (`stale`, `better: 'lower'`).

### Module 08 · Toolchains, Standards, Futures & Whole Systems (`systems` · `red`)
27. `composable-toolchains` — **Composable Toolchains & Dependency DAGs** (`intermediate` · 10 steps · 4 quiz)
    - *TAOUP:* Ch. 15 (pp. 388–413): Editor + `make` incremental DAG + VCS (`diff`/history/Git) + debugger + profiler = *"Like an IDE, Only Better"*.
    - *Why here:* Contrasts a closed black-box IDE against loosely coupled specialist Unix tools wired by text files and timestamps (`make` DAG rebuilds only stale subgraphs).
    - *Metrics:* Rebuild time (`rebuildS`, s, `better: 'lower'`), Stale targets (`stale`), Vendor lock (`lockIn`, `better: 'lower'`), Tool swaps (`swaps`).
28. `portability-standards` — **Portability, Open Standards & Reuse Boundaries** (`intermediate` · 10 steps · 4 quiz)
    - *TAOUP:* Ch. 16 (pp. 414–431), Ch. 17 (pp. 433–456), Ch. 18 (pp. 466–478), Ch. 19 (pp. 499–503): Reuse, `#ifdef` rot vs feature probing, POSIX & IETF RFCs (*"Specifications as DNA, Code as RNA"*), UTF-8, single-source docs, license boundaries (MIT/BSD vs GPL).
    - *Why here:* Shows how platform-specific `#ifdef` forests break across OS updates while open standards, capability probes, single-source docs, and clean license boundaries let Pressroom run identically on Linux, macOS, and BSD.
    - *Metrics:* Platform bugs (`portBugs`, `better: 'lower'`), `#ifdef` blocks (`ifdefs`, `better: 'lower'`), RFC compliance (`conform`), Reuse blockers (`blockers`, `better: 'lower'`).
29. `plan9-namespaces` — **Plan 9 & Everything Is Truly a File** (`intermediate` · 10 steps · 4 quiz)
    - *TAOUP:* Ch. 20 (pp. 507–509, 514–515): Plan 9 from Bell Labs, 9P file servers replacing `ioctl`/`fcntl`/sockets, private per-process mount namespaces (`ftpfs`, UTF-8), Linux `/proc` + FUSE + containers lineage.
    - *Why here:* Reveals how Plan 9 finished Unix’s unifying metaphor (turning sockets, GUIs, and remote services into per-process mounted file hierarchies) and how Linux inherited that exact idea in `/proc`, FUSE, and OCI containers.
    - *Metrics:* Custom syscalls (`adHoc`, `better: 'lower'`), Shared global conflicts (`conflicts`, `better: 'lower'`), Tool uniformity (`toolsWork`), Mount isolation (`isolated`).
30. `design-unix-refactor` — **Whole System: Refactoring a Monolith the Unix Way** (`advanced` · 11 steps · 4 quiz)
    - *TAOUP:* Synthesis of Ch. 1, 4–12: Modularity, Textuality, Transparency, Bernstein chaining, Data-driven tables, Config precedence, Separated Engine/UI, Measure-first batching.
    - *Why here:* First capstone: takes Pressroom’s original 12,000-line privileged monolith and refactors it step-by-step into narrow modules, text formats, `-v` tracing, zero-trust `exec` chain, and separated headless engine + web UI.
    - *Metrics:* Privileged LOC (`privLoc`, LOC, `better: 'lower'`), Monolith size (`kLoc`, kLOC, `better: 'lower'`), MTTR (`mttrMin`, min, `better: 'lower'`), Batch throughput (`jobsS`, jobs/s, `better: 'higher'`).
31. `design-modern-cli` — **Whole System: Designing a Modern Unix & Agent CLI** (`advanced` · 11 steps · 4 quiz)
    - *TAOUP:* Synthesis of Ch. 1, 5, 6, 10, 11 + Modern 2026 bridge: Silence, Repair, Least Surprise, Textuality, Config stack, Transparency, Polyvalent CLI ergonomics.
    - *Why here:* Second capstone: designs `pressctl`, a modern CLI usable both interactively by humans and reliably in shell pipes or AI coding-agent tool loops (`stdout` data vs `stderr` diagnostics, `--json`/NDJSON & plain text, idempotency, `--dry-run`, exit codes, `XDG_CONFIG_HOME`, `NO_COLOR`, `--` sentinel).
    - *Metrics:* Parse failures (`parseErr`, `better: 'lower'`), Accidental flags (`badOps`, `better: 'lower'`), Agent retries (`retries`, `better: 'lower'`), Pipe latency (`pipeMs`, ms, `better: 'lower'`).
32. `when-not-unix` — **When Not to Follow the Unix Way** (`intermediate` · 10 steps · 4 quiz)
    - *TAOUP:* Ch. 1 (pp. 27–28), Ch. 13 (pp. 355–357), Ch. 20 (pp. 509–521): *What Unix Gets Wrong* & *Problems in the Design of Unix* (untyped bag-of-bytes files, weak GUIs, permanent deletion, static filesystem assumptions, botched job control, no exceptions, `ioctl`/`fcntl`, primitive root/user-ID security, fragmented namespaces) + high-frequency zero-copy engines.
    - *Why here:* Grounds architectural judgment: shows the exact domains where spawning pipelines, serializing text, or trusting coarse UID permissions breaks — and where typed binary protocols (Protobuf/Parquet), in-memory zero-copy engines, integrated direct-manipulation GUIs, or capability security win.
    - *Metrics:* Serialize tax (`serPct`, %, `better: 'lower'`), Spawn overhead (`spawnUs`, µs, `better: 'lower'`), Type safety (`typed`), Capability fit (`fit`).

---

## 5. Module 01 Detailed Storyboards & Module 02–08 Step-Arc Blueprints

### Lesson 01 · `why-unix` (10 steps)
- *Metrics:* `parts` (Parts), `apis` (API surface), `effort` (Change hrs, lower), `bugs` (Bugs, lower)
- *Legend:* `['line', 'cmd', 'fail', 'bin']`
1. **The monolith (`setup`):** Pressroom begins as `press-all`, 1 giant binary reading Markdown, resizing images, building HTML, and emailing previews in one tight loop (`parts: 1`, `apis: 1`, `effort: 2`, `bugs: 1`).
2. **One change breaks three (`problem`):** A bug fix in image resizing shares global state with HTML formatting; changing one feature silently corrupts newsletter output (`parts: 1`, `apis: 1`, `effort: 14`, `bugs: 5`).
3. **Opaque blob (`problem`):** Every subsystem talks via undocumented internal structs (`bin`), so nobody can inspect what HTML the formatter produced before the mailer crashed (`parts: 1`, `apis: 1`, `effort: 18`, `bugs: 7`).
4. **McIlroy’s split (`solution`):** Split `press-all` into 3 simple parts (`press-parse`, `press-html`, `press-send`) connected by narrow interfaces (Rule of Modularity, Rule of Clarity) (`parts: 3`, `apis: 2`, `effort: 6`, `bugs: 2`).
5. **Compose with pipes (`technique`):** Connect the stages via plain text streams (`line`) so existing tools like `grep` and `wc` snap straight between them (Rule of Composition) (`parts: 3`, `apis: 2`, `effort: 3`, `bugs: 1`).
6. **Separate policy (`technique`):** Split what *must* happen (render engine) from *when/who* gets sent (policy rules file) so marketing rules change without touching engine code (Rule of Separation) (`parts: 4`, `apis: 3`, `effort: 2`, `bugs: 1`).
7. **Resist the grand rewrite (`tradeoff`):** An engineer proposes a 20,000-line `press-v2` framework with 18 options; it adds complex configuration without a proven failure (Rule of Parsimony, Rule of Simplicity) (`parts: 2`, `apis: 9`, `effort: 12`, `bugs: 4`).
8. **Small parts win (`solution`):** Keep only the thin text glue and sharp tools; swapping `press-html` for a faster renderer touches 1 stage in 1 hour (`parts: 4`, `apis: 3`, `effort: 1`, `bugs: 0`).
9. **Interface cost (`tradeoff`):** Splitting has a real tax: every seam needs stable text/API boundaries, serialization, and clear contracts instead of shared memory (`parts: 4`, `apis: 3`, `effort: 2`, `bugs: 0`).
10. **Recap (`recap`):** Five takeaways on Modularity, Composition, Separation, Simplicity, and Parsimony + `next` callout to **OS Styles: Byte Streams vs Record Worlds**.

### Lesson 02 · `os-contrasts` (10 steps)
- *Metrics:* `glue` (Glue LOC, lower), `rigid` (Rigidity %, lower), `reuse` (Tool reuse ×, higher), `meta` (Typed metadata)
- *Legend:* `['line', 'bin', 'cmd', 'fail']`
1. **Two worlds (`setup`):** Pressroom exports author articles on two hosts: a Unix server (files as raw byte arrays) and a Record-OS host (files with kernel-enforced record headers and type tags) (`glue: 20`, `rigid: 15`, `reuse: 4`, `meta: 'None'`).
2. **Record mismatch (`problem`):** On the Record-OS host, `grep`-style search refuses to read a Pressroom output file because the kernel blocks tools without the matching record schema (`glue: 140`, `rigid: 85`, `reuse: 1`, `meta: 'Kernel'`).
3. **Heavy IPC trap (`problem`):** Passing data between two Record-OS tools requires custom binary RPC structs and lock managers (`glue: 260`, `rigid: 90`, `reuse: 1`, `meta: 'Locked'`).
4. **Universal byte stream (`solution`):** Unix drops kernel record schemas: every file, pipe, and socket exposes one uniform `read`/`write` byte stream (`glue: 15`, `rigid: 10`, `reuse: 8`, `meta: 'In-band'`).
5. **Cheap processes (`technique`):** Unix spawns short-lived cooperating processes (`fork` + `exec`) via shell pipes instead of packing every tool into one monolithic address space (`glue: 12`, `rigid: 10`, `reuse: 12`, `meta: 'In-band'`).
6. **Shared boundaries (`technique`):** Multi-user Unix keeps strong process/permission boundaries (`zone` per UID) unlike single-user desktop OSes where one stray pointer crashes all apps (`glue: 12`, `rigid: 10`, `reuse: 12`, `meta: 'UID/Perm'`).
7. **Self-describing text (`tradeoff`):** Without kernel file types, Unix programs embed structure in text headers (`Content-Type`, magic bytes) inside the stream (`glue: 30`, `rigid: 15`, `reuse: 10`, `meta: 'Header'`).
8. **Blind `cat` hazard (`problem`):** Because Unix files are just a bag of bytes, `cat a.png b.txt` silently concatenates incompatible data; metadata can get stripped by naive tools (`glue: 30`, `rigid: 15`, `reuse: 8`, `meta: 'Fragile'`).
9. **Bridge both worlds (`insight`):** Modern Unix keeps raw byte streams for composability while opting into structured MIME/extensions/self-describing containers when strict typing matters (`glue: 25`, `rigid: 15`, `reuse: 11`, `meta: 'Opt-in'`).
10. **Recap (`recap`):** Five takeaways comparing Unix byte streams & cheap processes against record/desktop OS worlds + `next` callout to **Silence, Repair & Least Surprise**.

### Lesson 03 · `silence-repair-surprise` (10 steps)
- *Metrics:* `corrupt` (Corrupt lines, lower), `silent` (Silent drops, lower), `detectMs` (Detect ms, lower), `exitOk` (Exit signal)
- *Legend:* `['line', 'diag', 'sig', 'fail']`
1. **Midnight build (`setup`):** Pressroom runs a nightly pipe `press-parse draft.md | press-lint | press-publish` over stdin/stdout (`corrupt: 0`, `silent: 0`, `detectMs: 50`, `exitOk: '0'`).
2. **Chatty `stdout` (`problem`):** A developer adds `"Pressroom v2.1 starting...\n"` and a progress spinner to `stdout`; `press-publish` parses the banner as article text (`corrupt: 3`, `silent: 0`, `detectMs: 50`, `exitOk: '0'`).
3. **Swallowed failure (`problem`):** `press-parse` hits malformed input, prints a warning, guesses a fallback, and exits `0`; downstream ships a truncated page silently (`corrupt: 3`, `silent: 2`, `detectMs: 9000`, `exitOk: '0'`).
4. **Surprising default (`problem`):** `press-publish -f` means `--force` in one command and `--format` in another, overwriting production configs without warning (violating Rule of Least Surprise) (`corrupt: 6`, `silent: 2`, `detectMs: 9000`, `exitOk: '0'`).
5. **Rule of Silence (`solution`):** Silence `stdout` on success: emit pure data on FD `1` (`stdout`) and route diagnostics/progress exclusively to FD `2` (`stderr`) (`corrupt: 0`, `silent: 2`, `detectMs: 4000`, `exitOk: '0'`).
6. **Rule of Repair (`solution`):** Repair harmless whitespace/encoding only when safe; on fatal syntax error, abort immediately, print context to `stderr`, and exit non-zero (`exit 2`) (`corrupt: 0`, `silent: 0`, `detectMs: 12`, `exitOk: '2'`).
7. **Fail fast in pipe (`technique`):** Wire `pipefail` so a failed left stage aborts the whole pipeline instead of masked `0` from the last stage (`corrupt: 0`, `silent: 0`, `detectMs: 12`, `exitOk: '2'`).
8. **Least Surprise (`technique`):** Align flags with Unix conventions (`-f` = `--file` or explicit `--force`, `-n` dry-run, `--` end of options) so muscles memory works across tools (`corrupt: 0`, `silent: 0`, `detectMs: 12`, `exitOk: '2'`).
9. **Silence for humans (`tradeoff`):** Pure silence can worry interactive humans on slow jobs: keep pipes silent by default and offer `-v` / progress only when `stderr` is a TTY (`isatty(2)`) (`corrupt: 0`, `silent: 0`, `detectMs: 12`, `exitOk: '2'`).
10. **Recap (`recap`):** Five takeaways on Silence, Repair, `stdout`/`stderr`, and Least Surprise + `next` callout to **Encapsulation, Coupling & Module Size**.

---

### Modules 02–08 Step-Arc Blueprints (Lessons 4–32)

- **04 `modularity-size` (10 steps):** Monolith `press-core` (3,200 LOC, high bug count) → naive over-split into 60 tiny 25-LOC files (interface complexity explodes: left leg of Hatton’s U-curve) → duplicated MIME table across 3 modules drifts → consolidate into 6 well-encapsulated modules in Hatton’s 200–400 logical LOC sweet spot + SPOT shared table → cost of maintaining module API contracts → recap → `orthogonality-glue`.
- **05 `orthogonality-glue` (10 steps):** `press-export` grows 18 tangled flags (`--pdf-draft-fast`, `--html-dark-safe`) with hidden global side effects → factor into orthogonal 3-axis primitives (format × mode × target) → extract plugin seam (`press-plugins`, GIMP-style) → replace deep 5-level OOP hierarchy with flat composition + thin glue layer → trade-off of boilerplate at glue edges → recap → `complexity-map`.
- **06 `complexity-map` (10 steps):** Pressroom’s architecture review stalls in vague "too complex" arguments → plot features onto TAOUP’s 3×3 matrix (Implementation/Interface/Codebase × Essential/Optional/Accidental) → spot Accidental complexity (duplicated config parser, premature bit-packing, overlapping flags) → trim Optional bloat (`--animated-ascii-theme`) → preserve Essential complexity (Unicode + incremental render) → recap → `five-editors`.
- **07 `five-editors` (10 steps):** Benchmark 3 editing jobs across `ed`, `vi`, `Sam`, `Emacs`, and `Wily` → show why `ed` wins tiny scriptable edits, `vi` wins fast modal touch-typing, `Sam`/`Wily` nail structural/mouse simplicity → watch a bloated mid-weight GUI editor hit the "mushy middle" (high complexity without programmability) → show how `Emacs` escapes the trap by acting as a clean Lisp runtime host → recap → `text-vs-binary`.
- **08 `text-vs-binary` (10 steps):** Pressroom caches article indexes as raw C structs → breaks on struct padding + v2 field + endianness mismatch + 1-byte corruption → switch to textual `/etc/passwd`-style records inspectable with `diff`/`grep` → scale hits 500 MB and slows parse → compare PNG self-describing binary chunks + external `gzip` compression (keeping parser independent of compression) → recap → `data-metaformats`.
- **09 `data-metaformats` (11 steps):** Track Pressroom’s evolving data files: simple user map (`DSV` colon-delimited) → fails when descriptions contain colons/newlines → `RFC 822` headers for article metadata → multi-record catalog (`Record-Jar` `%%`) → hierarchical layout config (`XML` vs `JSON`/`TOML`/`INI`) → streaming logs (`NDJSON`) → match data shape to simplest sufficient format → recap → `wire-protocols`.
- **10 `wire-protocols` (11 steps):** Pressroom builds a mail/publish notification client → opaque binary RPC fails across versions → simple lockstep textual protocol (`SMTP`-style verbs + `2xx`/`5xx` codes) → mailbox polling (`POP3` sequential fetch) → high latency over WAN → `IMAP`-style tagged pipelined commands (`A001`, `A002` out-of-order) + `HTTP` universal framing → trade-off of text parsing overhead on huge payloads → recap → `transparency-discoverability`.
- **11 `transparency-discoverability` (10 steps):** Pressroom’s remote sync hangs silently (`0` feedback, opaque cache) → contrast *discoverability* (obvious layout/help on first look) vs *transparency* (seeing live wire/pipeline state) → add `fetchmail -v` wire transcript + `gcc -v -E -S` stage dumps → remove overprotective hidden lockfiles/cryptic error hiding → trade-off of `-v` noise and secret redaction → recap → `editable-views`.
- **12 `editable-views` (10 steps):** Pressroom stores fast binary assets (`terminfo`-style lookup blobs + PNG thumbnails) → operators cannot `diff` or patch broken entries → build `compile`/`decompile` textualizer pair (`tic`/`infocmp` and `SNG`-style) → show `audacity` small block files + editable project XML preventing single-blob corruption → guard against manual-edit syntax errors on recompile → recap → `pipes-filters`.
- **13 `pipes-filters` (11 steps):** `press-ingest` reads a 500 MiB archive into RAM and OOMs → rewire via `pipe(2)` + `dup2(2)` (`FD 0/1/2`) into streaming filters (`press-parse | grep | awk`) → animate the `64 KiB` kernel ring buffer filling and applying backpressure when reader slows → illustrate `PIPE_BUF = 4096 B` atomic write boundary → close downstream early (`head -n 1`) → kernel delivers `SIGPIPE` (`13` / exit `141`) → trade-off: bidirectional cycles deadlock → recap → `bernstein-chaining`.
- **14 `bernstein-chaining` (10 steps):** Pressroom’s upload daemon runs as `root` to bind port 443 and parse untrusted uploads → RCE in parser compromises host → split into Bernstein `execve` chain (`tcp-listener` → `tls-wrapper` → `setuid` drop → untrusted `press-parse`) → each stage hands open FDs to the next and exits via `exec` (zero persistent parent bloat) → compare with long-lived `ssh`/`git` co-process slaves → recap → `ipc-spectrum`.
- **15 `ipc-spectrum` (10 steps):** Pressroom links 4 collaborating subsystems → survey the IPC ladder (`tempfiles + lockfiles` → `signals` → `pipes` → `Unix domain sockets` → `TCP` → `shared memory` vs `RPC`) → show lockfile race/cleanup bugs and System III non-orthogonal signal traps → move local fast path to Unix domain socket (passing text/FDs safely), avoiding brittle binary RPC → show where `mmap`/shm needs strict sync → recap → `processes-vs-threads`.
- **16 `processes-vs-threads` (10 steps):** Engineer replaces Pressroom’s 4-process worker pipeline with 1 multithreaded binary for "speed" → shared heap triggers data race + lock convoy + 1 plugin crash kills all workers → revert to isolated OS processes communicating over pipes/sockets (`zone` boundaries isolate crashes) → show where threads/CSP channels/Rust ownership actually fit (low-latency shared read caches) → recap → `minilanguages`.
- **17 `minilanguages` (10 steps):** Pressroom’s layout rules start as hardcoded C (`0` flexibility) → swing to full embedded general scripting (security/sandbox bugs) → step through TAOUP’s Fig. 8.1 taxonomy (declarative specs → regexes → imperative DSLs like `awk`/`pic`/`fetchmailrc` → embedded scripting) → pick right-sized declarative/DSL tier → recap → `macros-grammars-protocols`.
- **18 `macros-grammars-protocols` (10 steps):** Engineer builds Pressroom’s template shortcuts as textual macros (`m4`/CPP style) → operator precedence & unquoted expansion bugs silently corrupt output → replace with clean formal grammar (`lex`/`yacc` style AST) → avoid redundant protocol chatter for drawing/queries by sending a safe domain program (PostScript/SQL pattern) → recap → `data-driven`.
- **19 `data-driven` (10 steps):** `press-mime` and `press-lint` grow 40 nested `if/else` chains for file extensions and rules → extract rules into declarative lookup tables (`ascii`-style) + dumb 40-line loop → add Bayesian/scored weight table + schema introspection (`fetchmailconf`-style) → show edge cases where complex control flow cannot sit in flat tables → recap → `code-generation`.
- **20 `code-generation` (10 steps):** Pressroom’s C parser, Python validator, CLI `--help`, and HTML reference docs drift out of sync across 4 files → designate 1 canonical spec file (SPOT) and write small code/table generators (`ascii` table generator + `Glade` spec pattern) → wire into build pipeline → guard against unreadable generated spaghetti by keeping generators simple → recap → `polyglot-glue`.
- **21 `polyglot-glue` (10 steps):** Building all of Pressroom in C stalls on string/JSON handling and buffer bugs → adopt polyglot strategy: shell/Python glue for orchestration & CLI + small native C/Rust core only for heavy image/hash loops → measure dev time + defect count drop → manage cross-language build/FFI boundary → recap → `config-precedence`.
- **22 `config-precedence` (10 steps):** Pressroom ignores CLI flags in favor of hidden env vars, leaks API keys via `argv` (`ps aux`), and grows 12 boolean flags (`2^12 = 4096` untested combinations) → implement the 5-layer precedence stack (`/etc/pressroomrc` → system env → `~/.config/pressroom` → user env → CLI flags), `.netrc` `0600` credential lookup, `-a`–`-z` conventions (`-n`, `-v`, `--`, `-`), and prune redundant knobs → recap → `interface-patterns`.
- **23 `interface-patterns` (10 steps):** Pressroom tries one interactive modal UI for every workflow (fails in cron, breaks remote SSH, overwhelms occasional users) → compare Filter, Cantrip, Source, Sink, Compiler, `ed`/REPL, Roguelike/TUI, CLI Server, and Polyvalent patterns along concision × expressiveness × discoverability → map each Pressroom task to its ideal pattern → recap → `engine-interface`.
- **24 `engine-interface` (10 steps):** Pressroom’s GUI app locks rendering logic inside UI event callbacks → CI cannot automate builds and SSH users are locked out → split into headless `press-engine` + CLI driver + Web/GUI frontend (`cdrtools`/`xcdroast` + `gs`/`gv` + web-UI pattern) → test engine independently of UI → manage CLI/JSON contract stability → recap → `measure-locality`.
- **25 `measure-locality` (10 steps):** Team spends a week bit-twiddling a cold string formatter (1% speedup, higher bugs) while builds still take 12 s → run profiler + `strace -c` (`measure-first`) → discover 1-byte unbuffered `read(2)`/`write(2)` syscalls and scattered random file seeks (nonlocality) → buffer in 64 KiB chunks & group sequential reads for 40× speedup → recap → `throughput-latency`.
- **26 `throughput-latency` (10 steps):** Pressroom’s asset publisher runs lockstep (1 HTTP upload + fsync per thumbnail: low throughput, high latency) → add batching (throughput jumps 8×, single-item latency slightly rises) → add overlapping/pipelining (keeps latency low too) → add content-addressed result cache (`sha256` key) → face cache invalidation bug on updated templates and fix with strict inputs hash → recap → `composable-toolchains`.
- **27 `composable-toolchains` (10 steps):** Pressroom team hits build friction inside a rigid monolithic IDE plugin → compose standard Unix dev tools: editor + `make` incremental DAG + Git diffs/history + debugger + profiler → touch 1 source header and watch `make` skip 90% of targets → contrast with modern unified build caches → recap → `portability-standards`.
- **28 `portability-standards` (10 steps):** Pressroom breaks on macOS/BSD because of hardcoded `/var/mail` paths and `#ifdef __linux__` tangles → replace `#ifdef` platform assumptions with capability/feature probing, POSIX/IETF RFC contracts (*"Specifications as DNA, Code as RNA"*), UTF-8 text handling, single-source docs, and explicit MIT/BSD vs GPL license boundary checks → recap → `plan9-namespaces`.
- **29 `plan9-namespaces` (10 steps):** Unix scatters names across filesystem paths, sockets, `ioctl`/`fcntl`, UIDs, and env vars → tour Plan 9’s clean unification: every resource (network, window, FTP, processes) is a 9P file server mounted into per-process private namespaces → trace how Linux `/proc`, FUSE, and container mount namespaces (`unshare --mount`) brought Plan 9’s best idea into everyday infra → recap → `design-unix-refactor`.
- **30 `design-unix-refactor` (11 steps):** End-to-end capstone refactoring Pressroom’s original legacy monolith: slice into Hatton-sized modules + data-driven dispatch table → swap binary RPC for text/NDJSON streams + `-v` transparency → wrap untrusted parser in Bernstein `exec` chain → expose separated headless engine + CLI + Web UI + `make` incremental builds → verify MTTR, blast radius, and throughput → recap → `design-modern-cli`.
- **31 `design-modern-cli` (11 steps):** End-to-end capstone designing `pressctl` for 2026 shell pipelines *and* AI coding agents: silent `stdout` data + structured `stderr` diagnostics → `--json`/NDJSON vs TTY human table (`isatty`) + `NO_COLOR` → 5-layer XDG config stack + `.netrc`/env secrets → `--dry-run` transparency, idempotent retries, `--` path safety, explicit exit codes (`0`/`1`/`2`) → watch an AI agent loop succeed on step 1 instead of choking on ANSI spinners → recap → `when-not-unix`.
- **32 `when-not-unix` (10 steps):** Audit Pressroom’s limits where classic Unix hurts: (1) high-frequency telemetry choking on ASCII parse + pipe copies → typed zero-copy binary/Parquet; (2) rich canvas layout editor needing tight pixel-level coupling → integrated GUI; (3) untyped files, `unlink` permanence, `ioctl`/`fcntl`, `errno` vs exceptions, and coarse UID-root security vs capabilities → balanced architectural scorecard → final recap (no `next` callout).

---

## 6. Multi-Agent Execution Playbook & Quality Gates

### Batch Schedule (Strictly 2–3 Lessons per Batch, `AGENTS.md` Rule)
Never launch more than **2–3 writer or reviewer subagents concurrently** (each reads ~100 KB of docs, reference lessons, plan, and screenshots).

1. **Commit 1 (this plan):** `notes/unix/plan.md`, `content/unix/subject.js` (32 planned), `content/site.js`, `content/unix/banner.png`, `content/banner.png` → `npm run check`.
2. **Commit 2 (Lab + Ground Truth + Cheatsheet):** 1 agent builds `content/unix/lab/`, `content/unix/facts/dump-facts.mjs` + `unix-reference.json`, `content/unix/pages/cheatsheet.js`, wires `facts` & `claims` in `content/unix/subject.js` → `npm run facts -- unix` + `npm run check`.
3. **Batch 1 (Module 01):** `why-unix`, `os-contrasts`, `silence-repair-surprise` (3 lessons) → **Review Commit Mod 01**.
4. **Batch 2 (Module 02a):** `modularity-size`, `orthogonality-glue` (2 lessons).
5. **Batch 3 (Module 02b):** `complexity-map`, `five-editors` (2 lessons) → **Review Commit Mod 02**.
6. **Batch 4 (Module 03):** `text-vs-binary`, `data-metaformats`, `wire-protocols` (3 lessons) → **Review Commit Mod 03**.
7. **Batch 5 (Module 04):** `transparency-discoverability`, `editable-views` (2 lessons) → **Review Commit Mod 04**.
8. **Batch 6 (Module 05a):** `pipes-filters`, `bernstein-chaining` (2 lessons).
9. **Batch 7 (Module 05b):** `ipc-spectrum`, `processes-vs-threads` (2 lessons) → **Review Commit Mod 05**.
10. **Batch 8 (Module 06a):** `minilanguages`, `macros-grammars-protocols`, `data-driven` (3 lessons).
11. **Batch 9 (Module 06b):** `code-generation`, `polyglot-glue` (2 lessons) → **Review Commit Mod 06**.
12. **Batch 10 (Module 07a):** `config-precedence`, `interface-patterns`, `engine-interface` (3 lessons).
13. **Batch 11 (Module 07b):** `measure-locality`, `throughput-latency` (2 lessons) → **Review Commit Mod 07**.
14. **Batch 12 (Module 08a):** `composable-toolchains`, `portability-standards`, `plan9-namespaces` (3 lessons).
15. **Batch 13 (Module 08b):** `design-unix-refactor`, `design-modern-cli`, `when-not-unix` (3 lessons) → **Review Commit Mod 08**.
16. **Final Ship Commit:** Set showcase `banner: { lesson: 'pipes-filters', step: 5 }` (or best dense scene) in `content/unix/subject.js`, update `README.md`, run `npm run banners`, `npm run check`, `npm run build`.

### Parallel-Agent Coordination Protocol (Shared Workspace Safety)
- **Coordinator runs scaffolding sequentially:** Before launching a batch of 2–3 writer agents, the coordinator runs `npm run new-lesson -- unix/<id>` for each lesson in that batch (which creates the skeleton and removes `planned: true` in `content/unix/subject.js`), so parallel writers never race on `subject.js`.
- **Strict file ownership per writer:** Writer `i` only edits `content/unix/lessons/<id>.js`. It never touches `subject.js`, `site.js`, `banner.png`, or another lesson file.
- **Required writer reading list:** `docs/AUTHORING.md`, `content/caching/lessons/why-cache.js`, `content/kafka/lessons/the-log.js`, `notes/unix/plan.md`, and `content/unix/facts/unix-reference.json`.
- **Per-lesson Definition of Done (writer):**
  - `npm run validate -- unix/<id>` → **0 errors, 0 warnings** (0 TODOs left).
  - `npm run content -- unix/<id>` → **0 likely mistakes** (`!`), every review item (`·`) inspected.
  - `npm run facts -- unix` → **0 unknown names**.
  - `npm run shot -- unix/<id> all` + at least one mobile shot (`npm run shot -- unix/<id> <busiest-step> --dark --size 390x844`), inspect PNGs visually, fix overlaps/crowding, **delete all PNGs created in `shots/`**.
- **After batch finishes:** Coordinator runs `npm run banners -- unix site`, `npm run check -- --fast`, and commits the batch cleanly.
- **Independent Reviewer Protocol (`docs/REVIEW.md`):**
  - Always a *different* agent from the writer.
  - Verifies every factual claim, citation, default, and number against `taoup.pdf`, `unix-reference.json`, and `anycourse-unix-lab`; recomputes arithmetic (`node -e`); inspects `npm run content -- unix/<id> --all` and busy/changed desktop + mobile screenshots; cleans `shots/`; writes evidence notes in `notes/unix/reviews/<id>.md`; commits once per module after `npm run check -- --fast` (or `npm run check`).

### Common Validator & Content-Check Pitfalls to Avoid
- Never use em-dashes (`—`) in lesson text (use `:`, `,`, or a new sentence).
- Always use typographic apostrophes/quotes (`’ “ ”`) and `→` for transitions.
- Respect hard limits: `summary` ≤ 110 chars, `short` ≤ 13 chars, `panel` lines ≤ 34 chars and ≤ 6 lines, `body` ~50–110 words.
- Define each `<span class="term">` on its **first appearance** in course order (never forward-reference terms before defining them).
- Keep numbers in text synced with `metrics` and valid arithmetic (`scripts/content-checks.mjs`).
- Step 1 has no `changes`; Steps 2..N match `changes` (`+ `, `~ `, `− `) to actual added/changed/removed nodes and moved metrics.
- Use only icons present in `engine/icons.js`, valid node states (`box`: `down`/`dim`/`hot`, `log`/`zone`: `down`/`dim`, `panel`/`note`: `dim`), valid `kinds` listed in `legend`, and keep nodes inside the `800 × 500` canvas with ≥ 26 px clear below zone titles.
- Recap step uses `<ul class="takeaways">`, `chapter: 'recap'`, and `{ kind: 'next', text: 'Next up: <b>...</b>. ...' }` (omit `next` on lesson 32 `when-not-unix`).
- Quiz: 4–5 scenario-based questions per lesson, similar option lengths, varying correct answer index (`0..3`), clear `why`.

---

## 7. Forward Hooks for the Future `principal` Course

`unix` remains 100% self-contained (`content/unix/` has zero runtime or import dependencies on any other subject). Once published, its permanent routes provide direct background links that the future `principal` course can reference alongside `kafka`, `k8s`, `gcp`, `databases`, and `caching`:

- `#/unix/modularity-size/1` — Optimal module grain size, coupling boundaries, and SPOT.
- `#/unix/complexity-map/1` — Essential vs optional vs accidental complexity matrix.
- `#/unix/pipes-filters/1` — Streaming backpressure and failure propagation (`SIGPIPE`).
- `#/unix/bernstein-chaining/1` — Privilege reduction and minimal blast-radius architecture.
- `#/unix/engine-interface/1` — Decoupling headless engines from UIs and policy.
- `#/unix/measure-locality/1` — Profiling before tuning and eliminating nonlocality.
- `#/unix/plan9-namespaces/1` — Private namespaces and uniform resource abstractions.
- `#/unix/when-not-unix/1` — Architectural limits where classic Unix abstractions break down.
