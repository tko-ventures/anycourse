// Links made for sharing. The app's addresses live in the hash (#/kafka/the-log/3),
// which social sites never see: they fetch the page without it, so every link would
// show the same card. So the build writes one small page per subject, lesson and page,
// at a real path, each with its own title, description and banner (Open Graph and X
// card tags), that sends a reader on to the app:
//   <site>/kafka/                   → #/kafka               the subject's banner
//   <site>/kafka/the-log/#3         → #/kafka/the-log/3     its lesson, at step 3
//   <site>/kafka/cheatsheet/#acks   → #/kafka/cheatsheet/acks
// and adds the site's own tags to index.html. Banners: scripts/banners.mjs. Absolute
// links need meta.url in content/site.js; without it the pages still work, with no picture.

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { meta, subjects, lessonUrl } from '../engine/outline.js';
import { W, H, bannerFile } from './banners.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const plain = (s) => String(s ?? '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
const site = meta.url ? meta.url.replace(/\/?$/, '/') : null;
const brand = `${meta.title}${meta.tagline ? `, ${meta.tagline}` : ''}`;

/** Where a subject's banner is published: <subject>/banner.png beside its share page; the site's at banner.png. */
export const bannerPath = (s) => (s ? `${s.id}/banner.png` : 'banner.png');

/** Open Graph and X card tags for a link to `path` (relative to the site), with this subject's banner (or the site's). */
export function cardTags({ title, text, path, subject = null, dir = root }) {
  const tags = [
    ['og:type', 'website'],
    ['og:site_name', brand],
    ['og:title', title],
    ['og:description', text],
    ['twitter:card', 'summary_large_image'],
  ];
  if (site) {
    tags.push(['og:url', site + path]);
    // a subject without a banner yet shows the site's
    const own = !subject || existsSync(join(dir, bannerFile(subject)));
    if (existsSync(join(dir, bannerFile(own ? subject : null)))) {
      const shown = own ? subject : null; // what the banner says, for readers who cannot see it
      const alt = shown ? `${shown.title}: ${plain(shown.blurb)}` : `${meta.title}: ${plain(meta.hero?.title ?? meta.tagline)}`;
      tags.push(['og:image', site + bannerPath(shown)], ['og:image:width', W], ['og:image:height', H], ['og:image:alt', alt]);
    }
  }
  return tags.map(([k, v]) => `<meta ${k.startsWith('og:') ? 'property' : 'name'}="${k}" content="${esc(v)}" />`).join('\n    ');
}

/** One share page: the tags, then straight on to the app (keeping what follows # as the rest of the route). */
function page({ title, text, path, route, subject }) {
  const up = '../'.repeat(path.split('/').filter(Boolean).length);
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${esc(title)} · ${esc(brand)}</title>
    <meta name="description" content="${esc(text)}" />
    ${site ? `<link rel="canonical" href="${esc(site + path)}" />` : ''}
    ${cardTags({ title, text, path, subject })}
    <link rel="icon" type="image/svg+xml" href="${up}assets/icon.svg" />
    <script>
      var rest = location.hash.replace(/^#\\/?/, '');
      location.replace(${JSON.stringify(`${up}#/${route}`)} + (rest ? '/' + rest : ''));
    </script>
  </head>
  <body>
    <p><a href="${up}#/${esc(route)}">${esc(title)}</a></p>
  </body>
</html>
`;
}

/** Every share page of the site: [{ file: 'kafka/the-log/index.html', html }]. */
export async function sharePages() {
  const out = [];
  for (const s of subjects) {
    out.push({ file: `${s.id}/index.html`, html: page({ title: s.title, text: plain(s.blurb), path: `${s.id}/`, route: s.id, subject: s }) });
    for (const l of s.lessons.filter((x) => !x.planned)) {
      const lesson = (await import(lessonUrl(s, l.id))).default;
      out.push({ file: `${s.id}/${l.id}/index.html`, html: page({ title: `${l.title} · ${s.title}`, text: plain(lesson.summary), path: `${s.id}/${l.id}/`, route: `${s.id}/${l.id}`, subject: s }) });
    }
    for (const p of s.pages) out.push({ file: `${s.id}/${p.id}/index.html`, html: page({ title: `${p.title} · ${s.title}`, text: plain(p.blurb), path: `${s.id}/${p.id}/`, route: `${s.id}/${p.id}`, subject: s }) });
  }
  return out;
}

/** The site's own tags, for index.html. */
export const siteTags = () => cardTags({ title: brand, text: plain(meta.hero?.text) || meta.title, path: '' });

/** Dev server: the share page or banner at this path of the source tree, or null. */
export async function shareFile(path) {
  const rel = path.replace(/^\//, '');
  if (rel === bannerPath(null)) return existsSync(join(root, bannerFile(null))) ? { type: 'image/png', file: join(root, bannerFile(null)) } : null;
  const s = subjects.find((x) => rel === bannerPath(x));
  if (s) return existsSync(join(root, bannerFile(s))) ? { type: 'image/png', file: join(root, bannerFile(s)) } : null;
  const hit = (await sharePages()).find((p) => p.file === `${rel.replace(/\/?$/, '/')}index.html`);
  return hit ? { type: 'text/html; charset=utf-8', body: hit.html } : null;
}
