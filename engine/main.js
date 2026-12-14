// The app: the site's home (its subjects), each subject's map (modules and lessons),
// the lesson view (diagram, step guide, timeline) and each subject's pages. Routes:
// #/ (home), #/<subject>, #/<subject>/<lesson>/<step>, #/<subject>/<page>[/<anchor>].
// Subject ids are unique site-wide; lesson and page ids within their subject.
// Everything subject-specific comes from content/ through ./outline.js.

import { meta, subjects, lessons, pages, findSubject, findLesson, findPage, nextLesson, lessonUrl, lessonKey } from './outline.js';
import { CHAPTERS, CALLOUTS, LEVELS } from './pedagogy.js';
import { Stage, KINDS, swatch } from './stage.js';
import { useKinds } from './kinds.js';
import { icon, SITE_LOGO } from './icons.js';
import { digest, text as plain } from './digest.js';
import './offline.js'; // a built site works offline; registers after the first render

const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Path mode is active on built sites (meta anycourse:root); dev mode stays on #/ routes
// with zero build step, and #/... URLs work everywhere as input.
const ROOT_META = document.querySelector('meta[name="anycourse:root"]')?.content;
const ROUTE_META = document.querySelector('meta[name="anycourse:route"]')?.content;
const PATH_MODE = ROOT_META != null;
const BASE_URL = (() => {
  if (!PATH_MODE) return new URL('./', location.href);
  if (ROOT_META.startsWith('/')) return new URL(ROOT_META.replace(/\/?$/, '/'), location.origin);
  if (ROUTE_META) {
    const p = location.pathname.replace(/\/+$/, '');
    const suffix = `/${ROUTE_META.replace(/^\/+|\/+$/g, '')}`;
    if (p.endsWith(suffix)) return new URL(`${p.slice(0, p.length - suffix.length)}/`, location.origin);
  }
  return new URL(ROOT_META.replace(/\/?$/, '/'), location.href);
})();
const BASE_PATH = BASE_URL.pathname;

/** Convert an internal `#/...` route into a path URL in built sites, or keep `#/...` in dev. */
function routeHref(hash) {
  if (!PATH_MODE) return hash;
  const seg = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (!seg.length) return BASE_PATH;
  const subject = findSubject(seg[0]);
  if (!subject) return BASE_PATH;
  if (seg[1] && findLesson(subject.id, seg[1])) {
    const step = seg[2] && /^\d+$/.test(seg[2]) && +seg[2] > 1 ? `#${seg[2]}` : '';
    return `${BASE_PATH}${subject.id}/${seg[1]}/${step}`;
  }
  if (seg[1] && findPage(subject.id, seg[1])) {
    const anchor = seg[2] ? `#${seg[2]}` : '';
    return `${BASE_PATH}${subject.id}/${seg[1]}/${anchor}`;
  }
  return `${BASE_PATH}${subject.id}/`;
}

// Saved on this device only; the page works without it (private windows, blocked storage).
// The theme is anycourse:theme (index.html reads it before the first paint); each lesson's
// progress is <meta.id>:<subject>/<lesson> → { step, done, at }, and quiz picks live at
// <meta.id>:quiz:<subject>/<lesson> → { at, picks, score, total }.
const slot = (key) => (key === 'theme' ? 'anycourse:theme' : `${meta.id}:${key}`);
const store = {
  get(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(slot(key))) ?? fallback;
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(slot(key), JSON.stringify(value));
    } catch {}
  },
};

/** Progress by lesson key ("<subject>/<lesson>"): { step, done, at }. */
const progress = new Map();
const quizProgress = new Map();
function reloadProgress() {
  progress.clear();
  quizProgress.clear();
  for (const l of lessons) {
    const key = lessonKey(l);
    const p = store.get(key, null);
    if (p && typeof p === 'object') progress.set(key, p);
    const q = store.get(`quiz:${key}`, null);
    if (q && typeof q === 'object') quizProgress.set(key, q);
  }
}
reloadProgress();
const isDone = (l) => !!progress.get(lessonKey(l))?.done;
function saveProgress(entry, step, done) {
  const key = lessonKey(entry);
  const p = { step, done: done || !!progress.get(key)?.done, at: Date.now() };
  progress.set(key, p);
  store.set(key, p);
}
function saveQuizProgress(entry, lesson, data) {
  const key = lessonKey(entry);
  const total = lesson.quiz?.length ?? 0;
  const score = data.picks.filter((p, n) => p === lesson.quiz[n]?.answer).length;
  const payload = { at: data.at, picks: data.picks, score, total };
  quizProgress.set(key, payload);
  store.set(`quiz:${key}`, payload);
}

const state = {
  subject: null, // the subject on screen (home: null)
  entry: null, // the outline entry of the lesson on screen
  step: 0,
  lesson: null,
  open: new Set(),
  metrics: {},
};

const cache = new Map();
function loadLesson(subject, id) {
  const entry = findLesson(subject, id);
  if (!entry || entry.planned) return Promise.resolve(null); // in the outline, not written yet
  const key = lessonKey(entry);
  if (!cache.has(key)) {
    cache.set(
      key,
      import(lessonUrl(entry.subject, id)).then(
        (m) => m.default,
        () => null,
      ),
    );
  }
  return cache.get(key);
}

/**
 * A subject's lesson digests (titles, terms), in outline order; null for planned lessons.
 * A built site ships one file per subject (meta anycourse:digest names the folder:
 * digest/<subject>.json); otherwise they are computed from the lessons themselves.
 */
const digests = new Map();
function loadDigests(subject) {
  if (!digests.has(subject.id)) {
    const dir = document.querySelector('meta[name="anycourse:digest"]')?.content;
    const base = dir ? new URL(dir, location.href).href : null;
    const local = () => Promise.all(subject.lessons.map((l) => loadLesson(subject, l.id).then((x) => x && digest(x))));
    digests.set(
      subject.id,
      (base ? fetch(`${base}${subject.id}.json`).then((r) => r.json()).then((all) => subject.lessons.map((l) => all[l.id] ?? null)) : Promise.reject()).catch(local),
    );
  }
  return digests.get(subject.id);
}

const pageCache = new Map();
function loadPage(page) {
  const key = `${page.subject.id}/${page.id}`;
  if (!pageCache.has(key)) pageCache.set(key, page.load());
  return pageCache.get(key);
}

/** What a subject's page gets to draw with: its subject, lessons and the app's helpers. */
const pageCtx = (subject) => ({
  meta,
  subject,
  modules: subject.modules,
  lessons: subject.lessons,
  loadLesson: (id) => loadLesson(subject, id),
  loadDigests: () => loadDigests(subject),
  fetch: (rel, init) => fetch(new URL(rel, BASE_URL).href, init),
  esc,
  plain,
  icon,
});

/** Fetch the next lesson while the reader is busy with this one, so moving on is instant. */
function prefetch(entry) {
  if (!entry || cache.has(lessonKey(entry))) return;
  const later = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 1200));
  later(() => loadLesson(entry.subject, entry.id));
}

// ── shell ───────────────────────────────────────────────────────────────────

// A row of cells with one about to be added: the default mark. A site sets its own with meta.logo (inline SVG).
const LOGO = meta.logo ?? SITE_LOGO;
const brandTitle = `${meta.title}${meta.tagline ? `, ${meta.tagline}` : ''}`;

const isMac = /Mac|iPhone|iPad/.test(navigator.platform);

