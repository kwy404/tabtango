// Tiny static server for local checks and the browser tests. It serves docs/ under the same
// sub-path the site has on its host (/tabtango/), so relative paths and the service worker
// scope are tested as they will run.
//   node scripts/serve.mjs [port] [root] [base]
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml', '.zip': 'application/zip', '.woff2': 'font/woff2',
};

/** extra: { '/path': async (req, res) => {} } routes outside the base, for test pages. */
export function serve(port = 8080, root = 'docs', { base = '/tabtango/', extra = {} } = {}) {
  const dir = resolve(root);
  const server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (extra[path]) return extra[path](req, res);
    if (path === '/' || path === base.slice(0, -1)) {
      res.writeHead(302, { location: base });
      return res.end();
    }
    try {
      if (!path.startsWith(base)) throw new Error('outside base');
      let file = normalize(join(dir, path.slice(base.length)));
      if (!file.startsWith(dir)) throw new Error('outside root');
      const info = await stat(file).catch(() => null);
      if (info?.isDirectory()) {
        if (!path.endsWith('/')) {
          res.writeHead(301, { location: `${path}/` });
          return res.end();
        }
        file = join(file, 'index.html');
      }
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(body);
    } catch {
      const body = await readFile(join(dir, '404.html')).catch(() => 'not found');
      res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
      res.end(body);
    }
  });
  return new Promise((ok) => server.listen(port, '127.0.0.1', () => ok(server)));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.argv[2] || 8080);
  const base = process.argv[4] || '/tabtango/';
  serve(port, process.argv[3] || 'docs', { base }).then(() => console.log(`serving http://127.0.0.1:${port}${base}`));
}
