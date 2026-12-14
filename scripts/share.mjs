// Pre-rendered entry pages, Open Graph / X card tags, JSON-LD structured data,
// and crawler files (sitemap.xml, robots.txt). Every subject, written lesson and
// page gets a real path in the build (dist/<subject>/index.html,
// dist/<subject>/<lesson-or-page>/index.html) with semantic HTML, metadata and
// structured data, and boots the interactive app directly at that URL without
// redirecting away. Banners: scripts/banners.mjs.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { meta, subjects, lessonUrl, nextLesson } from '../engine/outline.js';
import { LEVELS } from '../engine/pedagogy.js';
import { digest, text as plain } from '../engine/digest.js';
import { W, H, bannerFile } from './banners.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const site = meta.url ? meta.url.replace(/\/?$/, '/') : null;
const brand = `${meta.title}${meta.tagline ? `, ${meta.tagline}` : ''}`;
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Where a subject's banner is published: <subject>/banner.png beside its share page; the site's at banner.png. */
export const bannerPath = (s) => (s ? `${s.id}/banner.png` : 'banner.png');

/** Open Graph and X card tags for a link to `path` (relative to the site), with this subject's banner (or the site's). */
export function cardTags({ title, text, path, subject = null, dir = root, type = 'website', alt: customAlt = null }) {
  const tags = [
    ['og:type', type],
    ['og:site_name', brand],
    ['og:title', title],
    ['og:description', text],
    ['twitter:card', 'summary_large_image'],
  ];
  if (site) {
    tags.push(['og:url', site + path]);
    const own = !subject || existsSync(join(dir, bannerFile(subject)));
    if (existsSync(join(dir, bannerFile(own ? subject : null)))) {
      const shown = own ? subject : null;
      const alt = customAlt || (shown ? `${shown.title}: ${plain(shown.blurb)}` : `${meta.title}: ${plain(meta.hero?.title ?? meta.tagline)}`);
      tags.push(['og:image', site + bannerPath(shown)], ['og:image:width', W], ['og:image:height', H], ['og:image:alt', alt]);
    }
  }
  return tags.map(([k, v]) => `<meta ${k.startsWith('og:') ? 'property' : 'name'}="${k}" content="${esc(v)}" />`).join('\n    ');
}

/** The site's own tags, for index.html. */
export const siteTags = () => cardTags({ title: brand, text: plain(meta.hero?.text) || meta.title, path: '' });

/** Escape JSON-LD so `</script>` inside text cannot terminate the script tag. */
const jsonLdScript = (obj) => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;

const basedOn = (sources) =>
  (sources ?? []).map((src) => ({
    '@type': 'CreativeWork',
    name: src.title,
    ...(src.author ? { author: { '@type': 'Person', name: src.author } } : {}),
    ...(src.detail ? { description: src.detail } : {}),
    ...(src.url ? { url: src.url } : {}),
  }));

const breadcrumbs = (items) =>
  site
    ? {
        '@type': 'BreadcrumbList',
        itemListElement: items.map(([name, path], i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name,
          item: site + path,
        })),
      }
    : null;

function renderSourcesHtml(sources) {
  if (!sources?.length) return '';
  return `<section class="card ssr-card sources">
    <h2>Sources &amp; references</h2>
    <ul class="sources__list">${sources
      .map(
        (src) => `<li><strong>${src.url ? `<a href="${esc(src.url)}" rel="noopener noreferrer">${esc(src.title)}</a>` : esc(src.title)}</strong>${src.author ? ` by ${esc(src.author)}` : ''}${src.detail ? `<span class="sources__detail"> — ${esc(src.detail)}</span>` : ''}</li>`,
      )
      .join('')}</ul>
  </section>`;
}

const ssrHeader = (up, trail = []) => `<header class="topbar">
  <a class="brand" href="${up || './'}"><span class="brand__name">${esc(meta.title)}${meta.tagline ? `<span>, ${esc(meta.tagline)}</span>` : ''}</span></a>
  <a class="top-link" href="${up || './'}"><span>Subjects</span></a>
  ${trail.map(([label, href]) => `<a class="top-link" href="${esc(href)}"><span>${esc(label)}</span></a>`).join('')}
</header>`;

