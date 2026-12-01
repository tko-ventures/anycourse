// Checks the names a course mentions (settings, flags, commands, API calls…)
// against ground truth dumped from the real system, so a misspelt or invented
// name fails instead of reaching readers. Configure it with `facts` in
// content/topic.js; see docs/GROUND-TRUTH.md.
//   node scripts/facts.mjs           every name that is not in the ground truth
//   node scripts/facts.mjs <name>    each place <name> is mentioned, next to what the source says about it

import { readFileSync } from 'node:fs';
import { lessons, pages, lessonUrl } from '../engine/outline.js';
import * as topic from '../content/topic.js';
import { text } from '../engine/digest.js';

const cfg = topic.facts;
if (!cfg) {
  console.log('No ground truth configured (content/topic.js exports facts = null). Nothing to check.');
  process.exit(0);
}

const raw = JSON.parse(readFileSync(new URL(`../content/${cfg.source}`, import.meta.url)));
const truth = raw.names ?? raw.configs ?? raw; // { names: { "<name>": {…} } }
const allow = new Set(cfg.allow ?? []);
const ignore = cfg.ignore ? new RegExp(cfg.ignore) : null;
const pattern = new RegExp(`(?<![\\w./-])(?:${cfg.pattern})(?![\\w-]|\\.[a-z])`, 'g');

const ask = process.argv[2];
const strings = (v, out = []) => {
  if (typeof v === 'string') out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => strings(x, out));
  else if (v && typeof v === 'object') Object.values(v).forEach((x) => strings(x, out));
  return out;
};

const unknown = new Map();
const flag = (name, where) => (unknown.get(name) ?? unknown.set(name, new Set()).get(name)).add(where);
let mentions = 0;

function scan(text, where) {
  for (const m of text.matchAll(pattern)) {
    const name = m[0];
    if (truth[name]) {
      mentions++;
      if (name === ask) console.log(`${where}: …${text.slice(Math.max(0, m.index - 60), m.index + name.length + 80)}…`);
    } else if (!allow.has(name) && !ignore?.test(name)) flag(name, where);
  }
}

for (const entry of lessons) {
  if (entry.planned) continue;
  const lesson = (await import(lessonUrl(entry.id))).default;
  // every string a reader can see: title, summary, goals, metric and legend labels, steps, quiz
  const { steps, quiz, ...rest } = lesson;
  strings(rest).forEach((s) => scan(text(s), entry.id));
  steps.forEach((step, i) => strings(step).forEach((s) => scan(text(s), `${entry.id}#${i + 1}`)));
  (quiz ?? []).forEach((q, i) => strings(q).forEach((s) => scan(text(s), `${entry.id}:quiz${i + 1}`)));
}

// A course page can list the names it shows as data:
//   export function factNames({ truth, lessons }) → [[name, where]]
// truth is the parsed ground truth and lessons the outline's, so the page can check more
// than existence (e.g. a setting's scope) without reading files itself: pages are
// bundled for the browser, where node:fs does not exist.
for (const p of pages) {
  const mod = await p.load().catch(() => null);
  for (const [name, where] of (await mod?.factNames?.({ truth, lessons })) ?? []) {
    if (truth[name]) mentions++;
    else if (!allow.has(name)) flag(name, `${p.id}:${where ?? ''}`);
  }
}

if (ask) {
  console.log(truth[ask] ? `\n${ask}: ${JSON.stringify(truth[ask])}` : `\n${ask} is not in ${cfg.source}`);
} else {
  for (const [name, where] of [...unknown].sort()) console.log(`? ${name.padEnd(40)} ${[...where].join(' ')}`);
  console.log(`\n${mentions} mentions of known names · ${unknown.size} names not in ${cfg.source}`);
  process.exitCode = unknown.size ? 1 : 0;
}
