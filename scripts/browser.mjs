// One headless Chromium session over the DevTools protocol, shared by the
// screenshot tool, the checks, the benchmarks and the browser tests. It serves the
// site itself, loads it once, and then moves between routes by changing the hash
// and waiting for the app's ready signal, so a route costs milliseconds, not a reload.
//
//   const b = await openBrowser({ width: 1440, height: 900, dark: false });
//   await b.goto('#/caching/why-cache/3');  // resolves when the app has rendered it
//   await b.eval('document.title');         // evaluate in the page
//   await b.shot('shots/x.png');            // after animations settle
//   b.errors                                // script errors and failed requests so far
//   await b.close();
//
// openBrowser({ root, path: '/anycourse/' }) serves root and opens the site at that
// path, as a host serving it under a sub-path would. goto(…, { reload: true }) is a hard
// reload that bypasses caches and the service worker; add cache: true for an ordinary one.

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { serve } from './serve.mjs';

const BROWSERS = [
  process.env.CHROME_BIN,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);

export const findBrowser = () => BROWSERS.find((b) => existsSync(b)) ?? null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function openBrowser({ width = 1440, height = 900, dark = false, root, path = '/' } = {}) {
  const bin = findBrowser();
  if (!bin) throw new Error('No Chromium-based browser found. Set CHROME_BIN to one.');
  const server = await serve(0, root); // port 0: the system picks a free one, so runs can overlap
  const port = server.address().port;
  const profile = mkdtempSync(join(tmpdir(), 'anycourse-'));
  // CI runners (Ubuntu 24.04) block the browser's sandbox; it is not needed for a local static page.
  // Chrome silently ignores hash changes past ~200 per 10 s ("throttling navigation"); a check makes hundreds.
  const flags = ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--disable-ipc-flooding-protection', ...(process.env.CI ? ['--no-sandbox'] : [])];
  // TMPDIR inside the profile: Chrome's own temp files go wherever it points, and are removed with it
  const child = spawn(bin, [...flags, `--user-data-dir=${profile}`, '--remote-debugging-port=0', 'about:blank'], { stdio: 'ignore', env: { ...process.env, TMPDIR: profile }, detached: process.platform !== 'win32' });
  const exited = new Promise((done) => child.once('exit', done));

  let target;
  for (let i = 0; i < 150 && !target; i++) {
    await sleep(100);
    try {
      const debugPort = readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0];
      target = (await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json()).find((t) => t.type === 'page');
    } catch {}
  }
  if (!target) throw new Error('the browser did not start');

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((ok, no) => ((ws.onopen = ok), (ws.onerror = no)));
  let seq = 0;
  const waiting = new Map();
  const errors = [];
  const listeners = new Set();
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && waiting.has(msg.id)) {
      waiting.get(msg.id)(msg);
      waiting.delete(msg.id);
      return;
    }
    if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text);
    else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') errors.push(`${msg.params.entry.text} ${msg.params.entry.url ?? ''}`.trim());
    for (const fn of listeners) fn(msg);
  };
  const send = (method, params = {}) =>
    new Promise((ok, no) => {
      waiting.set(++seq, (m) => (m.error ? no(new Error(`${method}: ${m.error.message}`)) : ok(m.result)));
      ws.send(JSON.stringify({ id: seq, method, params }));
    });

  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });

  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const base = `http://127.0.0.1:${port}${path}?theme=${dark ? 'dark' : 'light'}`;
  let loaded = false;

  const api = {
    port,
    base,
    errors,
    send,
    eval: evaluate,
    on: (fn) => (listeners.add(fn), () => listeners.delete(fn)),
    /** Open a route ('#/…'); resolves once the app has rendered it. A fresh load with { reload: true } (with { cache: true }, through the caches and the service worker). */
    async goto(hash = '#/', { reload = false, cache = false, timeout = 10000 } = {}) {
      const want = hash || '#/';
      if (!loaded || reload) {
        const ready = new Promise((ok) => {
          const off = api.on((m) => m.method === 'Page.loadEventFired' && (off(), ok()));
        });
        // a navigation that differs only in the hash is not a page load, so reload explicitly
        if (loaded) {
          await evaluate(`history.replaceState(null, '', ${JSON.stringify(want)})`);
          await send('Page.reload', { ignoreCache: !cache });
        } else await send('Page.navigate', { url: `${base}${want}` });
        await ready;
        loaded = true;
      } else {
        await evaluate(`location.hash = ${JSON.stringify(want)}`);
      }
      const ok = await evaluate(`new Promise((done) => {
        const is = () => document.documentElement.dataset.ready === ${JSON.stringify(want)};
        if (is()) return done(true);
        const t = setTimeout(() => done(is()), ${timeout});
        addEventListener('anycourse:ready', function on() { if (is()) { clearTimeout(t); removeEventListener('anycourse:ready', on); done(true); } });
      })`);
      if (!ok) errors.push(`${want}: the app did not report ready within ${timeout} ms`);
      return ok;
    },
    /** Screenshot after entrance animations and transitions have finished. */
    async shot(file) {
      await evaluate(`Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {})))`);
      await sleep(60);
      const { data } = await send('Page.captureScreenshot', { format: 'png' });
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, Buffer.from(data, 'base64'));
      return file;
    },
    async close() {
      try {
        ws.close();
      } catch {}
      // Chrome is a family of processes (renderers, GPU, zygote on Linux); stop the whole group, not just the parent
      try {
        if (process.platform === 'win32') child.kill();
        else process.kill(-child.pid, 'SIGKILL');
      } catch {
        child.kill();
      }
      server.close();
      // wait until Chrome has really gone: on Linux it is still writing to the profile for a moment
      await Promise.race([exited, sleep(5000)]);
      rmSync(profile, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
    },
  };
  return api;
}
