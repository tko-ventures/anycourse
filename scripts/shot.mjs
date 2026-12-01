// Open lesson steps, the course map or a page in a headless Chromium browser: save
// a screenshot of each and report any script error, to check a diagram by eye.
//   node scripts/shot.mjs <lesson-id> [steps] [--dark] [--size 1440x900] [--out dir] [--no-shot]
//   node scripts/shot.mjs why-cache 6          one step
//   node scripts/shot.mjs why-cache 1,4,7      several
//   node scripts/shot.mjs why-cache all        every step
//   node scripts/shot.mjs home                 the course map
//   node scripts/shot.mjs glossary             a page (any id in course.js pages), or glossary/c for an anchor
//   node scripts/shot.mjs why-cache all --size 390x844   a phone
// Screenshots land in shots/<lesson>-<step>.png (shots/ is git-ignored).

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { serve } from './serve.mjs';
import { findLesson, lessonUrl } from '../engine/outline.js';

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

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i < 0 ? null : args.splice(i, 2)[1];
};
const outDir = resolve(flag('--out') ?? 'shots');
const [width, height] = (flag('--size') ?? '1440x900').split('x').map(Number);
const dark = args.includes('--dark');
const noShot = args.includes('--no-shot');
const [lesson = 'home', stepsArg = '1'] = args.filter((a) => !a.startsWith('--'));

const browser = BROWSERS.find((b) => existsSync(b));
if (!browser) {
  console.error('No Chromium-based browser found. Set CHROME_BIN to one.');
  process.exit(1);
}

const isLesson = !!findLesson(lesson);
let steps = [1];
if (isLesson) {
  if (stepsArg === 'all') {
    const mod = await import(lessonUrl(lesson));
    steps = mod.default.steps.map((_, i) => i + 1);
  } else steps = stepsArg.split(',').map(Number);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Port 0 lets the system pick free ports, so several of these can run at once.
const server = await serve(0);
const port = server.address().port;
const profile = mkdtempSync(join(tmpdir(), 'anycourse-shot-'));
// CI runners (Ubuntu 24.04) block the browser's sandbox; it is not needed for a local static page.
const sandbox = process.env.CI ? ['--no-sandbox'] : [];
const child = spawn(browser, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', ...sandbox, `--user-data-dir=${profile}`, '--remote-debugging-port=0', 'about:blank'], { stdio: 'ignore' });

let failed = false;
try {
  let target;
  for (let i = 0; i < 75 && !target; i++) {
    await sleep(200);
    try {
      const debugPort = readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0];
      target = (await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json()).find((t) => t.type === 'page');
    } catch {}
  }
  if (!target) throw new Error('the browser did not start');

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((ok, no) => {
    ws.onopen = ok;
    ws.onerror = no;
  });
  let seq = 0;
  const waiting = new Map();
  const problems = [];
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && waiting.has(msg.id)) {
      waiting.get(msg.id)(msg.result ?? msg.error);
      waiting.delete(msg.id);
    } else if (msg.method === 'Runtime.exceptionThrown') {
      problems.push(msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text);
    } else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
      problems.push(`${msg.params.entry.text} ${msg.params.entry.url ?? ''}`);
    }
  };
  const send = (method, params = {}) =>
    new Promise((ok) => {
      waiting.set(++seq, ok);
      ws.send(JSON.stringify({ id: seq, method, params }));
    });

  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  if (!noShot) mkdirSync(outDir, { recursive: true });

  for (const step of steps) {
    problems.length = 0;
    const hash = lesson === 'home' ? '#/' : isLesson ? `#/${lesson}/${step}` : `#/${lesson}`;
    await send('Page.navigate', { url: `http://127.0.0.1:${port}/?theme=${dark ? 'dark' : 'light'}&n=${step}${hash}` });
    await sleep(1500);
    const name = isLesson ? `${lesson}-${step}` : lesson.replace('/', '-');
    if (!noShot) {
      const shot = await send('Page.captureScreenshot', { format: 'png' });
      const file = join(outDir, `${name}${dark ? '-dark' : ''}.png`);
      writeFileSync(file, Buffer.from(shot.data, 'base64'));
      console.log(file);
    }
    if (problems.length) {
      failed = true;
      console.log(`✗ ${name}: ${[...new Set(problems)].join('\n  ')}`);
    } else if (noShot) console.log(`✓ ${name}`);
  }
  ws.close();
} catch (e) {
  failed = true;
  console.error(e.message);
} finally {
  child.kill();
  server.close();
  await sleep(150);
  rmSync(profile, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
