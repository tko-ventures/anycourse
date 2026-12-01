# Bug ledger → tests

One row per bug ever fixed in anycourse or the Kafka course it came from. The full
ledger (symptom, cause, fix, sources) lives outside the repo; this is the index.
Run with `node --test "test/bugs/*.test.mjs"` (about 20 s, browser tests included).

Status: **passes** (the property held on the current code and failed on the pre-fix code,
checked by mutating a temp copy of the repo or by running before a fix landed) ·
**todo-open** (the bug is still there; the todo message holds fast-check's minimal input) ·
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
| B14 | page subroutes could not be screenshotted | browser | B14 shot.mjs opens the view the app shows for every lesson, subject, page and anchor | passes |
| B14b | *new*: screenshot names collide (`b` step 2 vs `b-2`) | browser | B14 screenshot file names are unique across targets | passes (fixed: pages were page-<id>.png; with subjects, a name is the route's parts joined by `--`, which kebab ids never hold: `caching--why-cache--2.png`) |
| B15 | facts glued words across block tags | facts | B15 facts finds the same names whatever tags sit between words | passes (fixed during this work) |
| B16 | glossary spaces before punctuation; two strippers | facts | B16 glossary sentences keep punctuation tight …; B16 every HTML-to-text conversion agrees with one htmlToText | passes (second fixed during this work) |
| B17 | real settings outside the dump flagged | facts | B17 names on the allowlist are never reported; … | passes |
| B18 | facts skipped quiz text | facts | B18 facts scans quiz text as well as steps; B18 facts scans every string a lesson shows | passes (second fixed during this work) |
| B19 | config-dump parser broke on nested lists | — | retired: anycourse takes ready-made JSON; no parser, no analogue | retired |
| B20 | benchmarks mislabelled (perf-test keeps last flag) | — | retired: the Kafka lab harness; anycourse's bench.mjs measures the app, no analogue | retired |
| B21 | "next lesson" check fooled by HTML | validator | B21 the "next lesson" check reads titles as a reader sees them | todo-open |
| B22 | quiz give-away check one-sided | validator | B22 … catches a right option that stands out either way (todo-open); B22 … warns when one position holds most right answers (passes) | todo-open (length) / passes (position) |
| B23 | outline import invalid syntax | scaffold | B23 engine/outline.js loads for every site, each subject with or without its optional exports | passes |
| B24 | planned lessons fetched (404s) | validator, app | B24 the validator reports exactly the lessons whose file disagrees with planned; B24 planned lessons are never fetched | passes |
| B25 | "1 modules" | scaffold, app | B25 counts are pluralised by their number (passes); B25 rendered pages never say "1 <noun>s" (passes) | passes |
| B26 | new-lesson left a stale comment | scaffold | B26 new-lesson unplans its entry and leaves the rest of the outline byte-identical | passes |
| B27 | numeric TODO invisible | validator | B27 a draft counts as a draft while any placeholder is left, … | passes (fixed during this work) |
| B28 | no sandbox on CI | browser | B28 the browser runs without its sandbox iff CI is set | passes |
| B29 | "next" required on a course's last lesson | validator | B29 a recap needs a "next" callout iff its subject has a following lesson | passes (the course layer is gone: "next" stays within a subject) |
| B30 | menu not drawn on a direct page load | app | B30 every route renders the menu from a cold load and after any other route | passes |
| B31 | scripts imported names no longer exported | scaffold | B31 every name a script imports from engine/ or content/ is exported there | passes |
| B32 | link/label collisions unchecked | validator | B32 (i) … through a third node; (ii) … labels that overlap; (iii) … label over a node; (iv) … label longer than its stretch | passes (fixed during this work) |
| B33 | box text wider than explicit w | validator | B33 the validator flags box text wider than an explicit box width | passes (fixed during this work) |
| B34 | numbers in text ≠ metrics | content | B34 numbers in the text agree with the step’s metrics | passes |
| B35 | arithmetic does not compute | content | B35 arithmetic in the text computes | passes |
| B36 | `changes` ≠ diff | content | B36 the changes list matches the diff between steps | passes |
| B37 | state discontinuous across steps | content | B37 state is continuous across steps | passes |
| B38 | cross-references point the wrong way | content | B38 cross-references point the right way, … (needs checker); B38 the recap names the lesson that really comes next (passes) | passes |
| B39 | term used before definition | content | B39 no term is used before the lesson defines it | passes |
| B40 | quiz item with 0 or 2 answers; goal without question | content | B40 every quiz item has exactly one defensible answer, … | passes |
| B41 | invented, abbreviated or split setting names | content | B41 an invented or abbreviated setting name fails facts.mjs (passes); B41 a setting name is never split across panel lines (needs checker) | passes |
| B42 | setting in the wrong scope (Kafka cheatsheet check retired) | content | B42 a setting is attributed to its own scope | passes |
| B43 | quoted default or unit wrong | content | B43 a quoted default matches the ground truth | passes |
| B44 | flat metric, invented value, unit/type mismatch | content | B44 metrics move, and a metric with a unit holds numbers | passes |
| B45 | diagram contradicts the text | content | B45 the diagram agrees with the text: … | passes |
| B46 | goal points at the wrong step | content | B46 each goal points at the step that covers it | passes |
| B47 | step changes nothing; recap contradicts story | content | B47 every step changes something, … | passes |
| B48 | lessons contradict each other | content | B48 lessons agree with the subject’s canonical claims | passes |
| B49 | unbreakable token or sentence too long | content | B49 no unbreakable token or sentence is too long | passes |
| B50 | check stalled after ~200 hash changes | browser | B50 hundreds of fast route changes in one session all land | passes |
| B51 | goto reload hung on hash-only change | browser | B51 goto with reload does a real load, even when only the hash differs | passes |
| B52 | validate output cut off when piped | validator | B52 validate output is complete when piped, however long | passes |
| B53 | *new*: back from a planned lesson to the lesson before throws | app | B53 leaving a planned lesson for any route renders without errors | passes (fixed: main.js forgets the previous lesson when a planned one opens) |
| B54 | *new*: the tests needed the sample topic in content/, so `npm run check` failed (≈16 tests) on every site made with new-topic | sample | B54 no test reads the repo's content/: …; B54 in a site whose subjects are all its own, the test helpers still give the sample site and lesson | passes (fixed: tests run on a frozen sample in test/fixtures/content, now the sample site with its caching subject) |
| B55 | *new*: zone-label check treated a down box's ✕ badge as a band across the box | validator | B55 the zone-label check tests a down box and its ✕ badge apart | passes (fixed while moving the Kafka course) |

Helpers: `harness.mjs` (scripts run in-process on generated input; a test checks it
matches the CLI), `gen.mjs` (outlines, HTML encodings, quiz rules), `geo.mjs`,
`story.mjs` (clean generated lessons; a test checks they pass validate and facts).
Generated outlines are sites of subjects whose lesson ids repeat across subjects; the
helpers key lessons as `<subject>/<lesson>`, as the scripts print them.
The sample site and lesson the tests use (`whyCache()`, the content of every `tempRepo()`)
are a frozen copy in `test/fixtures/content`, never the repo's own `content/` (B54).

## Rules the validator still needs

**B21, next callout.** Compare `norm(text(callout))` with `norm(title)`, where `norm` maps
‘’ → ' and “” → ", collapses whitespace and lowercases. `text()` already decodes entities.

**B22, give-away length** (`gen.mjs` `givesAway`). Warn iff the right option's plain length
is the unique longest and ≥ 1.3 × the next longest and ≥ 10 characters longer, or the
unique shortest and ≤ 0.7 × the next shortest and ≥ 10 characters shorter.

**Content checks**: `scripts/content-checks.mjs` (`npm run content`, part of `npm run check`) exports
`checkContent(lessons, ctx) → [{ rule, lesson, at, message, level }]` over one subject's lessons, `ctx = { subject, truth, claims: [{id, pattern, value}] }` (`subjectContext(subject)` builds it from the subject's `facts` and `claims`);
`truth[name]` is `{scope, default}` or `{<scope>: {default}}` (the Kafka dump's shape).
Plain text means `engine/digest.js` `text()`; "significant words" are words of 4+ letters, not stop words, singular.
A lesson silences a false alarm with `checks: { ignore: ['<rule>@<at>'] }`.

Each finding has a level. **likely** (fails `check`): the numbers, quiz or settings are
probably wrong. **review** (listed by `npm run content -- --all`): storytelling and style,
often deliberate. Run on the 35 reviewed Kafka lessons, the likely level reports 1 finding
(a false alarm: "Billing 2 and Billing 3 sit at lag 0" next to Billing 1's lag metric) and
the review level about 680, mostly `changes` lists that describe the story ("+ Two more
orders") rather than every node and metric.

- `numbers-match-metrics` (B34, likely): in body and callout text, a metric's label (not inside another word or dotted name) followed by `:`/`=` or up to three of is/are/was/were/stays/stands/reaches/hits/now, then a number, must equal that step's numeric value.
- `arithmetic` (B35, likely): every `N [word] op N [word] (=|≈|→) N` (op × x * ÷ / + − -, N with thousands commas) evaluates within max(0.5, 1%).
- `changes-match-diff` (B36, review): from step 2 on, a node that appears needs a `+`/`~` line naming it (one contains the other, or they share a significant word), unless it sits inside a zone that appears in the same step; one that disappears a `−`/`-` line; a metric whose value changes (not from empty) a line naming it in full, a `~` line sharing a significant word with it, or a line quoting the new value that names no other metric; a `+` line is never exactly an existing node's label.
- `continuity` (B37, review): for a log in consecutive steps whose shared offsets mostly keep their keys (otherwise it is a new scene), `to` and `from` never decrease and a shared offset keeps its key unless its cell is `gone` or `tomb`; a box, log or zone absent from step i but present in steps i−1 and i+1 needs a change line naming it.
- `cross-refs` (B38, likely): another lesson's title (case-sensitive) preceded, in the same sentence and within 5 words, by earlier/already/previous/saw/met must come before this lesson in its subject's outline; by later/next/coming/upcoming/will, after it; "next module" requires module number + 1.
- `term-before-definition` (B39, review): a term's first `<span class="term">` step is D; no earlier step's title, body or callout contains it as a word, unless the lesson title names it.
- `quiz-answerable` (B40, likely): if items declare `goal`, every goal index has one; options are distinct after `norm`; an item with `solve()` has exactly one option numerically equal to it, at `answer`.
- `split-name` (B41, likely): a panel line that is a bare `.name…` (then space, `=` or end) after a line ending in a name character.
- `setting-scope` (B42, likely): in a panel titled `/(producer|consumer|topic|broker|streams|connect)\b.*config/i`, every known dotted name exists in that scope, except on a `#` line that names another scope; likewise for "X is a <scope> setting".
- `quoted-default` (B43, likely): "X defaults to V" and `X = V` lines in a panel titled "(defaults)" equal one of X's numeric defaults (the panel's scope's, when it has one) after units: ms/s/min/h/d for `.ms` names; B/KB/MB/GB (1000ⁿ if `lesson.units === 'decimal'`, else 1024ⁿ) and KiB/MiB/GiB (1024ⁿ) for `bytes` names.
- `metric-shape` (B44): each metric takes ≥ 2 distinct values unless `constant: true` (likely); a metric with `unit` holds only numbers or null (review: a string is shown without the unit).
- `diagram-matches-text` (B45, review): a link labelled read/fetch/consume/poll never goes from a non-log into a log; one labelled write/produce/append/send never goes from a log to a non-log (`heads: 'both'` exempt).
- `goal-step` (B46, review): with content words (stopwords dropped, trailing s stripped) from step titles and defined terms, the goal's step overlaps its text at least half as much as the best-matching step.
- `step-changes-something` (B47): no step before the recap has the same nodes, links and metrics as the one before (likely); the recap equals the step before it unless it has `changes` (review).
- `claims` (B48, likely): every match of a claim's pattern in step text captures the claim's value. Each subject declares its claims as `export const claims = [{ id, pattern, value }]` in `content/<subject>/subject.js`.
- `long-text` (B49, review): no whitespace-free run over 36 characters in body or callout text; no sentence over 25 words.

Run on the sample `why-cache` before it was fixed, the checker reported metric changes and a
removed panel missing from `changes`, and goal 5 pointing past the step that covers it; the
lesson now lists them and reports nothing.
