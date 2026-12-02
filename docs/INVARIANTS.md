# Invariants

The engine, the validator and the scripts rely on facts they never state. This page
lists them, where the code leans on each, how each was checked, and what came out.
The tests are in `test/invariants/`; every id below is the prefix of a test name.

```sh
node --test "test/invariants/**/*.test.mjs"   # about 12 s; the browser tests skip without Chromium
```

**Status**

- **proved**: checked for every input of a finite domain (the domain is stated), or proved
  by Z3 for every real-valued input of a **model** of the code. A Z3 proof is about the
  model, over the reals, not IEEE doubles; each model has a fast-check test that runs it
  with plain numbers against the real function (`S1/S2 model check`, `S3/S4 model check`).
- **holds in N runs**: fast-check found no counterexample in N generated inputs. Evidence, not proof.
- **FIXED**: was a counterexample in the first round; the fix is named, and the test is
  now a normal test (usually widened from the old repro to a property).
- **COUNTEREXAMPLE**: a concrete input breaks it. The test is marked `todo` with the
  minimal input, so the suite stays green and the failure stays visible. A test that
  fails without `todo` is a regression.

**How the real code is reached.** `engine/main.js` and `scripts/validate.mjs` run on
import, so `test/support.mjs` cuts the functions under test (checkScene, esc,
formatMetric, changeRow, go, parseRoute with the outline lookups findSubject, findLesson
and findPage injected) out of their source, verbatim, and evaluates them. V1 checks that the extracted `checkScene`
reports exactly what the CLI reports. The scaffolds and the outline-level validator
checks run as real processes in a temp copy of the site. Rendering is measured with
the real `Stage` and `styles.css` in headless Chromium (`getBBox()`: fill geometry,
strokes excluded), one session for the file.

## Where it stands (third round)

Every problem found in the first two rounds is fixed except one: **G3c**, a link that
stops 0.5 px short of its target side (and whose arrowhead then points along the side).
**96 tests: 95 pass, 1 `todo`.** The move from one topic of courses to a site of subjects
rewrote O1–O4, R6, R7 and SC4–SC6 for the new routes and scripts and added O5, R11, V3
and SC7 (the same lesson id in two subjects; kinds per subject; new-subject over any
run of ids). The tests that used to assert “the validator accepts
this counterexample” now assert the old repro is rejected *and* state the invariant
as a property over everything the validator accepts.

| round | found | fixed by |
| --- | --- | --- |
| 1 | 26 problems | engine, validator and scaffold changes (round 2) |
| 2 | 7 partly fixed + 4 new (emoji regression, trimmed top label, zone label width, zone strip, shift bound, glossary letters, box `h`, “. ” in a term, out-of-range entity, next-title whitespace) | round 3: emoji 1.3 em; `zoneLabelW` for zone width and strip; top label from the cells’ edge; shift checked on the real end points; `h` ≥ 40 / 24; raw out-of-range entities; sentence end after the term; anchored single-letter `letterOf`; normalised next-title check |
| 3 | 0 new | |

## Table