/** Pre-rendered semantic HTML for the home page (replaced when the interactive app boots). */
export function homeBody() {
  const hero = meta.hero ?? {};
  const written = subjects.reduce((n, s) => n + s.lessons.filter((l) => !l.planned).length, 0);
  return `${ssrHeader('')}
  <div class="body ssr-body">
    <main class="home">
      <section class="hero">
        <div class="eyebrow">${esc(hero.eyebrow ?? 'Interactive courses')}</div>
        <h1>${esc(hero.title ?? meta.title)}</h1>
        <p>${hero.text ?? ''} ${count(subjects.length, 'subject')}, ${count(written, 'lesson')}.</p>
      </section>
      <section class="subjects">${subjects
        .map(
          (s) => `<a class="card subject-card" href="${s.id}/">
          <header><div><h2>${esc(s.title)}</h2><p>${esc(s.blurb ?? '')}</p></div></header>
          <div class="subject-card__meta"><span>${LEVELS[s.level] ?? ''}</span><span>${count(s.modules.length, 'module')} · ${count(s.lessons.filter((l) => !l.planned).length, 'lesson')}</span></div>
        </a>`,
        )
        .join('')}</section>
    </main>
  </div>`;
}

function subjectBody(s, up) {
  const written = s.lessons.filter((l) => !l.planned);
  const first = written[0];
  return `${ssrHeader(up)}
  <div class="body ssr-body">
    <main class="home">
      <section class="hero">
        <div class="eyebrow"><a href="${up}">${esc(meta.title)}</a> · ${esc(LEVELS[s.level] ?? 'Subject')}</div>
        <h1>${esc(s.title)}</h1>
        <p>${esc(s.blurb ?? '')} ${count(s.modules.length, 'module')}, ${count(written.length, 'lesson')}.</p>
        ${first ? `<div class="hero__row"><a class="btn btn--main" href="${first.id}/"><span>Start with “${esc(first.title)}”</span></a></div>` : ''}
      </section>
      ${renderSourcesHtml(s.sources)}
      <section class="map">${s.modules
        .map(
          (m) => `<article class="card map__mod">
          <header><span class="map__num tone-${m.tone ?? 'slate'}">${m.num}</span><div><h2>${esc(m.title)}</h2><p>${esc(m.blurb ?? '')}</p></div></header>
          <ol>${m.lessons.map((l) => (l.planned ? `<li class="is-planned"><span>${esc(l.title)} (soon)</span></li>` : `<li><a href="${l.id}/"><span>${esc(l.title)}</span></a></li>`)).join('')}</ol>
        </article>`,
        )
        .join('')}</section>
      ${s.pages
        .filter((p) => p.card !== false)
        .map((p) => `<a class="card page-card" href="${p.id}/"><div><h2>${esc(p.title)}</h2><p>${esc(p.blurb ?? '')}</p></div></a>`)
        .join('')}
    </main>
  </div>`;
}

function lessonBody(s, entry, lesson, up) {
  const prev = s.lessons[s.lessons.indexOf(entry) - 1];
  const next = nextLesson(s, entry.id);
  const BLOCK = /^<(p|ul|ol|table|div|figure|pre|h\d)\b/i;
  return `${ssrHeader(up, [[s.title, `${up}${s.id}/`]])}
  <div class="body ssr-body">
    <main class="home ssr-lesson">
      <section class="hero">
        <div class="crumb"><a href="${up}">${esc(meta.title)}</a> <span>/</span> <a href="../">${esc(s.title)}</a> <span>/</span> ${entry.module.num} · ${esc(entry.module.title)}</div>
        <h1>${esc(lesson.title)}</h1>
        <p class="subtitle">${lesson.summary}</p>
        <div class="tags" style="margin-top:10px">
          <span class="tag">${lesson.minutes} min</span>
          <span class="tag">${esc(LEVELS[lesson.level] ?? lesson.level)}</span>
          <span class="tag">${lesson.steps.length} steps</span>
        </div>
      </section>
      <section class="card ssr-card goals">
        <div class="eyebrow">You’ll learn</div>
        <ul>${lesson.goals.map((g) => `<li><span>${g.text}</span></li>`).join('')}</ul>
      </section>
      ${lesson.steps
        .map(
          (st, i) => `<article class="card ssr-card ssr-step">
          <div class="eyebrow">Step ${i + 1} of ${lesson.steps.length} · ${esc(st.short)}</div>
          <h2>${st.title}</h2>
          <div class="guide__body">${st.body.map((b) => (BLOCK.test(b) ? b : `<p>${b}</p>`)).join('')}</div>
          ${st.callout ? `<div class="callout callout--${esc(st.callout.kind)}"><div><div class="callout__title">${esc(st.callout.kind)}</div><p>${st.callout.text}</p></div></div>` : ''}
        </article>`,
        )
        .join('')}
      ${
        lesson.quiz?.length
          ? `<section class="card ssr-card">
        <div class="eyebrow">Check yourself</div>
        ${lesson.quiz.map((q, n) => `<div class="ssr-quiz"><p><strong>Q${n + 1}.</strong> ${q.q}</p><ol>${q.options.map((o, k) => `<li>${'ABCD'[k]}. ${o}</li>`).join('')}</ol></div>`).join('')}
      </section>`
          : ''
      }
      <nav class="ssr-nav">
        ${prev && !prev.planned ? `<a class="btn btn--ghost" href="../${prev.id}/">← ${esc(prev.title)}</a>` : `<a class="btn btn--ghost" href="../">← ${esc(s.title)}</a>`}
        ${next && !next.planned ? `<a class="btn btn--main" href="../${next.id}/">${esc(next.title)} →</a>` : `<a class="btn btn--main" href="../">Back to ${esc(s.title)}</a>`}
      </nav>
      ${renderSourcesHtml(s.sources)}
    </main>
  </div>`;
}

