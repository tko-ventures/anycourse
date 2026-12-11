# Review: `unix/five-editors`

Independent review of `content/unix/lessons/five-editors.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/unix/plan.md`, `content/unix/facts/unix-reference.json`, `taoup.pdf`, earlier lessons, and desktop/phone screenshots.

## 1. Facts & Continuity Check

- **TAOUP Ch. 13 verification (`taoup.pdf` PDF pp. 345–360 = book pp. 343–358)**:
  - `ed` (pp. 343–345): silent line editor over `stdin`/`stdout`, regex line addressing, ideal for scripts.
  - `vi` (pp. 345–347, 351–354): modal screen editor over `ed`, fast touch-typing, `adhocity trap` via bolted-on C features.
  - `Sam` (pp. 347–348, 350–351): Rob Pike, Plan 9, Rule of Separation (thin display front-end + structural-regex back-end engine).
  - `Wily` (pp. 349–350, 353–354): `acme` clone, mouse chording, simple RPC seam delegating heavy work to external Unix tools; requires GUI/mouse.
  - `Emacs` (pp. 348–349, 352–353, 355–357): extensible host combining a C core with Emacs Lisp and subprocess control (`grep`, `make`).
  - `"Compromise Doesn’t Work"` (p. 353): skip mid-size compromises; choose small sharp tools or a full programmable host.
- **Illustrative figures & next link**: All manual page counts, kLOC sizes, and step counts are explicitly marked illustrative (`(illus.)` / `illustrative`). Recap `next` callout points accurately forward to Module 03’s first lesson (`Why Text Beats Binary (Until It Doesn’t)`).

## 2. Learnability, Glossary & Diagram Geometry Fixes

- **#4 sentence length**: Split the 25-word opening sentence into two crisp sentences (13 and 14 words). All steps now stay within 43–89 body words and max 24 words per sentence.
- **Glossary uniqueness**: Verified `<span class="term">` terms (`modal editor`, `mushy middle`, `extensible host`) do not duplicate any terms from Module 01 or earlier Module 02 lessons.
- **Visual inspection fixes (packet/label collisions)**:
  - #4 `samPipe`: set `labelAt: 0.72` so the animated `line` packet no longer covers `pipe`.
  - #5 `wilyOut`: set `labelAt: 0.72` so the animated `line` packet no longer covers `text`.
  - #7 `toMid`: set `labelAt: 0.35` so the animated `bin` packet no longer covers `14 clicks`.
  - #8 `eTools`: shortened label `M-x compile` → `compile` and set `labelAt: 0.68` so the animated `cmd` ring packet no longer covers the label and `validate` reports 0 link-label warnings. Re-inspected updated #4, #5, #7, #8 PNGs and phone #8 (`390x844` dark).

## 3. Quiz Review

- **Q1–Q4**: Verified scenario grounding across `ed`, `press-edit`, `Sam`/`Wily`, and `Emacs`, single unambiguous answers, balanced option lengths (`69/67/70/70`, `64/66/66/63`, `71/67/71/70`, `67/68/69/71` chars), and varied `answer` indices (`1, 2, 0, 3`).

## 4. Verification

- `npm run validate -- unix/five-editors` → `0 errors · 0 warnings`
- `npm run facts -- unix` → `109 mentions of known names · 0 names not in unix/facts/unix-reference.json`
- `npm run content -- unix/five-editors --all` → `0 likely mistakes (!) · 0 to review (·)`
- Screenshots inspected across steps 1–10, re-checked #4, #5, #7, #8 after edits and phone #8; PNGs deleted from `shots/`.
