// Invariants of the app's pure logic (engine/main.js helpers, the glossary page) and of
// the engine's finite tables (tones, icons, kinds, chapters, callouts, states).
// main.js needs a DOM to import, so its helpers are cut out of its source verbatim
// (test/support.mjs). Methods: exhaustive over finite domains (proof for the domain),
// fast-check (evidence).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fc } from '../arb.mjs';
import { mainFns, validator, ROOT } from '../support.mjs';
import { box, log, zone, panel, note, scene } from '../../engine/kit.js';
import { collect, render } from '../../engine/pages/glossary.js';
import { digest, text } from '../../engine/digest.js';
import { CHAPTERS, CALLOUTS, TONES } from '../../engine/pedagogy.js';
import { BASE_KINDS, SHAPES } from '../../engine/kinds.js'; // the engine's own kinds: a subject's (content/<subject>/subject.js) are validate.mjs's to check
import { glyphs, ui } from '../../engine/icons.js';
import { swatch, keyTone } from '../../engine/stage.js';

const { esc, plain, formatMetric, changeRow, parse } = await mainFns();
const RUNS = 5000;
const run = (prop, numRuns = RUNS) => fc.assert(prop, { numRuns, seed: 20261201 });
const css = readFileSync(join(ROOT, 'styles.css'), 'utf8');
/** Undo esc() / the browser's entity decoding for the four entities esc() writes. */
const unesc = (s) => s.replace(/&(lt|gt|quot|amp);/g, (_, e) => ({ lt: '<', gt: '>', quot: '"', amp: '&' })[e]);

// ── A1: "What changed" rows ──────────────────────────────────────────────────

test('A1 changeRow shows every line the validator accepts with the kind of its prefix and the rest of the line (exhaustive over the 4 prefixes × fast-check over the rest)', () => {
  const KIND = { '+': 'add', '~': 'mod', '−': 'del', '-': 'del' };
  const rest = fc.string({ minLength: 1, maxLength: 30, unit: fc.constantFrom(...'ab z.~+-−→09') }).filter((r) => /^\S/.test(r));
  for (const [prefix, kind] of Object.entries(KIND)) {
    run(
      fc.property(rest, (r) => {
        const line = `${prefix} ${r}`;
        assert.match(line, /^[+~−-] \S/); // the validator's rule
        const m = /^<li class="chg chg--(\w+)"><b>(.)<\/b><span>(.*)<\/span><\/li>$/s.exec(changeRow(line));
        return m && m[1] === kind && m[3] === r.trim();
      }),
      1000,
    );
  }
});

// ── A2: metric chips ─────────────────────────────────────────────────────────

test('A2a formatMetric shows a dash for every documented "no value" form (exhaustive)', () => {
  for (const raw of [null, undefined, { v: null }, { v: undefined }, { tone: 'bad' }]) for (const unit of [undefined, '', 'ms', '%', '×']) assert.equal(formatMetric({ unit }, raw), '–');
});

test('A2b formatMetric puts the unit after the number: glued for % and ×, after a space otherwise', () => {
  run(
    fc.property(fc.double({ min: -1e9, max: 1e9, noNaN: true }), fc.constantFrom('ms', '%', '×', 'msgs', 'MB/s', 'req/s'), fc.boolean(), (v, unit, wrapped) => {
      const out = formatMetric({ unit }, wrapped ? { v, tone: 'good' } : v);
      const glued = unit === '%' || unit === '×';
      return out.endsWith(glued ? unit : ` ${unit}`) && !out.startsWith(' ') && out.length > unit.length + (glued ? 0 : 1);
    }),
  );
});

test('A2c formatMetric shows integers below 10,000 exactly (no rounding)', () => {
  run(fc.property(fc.integer({ min: -9999, max: 9999 }), (v) => Number(formatMetric({}, v).replace(/,/g, '')) === v));
});

