// The site, built for production into dist/: one minified, content-hashed bundle for
// the app (every subject's outline included), one minified file per lesson (loaded on
// demand, at content/<subject>/lessons/<id>.js as in the source), one stylesheet,
// digest/<subject>.json so search and each glossary fetch one small file per subject
// instead of every lesson, sw.js (service worker for offline & instant repeat visits),
// pre-rendered HTML pages per subject/lesson/page with JSON-LD & social cards
// (scripts/share.mjs), and sitemap.xml + robots.txt + manifest.webmanifest.
//   node scripts/build.mjs [--out dist]

import { build, transform } from 'esbuild';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, relative, resolve } from 'node:path';
import { meta, subjects, lessons, lessonUrl } from '../engine/outline.js';
import { digest } from '../engine/digest.js';
import { sharePages, siteTags, bannerPath, homeBody, homeJsonLd, sitemapXml, robotsTxt } from './share.mjs';
import { bannerFile } from './banners.mjs';

const root = new URL('..', import.meta.url).pathname;
const out = resolve(root, process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : 'dist');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const common = { bundle: true, minify: true, format: 'esm', target: 'es2022', logLevel: 'warning', absWorkingDir: root };

// the app: main.js and everything it imports statically; pages become their own chunks
const app = await build({ ...common, entryPoints: [join(root, 'engine/main.js')], splitting: true, outdir: join(out, 'engine'), entryNames: '[name]-[hash]', chunkNames: '[name]-[hash]', metafile: true });
const main = Object.keys(app.metafile.outputs).find((f) => app.metafile.outputs[f].entryPoint === 'engine/main.js');
const mainFile = `engine/${basename(main)}`;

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

