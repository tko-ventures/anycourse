// Built-in page: every term the course defines (<span class="term">…</span> in a
// step body), with the sentence that defines it and a link to that step.
// Turn it on with `{ builtin: 'glossary' }` in course/course.js `pages`.

/** All definitions, in course order. Exported so scripts can check or print them. */
export async function collect({ lessons, loadLesson, plain }) {
  // plain() is used for the term itself; the sentence keeps its punctuation tight
  const loaded = await Promise.all(lessons.map((l) => loadLesson(l.id)));
  const out = new Map();
  loaded.forEach((lesson, li) => {
    lesson?.steps.forEach((step, si) => {
      const html = step.body.join(' ');
      for (const m of html.matchAll(/<span class="term">(.*?)<\/span>/g)) {
        const term = plain(m[1]);
        const key = term.toLowerCase();
        if (out.has(key)) continue;
        // the sentence around the term, as plain text (tags dropped without leaving a gap)
        const text = html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
        const at = text.indexOf(term);
        const start = Math.max(text.lastIndexOf('. ', at) + 2, 0);
        const stop = text.indexOf('. ', at + term.length);
        const sentence = text.slice(start === 1 ? 0 : start, stop < 0 ? undefined : stop + 1);
        out.set(key, { term, sentence, lesson: lessons[li], step: si + 1 });
      }
    });
  });
  return [...out.values()].sort((a, b) => a.term.localeCompare(b.term, 'en', { sensitivity: 'base' }));
}

export async function render(host, ctx) {
  const { esc } = ctx;
  const items = await collect(ctx);
  const letters = [...new Set(items.map((i) => i.term[0].toUpperCase()))];
  host.innerHTML = `
    <section class="hero page__hero">
      <div class="eyebrow">Glossary</div>
      <h1>Every term, where it is defined</h1>
      <p>${items.length} terms from ${ctx.lessons.length} lessons. Each links to the step that introduces it, with its diagram.</p>
      <nav class="page__toc">${letters.map((l) => `<a class="chapter tone-slate" href="#/glossary/${l.toLowerCase()}">${l}</a>`).join('')}</nav>
    </section>
    ${letters
      .map(
        (l) => `<section class="card gloss" id="glossary-${l.toLowerCase()}"><h2>${l}</h2><dl>${items
          .filter((i) => i.term[0].toUpperCase() === l)
          .map(
            (i) => `<div class="gloss__row"><dt>${esc(i.term)}</dt><dd>${esc(i.sentence)} <a href="#/${i.lesson.id}/${i.step}">${esc(i.lesson.title)}, step ${i.step}</a></dd></div>`,
          )
          .join('')}</dl></section>`,
      )
      .join('')}`;
}
