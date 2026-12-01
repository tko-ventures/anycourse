# Writing a lesson

A lesson is one file, `content/<subject>/lessons/<id>.js`, that default-exports a plain
object. Its subject's outline, `content/<subject>/subject.js`, decides which lessons
exist and in what order; the file's `id` and `title` must match its entry there. A
lesson is named `<subject>/<id>` everywhere (scripts, URLs `#/<subject>/<id>/<step>`,
saved progress): ids are unique within a subject, so two subjects may each have an
`intro`.

Two reference lessons show the bar to meet. Read both before writing one:

- `content/caching/lessons/why-cache.js`: the sample subject's lesson (boxes, a zone, a
  log used as a row of cache slots, panels, weighted flows, a metric that turns red).
- `content/kafka/lessons/the-log.js`: a lesson of the Kafka subject, the 35-lesson
  subject this engine was extracted from (marks on a log, replay, retention). Read it
  for voice and pacing. See it rendered at
  https://tko-ventures.github.io/anycourse/#/kafka/the-log/1.

```sh
npm run new-lesson -- <subject>/<id>        # a skeleton that passes the format checks, full of TODOs
npm run validate -- <subject>/<id>          # format, references, diagram geometry, quiz, TODOs left
npm run shot -- <subject>/<id> all          # a screenshot of every step into shots/
npm run dev                                 # the site at http://127.0.0.1:5173/
```

## How a lesson is built

A lesson is a short story told in 9 to 12 steps over **one diagram that keeps
changing**. It follows one concrete scenario from start to finish.

- Something is set up, then something goes wrong, then it is fixed, then the fix
  has a cost or a new failure, and so on. Problems come before the technique
  that solves them.
- Each step changes **one thing** in the diagram, and the numbers at the top
  move because of it. If a step has nothing to show, it is not a step.
