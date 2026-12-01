// The site at a glance: every subject, module and lesson, whether it is written, and its
// size. The quickest way for a person or an agent to see where each subject stands.
//   node scripts/outline.mjs            every subject, as a table
//   node scripts/outline.mjs caching    one subject
//   node scripts/outline.mjs --json     the same, as JSON

import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { meta, subjects, lessonUrl } from '../engine/outline.js';

const s = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const shown = subjects.filter((x) => !only.length || only.includes(x.id));
if (only.length && !shown.length) {
  console.error(`No subject called ${only.join(', ')}. Subjects: ${subjects.map((x) => x.id).join(', ') || 'none'}.`);
  process.exit(1);
}

const rows = [];
for (const subject of shown)
  for (const m of subject.modules) {
    for (const l of m.lessons) {
      const file = fileURLToPath(lessonUrl(subject, l.id));
      let info = { subject: subject.id, module: `${m.num} ${m.title}`, id: l.id, title: l.title, status: l.planned ? 'planned' : 'missing' };
      if (existsSync(file)) {
        const L = (await import(lessonUrl(subject, l.id))).default;
        const todos = JSON.stringify(L).match(/TODO/g)?.length ?? 0;
        info = { ...info, status: l.planned ? 'file exists, still planned' : todos ? `draft (${todos} TODO)` : 'written', steps: L.steps?.length, quiz: L.quiz?.length, minutes: L.minutes, level: L.level };
      }
      rows.push(info);
    }
  }

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ meta, subjects: shown.map((x) => ({ id: x.id, title: x.title, pages: x.pages.map((p) => p.id) })), lessons: rows }, null, 2));
} else {
  console.log(`${meta.title}${meta.tagline ? `, ${meta.tagline}` : ''} · ${s(shown.length, 'subject')} · ${s(rows.length, 'lesson')}`);
  for (const subject of shown) {
    const mine = rows.filter((r) => r.subject === subject.id);
    console.log(`\n${subject.title.toUpperCase()} (${subject.id}) · ${s(subject.modules.length, 'module')} · ${s(mine.length, 'lesson')} · pages: ${subject.pages.map((p) => p.id).join(', ') || 'none'}`);
    let mod = '';
    for (const r of mine) {
      if (r.module !== mod) console.log(`  ${(mod = r.module)}`);
      console.log(`    ${r.id.padEnd(26)} ${r.status.padEnd(16)} ${r.steps ? `${s(r.steps, 'step')} · ${s(r.quiz, 'question')} · ${r.minutes} min · ${r.level}` : ''}`);
    }
  }
  const written = rows.filter((r) => r.status === 'written');
  console.log(`\n${written.length}/${rows.length} written · ${written.reduce((a, r) => a + r.minutes, 0)} minutes of reading`);
}
