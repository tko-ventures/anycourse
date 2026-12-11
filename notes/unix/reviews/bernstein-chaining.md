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
