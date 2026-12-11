# Review: `unix/design-unix-refactor`

Independent review of `content/unix/lessons/design-unix-refactor.js` against `docs/REVIEW.md`, `docs/AUTHORING.md`, `notes/unix/plan.md`, `content/unix/facts/unix-reference.json`, `content/unix/lab/README.md`, `taoup.pdf`, and desktop/mobile screenshots.

## 1. Facts & Continuity Fixes

- **#6 (Drop privs) `Monolith size 2 → 0.5 kLOC` alignment**: Added `"and shared core size shrinks from 2 to 0.5 kLOC"` to Step 6 body so the `kLoc` metric transition (`2 → 0.5 kLOC`) and `changes` entry are explicitly explained alongside `press-gate` (`180 LOC`, `12,000 - 180 = 11,820` privileged LOC removed, verified `98.5%` cut).
- **#10 & #11 (`steadyScene` panel arithmetic)**: Updated scorecard line 3 from `~ tax: execve(2) + JSON parse (-12%)` to `~ execve + JSON seam tax (-12.5%)` so the percentage matches the exact `32 → 28 jobs/s` drop (`(32 - 28) / 32 = 12.5%`).
- **#10 `changes` node name accuracy**: Fixed `'-v / stderr'` → `'stderr / -v trace'` in Step 10 `changes` to match the diagram node label.
- **Verified citations, numbers, and continuity**: Confirmed TAOUP Ch. 7 p. 198 (`Bernstein chaining`), Ch. 9 p. 249 (`Rule of Representation`), Ch. 10 (`5`-layer config stack, `.netrc` `0600`), Ch. 12 p. 327 (`Rule of Optimization`), Hatton's `200–400` logical LOC, `28 / 4 = 7×` throughput improvement, baseline `illustrative` framing (`In this example`), zero duplicate `<span class="term">` tags across Modules 01–08, and recap `next` callout pointing to **Whole System: Designing a Modern Unix & Agent CLI**.

## 2. Learnability & Diagram Geometry Fixes

- **#5, #7, #10 link label placement (visual inspection)**:
  - Step 5: set `labelAt: 0.30` on `p2t` (`FD 2`) and `l2t` (`-v`) so static labels sit above the elbow clear of `diag` packets.
  - Step 7: set `labelAt: 0.28` on `l2e` (`layers 1–4`), `labelAt: 0.28` on `n2e` (`0600 auth`), and `labelAt: 0.30` on `c2e` (`layer 5`) so midpoint packets do not obscure link labels.
  - Step 10 (`steadyScene`): set `labelAt: 0.28` on `e2t` (`FD 2`) clear of the `diag` packet.
- **Style & readability**: Verified all 11 steps stay at 52–97 body words, 0 sentences > 25 words, 0 em dashes, and 0 straight quotes in prose.

## 3. Quiz Review

- Verified all 5 questions test scenario understanding (`Rule of Representation` + Hatton sweet spot, NDJSON + `-v` `stderr`, FD survival across `execve(2)` / closing `FD 3`, 5-layer precedence + `0600` `.netrc`, and seam-tax trade-offs).
- Balanced option lengths (`54–66`, `59–64`, `63–70`, `60–65`, `59–64` chars) and varied answer indices (`1, 0, 2, 3, 0`).

## 4. Verification

- `npm run validate -- unix/design-unix-refactor` → `11 steps · 0 errors · 0 warnings`
- `npm run facts -- unix` → `618 mentions of known names · 0 names not in unix/facts/unix-reference.json`
- `npm run content -- unix/design-unix-refactor --all` → `0 likely mistakes (!) · 0 to review (·)`
- Screenshots inspected across steps 1–11 (`1440×900`), step 8 (`390×844` dark), and re-verified steps 5, 7, 10 after final edits; review PNGs removed from `shots/`.
