// What search and the glossary need from a lesson, without its diagrams: titles,
// step labels and defined terms with their sentences. `npm run build` writes every
// lesson's digest to digest.json, so search and the glossary fetch one small file;
// without a build (npm run dev) the app computes digests from the lessons. No DOM.

/** Block-level tags that separate words; any other tag is inline and leaves no gap. */
const BLOCK = /<\/?(?:p|div|br|li|ul|ol|table|thead|tbody|tr|td|th|pre|h\d)\b[^>]*>/gi;

/** HTML to plain text: blocks become spaces, inline tags vanish, so “a <b>b</b>.” → “a b.” */
export const text = (html) =>
  String(html ?? '')
    .replace(BLOCK, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();

/** The sentence of `body` (plain text) that contains `term`. */
function sentenceOf(body, term) {
  const at = body.indexOf(term);
  if (at < 0) return body;
  const start = body.lastIndexOf('. ', at);
  const stop = body.indexOf('. ', at + term.length);
  return body.slice(start < 0 ? 0 : start + 2, stop < 0 ? undefined : stop + 1);
}

export function digest(lesson) {
  return {
    id: lesson.id,
    summary: text(lesson.summary),
    steps: lesson.steps.map((s) => {
      const html = s.body.join(' ');
      const body = text(html);
      const terms = [...html.matchAll(/<span class="term">(.*?)<\/span>/g)].map((m) => {
        const term = text(m[1]);
        return { term, sentence: sentenceOf(body, term) };
      });
      return { title: text(s.title), short: s.short, terms };
    }),
  };
}
