// Helpers for test/bugs: run the repo's real scripts and engine internals in-process,
// on generated outlines and lessons, without touching the repo.
//
// - load(rel, opts): evaluates a script or module's own source (the exact code the CLI
//   runs) as an async function, with chosen imports replaced (the outline, node:fs, the
//   browser…), `process` faked (argv, env, exit) and `console` captured. Returns
//   { exports, out, code } (code: process.exit()'s argument, or process.exitCode). Used for validate.mjs, facts.mjs, new-lesson.mjs, shot.mjs,
//   browser.mjs and engine/outline.js.
// - outlineOf(site): engine/outline.js evaluated over a generated site object
//   ({ meta, subjects: [{ meta, modules, pages, kinds, facts, claims }] }); lesson URLs
//   point into a virtual directory, file:///virtual/content/<subject>/lessons/<id>.js.
//   Lessons handed to the helpers below are keyed "<subject>/<lesson>", as the scripts
//   name them: the same lesson id may appear in two subjects.
// - internals(rel, names): a module's non-exported functions (stage.js drawLog…),
//   from a temp copy of its source with an export line appended.
// - tempRepo(): a throwaway copy of the site (never the repo itself), with the sample
//   content from test/fixtures/ in place of the repo's content/.
// - whyCache(): the sample lesson (test/fixtures/content/caching/lessons/why-cache.js).
// - writeSite(repo, site, lessons): a generated site as files in a tempRepo()'s content/.
//
// Nothing here reads the repo's content/: every site has its own subjects (B54).
//
// Every path is relative to this file, so a mutated copy of the repo (see the comments
// in each test) tests its own engine and scripts.

import { cpSync, existsSync as realExists, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { installSample, sampleFile } from '../fixtures/sample.mjs';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const VIRTUAL = 'file:///virtual/';
export const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');

const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;

export class Exit extends Error {
  constructor(code) {
    super(`exit ${code}`);
    this.code = code;
  }
}

/** Parse `import … from '…';` lines of a module into { local, imported, spec } bindings. */
export function parseImports(src) {
  const out = [];
  const re = /^import\s+([^;]*?)\s+from\s+'([^']+)';?[^\S\n]*$/gm;
  for (const m of src.matchAll(re)) {
    const [, what, spec] = m;
    const binds = [];
    let rest = what.trim();
    const ns = /^\*\s+as\s+(\w+)$/.exec(rest);
    if (ns) binds.push({ local: ns[1], imported: '*' });
    else {
      const def = /^(\w+)\s*(?:,\s*)?/.exec(rest);
      if (def && !rest.startsWith('{')) {
        binds.push({ local: def[1], imported: 'default' });
        rest = rest.slice(def[0].length);
      }
      const named = /\{([^}]*)\}/.exec(rest);
      if (named) {
        for (const part of named[1].split(',').map((s) => s.trim()).filter(Boolean)) {
          const [imported, local = imported] = part.split(/\s+as\s+/);
          binds.push({ local, imported });
        }
      }
    }
    out.push({ spec, binds, text: m[0] });
  }
  return out;
}

/** Rewrite `export …` declarations so the body can return them. */
function stripExports(src) {
  const names = [];
  let body = src.replace(/^export\s+default\s+/m, () => {
    names.push('default');
    return 'const __default = ';
  });
  body = body.replace(/^export\s+(async\s+function|function|class|const|let)\s+(\{[^}]*\}|\w+)/gm, (all, kw, name) => {
    if (name.startsWith('{')) names.push(...name.slice(1, -1).split(',').map((s) => s.trim().split(/\s*:\s*/).pop()).filter(Boolean));
    else names.push(name);
    return `${kw} ${name}`;
  });
  body = body.replace(/^export\s+\{([^}]*)\};?/gm, (all, list) => {
    for (const p of list.split(',').map((s) => s.trim()).filter(Boolean)) names.push(p.split(/\s+as\s+/).pop());
    return '';
  });
  return { body, names };
}

/**
 * Run a module's source in-process.
 *   rel        path from the repo root (or { src, url } for generated source)
 *   inject     { '<import specifier>': moduleObject } replaces those imports
 *   modules    { '<absolute url>': moduleObject } answers dynamic import()s
 *   argv, env  the fake process; process.exit throws Exit and is caught
 *   url        what import.meta.url says (default: the real file's URL)
 *   exports    false for a script whose template strings contain `export` lines (new-lesson.mjs)
 */
