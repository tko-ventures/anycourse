// Generators for test/bugs: sites (subjects × modules × lessons), HTML encodings of
// titles, and quiz items. Scenes and nodes come from ../arb.mjs.

import { fc } from '../arb.mjs';

const word = fc.stringMatching(/^[A-Z][a-z]{1,8}$/);
export const titleArb = fc.array(word, { minLength: 1, maxLength: 3 }).map((w) => w.join(' '));

/**
 * A site: 1–3 subjects × 1–3 modules × 1–4 lessons. Each lesson spec carries
 * { planned, file, nextCallout } for the test to use. Ids are kebab-case and unique
 * within a subject, and they repeat across subjects (every subject has a lesson
 * l1-1, a module m1…), as the subject model allows: "<subject>/<lesson>" names a lesson.
 * Returns { site, specs: [{ id, key, subject, title, planned, file, nextCallout }] }.
 */
export const outlineArb = (lessonSpec = fc.record({ planned: fc.boolean(), file: fc.boolean(), nextCallout: fc.boolean() })) =>
  fc
    .array(fc.array(fc.array(fc.record({ title: titleArb, spec: lessonSpec }), { minLength: 1, maxLength: 4 }), { minLength: 1, maxLength: 3 }), { minLength: 1, maxLength: 3 })
    .map((ss) => {
      const specs = [];
      const subjects = ss.map((ms, si) => {
        const sid = `s${si + 1}`;
        return {
          meta: { id: sid, title: `Subject ${si + 1}` },
          modules: ms.map((ls, mi) => ({
            id: `m${mi + 1}`,
            title: `Module ${mi + 1}`,
            lessons: ls.map(({ title, spec }, li) => {
              const id = `l${mi + 1}-${li + 1}`;
              specs.push({ id, key: `${sid}/${id}`, subject: sid, title, ...spec });
              return { id, title, ...(spec.planned ? { planned: true } : {}) };
            }),
          })),
          pages: [],
        };
      });
      return { site: { meta: { id: 'gen', title: 'Generated' }, subjects }, specs };
    });

// ── titles and their HTML encodings (B21) ────────────────────────────────────

const TITLE_CHARS = [...'abcAB&<>"\'’–'];
export const richTitleArb = fc
  .array(fc.constantFrom(...TITLE_CHARS, ' '), { minLength: 1, maxLength: 10 })
  .map((cs) => cs.join(''))
  .filter((t) => t.trim().length > 0 && t === t.trim() && !/\s{2}/.test(t));

const ENC = {
  '&': ['&amp;', '&#38;', '&#x26;'],
  '<': ['&lt;', '&#60;'],
  '>': ['&gt;', '>', '&#62;'],
  '"': ['&quot;', '"', '“', '”'],
  "'": ["'", '&#39;', '’', '&apos;'],
  '’': ['’', '&#8217;', '&rsquo;', "'"],
  '–': ['–', '&ndash;', '&#8211;'],
  ' ': [' ', '&nbsp;'],
};

/** For a title, an arbitrary valid HTML rendering of it: entities, quote styles, inline tags. */
export const encodingArb = (t) =>
  fc
    .record({
      picks: fc.array(fc.nat(3), { minLength: t.length, maxLength: t.length }),
      wrap: fc.option(fc.record({ tag: fc.constantFrom('em', 'b', 'code'), from: fc.nat(t.length), len: fc.nat(t.length) }), { nil: null }),
    })
    .map(({ picks, wrap }) => {
      const parts = [...t].map((c, i) => {
        const opts = ENC[c] ?? [c, `&#${c.codePointAt(0)};`];
        return opts[picks[i] % opts.length];
      });
      if (wrap) {
        const a = Math.min(wrap.from, parts.length);
        const b = Math.min(parts.length, a + Math.max(1, wrap.len));
        parts.splice(a, b - a, `<${wrap.tag}>${parts.slice(a, b).join('')}</${wrap.tag}>`);
      }
      return parts.join('');
    });

/** What a reader sees: tags dropped, entities decoded, quotes and spaces made plain. For test oracles only. */
export function readerText(html) {
  return html
    .replace(/<[^>]+>/g, '')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&(amp|lt|gt|quot|apos|nbsp|rsquo|lsquo|ldquo|rdquo|ndash);/g, (_, n) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', ndash: '–' })[n])
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

// ── quiz items (B22) ─────────────────────────────────────────────────────────

/** An option with exactly this plain length, distinct per index. */
export const optionOf = (len, i) => `${'ABCD'[i]}${'x'.repeat(Math.max(0, len - 1))}`;

/** The give-away rule the validator should apply (docs: test/bugs/LEDGER.md, "quiz-giveaway"). */
export function givesAway(lens, answer) {
  const right = lens[answer];
  const others = lens.filter((_, k) => k !== answer);
  const longest = Math.max(...others);
  const shortest = Math.min(...others);
  if (right > longest && right >= 1.3 * longest && right - longest >= 10) return true;
  if (right < shortest && right <= 0.7 * shortest && shortest - right >= 10) return true;
  return false;
}
