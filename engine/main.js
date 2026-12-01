// The app: the topic's home (its courses), each course's map, the lesson view
// (diagram, step guide, timeline) and extra pages. Routes: #/ (home),
// #/<course>, #/<lesson>/<step>, #/<page>[/<anchor>]. Ids are unique site-wide.
// Everything course-specific comes from content/topic.js through ./outline.js.

import { meta, courses, lessons, pages, findLesson, findCourse, findPage, nextLesson, lessonUrl } from './outline.js';
import { CHAPTERS, CALLOUTS, LEVELS } from './pedagogy.js';
import { Stage, KINDS, swatch } from './stage.js';
import { icon } from './icons.js';
import { digest, text as plain } from './digest.js';
import './offline.js'; // a built site works offline; registers after the first render

const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Saved on this device only; the page works without it (private windows, blocked storage).
// The theme is shared by every anycourse site; progress belongs to this topic.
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

const state = {
  lessonId: null,
  step: 0,
  lesson: null,
  done: new Set(store.get('done', [])),
  open: new Set(),
  metrics: {},
};

const cache = new Map();
function loadLesson(id) {
  if (findLesson(id)?.planned) return Promise.resolve(null); // in the outline, not written yet
  if (!cache.has(id)) {
    cache.set(
      id,
      import(lessonUrl(id)).then(
        (m) => m.default,
        () => null,
      ),
    );
  }
  return cache.get(id);
}

/**
 * Every lesson's digest (titles, terms), in outline order; null for planned lessons.
 * A built site ships them in one file (meta anycourse:digest); otherwise they are
 * computed from the lessons themselves.
 */
let digests;
function loadDigests() {
  const file = document.querySelector('meta[name="anycourse:digest"]')?.content;
  digests ??= (file ? fetch(file).then((r) => r.json()).then((all) => lessons.map((l) => all[l.id] ?? null)) : Promise.reject()).catch(() =>
    Promise.all(lessons.map((l) => loadLesson(l.id).then((x) => x && digest(x)))),
  );
  return digests;
}

const pageCache = new Map();
function loadPage(page) {
  if (!pageCache.has(page.id)) pageCache.set(page.id, page.load());
  return pageCache.get(page.id);
}

/** Fetch the next lesson while the reader is busy with this one, so moving on is instant. */
function prefetch(id) {
  if (!id || cache.has(id)) return;
  const later = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 1200));
  later(() => loadLesson(id));
}

// ── shell ───────────────────────────────────────────────────────────────────