export async function load(rel, { inject = {}, modules = {}, argv = [], env = {}, url, exports: withExports = true } = {}) {
  const src = typeof rel === 'string' ? read(rel) : rel.src;
  const fileUrl = typeof rel === 'string' ? pathToFileURL(join(ROOT, rel)).href : rel.url;
  const metaUrl = url ?? fileUrl;
  const imports = parseImports(src);
  let body = src;
  for (const im of imports) body = body.replace(im.text, '');
  const { body: b2, names } = withExports ? stripExports(body) : { body, names: [] };
  body = b2.replace(/\bimport\.meta\.url\b/g, '__metaUrl').replace(/\bimport\(/g, '__import(');
  const params = [];
  const values = [];
  for (const im of imports) {
    let mod = inject[im.spec];
    if (!mod) mod = await import(im.spec.startsWith('.') ? new URL(im.spec, fileUrl).href : im.spec);
    for (const bnd of im.binds) {
      params.push(bnd.local);
      if (bnd.imported === '*') values.push(mod);
      else {
        if (!(bnd.imported in mod)) throw new SyntaxError(`${typeof rel === 'string' ? rel : 'module'}: '${im.spec}' does not provide an export named '${bnd.imported}'`);
        values.push(mod[bnd.imported]);
      }
    }
  }
  const out = [];
  const fakeConsole = { log: (...a) => out.push(a.join(' ')), error: (...a) => out.push(a.join(' ')), warn: (...a) => out.push(a.join(' ')) };
  const fakeProcess = {
    argv: ['node', fileUrl, ...argv],
    env,
    execPath: process.execPath,
    exitCode: undefined,
    exit: (code = 0) => {
      throw new Exit(code);
    },
    cwd: () => ROOT,
  };
  const __import = async (spec) => {
    const abs = spec.startsWith('.') ? new URL(spec, metaUrl).href : spec;
    if (abs in modules) return modules[abs];
    if (abs.startsWith(VIRTUAL)) throw new Error(`Cannot find module '${abs}'`);
    return import(abs);
  };
  const fn = new AsyncFunction(...params, 'process', 'console', '__import', '__metaUrl', `"use strict";\n${body}\nreturn { ${names.map((n) => (n === 'default' ? 'default: __default' : n)).join(', ')} };`);
  let code = null;
  let exports = {};
  try {
    exports = await fn(...values, fakeProcess, fakeConsole, __import, metaUrl);
    // scripts that end with `process.exitCode = …` (not process.exit) set it on the fake
    code = fakeProcess.exitCode ?? null;
  } catch (e) {
    if (!(e instanceof Exit)) throw e;
    code = e.code;
  }
  return { exports, out, text: out.join('\n'), code };
}

/** engine/outline.js over a generated site object. Lesson URLs are file:///virtual/content/<subject>/lessons/<id>.js. */
export async function outlineOf(site) {
  const r = await load('engine/outline.js', { inject: { '../content/site.js': site }, url: `${VIRTUAL}engine/outline.js` });
  return r.exports;
}

/** A site with one subject (id 's' unless given), for tests about one subject's lessons. */
export const siteOf = (modules, { id = 's', pages = [], ...rest } = {}) => ({ meta: { id: 'gen', title: 'Gen' }, subjects: [{ meta: { id, title: id.toUpperCase() }, modules, pages, ...rest }] });

/** "<subject>/<lesson>" → its virtual file path. */
export const lessonPath = (key) => `/virtual/content/${key.split('/')[0]}/lessons/${key.split('/')[1]}.js`;

/** The lesson modules a run can import, by URL; `lessons` is { "<subject>/<lesson>": lesson }. */
export const lessonModules = (lessons) => Object.fromEntries(Object.entries(lessons).map(([key, L]) => [`file://${lessonPath(key)}`, { default: L }]));

/** The virtual files of a site: every subject's subject.js and these lessons. */
const siteFilesOf = (site, lessons) => Object.fromEntries([...(site.subjects ?? []).map((x) => `/virtual/content/${x.meta?.id}/subject.js`), ...Object.keys(lessons).map(lessonPath)].map((p) => [p, true]));

/** A fake node:fs where the given virtual lessons exist (and nothing else under /virtual). */
export function virtualFs(files = {}) {
  const fs = { readFileSync, writeFileSync, mkdirSync, existsSync: (p) => String(p) in files || (!String(p).startsWith('/virtual/') && realExists(p)) };
  return fs;
}

/**
 * scripts/validate.mjs, in-process, over a generated site and lessons ({ "<subject>/<lesson>": lessonObject }).
 * A lesson in `lessons` has a file; one not in it does not.
 */
export async function validate(site, lessons, ids = []) {
  const outline = await outlineOf(site);
  const r = await load('scripts/validate.mjs', {
    inject: { '../engine/outline.js': outline, 'node:fs': virtualFs(siteFilesOf(site, lessons)) },
    modules: lessonModules(lessons),
    argv: ids,
  });
  return { ...r, byLesson: perLesson(r.out), tally: tally(r.text) };
}

/** validate.mjs output, grouped: { "<subject>/<lesson>": ['✗ msg', '! msg'…] } (header messages included). */
export function perLesson(lines) {
  const by = {};
  let cur = null;
  for (const line of lines.flatMap((l) => l.split('\n'))) {
    const h = /^(✗|!|✓|·)\s{2}([a-z0-9][a-z0-9/-]*)(?:: (.*)| \()/.exec(line);
    if (h) {
      cur = h[2];
      by[cur] ??= [];
      if (h[3]) by[cur].push(`${h[1]} ${h[3]}`);
      continue;
    }
    const m = /^\s{2}(✗|!) (.*)$/.exec(line);
    if (m && cur) by[cur].push(`${m[1]} ${m[2]}`);
    else if (!line.startsWith('  ')) cur = null;
  }
  return by;
}

export function tally(text) {
  const m = /(\d+) errors · (\d+) warnings/.exec(text);
  return m ? { errors: +m[1], warnings: +m[2] } : null;
}

/** scripts/facts.mjs, in-process: a site whose subjects carry `facts`, the truth JSON object, lessons by "<subject>/<lesson>". */
export async function facts(site, truth, lessons, argv = []) {
  const outline = await outlineOf(site);
  const fs = { readFileSync: (p) => (String(p).includes('/content/') ? JSON.stringify(truth) : readFileSync(p)) };
  const r = await load('scripts/facts.mjs', {
    inject: { '../engine/outline.js': outline, 'node:fs': fs },
    modules: lessonModules(lessons),
    argv,
    url: `${VIRTUAL}scripts/facts.mjs`,
  });
  const unknown = new Set(r.out.filter((l) => l.startsWith('? ')).map((l) => l.slice(2).trim().split(/\s+/)[0]));
  return { ...r, unknown };
}

/** Evaluate generated module source (a subject.js or a lesson) with its imports resolved from `base`. */
export async function evalModule(src, base = `${pathToFileURL(ROOT).href}content/s/lessons/x.js`) {
  return (await load({ src, url: base })).exports;
}

/** Non-exported top-level functions of an engine module, from a temp copy with an export line added. */
const internalCache = new Map();
export async function internals(rel, names) {
  const key = `${rel}:${names}`;
  if (internalCache.has(key)) return internalCache.get(key);
  const src = read(rel);
  const dir = dirname(join(ROOT, rel));
  const engineUrl = pathToFileURL(`${dir}/`).href;
  const code = `${src.replace(/from '\.\//g, `from '${engineUrl}`)}\nexport { ${names.join(', ')} };\n`;
  const tmp = mkdtempSync(join(tmpdir(), 'anycourse-bugs-'));
  const file = join(tmp, 'm.mjs');
  writeFileSync(file, code);
  const mod = await import(pathToFileURL(file).href);
  rmSync(tmp, { recursive: true, force: true });
  internalCache.set(key, mod);
  return mod;
}

/** A top-level `const name = …;` or `function name(…) {…}` from a source file, as text. */
export function statement(src, name) {
  const m = new RegExp(`^(?:const ${name} =|function ${name}\\()`, 'm').exec(src);
  if (!m) throw new Error(`test/bugs/harness.mjs: ${name} not found; update the extraction anchor`);
  const lines = src.slice(m.index).split('\n');
  if (/;\s*$/.test(lines[0])) return lines[0];
  const end = lines.findIndex((l, i) => i > 0 && /^\};?\s*$/.test(l));
  return lines.slice(0, end + 1).join('\n');
}

/** A copy of the site in a temp directory, with node_modules linked and the sample content. Never the repo. */
export function tempRepo({ withTests = false } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'anycourse-bugs-repo-'));
  for (const p of ['engine', 'scripts', 'styles.css', 'index.html', 'package.json', 'assets', ...(withTests ? ['test'] : [])]) {
    try {
      cpSync(join(ROOT, p), join(dir, p), { recursive: true });
    } catch {}
  }
  installSample(dir);
  try {
    symlinkSync(join(ROOT, 'node_modules'), join(dir, 'node_modules'), 'dir');
  } catch {}
  return {
    dir,
    url: pathToFileURL(`${dir}/`).href,
    write: (rel, text) => {
      mkdirSync(dirname(join(dir, rel)), { recursive: true });
      writeFileSync(join(dir, rel), text);
    },
    read: (rel) => readFileSync(join(dir, rel), 'utf8'),
    rm: (rel) => rmSync(join(dir, rel), { recursive: true, force: true }),
    node: (script, args = [], env = {}) => {
      const r = spawnSync(process.execPath, [join(dir, script), ...args], { cwd: dir, encoding: 'utf8', env: { ...process.env, ...env }, timeout: 60000, maxBuffer: 64 * 1024 * 1024 });
      return { code: r.status, out: `${r.stdout}${r.stderr}` };
    },
    dispose: () => rmSync(dir, { recursive: true, force: true }),
  };
}