$('#app').innerHTML = `
  <button class="skip-link" id="skip-link" type="button">Skip to main content</button>
  <header class="topbar">
    <button class="icon-btn menu-btn" id="menu-btn" type="button" aria-label="Open the menu" aria-expanded="false" aria-controls="sidebar">${icon('menu', { size: 19 })}</button>
    <a class="brand" href="${routeHref('#/')}" aria-label="${esc(brandTitle)}: all subjects">${LOGO}<span class="brand__name">${esc(meta.title)}${meta.tagline ? `<span>, ${esc(meta.tagline)}</span>` : ''}</span></a>
    <a class="top-link" href="${routeHref('#/')}">${icon('home', { size: 15 })}<span>Subjects</span></a>
    <span class="top-pages" id="top-pages"></span>
    <button class="search-btn" id="search-open" type="button" aria-label="Search every subject">
      ${icon('search', { size: 15 })}<span>Search lessons and concepts…</span><kbd>${isMac ? '⌘K' : 'Ctrl K'}</kbd>
    </button>
    <button class="icon-btn" id="theme-btn" type="button"></button>
  </header>

  <div class="body">
    <aside class="sidebar" id="sidebar" aria-label="Subjects and lessons">
      <div class="sidebar__head">
        <span class="eyebrow" id="tree-title"></span>
        <span class="sidebar__meta" id="tree-meta"></span>
        <button class="icon-btn drawer-close" id="drawer-close" type="button" aria-label="Close the menu">${icon('close', { size: 17 })}</button>
      </div>
      <nav class="tree" id="tree"></nav>
      <section class="progress" id="progress"></section>
    </aside>
    <div class="backdrop" id="backdrop"></div>

    <main class="main" id="lesson-view" tabindex="-1">
      <div class="lesson-head" id="head"></div>
      <section class="card stage">
        <div class="hud" id="hud"></div>
        <div class="stage__tools">
          <button class="tool" id="replay" type="button" title="Replay this step (R)">${icon('replay', { size: 14 })}<span>Replay</span></button>
          <button class="tool tool--whole" id="whole" type="button" title="Show the whole diagram" aria-pressed="false">${icon('expand', { size: 14 })}<span>Whole</span></button>
          <button class="tool" id="pause" type="button" title="Pause the traffic (Space)"></button>
        </div>
        <div class="stage__canvas" id="canvas"></div>
        <div class="legend" id="legend"></div>
      </section>
      <section class="card timeline" id="timeline"></section>
    </main>

    <aside class="rail" id="rail">
      <section class="card guide" id="guide"></section>
      <section class="card goals" id="goals"></section>
    </aside>

    <main class="home" id="home-view" tabindex="-1" hidden></main>
  </div>

  <div class="search" id="search" hidden>
    <div class="search__box" role="dialog" aria-modal="true" aria-label="Search every subject">
      <div class="search__field">${icon('search', { size: 17 })}<input id="search-input" type="search" placeholder="Search lessons, steps and terms" autocomplete="off" spellcheck="false" /><kbd>Esc</kbd></div>
      <div class="search__scope" id="search-scope" hidden></div>
      <ul class="search__results" id="search-results"></ul>
    </div>
  </div>
  <div class="sr-only" id="announce" aria-live="polite"></div>`;

const stage = new Stage($('#canvas'));

// ── menu ────────────────────────────────────────────────────────────────────

const tick = () => `<span class="tick">${icon('check', { size: 11, stroke: 3 })}</span>`;

