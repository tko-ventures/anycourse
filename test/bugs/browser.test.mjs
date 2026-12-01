// Bugs in the headless browser tool and the screenshot script (B07, B08, B09, B14,
// B28, B50, B51). Tests that need Chromium are skipped when scripts/browser.mjs finds
// none; they share one session, except where several concurrent sessions are the point.
// How each was confirmed against the pre-fix code is noted on the test.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn, execSync } from 'node:child_process';
import { fc } from '../arb.mjs';
import { findBrowser, openBrowser } from '../../scripts/browser.mjs';
import { load, outlineOf, lessonModules, read, statement, tempRepo } from './harness.mjs';

const skip = findBrowser() ? false : 'no Chromium-based browser (set CHROME_BIN)';
const SAMPLE = ['#/', '#/caching', '#/caching/glossary', '#/caching/glossary/c', '#/caching/glossary/h', '#/caching/expiry-invalidation/1', ...Array.from({ length: 8 }, (_, i) => `#/caching/why-cache/${i + 1}`)];

let b;
let site; // a temp copy of the repo with the sample content (test/fixtures), served by the sessions here
before(async () => {
  if (skip) return;
  site = tempRepo();
  b = await openBrowser({ root: site.dir });
});
after(async () => {
  await b?.close();
  site?.dispose();
});

// ── launch arguments, in-process (no browser needed) ─────────────────────────

/** The arguments openBrowser() passes to the browser, and the server port it asks for, under this env. */
async function launch(env) {
  const seen = { args: null, port: null, profiles: [] };
  const stop = new Error('stop');
  const fs = {
    existsSync: () => true,
    mkdtempSync: (prefix) => {
      const p = `${prefix}${seen.profiles.length}x`;
      seen.profiles.push(p);
      return p;
    },
    readFileSync: () => '',
    rmSync: () => {},
    mkdirSync: () => {},
    writeFileSync: () => {},
  };
  const mod = await load('scripts/browser.mjs', {
    env: { CHROME_BIN: '/fake/chrome', ...env },
    inject: {
      // record the arguments, then stop: the real launch would wait for a browser
      'node:child_process': {
        spawn: (bin, args) => {
          seen.args = args;
          throw stop;
        },
      },
      'node:fs': fs,
      './serve.mjs': { serve: async (port) => ((seen.port = port), { address: () => ({ port: 4321 }), close() {} }) },
    },
  });
  await mod.exports.openBrowser().catch((e) => {
    if (e !== stop) throw e;
  });
  return seen;
}

const ciValue = fc.option(fc.constantFrom('', '1', 'true', 'yes', '0'), { nil: undefined });

// Mutation: drop the `process.env.CI ? ['--no-sandbox']` entry → fails for CI=1; make it
// unconditional → fails without CI.
test('B28 the browser runs without its sandbox iff CI is set', async () => {
  await fc.assert(
    fc.asyncProperty(ciValue, async (ci) => {
      const { args } = await launch(ci === undefined ? {} : { CI: ci });
      assert.equal(args.includes('--no-sandbox'), !!ci, `CI=${JSON.stringify(ci)}: ${args.join(' ')}`);
    }),
    { numRuns: 10 },
  );
});

// ── B07 ──────────────────────────────────────────────────────────────────────

const ps = () => execSync('ps -ax -o command', { encoding: 'utf8' });

