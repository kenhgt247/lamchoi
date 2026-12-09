// Chạy thử trên máy không cần cài gì thêm: `node scripts/dev.mjs` rồi mở http://localhost:8787
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import worker from '../src/index.js';

const PUBLIC = new URL('../public/', import.meta.url).pathname;
const TYPES = { '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.json': 'application/json' };
const PORT = process.env.PORT || 8787;

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    let p = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
    if (p.endsWith('/')) p += 'index.html';
    try {
      const file = await readFile(join(PUBLIC, p));
      res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' });
      return res.end(file);
    } catch {}
    const r = await worker.fetch(new Request(url, { headers: req.headers }));
    res.writeHead(r.status, Object.fromEntries(r.headers));
    res.end(Buffer.from(await r.arrayBuffer()));
  })
  .listen(PORT, () => console.log(`Làm Chơi chạy ở http://localhost:${PORT}`));
