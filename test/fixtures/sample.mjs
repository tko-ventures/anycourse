// The sample topic the framework's tests run on: a frozen copy of the "Caching" outline
// and its one written lesson, why-cache, as they shipped in content/. The tests never
// read the repo's own content/, which `npm run new-topic` replaces and every site fills
// with its own lessons (B54); a temp copy of the repo gets this content instead.
//
//   test/fixtures/content/topic.js              the outline (basics, at-scale; 3 planned lessons)
//   test/fixtures/content/lessons/why-cache.js  the lesson (imports ../../engine/kit.js, so it
//                                               only loads from a repo's content/lessons/)
//   test/fixtures/content/theme.css             the empty theme

import { cpSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SAMPLE_DIR = fileURLToPath(new URL('./content/', import.meta.url));

/** A file of the sample content, by its path under content/ ("topic.js", "lessons/why-cache.js"). */
export const sampleFile = (rel) => readFileSync(join(SAMPLE_DIR, rel), 'utf8');

/** Replace `dir`/content with the sample content (pages/ and facts/ empty, as in a fresh site). */
export function installSample(dir) {
  const content = join(dir, 'content');
  rmSync(content, { recursive: true, force: true });
  cpSync(SAMPLE_DIR, content, { recursive: true });
  for (const d of ['pages', 'facts']) mkdirSync(join(content, d), { recursive: true });
}
