// The pictures a link to the site shows on social media: 1200×630 PNGs, drawn from
// scripts/banner.html in a headless browser. content/banner.png is the site's;
// content/<subject>/banner.png is each subject's (its lessons and pages share it).
// They are committed, so the build needs no browser. Each PNG records the facts it
// shows (title, blurb, counts…); --check fails when one is missing or shows facts that
// are no longer true, e.g. after a lesson was added. A change of look alone does not.
//   node scripts/banners.mjs                 draw every banner
//   node scripts/banners.mjs kafka site      draw these ("site" is the site's)
//   node scripts/banners.mjs --check         is every banner there and up to date?
//   node scripts/banners.mjs --light         the light theme (dark by default)

import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { meta, subjects, findSubject } from '../engine/outline.js';
import { LEVELS } from '../engine/pedagogy.js';

const root = fileURLToPath(new URL('..', import.meta.url));
export const W = 1200;
export const H = 630;

/** Where a banner lives, relative to the repo (and, in dist/, where the build puts it). */
export const bannerFile = (s) => (s ? `content/${s.id}/banner.png` : 'content/banner.png');

const written = (list) => list.filter((l) => !l.planned).length;
/** The facts a banner shows: when any of them changes, the banner is out of date. */
export function bannerFacts(s) {
  const site = { title: meta.title, tagline: meta.tagline ?? '', url: meta.url ?? '' };
  if (!s) return { ...site, hero: meta.hero?.title ?? '', text: meta.hero?.text ?? '', subjects: subjects.map((x) => x.title), lessons: written(subjects.flatMap((x) => x.lessons)) };
  return { ...site, subject: s.id, name: s.title, blurb: s.blurb ?? '', level: LEVELS[s.level] ?? '', modules: s.modules.length, lessons: written(s.lessons), logo: !!s.logo, banner: s.banner ?? null };
}

// ── PNG text chunks: the facts ride inside the picture ─────────────────────────
const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const KEY = 'anycourse';

/** The PNG with a tEXt chunk "anycourse" holding text, right after the header. */
export function withText(png, text) {
  const data = Buffer.concat([Buffer.from(`${KEY}\0`, 'latin1'), Buffer.from(text, 'latin1')]);
  const chunk = Buffer.alloc(12 + data.length);
  chunk.writeUInt32BE(data.length, 0);
  chunk.write('tEXt', 4, 'latin1');
  data.copy(chunk, 8);
  chunk.writeUInt32BE(crc32(chunk.subarray(4, 8 + data.length)), 8 + data.length);
  const ihdrEnd = 8 + 12 + png.readUInt32BE(8); // signature, then IHDR
  return Buffer.concat([png.subarray(0, ihdrEnd), chunk, png.subarray(ihdrEnd)]);
}

/** The "anycourse" tEXt of a PNG, and its size; null text if it has none. */
export function readPng(png) {
  let text = null;
  for (let at = 8; at < png.length; ) {
    const len = png.readUInt32BE(at);
    const type = png.toString('latin1', at + 4, at + 8);
    if (type === 'tEXt') {
      const body = png.toString('latin1', at + 8, at + 8 + len);
      if (body.startsWith(`${KEY}\0`)) text = body.slice(KEY.length + 1);
    }
    at += 12 + len;
  }
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20), text };
}

/** A banner's facts as its PNG records them: JSON, with non-Latin-1 characters escaped to fit a tEXt chunk. */
export const factsText = (s) => JSON.stringify(bannerFacts(s)).replace(/[^\x00-\xff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);

/** What is wrong with a banner: null when it is there and shows today's facts. */
export function bannerProblem(s, dir = root) {
  const file = join(dir, bannerFile(s));
  if (!existsSync(file)) return 'missing';
  const { width, height, text } = readPng(readFileSync(file));
  if (width !== W || height !== H) return `${width}×${height}, not ${W}×${H}`;
  if (text !== factsText(s)) return 'out of date (what it shows has changed)';
  return null;
}

// run, not imported (the real path: a temp dir under /var on macOS is /private/var)
async function main() {
  const args = process.argv.slice(2);
  const names = args.filter((a) => !a.startsWith('--'));
  const targets = names.length ? names.map((n) => (n === 'site' ? null : (findSubject(n) ?? (console.error(`no subject "${n}"`), process.exit(1))))) : [null, ...subjects];
  const label = (s) => (s ? s.id : 'site');

  if (args.includes('--check')) {
    const bad = targets.map((s) => [s, bannerProblem(s)]).filter(([, p]) => p);
    for (const [s, p] of bad) console.log(`✗ ${bannerFile(s)}: ${p}`);
    console.log(bad.length ? `${bad.length} banner${bad.length === 1 ? '' : 's'} to redraw: npm run banners${bad.length < targets.length ? ` -- ${bad.map(([s]) => label(s)).join(' ')}` : ''}` : `✓ ${targets.length} banners up to date`);
    process.exit(bad.length ? 1 : 0);
  }

  const { openBrowser } = await import('./browser.mjs');
  const theme = args.includes('--light') ? 'light' : 'dark';
  const b = await openBrowser({ width: W, height: H, root, path: '/scripts/banner.html' });
  for (const s of targets) {
    b.errors.length = 0;
    const ready = new Promise((ok) => {
      const off = b.on((m) => m.method === 'Page.loadEventFired' && (off(), ok()));
    });
    await b.send('Page.navigate', { url: `${b.base.replace(/\?.*/, '')}?theme=${theme}${s ? `&subject=${s.id}` : ''}` });
    await ready;
    let drawn = false;
    for (let t = 0; t < 100 && !drawn && !b.errors.length; t++) {
      drawn = await b.eval(`document.documentElement.dataset.ready === 'banner'`);
      if (!drawn) await new Promise((r) => setTimeout(r, 100));
    }
    if (!drawn) {
      console.error(`✗ ${label(s)}: ${b.errors.join(' | ') || 'not drawn within 10 s'}`);
      process.exitCode = 1;
      continue;
    }
    const { data } = await b.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: W, height: H, scale: 1 } });
    const png = withText(Buffer.from(data, 'base64'), factsText(s));
    writeFileSync(join(root, bannerFile(s)), png);
    console.log(`✓ ${bannerFile(s)} (${Math.round(png.length / 1024)} KB)`);
  }
  await b.close();
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main();