// A row of cells with one about to be added: the default mark. A course sets its own with meta.logo (inline SVG).
const LOGO =
  meta.logo ??
  `<svg class="logo" width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
  <rect x="2" y="11" width="28" height="10" rx="3" fill="var(--blue-f)" stroke="currentColor" stroke-width="1.8"/>
  <path d="M9 11v10M16 11v10M23 11v10" stroke="currentColor" stroke-width="1.8"/>
  <path d="M23 4v5M20.5 6.5l2.5 2.5 2.5-2.5" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
const brandTitle = `${meta.title}${meta.tagline ? `, ${meta.tagline}` : ''}`;

const isMac = /Mac|iPhone|iPad/.test(navigator.platform);

$('#app').innerHTML = `
  <header class="topbar">
    <button class="icon-btn menu-btn" id="menu-btn" type="button" aria-label="Open the course menu" aria-expanded="false" aria-controls="sidebar">${icon('menu', { size: 19 })}</button>
    <a class="brand" href="#/" aria-label="${esc(brandTitle)}: course map">${LOGO}<span class="brand__name">${esc(meta.title)}${meta.tagline ? `<span>, ${esc(meta.tagline)}</span>` : ''}</span></a>
    <a class="top-link" href="#/">${icon('home', { size: 15 })}<span>Courses</span></a>
    ${pages
      .filter((p) => p.nav !== false)
      .map((p) => `<a class="top-link" href="#/${p.id}">${icon(p.icon ?? 'file', { size: 15 })}<span>${esc(p.title)}</span></a>`)
      .join('')}
    <button class="search-btn" id="search-open" type="button" aria-label="Search the course">
      ${icon('search', { size: 15 })}<span>Search lessons and concepts…</span><kbd>${isMac ? '⌘K' : 'Ctrl K'}</kbd>
    </button>
    <button class="icon-btn" id="theme-btn" type="button"></button>
  </header>

  <div class="body">
    <aside class="sidebar" id="sidebar" aria-label="Course">
      <div class="sidebar__head">
        <span class="eyebrow" id="tree-title"></span>
        <span class="sidebar__meta" id="tree-meta"></span>
        <button class="icon-btn drawer-close" id="drawer-close" type="button" aria-label="Close the course menu">${icon('close', { size: 17 })}</button>
      </div>
      <nav class="tree" id="tree"></nav>
      <section class="progress" id="progress"></section>
    </aside>
    <div class="backdrop" id="backdrop"></div>

    <main class="main" id="lesson-view">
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

    <main class="home" id="home-view" hidden></main>
  </div>

  <div class="search" id="search" hidden>
    <div class="search__box" role="dialog" aria-modal="true" aria-label="Search the course">
      <div class="search__field">${icon('search', { size: 17 })}<input id="search-input" type="search" placeholder="Search lessons, steps and terms" autocomplete="off" spellcheck="false" /><kbd>Esc</kbd></div>
      <ul class="search__results" id="search-results"></ul>
    </div>
  </div>`;

const stage = new Stage($('#canvas'));

// ── course menu ─────────────────────────────────────────────────────────────

const tick = () => `<span class="tick">${icon('check', { size: 11, stroke: 3 })}</span>`;

/** The menu: the current course's modules, or the list of courses when outside one. */
let treeFor = false; // false: not drawn yet; null: the course list; else a course
function renderTree(course) {
  course ??= null;
  if (treeFor === course) return;
  treeFor = course;
  $('#tree-title').textContent = course ? course.title : 'Courses';
  $('#tree-meta').textContent = course ? count(course.lessons.length, 'lesson') : count(courses.length, 'course');
  $('#tree').innerHTML = course
    ? `<a class="tree__up" href="#/">${icon('left', { size: 13 })}<span>All courses</span></a>` +
      course.modules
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
        ${m.lessons.map((l) => `<li data-lesson="${l.id}"${l.planned ? ' class="is-planned"' : ''}><a href="#/${l.id}/1">${tick()}<span>${esc(l.title)}</span></a></li>`).join('')}
      </ul>
    </section>`,
        )
        .join('')
    : `<ul class="tree__courses">${courses
        .map((c) => `<li data-course="${c.id}"><a href="#/${c.id}"><span class="mod__dot tone-${c.tone}"></span><span class="mod__title">${esc(c.title)}</span><span class="mod__count"></span></a></li>`)
        .join('')}</ul>`;
  $('#progress').innerHTML = `
    <div class="progress__row"><span class="eyebrow">Progress</span><span class="progress__pct"></span></div>
    <div class="bar"><span></span></div>`;
}

const doneIn = (list) => list.filter((l) => state.done.has(l.id)).length;

