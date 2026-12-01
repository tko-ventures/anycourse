// The course at a glance: every module and lesson, whether it is written, and its
// size. The quickest way for a person or an agent to see where a course stands.
//   node scripts/outline.mjs          a table
//   node scripts/outline.mjs --json   the same, as JSON

import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { meta, courses, pages, lessonUrl } from '../engine/outline.js';

const rows = [];
for (const c of courses) for (const m of c.modules) {
  for (const l of m.lessons) {
    const file = fileURLToPath(lessonUrl(l.id));
    let info = { course: c.title, module: `${m.num} ${m.title}`, id: l.id, title: l.title, status: l.planned ? 'planned' : 'missing' };
    if (existsSync(file)) {
      const L = (await import(lessonUrl(l.id))).default;
      const todos = JSON.stringify(L).match(/TODO/g)?.length ?? 0;
      info = { ...info, status: l.planned ? 'file exists, still planned' : todos ? `draft (${todos} TODO)` : 'written', steps: L.steps?.length, quiz: L.quiz?.length, minutes: L.minutes, level: L.level };
    }
    rows.push(info);
  }
}

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ meta, pages: pages.map((p) => p.id), lessons: rows }, null, 2));
} else {
  console.log(`${meta.title}${meta.tagline ? `, ${meta.tagline}` : ''} · ${courses.length} course${courses.length === 1 ? '' : 's'} · ${rows.length} lesson${rows.length === 1 ? '' : 's'} · pages: ${pages.map((p) => p.id).join(', ') || 'none'}\n`);
  let mod = '';
  let course = '';
  for (const r of rows) {
    if (r.course !== course) console.log(`\n${(course = r.course).toUpperCase()}`);
    if (r.module !== mod) console.log(`  ${(mod = r.module)}`);
    console.log(`    ${r.id.padEnd(26)} ${r.status.padEnd(16)} ${r.steps ? `${r.steps} steps · ${r.quiz} questions · ${r.minutes} min · ${r.level}` : ''}`);
  }
  const written = rows.filter((r) => r.status === 'written');
  console.log(`\n${written.length}/${rows.length} written · ${written.reduce((s, r) => s + r.minutes, 0)} minutes of reading`);
}