// ── A3: escaping ─────────────────────────────────────────────────────────────

test('A3 esc() leaves no raw < > " and only its own entities, and is undone by decoding them (so attribute values and text survive)', () => {
  run(
    fc.property(fc.string({ unit: fc.constantFrom(...'a<>&"\'; ’→', '&amp;', '&lt;') }), (s) => {
      const e = esc(s);
      return !/[<>"]/.test(e) && !/&(?!(lt|gt|quot|amp);)/.test(e) && unesc(e) === s;
    }),
  );
});

// ── A4–A8: the glossary page (engine/digest.js extracts, pages/glossary.js shows) ──

const ctxFor = (bodies) => {
  const lessons = bodies.map((_, i) => ({ id: `l${i}`, title: `Lesson ${i}` }));
  const loaded = bodies.map((body, i) => ({ id: `l${i}`, summary: '', steps: [{ title: 't', short: 's', body: [body] }] }));
  // the app's loadDigests() without a build: digest() of every loaded lesson
  return { subject: { id: 's', title: 'S' }, lessons, loadDigests: async () => loaded.map(digest), plain, esc };
};
/** The router's view of the glossary's own subject: subject "s" with lessons l0… and the page "glossary". */
const WORLD = { s: { lessons: Array.from({ length: 300 }, (_, i) => `l${i}`), pages: ['glossary'] } };
const glossary = async (body) => (await collect(ctxFor([body])))[0];

// Bodies built from the pieces lessons are made of: words, sentence ends, inline tags, one term.
const piece = fc.constantFrom('A log', 'records', 'is', 'an', 'offset', '. ', ', ', ' ', '<b>', '</b>', '<code>', '</code>', 'e.g. ');
const termText = fc.array(fc.constantFrom('log', 'offset', 'acks', '=all', ' ', '<code>', '</code>', '<b>', '</b>', '&amp;', '&#8217;', '&nbsp;', 'é', '.NET'), { minLength: 1, maxLength: 4 }).map((p) => p.join(''));
const bodyArb = fc.tuple(fc.array(piece, { maxLength: 8 }), termText, fc.array(piece, { maxLength: 8 })).map(([a, t, z]) => ({ before: a.join(''), term: t, after: z.join('') }));
const simpleTerm = fc.array(fc.constantFrom('log', 'offset', 'acks', 'commit'), { minLength: 1, maxLength: 2 }).map((p) => p.join(' '));
const html = (x) => `${x.before}<span class="term">${x.term}</span>${x.after}`;

test('A4a the glossary sentence contains its term (terms with inline/block tags and entities inside the span; no ". " inside the term)', async () => {
  await fc.assert(
    fc.asyncProperty(bodyArb, async (x) => {
      const g = await glossary(html(x));
      return !g || g.sentence.includes(g.term);
    }),
    { numRuns: RUNS, seed: 20261201 },
  );
});

test('A4b the glossary sentence contains its term, for any term (". " and &nbsp; inside the term too)', async () => {
  // fixed: sentenceAt looks for the sentence end after the term
  const g = await glossary('Set <span class="term">e.g. acks</span> here. Then wait.');
  assert.equal(g.sentence, 'Set e.g. acks here.');
  const anyTerm = fc.array(fc.constantFrom('log', 'e.g.', 'U.S.', ' ', '&nbsp;', '<b>', '</b>', '. ', 'acks'), { minLength: 1, maxLength: 5 }).map((p) => p.join(''));
  await fc.assert(
    fc.asyncProperty(bodyArb, anyTerm, async (x, t) => {
      const g2 = await glossary(html({ ...x, term: t }));
      return !g2 || g2.sentence.includes(g2.term);
    }),
    { numRuns: RUNS, seed: 20261201 },
  );
});

// sentences of words (the term's words among them, so it also appears elsewhere), one holding the definition
const word = fc.constantFrom('A', 'log', 'grows', 'the', 'offset', 'is', 'catalog', '<b>log</b>', '<code>acks</code>', 'R&amp;D', '“quoted”');
const sentence = fc.array(word, { minLength: 1, maxLength: 5 }).map((w) => w.join(' '));
const story = fc.record({ before: fc.array(sentence, { maxLength: 3 }), pre: fc.array(word, { maxLength: 3 }), term: fc.constantFrom('log', 'offset', 'R&amp;D', '<code>acks</code>'), post: fc.array(word, { maxLength: 3 }), after: fc.array(sentence, { maxLength: 3 }) });

test('A5 the glossary sentence is the sentence that holds the definition, even when the term appears earlier', async () => {
  // fixed: digest.js marks where the <span> is and reads the sentence around the mark
  const g = await glossary('A log grows. The <span class="term">log</span> is append-only.');
  assert.equal(g.sentence, 'The log is append-only.');
  await fc.assert(
    fc.asyncProperty(story, async (x) => {
      const def = [...x.pre, `<span class="term">${x.term}</span>`, ...x.post].join(' ');
      const g = await glossary([...x.before, def, ...x.after].map((t) => `${t}.`).join(' '));
      assert.equal(g.sentence, `${text(def)}.`);
    }),
    { numRuns: RUNS, seed: 20261201 },
  );
});

test('A6a the glossary shows &amp; &lt; &gt; &quot; in a term as the lesson shows them', async () => {
  for (const [entity, ch] of [['&amp;', '&'], ['&lt;', '<'], ['&gt;', '>'], ['&quot;', '"']]) {
    const host = { innerHTML: '' };
    await render(host, { ...ctxFor([`Ask <span class="term">R${entity}D</span> first.`]), meta: {} });
    assert.equal(unesc(/<dt>(.*?)<\/dt>/.exec(host.innerHTML)[1]), `R${ch}D`);
  }
});

test('A6b digest text() decodes each entity once: named (amp lt gt quot apos nbsp) and numeric, decimal and hex', () => {
  // fixed: one pass instead of one replace per entity
  assert.equal(text('&amp;lt;'), '&lt;');
  assert.equal(text('a&nbsp;b'), 'a b'); // a space to the reader; runs of spaces collapse
  assert.equal(text('x&#8217;s &#x2192; &apos;'), 'x’s → \'');
  fc.assert(
    fc.property(fc.string({ unit: fc.constantFrom('a', ' ', '<', '>', '&', '"', "'", '’', 'é') }), (s) => text(s.replace(/[&<>"']/g, (c) => `&#${c.codePointAt(0)};`)) === s.replace(/\s+/g, ' ').trim()),
    { numRuns: RUNS, seed: 20261201 },
  );
});

test('A6c digest text() returns a string for any input (out-of-range numeric entities stay as written)', () => {
  // fixed: entities outside U+0000–U+10FFFF are kept raw
  assert.equal(text('a &#x110000; b'), 'a &#x110000; b');
  fc.assert(
    fc.property(fc.string({ unit: fc.constantFrom('&', '#', 'x', '1', '0', 'F', ';', 'a', '<', '>', ' ', '9') }), (s) => typeof text(s) === 'string'),
    { numRuns: 20000, seed: 20261201 },
  );
});

test('A7a every glossary letter anchor is a route the app opens, for terms starting with A–Z, a–z or 0–9 (exhaustive over those 62 characters)', async () => {
  const chars = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'];
  for (const c of chars) {
    const host = { innerHTML: '' };
    await render(host, { ...ctxFor([`<span class="term">${c}x</span> is a term.`]), meta: {} });
    const hrefs = [...host.innerHTML.matchAll(/href="(#\/s\/glossary\/[^"]*)"/g)].map((m) => m[1]);
    assert.ok(hrefs.length > 0, `no letter link for ${c}`);
    for (const href of hrefs) assert.deepEqual(parse(href, WORLD), { view: 'page', subject: 's', page: 'glossary', anchor: c.toLowerCase() }, href);
  }
});

/** Render one glossary page with a term starting with each character; return its letter links, section ids and rows. */
async function lettersFor(chars) {
  const host = { innerHTML: '' };
  await render(host, { ...ctxFor(chars.map((c, k) => `<span class="term">${esc(c)}x${k}</span> is a term.`)), meta: {} });
  return {
    ids: new Set([...host.innerHTML.matchAll(/id="([^"]*)"/g)].map((m) => m[1])),
    links: [...host.innerHTML.matchAll(/<a class="chapter tone-slate" href="(#\/s\/glossary\/[^"]*)">([^<]*)<\/a>/g)].map((m) => ({ href: m[1], letter: m[2] })),
    rows: (host.innerHTML.match(/<dt>/g) ?? []).length,
  };
}
const range = (a, z) => Array.from({ length: z - a + 1 }, (_, k) => String.fromCharCode(a + k)).filter((c) => !/\s/.test(c) && text(c) === c);

test('A7b glossary letters: accented Latin letters file under their base letter, everything else under "#" (exhaustive over U+0021–U+00FF except ß, A7c)', async () => {
  // fixed: accents fold (é → E); anything not A–Z or 0–9 goes under "#" with the anchor "other"
  const chars = range(0x21, 0xff).filter((c) => c !== 'ß');
  const { ids, links, rows } = await lettersFor(chars);
  assert.equal(rows, chars.length);
  for (const { href, letter } of links) {
    const r = parse(href, WORLD);
    assert.ok(r.view === 'page' && r.page === 'glossary' && ids.has(`glossary-${r.anchor}`), href);
    assert.match(letter, /^([A-Z0-9]|#)$/);
  }
  assert.deepEqual(links.map((l) => l.letter).filter((l) => l !== '#').sort().join(''), '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').sort().join(''));
});

test('A7c every glossary letter is one of A–Z, 0–9 or # and its link is a route (exhaustive: ß, Latin Extended, Greek, Cyrillic, ligatures: U+0100–U+052F, U+1E00–U+1EFF, U+FB00–U+FB06)', async () => {
  // fixed: letterOf is anchored and takes one character after folding
  const { ids, links } = await lettersFor(['ß', ...range(0x100, 0x52f), ...range(0x1e00, 0x1eff), ...range(0xfb00, 0xfb06)]);
  const bad = links.filter(({ href, letter }) => !/^([A-Z0-9]|#)$/.test(letter) || parse(href, WORLD).view !== 'page' || !ids.has(`glossary-${parse(href, WORLD).anchor}`));
  assert.deepEqual(bad.map((l) => l.letter), []);
});

test('A8 the glossary renders for every lesson the validator accepts, empty terms included', async () => {
  // fixed: digest() drops terms that are empty after text()
  for (const t of [' ', '<br>', '<b></b>', '&nbsp;']) {
    const host = { innerHTML: '' };
    await render(host, { ...ctxFor([`An <span class="term">${t}</span> empty term, and a <span class="term">log</span>.`]), meta: {} });
    assert.equal((host.innerHTML.match(/<dt>/g) ?? []).length, 1, t);
  }
});

// ── T: the engine's finite tables ────────────────────────────────────────────

const rootBlock = /:root\s*\{([^}]*)\}/.exec(css)[1];
const darkBlock = /:root\[data-theme='dark'\]\s*\{([^}]*)\}/.exec(css)[1];

test('T1 every tone in TONES has fill, stroke and text tokens in the light and the dark theme, and a .tone-* class (exhaustive)', () => {
  for (const t of TONES) {
    for (const k of ['f', 's', 't']) {
      assert.match(rootBlock, new RegExp(`--${t}-${k}:`), `light --${t}-${k}`);
      assert.match(darkBlock, new RegExp(`--${t}-${k}:`), `dark --${t}-${k}`);
    }
    assert.match(css, new RegExp(`\\.tone-${t} \\{ --f: var\\(--${t}-f\\); --s: var\\(--${t}-s\\); --t: var\\(--${t}-t\\); \\}`), `.tone-${t}`);
  }
});

test('T2 every tone the engine names is in TONES: chapters, kinds, key colours (exhaustive, keyTone over all 65,536 UTF-16 code units)', () => {
  for (const [k, c] of Object.entries(CHAPTERS)) assert.ok(TONES.includes(c.tone), `chapter ${k}`);
  for (const [k, v] of Object.entries(BASE_KINDS)) assert.ok(TONES.includes(v.tone), `kind ${k}`);
  for (let u = 0; u < 0x10000; u++) assert.ok(TONES.includes(keyTone(String.fromCharCode(u))));
});

test('T3 every icon the engine names exists: callouts, the app chrome, page defaults (exhaustive over the names in the source)', () => {
  const has = (n) => n in ui || n in glyphs;
  for (const [k, c] of Object.entries(CALLOUTS)) assert.ok(has(c.icon), `callout ${k}: ${c.icon}`);
  const names = new Set();
  for (const f of ['engine/main.js', ...readdirSync(join(ROOT, 'engine/pages')).map((p) => `engine/pages/${p}`)]) {
    const src = readFileSync(join(ROOT, f), 'utf8');
    for (const [, args] of src.matchAll(/\bicon\(([^()]*?)(?:,\s*\{|\))/g)) for (const [, n] of args.matchAll(/'([a-z]+)'/g)) names.add(n);
  }
  assert.ok(names.size > 10, [...names].join(' '));
  for (const n of names) assert.ok(has(n), n);
});

test('T4 every kind has a known shape and every shape draws differently (exhaustive)', () => {
  for (const [k, v] of Object.entries(BASE_KINDS)) assert.ok(SHAPES.includes(v.shape), `${k}: ${v.shape}`);
  const byShape = new Map();
  for (const [k, v] of Object.entries(BASE_KINDS)) byShape.set(v.shape, swatch(k).replace(/tone-\w+/, ''));
  assert.deepEqual([...byShape.keys()].sort(), [...SHAPES].sort(), 'BASE_KINDS uses every shape');
  assert.equal(new Set(byShape.values()).size, SHAPES.length, 'no two shapes draw the same');
});

test('T5a every callout kind has its CSS colours (exhaustive)', () => {
  for (const k of Object.keys(CALLOUTS)) assert.match(css, new RegExp(`\\.callout--${k} \\{`), k);
});

const styled = (type, state) => new RegExp(`\\.node(--${type})?\\.is-${state}\\b`).test(css);

test('T5b every documented node state is styled (exhaustive: box down/dim/hot, log down/dim, zone down)', () => {
  for (const [type, states] of Object.entries({ box: ['down', 'dim', 'hot'], log: ['down', 'dim'], zone: ['down'] })) for (const s of states) assert.ok(styled(type, s), `${type} ${s}`);
});

test('T5c every node state the validator accepts changes how the node looks (exhaustive: 5 types × 3 states, asking the validator)', async () => {
  // fixed: validate.mjs now accepts per type only the states styles.css draws
  const { validateScene } = await validator();
  const base = { box: box(400, 250, 'A'), log: log(400, 250, 'p'), zone: zone(400, 250, 200, 100, 'Z'), panel: panel(400, 250, 'T', ['a']), note: note(400, 250, 'n') };
  let accepted = 0;
  for (const [type, n] of Object.entries(base))
    for (const st of ['down', 'dim', 'hot']) {
      if (validateScene(scene({ n: { ...n, state: st } })).errors.length) continue;
      accepted++;
      assert.ok(styled(type, st), `${type} ${st} is accepted but not styled`);
    }
  assert.equal(accepted, 9);
});
