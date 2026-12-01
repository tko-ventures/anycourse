// The site, built for production into dist/: one minified, content-hashed bundle for
// the app, one minified file per lesson (loaded on demand), one stylesheet, and
// digest.json so search and the glossary fetch one small file instead of every
// lesson. `npm run dev` needs none of this; the source tree works as it is.
//   node scripts/build.mjs [--out dist]

import { build } from 'esbuild';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { lessons, lessonUrl } from '../engine/outline.js';
import { digest } from '../engine/digest.js';

const root = new URL('..', import.meta.url).pathname;
const out = join(root, process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : 'dist');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const common = { bundle: true, minify: true, format: 'esm', target: 'es2022', logLevel: 'warning' };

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

// the page: the hashed files, no dev-time preloads
const rel = (f) => f.slice(f.indexOf('dist/') + 5).replace(/^[^/]*\/(?=engine)/, '');
let html = readFileSync(join(root, 'index.html'), 'utf8')
  .replace(/\s*<link rel="modulepreload"[^>]*>/g, '')
  .replace(/\s*<!-- Fetch the whole module graph[^>]*-->/, '')
  .replace(/<link rel="stylesheet" href="styles.css" \/>\s*<link rel="stylesheet" href="content\/theme.css" \/>/, `<link rel="stylesheet" href="${cssName}" />`)
  .replace('<script type="module" src="engine/main.js"></script>', `<meta name="anycourse:digest" content="digest.json" />\n    <script type="module" src="engine/${basename(main)}"></script>`);
writeFileSync(join(out, 'index.html'), html);

for (const dir of ['assets', 'content/facts']) if (existsSync(join(root, dir))) cpSync(join(root, dir), join(out, dir), { recursive: true, filter: (f) => !f.endsWith('.gitkeep') });
writeFileSync(join(out, '.nojekyll'), ''); // GitHub Pages: serve files as they are

const size = (dir) => readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).reduce((s, e) => s + readFileSync(join(e.parentPath, e.name)).length, 0);
console.log(`dist/: ${written.length} lessons, ${Math.round(size(out) / 1024)} KB, app entry engine/${basename(main)}`);