/** The top bar's page links: the current subject's pages (none on the home page). */
let navFor = false;
function renderNav(subject) {
  if (navFor === subject) return;
  navFor = subject;
  $('#top-pages').innerHTML = (subject?.pages ?? [])
    .filter((p) => p.nav !== false)
    .map((p) => `<a class="top-link" data-page-id="${p.id}" href="${routeHref(`#/${subject.id}/${p.id}`)}">${icon(p.icon ?? 'file', { size: 15 })}<span>${esc(p.title)}</span></a>`)
    .join('');
}

/** The menu: the current subject's modules, or the list of subjects when outside one. */
let treeFor = false; // false: not drawn yet; null: the subject list; else a subject
function renderTree(subject) {
  subject ??= null;
  if (treeFor === subject) return;
  treeFor = subject;
  $('#tree-title').textContent = subject ? subject.title : 'Subjects';
  $('#tree-meta').textContent = subject ? count(subject.lessons.length, 'lesson') : count(subjects.length, 'subject');
  $('#tree').innerHTML = subject
    ? `<a class="tree__up" href="${routeHref('#/')}">${icon('left', { size: 13 })}<span>All subjects</span></a>` +
      subject.modules
        .map(
          (m) => `
    <section class="mod" data-mod="${m.id}">
      <button class="mod__head" type="button" data-mod="${m.id}" aria-expanded="false">
        ${icon('chevron', { size: 14, stroke: 2.4, cls: 'mod__chev' })}
        <span class="mod__dot tone-${m.tone}"></span>
        <span class="mod__title">${m.num} · ${esc(m.title)}</span>
        <span class="mod__count"></span>
      </button>
      <ul class="mod__lessons">
        ${m.lessons.map((l) => `<li data-lesson="${l.id}"${l.planned ? ' class="is-planned"' : ''}><a href="${routeHref(`#/${subject.id}/${l.id}/1`)}">${tick()}<span>${esc(l.title)}</span></a></li>`).join('')}
      </ul>
    </section>`,
        )
        .join('')
    : `<ul class="tree__subjects">${subjects
        .map((s) => `<li data-subject="${s.id}"><a href="${routeHref(`#/${s.id}`)}"><span class="mod__dot tone-${s.tone ?? 'slate'}"></span><span class="mod__title">${esc(s.title)}</span><span class="mod__count"></span></a></li>`)
        .join('')}</ul>`;
  $('#progress').innerHTML = `
    <div class="progress__row"><span class="eyebrow">Progress</span><span class="progress__pct"></span></div>
    <div class="bar"><span></span></div>
    <div class="progress__actions">
      <button class="progress__btn" id="export-progress" type="button" title="Download progress backup">Export</button>
      <button class="progress__btn" id="import-progress" type="button" title="Restore progress from a JSON backup">Import</button>
      <input id="import-file" type="file" accept=".json,application/json" hidden />
    </div>`;
  $('#export-progress').onclick = exportProgress;
  $('#import-progress').onclick = () => $('#import-file').click();
  $('#import-file').onchange = (e) => importProgress(e.target.files?.[0]);
}

function exportProgress() {
  const data = {};
  for (const l of lessons) {
    const key = lessonKey(l);
    const p = progress.get(key);
    if (p) data[key] = p;
    const q = quizProgress.get(key);
    if (q) data[`quiz:${key}`] = q;
  }
  const json = JSON.stringify({ site: meta.id, exportedAt: new Date().toISOString(), entries: data }, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `${meta.id}-progress.json` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  $('#announce').textContent = 'Progress exported.';
}

async function importProgress(file) {
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    const entries = parsed?.entries ?? parsed;
    if (!entries || typeof entries !== 'object') throw new Error('Invalid format');
    let imported = 0;
    const validKeys = new Set(lessons.map(lessonKey));
    for (const [k, v] of Object.entries(entries)) {
      if (!v || typeof v !== 'object') continue;
      if (validKeys.has(k) && typeof v.step === 'number') {
        const cur = progress.get(k);
        const merged = { step: v.step, done: !!(v.done || cur?.done), at: Math.max(v.at || 0, cur?.at || 0) || Date.now() };
        store.set(k, merged);
        imported++;
      } else if (k.startsWith('quiz:') && validKeys.has(k.slice(5)) && Array.isArray(v.picks)) {
        store.set(k, v);
      }
    }
    reloadProgress();
    syncTree();
    if (state.lesson && state.entry) {
      quiz.entry = null;
      renderQuiz(state.lesson);
    } else if ($('#home-view') && !$('#home-view').hidden) {
      const r = resolveRoute();
      if (r.view === 'subject') renderSubject(r.subject);
      else if (r.view === 'home') renderHome();
    }
    $('#announce').textContent = `Imported progress for ${imported} lessons.`;
  } catch {
    $('#announce').textContent = 'Could not read that progress file.';
  } finally {
    $('#import-file').value = '';
  }
}

const doneIn = (list) => list.filter(isDone).length;
const pct = (done, all) => (all ? Math.round((done / all) * 100) : 0);

function syncTree(activePageId = null) {
  const subject = treeFor;
  if (subject) {
    for (const m of subject.modules) {
      const el = $(`.mod[data-mod="${m.id}"]`);
      const open = state.open.has(m.id);
      el.classList.toggle('is-open', open);
      $('.mod__head', el).setAttribute('aria-expanded', open);
      $('.mod__count', el).textContent = `${doneIn(m.lessons)}/${m.lessons.length}`;
      for (const l of m.lessons) {
        const li = $(`li[data-lesson="${l.id}"]`, el);
        const cur = l === state.entry;
        li.classList.toggle('is-current', cur);
        li.classList.toggle('is-done', isDone(l));
        const a = $('a', li);
        if (cur) a.setAttribute('aria-current', 'page');
        else a.removeAttribute('aria-current');
      }
    }
  } else {
    for (const s of subjects) $(`li[data-subject="${s.id}"] .mod__count`).textContent = `${doneIn(s.lessons)}/${s.lessons.length}`;
  }
  document.querySelectorAll('#top-pages a[data-page-id]').forEach((a) => {
    if (a.dataset.pageId === activePageId) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  const scope = subject ? subject.lessons : lessons;
  const done = doneIn(scope);
  $('.progress__pct').textContent = `${done} / ${scope.length}`;
  $('.bar span').style.width = `${pct(done, scope.length)}%`;
}

$('#tree').addEventListener('click', (e) => {
  const head = e.target.closest('.mod__head');
  if (head) {
    const id = head.dataset.mod;
    state.open.has(id) ? state.open.delete(id) : state.open.add(id);
    syncTree();
  } else if (e.target.closest('a')) setDrawer(false);
});

// ── lesson view ─────────────────────────────────────────────────────────────

function renderHead(lesson, entry) {
  $('#head').innerHTML = `
    <div class="crumb"><a href="${routeHref(`#/${entry.subject.id}`)}">${esc(entry.subject.title)}</a> <span>/</span> ${entry.module.num} · ${esc(entry.module.title)} <span>/</span> Lesson ${entry.index} of ${entry.of}</div>
    <div class="lesson-head__row">
      <h1>${esc(lesson.title)}</h1>
      <div class="tags">
        <span class="tag">${icon('clock', { size: 13 })}${lesson.minutes} min</span>
        <span class="tag">${icon('signal', { size: 13 })}${LEVELS[lesson.level] ?? lesson.level}</span>
        <span class="tag">${icon('list', { size: 13 })}${lesson.steps.length} steps</span>
        <button class="tag tag--btn share-btn" type="button" data-share="${entry.subject.id}/${entry.id}/" title="Share a link to this step">${icon('share', { size: 13 })}<span>Share</span></button>
      </div>
    </div>
    <p class="subtitle">${lesson.summary}</p>`;
}

function renderLegend(lesson) {
  $('#legend').innerHTML = (lesson.legend ?? [])
    .map((item) => {
      const [kind, label] = Array.isArray(item) ? item : [item, KINDS[item]?.label];
      return KINDS[kind] ? `<span>${swatch(kind)}${esc(label)}</span>` : '';
    })
    .join('');
}

function renderTimeline(lesson) {
  $('#timeline').innerHTML = `
    <div class="timeline__head"><span class="eyebrow">In this lesson</span><span class="timeline__count" id="tl-count"></span></div>
    <ol class="timeline__steps" style="--n:${lesson.steps.length}">
      ${lesson.steps
        .map(
          (s, i) => `<li><button type="button" data-step="${i}" title="${esc(plain(s.title))}">
            <span class="dot tone-${CHAPTERS[s.chapter]?.tone ?? 'slate'}">${i + 1}</span><span class="timeline__label">${esc(s.short)}</span>
          </button></li>`,
        )
        .join('')}
    </ol>`;
}

$('#timeline').addEventListener('click', (e) => {
  const b = e.target.closest('[data-step]');
  if (b && state.entry) visitRoute(`#/${state.entry.subject.id}/${state.entry.id}/${+b.dataset.step + 1}`);
});

function renderGoals(lesson) {
  $('#goals').innerHTML = `
    <div class="eyebrow">You’ll learn</div>
    <ul>${lesson.goals.map((g) => `<li><span class="tick">${icon('check', { size: 11, stroke: 3 })}</span><span>${g.text}</span></li>`).join('')}</ul>`;
}

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
function formatMetric(def, raw) {
  const v = raw && typeof raw === 'object' ? raw.v : raw;
  if (v == null) return '–';
  if (typeof v !== 'number') return String(v);
  const n = Math.abs(v) >= 10000 ? compact.format(v) : v.toLocaleString('en', { maximumFractionDigits: 2 });
  if (!def.unit) return n;
  return def.unit === '%' || def.unit === '×' ? `${n}${def.unit}` : `${n} ${def.unit}`;
}

function renderHud(lesson) {
  $('#hud').innerHTML = lesson.metrics
    .map((m) => `<div class="chip" data-k="${m.key}"><span class="chip__label">${esc(m.label)}</span><span class="chip__value">–</span></div>`)
    .join('');
  state.metrics = {};
}

function syncHud(lesson, values, animate) {
  for (const def of lesson.metrics) {
    const chip = $(`.chip[data-k="${def.key}"]`);
    const raw = values?.[def.key];
    const v = raw && typeof raw === 'object' ? raw.v : raw;
    const before = state.metrics[def.key];
    let tone = raw && typeof raw === 'object' ? raw.tone : null;
    if (!tone && def.better && typeof v === 'number' && typeof before === 'number' && v !== before) {
      tone = v < before === (def.better === 'lower') ? 'good' : 'bad';
    }
    chip.dataset.tone = tone ?? 'none';
    $('.chip__value', chip).textContent = formatMetric(def, raw);
    if (animate && before !== undefined && before !== v) {
      chip.classList.remove('is-changed');
      void chip.offsetWidth;
      chip.classList.add('is-changed');
    }
    state.metrics[def.key] = v;
  }
}

const changeRow = (text) => {
  const kind = text.startsWith('+') ? 'add' : /^[−-]/.test(text) ? 'del' : 'mod';
  return `<li class="chg chg--${kind}"><b>${{ add: '+', del: '−', mod: '~' }[kind]}</b><span>${text.slice(1).trim()}</span></li>`;
};
const BLOCK = /^<(p|ul|ol|table|div|figure|pre|h\d)\b/i;

function renderGuide(lesson, entry, i, direction) {
  const step = lesson.steps[i];
  const total = lesson.steps.length;
  const chapter = CHAPTERS[step.chapter] ?? CHAPTERS.setup;
  const last = i === total - 1;
  const { subject } = entry;
  const next = nextLesson(subject, entry.id);
  const nextLabel = last ? (next ? `Next lesson: ${next.title}` : `Finish: back to ${subject.title}`) : `Next: ${lesson.steps[i + 1].short}`;
  const callout = step.callout
    ? `<div class="callout callout--${step.callout.kind}">
        <div class="callout__icon">${icon(CALLOUTS[step.callout.kind].icon, { size: 16 })}</div>
        <div><div class="callout__title">${CALLOUTS[step.callout.kind].title}</div><p>${step.callout.text}</p></div>
      </div>`
    : '';
  const changes = step.changes?.length ? `<div class="changes"><div class="eyebrow">What changed</div><ul>${step.changes.map(changeRow).join('')}</ul></div>` : '';

  $('#guide').innerHTML = `
    <div class="guide__meta"><span class="eyebrow">Step ${i + 1} / ${total}</span><span class="chapter tone-${chapter.tone}">${chapter.label}</span></div>
    <div class="guide__content" style="--slide:${direction * 28}px">
      <h2>${step.title}</h2>
      <div class="guide__body">${step.body.map((b) => (BLOCK.test(b) ? b : `<p>${b}</p>`)).join('')}</div>
      ${last && lesson.quiz?.length ? '<div class="quiz" id="quiz"></div>' : ''}
      ${callout}${changes}
    </div>
    <div class="guide__nav">
      <button class="btn btn--ghost" id="back" type="button" ${i === 0 ? 'disabled' : ''}>${icon('left', { size: 15 })}Back</button>
      <button class="btn btn--main" id="next" type="button" title="${esc(nextLabel)}"><span>${esc(nextLabel)}</span>${icon(last && !next ? 'check' : 'right', { size: 15 })}</button>
    </div>
    <div class="guide__hint"><kbd>←</kbd> <kbd>→</kbd> step · <kbd>R</kbd> replay · <kbd>Space</kbd> pause</div>`;
  $('#back').onclick = () => visitRoute(`#/${subject.id}/${entry.id}/${i}`);
  $('#next').onclick = () => (last ? visitRoute(next ? `#/${subject.id}/${next.id}/1` : `#/${subject.id}`) : visitRoute(`#/${subject.id}/${entry.id}/${i + 2}`));
  if (last && lesson.quiz?.length) renderQuiz(lesson);

  $('#goals')
    .querySelectorAll('li')
    .forEach((li, g) => li.classList.toggle('is-hit', i + 1 >= lesson.goals[g].step));
  document.querySelectorAll('.timeline__steps li').forEach((li, s) => {
    li.classList.toggle('is-current', s === i);
    li.classList.toggle('is-done', s < i);
    const btn = $('button', li);
    if (s === i) btn?.setAttribute('aria-current', 'step');
    else btn?.removeAttribute('aria-current');
  });
  $('#tl-count').textContent = `Step ${i + 1} of ${total}`;
  $('.timeline__steps li.is-current')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

// ── check yourself ──────────────────────────────────────────────────────────
// A few questions on the recap step. Recalling an idea does more for memory than
// reading it again, so the lesson ends by asking instead of telling.

const quiz = { entry: null, lesson: null, at: 0, picks: [] };

function renderQuiz(lesson) {
  if (quiz.entry !== state.entry || quiz.lesson !== lesson) {
    const saved = state.entry ? quizProgress.get(lessonKey(state.entry)) : null;
    const valid = saved && Array.isArray(saved.picks) && saved.total === lesson.quiz.length;
    Object.assign(quiz, {
      entry: state.entry,
      lesson,
      at: valid ? Math.min(lesson.quiz.length, Math.max(0, saved.at ?? 0)) : 0,
      picks: valid ? [...saved.picks] : [],
    });
  }
  const host = $('#quiz');
  if (!host) return;
  const total = lesson.quiz.length;
  if (quiz.at >= total) {
    const right = quiz.picks.filter((p, n) => p === lesson.quiz[n].answer).length;
    const missed = lesson.quiz.map((item, n) => ({ item, n, pick: quiz.picks[n] })).filter((x) => x.pick !== x.item.answer);
    host.innerHTML = `
      <div class="quiz__head"><span class="eyebrow">Check yourself</span><span class="quiz__count">${right} of ${total} right</span></div>
      <p class="quiz__q">${right === total ? 'All of them. This lesson has stuck.' : 'Review the questions you missed below, or revisit the steps to lock them in.'}</p>
      ${
        missed.length
          ? `<ul class="quiz__review">${missed
              .map(
                ({ item, n, pick }) => `<li>
                <div class="quiz__review-q">Q${n + 1}. ${item.q}</div>
                <div class="quiz__review-a"><b>Answer:</b> ${item.options[item.answer]}${pick != null ? ` <span>(you picked ${'ABCD'[pick]})</span>` : ''}</div>
                <div class="quiz__review-why">${item.why}</div>
              </li>`,
              )
              .join('')}</ul>`
          : ''
      }
      <button class="btn btn--ghost quiz__again" type="button" data-quiz="again">${icon('replay', { size: 14 })}Try again</button>`;
    return;
  }
  const item = lesson.quiz[quiz.at];
  const pick = quiz.picks[quiz.at];
  const answered = pick != null;
  host.innerHTML = `
    <div class="quiz__head"><span class="eyebrow">Check yourself</span><span class="quiz__count">${quiz.at + 1} / ${total}</span></div>
    <p class="quiz__q">${item.q}</p>
    <div class="quiz__options">${item.options
      .map((o, n) => {
        const cls = !answered ? '' : n === item.answer ? ' is-right' : n === pick ? ' is-wrong' : ' is-off';
        return `<button type="button" class="quiz__opt${cls}" data-opt="${n}" ${answered ? 'disabled' : ''}><span class="quiz__letter">${'ABCD'[n]}</span><span>${o}</span></button>`;
      })
      .join('')}</div>
    ${
      answered
        ? `<div class="quiz__why ${pick === item.answer ? 'is-right' : 'is-wrong'}"><b>${pick === item.answer ? 'Right.' : 'Not quite.'}</b> ${item.why}</div>
           <button class="btn btn--ghost quiz__next" type="button" data-quiz="next">${quiz.at === total - 1 ? 'See the result' : 'Next question'}${icon('right', { size: 14 })}</button>`
        : ''
    }`;
}

$('#guide').addEventListener('click', (e) => {
  if (!state.lesson?.quiz) return;
  const opt = e.target.closest('.quiz__opt');
  const act = e.target.closest('[data-quiz]')?.dataset.quiz;
  if (opt) quiz.picks[quiz.at] = +opt.dataset.opt;
  else if (act === 'next') quiz.at++;
  else if (act === 'again') Object.assign(quiz, { at: 0, picks: [] });
  else return;
  if (state.entry) saveQuizProgress(state.entry, state.lesson, quiz);
  renderQuiz(state.lesson);
  (act ? $('#quiz') : $('.quiz__why'))?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
});

function syncPause() {
  $('#pause').innerHTML = stage.paused ? `${icon('play', { size: 14 })}<span>Play</span>` : `${icon('pause', { size: 14 })}<span>Pause</span>`;
}
$('#pause').onclick = () => {
  stage.setPaused(!stage.paused);
  syncPause();
};
$('#replay').onclick = () => stage.replay();
syncPause();
// a phone pans a diagram it can't fit legibly; this shows all of it, small, and a tap zooms back in
$('#whole').onclick = () => {
  stage.setWhole(!stage.whole);
  $('#whole').setAttribute('aria-pressed', stage.whole);
};
$('#canvas').addEventListener('click', () => $('#whole').setAttribute('aria-pressed', stage.whole));

// ── home (the site's subjects) and subject maps ─────────────────────────────

const lessonLink = (l) => {
  const q = quizProgress.get(lessonKey(l));
  const score = q && q.at >= q.total && q.total > 0 ? `<span class="map__score" title="Quiz score">${q.score}/${q.total}</span>` : '';
  return `<li class="${isDone(l) ? 'is-done' : ''}${l.planned ? ' is-planned' : ''}"><a href="${routeHref(`#/${l.subject.id}/${l.id}/1`)}">${tick()}<span>${esc(l.title)}</span>${score}${icon('right', { size: 13, cls: 'map__go' })}</a></li>`;
};

/** Where to pick up: the lesson of these opened last, else the first written one. */
function startOf(list) {
  let resume = null;
  for (const l of list) {
    const p = progress.get(lessonKey(l));
    if (p?.at && !l.planned && (!resume || p.at > resume.p.at)) resume = { l, p };
  }
  if (resume) return `<a class="btn btn--main" href="${routeHref(`#/${resume.l.subject.id}/${resume.l.id}/${(resume.p.step ?? 0) + 1}`)}"><span>Continue: ${esc(resume.l.title)}</span>${icon('right', { size: 15 })}</a>`;
  const first = list.find((l) => !l.planned);
  return first ? `<a class="btn btn--main" href="${routeHref(`#/${first.subject.id}/${first.id}/1`)}"><span>Start with “${esc(first.title)}”</span>${icon('right', { size: 15 })}</a>` : '';
}

const chapterKey = () =>
  `<ul class="hero__chapters">${Object.values(CHAPTERS)
    .map((c) => `<li><span class="chapter tone-${c.tone}">${c.label}</span></li>`)
    .join('')}<li class="hero__note">Each step is tagged with the part it plays.</li></ul>`;

function renderSources(subject) {
  if (!subject.sources?.length) return '';
  return `
    <section class="card sources" aria-label="Sources and references">
      <div class="sources__head"><span class="eyebrow">Sources &amp; ground truth</span></div>
      <ul class="sources__list">
        ${subject.sources
          .map(
            (src) => `<li>
            <span class="sources__title">${src.url ? `<a href="${esc(src.url)}" target="_blank" rel="noopener noreferrer">${esc(src.title)}</a>` : esc(src.title)}${src.author ? ` <span class="sources__author">by ${esc(src.author)}</span>` : ''}</span>
            ${src.detail ? `<span class="sources__detail">${esc(src.detail)}</span>` : ''}
          </li>`,
          )
          .join('')}
      </ul>
    </section>`;
}

function renderHome() {
  const hero = meta.hero ?? {};
  const done = doneIn(lessons);
  $('#home-view').innerHTML = `
    <section class="hero">
      <div class="eyebrow">${esc(hero.eyebrow ?? 'Interactive courses')}</div>
      <h1>${esc(hero.title ?? meta.title)}</h1>
      <p>${hero.text ?? ''} ${count(subjects.length, 'subject')}, ${count(lessons.length, 'lesson')}.</p>
      <div class="hero__row">${startOf(lessons)}<button class="btn btn--ghost share-btn" type="button" data-share="" title="Share a link to this">${icon('share', { size: 15 })}<span>Share</span></button><span class="hero__meta">${done} of ${count(lessons.length, 'lesson')} finished</span></div>
      ${chapterKey()}
    </section>
    <section class="subjects">${subjects
      .map((s, i) => {
        const finished = doneIn(s.lessons);
        return `<a class="card subject-card" href="${routeHref(`#/${s.id}`)}">
        <header><span class="map__num tone-${s.tone ?? 'slate'}">${s.logo ?? String(i + 1).padStart(2, '0')}</span><div><h2>${esc(s.title)}</h2><p>${esc(s.blurb ?? '')}</p></div></header>
        <div class="subject-card__meta"><span>${LEVELS[s.level] ?? ''}</span><span>${count(s.modules.length, 'module')} · ${count(s.lessons.length, 'lesson')}</span><span>${finished} / ${s.lessons.length} done</span></div>
        <div class="bar"><span style="width:${pct(finished, s.lessons.length)}%"></span></div>
      </a>`;
      })
      .join('')}</section>`;
}

function renderSubject(subject) {
  const primary = subject.sources?.[0];
  const based = primary ? `Based on ${primary.url ? `<a href="${esc(primary.url)}" target="_blank" rel="noopener noreferrer">${esc(primary.title)}</a>` : esc(primary.title)}${primary.author ? ` by ${esc(primary.author)}` : ''}.` : '';
  $('#home-view').innerHTML = `
    <section class="hero">
      <div class="eyebrow"><a href="${routeHref('#/')}">${esc(meta.title)}</a> · ${LEVELS[subject.level] ?? 'Subject'}${subject.tagline ? ` · ${esc(subject.tagline)}` : ''}</div>
      <h1>${esc(subject.title)}</h1>
      <p>${esc(subject.blurb ?? '')} ${count(subject.modules.length, 'module')}, ${count(subject.lessons.length, 'lesson')}.</p>
      ${based ? `<p class="hero__source">${based}</p>` : ''}
      <div class="hero__row">${startOf(subject.lessons)}<button class="btn btn--ghost share-btn" type="button" data-share="${subject.id}/" title="Share a link to this">${icon('share', { size: 15 })}<span>Share</span></button><span class="hero__meta">${doneIn(subject.lessons)} of ${count(subject.lessons.length, 'lesson')} finished</span></div>
      ${chapterKey()}
    </section>
    <section class="map">
      ${subject.modules
        .map(
          (m) => `
        <article class="card map__mod">
          <header><span class="map__num tone-${m.tone ?? 'slate'}">${m.num}</span><div><h2>${esc(m.title)}</h2><p>${esc(m.blurb ?? '')}</p></div></header>
          <ol>${m.lessons.map(lessonLink).join('')}</ol>
        </article>`,
        )
        .join('')}
    </section>
    ${subject.pages
      .filter((p) => p.card !== false)
      .map(
        (p) => `<a class="card page-card" href="${routeHref(`#/${subject.id}/${p.id}`)}">
      <span class="map__num tone-ink">${icon(p.icon ?? 'file', { size: 18 })}</span>
      <div><h2>${esc(p.title)}</h2><p>${esc(p.blurb ?? '')}</p></div>
      ${icon('right', { size: 16 })}
    </a>`,
      )
      .join('')}
    ${renderSources(subject)}`;
}

// ── routing ─────────────────────────────────────────────────────────────────

function go(subjectId, lessonId, step) {
  location.hash = `#/${subjectId}/${lessonId}/${step + 1}`;
}

/**
 * What the hash asks for: home, a subject's map, one of its lessons at a step, or one of
 * its pages (with an anchor). An unknown subject is home; an unknown rest is its map.
 */
function parseRoute() {
  const m = /^#\/([\w-]+)(?:\/([\w-]+)(?:\/([\w-]+))?)?$/.exec(location.hash);
  const subject = m ? findSubject(m[1]) : null;
  if (!subject) return { view: 'home', subject: null };
  if (m[2] && findLesson(subject.id, m[2]) && /^\d*$/.test(m[3] ?? '')) return { view: 'lesson', subject, lessonId: m[2], step: Math.max(0, (+m[3] || 1) - 1) };
  const page = m[2] ? findPage(subject.id, m[2]) : null;
  if (page) return { view: 'page', subject, page, anchor: m[3] ?? null };
  return { view: 'subject', subject };
}

/** Resolve either a `#/...` hash route (dev, legacy links, test driver) or a clean path route (built site). */
function resolveRoute() {
  if (location.hash.startsWith('#/')) return { ...parseRoute(), key: location.hash };
  if (!PATH_MODE) return { view: 'home', subject: null, key: '#/' };
  const rel = location.pathname.startsWith(BASE_PATH) ? location.pathname.slice(BASE_PATH.length) : location.pathname.replace(/^\//, '');
  const seg = rel.split('/').filter(Boolean);
  const frag = location.hash.replace(/^#/, '');
  const subject = seg[0] ? findSubject(seg[0]) : null;
  if (!subject) return { view: 'home', subject: null, key: '#/' };
  if (seg[1] && findLesson(subject.id, seg[1])) {
    const rawStep = seg[2] && /^\d+$/.test(seg[2]) ? seg[2] : /^\d+$/.test(frag) ? frag : '';
    const key = rawStep ? `#/${subject.id}/${seg[1]}/${rawStep}` : `#/${subject.id}/${seg[1]}`;
    return { view: 'lesson', subject, lessonId: seg[1], step: Math.max(0, (+rawStep || 1) - 1), key };
  }
  const page = seg[1] ? findPage(subject.id, seg[1]) : null;
  if (page) {
    const anchor = seg[2] || frag || null;
    return { view: 'page', subject, page, anchor, key: `#/${subject.id}/${page.id}${anchor ? `/${anchor}` : ''}` };
  }
  return { view: 'subject', subject, key: `#/${subject.id}` };
}

function visitRoute(hash) {
  if (!PATH_MODE) {
    location.hash = hash;
    return;
  }
  const target = routeHref(hash);
  if (target !== location.pathname + location.hash) history.pushState(null, '', target);
  window.dispatchEvent(new Event('anycourse:navigate'));
  route();
}

function syncMeta(title, description, canonicalPath) {
  document.title = title;
  const desc = document.querySelector('meta[name="description"]');
  if (desc && description) desc.content = plain(description);
  const canon = document.querySelector('link[rel="canonical"]');
  if (canon && meta.url) canon.href = meta.url.replace(/\/?$/, '/') + canonicalPath;
}

let routeToken = 0;
let lastPath = location.pathname;

/** Render the current route, then mark the page ready for it (tests and tools wait on this). */
async function route() {
  lastPath = location.pathname;
  const mine = routeToken + 1;
  const key = await render();
  if (routeToken !== mine) return; // a newer route took over
  document.documentElement.dataset.ready = key;
  performance.mark(`ready ${key}`);
  window.dispatchEvent(new Event('anycourse:ready'));
}

/** Packet kinds: the engine's, plus the subject's own while one is on screen. */
let kindsFor = false;
function useSubject(subject) {
  state.subject = subject;
  if (kindsFor !== subject) {
    useKinds(subject?.kinds);
    kindsFor = subject;
  }
  renderNav(subject);
}

async function render() {
  const r = resolveRoute();
  const token = ++routeToken;
  const home = r.view !== 'lesson';
  document.documentElement.dataset.view = r.view === 'page' ? 'page' : home ? 'home' : 'lesson';
  $('#home-view').hidden = !home;
  $('#lesson-view').hidden = home;
  $('#rail').hidden = home;
  useSubject(r.subject);
  if (home) {
    state.entry = null;
    stage.clear();
    stage.destroy();
    renderTree(r.subject);
    syncTree(r.view === 'page' ? r.page.id : null);
    const host = $('#home-view');
    if (r.view === 'page') {
      const { page, subject } = r;
      const key = `${subject.id}/${page.id}`;
      syncMeta(`${page.title} · ${subject.title} · ${brandTitle}`, page.blurb ?? subject.blurb, `${subject.id}/${page.id}/`);
      if (host.dataset.page !== key) {
        host.innerHTML = '<p class="page__loading">Loading…</p>';
        const mod = await loadPage(page);
        if (token !== routeToken) return r.key;
        await mod.render(host, pageCtx(subject));
        if (token !== routeToken) return r.key;
        host.dataset.page = key;
      }
      const target = r.anchor ? document.getElementById(`${page.id}-${r.anchor}`) : null;
      if (target) target.scrollIntoView({ block: 'start' });
      else host.scrollTo?.(0, 0);
      return r.key;
    }
    host.dataset.page = r.subject ? r.subject.id : 'home';
    if (r.subject) renderSubject(r.subject);
    else renderHome();
    host.scrollTo?.(0, 0);
    syncMeta(
      r.subject ? `${r.subject.title} · ${brandTitle}` : meta.hero?.title ? `${brandTitle}: ${meta.hero.title}` : brandTitle,
      r.subject ? r.subject.blurb : meta.hero?.text,
      r.subject ? `${r.subject.id}/` : '',
    );
    return r.key;
  }

  const entry = findLesson(r.subject, r.lessonId);
  const lesson = await loadLesson(r.subject, r.lessonId);
  if (token !== routeToken) return r.key;
  renderTree(entry.subject);
  if (!lesson) {
    $('#head').innerHTML = `<div class="crumb"><a href="${routeHref(`#/${entry.subject.id}`)}">${esc(entry.subject.title)}</a> <span>/</span> ${entry.module.num} · ${esc(entry.module.title)}</div><h1>${esc(entry.title)}</h1><p class="subtitle">This lesson isn’t written yet.</p>`;
    for (const id of ['hud', 'legend', 'timeline', 'guide', 'goals']) $(`#${id}`).innerHTML = '';
    stage.clear();
    // forget the lesson shown before, so returning to it renders it afresh (B53)
    Object.assign(state, { entry, lesson: null, step: 0 });
    syncTree();
    syncMeta(`${entry.title} · ${entry.subject.title} · ${brandTitle}`, entry.subject.blurb, `${entry.subject.id}/`);
    return r.key;
  }

  const step = Math.min(lesson.steps.length - 1, r.step);
  const fresh = entry !== state.entry;
  const direction = fresh ? 0 : Math.sign(step - state.step);
  state.entry = entry;
  state.lesson = lesson;
  state.step = step;
  saveProgress(entry, step, step === lesson.steps.length - 1);

  if (fresh) {
    state.open = new Set([entry.module.id]);
    renderHead(lesson, entry);
    renderLegend(lesson);
    renderTimeline(lesson);
    renderHud(lesson);
    renderGoals(lesson);
    stage.clear();
    stage.frame(lesson.steps.map((s) => s.scene));
  }
  const s = lesson.steps[step];
  // opened mid-way: a narrow screen pans to what this step changed, not to the whole diagram
  stage.goTo(s.scene, `Diagram: ${plain(s.title)}`, fresh ? (lesson.steps[step - 1]?.scene ?? null) : undefined);
  renderGuide(lesson, entry, step, direction);
  if (!fresh) keepGuideInView();
  syncHud(lesson, s.metrics, !fresh);
  syncTree();
  syncMeta(`${lesson.title} · ${entry.subject.title} · ${brandTitle}`, lesson.summary, `${entry.subject.id}/${entry.id}/`);
  prefetch(nextLesson(entry.subject, entry.id));
  if (fresh) $(`#tree li[data-lesson="${entry.id}"]`)?.scrollIntoView({ block: 'nearest' });
  return r.key;
}

window.addEventListener('hashchange', route);
window.addEventListener('popstate', () => {
  if (location.pathname === lastPath) return;
  lastPath = location.pathname;
  route();
});

// Intercept internal route links when running in path mode so navigation stays instant and SPA-smooth.
document.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest('a[href]');
  if (!a || a.target || a.hasAttribute('download')) return;
  const raw = a.getAttribute('href');
  if (!raw || raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('mailto:')) return;
  if (raw.startsWith('#/')) {
    if (!PATH_MODE) return;
    e.preventDefault();
    visitRoute(raw);
    return;
  }
  if (!PATH_MODE) return;
  const url = new URL(raw, location.href);
  if (url.origin === location.origin && url.pathname.startsWith(BASE_PATH)) {
    e.preventDefault();
    const next = url.pathname + url.hash;
    if (next !== location.pathname + location.hash) history.pushState(null, '', next);
    window.dispatchEvent(new Event('anycourse:navigate'));
    route();
  }
});

// ── sharing ─────────────────────────────────────────────────────────────────

/**
 * The link a Share button gives: the page scripts/share.mjs writes for this subject,
 * lesson or page at a real path (social sites never see what follows #, so a hash link
 * would show the same card everywhere), which then opens the app here. A lesson's link
 * keeps the step: <site>/kafka/the-log/#3.
 */
function shareUrl(path) {
  const r = resolveRoute();
  const step = r.view === 'lesson' && path && r.step > 0 ? `#${r.step + 1}` : '';
  return new URL(path, BASE_URL).href + step;
}

/** Phones get the system share sheet; elsewhere the link is copied, and the button says so. */
async function share(btn) {
  const url = shareUrl(btn.dataset.share);
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ title: document.title, url });
    } catch {} // cancelled
    return;
  }
  let copied = false;
  try {
    await navigator.clipboard.writeText(url);
    copied = true;
  } catch {
    const t = Object.assign(document.createElement('textarea'), { value: url });
    document.body.append(t);
    t.select();
    copied = document.execCommand('copy');
    t.remove();
  }
  const said = copied ? 'Link copied' : url;
  $('#announce').textContent = '';
  requestAnimationFrame(() => ($('#announce').textContent = copied ? `Link copied: ${url}` : `Copy this link: ${url}`));
  btn.dataset.html ??= btn.innerHTML;
  btn.innerHTML = `${icon(copied ? 'check' : 'share', { size: btn.classList.contains('tag') ? 13 : 15 })}<span>${esc(said)}</span>`;
  btn.classList.add('is-copied');
  clearTimeout(btn.timer);
  btn.timer = setTimeout(() => {
    btn.innerHTML = btn.dataset.html;
    btn.classList.remove('is-copied');
  }, 2000);
}
document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-share]');
  if (btn) share(btn);
});