/** Rewrite hash links produced by builtin/subject pages into crawlable relative links for static pre-rendering. */
function rewritePageLinks(html, subjectId, pageId) {
  return html.replace(new RegExp(`href="#/${subjectId}/([^"]+)"`, 'g'), (_, rest) => {
    const segs = rest.split('/').filter(Boolean);
    if (segs[0] === pageId && segs[1]) return `href="#${pageId}-${segs[1]}"`;
    if (segs.length >= 2 && /^\d+$/.test(segs[1])) return `href="../${segs[0]}/#${segs[1]}"`;
    return `href="../${segs[0]}/"`;
  });
}

async function pageBody(s, p, up) {
  const host = { innerHTML: '' };
  const ctx = {
    meta,
    subject: s,
    modules: s.modules,
    lessons: s.lessons,
    loadLesson: async (id) => {
      const entry = s.lessons.find((l) => l.id === id && !l.planned);
      return entry ? (await import(lessonUrl(s, id))).default : null;
    },
    loadDigests: async () =>
      Promise.all(s.lessons.map(async (l) => (l.planned ? null : digest((await import(lessonUrl(s, l.id))).default)))),
    fetch: async (rel) => {
      const target = join(root, rel);
      if (!existsSync(target)) return { ok: false, status: 404, json: async () => { throw new Error('404'); } };
      return { ok: true, status: 200, json: async () => JSON.parse(readFileSync(target, 'utf8')) };
    },
    esc,
    plain,
    icon: () => '',
  };
  try {
    const mod = await p.load();
    await mod.render(host, ctx);
  } catch {
    host.innerHTML = `<section class="hero"><div class="eyebrow"><a href="../">${esc(s.title)}</a></div><h1>${esc(p.title)}</h1><p>${esc(p.blurb ?? '')}</p></section>`;
  }
  return `${ssrHeader(up, [[s.title, `${up}${s.id}/`]])}
  <div class="body ssr-body">
    <main class="home">${rewritePageLinks(host.innerHTML, s.id, p.id)}${renderSourcesHtml(s.sources)}</main>
  </div>`;
}

export function homeJsonLd() {
  const graph = [
    {
      '@type': 'WebSite',
      name: brand,
      description: plain(meta.hero?.text) || meta.title,
      ...(site ? { url: site } : {}),
      hasPart: subjects.map((s) => ({
        '@type': 'Course',
        name: s.title,
        description: plain(s.blurb),
        ...(site ? { url: `${site}${s.id}/` } : {}),
        ...(s.sources?.length ? { isBasedOn: basedOn(s.sources) } : {}),
      })),
    },
  ];
  return jsonLdScript({ '@context': 'https://schema.org', '@graph': graph });
}

function subjectJsonLd(s) {
  const graph = [
    {
      '@type': 'Course',
      name: s.title,
      description: plain(s.blurb),
      ...(site ? { url: `${site}${s.id}/` } : {}),
      ...(s.level ? { educationalLevel: LEVELS[s.level] ?? s.level } : {}),
      ...(s.sources?.length ? { isBasedOn: basedOn(s.sources) } : {}),
      provider: { '@type': 'Organization', name: meta.title, ...(site ? { url: site } : {}) },
      hasPart: s.lessons
        .filter((l) => !l.planned)
        .map((l) => ({
          '@type': 'LearningResource',
          name: l.title,
          ...(site ? { url: `${site}${s.id}/${l.id}/` } : {}),
        })),
    },
  ];
  const bc = breadcrumbs([
    [meta.title, ''],
    [s.title, `${s.id}/`],
  ]);
  if (bc) graph.push(bc);
  return jsonLdScript({ '@context': 'https://schema.org', '@graph': graph });
}