// Before the fix, shot.mjs passed --screenshot to a headless browser that never wrote the
// file and outlived the script's timeout. Here every target ends in time with a PNG, the
// exit code says whether the page threw, and nothing is left behind.
test('B07 shot.mjs ends in time, writes the PNG and exits non-zero iff the page threw', { skip }, async () => {
  const repo = tempRepo();
  const tmp = mkdtempSync(join(tmpdir(), 'anycourse-bugs-b07-'));
  try {
    repo.write('content/caching/pages/boom.js', "export function render(host) { host.innerHTML = '<p>boom</p>'; setTimeout(() => { throw new Error('boom'); }, 0); }\n");
    repo.write('content/caching/subject.js', repo.read('content/caching/subject.js').replace("{ builtin: 'glossary' },", "{ builtin: 'glossary' },\n  { id: 'boom', title: 'Boom', load: () => import('./pages/boom.js') },"));
    const targets = [
      [['home'], 0, 'home'],
      [['caching'], 0, 'caching'],
      [['caching/why-cache', '2'], 0, 'caching--why-cache--2'],
      [['caching/why-cache', '99'], 0, 'caching--why-cache--99'],
      [['nope'], 0, 'nope'],
      [['caching/glossary/c'], 0, 'caching--glossary--c'],
      [['caching/boom'], 1, 'caching--boom'],
    ];
    const runs = targets.map(
      ([args, , name], i) =>
        new Promise((done) => {
          const t0 = Date.now();
          const out = join(tmp, `out${i}`);
          const env = { ...process.env, TMPDIR: join(tmp, `t${i}`) };
          execSync(`mkdir -p "${env.TMPDIR}"`);
          const child = spawn(process.execPath, ['scripts/shot.mjs', ...args, '--out', out, '--size', '800x600'], { cwd: repo.dir, env, stdio: ['ignore', 'pipe', 'pipe'] });
          let log = '';
          child.stdout.on('data', (d) => (log += d));
          child.stderr.on('data', (d) => (log += d));
          const kill = setTimeout(() => child.kill('SIGKILL'), 40000);
          child.on('exit', (code) => {
            clearTimeout(kill);
            done({ code, ms: Date.now() - t0, log, out, tmpdir: env.TMPDIR, name });
          });
        }),
    );
    const results = await Promise.all(runs);
    results.forEach((r, i) => {
      const [args, want] = targets[i];
      assert.ok(r.ms < 30000, `${args}: took ${r.ms} ms`);
      assert.equal(r.code, want, `${args.join(' ')}: exit ${r.code}\n${r.log}`);
      assert.ok(existsSync(join(r.out, `${r.name}.png`)), `${args.join(' ')}: no ${r.name}.png\n${r.log}`);
      assert.deepEqual(readdirSync(r.tmpdir), [], `${args.join(' ')}: left ${readdirSync(r.tmpdir)} in its temp dir`);
      assert.ok(!ps().includes(r.tmpdir), `${args.join(' ')}: a process still uses ${r.tmpdir}`);
    });
  } finally {
    repo.dispose();
    rmSync(tmp, { recursive: true, force: true });
  }
});

// ── B08, B09 ─────────────────────────────────────────────────────────────────

/** Run fn with os.tmpdir() pointing at a fresh directory; returns [result, dir]. */
async function inTmp(fn) {
  const dir = mkdtempSync(join(tmpdir(), 'anycourse-bugs-tmp-'));
  const old = process.env.TMPDIR;
  process.env.TMPDIR = dir;
  try {
    return [await fn(dir), dir];
  } finally {
    if (old === undefined) delete process.env.TMPDIR;
    else process.env.TMPDIR = old;
  }
}