/** The sample lesson (the fixture, loaded as if it sat in content/caching/lessons/), as plain data (a fresh copy each call). */
let sample;
export async function whyCache() {
  sample ??= (await evalModule(sampleFile('caching/lessons/why-cache.js'), `${pathToFileURL(ROOT).href}content/caching/lessons/why-cache.js`)).default;
  return structuredClone(sample);
}

/** A subject object as content/<id>/subject.js source (functions become `() => import(…)` page loaders). */
export function subjectSource(subject) {
  const { meta, modules, pages = [], kinds, facts, claims } = subject;
  const pageSrc = pages.map((p) => (p.builtin ? JSON.stringify(p) : `{ ...${JSON.stringify({ ...p, load: undefined })}, load: () => import(${JSON.stringify(p.loadPath)}) }`));
  return [
    `export const meta = ${JSON.stringify(meta)};`,
    `export const modules = ${JSON.stringify(modules, null, 2)};`,
    `export const pages = [${pageSrc.join(', ')}];`,
    kinds ? `export const kinds = ${JSON.stringify(kinds)};` : '',
    `export const facts = ${facts ? JSON.stringify(facts) : 'null'};`,
    claims ? `export const claims = ${JSON.stringify(claims)};` : '',
  ].join('\n');
}

/** A site object as content/site.js source: its meta, and an import of each subject's subject.js. */
export function siteSource(site) {
  const subjects = site.subjects ?? [];
  return [
    ...subjects.map((x, i) => `import * as s${i} from './${x.meta.id}/subject.js';`),
    `export const meta = ${JSON.stringify(site.meta)};`,
    `export const subjects = [${subjects.map((_, i) => `s${i}`).join(', ')}];`,
  ].join('\n');
}

