# Ground truth: being right on purpose

A subject that teaches a real system is only as good as its facts. The Kafka course
this engine came from found dozens of confident, wrong statements in its first
draft, written by people and by agents alike: wrong defaults, renamed settings,
behaviour that changed versions ago, benchmark numbers mislabelled by a tool quirk.
Each was caught by checking against the system itself, not against memory.

## Three kinds of evidence, best first

1. **The system itself.** Run it and observe: a local lab (Docker Compose is usually
   enough), the CLI, a test program. Behaviour claims ("the write is refused when…")
   should have been seen happening. Keep the commands that showed it.
2. **Data dumped from the system.** Defaults, setting names, CLI flags, API names:
   dump them from the binaries or the source of the exact version the subject
   describes, into `content/<subject>/facts/*.json`, and let `npm run facts` check every
   name the lessons mention.
3. **Primary documentation** for that version: release notes, design documents
   (KIPs, RFCs, PEPs). Secondary sources (blog posts, answers) only to find primary ones.

## `npm run facts`

Each subject configures its own, in `content/<subject>/subject.js` (the `source` path is
relative to the subject's folder):

```js
export const facts = {
  source: 'facts/settings.json',               // content/<subject>/facts/settings.json: { "names": { "<name>": { "default": "…", … } } }
  pattern: '[a-z][a-z0-9]*(?:\\.[a-z0-9]+)+',    // what a name looks like in lesson text (here: dotted settings)
  allow: ['super.users'],                        // right, but outside what was dumped
  ignore: '^(orders|billing)\\.',                // matches the pattern but is not a name (topics, files)
};
```

- `npm run facts` checks every subject that has ground truth: it lists every name in
  its lessons (text, panels, quiz) that is not in its source, and fails if there is any.
  `npm run facts -- <subject>` checks one subject.
- `npm run facts -- [<subject>] <name>` prints each place the name is mentioned next to
  what the source says about it: the fastest way to check a default everywhere at once.
- A subject's page that shows names as data exports `factNames({ truth, lessons, subject })` returning `[[name, where]]`; it gets the parsed ground truth and the subject's lessons from the outline, so it can check more than existence (report a name in the wrong scope as a string that is not in the truth). Pages are also bundled for the browser, so no `node:` imports.
- Ground truth stays per subject: two subjects about different systems never share a
  dump, and a name right in one may be wrong in the other.

Write a small script that regenerates the JSON from the system (the Kafka course used
`docker run … java -cp … ConfigDef` per config class) and commit it, so the dump can be
refreshed for the next version.

## Measurements

Numbers presented as measured need the command that produced them, run more than once
(three runs, report the middle one). Read the tool's documentation for traps: the Kafka
course's first throughput table was wrong because the benchmark tool silently kept only
the last of several `--command-property` flags. Keep benchmark scripts in the repo.

## Labs

- Never point a lab at shared infrastructure. Use private containers with their own
  names and ports, so several reviewers can break things in parallel.
- Prefix every resource an experiment creates and delete it afterwards.
- Write down experiments that worked (`notes/<subject>/lab.md` or a lab README): the next
  reviewer will need them.