function lessonJsonLd(s, entry, lesson) {
  const graph = [
    {
      '@type': 'LearningResource',
      name: lesson.title,
      description: plain(lesson.summary),
      learningResourceType: 'Interactive diagram lesson',
      ...(site ? { url: `${site}${s.id}/${entry.id}/` } : {}),
      ...(lesson.level ? { educationalLevel: LEVELS[lesson.level] ?? lesson.level } : {}),
      ...(lesson.minutes ? { timeRequired: `PT${lesson.minutes}M` } : {}),
      teaches: lesson.goals.map((g) => plain(g.text)),
      isPartOf: {
        '@type': 'Course',
        name: s.title,
        ...(site ? { url: `${site}${s.id}/` } : {}),
      },
      ...(s.sources?.length ? { isBasedOn: basedOn(s.sources) } : {}),
    },
  ];
  const bc = breadcrumbs([
    [meta.title, ''],
    [s.title, `${s.id}/`],
    [lesson.title, `${s.id}/${entry.id}/`],
  ]);
  if (bc) graph.push(bc);
  return jsonLdScript({ '@context': 'https://schema.org', '@graph': graph });
}

function pageJsonLd(s, p) {
  const graph = [
    {
      '@type': p.id === 'glossary' ? 'DefinedTermSet' : 'TechArticle',
      name: `${p.title} · ${s.title}`,
      description: plain(p.blurb),
      ...(site ? { url: `${site}${s.id}/${p.id}/` } : {}),
      isPartOf: { '@type': 'Course', name: s.title, ...(site ? { url: `${site}${s.id}/` } : {}) },
      ...(s.sources?.length ? { isBasedOn: basedOn(s.sources) } : {}),
    },
  ];
  const bc = breadcrumbs([
    [meta.title, ''],
    [s.title, `${s.id}/`],
    [p.title, `${s.id}/${p.id}/`],
  ]);
  if (bc) graph.push(bc);
  return jsonLdScript({ '@context': 'https://schema.org', '@graph': graph });
}

const DEFAULT_TEMPLATE = readFileSync(join(root, 'index.html'), 'utf8');