/**
 * Replace a tempRepo()'s subjects with this site: content/site.js, each content/<id>/subject.js,
 * and the given lessons ({ "<subject>/<lesson>": lesson }). content/theme.css stays.
 */
export function writeSite(repo, site, lessons = {}) {
  for (const e of readdirSync(join(repo.dir, 'content'), { withFileTypes: true })) if (e.isDirectory()) repo.rm(`content/${e.name}`);
  repo.write('content/site.js', siteSource(site));
  for (const x of site.subjects ?? []) repo.write(`content/${x.meta.id}/subject.js`, subjectSource(x));
  for (const [key, L] of Object.entries(lessons)) repo.write(`content/${key.split('/')[0]}/lessons/${key.split('/')[1]}.js`, lessonSource(L));
}

/** A lesson object as a module that imports nothing (plain data). */
export const lessonSource = (L) => `export default ${JSON.stringify(L, null, 1)};\n`;

/** Lesson clone with a new id and title, and a recap callout that names `next` (or none). */
export async function lessonFor(entry, next, { nextCallout = true } = {}) {
  const L = await whyCache();
  L.id = entry.id;
  L.title = entry.title;
  const recap = L.steps[L.steps.length - 1];
  if (next && nextCallout) recap.callout = { kind: 'next', text: `Next up: <b>${escHtml(next.title)}</b>. One line of why.` };
  else delete recap.callout;
  return L;
}

export const escHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** fast-check settings for an open bug: find and shrink a counterexample, but bounded. */
export const OPEN = { numRuns: 200, interruptAfterTimeLimit: 4000 };