function syncTree() {
  const course = treeFor;
  if (course) {
    for (const m of course.modules) {
      const el = $(`.mod[data-mod="${m.id}"]`);
      const open = state.open.has(m.id);
      el.classList.toggle('is-open', open);
      $('.mod__head', el).setAttribute('aria-expanded', open);
      $('.mod__count', el).textContent = `${doneIn(m.lessons)}/${m.lessons.length}`;
      for (const l of m.lessons) {
        const li = $(`li[data-lesson="${l.id}"]`, el);
        li.classList.toggle('is-current', l.id === state.lessonId);
        li.classList.toggle('is-done', state.done.has(l.id));
      }
    }
  } else {
    for (const c of courses) $(`li[data-course="${c.id}"] .mod__count`).textContent = `${doneIn(c.lessons)}/${c.lessons.length}`;
  }
  const scope = course ? course.lessons : lessons;
  const done = doneIn(scope);
  $('.progress__pct').textContent = `${done} / ${scope.length}`;
  $('.bar span').style.width = `${Math.round((done / scope.length) * 100)}%`;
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
    <div class="crumb"><a href="#/${entry.course.id}">${esc(entry.course.title)}</a> <span>/</span> ${entry.module.num} · ${esc(entry.module.title)} <span>/</span> Lesson ${entry.index} of ${entry.of}</div>
    <div class="lesson-head__row">
      <h1>${esc(lesson.title)}</h1>
      <div class="tags">
        <span class="tag">${icon('clock', { size: 13 })}${lesson.minutes} min</span>
        <span class="tag">${icon('signal', { size: 13 })}${LEVELS[lesson.level] ?? lesson.level}</span>
        <span class="tag">${icon('list', { size: 13 })}${lesson.steps.length} steps</span>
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
  if (b) go(state.lessonId, +b.dataset.step);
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

function renderGuide(lesson, i, direction) {
  const step = lesson.steps[i];
  const total = lesson.steps.length;
  const chapter = CHAPTERS[step.chapter] ?? CHAPTERS.setup;
  const last = i === total - 1;
  const next = nextLesson(lesson.id);
  const course = findLesson(lesson.id).course;
  const nextLabel = last ? (next ? `Next lesson: ${next.title}` : `Finish: back to ${course.title}`) : `Next: ${lesson.steps[i + 1].short}`;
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
  $('#back').onclick = () => go(lesson.id, i - 1);
  $('#next').onclick = () => (last ? (next ? go(next.id, 0) : (location.hash = `#/${course.id}`)) : go(lesson.id, i + 1));
  if (last && lesson.quiz?.length) renderQuiz(lesson);

  $('#goals')
    .querySelectorAll('li')
    .forEach((li, g) => li.classList.toggle('is-hit', i + 1 >= lesson.goals[g].step));
  document.querySelectorAll('.timeline__steps li').forEach((li, s) => {
    li.classList.toggle('is-current', s === i);
    li.classList.toggle('is-done', s < i);
  });
  $('#tl-count').textContent = `Step ${i + 1} of ${total}`;
  $('.timeline__steps li.is-current')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

// ── check yourself ──────────────────────────────────────────────────────────
// A few questions on the recap step. Recalling an idea does more for memory than
// reading it again, so the lesson ends by asking instead of telling.

const quiz = { lessonId: null, at: 0, picks: [] };

function renderQuiz(lesson) {
  if (quiz.lessonId !== lesson.id) Object.assign(quiz, { lessonId: lesson.id, at: 0, picks: [] });
  const host = $('#quiz');
  if (!host) return;
  const total = lesson.quiz.length;
  if (quiz.at >= total) {
    const right = quiz.picks.filter((p, n) => p === lesson.quiz[n].answer).length;
    host.innerHTML = `
      <div class="quiz__head"><span class="eyebrow">Check yourself</span><span class="quiz__count">${right} of ${total} right</span></div>
      <p class="quiz__q">${right === total ? 'All of them. This lesson has stuck.' : 'The ones you missed point at the steps worth another look.'}</p>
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

// ── home (the topic's courses) and course maps ──────────────────────────────

const lessonLink = (l) =>
  `<li class="${state.done.has(l.id) ? 'is-done' : ''}${l.planned ? ' is-planned' : ''}"><a href="#/${l.id}/1">${tick()}<span>${esc(l.title)}</span>${icon('right', { size: 13, cls: 'map__go' })}</a></li>`;

/** Where to pick up: the last lesson opened in these lessons, else the first written one. */
function startOf(list) {
  const last = store.get('last', null);
  const resume = last && list.some((l) => l.id === last.lessonId) ? last : null;
  if (resume) return `<a class="btn btn--main" href="#/${resume.lessonId}/${resume.step + 1}"><span>Continue: ${esc(findLesson(resume.lessonId).title)}</span>${icon('right', { size: 15 })}</a>`;
  const first = list.find((l) => !l.planned);
  return first ? `<a class="btn btn--main" href="#/${first.id}/1"><span>Start with “${esc(first.title)}”</span>${icon('right', { size: 15 })}</a>` : '';
}

const chapterKey = () =>
  `<ul class="hero__chapters">${Object.values(CHAPTERS)
    .map((c) => `<li><span class="chapter tone-${c.tone}">${c.label}</span></li>`)
    .join('')}<li class="hero__note">Each step is tagged with the part it plays.</li></ul>`;

function renderHome() {
  const hero = meta.hero ?? {};
  $('#home-view').innerHTML = `
    <section class="hero">
      <div class="eyebrow">${esc(hero.eyebrow ?? 'Interactive courses')}</div>
      <h1>${esc(hero.title ?? meta.title)}</h1>
      <p>${hero.text ?? ''} ${count(courses.length, 'course')}, ${count(lessons.length, 'lesson')}.</p>
      <div class="hero__row">${startOf(lessons)}<span class="hero__meta">${state.done.size} of ${count(lessons.length, 'lesson')} finished</span></div>
      ${chapterKey()}
    </section>
    <section class="courses">${courses
      .map((c, i) => {
        const done = doneIn(c.lessons);
        return `<a class="card course-card" href="#/${c.id}">
        <header><span class="map__num tone-${c.tone}">${String(i + 1).padStart(2, '0')}</span><div><h2>${esc(c.title)}</h2><p>${esc(c.blurb ?? '')}</p></div></header>
        <div class="course-card__meta"><span>${LEVELS[c.level] ?? ''}</span><span>${count(c.modules.length, 'module')} · ${count(c.lessons.length, 'lesson')}</span><span>${done} / ${c.lessons.length} done</span></div>
        <div class="bar"><span style="width:${Math.round((done / c.lessons.length) * 100)}%"></span></div>
      </a>`;
      })
      .join('')}</section>
    ${pages
      .filter((p) => p.card !== false)
      .map(
        (p) => `<a class="card page-card" href="#/${p.id}">
      <span class="map__num tone-ink">${icon(p.icon ?? 'file', { size: 18 })}</span>
      <div><h2>${esc(p.title)}</h2><p>${esc(p.blurb ?? '')}</p></div>
      ${icon('right', { size: 16 })}
    </a>`,
      )
      .join('')}`;
}

function renderCourse(course) {
  $('#home-view').innerHTML = `
    <section class="hero">
      <div class="eyebrow"><a href="#/">${esc(meta.title)}</a> · ${LEVELS[course.level] ?? 'Course'}</div>
      <h1>${esc(course.title)}</h1>
      <p>${esc(course.blurb ?? '')} ${count(course.modules.length, 'module')}, ${count(course.lessons.length, 'lesson')}.</p>
      <div class="hero__row">${startOf(course.lessons)}<span class="hero__meta">${doneIn(course.lessons)} of ${count(course.lessons.length, 'lesson')} finished</span></div>
      ${chapterKey()}
    </section>
    <section class="map">
      ${course.modules
        .map(
          (m) => `
        <article class="card map__mod">
          <header><span class="map__num tone-${m.tone}">${m.num}</span><div><h2>${esc(m.title)}</h2><p>${esc(m.blurb ?? '')}</p></div></header>
          <ol>${m.lessons.map(lessonLink).join('')}</ol>
        </article>`,
        )
        .join('')}
    </section>`;
}

// ── routing ─────────────────────────────────────────────────────────────────

function go(lessonId, step) {
  location.hash = `#/${lessonId}/${step + 1}`;
}

function parseRoute() {
  const m = /^#\/([\w-]+)(?:\/(\d+))?$/.exec(location.hash);
  if (m && findLesson(m[1])) return { lessonId: m[1], step: Math.max(0, (+m[2] || 1) - 1) };
  return null;
}

let routeToken = 0;

/** Render the current hash, then mark the page ready for it (tests and tools wait on this). */
async function route() {
  const mine = routeToken + 1;
  await render();
  if (routeToken !== mine) return; // a newer route took over
  document.documentElement.dataset.ready = location.hash || '#/';
  performance.mark(`ready ${location.hash || '#/'}`);
  window.dispatchEvent(new Event('anycourse:ready'));
}

async function render() {
  const r = parseRoute();
  const token = ++routeToken;
  const home = !r;
  const pm = /^#\/([\w-]+)(?:\/([\w-]+))?$/.exec(location.hash);
  const page = home && pm ? findPage(pm[1]) : null;
  const course = home && pm ? findCourse(pm[1]) : null;
  document.documentElement.dataset.view = page ? 'page' : home ? 'home' : 'lesson';
  $('#home-view').hidden = !home;
  $('#lesson-view').hidden = home;
  $('#rail').hidden = home;
  if (home) {
    state.lessonId = null;
    stage.clear();
    stage.destroy();
    renderTree(course);
    syncTree();
    const host = $('#home-view');
    if (page) {
      document.title = `${page.title} · ${brandTitle}`;
      if (host.dataset.page !== page.id) {
        host.innerHTML = '<p class="page__loading">Loading…</p>';
        const mod = await loadPage(page);
        if (token !== routeToken) return;
        await mod.render(host, { meta, courses, lessons, loadLesson, loadDigests, esc, plain, icon });
        if (token !== routeToken) return;
        host.dataset.page = page.id;
      }
      const target = pm[2] ? document.getElementById(`${page.id}-${pm[2]}`) : null;
      if (target) target.scrollIntoView({ block: 'start' });
      else host.scrollTo?.(0, 0);
      return;
    }
    host.dataset.page = course ? course.id : 'home';
    if (course) renderCourse(course);
    else renderHome();
    host.scrollTo?.(0, 0);
    document.title = course ? `${course.title} · ${brandTitle}` : meta.hero?.title ? `${brandTitle}: ${meta.hero.title}` : brandTitle;
    return;
  }

  const lesson = await loadLesson(r.lessonId);
  if (token !== routeToken) return;
  const entry = findLesson(r.lessonId);
  renderTree(entry.course);
  if (!lesson) {
    $('#head').innerHTML = `<div class="crumb">${entry.module.num} · ${esc(entry.module.title)}</div><h1>${esc(entry.title)}</h1><p class="subtitle">This lesson isn’t written yet.</p>`;
    for (const id of ['hud', 'legend', 'timeline', 'guide', 'goals']) $(`#${id}`).innerHTML = '';
    stage.clear();
    // forget the lesson shown before, so returning to it renders it afresh (B53)
    Object.assign(state, { lessonId: r.lessonId, lesson: null, step: 0 });
    syncTree();
    return;
  }

  const step = Math.min(lesson.steps.length - 1, r.step);
  const fresh = r.lessonId !== state.lessonId;
  const direction = fresh ? 0 : Math.sign(step - state.step);
  state.lessonId = r.lessonId;
  state.lesson = lesson;
  state.step = step;
  store.set('last', { lessonId: r.lessonId, step });
  if (step === lesson.steps.length - 1 && !state.done.has(r.lessonId)) {
    state.done.add(r.lessonId);
    store.set('done', [...state.done]);
  }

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
  renderGuide(lesson, step, direction);
  if (!fresh) keepGuideInView();
  syncHud(lesson, s.metrics, !fresh);
  syncTree();
  document.title = `${lesson.title} · ${brandTitle}`;
  prefetch(nextLesson(r.lessonId)?.id);
  if (fresh) $(`#tree li[data-lesson="${r.lessonId}"]`)?.scrollIntoView({ block: 'nearest' });
}

window.addEventListener('hashchange', route);

// ── theme ───────────────────────────────────────────────────────────────────

const themeBtn = $('#theme-btn');
const theme = () => document.documentElement.dataset.theme;
function syncTheme() {
  const dark = theme() === 'dark';
  themeBtn.innerHTML = icon(dark ? 'sun' : 'moon', { size: 17 });
  themeBtn.setAttribute('aria-label', dark ? 'Switch to the light theme' : 'Switch to the dark theme');
  themeBtn.title = dark ? 'Light theme' : 'Dark theme';
}
themeBtn.onclick = () => {
  const to = theme() === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = to;
  store.set('theme', to);
  syncTheme();
};
syncTheme();

// ── drawer (narrow screens) ─────────────────────────────────────────────────

function setDrawer(on) {
  document.documentElement.classList.toggle('is-drawer', on);
  $('#menu-btn').setAttribute('aria-expanded', on);
}
$('#menu-btn').onclick = () => setDrawer(true);
$('#drawer-close').onclick = () => setDrawer(false);
$('#backdrop').onclick = () => setDrawer(false);

// ── search ──────────────────────────────────────────────────────────────────

const search = { index: null, hits: [], at: 0 };

async function buildIndex() {
  const base = lessons.map((l) => ({ kind: 'Lesson', title: l.title, where: `${l.course.title} · ${l.module.title}`, text: l.title, href: `#/${l.id}/1` }));
  for (const c of courses) base.push({ kind: 'Course', title: c.title, where: meta.title, text: `${c.title} ${c.blurb ?? ''}`, href: `#/${c.id}` });
  for (const p of pages) {
    base.push({ kind: 'Page', title: p.title, where: 'Page', text: `${p.title} ${p.blurb ?? ''}`, href: `#/${p.id}` });
    const mod = await loadPage(p).catch(() => null);
    for (const e of (await mod?.search?.()) ?? []) base.push({ kind: 'Page', where: p.title, ...e, href: `#/${p.id}${e.anchor ? `/${e.anchor}` : ''}` });
  }
  search.index = base;
  const steps = [];
  (await loadDigests()).forEach((d, i) => {
    if (!d) return;
    base[i].text += ` ${d.summary}`;
    d.steps.forEach((s, n) => {
      const terms = s.terms.map((t) => t.term);
      steps.push({ kind: 'Step', title: s.title, where: lessons[i].title, text: `${s.title} ${s.short} ${terms.join(' ')}`, terms, href: `#/${lessons[i].id}/${n + 1}` });
    });
  });
  search.index = [...base, ...steps];
  renderHits();
}

function renderHits() {
  const q = $('#search-input').value.trim().toLowerCase();
  const words = q.split(/\s+/).filter(Boolean);
  const pool = search.index ?? [];
  search.hits = (words.length ? pool.filter((e) => words.every((w) => e.text.toLowerCase().includes(w))) : pool.filter((e) => e.kind === 'Lesson')).slice(0, 40);
  search.at = Math.min(search.at, Math.max(0, search.hits.length - 1));
  $('#search-results').innerHTML = search.hits.length
    ? search.hits
        .map((h, i) => `<li><a href="${h.href}" class="${i === search.at ? 'is-on' : ''}" data-i="${i}"><span class="search__kind">${h.kind}</span><b>${esc(h.title)}</b><span class="search__where">${esc(h.where)}</span></a></li>`)
        .join('')
    : `<li class="search__empty">Nothing matches “${esc(q)}”.</li>`;
  $('#search-results .is-on')?.scrollIntoView({ block: 'nearest' });
}

function setSearch(on) {
  $('#search').hidden = !on;
  if (!on) return;
  search.at = 0;
  $('#search-input').value = '';
  if (!search.index) buildIndex();
  renderHits();
  $('#search-input').focus();
}
$('#search-open').onclick = () => setSearch(true);
$('#search').addEventListener('mousedown', (e) => e.target === $('#search') && setSearch(false));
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
  if (state.lesson && state.lessonId && to >= 0 && to < state.lesson.steps.length) go(state.lessonId, to);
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
    if (e.key === 'Escape') setSearch(false);
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      search.at = Math.max(0, Math.min(search.hits.length - 1, search.at + (e.key === 'ArrowDown' ? 1 : -1)));
      renderHits();
    } else if (e.key === 'Enter' && search.hits[search.at]) {
      location.hash = search.hits[search.at].href;
      setSearch(false);
    }
    return;
  }
  if (e.key === 'Escape') setDrawer(false);
  if (e.metaKey || e.ctrlKey || e.altKey || !state.lesson || !state.lessonId || e.target.closest('input, textarea, select')) return;
  if (e.key === 'ArrowRight') stepBy(1);
  else if (e.key === 'ArrowLeft') stepBy(-1);
  else if (e.key.toLowerCase() === 'r') stage.replay();
  else if (e.key === ' ' && !e.target.closest('button, a')) {
    e.preventDefault();
    $('#pause').click();
  }
});

route();
