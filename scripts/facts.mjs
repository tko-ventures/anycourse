// Checks the names a subject mentions (settings, flags, commands, API calls…)
// against ground truth dumped from the real system, so a misspelt or invented
// name fails instead of reaching readers. Each subject configures its own with
// `facts` in content/<subject>/subject.js (the source path is relative to that
// folder); see docs/GROUND-TRUTH.md.
//   node scripts/facts.mjs                    every subject: names not in its ground truth
//   node scripts/facts.mjs caching            one subject
//   node scripts/facts.mjs [<subject>] <name> each place <name> is mentioned, next to what the source says about it

import { readFileSync } from 'node:fs';
import { subjects, lessonUrl, lessonKey, subjectUrl } from '../engine/outline.js';
import { text } from '../engine/digest.js';

const args = process.argv.slice(2);
const chosen = subjects.find((s) => s.id === args[0]);
const ask = chosen ? args[1] : args[0];
const todo = chosen ? [chosen] : subjects;
const configured = todo.filter((s) => s.facts);
if (!configured.length) {
  console.log(`No ground truth configured (${todo.map((s) => `content/${s.id}/subject.js`).join(', ')} export${todo.length === 1 ? 's' : ''} facts = null). Nothing to check.`);
  process.exit(0);
}

const strings = (v, out = []) => {
  if (typeof v === 'string') out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => strings(x, out));
  else if (v && typeof v === 'object') Object.values(v).forEach((x) => strings(x, out));
  return out;
};

let failed = false;
for (const subject of configured) {
  const cfg = subject.facts;
  if (configured.length > 1 || todo.length > 1) console.log(`── ${subject.id} ──`);
  const raw = JSON.parse(readFileSync(new URL(cfg.source, subjectUrl(subject))));
  const truth = raw.names ?? raw.configs ?? raw; // { names: { "<name>": {…} } }
  const allow = new Set(cfg.allow ?? []);
  const ignore = cfg.ignore ? new RegExp(cfg.ignore) : null;
  const pattern = new RegExp(`(?<![\\w./-])(?:${cfg.pattern})(?![\\w-]|\\.[a-z])`, 'g');

  const unknown = new Map();
  const flag = (name, where) => (unknown.get(name) ?? unknown.set(name, new Set()).get(name)).add(where);
  let mentions = 0;

  const scan = (str, where) => {
    for (const m of str.matchAll(pattern)) {
      const name = m[0];
      if (truth[name]) {
        mentions++;
        if (name === ask) console.log(`${where}: …${str.slice(Math.max(0, m.index - 60), m.index + name.length + 80)}…`);
      } else if (!allow.has(name) && !ignore?.test(name)) flag(name, where);
    }
  };

  for (const entry of subject.lessons) {
    if (entry.planned) continue;
    const key = lessonKey(entry);
    const lesson = (await import(lessonUrl(subject, entry.id))).default;
    // every string a reader can see: title, summary, goals, metric and legend labels, steps, quiz
    const { steps, quiz, ...rest } = lesson;
    strings(rest).forEach((s) => scan(text(s), key));
    steps.forEach((step, i) => strings(step).forEach((s) => scan(text(s), `${key}#${i + 1}`)));
    (quiz ?? []).forEach((q, i) => strings(q).forEach((s) => scan(text(s), `${key}:quiz${i + 1}`)));
  }

  // A subject's page can list the names it shows as data:
  //   export function factNames({ truth, lessons }) → [[name, where]]
  // truth is the parsed ground truth and lessons the subject's outline entries, so the page
  // can check more than existence (e.g. a setting's scope) without reading files itself:
  // pages are bundled for the browser, where node:fs does not exist.
  for (const p of subject.pages) {
    const mod = await p.load().catch(() => null);
    for (const [name, where] of (await mod?.factNames?.({ truth, lessons: subject.lessons, subject })) ?? []) {
      if (truth[name]) mentions++;
      else if (!allow.has(name)) flag(name, `${subject.id}/${p.id}:${where ?? ''}`);
    }
  }

  if (ask) {
    console.log(truth[ask] ? `\n${ask}: ${JSON.stringify(truth[ask])}` : `\n${ask} is not in ${subject.id}/${cfg.source}`);
  } else {
    for (const [name, where] of [...unknown].sort()) console.log(`? ${name.padEnd(40)} ${[...where].join(' ')}`);
    console.log(`\n${mentions} mentions of known names · ${unknown.size} names not in ${subject.id}/${cfg.source}`);
    failed ||= unknown.size > 0;
  }
}
process.exitCode = failed ? 1 : 0;