// web app manifest (precached by sw.js)
const manifest = {
  name: `${meta.title}${meta.tagline ? `, ${meta.tagline}` : ''}`,
  short_name: meta.title,
  description: meta.hero?.text ? String(meta.hero.text).replace(/<[^>]*>/g, '') : meta.title,
  start_url: './',
  display: 'standalone',
  background_color: '#eceef2',
  theme_color: '#eceef2',
  icons: [{ src: 'assets/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
};
writeFileSync(join(out, 'manifest.webmanifest'), JSON.stringify(manifest, null, 2));

// When a newer build takes over a tab its worker served (engine/offline.js), the tab
// reloads into it. Inline and before the bundle: a tab still loading the old build when
// that happens may never get its bundle, so this cannot wait for it.
const RELOAD = `<script>(function (sw, had) { sw && sw.addEventListener('controllerchange', function () { had ? location.reload() : (had = true); }); })(navigator.serviceWorker, !!(navigator.serviceWorker && navigator.serviceWorker.controller));</script>`;

// Vercel Web Analytics, only in builds Vercel runs (it sets VERCEL=1). Auto-tracking is off
// so stepping through a lesson counts once per lesson (/<subject>/<slug>), whether via clean
// paths or legacy #/ routes.
const ANALYTICS = process.env.VERCEL
  ? `<script>(function (va) {
      window.va = va;
      var last;
      function view() {
        var root = document.querySelector('meta[name="anycourse:root"]')?.content || '.';
        var base = new URL(root.replace(/\\/?$/, '/'), location.href).pathname;
        var rel = location.hash.startsWith('#/')
          ? location.hash.slice(2)
          : location.pathname.startsWith(base)
            ? location.pathname.slice(base.length)
            : location.pathname;
        var seg = rel.split('/').filter(Boolean).slice(0, 2);
        var path = '/' + seg.join('/');
        if (path === last) return;
        last = path;
        va('pageview', { route: ['/', '/[subject]', '/[subject]/[slug]'][seg.length], path: path });
      }
      view();
      addEventListener('hashchange', view);
      addEventListener('popstate', view);
      addEventListener('anycourse:navigate', view);
    })(window.va || function () { (window.vaq = window.vaq || []).push(arguments); });</script>
    <script defer src="/_vercel/insights/script.js" data-disable-auto-track="1"></script>`
  : '';

const headExtra = ANALYTICS ? `${RELOAD}\n    ${ANALYTICS}` : RELOAD;
const site = meta.url ? meta.url.replace(/\/?$/, '/') : null;
const rawTemplate = readFileSync(join(root, 'index.html'), 'utf8');

// the root page: hashed assets, pre-rendered home HTML, canonical + JSON-LD + social tags
const homeMeta = [
  site ? `<link rel="canonical" href="${site}" />` : '',
  siteTags(),
  homeJsonLd(),
]
  .filter(Boolean)
  .join('\n    ');

const rootHtml = rawTemplate
  .replace(/\s*<link rel="modulepreload"[^>]*>/g, '')
  .replace(/\s*<!-- Fetch the whole module graph[^>]*-->/, '')
  .replace(/(<meta name="description"[^>]*>)/, `$1\n    ${homeMeta}`)
  .replace(/<link rel="stylesheet" href="styles\.css" \/>\s*<link rel="stylesheet" href="content\/theme\.css" \/>/, `<link rel="stylesheet" href="${cssName}" />`)
  .replace(
    '<script type="module" src="engine/main.js"></script>',
    `<meta name="anycourse:root" content="." />\n    <meta name="anycourse:digest" content="digest/" />\n    <meta name="anycourse:sw" content="sw.js" />\n    <link rel="manifest" href="manifest.webmanifest" />\n    ${headExtra}\n    <script type="module" src="${mainFile}"></script>`,
  )
  .replace('<div id="app" class="app"></div>', `<div id="app" class="app">${homeBody()}</div>`);
writeFileSync(join(out, 'index.html'), rootHtml);

// SPA fallback for direct step/anchor URLs (e.g. /databases/nosql-models/1/) and 404s
const base = site ? new URL(site).pathname : '/';
const fallbackHtml = rawTemplate
  .replace(/\s*<link rel="modulepreload"[^>]*>/g, '')
  .replace(/\s*<!-- Fetch the whole module graph[^>]*-->/, '')
  .replace(/(<meta name="description"[^>]*>)/, `$1\n    ${site ? `<link rel="canonical" href="${site}" />\n    ` : ''}${siteTags()}`)
  .replace('href="assets/icon.svg"', `href="${base}assets/icon.svg"`)
  .replace(/<link rel="stylesheet" href="styles\.css" \/>\s*<link rel="stylesheet" href="content\/theme\.css" \/>/, `<link rel="stylesheet" href="${base}${cssName}" />`)
  .replace(
    '<script type="module" src="engine/main.js"></script>',
    `<meta name="anycourse:root" content="${base}" />\n    <meta name="anycourse:digest" content="${base}digest/" />\n    <meta name="anycourse:sw" content="${base}sw.js" />\n    <link rel="manifest" href="${base}manifest.webmanifest" />\n    ${headExtra}\n    <script type="module" src="${base}${mainFile}"></script>`,
  )
  .replace('<div id="app" class="app"></div>', `<div id="app" class="app">${homeBody()}</div>`);
writeFileSync(join(out, '404.html'), fallbackHtml);

// pre-rendered pages per subject, written lesson and page (real paths for search engines & social cards)
const shared = new Set();
const pages = await sharePages({
  template: rawTemplate,
  cssFile: cssName,
  mainFile,
  digestDir: 'digest/',
  swFile: 'sw.js',
  manifestFile: 'manifest.webmanifest',
  headExtra,
});
for (const { file, html: page } of pages) {
  mkdirSync(join(out, file, '..'), { recursive: true });
  writeFileSync(join(out, file), page);
  shared.add(file);
}
for (const s of [null, ...subjects]) if (existsSync(join(root, bannerFile(s)))) cpSync(join(root, bannerFile(s)), join(out, bannerPath(s))), shared.add(bannerPath(s));

// crawler metadata (not precached by sw.js)
writeFileSync(join(out, 'robots.txt'), robotsTxt());
shared.add('robots.txt');
const sm = sitemapXml();
if (sm) {
  writeFileSync(join(out, 'sitemap.xml'), sm);
  shared.add('sitemap.xml');
}

for (const dir of ['assets', ...subjects.map((s) => `content/${s.id}/facts`)]) if (existsSync(join(root, dir))) cpSync(join(root, dir), join(out, dir), { recursive: true, filter: (f) => !f.endsWith('.gitkeep') });
writeFileSync(join(out, '.nojekyll'), ''); // GitHub Pages: serve files as they are

// the service worker: every file of this build with the sha-256 of its bytes
const LESSON_BUDGET = 2 * 1024 * 1024;
const files = readdirSync(out, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile() && !e.name.startsWith('.'))
  .map((e) => relative(out, join(e.parentPath, e.name)).split('\\').join('/'))
  .filter((f) => !shared.has(f))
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
console.log(`dist/: ${subjects.length} subject${subjects.length === 1 ? '' : 's'}, ${written.length} lessons, ${Math.round(size(out) / 1024)} KB, app entry ${mainFile}; sw.js build ${buildId} precaches ${Object.keys(precache).length} files${Object.keys(lazy).length ? `, ${Object.keys(lazy).length} on first use` : ''}`);
