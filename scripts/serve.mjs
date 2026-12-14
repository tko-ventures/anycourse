// A tiny static server for the site (it has no build step, but ES
// modules need http://, not file://).   node scripts/serve.mjs [port]

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { realpathSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { meta } from '../engine/outline.js';
import { shareFile } from './share.mjs';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8', '.png': 'image/png' };

export function serve(port = 5173, base = root) {
  const server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = normalize(join(base, path.endsWith('/') ? `${path}index.html` : path)); // a directory serves its index.html, as hosts do
    if (!file.startsWith(base)) return res.writeHead(403).end();
    try {
      let body = await readFile(file);
      // always revalidate, as Vercel serves static files (max-age=0, must-revalidate): an
      // edit shows on the next load, and an unchanged file costs a 304, not its bytes
      const etag = `"${createHash('sha1').update(body).digest('base64url')}"`;
      if (req.headers['if-none-match'] === etag) return res.writeHead(304, { etag, 'cache-control': 'no-cache' }).end();
      const headers = { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache', etag };
      // compress text like any real host does, so measurements here mean something
      if (/gzip/.test(req.headers['accept-encoding'] ?? '') && /text|json|svg/.test(headers['content-type'])) {
        body = gzipSync(body);
        headers['content-encoding'] = 'gzip';
      }
      res.writeHead(200, headers).end(body);
    } catch {
      // the source tree has no share pages or banners at their published paths: make them (scripts/share.mjs)
      const made = base === root ? await shareFile(path).catch(() => null) : null;
      if (made) return res.writeHead(200, { 'content-type': made.type, 'cache-control': 'no-cache' }).end(made.body ?? (await readFile(made.file)));
      res.writeHead(404).end('not found');
    }
  });
  return new Promise((done) => server.listen(port, '127.0.0.1', () => done(server)));
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.argv[2]) || 5173;
  await serve(port);
  console.log(`${meta.title} → http://127.0.0.1:${port}/`);
}
