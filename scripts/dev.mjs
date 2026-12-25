// Chạy thử trên máy, không cần tài khoản Cloudflare: `node scripts/dev.mjs` rồi mở http://localhost:8787
// - D1 được giả lập bằng SQLite có sẵn trong Node (file .dev/db.sqlite)
// - R2 được giả lập bằng thư mục .dev/r2
// - Đăng nhập thử: http://localhost:8787/auth/dev?name=Tên
// - Dự án tải lên chạy ở http://<slug>.lamchoi.localhost:8787
import http from 'node:http';
import { readFile, writeFile, mkdir, rm, readdir, stat } from 'node:fs/promises';
import { join, extname, normalize, dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import worker from '../src/index.js';

const ROOT = new URL('..', import.meta.url).pathname;
const PUBLIC = join(ROOT, 'public');
const DEV = join(ROOT, '.dev');
const PORT = +(process.env.PORT || 8787);
await mkdir(join(DEV, 'r2'), { recursive: true });

/* ---- D1 giả lập ---- */
const sqlite = new DatabaseSync(join(DEV, 'db.sqlite'));
for (const f of (await readdir(join(ROOT, 'migrations'))).sort()) {
  const sql = (await readFile(join(ROOT, 'migrations', f), 'utf8')).replace(/--.*$/gm, '');
  for (const stmt of sql.split(';').map((x) => x.trim()).filter(Boolean)) {
    try { sqlite.exec(stmt); } catch (e) { if (!/duplicate column/i.test(e.message)) throw e; }
  }
}
class Stmt {
  constructor(sql, args = []) { this.sql = sql; this.args = args; }
  bind(...a) { return new Stmt(this.sql, a); }
  async first() { return sqlite.prepare(this.sql).get(...this.args) ?? null; }
  async all() { return { results: sqlite.prepare(this.sql).all(...this.args) }; }
  async run() { const r = sqlite.prepare(this.sql).run(...this.args); return { meta: { changes: r.changes } }; }
}
const DB = { prepare: (sql) => new Stmt(sql), batch: async (list) => Promise.all(list.map((s) => s.run())) };

/* ---- R2 giả lập ---- */
const MPU = new Map();
const r2path = (k) => join(DEV, 'r2', encodeURIComponent(k));
const SITES = {
  async put(key, data, opts = {}) {
    const buf = data instanceof ArrayBuffer ? Buffer.from(data) : Buffer.from(data.buffer ? data : await new Response(data).arrayBuffer());
    await writeFile(r2path(key), buf);
    await writeFile(r2path(key) + '.meta', JSON.stringify(opts.httpMetadata || {}));
    return { key, size: buf.length };
  },
  async get(key) {
    try {
      const body = await readFile(r2path(key));
      const meta = JSON.parse(await readFile(r2path(key) + '.meta', 'utf8'));
      return {
        body,
        size: body.length,
        text: async () => body.toString('utf8'),
        arrayBuffer: async () => body.buffer.slice(body.byteOffset, body.byteOffset + body.length),
        httpEtag: `"${body.length}"`,
        writeHttpMetadata: (h) => meta.contentType && h.set('content-type', meta.contentType),
      };
    } catch { return null; }
  },
  async delete(keys) {
    for (const k of [].concat(keys)) { await rm(r2path(k), { force: true }); await rm(r2path(k) + '.meta', { force: true }); }
  },
  async list({ prefix }) {
    const names = (await readdir(join(DEV, 'r2'))).filter((n) => !n.endsWith('.meta')).map(decodeURIComponent);
    const keys = names.filter((k) => k.startsWith(prefix || '')).sort();
    const objects = [];
    for (const key of keys) objects.push({ key, size: (await stat(r2path(key))).size });
    return { objects, truncated: false };
  },
  // Gửi file lớn theo từng phần (R2 multipart)
  async createMultipartUpload(key, opts = {}) {
    const uploadId = Math.random().toString(36).slice(2);
    MPU.set(uploadId, { key, opts, parts: new Map() });
    return { key, uploadId };
  },
  resumeMultipartUpload(key, uploadId) {
    const u = MPU.get(uploadId);
    return {
      async uploadPart(n, data) {
        if (!u || u.key !== key) throw new Error('no upload');
        u.parts.set(n, Buffer.from(await new Response(data).arrayBuffer()));
        return { partNumber: n, etag: 'e' + n };
      },
      async complete(parts) {
        if (!u || u.key !== key) throw new Error('no upload');
        const buf = Buffer.concat(parts.map((p) => u.parts.get(p.partNumber)));
        MPU.delete(uploadId);
        return SITES.put(key, buf, u.opts);
      },
      async abort() { MPU.delete(uploadId); },
    };
  },
};

/* ---- File tĩnh ---- */
const TYPES = { '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const ASSETS = {
  async fetch(req) {
    let p = normalize(decodeURIComponent(new URL(req.url).pathname)).replace(/^(\.\.[/\\])+/, '');
    if (p.endsWith('/')) p += 'index.html';
    try {
      const f = await readFile(join(PUBLIC, p));
      return new Response(f, { headers: { 'content-type': TYPES[extname(p)] || 'application/octet-stream' } });
    } catch { return new Response('Not found', { status: 404 }); }
  },
};

const env = {
  DB, SITES, ASSETS,
  SITE_URL: `http://localhost:${PORT}`,
  APP_DOMAIN: 'lamchoi.localhost',
  APP_PROTO: 'http',
  APP_ORIGIN_SUFFIX: `:${PORT}`,
  DEV_LOGIN: '1',
  ADMIN_EMAILS: process.env.ADMIN_EMAILS || 'admin@dev.local',
};

http
  .createServer(async (req, res) => {
    try {
      const host = (req.headers.host || `localhost:${PORT}`).split(':')[0];
      const url = new URL(req.url, `http://${host}:${PORT}`);
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const body = chunks.length ? Buffer.concat(chunks) : undefined;
      const headers = { ...req.headers };
      if (headers.origin) headers.origin = headers.origin; // giữ nguyên
      const request = new Request(url, { method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : body, duplex: 'half' });
      const r = await worker.fetch(request, env);
      const h = {};
      r.headers.forEach((v, k) => { if (k === 'set-cookie') return; h[k] = v; });
      const cookies = r.headers.getSetCookie ? r.headers.getSetCookie() : [];
      if (cookies.length) h['set-cookie'] = cookies;
      res.writeHead(r.status, h);
      res.end(r.body ? Buffer.from(await r.arrayBuffer()) : undefined);
    } catch (e) {
      console.error(e);
      res.writeHead(500); res.end(String(e.stack));
    }
  })
  .listen(PORT, () => console.log(`Làm Chơi chạy ở http://localhost:${PORT}`));
