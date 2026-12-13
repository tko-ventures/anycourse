# Review: `unix/bernstein-chaining`

Independent review of `content/unix/lessons/bernstein-chaining.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/unix/plan.md`, `content/unix/facts/unix-reference.json`, TAOUP Ch. 7 (pp. 197–200), and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **#7 (`qmail chain`) TAOUP citation correction**: Callout previously wrote `tcpserver → qmail-smtpd → qmail-queue`. Checked TAOUP Ch. 7 p. 199 (`taoup.pdf` PDF index 200): `qmail`'s Bernstein `exec` chain example is the POP3 chain (`qmail-popup` → `checkpassword` → `qmail-pop3d`, often behind `tcpserver`), whereas `qmail-smtpd` spawns `qmail-queue` via `fork`/pipe rather than a privilege-dropping `exec` chain. Updated #7 callout to `tcpserver → qmail-popup → checkpassword → qmail-pop3d`.
- **#9 (`Co-process`) & #10 (`Recap`) FD label accuracy**: `cliBox ↔ sshBox` links previously read `'FD 1 cmd'` and `'FD 0 reply'`, implying the parent CLI replaced its own `stdin`/`stdout` to talk to `ssh`. Updated `cliBox ↔ sshBox` labels to `'cmd pipe'` and `'reply pipe'` while keeping `'FD 0 cmd'` and `'FD 1 reply'` on `sshBox ↔ workerBox` (the child slave whose standard FDs `ssh` wires).
- **Verified arithmetic & next-lesson link**: `180 + 4,620 = 4,800` LOC split in #4; FD counts `6` (`0–5`), `5` (`0–4`), `3` (`0–2`), `4` (`0–3`) match open descriptors shown in each diagram; recap `next` callout matches `The IPC Spectrum: Sockets, Signals & Shared Memory`.

## 2. Learnability, Glossary & Diagram Geometry

- **#1 (`Monolith`) & #5 (`Chain exec`) prose tightening**: Added one sentence to #1 (`All privileged keys and parsing share one address space.`, 43 → 52 words) and split #5's 27-word sentence into two ≤ 18-word sentences.
- **#1, #2, #4, #5, #6, #9 link label placement (visual inspection)**: Shifted `labelAt` off `0.5` (`0.35`, `0.65`, `0.72`) on links carrying active packet flows (`c2d`, `d2k`, `d2f`, `c2g`, `g2k`, `g2s`, `c2p`, `p2s`, `p2k`, `c2sReq`, `s2wReq`, `w2sRep`, `s2cRep`) so animated packets do not cover `FD 3`, `FD 5`, `read FD 3`, `write /etc`, `write spool/`, and `FD 3 leak`.
- **Glossary uniqueness**: Verified all 4 `<span class="term">` entries (`trusted computing base` #2, `wrapper` #3, `Bernstein chaining` #5, `co-process` #9) are unique across Modules 01–05.

## 3. Quiz Verification

- **Q1–Q4**: Tested `TMPDIR` + `EDITOR` vs pipes, `execve(2)` memory wipe in Bernstein chains, `open(2)` vs `read(2)` permission checks on leaked FD `3`, and slave co-processes vs one-shot chains. Option lengths balanced (`ratio <= 1.18`); answer indices cover all four slots (`[0, 1, 2, 3]`).

## 4. Verification

- `npm run validate -- unix/bernstein-chaining` → `0 errors · 0 warnings`
- `npm run facts -- unix` → `349 mentions of known names · 0 names not in unix/facts/unix-reference.json`
- `npm run content -- unix/bernstein-chaining --all` → `0 likely mistakes (!) · 0 to review (·)`
- Screenshots inspected across steps 1–10 (`1440x900`) and step 6 (`390x844` dark); all 10 desktop steps re-shot and verified after edits; all `shots/unix--bernstein-chaining--*.png` deleted.

## Second-Pass Review Fixes (2026-12-13)

- **#3 (`Wrappers`) shellout vs wrapper & `fork(2)`**: Kept `"wrapper"` for `press-edit`'s `.bak` + `umask` role (like wrapping `tar`), identified `EDITOR` handoff as a shellout (matching `mutt` + `$EDITOR` in TAOUP Ch. 7), added `fork(2)` alongside `execve(2)` and `waitpid(2)`, and updated Q1 `why` so `argv` passes the tempfile path while `waitpid(2)` waits for exit.
- **#4–#6 (`Drop privs`, `Chain exec`, `FD leak`) unified TLS + privilege-drop architecture**: Replaced `press-gate` terminating TLS and `execve`-ing into `press-parse` with a persistent 180-LOC `press-tls` proxy (`UID 0`, binds port `443`, loads `tls.key` on FD `3` with `O_CLOEXEC`, closes FD `3`) that forks a plaintext pipe (`FD 4`) to per-connection child `PID 412` (`press-gate` → `dup2` + `setgroups()`/`setgid()`/`setuid(1001)` → `execve(2)` into `press-parse`). Updated `procs: 2` consistently across #4–#8, updated `changes`, and adjusted #4 `t2k` `labelAt: 0.26` after visual inspection so the `diag` packet does not overlap `O_CLOEXEC`.
- **#5 callout attribution**: Reworded callout to `"Named after Daniel J. Bernstein, who invented it and used it in qmail and ucspi-tcp..."`.
- **#6 (`FD leak`) `/etc` permissions & `O_CLOEXEC`**: Updated prose from `"cannot open /etc"` to `"cannot write to /etc or open root-only files like tls.key"`, framed the leak as `press-tls` omitting `O_CLOEXEC` and `close(3)` before forking the plaintext child, and updated callout to recommend `O_CLOEXEC` (`open(2)`) or `close(2)` before `fork(2)`/`execve(2)`.
- **#7–#8 (`qmail chain`, `Chain limits`)**: Switched the 4-stage diagram to persistent `sslserver` (`port 443 · TLS proxy`) → `fork + pipe` → `checkauth` → `execve` → `setuidgid` (`setgroups+setgid+setuid(1001)`) → `execve` → `press-parse` (`FDs 0, 1, 2`) inside zone `exec chain per connection`, with panel line `+ 1 PID per connection after auth`. In #8, tagged `sslserver` as `listening` (active, not `gone`/`dim`), `checkauth` and `setuidgid` as `wiped`, and `press-parse` as `one-way only`.
- **#9 (`Co-process`) & #10 (`Recap`) deadlock prevention**: Aligned with `pipes-filters` Step 10 by specifying a strict request/reply protocol (send one framed message, flush, then read the reply before sending again) and `poll(2)`/`select(2)` in body, callout, panel, Q4, and recap.
- **Quiz Q2–Q4**: Updated Q2 for `press-tls` forking a child whose `execve(2)` wipes copied TLS key buffers; updated Q3 for FD `3` leaking across `fork(2)`+`execve(2)` into plaintext `press-parse` and trimmed Q3's correct option to 59 chars (`59–63` chars across options); updated Q4 distractor to match strict request/reply protocol.
- **Verification**:
  - `npm run validate -- unix/bernstein-chaining` → `10 steps · 0 errors · 0 warnings`
  - `npm run facts -- unix` → `609 mentions of known names · 0 names not in unix/facts/unix-reference.json`
  - `npm run content -- unix/bernstein-chaining --all` → `0 likely mistakes (!) · 0 to review (·)`
  - Screenshots inspected for steps 3–10 (`1440×900`, re-shot step 4 after `labelAt: 0.26` tweak) and steps 6–7 (`390×844` dark); temporary `shots/unix--bernstein-chaining--*.png` files deleted.
