// The site, built for production into dist/: one minified, content-hashed bundle for
// the app, one minified file per lesson (loaded on demand), one stylesheet,
// digest.json so search and the glossary fetch one small file instead of every
// lesson, and sw.js, the service worker that makes repeat visits instant and the
// site work offline (engine/sw.js, engine/offline.js). `npm run dev` needs none of
// this; the source tree works as it is.
//   node scripts/build.mjs [--out dist]

import { build, transform } from 'esbuild';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, relative, resolve } from 'node:path';
import { lessons, lessonUrl } from '../engine/outline.js';
import { digest } from '../engine/digest.js';

const root = new URL('..', import.meta.url).pathname;
const out = resolve(root, process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : 'dist');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const common = { bundle: true, minify: true, format: 'esm', target: 'es2022', logLevel: 'warning', absWorkingDir: root }; // metafile paths relative to root, from any cwd

// the app: main.js and everything it imports statically; pages become their own chunks
const app = await build({ ...common, entryPoints: [join(root, 'engine/main.js')], splitting: true, outdir: join(out, 'engine'), entryNames: '[name]-[hash]', chunkNames: '[name]-[hash]', metafile: true });
const main = Object.keys(app.metafile.outputs).find((f) => app.metafile.outputs[f].entryPoint === 'engine/main.js');

// lessons keep their names (the app finds them by id), each with kit.js inlined
const written = lessons.filter((l) => !l.planned);
await build({ ...common, entryPoints: written.map((l) => new URL(lessonUrl(l.id)).pathname), outdir: join(out, 'content/lessons') });

// styles: the engine's and the topic's, in one file
const css = await build({ ...common, stdin: { contents: '@import "./styles.css"; @import "./content/theme.css";', resolveDir: root, loader: 'css' }, outfile: join(out, 'styles.css'), entryNames: '[name]-[hash]', write: false, metafile: true });
const cssName = `styles-${Buffer.from(css.outputFiles[0].hash).toString('hex').slice(0, 8)}.css`;
writeFileSync(join(out, cssName), css.outputFiles[0].contents);

// search and glossary data
const digests = {};
for (const l of written) digests[l.id] = digest((await import(lessonUrl(l.id))).default);
writeFileSync(join(out, 'digest.json'), JSON.stringify(digests));

// When a newer build takes over a tab its worker served (engine/offline.js), the tab
// reloads into it. Inline and before the bundle: a tab still loading the old build when
// that happens may never get its bundle, so this cannot wait for it.
const RELOAD = `<script>(function (sw, had) { sw && sw.addEventListener('controllerchange', function () { had ? location.reload() : (had = true); }); })(navigator.serviceWorker, !!(navigator.serviceWorker && navigator.serviceWorker.controller));</script>`;

// the page: the hashed files, no dev-time preloads
let html = readFileSync(join(root, 'index.html'), 'utf8')
  .replace(/\s*<link rel="modulepreload"[^>]*>/g, '')
  .replace(/\s*<!-- Fetch the whole module graph[^>]*-->/, '')
  .replace(/<link rel="stylesheet" href="styles.css" \/>\s*<link rel="stylesheet" href="content\/theme.css" \/>/, `<link rel="stylesheet" href="${cssName}" />`)
  .replace('<script type="module" src="engine/main.js"></script>', `<meta name="anycourse:digest" content="digest.json" />\n    <meta name="anycourse:sw" content="sw.js" />\n    ${RELOAD}\n    <script type="module" src="engine/${basename(main)}"></script>`);
writeFileSync(join(out, 'index.html'), html);

for (const dir of ['assets', 'content/facts']) if (existsSync(join(root, dir))) cpSync(join(root, dir), join(out, dir), { recursive: true, filter: (f) => !f.endsWith('.gitkeep') });
writeFileSync(join(out, '.nojekyll'), ''); // GitHub Pages: serve files as they are

// the service worker: every file of this build with the sha-256 of its bytes, so it can
// tell this build's copy from another deploy's. It precaches the app shell, and the
// lessons too while they total under LESSON_BUDGET (the 35-lesson Kafka course: 690 KB,
// 230 KB gzipped); past that, a lesson is cached when it is first read or prefetched.
// content/facts is for `npm run facts`, not the app: cached only if something asks for it.
const LESSON_BUDGET = 2 * 1024 * 1024;
const files = readdirSync(out, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile() && !e.name.startsWith('.'))
  .map((e) => relative(out, join(e.parentPath, e.name)).split('\\').join('/'))
  .sort();
const bytes = (f) => readFileSync(join(out, f));
const lessonBytes = files.filter((f) => f.startsWith('content/lessons/')).reduce((s, f) => s + bytes(f).length, 0);
const later = (f) => f.startsWith('content/facts/') || (f.startsWith('content/lessons/') && lessonBytes > LESSON_BUDGET);
const pick = (keep) => Object.fromEntries(files.filter(keep).map((f) => [f, createHash('sha256').update(bytes(f)).digest('hex').slice(0, 16)]));
const precache = pick((f) => !later(f));
const lazy = pick(later);
const buildId = createHash('sha256').update(JSON.stringify([precache, lazy])).digest('hex').slice(0, 12);
const worker = await transform(readFileSync(join(root, 'engine/sw.js'), 'utf8'), { minify: true, target: 'es2022' });
writeFileSync(join(out, 'sw.js'), `const BUILD=${JSON.stringify(buildId)},PRECACHE=${JSON.stringify(precache)},LATER=${JSON.stringify(lazy)};\n${worker.code}`);

const size = (dir) => readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).reduce((s, e) => s + readFileSync(join(e.parentPath, e.name)).length, 0);
console.log(`dist/: ${written.length} lessons, ${Math.round(size(out) / 1024)} KB, app entry engine/${basename(main)}; sw.js build ${buildId} precaches ${Object.keys(precache).length} files${Object.keys(lazy).length ? `, ${Object.keys(lazy).length} on first use` : ''}`);
