// Built-in page: every term a subject's lessons define (<span class="term">…</span> in a
// step body), with the sentence that defines it and a link to that step. One glossary
// per subject (#/<subject>/glossary); turn it on with `{ builtin: 'glossary' }` in the
// subject's `pages` (content/<subject>/subject.js).

/** All definitions, in the subject's order: the first lesson to define a term wins. */
export async function collect({ lessons, loadDigests }) {
  const digests = await loadDigests();
  const out = new Map();
  digests.forEach((d, li) =>
    d?.steps.forEach((step, si) => {
      for (const { term, sentence } of step.terms) {
        const key = term.toLowerCase();
        if (!out.has(key)) out.set(key, { term, sentence, lesson: lessons[li], step: si + 1 });
      }
    }),
  );
  return [...out.values()].sort((a, b) => a.term.localeCompare(b.term, 'en', { sensitivity: 'base' }));
}

const n = (k, word) => `${k} ${word}${k === 1 ? '' : 's'}`;

export async function render(host, ctx) {
  const { esc } = ctx;
  const at = `#/${ctx.subject.id}`;
  const items = await collect(ctx);
  // group by first letter, accents folded (é → E); anything else goes under #
  const letterOf = (t) => {
    const c = (t.normalize('NFD').replace(/\p{M}/gu, '')[0] ?? '').toUpperCase()[0] ?? '';
    return /^[A-Z0-9]$/.test(c) ? c : '#';
  };
  const anchor = (l) => (l === '#' ? 'other' : l.toLowerCase());
  const letters = [...new Set(items.map((i) => letterOf(i.term)))].sort((a, b) => (a === '#') - (b === '#') || a.localeCompare(b));
  host.innerHTML = `
    <section class="hero page__hero">
      <div class="eyebrow"><a href="${at}">${esc(ctx.subject.title ?? ctx.subject.id)}</a> · Glossary</div>
      <h1>Every term, where it is defined</h1>
      <p>${n(items.length, 'term')} from ${n(ctx.lessons.length, 'lesson')}. Each links to the step that introduces it, with its diagram.</p>
      <nav class="page__toc">${letters.map((l) => `<a class="chapter tone-slate" href="${at}/glossary/${anchor(l)}">${l}</a>`).join('')}</nav>
    </section>
    ${letters
      .map(
        (l) => `<section class="card gloss" id="glossary-${anchor(l)}"><h2>${l}</h2><dl>${items
          .filter((i) => letterOf(i.term) === l)
          .map(
            (i) => `<div class="gloss__row"><dt>${esc(i.term)}</dt><dd>${esc(i.sentence)} <a href="${at}/${i.lesson.id}/${i.step}">${esc(i.lesson.title)}, step ${i.step}</a></dd></div>`,
          )
          .join('')}</dl></section>`,
      )
      .join('')}`;
}