// ── theme ───────────────────────────────────────────────────────────────────

const themeBtn = $('#theme-btn');
const theme = () => document.documentElement.dataset.theme;
function syncTheme() {
  const dark = theme() === 'dark';
  themeBtn.innerHTML = icon(dark ? 'sun' : 'moon', { size: 17 });
  themeBtn.setAttribute('aria-label', dark ? 'Switch to the light theme' : 'Switch to the dark theme');
  themeBtn.title = dark ? 'Light theme' : 'Dark theme';
  const tc = document.querySelector('meta[name="theme-color"]');
  if (tc) tc.content = dark ? '#0d0f13' : '#eceef2';
}
themeBtn.onclick = () => {
  const to = theme() === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = to;
  store.set('theme', to);
  syncTheme();
};
syncTheme();

// ── focus trap & skip link ──────────────────────────────────────────────────

const focusables = (root) => [...root.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter((el) => el.offsetParent !== null);
function trapFocus(e, container) {
  if (e.key !== 'Tab') return;
  const list = focusables(container);
  if (!list.length) return;
  const first = list[0];
  const last = list[list.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}

$('#skip-link').onclick = () => {
  const target = $('#lesson-view').hidden ? $('#home-view') : $('#lesson-view');
  target.focus({ preventScroll: false });
};

// ── drawer (narrow screens) ─────────────────────────────────────────────────

let drawerReturn = null;
function setDrawer(on) {
  const narrow = matchMedia('(max-width: 859px)').matches;
  if (on && narrow) drawerReturn = document.activeElement;
  document.documentElement.classList.toggle('is-drawer', on);
  $('#menu-btn').setAttribute('aria-expanded', on);
  for (const sel of ['.topbar', '#lesson-view', '#rail', '#home-view']) {
    const el = $(sel);
    if (el) el.inert = !!(on && narrow);
  }
  if (on && narrow) $('#drawer-close').focus();
  else if (!on && drawerReturn) {
    drawerReturn.focus?.();
    drawerReturn = null;
  }
}
$('#menu-btn').onclick = () => setDrawer(true);
$('#drawer-close').onclick = () => setDrawer(false);
$('#backdrop').onclick = () => setDrawer(false);

// ── search ──────────────────────────────────────────────────────────────────

const search = { index: null, hits: [], at: 0, scope: 'all', returnTo: null };

async function buildIndex() {
  const rows = new Map(lessons.map((l) => [l, { kind: 'Lesson', subjectId: l.subject.id, title: l.title, where: `${l.subject.title} · ${l.module.title}`, text: l.title, href: `#/${l.subject.id}/${l.id}/1` }]));
  const base = [...rows.values()];
  for (const s of subjects) {
    const srcText = (s.sources ?? []).map((x) => `${x.title} ${x.author ?? ''} ${x.detail ?? ''}`).join(' ');
    base.push({ kind: 'Subject', subjectId: s.id, title: s.title, where: meta.title, text: `${s.title} ${s.blurb ?? ''} ${srcText}`, href: `#/${s.id}` });
  }
  for (const p of pages) {
    const at = `#/${p.subject.id}/${p.id}`;
    base.push({ kind: 'Page', subjectId: p.subject.id, title: p.title, where: p.subject.title, text: `${p.title} ${p.blurb ?? ''}`, href: at });
    const mod = await loadPage(p).catch(() => null);
    for (const e of (await mod?.search?.(pageCtx(p.subject))) ?? []) base.push({ kind: 'Page', subjectId: p.subject.id, where: `${p.subject.title} · ${p.title}`, ...e, href: `${at}${e.anchor ? `/${e.anchor}` : ''}` });
  }
  search.index = base;
  const steps = [];
  const all = await Promise.all(subjects.map(loadDigests));
  subjects.forEach((s, si) =>
    all[si].forEach((d, i) => {
      const l = s.lessons[i];
      if (!d) return;
      rows.get(l).text += ` ${d.summary}`;
      d.steps.forEach((st, n) => {
        const terms = st.terms.map((t) => t.term);
        steps.push({ kind: 'Step', subjectId: s.id, title: st.title, where: `${s.title} · ${l.title}`, text: `${st.title} ${st.short} ${terms.join(' ')}`, terms, href: `#/${s.id}/${l.id}/${n + 1}` });
      });
    }),
  );
  search.index = [...base, ...steps];
  renderHits();
}

function highlight(str, words) {
  if (!words.length) return esc(str);
  const re = new RegExp(`(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
  return String(str)
    .split(re)
    .map((part, idx) => (idx % 2 === 1 ? `<mark>${esc(part)}</mark>` : esc(part)))
    .join('');
}

function scoreHit(e, q, words) {
  const t = e.title.toLowerCase();
  let s = e.kind === 'Subject' ? 12 : e.kind === 'Lesson' ? 8 : e.kind === 'Page' ? 6 : 0;
  if (t === q) s += 100;
  else if (t.startsWith(q)) s += 50;
  for (const w of words) {
    if (t.includes(w)) s += 20;
    if (e.terms?.some((term) => term.toLowerCase().includes(w))) s += 15;
  }
  return s;
}

function renderScope() {
  const host = $('#search-scope');
  if (!state.subject) {
    search.scope = 'all';
    host.hidden = true;
    return;
  }
  host.hidden = false;
  host.innerHTML = `
    <button type="button" class="${search.scope === 'all' ? 'is-on' : ''}" data-scope="all">All subjects</button>
    <button type="button" class="${search.scope === 'subject' ? 'is-on' : ''}" data-scope="subject">Only ${esc(state.subject.title)}</button>`;
}

function renderHits() {
  const q = $('#search-input').value.trim().toLowerCase();
  const words = q.split(/\s+/).filter(Boolean);
  let pool = search.index ?? [];
  if (search.scope === 'subject' && state.subject) pool = pool.filter((e) => e.subjectId === state.subject.id);
  if (words.length) {
    search.hits = pool
      .filter((e) => words.every((w) => e.text.toLowerCase().includes(w)))
      .sort((a, b) => scoreHit(b, q, words) - scoreHit(a, q, words))
      .slice(0, 40);
  } else {
    search.hits = pool.filter((e) => e.kind === 'Lesson').slice(0, 40);
  }
  search.at = Math.min(search.at, Math.max(0, search.hits.length - 1));
  $('#search-results').innerHTML = search.hits.length
    ? search.hits
        .map((h, i) => `<li><a href="${routeHref(h.href)}" class="${i === search.at ? 'is-on' : ''}" data-i="${i}"><span class="search__kind">${h.kind}</span><b>${highlight(h.title, words)}</b><span class="search__where">${esc(h.where)}</span></a></li>`)
        .join('')
    : `<li class="search__empty">Nothing matches “${esc(q)}”.</li>`;
  $('#search-results .is-on')?.scrollIntoView({ block: 'nearest' });
}

function setSearch(on) {
  if (on) search.returnTo = document.activeElement;
  $('#search').hidden = !on;
  for (const sel of ['.topbar', '.body']) {
    const el = $(sel);
    if (el) el.inert = on;
  }
  if (!on) {
    search.returnTo?.focus?.();
    search.returnTo = null;
    return;
  }
  search.at = 0;
  search.scope = state.subject ? 'subject' : 'all';
  $('#search-input').value = '';
  renderScope();
  if (!search.index) buildIndex();
  renderHits();
  $('#search-input').focus();
}
$('#search-open').onclick = () => setSearch(true);
$('#search').addEventListener('mousedown', (e) => e.target === $('#search') && setSearch(false));
$('#search-scope').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-scope]');
  if (!btn) return;
  search.scope = btn.dataset.scope;
  search.at = 0;
  renderScope();
  renderHits();
  $('#search-input').focus();
});
$('#search-input').addEventListener('input', () => {
  search.at = 0;
  renderHits();
});
$('#search-results').addEventListener('click', (e) => e.target.closest('a') && setSearch(false));

// ── keyboard and swipe ──────────────────────────────────────────────────────

/**
 * On a phone held upright the diagram is pinned at the top while the step text scrolls
 * under it. After a step change, bring the new text's start out from under the diagram.
 */
function keepGuideInView() {
  const card = $('#lesson-view .stage');
  if (getComputedStyle(card).position !== 'sticky') return;
  const below = card.getBoundingClientRect().bottom + 8;
  const top = $('#guide').getBoundingClientRect().top;
  if (top < below) window.scrollBy({ top: top - below });
}

/** The next or previous step of this lesson, if there is one (← →, a swipe). */
function stepBy(d) {
  const to = state.step + d;
  if (state.lesson && state.entry && to >= 0 && to < state.lesson.steps.length) visitRoute(`#/${state.entry.subject.id}/${state.entry.id}/${to + 1}`);
}

// A sideways swipe on a lesson steps like ← and →. Touch only: a mouse drag selects text.
// The gesture is decided once the finger has moved LOCK px: mostly sideways (SLOPE) it is a
// swipe, else a scroll, left to the browser. A swipe where something under the finger can
// still pan that way (the diagram, the step strip, a wide table) pans it instead, and one
// from a screen edge belongs to the browser (back, forward).
const SWIPE = { LOCK: 12, SLOPE: 1.5, MIN: 56, EDGE: 20 };
let swipe = null;

/** Can this element, or one it sits in, scroll sideways in the direction a finger moving dx would push it? */
function pansAway(el, dx) {
  for (; el && el !== document.body; el = el.parentElement) {
    if (el.scrollWidth <= el.clientWidth + 1 || !/auto|scroll/.test(getComputedStyle(el).overflowX)) continue;
    if (dx < 0 ? el.scrollLeft + el.clientWidth < el.scrollWidth - 1 : el.scrollLeft > 1) return true;
  }
  return false;
}

const lessonArea = (t) => t instanceof Element && t.closest('#lesson-view, #rail') && !t.closest('input, textarea, select, [contenteditable]');

window.addEventListener(
  'touchstart',
  (e) => {
    const t = e.touches[0];
    const zoomed = (window.visualViewport?.scale ?? 1) > 1.01; // pinch-zoomed: a sideways move pans the page
    swipe =
      e.touches.length === 1 && !zoomed && state.lesson && $('#search').hidden && !document.documentElement.classList.contains('is-drawer') && lessonArea(e.target) && t.clientX > SWIPE.EDGE && t.clientX < innerWidth - SWIPE.EDGE
        ? { x: t.clientX, y: t.clientY, el: e.target, way: null }
        : null;
  },
  { passive: true },
);
window.addEventListener(
  'touchmove',
  (e) => {
    if (!swipe) return;
    if (e.touches.length !== 1) return void (swipe = null);
    const dx = e.touches[0].clientX - swipe.x;
    const dy = e.touches[0].clientY - swipe.y;
    swipe.dx = dx; // touchend's own position is not reliable everywhere: keep the last one seen
    if (swipe.way || Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE.LOCK) return;
    swipe = Math.abs(dx) > SWIPE.SLOPE * Math.abs(dy) && !pansAway(swipe.el, dx) ? { ...swipe, way: 'x', dx } : null;
  },
  { passive: true },
);
window.addEventListener(
  'touchend',
  (e) => {
    const end = e.changedTouches[0]?.clientX;
    const dx = swipe?.way ? (Number.isFinite(end) ? end - swipe.x : swipe.dx) : 0;
    swipe = null;
    if (Math.abs(dx) >= SWIPE.MIN) stepBy(dx < 0 ? 1 : -1);
  },
  { passive: true },
);
window.addEventListener('touchcancel', () => (swipe = null), { passive: true });

window.addEventListener('keydown', (e) => {
  const searching = !$('#search').hidden;
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    setSearch(!searching);
    return;
  }
  if (searching) {
    trapFocus(e, $('#search .search__box'));
    if (e.key === 'Escape') setSearch(false);
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      search.at = Math.max(0, Math.min(search.hits.length - 1, search.at + (e.key === 'ArrowDown' ? 1 : -1)));
      renderHits();
    } else if (e.key === 'Enter' && search.hits[search.at]) {
      visitRoute(search.hits[search.at].href);
      setSearch(false);
    }
    return;
  }
  if (document.documentElement.classList.contains('is-drawer')) trapFocus(e, $('#sidebar'));
  if (e.key === 'Escape') setDrawer(false);
  if (e.metaKey || e.ctrlKey || e.altKey || !state.lesson || !state.entry || e.target.closest('input, textarea, select')) return;
  if (e.key === 'ArrowRight') stepBy(1);
  else if (e.key === 'ArrowLeft') stepBy(-1);
  else if (e.key.toLowerCase() === 'r') stage.replay();
  else if (e.key === ' ' && !e.target.closest('button, a')) {
    e.preventDefault();
    $('#pause').click();
  }
});

route();
