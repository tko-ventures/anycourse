// Helpers for test/invariants: the real code under test, reached without editing it.
//
// - validator(): checkScene() from scripts/validate.mjs, cut out of the script's own
//   source (the script runs on import and exits), so a property tests the exact code
//   the CLI runs. validateScene(scene) returns { errors, warnings }.
// - mainFns(): small pure functions from engine/main.js (which needs a DOM to import),
//   cut out of its source the same way: esc, formatMetric, changeRow, and the router
//   (parseRoute, go) with `location` and the outline lookups faked; plus `plain`, which
//   main.js imports (today: `text` from engine/digest.js).
// - tempRepo(): a throwaway copy of the site for scripts that write files
//   (new-lesson, new-subject, validate on generated lessons), with the sample content
//   from test/fixtures/ in place of the repo's content/ (B54). Never touches the repo.
//
// If a refactor moves or renames one of these, the extraction throws with the name
// of the anchor it could not find: update the anchor here, not the engine.

import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { installSample } from './fixtures/sample.mjs';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');

function need(src, marker, file) {
  const i = src.indexOf(marker);
  if (i < 0) throw new Error(`test/support.mjs: "${marker}" not found in ${file}; update the extraction anchor`);
  return i;
}

/** A top-level statement of a source file: one line ending in ";", or up to its closing "}" / "};" line. */
export function statement(src, name, file = 'source') {
  const m = new RegExp(`^(?:const ${name} =|function ${name}\\()`, 'm').exec(src);
  if (!m) throw new Error(`test/support.mjs: ${name} not found in ${file}; update the extraction anchor`);
  const lines = src.slice(m.index).split('\n');
  if (/;\s*$/.test(lines[0])) return lines[0];
  const end = lines.findIndex((l, i) => i > 0 && /^\};?\s*$/.test(l));
  return lines.slice(0, end + 1).join('\n');
}

let validatorMod;
/** checkScene and checkHtml from scripts/validate.mjs, verbatim. */
export async function validator() {
  if (validatorMod) return validatorMod;
  const src = read('scripts/validate.mjs');
  const head = src.slice(0, need(src, 'const only = process.argv', 'scripts/validate.mjs'));
  const body = src.slice(need(src, 'const isStr =', 'scripts/validate.mjs'), need(src, 'for (const entry of todo)', 'scripts/validate.mjs'));
  const engine = pathToFileURL(join(ROOT, 'engine/')).href;
  const code = `${head.replaceAll("'../engine/", `'${engine}`)}\n${body}\nexport { checkScene, checkHtml, KINDS, NODE_TYPES };\n`;
  const dir = mkdtempSync(join(tmpdir(), 'anycourse-inv-'));
  const file = join(dir, 'validate-extract.mjs');
  writeFileSync(file, code);
  const mod = await import(pathToFileURL(file).href);
  rmSync(dir, { recursive: true, force: true });
  const validateScene = (scene, at = 'step 1') => {
    const errors = [];
    const warnings = [];
    mod.checkScene(scene, at, (m) => errors.push(m), (m) => warnings.push(m));
    return { errors, warnings };
  };
  validatorMod = { ...mod, validateScene };
  return validatorMod;
}

let mainMod;
/** Pure helpers from engine/main.js, verbatim, with `location` and the outline lookups injected. */
export async function mainFns() {
  if (mainMod) return mainMod;
  const src = read('engine/main.js');
  const take = (n) => statement(src, n, 'engine/main.js');
  // plain: defined in main.js, or imported into it as `plain`
  const imp = /import \{[^}]*\b(\w+) as plain\b[^}]*\} from '\.\/([\w.]+)';/.exec(src);
  const plain = imp ? (await import(pathToFileURL(join(ROOT, 'engine', imp[2])).href))[imp[1]] : null;
  const code = [take('esc'), ...(plain ? [] : [take('plain')]), take('compact'), take('formatMetric'), take('changeRow'), take('go'), take('parseRoute')].join('\n');
  // eslint-disable-next-line no-new-func
  const make = new Function('location', 'findSubject', 'findLesson', 'findPage', `${code}\nreturn { esc, ${plain ? '' : 'plain, '}formatMetric, changeRow, go, parseRoute };`);
  const none = () => null;
  const esc0 = make({ hash: '' }, none, none, none);
  mainMod = {
    esc: esc0.esc,
    plain: plain ?? esc0.plain,
    formatMetric: esc0.formatMetric,
    changeRow: esc0.changeRow,
    /** The hash go(subjectId, lessonId, step) navigates to. */
    hashOf(subjectId, lessonId, step) {
      const loc = { hash: '' };
      make(loc, none, none, none).go(subjectId, lessonId, step);
      return loc.hash;
    },
    /**
     * What parseRoute() makes of this hash in a world of subjects, { <subject>: { lessons: [ids], pages: [ids] } },
     * as plain ids: { view: 'home' } | { view: 'subject', subject } | { view: 'lesson', subject, lessonId, step } | { view: 'page', subject, page, anchor }.
     */
    parse(hash, world) {
      const subject = (id) => (Object.hasOwn(world, id) ? { id } : null);
      const has = (kind) => (s, id) => (subject(s?.id ?? s) && world[s?.id ?? s][kind]?.includes(id) ? { id } : null);
      const r = make({ hash }, subject, has('lessons'), has('pages')).parseRoute();
      const out = { view: r.view };
      if (r.subject) out.subject = r.subject.id;
      if (r.view === 'lesson') Object.assign(out, { lessonId: r.lessonId, step: r.step });
      if (r.view === 'page') Object.assign(out, { page: r.page.id, anchor: r.anchor });
      return out;
    },
  };
  return mainMod;
}

/** A copy of the site in a temp directory (engine, scripts, styles, index.html, assets) with the sample content. */
export function tempRepo() {
  const dir = mkdtempSync(join(tmpdir(), 'anycourse-repo-'));
  for (const p of ['engine', 'scripts', 'styles.css', 'index.html', 'package.json', 'assets']) if (existsSync(join(ROOT, p))) cpSync(join(ROOT, p), join(dir, p), { recursive: true });
  installSample(dir);
  return {
    dir,
    url: pathToFileURL(`${dir}/`).href,
    write: (rel, text) => {
      mkdirSync(dirname(join(dir, rel)), { recursive: true });
      writeFileSync(join(dir, rel), text);
    },
    read: (rel) => readFileSync(join(dir, rel), 'utf8'),
    node: (script, args = []) => {
      const r = spawnSync(process.execPath, [join(dir, script), ...args], { cwd: dir, encoding: 'utf8' });
      return { code: r.status, out: `${r.stdout}${r.stderr}` };
    },
    rm: () => rmSync(dir, { recursive: true, force: true }),
  };
}

/** "… · 3 errors · 1 warnings" → { errors: 3, warnings: 1 } from validate.mjs's last line. */
export function tally(out) {
  const m = /(\d+) errors · (\d+) warnings/.exec(out);
  if (!m) throw new Error(`validate.mjs printed no tally:\n${out}`);
  return { errors: +m[1], warnings: +m[2] };
}
