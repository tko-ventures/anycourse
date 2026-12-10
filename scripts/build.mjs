// The site, built for production into dist/: one minified, content-hashed bundle for
// the app (every subject's outline included), one minified file per lesson (loaded on
// demand, at content/<subject>/lessons/<id>.js as in the source), one stylesheet,
// digest/<subject>.json so search and each glossary fetch one small file per subject
// instead of every lesson, and sw.js, the service worker that makes repeat visits instant and the
// site work offline (engine/sw.js, engine/offline.js), and a page per subject, lesson and
// page for sharing on social media (scripts/share.mjs). `npm run dev` needs none of
// this; the source tree works as it is.
//   node scripts/build.mjs [--out dist]

import { build, transform } from 'esbuild';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, relative, resolve } from 'node:path';
import { subjects, lessons, lessonUrl } from '../engine/outline.js';
import { digest } from '../engine/digest.js';
import { sharePages, siteTags, bannerPath } from './share.mjs';
import { bannerFile } from './banners.mjs';

const root = new URL('..', import.meta.url).pathname;
const out = resolve(root, process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : 'dist');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const common = { bundle: true, minify: true, format: 'esm', target: 'es2022', logLevel: 'warning', absWorkingDir: root }; // metafile paths relative to root, from any cwd

// the app: main.js and everything it imports statically; pages become their own chunks
const app = await build({ ...common, entryPoints: [join(root, 'engine/main.js')], splitting: true, outdir: join(out, 'engine'), entryNames: '[name]-[hash]', chunkNames: '[name]-[hash]', metafile: true });
const main = Object.keys(app.metafile.outputs).find((f) => app.metafile.outputs[f].entryPoint === 'engine/main.js');

// lessons keep their paths (the app finds them by subject and id), each with kit.js inlined
const written = lessons.filter((l) => !l.planned);
if (written.length) await build({ ...common, entryPoints: written.map((l) => new URL(lessonUrl(l.subject, l.id)).pathname), outbase: join(root, 'content'), outdir: join(out, 'content') });

// styles: the engine's and the site's, in one file
const css = await build({ ...common, stdin: { contents: '@import "./styles.css"; @import "./content/theme.css";', resolveDir: root, loader: 'css' }, outfile: join(out, 'styles.css'), entryNames: '[name]-[hash]', write: false, metafile: true });
const cssName = `styles-${Buffer.from(css.outputFiles[0].hash).toString('hex').slice(0, 8)}.css`;
writeFileSync(join(out, cssName), css.outputFiles[0].contents);

// search and glossary data: one file per subject, { <lesson id>: digest }
mkdirSync(join(out, 'digest'), { recursive: true });
for (const s of subjects) {
  const digests = {};
  for (const l of s.lessons) if (!l.planned) digests[l.id] = digest((await import(lessonUrl(s, l.id))).default);
  writeFileSync(join(out, 'digest', `${s.id}.json`), JSON.stringify(digests));
}

// When a newer build takes over a tab its worker served (engine/offline.js), the tab
// reloads into it. Inline and before the bundle: a tab still loading the old build when
// that happens may never get its bundle, so this cannot wait for it.
const RELOAD = `<script>(function (sw, had) { sw && sw.addEventListener('controllerchange', function () { had ? location.reload() : (had = true); }); })(navigator.serviceWorker, !!(navigator.serviceWorker && navigator.serviceWorker.controller));</script>`;

// Vercel Web Analytics, only in builds Vercel runs (it sets VERCEL=1; local builds and
// `npm run check` load nothing). Auto-tracking is off because it sees paths, and every
// route here lives after `#`: this sends a page view per route instead, `#/kafka/the-log/3`
// as /kafka/the-log (route /[subject]/[slug]), so stepping through a lesson counts once.
// Inline and before the bundle, so the first view is queued even if the app fails to load.
const ANALYTICS = process.env.VERCEL
  ? `<script>(function (va) {
      window.va = va;
      var last;
      function view() {
        var seg = location.hash.slice(1).split('/').filter(Boolean).slice(0, 2);
        var path = '/' + seg.join('/');
        if (path === last) return;
        last = path;
        va('pageview', { route: ['/', '/[subject]', '/[subject]/[slug]'][seg.length], path: path });
      }
      view();
      addEventListener('hashchange', view);
    })(window.va || function () { (window.vaq = window.vaq || []).push(arguments); });</script>
    <script defer src="/_vercel/insights/script.js" data-disable-auto-track="1"></script>`
  : '';