- The last step is the recap: five or so takeaways and a pointer to the next lesson
  of the subject (a `next` callout naming it; the subject's last lesson has none).

Each step is tagged with the part it plays (`chapter`):

| chapter     | use it when                                                    |
| ----------- | -------------------------------------------------------------- |
| `setup`     | introducing the scenario, nothing wrong yet                    |
| `problem`   | something breaks, slows down, loses data or does not scale      |
| `solution`  | the change that fixes the problem just shown                    |
| `technique` | how a mechanism works, or a refinement of it                    |
| `tradeoff`  | what the fix costs, or where it stops working                   |
| `insight`   | a step back: the idea behind what was just seen                 |
| `recap`     | the last step only                                              |

## The lesson object

```js
import { box, log, zone, panel, note, link, tag, mark, scene } from '../../../engine/kit.js';

export default {
  id: 'the-log',                 // = file name = id in the subject's subject.js
  title: 'The Log',              // = title in the subject's subject.js
  summary: 'One line under the title (≤ 110 characters).',
  minutes: 10,                   // honest reading time, about 1 minute per step
  level: 'beginner',             // beginner | intermediate | advanced
  metrics: [                     // 2–5 numbers shown above the diagram
    { key: 'lag', label: 'Consumer lag', unit: 'msgs', better: 'lower' },
  ],
  legend: ['record', 'ack', ['fetch', 'poll']],   // packet kinds used; [kind, 'own label'] to rename
  goals: [                       // 3–6 "You'll learn" lines; `step` is the step number where it is covered
    { text: 'What an offset is', step: 2 },
  ],
  steps: [ /* … */ ],
};
```

`metrics[].unit` is appended to numbers (`ms`, `%`, `msgs`, `MB/s`…). With
`better: 'lower' | 'higher'` the chip turns green or red when the number moves.

## A step

```js
{
  short: 'Offsets',              // timeline label, ≤ 13 characters
  chapter: 'technique',
  title: 'Every record gets a number',
  body: [                        // 1–3 short paragraphs of HTML; aim for 50–100 words in total
    'Each entry is a <span class="term">record</span>…',
  ],
  callout: { kind: 'tip', text: 'One or two sentences.' },   // insight | tip | warn | next   (optional)
  changes: ['+ Billing reads from offset 0', '~ Lag 40 → 0', '− Broker 2 down'],   // what changed in the diagram since the last step
  metrics: { lag: 0 },           // a value for every declared key: number, string, null (dash) or { v, tone: 'good'|'warn'|'bad' }
  scene: scene(nodes, links, flows),
}
```

- `body` entries are wrapped in `<p>` unless they start with a block tag
  (`<ul>`, `<table>`, `<pre>`). Allowed inline: `<b>`, `<em>`, `<code>`,
  `<span class="term">` (a term being defined, first use only), `<small>`.
  A small `<table>` is fine for a comparison.
- `changes` lines start with `+ ` (added), `~ ` (changed) or `− ` (removed;
  a plain `-` works too). The first step has none.
- The recap's body is one `<ul class="takeaways"><li>…</li></ul>` and its callout is
  `{ kind: 'next', text: 'Next up: <b>Lesson title</b>. One line of why.' }`.

## Voice

- Plain, direct, concrete. Short sentences. Second person or the scenario's
  characters, never "we will now explore".
- Say what happens and why, with real numbers and the real names readers will meet
  (settings, commands, API calls) and their real defaults.
- Define a term the first time it appears, in the sentence that needs it, wrapped in
  `<span class="term">…</span>`. The built-in glossary page is built from these, so the
  sentence around the term should define it.
- No filler ("it is important to note"), no hype, no rhetorical questions as
  headings except where the question is the problem. Avoid em dashes; use a
  colon, a comma or a new sentence.
- Use typographic quotes and apostrophes (’ “ ”) and → for transitions.
- Be accurate. State the version of the system the subject describes in its blurb
  or first lesson. If you are not sure of a default or a version, check it
  (docs/GROUND-TRUTH.md) or say it without the number rather than guess.
- Numbers that are illustrative ("in this example the database serves 400 reads a
  second") say so. Numbers presented as measured come with how they were measured.

## One world per subject

A subject's lessons share one world so readers do not have to learn a new one each
time. Pick it when planning the subject (docs/COURSE-DESIGN.md) and write it down in
the subject's plan (`notes/<subject>/plan.md`) as a table like this one. Keep icons
and tones fixed for each character.

The Kafka course used an online shop:

| who / what                   | drawn as                                              |
| ---------------------------- | ----------------------------------------------------- |
| Checkout (writes `orders`)   | `box(…, 'Checkout', { icon: 'cart', tone: 'orange' })` |
| Billing                      | `icon: 'card', tone: 'green'`                         |
| Shipping                     | `icon: 'truck', tone: 'teal'`                         |
| Analytics                    | `icon: 'chart', tone: 'violet'`                       |
| Brokers                      | `zone(…, 'Broker 1', { tone: 'slate' })` or `icon: 'broker'` |
| Databases, external systems  | `icon: 'db', tone: 'violet'`                          |

Record keys were customers `A`…`F` (each key letter has its own colour everywhere).
Red is for failure only, in every subject.

## The diagram

The canvas is **800 × 500**. `x`, `y` are the **centre** of a node. Everything a
node draws must stay inside the canvas and must not touch another node; the
validator measures this and tells you the offending coordinates.

A node keeps its place and identity through its **id** (the key in `nodes`).
Use the same id for the same thing in every step: it then slides or updates
instead of vanishing and reappearing. Build small helper functions at the top
of the file for the recurring cast (see the reference lesson) so that steps only
state what differs.

### `box(x, y, label, opts)` — a component

| option  | meaning                                                                 |
| ------- | ----------------------------------------------------------------------- |
| `icon`  | producer consumer broker db service user users connector registry controller stream cloud file search zap clock lock shield chart table mail cart card truck bell phone globe gear key disk layers filter split merge alert copy code box bank |
| `sub`   | small second line                                                       |
| `tone`  | slate blue green amber red violet teal orange pink                      |
| `tags`  | `[tag('caught up', 'green')]`, pills under the box; one or two, short   |
| `state` | `'down'` (dead), `'dim'` (idle / not involved), `'hot'` (overloaded)    |
| `load`  | 0…1, a small meter along the bottom edge                                |
| `w`,`h` | override the size (default: fitted to the text, about 112–150 × 46–56)  |

### `log(x, y, label, opts)` — a partition, or any row of records

Cells are 30 px wide. The row shows offsets `from` … `to − 1`; `to` is the next
offset to be written (the log end offset).

| option     | meaning                                                              |
| ---------- | -------------------------------------------------------------------- |
| `from`,`to`| first offset shown, and the log end offset (default 0, 0)            |
| `slots`    | width in cells (default 8); `to − from` must fit; the rest are drawn as empty dashed slots |
| `keys`     | one entry per record, 1–2 characters: `['A','B','A']` or `'ABA'`. Coloured by first letter. Omit for plain cells |
| `cells`    | state per offset or range: `{ 5: 'tomb', '0-3': 'dim' }`. States: `dim` (faded: already consumed, expired), `gone` (deleted, dashed outline), `tomb` (tombstone ∅), `open` (uncommitted transaction), `abort` (aborted, struck through), `marker` (commit marker `C`), `hot` (highlighted) |
| `marks`    | `[mark(at, 'HW', 'green'), mark(2, 'committed', 'violet', 'bottom')]`: a labelled marker on the boundary **in front of** offset `at`. `mark(to, …)` sits at the log end. Top or bottom; two close marks on one side stack automatically |
| `sub`      | small line under the label (`leader · broker 1`)                     |
| `labelAt`  | `'left'` (default: `name [cells]`) or `'top'`, which is narrower      |
| `badge`    | `{ text: 'under-replicated', tone: 'red' }`, a pill after the last slot |
| `offsets`  | `false` hides the offset numbers (for a buffer or a batch, not a partition) |
| `tone`     | colour of plain cells (default blue)                                 |
| `state`    | `'down'`, `'dim'`                                                    |

When `from > 0` a `…` is drawn in front, for the records that came before.
Cells that are new in a step (the log grew) pop in.

### `zone(x, y, w, h, label, opts)` — a region behind other nodes

A broker, the cluster, a consumer group, a data centre. Options: `tone`, `sub`
(right-aligned in the title strip), `state: 'down'`, `dashed: true`. Nodes must be
fully inside or fully outside a zone, and must leave its top 26 px (the label)
clear. Zones may nest.

### `panel(x, y, title, lines, opts)` — a card of monospace lines

Config, a small table, a timeline, a record's fields. Each line is plain text;
a two-character prefix styles it: `# ` comment, `> ` highlighted, `! ` bad,
`+ ` good. Keep lines under ~34 characters and panels under 6 lines. `w` overrides the width.

### `note(x, y, text, opts)` — a loose caption

`text` is a string or an array of lines; `tone` colours it. Use sparingly.

### `link(from, to, opts)` — goes in `links`, keyed by id

| option                | meaning                                                         |
| --------------------- | --------------------------------------------------------------- |
| `label`               | short text on the link                                          |
| `style`               | `'solid'` (default), `'dashed'`, `'off'` (faint: exists but unused), `'fail'` (red, with a ✕; packets die halfway) |
| `tone`                | colour                                                          |
| `heads`               | `'end'` (default), `'both'`, `'none'`                           |
| `fromSide`, `toSide`  | `'l' 'r' 't' 'b'`: force which side it leaves / enters. By default it leaves sideways if the nodes are further apart horizontally, else vertically |
| `fromShift`,`toShift` | slide the attachment point along the side, in px (to separate parallel links) |
| `fromCell`, `toCell`  | attach to the top/bottom of the cell at that offset of a log    |
| `mid`                 | 0…1, where the elbow's middle run sits (default 0.5)            |
| `straight`            | `true` for a direct diagonal line                               |
| `labelAt`             | 0…1, where along the link the label sits (default 0.5)          |

Links are elbows with rounded corners. A link into the left of a log stops in
front of the log's name. Avoid links that cross nodes: move the node or force sides.

### Flows — packets travelling along links

```js
{ path: ['append'], rate: 0.8 }                        // records along one link, 0.8 per second
{ path: ['in', 'toB1'], kind: 'record', keys: ['A', 'B', 'C'] }   // across two joined links, keyed and coloured
{ path: ['fetch'], kind: 'fetch', bounce: true, back: 'record' }  // there as a fetch, back as a record
{ paths: [['in', 'p0'], ['in', 'p1'], ['in', 'p2']], rate: 3 }    // alternates between paths (round robin)
{ paths: [{ path: ['a'], weight: 0.8 }, { path: ['b'], weight: 0.2, kind: 'fail' }], pick: 'weights' }
{ path: ['-repl'], kind: 'ack' }                       // "-id" travels a link backwards
```

| option    | meaning                                                                     |
| --------- | --------------------------------------------------------------------------- |
| `kind`    | `record` `batch` `ack` `fetch` (request) `commit` `beat` (heartbeat) `repl` (copy / replication) `meta` (control) `txn` (pending / transactional) `dup` (duplicate) `fail` `query`, plus any the subject adds in its `subject.js` `kinds` (see docs/ENGINE.md). Rename one for a lesson in its `legend`: `['query', 'request']` |
| `rate`    | packets per second, 0.3–4 (default 1). Faster traffic = higher rate          |
| `speed`   | px per second (default 170)                                                 |
| `bounce`  | go to the end and come back; `back` is the kind for the return (default `ack`) |
| `keys`    | cycle through these keys; each packet shows its letter in the key's colour   |
| `pattern` | cycle through these kinds                                                   |

In a path, each link must start where the previous one ended. Only links that
exist in the same step can be used. List every kind you use in the lesson's `legend`.

### Layout habits that work

- Data flows left to right: sources near `x = 80`, the system being taught in the middle, readers or targets near `x = 700`.
- Leave at least 40 px between neighbours so links and their labels have room.
- A log is `slots × 30` wide plus its label on the left (about 7 px per character + 12).
  Three partitions stacked need about 60 px each (80 with marks on both sides).
- Three brokers side by side: zones about 240 × 220, logs inside with `labelAt: 'top'`, `slots: 6`.
- Do not fill the canvas. Six to nine nodes is a good scene; more than twelve is a wall.
- Look at the screenshots. The validator catches overlaps, not ugliness.

## Check yourself

Every lesson ends with three to five questions, shown on the recap step. Asking
the reader to recall an idea makes it stick far better than a summary does.

```js
quiz: [
  {
    q: 'Billing has read offsets 0–4 of a log. What is still in the log?',
    options: ['Offsets 5 onwards', 'Offsets 0 onwards', 'Nothing until the next write'],
    answer: 1,                     // index of the right option
    why: 'Reading removes nothing: a reader is only a position. Records go when retention says so.',
  },
],
```

- Ask about **understanding**, not recall of a number: "what happens if…",
  "which setting would you change…", "why did this fail…". Use the lesson's own scenario.
- Three or four options. Wrong options are things a reader who half-understood
  would actually believe, never jokes. Keep all options about the same length
  and vary the position of the right one.
- `why` says why the right answer is right and, when it helps, why the tempting
  wrong one is wrong. One to three sentences. Inline HTML (`<code>`, `<b>`) is fine.
- Each question should map to one of the lesson's goals.

## Before you call it done

1. `npm run validate -- <subject>/<id>` prints no errors and no warnings (no TODOs left).
2. `npm run shot -- <subject>/<id> all` reports no script errors, and the screenshots
   read well: nothing cramped, links do not cut through nodes, each step visibly
   differs from the one before.
3. Every step's `metrics` tell the same story as its text.
4. The facts are right: every claim checked against a source or an experiment
   (docs/GROUND-TRUTH.md), and `npm run facts -- <subject>` passes if the subject has ground truth.
5. A second reader has gone through docs/REVIEW.md for the lesson.