| id | invariant | relied on by | method | status | evidence |
| --- | --- | --- | --- | --- | --- |
| G1 | `bbox(n) ⊇ rectOf(n)` | validator overlap checks, `Stage.frame` | fast-check | holds in 20,000 runs | |
| G2 | `anchorRect(n) ⊆ bbox(n)` | links attach inside what was measured | fast-check | holds in 20,000 runs, to 1e-9 px | in doubles a trimmed log’s x0 can differ in the last bit |
| G3a | a link starts exactly on the from-side it chose | arrowheads | fast-check | holds in 20,000 runs | |
| G3b | a link ends on the to-side, within 0.5 px | arrowheads | fast-check | holds in 20,000 runs | |
| G3c | … exactly on the to-side | same | example | **COUNTEREXAMPLE** | ends 0.5 px short |
| G3d | an explicit-side shift the validator accepts keeps the end on the node (box, panel, zone, top-labelled log) | “slide along the side” | fast-check | **FIXED** (shift bound in validate.mjs); holds in 5,000 runs | old repro now rejected |
| G3e | any link the validator accepts starts and ends on its nodes’ anchor rectangles (± 0.5 px), any sides and shifts | “slide along the side” | fast-check | **FIXED** (validator checks the real end points); holds in 5,000 runs | round-2 repros (log label pad, auto side on a tall box) rejected |
| G4 | consecutive elbow points are axis-aligned to 0.5 px | `roundedPath`, labels | fast-check | holds in 50,000 runs | |
| G5a | an elbow link has no segment ≤ 0.5 px | `roundedPath` divides by length | fast-check | holds in 50,000 runs | |
| G5b | every accepted link has ≥ 2 points | `drawLink` reads `pts[length − 2]` | fast-check + examples | **FIXED** (validator rejects self-links and meeting ends; stage skips them); holds in 1,000 accepted scenes | |
| G5c | every accepted straight link has two distinct points | arrowhead angle | fast-check | **FIXED** (one point when ends meet, rejected); holds in 1,000 | |
| G6a | auto-routed links between pad-free nodes with ≥ 16 px room never cross either end | routing | fast-check (and S3 + S4a) | holds in 20,000 runs; proved for the model | |
| G6b | an accepted elbow link that runs through any box, panel or log (its own ends included) gets a “runs through” warning | the author’s only defence against bad routes | fast-check, exact segment test vs the validator’s sampling | **FIXED** (new warning); holds in 10,000 runs (> 200 crossing links) | old G6b/G6c repros now warn |
| G7a | tier-0 mark labels on one side never overlap | `markTiers` | exhaustive: ≤ 3 marks, offsets 0–5, labels 1–8 chars, both sides (894,049 lists) | proved for the domain | |
| G7b | labels on the same tier and side never overlap, any tier | “close marks stack” | exhaustive: ≤ 3 marks, offsets 0–6, labels 1–8, top | **FIXED** (lowest free tier, unbounded); proved for the domain | 3 marks at one offset → tiers 0, 1, 2 |
| G7c | one whole-number tier per mark, below the number of marks | `bbox`, `drawLog` | fast-check | holds in 20,000 runs | |
| G8 | `cellX(n, from + i) = x0 + 30 i` | cells, marks, `fromCell` | fast-check | holds in 20,000 runs | |
| S1 | `overlaps` is symmetric | validator checks each pair once | Z3 | proved (model) | |
| S2 | `contains(a, b)` ∧ b has area ⇒ `overlaps(a, b, 0)`; `contains` is transitive | zone nesting | Z3 | proved (model) | |
| S3 | an auto-routed elbow whose chosen direction has facing room ≥ 0 never enters either end’s anchor rectangle, any shifts, `mid ∈ [0, 1]` | routing | Z3 (nonlinear reals) | proved (model); premises satisfiable | model check: 20,000 runs, points equal exactly |
| S4a | no left pad on either anchor and ≥ 16 px room on some axis ⇒ the chosen direction has ≥ 16 px | routing | Z3 | proved (model) | |
| S4b | same with pads | routing | Z3 | COUNTEREXAMPLE (sat): the router is unchanged, the validator now warns (G6b) | |
| R1a | box (any state, any explicit w and h the validator accepts): drawn ⊆ bbox ± 1 px | **the validator’s canvas and overlap checks** | browser, fast-check | holds in 400 runs | |
| R1b | log (left or top label, trimmed or not, marks, offsets on/off): drawn ⊆ bbox ± 1 px | same | browser, fast-check | holds in 400 runs | |
| R1c | zone (any accepted w; ASCII labels ≤ 18 chars): drawn ⊆ bbox ± 1 px | same | browser, fast-check | holds in 400 runs | |
| R1d | panel (default or accepted explicit w) | same | browser, fast-check | holds in 400 runs | |
| R1e | note (ASCII and East Asian wide text) | same | browser, fast-check | holds in 400 runs | |
| R2a | a down box fits its bbox | same | browser | **FIXED** (bbox adds the ✕) | old overlap repro now rejected |
| R2b | a top-labelled log fits its bbox, trimmed start included | same | browser | **FIXED** (label measured from the cells’ edge) | R1b covers it |
| R2c | a zone at the narrowest accepted w holds its label (ß, ligatures, 40+ chars, CJK, emoji, with or without sub) | same | browser, fast-check | **FIXED** (`zoneLabelW`); holds in 120 runs | old repro rejected |
| R2d | text with emoji or CJK fits its bbox | same | browser | **FIXED** (emoji 1.3 em, CJK 1.02 em) | |
| R2e | a box or panel `w` narrower than its text is rejected | same | example | **FIXED** (validator) | R1a/R1d draw what it accepts |
| R2f | fractional `slots` are rejected | same | example | **FIXED** (validator) | |
| R2g | `textW` is the drawn advance width, to 0.05 % | everything above | browser, 4 text classes | **FIXED** (0.6022 em) | this machine’s face |
| R2h | a log with marks fits its bbox | same | browser | **FIXED** (ticks ±3 px in bbox) | |
| R2i | a box with an accepted explicit `h` fits its bbox | same | browser (and R1a) | **FIXED** (h ≥ 40 with sub, ≥ 24 without) | old repro rejected |
| R3 | on accepted 2–3 node scenes, drawn nodes stay on the canvas and clear of each other | the validator’s promise | browser, fast-check | holds in 1,500 runs (> 200 accepted) | |
| R4 | `Stage.goTo` never throws, accepted scene or not | every step | browser, fast-check | **FIXED** (stage skips links under 2 points); holds in 2,500 runs (> 40 accepted) | |
| R5 | a link whose ends meet is rejected and skipped | | browser, examples | **FIXED** | both old repros |
| R6 | every route the outline produces renders its target (home, each subject, each page, every step of every lesson), with its subject's crumb and menu | menu, map, next | browser, exhaustive over this outline | proved for this outline | |
| R7 | every glossary letter link opens the glossary (`#/<subject>/glossary/<letter>`) | glossary TOC | browser | **FIXED** (anchors a–z, 0–9, other) | |
| R8 | no script errors while rendering all of the above | | browser | holds | |
| R9 | the quiz shows a simple model’s state under any real clicks and step changes | quiz | browser, real mouse events, fast-check | holds in 30 runs of 6–24 actions | synthetic `.click()` on an option’s text re-answers; real pointers cannot |
| R10 | a zone label stays inside the strip the validator keeps clear | “keep the top 26 px clear” | browser, exhaustive | **FIXED** (`zoneLabelW` + 24); proved for ASCII lengths 1–80 and the listed non-ASCII labels | |
| R11 | a lesson id used in two subjects: each route shows its own subject's lesson, crumb and menu, and each keeps its own progress (`anycourse:<subject>/<lesson>`), under any sequence of routes | subjects, progress | browser, fast-check over route sequences, a second subject added to the sample | holds in 12 runs | fails with progress or "fresh" keyed by lesson id alone |
| P1 | a sideways touch swipe on a lesson steps like ← →; a short, steep or two-finger move does not; P1b: not past the first or last step | phones | browser, CDP touch events, fast-check over gestures at 320–600 px | holds in 30 runs | moves under 20 px are left out: a tap may snap to a link nearby |
| P2 | a swipe that starts on the diagram pans it while it can pan that way, and steps at its edge | phones | browser, CDP touch events | holds, both directions | |
| P3 | a mouse drag never steps | desktop | browser, CDP mouse events, 1280 and 375 px | holds | |
| P4 | on entering a step the part it changed is in the diagram’s view; the diagram keeps its height; no sideways page scroll | phones | browser, fast-check over widths and step pairs, an independent diff of the scenes | holds in 25 runs | |
| P5 | “Whole” fits the diagram at the same height; a tap zooms back in around the spot tapped | phones | browser, CDP touch tap, fast-check over widths, steps and spots | holds in 12 runs | |
| P6 | Held upright, the diagram card is in view in at most half the screen, and after Next the new step's title is just under it, on screen; on its side the layout is plain | phones | browser, fast-check over 320–600 × 640–932 px and steps | holds in 12 runs; fails with the card not sticky, or without `keepGuideInView` | |
| V1 | extracted `checkScene` = the CLI | every validator test | 200 generated scenes, one CLI run | holds | |
| V2 | every accepted node has a finite bbox, whatever is in w, h, slots, from, to | validator geometry | fast-check with junk values | **FIXED** (positive numbers, whole numbers); holds in 20,000 runs | |
| V3 | each lesson is checked against its own subject's packet kinds (a kind one subject adds is unknown in another's), and a subject's kinds must be drawable | validator, subjects | real validator, one run per case | holds | |
| A1 | “What changed” rows: kind = prefix, text = rest | `changeRow` | exhaustive prefixes × fast-check | holds in 4 × 1,000 runs | |
| A2a | `formatMetric` shows “–” for every “no value” form | metric chips | exhaustive | proved for the domain | |
| A2b | the unit follows the number (glued for % and ×) | metric chips | fast-check | holds in 5,000 runs | |
| A2c | integers below 10,000 show exactly | metric chips | fast-check | holds in 5,000 runs | |
| A3 | `esc()` leaves no raw `< > "` and round-trips | every attribute and text | fast-check | holds in 5,000 runs | |
| A4a | the glossary sentence contains its term (tags, entities inside the term) | glossary, search | fast-check | holds in 5,000 runs | |
| A4b | the glossary sentence contains its term, for any term (“. ” and `&nbsp;` inside it) | glossary, search | example + fast-check | **FIXED** (sentence end searched after the term); holds in 5,000 runs | |
| A5 | the glossary sentence is the one holding the definition | glossary | fast-check with the term repeated elsewhere | **FIXED** (mark at the span); holds in 5,000 runs | |
| A6a | `&amp; &lt; &gt; &quot;` in a term show as in the lesson | glossary | exhaustive over the 4 | proved for the domain | |
| A6b | `text()` decodes each entity once (named, decimal, hex) | glossary, search | examples + fast-check | **FIXED** (one-pass decode); holds in 5,000 runs | |
| A6c | `text()` returns a string for any input | glossary, search | example + fast-check | **FIXED** (out-of-range entities kept raw); holds in 20,000 runs | |
| A7a | letter anchors are routes, for A–Z a–z 0–9 | glossary TOC | exhaustive over 62 | proved | |
| A7b | accented Latin files under its base letter, the rest under “#”; every link has a section | glossary TOC | exhaustive over U+0021–U+00FF except ß | **FIXED** (accent folding, “#”/other); proved for the domain | |
| A7c | every glossary letter is A–Z, 0–9 or # and its link is a route | glossary TOC | exhaustive over ß, U+0100–052F, U+1E00–1EFF, U+FB00–FB06 | **FIXED** (anchored, single-character `letterOf`); proved for the domain | |
| A8 | the glossary renders for every accepted lesson, empty terms included | glossary | examples | **FIXED** (empty terms dropped) | |
| T1 | every tone has `-f -s -t` in both themes and a `.tone-*` class | tone classes | exhaustive | proved | |
| T2 | every tone the engine names is in TONES | | exhaustive; `keyTone` over 65,536 code units | proved | |
| T3 | every icon the engine names exists | callouts, chrome, cards | exhaustive over names in the source | proved | |
| T4 | every kind has a shape; shapes draw differently | packets, legend | exhaustive | proved | |
| T5a | every callout kind has CSS colours | callouts | exhaustive | proved | |
| T5b | every documented node state is styled | AUTHORING tables | exhaustive | proved | |
| T5c | every state the validator accepts is styled | | exhaustive: 5 types × 3 states, asking the validator | **FIXED** (states per type); proved | 9 accepted, all styled |
| O1 | the sample site: subject ids unique site-wide, lesson, page and module ids unique within their subject; every route (subject, page, page anchor, lesson × steps 1–14) parses back | router | exhaustive over this outline | proved for this outline | |
| O2 | `parseRoute(go(subject, id, step)) = (subject, id, step)` for kebab-case ids | router | fast-check | holds in 20,000 runs | |
| O3 | every subject and page id the validator accepts is a route | router | one real validator run over 30 awkward ids | **FIXED** (kebab-case ids); holds for all 30 | |
| O4 | any site: order, subject/module/index/of, numbering per subject, `nextLesson` stays in its subject | menu, crumbs, next | fast-check, real `outline.js`, lesson ids repeating across subjects | holds in 150 runs | |
| O5 | a lesson id used in several subjects is a different lesson in each: own entry, route, file and progress key; the validator accepts it, and rejects it twice in one subject | subjects | fast-check, real `outline.js` and router; real validator on the first 4 runs | holds in 100 runs | |
| SC1 | `new-lesson` for any titles (quotes, `\`, `${`, braces, HTML, entities, `$&`, unicode, line breaks), either quote style: 0 errors, next lesson named, un-planned | scaffold | real scripts, fast-check | **FIXED**; holds in 15 runs | |
| SC1b | the validator agrees the skeleton names the next lesson, any title | scaffold | real scripts | **FIXED** (normalised title) | SC1 now asserts it for every generated title |
| SC2/SC3 | the old repros (`<b>` next title; braces) | scaffold | real scripts | **FIXED** | |
| SC4 | `new-subject` for any title (line breaks, `$&` `$'` `` $` `` `$1`, `"`, `</title>`, unicode): its subject.js loads and says it, the site lists it beside the sample, 0 errors, and nothing else changes (the sample, index.html) | scaffold | real scripts, fast-check | **FIXED** (as new-topic: JSON.stringify, replacer function); holds in 20 runs | |
| SC5/SC6 | the old new-topic repros (line break, `$&`) | scaffold | real scripts | **FIXED** | |
| SC7 | `new-subject` over any run of new kebab ids (digits first, JS keywords, names site.js uses) adds each once, in order; 0 errors; a taken, reserved or non-kebab id is refused and changes nothing | scaffold | real scripts, fast-check | holds in 12 runs | found while writing it: an id like `class` would have made `import * as class`; the import name now avoids JS keywords |
| SW0 | a build's `sw.js` lists every file of it (but the share pages and banners, SH3) with the sha-256 of its bytes and precaches what `index.html` loads; only the build's `index.html` names a worker | offline, updates | the real build | holds | |
| SW1 | once the worker controls the page, home, a visited lesson and the glossary render offline, with no script errors, under a sub-path | offline | browser (`test/invariants/offline.test.mjs`) | holds | |
| SW2 | after a deploy, an open page and every file it fetches stay on its build until the next route change, then move to the new one whole; the old cache goes | updates | browser, a rebuilt copy with a changed bundle and lesson | holds (30 runs in a row) | Chrome can activate a build early right after DevTools' offline emulation; the page then reloads into it |
| SW3 | an update downloaded on an earlier visit is picked up by the next reload | updates | browser | holds | |
| SW4 | the same origin serving the source tree drops the leftover worker and its caches, and dev mode registers none | authoring | browser | holds | |
| SH1 | a banner's facts survive in its PNG's tEXt chunk, and the PNG stays valid (chunk order, every CRC) | `banners --check` | fast-check over Latin-1 strings, CRCs by `zlib.crc32` | holds in 200 runs | |
| SH2 | `banners --check` passes for fresh banners and names exactly the banner whose facts changed (a subject's blurb: its banner, not the site's), or that is missing or the wrong size | sharing | real script on the sample | holds | caught a real bug: run from a temp dir under /var (macOS: /private/var), the script never ran its main block |
| SH3 | the build writes a share page for every subject, written lesson and page (none for planned lessons), each with absolute `og:url`, `og:image` (its subject's banner, published beside it) and an X card; index.html gets the site's; none of them is in the service worker | social cards | real build of the sample with banners | holds | mutation: caching them → fails |
| SH4 | without `meta.url` or banners the share pages still redirect, with no picture | sharing | real build | holds | |
| SH5 | a share page opens its route and keeps what follows `#` (`<site>/caching/why-cache/#4` → step 4) | sharing | browser, the built sample | holds | mutation: dropping the rest → fails |
| SH6 | Share copies the share page's link for where the reader is: home, a subject, a lesson at its step (no `#1` at step 1) | Share buttons | browser, real clipboard | holds | mutation: dropping the step → fails |

Totals: **21 proved** (4 by Z3 over a model, 17 exhaustive over a stated finite domain,
two of them this site’s outline), **1 open counterexample** (G3c), the rest hold in
random search. All 30 problems from rounds 1 and 2 except G3c are fixed. 96 tests, 95 pass, 1 todo.

## Open counterexample

### The link stops 0.5 px short (G3c)

`box(0,0,'a')` → `log(0,0,'',{slots:1})` with `fromSide: 'b', toSide: 't', mid: 0.987` ends
at y −14.5, not the side at y −15. `linkPoints` drops a corner within 0.5 px of the point
before it; when that is the end point, the last corner becomes the end, so the arrow
stops 0.5 px short and points along the side rather than into it. Visible only as a
sideways arrowhead; the validator’s ± 0.5 px end-point check (G3e) allows it.

## Fixed in rounds 2 and 3

| problem (first round) | fix | now checked by |
| --- | --- | --- |
| a link whose ends meet crashed `Stage.goTo` (self-link with `fromSide: 'l'`) | validator rejects self-links and links under 2 points; stage skips them | G5b, G5c, R4, R5 |
| auto-routing through a log’s label pad, or with no room, crossed its own ends | validator warns `runs through` for any node, own ends included | G6b (its sampling never missed a crossing in 10,000 runs) |
| three marks at one offset overlapped | `markTiers` takes the lowest free tier | G7b, exhaustive |
| down box ✕, top label (from = 0), mark ticks outside bbox | bbox covers them | R1a, R1b, R2a, R2h |
| `w` narrower than the text; fractional `slots`; non-numeric sizes | validator | R1a, R1d, R2e, R2f, V2 |
| textW 0.6 em; CJK 0.6 em | 0.6022 em; 1.02 em for East Asian wide | R2g, R1e |
| states that draw as nothing | `STATES` per type | T5c |
| course (now subject) and page ids the router rejects | kebab-case required | O3 |
| glossary: wrong sentence, double-decoded entities, unroutable letters, empty term crash | marked span, one-pass decode, folded letters with “#”, empty terms dropped | A5, A6b, A7b, R7, A8 |
| scaffolds: next title as HTML, braces, line breaks, `$&` | escaping, regex, JSON.stringify, replacer function | SC1, SC2/SC3, SC4, SC5/SC6 |
| round 2: emoji width (regression), trimmed top label, zone label width and strip | emoji 1.3 em; label from the cells’ edge; `zoneLabelW` | R2b, R2c, R2d, R10, R1b |
| round 2: shift bound, box `h` | real end points checked; h ≥ 40 / 24 | G3e, R2i, R1a |
| round 2: “. ” in a term, out-of-range entity, two-character letters, next-title whitespace | sentence end after the term; raw entity; anchored letterOf; normalised title | A4b, A6c, A7c, SC1b |

## Not settled

- **Fonts.** The browser measurements use this machine’s monospace face (SF Mono,
  0.6022 em) and its fallbacks for CJK (1.02 em) and emoji (1.23 em, budgeted 1.3). The
  1 px tolerance and R2g’s 0.05 % depend on them; another OS may differ.
- **Floating point.** The Z3 proofs are over the reals. The model checks compare points
  exactly on integer inputs, but say nothing about rounding in general.
- **The “runs through” warning samples** each segment every 2 %. Random search found no
  crossing it missed (G6b), but a long segment just clipping a node’s corner could slip
  between samples; not proved.
- **Not covered:** link labels, arrowheads and packets against the canvas and other
  nodes; `Stage.frame`; flows; search ranking; `npm run build`’s `digest/<subject>.json`
  path beyond SW0/SW1; a subject's `kinds` drawn in the browser (the sample subject defines
  none; `mergeKinds` is checked by B23, the validator's per-subject kinds by V3);
  quiz state across two lessons.