// the page: the hashed files, no dev-time preloads
let html = readFileSync(join(root, 'index.html'), 'utf8')
  .replace(/\s*<link rel="modulepreload"[^>]*>/g, '')
  .replace(/\s*<!-- Fetch the whole module graph[^>]*-->/, '')
  .replace(/<link rel="stylesheet" href="styles.css" \/>\s*<link rel="stylesheet" href="content\/theme.css" \/>/, `<link rel="stylesheet" href="${cssName}" />`)
  .replace('<script type="module" src="engine/main.js"></script>', `<meta name="anycourse:digest" content="digest/" />\n    <meta name="anycourse:sw" content="sw.js" />\n    ${RELOAD}\n    ${ANALYTICS ? `${ANALYTICS}\n    ` : ''}<script type="module" src="engine/${basename(main)}"></script>`);
writeFileSync(join(out, 'index.html'), html.replace(/(<meta name="description"[^>]*>)/, `$1\n    ${siteTags()}`));

// links for sharing (scripts/share.mjs): a page per subject, lesson and page at a real
// path, with its own card tags and banner, that sends the reader on to the app
const shared = new Set();
for (const { file, html: page } of await sharePages()) {
  mkdirSync(join(out, file, '..'), { recursive: true });
  writeFileSync(join(out, file), page);
  shared.add(file);
}
for (const s of [null, ...subjects]) if (existsSync(join(root, bannerFile(s)))) cpSync(join(root, bannerFile(s)), join(out, bannerPath(s))), shared.add(bannerPath(s));

for (const dir of ['assets', ...subjects.map((s) => `content/${s.id}/facts`)]) if (existsSync(join(root, dir))) cpSync(join(root, dir), join(out, dir), { recursive: true, filter: (f) => !f.endsWith('.gitkeep') });
writeFileSync(join(out, '.nojekyll'), ''); // GitHub Pages: serve files as they are

// the service worker: every file of this build with the sha-256 of its bytes, so it can
// tell this build's copy from another deploy's. It precaches the app shell, and the
// lessons too while they total under LESSON_BUDGET (the 35-lesson Kafka course: 690 KB,
// 230 KB gzipped); past that, a lesson is cached when it is first read or prefetched.
// content/<subject>/facts is for `npm run facts`, not the app: cached only if something asks for it.
const LESSON_BUDGET = 2 * 1024 * 1024;
const files = readdirSync(out, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile() && !e.name.startsWith('.'))
  .map((e) => relative(out, join(e.parentPath, e.name)).split('\\').join('/'))
  .filter((f) => !shared.has(f)) // for social sites and first visits: the app never asks for them
  .sort();
const bytes = (f) => readFileSync(join(out, f));
const isLesson = (f) => /^content\/[^/]+\/lessons\//.test(f);
const lessonBytes = files.filter(isLesson).reduce((s, f) => s + bytes(f).length, 0);
const later = (f) => /^content\/[^/]+\/facts\//.test(f) || (isLesson(f) && lessonBytes > LESSON_BUDGET);
const pick = (keep) => Object.fromEntries(files.filter(keep).map((f) => [f, createHash('sha256').update(bytes(f)).digest('hex').slice(0, 16)]));
const precache = pick((f) => !later(f));
const lazy = pick(later);
const buildId = createHash('sha256').update(JSON.stringify([precache, lazy])).digest('hex').slice(0, 12);
const worker = await transform(readFileSync(join(root, 'engine/sw.js'), 'utf8'), { minify: true, target: 'es2022' });
writeFileSync(join(out, 'sw.js'), `const BUILD=${JSON.stringify(buildId)},PRECACHE=${JSON.stringify(precache)},LATER=${JSON.stringify(lazy)};\n${worker.code}`);

const size = (dir) => readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).reduce((s, e) => s + readFileSync(join(e.parentPath, e.name)).length, 0);
console.log(`dist/: ${subjects.length} subject${subjects.length === 1 ? '' : 's'}, ${written.length} lessons, ${Math.round(size(out) / 1024)} KB, app entry engine/${basename(main)}; sw.js build ${buildId} precaches ${Object.keys(precache).length} files${Object.keys(lazy).length ? `, ${Object.keys(lazy).length} on first use` : ''}`);