/** Build one HTML document from the site's shell template, keeping asset/meta paths relative to `up` (or `rootBase`). */
function buildHtml({ template = DEFAULT_TEMPLATE, title, text, path, route, subject = null, type = 'website', alt = null, jsonLd, bodyHtml, cssFile = 'styles.css', mainFile = 'engine/main.js', swFile = null, digestDir = null, manifestFile = null, headExtra = '', includePreloads = false, rootBase = null }) {
  const up = rootBase ?? '../'.repeat(path.split('/').filter(Boolean).length);
  const rootVal = rootBase ?? (up.replace(/\/$/, '') || '.');
  const tags = [
    site ? `<link rel="canonical" href="${esc(site + path)}" />` : '',
    cardTags({ title, text, path, subject, type, alt }),
    jsonLd ?? '',
  ]
    .filter(Boolean)
    .join('\n    ');

  let html = template;
  if (!includePreloads) {
    html = html.replace(/\s*<link rel="modulepreload"[^>]*>/g, '').replace(/\s*<!-- Fetch the whole module graph[^>]*-->/, '');
  } else {
    html = html.replace(/href="(engine|content)\//g, `href="${up}$1/`);
  }
  const metas = [
    `<meta name="anycourse:root" content="${esc(rootVal)}" />`,
    route ? `<meta name="anycourse:route" content="${esc(route)}" />` : '',
    digestDir ? `<meta name="anycourse:digest" content="${esc(up + digestDir)}" />` : '',
    swFile ? `<meta name="anycourse:sw" content="${esc(up + swFile)}" />` : '',
    manifestFile ? `<link rel="manifest" href="${esc(up + manifestFile)}" />` : '',
  ]
    .filter(Boolean)
    .join('\n    ');

  html = html
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)} · ${esc(brand)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*(" \/>)/, `$1${esc(text)}$2\n    ${tags}`)
    .replace('href="assets/icon.svg"', `href="${up}assets/icon.svg"`)
    .replace(
      /<link rel="stylesheet" href="styles\.css" \/>\s*<link rel="stylesheet" href="content\/theme\.css" \/>/,
      cssFile === 'styles.css' ? `<link rel="stylesheet" href="${up}styles.css" />\n    <link rel="stylesheet" href="${up}content/theme.css" />` : `<link rel="stylesheet" href="${up}${cssFile}" />`,
    )
    .replace('<script type="module" src="engine/main.js"></script>', `${metas}\n    ${headExtra ? `${headExtra}\n    ` : ''}<script type="module" src="${up}${mainFile}"></script>`)
    .replace('<div id="app" class="app"></div>', `<div id="app" class="app">${bodyHtml}</div>`);
  return html;
}

/** Every pre-rendered page of the site: [{ file: 'kafka/the-log/index.html', html }]. */
export async function sharePages(opts = {}) {
  const out = [];
  for (const s of subjects) {
    out.push({
      file: `${s.id}/index.html`,
      html: buildHtml({
        ...opts,
        title: s.title,
        text: plain(s.blurb),
        path: `${s.id}/`,
        route: s.id,
        subject: s,
        type: 'website',
        jsonLd: subjectJsonLd(s),
        bodyHtml: subjectBody(s, '../'),
      }),
    });
    for (const l of s.lessons.filter((x) => !x.planned)) {
      const lesson = (await import(lessonUrl(s, l.id))).default;
      out.push({
        file: `${s.id}/${l.id}/index.html`,
        html: buildHtml({
          ...opts,
          title: `${l.title} · ${s.title}`,
          text: plain(lesson.summary),
          path: `${s.id}/${l.id}/`,
          route: `${s.id}/${l.id}`,
          subject: s,
          type: 'article',
          alt: `${l.title} (${s.title}): ${plain(lesson.summary)}`,
          jsonLd: lessonJsonLd(s, l, lesson),
          bodyHtml: lessonBody(s, l, lesson, '../../'),
        }),
      });
    }
    for (const p of s.pages) {
      out.push({
        file: `${s.id}/${p.id}/index.html`,
        html: buildHtml({
          ...opts,
          title: `${p.title} · ${s.title}`,
          text: plain(p.blurb),
          path: `${s.id}/${p.id}/`,
          route: `${s.id}/${p.id}`,
          subject: s,
          type: 'article',
          alt: `${p.title} (${s.title}): ${plain(p.blurb)}`,
          jsonLd: pageJsonLd(s, p),
          bodyHtml: await pageBody(s, p, '../../'),
        }),
      });
    }
  }
  return out;
}

/** Generate sitemap.xml listing the home page, subjects, written lessons, and pages (empty string when meta.url is unset). */
export function sitemapXml() {
  if (!site) return '';
  const urls = [''];
  for (const s of subjects) {
    urls.push(`${s.id}/`);
    for (const l of s.lessons.filter((x) => !x.planned)) urls.push(`${s.id}/${l.id}/`);
    for (const p of s.pages) urls.push(`${s.id}/${p.id}/`);
  }
  const items = urls.map((u, i) => `  <url><loc>${esc(site + u)}</loc><priority>${i === 0 ? '1.0' : u.split('/').filter(Boolean).length === 1 ? '0.9' : '0.8'}</priority></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${items}\n</urlset>\n`;
}

/** Generate robots.txt pointing crawlers to sitemap.xml when meta.url is configured. */
export function robotsTxt() {
  return `User-agent: *\nAllow: /\n${site ? `Sitemap: ${site}sitemap.xml\n` : ''}`;
}

/** Dev server: the pre-rendered page or banner at this path of the source tree, or null. */
export async function shareFile(path) {
  const rel = path.replace(/^\//, '');
  if (rel === bannerPath(null)) return existsSync(join(root, bannerFile(null))) ? { type: 'image/png', file: join(root, bannerFile(null)) } : null;
  if (rel === 'robots.txt') return { type: 'text/plain; charset=utf-8', body: robotsTxt() };
  if (rel === 'sitemap.xml') {
    const xml = sitemapXml();
    return xml ? { type: 'application/xml; charset=utf-8', body: xml } : null;
  }
  const s = subjects.find((x) => rel === bannerPath(x));
  if (s) return existsSync(join(root, bannerFile(s))) ? { type: 'image/png', file: join(root, bannerFile(s)) } : null;
  const hit = (await sharePages({ includePreloads: true })).find((p) => p.file === `${rel.replace(/\/?$/, '/')}index.html`);
  if (hit) return { type: 'text/html; charset=utf-8', body: hit.html };
  const seg = rel.split('/').filter(Boolean);
  if (seg.length === 3 && !seg[2].includes('.')) {
    const parent = (await sharePages({ includePreloads: true, rootBase: '/' })).find((p) => p.file === `${seg[0]}/${seg[1]}/index.html`);
    if (parent) return { type: 'text/html; charset=utf-8', body: parent.html };
  }
  return null;
}
