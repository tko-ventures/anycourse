// What search and the glossary need from a lesson, without its diagrams: titles,
// step labels and defined terms with their sentences. `npm run build` writes every
// lesson's digest to digest.json, so search and the glossary fetch one small file;
// without a build (npm run dev) the app computes digests from the lessons. No DOM.

/** Block-level tags that separate words; any other tag is inline and leaves no gap. */
const BLOCK = /<\/?(?:p|div|br|li|ul|ol|table|thead|tbody|tr|td|th|pre|h\d)\b[^>]*>/gi;

const codePoint = (n, raw) => (n >= 0 && n <= 0x10ffff ? String.fromCodePoint(n) : raw);
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/** HTML to plain text: blocks become spaces, inline tags vanish (“a <b>b</b>.” → “a b.”), entities decode once. */
export const text = (html) =>
  String(html ?? '')
    .replace(BLOCK, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (m, e) =>
      e[0] === '#' ? codePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1)), m) : (ENTITIES[e.toLowerCase()] ?? m),
    )
    .replace(/\s+/g, ' ')
    .trim();

const MARK = '\u0001'; // stands in front of a term while its sentence is found

/** The sentence of `body` (plain text, with MARK in front of the term) that holds the term. */
function sentenceAt(body, term) {
  const at = body.indexOf(MARK);
  const start = body.lastIndexOf('. ', at);
  const stop = body.indexOf('. ', at + 1 + term.length); // a term may itself contain ". "
  return body.slice(start < 0 ? 0 : start + 2, stop < 0 ? undefined : stop + 1).replace(MARK, '');
}

export function digest(lesson) {
  return {
    id: lesson.id,
    summary: text(lesson.summary),
    steps: lesson.steps.map((s) => {
      const html = s.body.join(' ');
      // each definition's own sentence: mark where this occurrence is, then read around the mark
      const terms = [...html.matchAll(/<span class="term">(.*?)<\/span>/g)]
        .map((m) => ({ term: text(m[1]), sentence: sentenceAt(text(html.slice(0, m.index) + MARK + html.slice(m.index)), text(m[1])) }))
        .filter((t) => t.term);
      return { title: text(s.title), short: s.short, terms };
    }),
  };
}
