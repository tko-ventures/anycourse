# Review: `unix/wire-protocols`

Independent review of `content/unix/lessons/wire-protocols.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/unix/plan.md`, `content/unix/facts/unix-reference.json`, `taoup.pdf` (Ch. 5, pp. 148–158 / PDF pp. 150–160), and desktop/phone screenshots.

## 1. Facts & Continuity Fixes

- **#9 (SOAP bloat), #10 (Payload tax), & #11 (Recap) TAOUP Ch. 5 p. 157 accuracy**:
  - *Before*: Lumped XML-RPC and SOAP together under `"XML-RPC and SOAP bring back RPC bloat"` and claimed `"TAOUP warns against tunnelling remote calls inside verbose XML."`
  - *Evidence (`taoup.pdf` PDF p. 159 / book p. 157)*: TAOUP explicitly praises **XML-RPC** as *"very much in the Unix spirit"* and *"deliberately minimalist"*, while accusing **SOAP** of being *"an overdesigned victim of the second-system effect."*
  - *After*: Focused Step 9, Step 10's removal `changes` line, and Recap bullet 5 specifically on heavyweight **SOAP** envelopes, noting TAOUP Ch. 5, p. 157's contrast between minimalist XML-RPC and overdesigned SOAP.
- **#4 (POP3 fetch) command behavior precision**: Clarified `"Commands such as STAT and RETR 1 return +OK or -ERR, followed by message lines ending with a lone dot"` → `"...; multi-line replies like RETR 1 end with a lone dot"` so `STAT` (single-line reply) is not implied to have a multi-line dot terminator (TAOUP p. 151).
- **Verified arithmetic & continuity**:
  - `120 ms * 4 = 480 ms` (Step 5), `800 B / 40 B = 20×` (Step 9), `50 MiB = 52,428,800 bytes` (`Content-Length: 52428800`, Step 10).
  - Step-to-step `changes`, metrics, and recap `next` callout (`Transparency vs Discoverability`) align.

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **Sentence-length tightening (#6, #8, #10)**:
  - **#6 (Pipelining)**: Shortened 27-word sentence (`unique text tag (A001, A002, A003, A004)`) to 21 words (`tag (A001 to A004)`).
  - **#8 (HTTP meta)**: Split 31-word sentence into two crisp sentences (15 and 17 words).
  - **#10 (Payload tax)**: Split 28-word sentence into two sentences (15 and 16 words).
- **Term uniqueness**: Verified `<span class="term">` terms (`application protocol`, `RPC`, `lockstep`, `pipelining`) do not duplicate Modules 01–02 or earlier Module 03 lessons.
- **Visual inspection**: Inspected all 11 steps (`1440x900`) and Step 7 (`390x844` dark) plus re-verified Step 9 after edits; zero overlaps, clean probe/wire/transcript layout.

## 3. Quiz Changes

- **Q3**: Tightened the right answer (`answer: 2`) from 88 chars to 72 chars (`[73, 72, 72]`) so it matches distractor lengths.
- **Q4**: Tightened the right answer (`answer: 3`) and rebalanced options from `[66, 67, 61, 83]` to `[69, 67, 65, 73]`.
- **Q1–Q4**: Verified single unambiguous answers and varied `answer` indices (`1, 0, 2, 3`).

## 4. Verification

- `npm run validate -- unix/text-vs-binary unix/data-metaformats unix/wire-protocols` → `3 lessons checked, 32 steps · 0 errors · 0 warnings`
- `npm run facts -- unix` → `194 mentions of known names · 0 names not in unix/facts/unix-reference.json`
- `npm run content -- unix/text-vs-binary unix/data-metaformats unix/wire-protocols --all` → `3 lessons · 0 likely mistakes (!) · 0 to review (·)`
- Style check (`node -e`): all 11 steps 44–92 words, 0 sentences > 25 words, 0 em-dashes, 0 straight quotes.
- Screenshots (`shots/unix--wire-protocols--*.png`) inspected and removed after verification.

## Second-Pass Review Fixes (2026-12-13)

- **#5 (`WAN stall`)**: Removed the contradictory "takes 2 seconds to stream" claim from the body and aligned the transcript panel (`t=0 RETR 1`, `t=120 RETR 2`, `t=240 RETR 3`, `t=360 RETR 4`, `t=480 done`) with lockstep's `480 ms` (4 × 120 ms RTT) timing.
- **#6 (`Pipelining`), #7 (`Out of order`), & Quiz Q3**:
  - Replaced invalid bare `HEADER` IMAP fetch item with `BODY.PEEK[HEADER]` on `A002`–`A004` (`A004` changed from `SEARCH UNSEEN` to `FETCH 4 BODY.PEEK[HEADER]` so Q3's "three small headers" matches the transcript) and updated Step 7's reply panel (`* 2 FETCH (BODY[HEADER] {412}`, `A004 OK FETCH completed`).
  - Replaced `concurrent handlers` on Step 6's IMAP server with `tagged pipelining`, softened Step 7's body to note RFC 3501 allows out-of-order completion though many servers still answer in order, and updated Q3 `why` to `"may return"`.
- **#8 (`HTTP meta`)**: Replaced misleading `keep-alive pipeline` wire label with `HTTP/2 · 1.1 conn` (`HTTP client`) and updated callout + transcript to distinguish HTTP/1.1 keep-alive (one connection, in-order replies) from HTTP/2 stream multiplexing (justifying `inFlight: 4, rtts: 1`).
- **#9 (`SOAP bloat`)**:
  - Fixed SOAP error handling from HTTP `200 OK` to generic `500` (`POST` to one endpoint, generic `500` hiding XML fault; updated server tag to `fault in 500` and panel to `# HTTP 500 hides real fault`).
  - Restored TAOUP's hedging verbatim (`noting SOAP “has been plausibly accused of being an overdesigned victim of the second-system effect” (Ch. 5, p. 157)`).
  - Defined `<span class="term">second-system effect</span>` inline as a self-contained sentence (`TAOUP page 46: overloading the successor of a small, successful prototype`), verified via `engine/digest.js`.
- **#11 (`Recap`)**: Updated bullet 2 from "the classic Unix pattern" to "the classic Internet metaprotocol that Unix adopted" (TAOUP pp. 149, 153).
- **Quiz Q2 `why`**: Distinguished SMTP (`4xx` transient retry, `5xx` permanent failure) from HTTP (`4xx` client errors, `5xx` server errors).
- **Verification**: `npm run validate -- unix/wire-protocols` (`11 steps · 0 errors · 0 warnings`), `npm run facts -- unix` (`0 names not in unix/facts/unix-reference.json`), `npm run content -- unix/wire-protocols --all` (`0 likely mistakes (!) · 0 to review (·)`), plus desktop (`1440x900`, steps `5,6,7,8,9`) and phone (`390x844` dark, steps `7,9`) screenshots inspected and removed.
