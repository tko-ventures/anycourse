// Links for sharing (scripts/share.mjs, scripts/banners.mjs, the Share buttons in
// engine/main.js). Invariants:
//   SH1  a banner's facts survive in its PNG, and the PNG stays valid (every chunk's CRC)
//   SH2  banners --check passes for fresh banners, and names exactly the subject whose
//       facts changed, or whose banner is missing
//   SH3  the build writes a share page for every subject, written lesson and page, each
//       with absolute card tags and its subject's banner, published beside it; none of
//       them is in the service worker's cache
//   SH4  without meta.url, or a banner, the pages still work, with no picture
//   SH5  a share page opens its route, keeping what follows # (a lesson's step)
//   SH6  a Share button copies the link of the share page for where the reader is
// Runs on the sample site (test/fixtures), never the repo's content/ (B54).

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, symlinkSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { crc32, deflateSync } from 'node:zlib';
import { fc } from '../arb.mjs';
import { ROOT, tempRepo } from '../support.mjs';
import { withText, readPng, W, H } from '../../scripts/banners.mjs';
import { findBrowser, openBrowser } from '../../scripts/browser.mjs';

const URL_ = 'https://example.org/courses/';

/** A real, minimal PNG: w×h, 8-bit grey, all black. */
function png(w = 1, h = 1) {
  const chunk = (type, data) => {
    const c = Buffer.alloc(12 + data.length);
    c.writeUInt32BE(data.length, 0);
    c.write(type, 4, 'latin1');
    data.copy(c, 8);
    c.writeUInt32BE(crc32(c.subarray(4, 8 + data.length)), 8 + data.length);
    return c;
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth; colour type 0 (grey), the rest 0
  const raw = Buffer.alloc((w + 1) * h); // a filter byte per row, then pixels
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
/** Every chunk of a PNG: [type, crc ok]. */
function chunks(buf) {
  const out = [];
  for (let at = 8; at < buf.length; ) {
    const len = buf.readUInt32BE(at);
    out.push([buf.toString('latin1', at + 4, at + 8), buf.readUInt32BE(at + 8 + len) === crc32(buf.subarray(at + 4, at + 8 + len))]);
    at += 12 + len;
  }
  return out;
}

test('SH1: the facts ride in the PNG, which stays valid', () => {
  const base = png(3, 2);
  fc.assert(
    fc.property(fc.string({ unit: fc.integer({ min: 1, max: 255 }).map((c) => String.fromCharCode(c)) }), (text) => {
      const out = withText(base, text);
      assert.equal(readPng(out).text, text);
      assert.deepEqual([readPng(out).width, readPng(out).height], [3, 2]);
      const cs = chunks(out);
      assert.deepEqual(cs.map(([t]) => t), ['IHDR', 'tEXt', 'IDAT', 'IEND']);
      assert.ok(cs.every(([, ok]) => ok), 'every CRC matches');
    }),
    { numRuns: 200 },
  );
  assert.equal(readPng(base).text, null);
});

// ── a temp repo with the sample site, published at URL_, with banners drawn without a browser ──
let repo;
const setUrl = (r, url) => {
  const site = r.read('content/site.js');
  r.write('content/site.js', url ? site.replace("  tagline: 'step by step',", `  tagline: 'step by step',\n  url: '${url}',`) : site);
  assert.ok(!url || r.read('content/site.js').includes(url));
};
/** Fake banners: the right size and facts, black pixels (drawing needs a browser; this is about the plumbing). */
const fakeBanners = (r) => {
  const blank = join(r.dir, 'blank.png');
  writeFileSync(blank, png(W, H));
  r.write(
    'fake-banners.mjs',
    `import { readFileSync, writeFileSync } from 'node:fs';
import { subjects } from './engine/outline.js';
import { withText, factsText, bannerFile } from './scripts/banners.mjs';
for (const s of [null, ...subjects]) writeFileSync(bannerFile(s), withText(readFileSync('blank.png'), factsText(s)));`,
  );
  const r2 = r.node('fake-banners.mjs');
  assert.equal(r2.code, 0, r2.out);
};
const build = (r, out = 'dist') => {
  if (!existsSync(join(r.dir, 'node_modules'))) symlinkSync(join(ROOT, 'node_modules'), join(r.dir, 'node_modules'), 'dir');
  const b = r.node('scripts/build.mjs', ['--out', out]);
  assert.equal(b.code, 0, b.out);
  return join(r.dir, out);
};
const meta = (html, key) => new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`).exec(html)?.[1] ?? null;

before(() => {
  repo = tempRepo();
  setUrl(repo, URL_);
  fakeBanners(repo);
});
after(() => repo?.rm());

test('SH2: banners --check passes when fresh, and names the subject whose facts changed', () => {
  assert.equal(repo.node('scripts/banners.mjs', ['--check']).code, 0);
  const subject = repo.read('content/caching/subject.js');
  try {
    repo.write('content/caching/subject.js', subject.replace(/blurb: '[^']*'/, "blurb: 'Something else entirely.'"));
    const r = repo.node('scripts/banners.mjs', ['--check']);
    assert.equal(r.code, 1);
    assert.match(r.out, /content\/caching\/banner\.png: out of date/);
    assert.doesNotMatch(r.out, /content\/banner\.png/, 'the site banner does not show the blurb');
    assert.match(r.out, /npm run banners -- caching/);
  } finally {
    repo.write('content/caching/subject.js', subject);
  }
  const banner = readFileSync(join(repo.dir, 'content/banner.png'));
  try {
    writeFileSync(join(repo.dir, 'content/banner.png'), png(10, 10));
    assert.match(repo.node('scripts/banners.mjs', ['--check']).out, /content\/banner\.png: 10×10, not 1200×630/);
  } finally {
    writeFileSync(join(repo.dir, 'content/banner.png'), banner);
  }
});

test('SH3: a pre-rendered page per subject, lesson and page, with absolute tags, JSON-LD, sitemap/robots and the banner beside it; none cached by the worker', async () => {
  const dist = build(repo);
  const sw = readFileSync(join(dist, 'sw.js'), 'utf8');
  const want = { 'caching/index.html': 'caching', 'caching/why-cache/index.html': 'caching/why-cache', 'caching/glossary/index.html': 'caching/glossary' };
  const found = readdirSync(join(dist, 'caching'), { recursive: true }).filter((f) => f.endsWith('index.html')).map((f) => `caching/${f}`);
  assert.deepEqual(found.sort(), Object.keys(want).sort(), 'planned lessons get none');
  for (const [file, route] of Object.entries(want)) {
    const html = readFileSync(join(dist, file), 'utf8');
    const path = file.replace(/index\.html$/, '');
    assert.equal(meta(html, 'og:url'), URL_ + path, file);
    assert.equal(meta(html, 'og:image'), `${URL_}caching/banner.png`, file);
    assert.equal(meta(html, 'twitter:card'), 'summary_large_image');
    assert.ok(meta(html, 'og:title') && meta(html, 'og:description'), file);
    assert.equal(meta(html, 'anycourse:route'), route, `${file} declares route ${route}`);
    assert.ok(!html.includes('location.replace('), `${file} does not JS-redirect away`);
    assert.ok(html.includes('application/ld+json'), `${file} has JSON-LD`);
    assert.ok(!sw.includes(`"${file}"`), `${file} is not cached`);
  }
  assert.deepEqual(readPng(readFileSync(join(dist, 'caching/banner.png'))), readPng(readFileSync(join(repo.dir, 'content/caching/banner.png'))));
  const index = readFileSync(join(dist, 'index.html'), 'utf8');
  assert.equal(meta(index, 'og:image'), `${URL_}banner.png`);
  assert.equal(meta(index, 'og:url'), URL_);
  assert.ok(existsSync(join(dist, 'banner.png')));
  assert.ok(existsSync(join(dist, 'sitemap.xml')));
  assert.ok(existsSync(join(dist, 'robots.txt')));
  assert.match(readFileSync(join(dist, 'sitemap.xml'), 'utf8'), /caching\/why-cache\//);
  assert.match(readFileSync(join(dist, 'robots.txt'), 'utf8'), /Sitemap: https:\/\/example\.org\/courses\/sitemap\.xml/);
  assert.ok(!sw.includes('banner.png'), 'banners are not cached');
  assert.ok(!sw.includes('sitemap.xml') && !sw.includes('robots.txt'), 'crawler files are not cached');
});

test('SH4: without meta.url or a banner, pre-rendered pages still work, with no picture', () => {
  const r = tempRepo();
  try {
    let dist = build(r); // no url, no banners
    let html = readFileSync(join(dist, 'caching/index.html'), 'utf8');
    assert.equal(meta(html, 'og:image'), null);
    assert.equal(meta(html, 'og:url'), null);
    assert.ok(meta(html, 'og:title'));
    assert.equal(meta(html, 'anycourse:route'), 'caching');
    assert.ok(html.includes('Caching'));
    setUrl(r, URL_);
    dist = build(r); // a url, still no banners
    html = readFileSync(join(dist, 'caching/index.html'), 'utf8');
    assert.equal(meta(html, 'og:url'), `${URL_}caching/`);
    assert.equal(meta(html, 'og:image'), null);
    assert.equal(r.node('scripts/banners.mjs', ['--check']).code, 1);
  } finally {
    r.rm();
  }
});

const skip = findBrowser() ? false : 'no Chromium-based browser (set CHROME_BIN)';

test('SH5, SH6: a share page opens its route with the step; Share copies the link for where the reader is', { skip }, async () => {
  const dist = join(repo.dir, 'dist');
  if (!existsSync(join(dist, 'caching/why-cache/index.html'))) build(repo);
  const b = await openBrowser({ root: dist });
  try {
    const origin = new URL(b.base).origin;
    const land = async (url) => {
      await b.send('Page.navigate', { url });
      for (let t = 0; t < 100; t++) {
        const at = await b.eval('document.documentElement.dataset.ready ?? null').catch(() => null);
        if (at) return at;
        await new Promise((r) => setTimeout(r, 100));
      }
      return null;
    };
    assert.equal(await land(`${origin}/caching/`), '#/caching');
    assert.equal(await land(`${origin}/caching/why-cache/#4`), '#/caching/why-cache/4');
    assert.equal(await land(`${origin}/caching/why-cache/`), '#/caching/why-cache');
    assert.equal(await land(`${origin}/caching/glossary/`), '#/caching/glossary');
    // Clean-path SPA navigation keeps the browser on real paths and updates canonical + meta description
    await b.eval(`document.querySelector('#tree .mod__lessons a')?.click()`);
    for (let t = 0; t < 50; t++) {
      if ((await b.eval('location.pathname')) === '/caching/why-cache/') break;
      await new Promise((r) => setTimeout(r, 40));
    }
    assert.equal(await b.eval('location.pathname'), '/caching/why-cache/');
    assert.equal(await b.eval('document.querySelector("link[rel=canonical]")?.href'), `${URL_}caching/why-cache/`);

    await b.send('Browser.grantPermissions', { origin, permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] });
    await b.send('Emulation.setFocusEmulationEnabled', { enabled: true }); // the clipboard wants a focused page
    const copied = async (hash) => {
      await b.goto(hash, { reload: true });
      await b.eval(`document.querySelector('${hash.split('/').length > 3 ? '#head' : '#home-view'} [data-share]').click()`);
      await b.eval(`new Promise((ok) => { const t = setInterval(() => document.querySelector('.is-copied') && (clearInterval(t), ok()), 20); })`);
      return b.eval('navigator.clipboard.readText()');
    };
    assert.equal(await copied('#/caching/why-cache/3'), `${origin}/caching/why-cache/#3`);
    assert.equal(await copied('#/caching/why-cache/1'), `${origin}/caching/why-cache/`);
    assert.equal(await copied('#/caching'), `${origin}/caching/`);
    assert.equal(await copied('#/'), `${origin}/`);
    assert.deepEqual(b.errors, []);
  } finally {
    await b.close();
  }
});

test('SH7: subject sources render on the map and in pre-rendered JSON-LD isBasedOn', () => {
  const r = tempRepo();
  try {
    setUrl(r, URL_);
    const sub = r.read('content/caching/subject.js');
    r.write(
      'content/caching/subject.js',
      sub.replace(
        "blurb: '",
        "sources: [{ title: 'Primary Reference Book', author: 'A. Author', detail: '2003 edition', url: 'https://example.org/book' }],\n  blurb: '",
      ),
    );
    const dist = build(r);
    const html = readFileSync(join(dist, 'caching/index.html'), 'utf8');
    assert.match(html, /Primary Reference Book/);
    assert.match(html, /isBasedOn/);
    assert.match(html, /https:\/\/example\.org\/book/);
    const fallback = readFileSync(join(dist, '404.html'), 'utf8');
    assert.match(fallback, /<meta name="anycourse:root" content="\/courses\/"/);
  } finally {
    r.rm();
  }
});