// Mutation: `const profile = join(tmpdir(), 'anycourse-shot')` (a fixed path, as in the
// Kafka v1 `/tmp/kafka-course-shot-${port}`) → fails: sessions share one profile, and it
// outlives them (the in-process half fails without a browser too).
test('B08 each session gets its own fresh profile directory, removed on close', { skip }, async () => {
  const { args, profiles } = await launch({});
  assert.equal(profiles.length, 1, 'the profile comes from mkdtemp');
  assert.ok(args.includes(`--user-data-dir=${profiles[0]}`));
  await fc.assert(
    fc.asyncProperty(fc.integer({ min: 2, max: 3 }), fc.boolean(), async (k, throws) => {
      const [, dir] = await inTmp(async (d) => {
        const sessions = await Promise.all(Array.from({ length: k }, () => openBrowser({ root: site.dir })));
        try {
          const made = readdirSync(d).filter((f) => f.startsWith('anycourse-'));
          assert.equal(new Set(made).size, k, `${k} sessions, profiles: ${made}`);
          if (throws) await sessions[0].eval("setTimeout(() => { throw new Error('page error'); }); 1");
        } finally {
          await Promise.all(sessions.map((s) => s.close()));
        }
      });
      try {
        assert.deepEqual(readdirSync(dir), [], 'profiles left after close()');
        assert.ok(!ps().includes(dir), 'a browser process outlived close()');
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    }),
    { numRuns: 2 },
  );
});

// Mutation: `serve(5900 + Math.floor(Math.random() * 90), root)` and a fixed debugging
// port → fails: concurrent sessions collide (EADDRINUSE) or read another's page.
test('B09 concurrent sessions each serve and see their own site', { skip }, async () => {
  const { args, port } = await launch({});
  assert.equal(port, 0, 'the server asks the system for a free port');
  assert.ok(args.includes('--remote-debugging-port=0'));
  await fc.assert(
    fc.asyncProperty(fc.integer({ min: 2, max: 3 }), async (k) => {
      const repos = Array.from({ length: k }, (_, i) => {
        const r = tempRepo();
        r.write('content/caching/subject.js', r.read('content/caching/subject.js').replace("title: 'Caching',", `title: 'Caching ${i}x${process.pid}',`));
        return r;
      });
      const sessions = await Promise.all(repos.map((r) => openBrowser({ root: r.dir })));
      try {
        assert.equal(new Set(sessions.map((s) => s.port)).size, k, 'distinct ports');
        for (const [i, s] of sessions.entries()) {
          await s.goto('#/caching');
          const title = await s.eval('document.title');
          assert.ok(title.includes(`Caching ${i}x${process.pid}`), `session ${i} sees "${title}"`);
        }
      } finally {
        await Promise.all(sessions.map((s) => s.close()));
        for (const r of repos) r.dispose();
      }
    }),
    { numRuns: 1 },
  );
});

// ── B14 ──────────────────────────────────────────────────────────────────────

/** How the app's router reads a hash: main.js's parseRoute, verbatim, over this outline. */
function router(outline) {
  const src = read('engine/main.js');
  // eslint-disable-next-line no-new-func
  const make = new Function('location', 'findSubject', 'findLesson', 'findPage', `${statement(src, 'parseRoute')}\nreturn parseRoute;`);
  return (hash) => {
    const r = make({ hash }, outline.findSubject, outline.findLesson, outline.findPage)();
    if (r.view === 'lesson') return `lesson ${r.subject.id}/${r.lessonId} ${r.step + 1}`;
    if (r.view === 'page') return `page ${r.subject.id}/${r.page.id}${r.anchor ? ` ${r.anchor}` : ''}`;
    if (r.view === 'subject') return `subject ${r.subject.id}`;
    return 'home';
  };
}

const kebab = fc.stringMatching(/^[a-c]{1,2}(-[a-c12]{1,2}){0,2}$/);
// subjects, then pages and lessons that every subject shares the ids of (ids repeat across subjects)
const b14World = fc.uniqueArray(kebab, { minLength: 4, maxLength: 9 }).chain((ids) =>
  fc.record({
    ids: fc.constant(ids),
    split: fc.tuple(fc.integer({ min: 1, max: 2 }), fc.integer({ min: 0, max: 2 })),
    steps: fc.array(fc.integer({ min: 7, max: 14 }), { minLength: ids.length, maxLength: ids.length }),
    anchors: fc.array(fc.stringMatching(/^[\w-]{1,6}$/), { maxLength: 3 }),
  }),
);

/** What shot.mjs navigates to and writes for these arguments, with the browser faked. */
async function shotPlan(outline, lessons, args) {
  const gotos = [];
  const files = [];
  const fake = { errors: [], goto: async (h) => gotos.push(h), shot: async (f) => (files.push(f), f), close: async () => {} };
  await load('scripts/shot.mjs', { inject: { './browser.mjs': { openBrowser: async () => fake }, '../engine/outline.js': outline }, modules: lessonModules(lessons), argv: [...args, '--out', '/out'] });
  return gotos.map((h, i) => [h, files[i]]);
}

/** A world of subjects, each with the same pages and lessons (generated kebab ids), and the screenshot targets for it. */
async function b14Setup({ ids, split, steps, anchors }) {
  const [ns, np] = split;
  const subjectIds = ids.slice(0, ns);
  const pageIds = ids.slice(ns, ns + np);
  const lessonIds = ids.slice(ns + np);
  fc.pre(lessonIds.length > 0);
  const site = {
    meta: { id: 'gen', title: 'Gen' },
    subjects: subjectIds.map((x) => ({ meta: { id: x, title: x }, modules: [{ id: 'mod', title: 'M', lessons: lessonIds.map((id) => ({ id, title: id })) }], pages: pageIds.map((id) => ({ id, title: id, load: async () => ({}) })) })),
  };
  const outline = await outlineOf(site);
  const lessons = Object.fromEntries(subjectIds.flatMap((x) => lessonIds.map((id, k) => [`${x}/${id}`, { steps: Array.from({ length: steps[k] }, () => ({})) }])));
  const targets = [
    ['home', 'home'],
    ...subjectIds.flatMap((x) => [[x, `subject ${x}`], ...pageIds.flatMap((p) => [[`${x}/${p}`, `page ${x}/${p}`], ...anchors.map((a) => [`${x}/${p}/${a}`, `page ${x}/${p} ${a}`])])]),
  ];
  const lessonKeys = subjectIds.flatMap((x) => lessonIds.map((id, k) => ({ key: `${x}/${id}`, n: steps[k] })));
  return { outline, lessons, lessonKeys, targets };
}

// Mutation: shot.mjs treats only lessons and 'home' as targets (Kafka: `lesson ===
// 'cheatsheet'` was the only page) → fails: "caching/glossary/c" opens the wrong view.
test('B14 shot.mjs opens the view the app shows for every lesson, subject, page and anchor', async () => {
  await fc.assert(
    fc.asyncProperty(b14World, async (w) => {
      const { outline, lessons, lessonKeys, targets } = await b14Setup(w);
      const view = router(outline);
      for (const [arg, want] of targets) {
        const [[hash]] = await shotPlan(outline, lessons, [arg]);
        assert.equal(view(hash), want, `shot ${arg} → ${hash}`);
      }
      for (const { key, n } of lessonKeys) {
        const plan = await shotPlan(outline, lessons, [key, 'all']);
        assert.deepEqual(plan.map(([h]) => view(h)), Array.from({ length: n }, (_, s) => `lesson ${key} ${s + 1}`));
      }
    }),
    { numRuns: 60 },
  );
});

// B14b fixed: file names are the route's parts joined by "--" (which kebab ids never hold),
// so a page "b-2" cannot overwrite lesson b, step 2, nor one subject's file another's
test('B14 screenshot file names are unique across targets', async () => {
  await fc.assert(
    fc.asyncProperty(b14World, async (w) => {
      const { outline, lessons, lessonKeys, targets } = await b14Setup(w);
      const seen = new Map();
      const all = [...targets.map(([a]) => [a]), ...lessonKeys.map(({ key }) => [key, 'all'])];
      for (const args of all) {
        for (const [hash, file] of await shotPlan(outline, lessons, args)) {
          assert.ok(!seen.has(file) || seen.get(file) === hash, `${file} is written for ${seen.get(file)} and ${hash}`);
          seen.set(file, hash);
        }
      }
    }),
    // (old layout) course b-c vs page b with anchor c: both were page-b-c.png (found by fast-check, seed 365900780)
    { numRuns: 200, examples: [[{ ids: ['b-c', 'b', 'a', 'a-1'], split: [1, 1], steps: [7, 7], anchors: ['c'] }]] },
  );
});

// ── B50, B51 (one shared session) ────────────────────────────────────────────

// Mutation: drop --disable-ipc-flooding-protection → fails: past ~200 hash changes in 10 s
// Chrome ignores them and goto() reports "did not report ready".
test('B50 hundreds of fast route changes in one session all land', { skip }, async () => {
  const { args } = await launch({});
  assert.ok(args.includes('--disable-ipc-flooding-protection'));
  // planned lessons are left out: leaving one for the lesson before it is B53 (app.test.mjs)
  const seq = fc.array(fc.constantFrom(...SAMPLE.filter((r) => !r.includes('expiry'))), { minLength: 260, maxLength: 300 }).map((r) => r.filter((x, i) => i === 0 || x !== r[i - 1]));
  await fc.assert(
    fc.asyncProperty(seq, async (routes) => {
      for (const [i, r] of routes.entries()) {
        assert.equal(await b.goto(r, { timeout: 4000 }), true, `route ${i + 1} of ${routes.length}, ${r}, did not land`);
        assert.equal(await b.eval('location.hash'), r === '#/' ? '#/' : r);
      }
    }),
    { numRuns: 1 },
  );
});

// Mutation: goto(…, { reload: true }) does Page.navigate to the new URL (what it did before)
// → fails: when only the hash differs, no load event comes and goto() never resolves.
test('B51 goto with reload does a real load, even when only the hash differs', { skip }, async () => {
  await fc.assert(
    fc.asyncProperty(fc.constantFrom(...SAMPLE), fc.constantFrom(...SAMPLE), async (x, y) => {
      await b.goto(x);
      await b.eval('window.__bugsMarker = 1');
      const landed = await Promise.race([b.goto(y, { reload: true }), new Promise((r) => setTimeout(() => r('hung'), 8000).unref())]);
      assert.equal(landed, true, `goto(${y}, { reload: true }) after ${x}: ${landed}`);
      assert.equal(await b.eval('window.__bugsMarker ?? null'), null, 'the page was not reloaded');
    }),
    { numRuns: 5 },
  );
});
