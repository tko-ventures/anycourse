# Bug ledger → tests

One row per bug ever fixed in anycourse or the Kafka course it came from. The full
ledger (symptom, cause, fix, sources) lives outside the repo; this is the index.
Run with `node --test "test/bugs/*.test.mjs"` (about 20 s, browser tests included).

Status: **passes** (the property held on the current code and failed on the pre-fix code,
checked by mutating a temp copy of the repo or by running before a fix landed) ·
**todo-open** (the bug is still there; the todo message holds fast-check's minimal input) ·
**todo-needs-checker** (no checker yet; the test is written against `checkContent()` below) ·
**retired**.

| id | bug | test file | test name | status |
| --- | --- | --- | --- | --- |
| B01 | log bbox ignored the "…" marker with a left label | geometry | B01 a log’s bbox covers its "…" trim marker and left label | passes |
| B01b | *new*: a top label wider than the cells ran past bbox | geometry | B01b a top-labelled log’s label stays within its bbox | passes (fixed during this work) |
| B02 | links into a log ran through its label | geometry | B02 links into a log stop in front of its label | passes |
| B02b | *new*: router measures room as if anchors were centred | geometry | B02b links into a log avoid its label whenever there is room on either axis | todo-open |
| B03 | attachments centred on the widened rectangle | geometry | B03 link attachment points are centred on the node, … | passes |
| B04 | router left vertically when further apart across | geometry | B04 the router leaves sideways when … | passes |
| B05 | canvas too large; empty-scene viewBox hard-coded | geometry | B05 the frame follows CANVAS and keeps the diagram legible | passes |
| B06 | link labels sat on the line under packets | geometry | B06 link labels ride above level stretches, clear of the line | passes |
| B07 | headless screenshots hung, no file | browser | B07 shot.mjs ends in time, writes the PNG and exits non-zero iff the page threw | passes |
| B08 | profile dir hard-coded under /tmp | browser | B08 each session gets its own fresh profile directory, removed on close | passes |
| B09 | parallel runs collided on ports | browser | B09 concurrent sessions each serve and see their own site | passes |
| B10 | phone-width page overflowed sideways | app | B10 no page is wider than the screen (375 px and up) | passes |
| B10b | *new*: below 365 px the top bar overflows | app | B10b no page is wider than the screen on the narrowest phones | passes (fixed: top links hidden ≤ 400 px, grids use min(…, 100%)) |
| B11 | diagram illegible on phones | app | B11 the diagram stays legible on a phone | passes (fixed: a phone fits the frame only while text stays ≥ 9 px, else draws it at `--legible` 1.06 and pans to what each step changed; the test now keys the packets, so 8.5 px keys are measured too) |
| B12 | page view missing from narrow media queries | app | B12 every view uses the same narrow-screen grid as home | passes |
| B13 | cheatsheet table overflowed (Kafka CSS) | app | B13 page content stays inside its column at every width (anycourse analogue) | passes |
| B14 | page subroutes could not be screenshotted | browser | B14 shot.mjs opens the view the app shows for every … | passes |
| B14b | *new*: screenshot names collide (`b` step 2 vs `b-2`) | browser | B14 screenshot file names are unique across targets | passes (fixed: pages are page-<id>.png) |
| B15 | facts glued words across block tags | facts | B15 facts finds the same names whatever tags sit between words | passes (fixed during this work) |
| B16 | glossary spaces before punctuation; two strippers | facts | B16 glossary sentences keep punctuation tight …; B16 every HTML-to-text conversion agrees with one htmlToText | passes (second fixed during this work) |
| B17 | real settings outside the dump flagged | facts | B17 names on the allowlist are never reported; … | passes |
| B18 | facts skipped quiz text | facts | B18 facts scans quiz text as well as steps; B18 facts scans every string a lesson shows | passes (second fixed during this work) |
| B19 | config-dump parser broke on nested lists | — | retired: anycourse takes ready-made JSON; no parser, no analogue | retired |
| B20 | benchmarks mislabelled (perf-test keeps last flag) | — | retired: the Kafka lab harness; anycourse's bench.mjs measures the app, no analogue | retired |
| B21 | "next lesson" check fooled by HTML | validator | B21 the "next lesson" check reads titles as a reader sees them | todo-open |
| B22 | quiz give-away check one-sided | validator | B22 … catches a right option that stands out either way (todo-open); B22 … warns when one position holds most right answers (passes) | todo-open (length) / passes (position) |
| B23 | outline import invalid syntax | scaffold | B23 engine/outline.js loads for every topic, … | passes |
| B24 | planned lessons fetched (404s) | validator, app | B24 the validator reports exactly the lessons whose file disagrees with planned; B24 planned lessons are never fetched | passes |
| B25 | "1 modules" | scaffold, app | B25 counts are pluralised by their number (passes); B25 rendered pages never say "1 <noun>s" (passes) | passes |
| B26 | new-lesson left a stale comment | scaffold | B26 new-lesson unplans its entry and leaves the rest of the outline byte-identical | passes |
| B27 | numeric TODO invisible | validator | B27 a draft counts as a draft while any placeholder is left, … | passes (fixed during this work) |
| B28 | no sandbox on CI | browser | B28 the browser runs without its sandbox iff CI is set | passes |
| B29 | "next" required on a course's last lesson | validator | B29 a recap needs a "next" callout iff its course has a following lesson | passes |
| B30 | menu not drawn on a direct page load | app | B30 every route renders the menu from a cold load and after any other route | passes |
| B31 | scripts imported names no longer exported | scaffold | B31 every name a script imports from engine/ or content/ is exported there | passes |
| B32 | link/label collisions unchecked | validator | B32 (i) … through a third node; (ii) … labels that overlap; (iii) … label over a node; (iv) … label longer than its stretch | passes (fixed during this work) |
| B33 | box text wider than explicit w | validator | B33 the validator flags box text wider than an explicit box width | passes (fixed during this work) |
| B34 | numbers in text ≠ metrics | content | B34 numbers in the text agree with the step’s metrics | todo-needs-checker |
| B35 | arithmetic does not compute | content | B35 arithmetic in the text computes | todo-needs-checker |
| B36 | `changes` ≠ diff | content | B36 the changes list matches the diff between steps | todo-needs-checker |
| B37 | state discontinuous across steps | content | B37 state is continuous across steps | todo-needs-checker |
| B38 | cross-references point the wrong way | content | B38 cross-references point the right way, … (needs checker); B38 the recap names the lesson that really comes next (passes) | todo-needs-checker / passes |
| B39 | term used before definition | content | B39 no term is used before the lesson defines it | todo-needs-checker |
| B40 | quiz item with 0 or 2 answers; goal without question | content | B40 every quiz item has exactly one defensible answer, … | todo-needs-checker |
| B41 | invented, abbreviated or split setting names | content | B41 an invented or abbreviated setting name fails facts.mjs (passes); B41 a setting name is never split across panel lines (needs checker) | passes / todo-needs-checker |
| B42 | setting in the wrong scope (Kafka cheatsheet check retired) | content | B42 a setting is attributed to its own scope | todo-needs-checker |
| B43 | quoted default or unit wrong | content | B43 a quoted default matches the ground truth | todo-needs-checker |
| B44 | flat metric, invented value, unit/type mismatch | content | B44 metrics move, and a metric with a unit holds numbers | todo-needs-checker |
| B45 | diagram contradicts the text | content | B45 the diagram agrees with the text: … | todo-needs-checker |
| B46 | goal points at the wrong step | content | B46 each goal points at the step that covers it | todo-needs-checker |
| B47 | step changes nothing; recap contradicts story | content | B47 every step changes something, … | todo-needs-checker |
| B48 | lessons contradict each other | content | B48 lessons agree with the course’s canonical claims | todo-needs-checker |
| B49 | unbreakable token or sentence too long | content | B49 no unbreakable token or sentence is too long | todo-needs-checker |
| B50 | check stalled after ~200 hash changes | browser | B50 hundreds of fast route changes in one session all land | passes |
| B51 | goto reload hung on hash-only change | browser | B51 goto with reload does a real load, even when only the hash differs | passes |
| B52 | validate output cut off when piped | validator | B52 validate output is complete when piped, however long | passes |
| B53 | *new*: back from a planned lesson to the lesson before throws | app | B53 leaving a planned lesson for any route renders without errors | passes (fixed: main.js forgets the previous lesson when a planned one opens) |

Helpers: `harness.mjs` (scripts run in-process on generated input; a test checks it
matches the CLI), `gen.mjs` (outlines, HTML encodings, quiz rules), `geo.mjs`,
`story.mjs` (clean generated lessons; a test checks they pass validate and facts).

## Rules the validator still needs

**B21, next callout.** Compare `norm(text(callout))` with `norm(title)`, where `norm` maps
‘’ → ' and “” → ", collapses whitespace and lowercases. `text()` already decodes entities.

**B22, give-away length** (`gen.mjs` `givesAway`). Warn iff the right option's plain length
is the unique longest and ≥ 1.3 × the next longest and ≥ 10 characters longer, or the
unique shortest and ≤ 0.7 × the next shortest and ≥ 10 characters shorter.

**Content checks**: `scripts/content-checks.mjs` exports
`checkContent(lessons, ctx) → [{ rule, lesson, at, message }]`, `ctx = { outline, truth: {name: {scope, default}}, claims: [{id, pattern, value}] }`.
Plain text means `engine/digest.js` `text()`. One rule per class:

- `numbers-match-metrics` (B34): in body and callout text, the first number within 6 tokens after a metric's label (case-insensitive), stopping at another metric's label, equals that step's numeric value.
- `arithmetic` (B35): every `N [word] op N [word] (=|≈|→) N` (op × x * ÷ / + − -, N with thousands commas) evaluates within max(0.5, 1%).
- `changes-match-diff` (B36): from step 2 on, a node id that appears needs a `+` line naming its label (either contains the other, after `norm`); one that disappears a `−`/`-`/`~` line; a metric whose value changes a line naming its label; a `+` line never names a node already in the previous step.
- `continuity` (B37): for a log id in consecutive steps, `to` and `from` never decrease, and an offset visible in both keeps its key unless its cell is `gone` or `tomb`; a node absent from step i but present in steps i−1 and i+1 needs a change line naming it.
- `cross-refs` (B38): another lesson's title (case-sensitive) preceded within 8 tokens by earlier/already/previous/saw/met must come before this lesson in the outline; by later/next/coming/upcoming/will, after it; "next module" requires module number + 1.
- `term-before-definition` (B39): a term's first `<span class="term">` step is D; no earlier step's title, body or callout contains the term as a word (case-insensitive).
- `quiz-answerable` (B40): if items declare `goal`, every goal index has one; options are distinct after `norm`; an item with `solve()` has exactly one option numerically equal to it, at `answer`.
- `split-name` (B41): a panel line starting with `.` + letter after a line ending in a name character.
- `setting-scope` (B42): in a panel titled `/(producer|consumer|topic|broker|streams|connect)\b.*config/i`, every known dotted name has that scope; likewise for "X is a <scope> setting". Needs `scope` in the truth file.
- `quoted-default` (B43): "X defaults to V" and `X = V` lines in a panel titled "(defaults)" equal `truth[X].default` after units: ms/s/min/h/d for `.ms` names; B/KB/MB/GB (1000ⁿ if `lesson.units === 'decimal'`, else 1024ⁿ) and KiB/MiB/GiB (1024ⁿ) for `bytes` names.
- `metric-shape` (B44): each metric takes ≥ 2 distinct values unless `constant: true`; a metric with `unit` holds only numbers or null.
- `diagram-matches-text` (B45): a link labelled read/fetch/consume/poll never goes from a non-log into a log; one labelled write/produce/append/send never goes from a log to a non-log (`heads: 'both'` exempt).
- `goal-step` (B46): with content words (stopwords dropped, trailing s stripped) from step titles and defined terms, the goal's step overlaps its text, and the first step of maximal overlap is ≥ goal.step − 1.
- `step-changes-something` (B47): no step before the recap has the same nodes, links and metrics as the one before; the recap equals the step before it unless it has `changes`.
- `claims` (B48): every match of a claim's pattern in step text captures the claim's value.
- `long-text` (B49): no whitespace-free run over 36 characters in body or callout text; no sentence over 25 words.

A reference implementation of all sixteen passes `content.test.mjs` in both directions
(`BUGS_CONTENT_CHECKS=<file>`). Run on the sample `why-cache`, it reports: step 4 drops the
"Page views" panel with no `−` line, adds `entries` with no `+` line, and step 7 adds the
price panel unlisted (B36); step 3's callout uses "cache" before step 4 defines it (B39);
goal 5 points at step 7 while step 5 matches better (B46); and several metric changes are
listed under shorter names ("Database" for "Database load"), which a real checker should
accept through declared aliases.
