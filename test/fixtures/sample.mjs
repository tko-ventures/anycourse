// The sample site the framework's tests run on: a frozen copy of the site with its one
// subject, "Caching", and that subject's one written lesson, why-cache, as they shipped
// in content/. The tests never read the repo's own content/, which every site fills
// with its own subjects and lessons (B54); a temp copy of the repo gets this content instead.
//
//   test/fixtures/content/site.js                       the site (meta, subjects: [caching])
//   test/fixtures/content/caching/subject.js            the outline (first-cache, distributed; 3 planned lessons)
//   test/fixtures/content/caching/lessons/why-cache.js  the lesson (imports ../../../engine/kit.js, so it
//                                                       only loads from a repo's content/caching/lessons/)
//   test/fixtures/content/theme.css                     the empty theme

import { cpSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SAMPLE_DIR = fileURLToPath(new URL('./content/', import.meta.url));

/** A file of the sample content, by its path under content/ ("site.js", "caching/lessons/why-cache.js"). */
export const sampleFile = (rel) => readFileSync(join(SAMPLE_DIR, rel), 'utf8');

/** Replace `dir`/content with the sample content (caching/pages/ and caching/facts/ empty, as in the shipped site). */
export function installSample(dir) {
  const content = join(dir, 'content');
  rmSync(content, { recursive: true, force: true });
  cpSync(SAMPLE_DIR, content, { recursive: true });
  for (const d of ['caching/pages', 'caching/facts']) mkdirSync(join(content, d), { recursive: true });
}
