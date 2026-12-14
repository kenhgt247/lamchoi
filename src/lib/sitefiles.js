// Xử lý file người dùng tải lên và phục vụ chúng ở <slug>.lamchoi.app
import { redirectTarget } from './slugs.js';
import { linkPage } from './linkpage.js';
import { unzip, ZipError } from './zip.js';

export const MAX_UPLOAD = 20 * 1024 * 1024; // 20 MB file tải lên
export const MAX_TOTAL = 80 * 1024 * 1024; // 80 MB sau khi giải nén

export const TYPES = {
  html: 'text/html; charset=utf-8', htm: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8',
  json: 'application/json; charset=utf-8', map: 'application/json; charset=utf-8',
  txt: 'text/plain; charset=utf-8', md: 'text/plain; charset=utf-8', csv: 'text/csv; charset=utf-8', xml: 'application/xml; charset=utf-8',
  svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', ico: 'image/x-icon', bmp: 'image/bmp',
  mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', m4a: 'audio/mp4', aac: 'audio/aac', flac: 'audio/flac',
  mp4: 'video/mp4', webm: 'video/webm',
  woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf', otf: 'font/otf',
  wasm: 'application/wasm', glb: 'model/gltf-binary', gltf: 'model/gltf+json', bin: 'application/octet-stream', obj: 'text/plain; charset=utf-8', mtl: 'text/plain; charset=utf-8',
  webmanifest: 'application/manifest+json', pdf: 'application/pdf',
  // Game xuất từ Unity / Godot (file dữ liệu lớn)
  data: 'application/octet-stream', unityweb: 'application/octet-stream', pck: 'application/octet-stream',
};

const JUNK = /(^|\/)(__MACOSX|\.DS_Store|Thumbs\.db|desktop\.ini|\.git|node_modules)(\/|$)/i;

export class UploadError extends Error {
  constructor(code) { super(code); this.code = code; }
}

export const ext = (p) => (p.match(/\.([a-z0-9]+)$/i) || [, ''])[1].toLowerCase();

function cleanPath(p) {
  const parts = p.split('/').filter((x) => x && x !== '.');
  if (parts.some((x) => x === '..')) return null;
  return parts.join('/');
}

/** Đường dẫn một file trong dự án có hợp lệ không (dùng khi trình duyệt gửi từng file lên) */
export function validPath(p) {
  return typeof p === 'string' && p.length > 0 && p.length <= 300 && !/[\\\0]/.test(p) && cleanPath(p) === p && !!TYPES[ext(p)] && !JUNK.test(p) && !VER_DIR.test(p);
}

/** Biến file tải lên (.html hoặc .zip) thành danh sách file sạch, có index.html ở gốc */
export async function prepareFiles(file) {
  if (!file || typeof file === 'string' || !file.size) throw new UploadError('no_file');
  if (file.size > MAX_UPLOAD) throw new UploadError('too_big');
  const e = ext(file.name);
  if (e === 'html' || e === 'htm') {
    return finish([{ path: 'index.html', data: new Uint8Array(await file.arrayBuffer()) }]);
  }
  if (e === 'zip') return prepareZip(await file.arrayBuffer());
  throw new UploadError('bad_type');
}

/** Từ file .zip. fromRepo = zip tải từ GitHub (mã nguồn) */
export async function prepareZip(buf, { fromRepo = false } = {}) {
  let files;
  try {
    files = await unzip(buf, { maxEntries: fromRepo ? 3000 : 1000, maxTotal: MAX_TOTAL });
  } catch (err) {
    if (err instanceof ZipError) throw new UploadError('zip_' + err.message);
    throw new UploadError('zip_bad_zip');
  }
  files = files.map((f) => ({ ...f, path: cleanPath(f.path) })).filter((f) => f.path && !JUNK.test(f.path));
  // Hai file trùng đường dẫn trong cùng một zip → không biết lấy file nào, báo lỗi rõ ràng
  const seen = new Set();
  for (const f of files) {
    if (seen.has(f.path)) throw new UploadError('dup_path');
    seen.add(f.path);
  }
  files = stripWrapper(files);

  if (fromRepo) {
    // Repo đã có thư mục build sẵn (dist, build, out, docs) thì lấy thư mục đó
    for (const d of ['dist', 'build', 'out', 'docs', 'public']) {
      const sub = files.filter((f) => f.path.startsWith(d + '/'));
      if (sub.some((f) => f.path === d + '/index.html') && (d !== 'public' || !files.some((f) => f.path === 'package.json'))) {
        return finish(sub.map((f) => ({ ...f, path: f.path.slice(d.length + 1) })));
      }
    }
    // Dự án React/Vite/Next... chưa build thì báo cần build
    const pkg = files.find((f) => f.path === 'package.json');
    if (pkg) {
      try {
        const j = JSON.parse(new TextDecoder().decode(pkg.data));
        if (j.scripts && j.scripts.build) throw new UploadError('needs_build');
      } catch (e) {
        if (e instanceof UploadError) throw e;
      }
    }
  }
  return finish(files);
}

function stripWrapper(files) {
  // Bỏ thư mục bọc ngoài: "my-game/index.html" -> "index.html"
  while (files.length && !files.some((f) => f.path.toLowerCase() === 'index.html' || f.path === 'package.json')) {
    const first = files[0].path.split('/')[0];
    if (files.every((f) => f.path.startsWith(first + '/'))) files = files.map((f) => ({ ...f, path: f.path.slice(first.length + 1) }));
    else break;
  }
  return files;
}

function finish(all) {
  let skipped = 0;
  let files = all.filter((f) => {
    // Bỏ loại file không hỗ trợ, đường dẫn quá dài, thư mục trùng tên với thư mục phiên bản (@123…)
    if (!TYPES[ext(f.path)] || f.path.length > 300 || VER_DIR.test(f.path)) { skipped++; return false; }
    return true;
  });
  if (!files.length) throw new UploadError('empty');
  files = stripWrapper(files);
  if (!files.some((f) => f.path === 'index.html')) {
    const idx = files.find((f) => f.path.toLowerCase() === 'index.html');
    const rootHtml = files.filter((f) => !f.path.includes('/') && /\.html?$/i.test(f.path));
    if (idx) idx.path = 'index.html';
    else if (rootHtml.length === 1) files.push({ path: 'index.html', data: rootHtml[0].data });
    else throw new UploadError('no_index');
  }
  const size = files.reduce((s, f) => s + f.data.length, 0);
  return { files, skipped, size };
}

/** Tải mã nguồn repo GitHub công khai (nhánh mặc định) */
export async function fetchGithubZip(repoUrl) {
  const m = String(repoUrl).match(/^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/i);
  if (!m) throw new UploadError('github_url');
  const res = await fetch(`https://github.com/${m[1]}/${m[2]}/archive/HEAD.zip`, {
    headers: { 'user-agent': 'lamchoi.com' },
    redirect: 'follow',
  });
  if (res.status === 404) throw new UploadError('github_not_found');
  if (!res.ok) throw new UploadError('github_fetch');
  const buf = await res.arrayBuffer();
  if (buf.byteLength > 50 * 1024 * 1024) throw new UploadError('too_big');
  return { buf, repo: `${m[1]}/${m[2]}` };
}

/** Thư mục chứa file của một phiên bản. Dự án cũ (ver rỗng) nằm thẳng ở s/<slug>/ */
export const siteBase = (slug, ver) => (ver ? `s/${slug}/@${ver}/` : `s/${slug}/`);
const VER_DIR = /^@\d+\//;

export async function storeFiles(bucket, slug, files, ver) {
  const base = siteBase(slug, ver);
  for (let i = 0; i < files.length; i += 10) {
    await Promise.all(
      files.slice(i, i + 10).map((f) =>
        bucket.put(base + f.path, f.data, { httpMetadata: { contentType: TYPES[ext(f.path)] } })
      )
    );
  }
}

export async function deletePrefix(bucket, prefix, keep) {
  let cursor;
  do {
    const list = await bucket.list({ prefix, cursor });
    const keys = list.objects.map((o) => o.key).filter((k) => !keep || !keep(k.slice(prefix.length)));
    if (keys.length) await bucket.delete(keys);
    cursor = list.truncated ? list.cursor : undefined;
  } while (cursor);
}

/** Xóa đúng một phiên bản (không đụng các phiên bản khác) */
export function deleteVersion(bucket, slug, ver) {
  return ver ? deletePrefix(bucket, siteBase(slug, ver)) : deletePrefix(bucket, siteBase(slug), (rest) => VER_DIR.test(rest));
}

/** Số phiên bản mới: tăng dần, không trùng phiên bản cũ */
export function nextVersion(old) {
  return Math.max(Date.now(), (old || 0) + 1);
}

function notFound(msg) {
  return new Response(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>404</title><body style="font-family:system-ui;background:#0b0a14;color:#eee;display:grid;place-items:center;height:100vh;margin:0;text-align:center"><div><h1 style="font-size:64px;margin:0">404</h1><p>${msg}</p><a style="color:#f9a8d4" href="https://lamchoi.com">lamchoi.com</a></div>`,
    { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } }
  );
}

/** Phục vụ dự án ở <slug>.lamchoi.app */
export async function serveSite(request, env, slug) {
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return notFound('Không tìm thấy dự án.');
  const row = await projectStatus(env, slug);
  if (!row) {
    // Địa chỉ cũ của dự án đã đổi tên → chuyển sang địa chỉ mới (giữ nguyên đường dẫn bên trong)
    const to = await redirectTarget(env, slug);
    if (to) { const u = new URL(request.url); u.hostname = u.hostname.replace(/^[^.]+/, to); return Response.redirect(u.toString(), 301); }
    return notFound('Không tìm thấy dự án này.');
  }
  if (row.status === 'review') return notFound('Dự án này đang chờ quản trị viên duyệt. Quay lại sau ít phút nhé.<br>This project is waiting for review.');
  if (row.status !== 'live') return notFound('Dự án này đã bị tạm ẩn.');
  // Dự án dạng "dán link": trang giới thiệu + nút mở (link ngắn), không tự chuyển thẳng
  if (row.mode === 'link') return (await linkPage(env, slug, env.SITE_URL)) || notFound('Không tìm thấy dự án này.');

  // Lấy từ bộ nhớ đệm của Cloudflare gần người dùng (R2 ở xa nên đây là phần tăng tốc lớn nhất)
  const read = async () => {
    const res = await readSite(request, env, row.fslug || slug, row.files_ver);
    // Vừa có phiên bản mới mà bộ nhớ tạm còn giữ số cũ → hỏi lại D1 một lần
    if (res.status === 404 && row.cached) {
      const fresh = await projectStatus(env, slug, true);
      if (fresh && fresh.status === 'live' && fresh.files_ver !== row.files_ver) return readSite(request, env, fresh.fslug || slug, fresh.files_ver);
    }
    return res;
  };
  // Lấy từ bộ nhớ đệm của Cloudflare gần người dùng (R2 ở xa nên đây là phần tăng tốc lớn nhất)
  if (request.method === 'GET' && !request.headers.get('if-none-match')) {
    return edgeCached(request, 120, read, `v${row.files_ver || 0}`);
  }
  return read();
}

async function readSite(request, env, slug, ver) {
  const url = new URL(request.url);
  let path;
  try { path = cleanPath(decodeURIComponent(url.pathname)); } catch { path = null; }
  if (path == null) return notFound('Đường dẫn không hợp lệ.');
  if (path === '' || url.pathname.endsWith('/')) path = (path ? path + '/' : '') + 'index.html';

  if (!ver && VER_DIR.test(path)) return notFound('Không tìm thấy file này trong dự án.');
  const base = siteBase(slug, ver);
  let obj = await env.SITES.get(base + path);
  if (!obj && !ext(path)) obj = (await env.SITES.get(`${base}${path}/index.html`)) || (await env.SITES.get(`${base}index.html`));
  if (!obj) return notFound('Không tìm thấy file này trong dự án.');

  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set('etag', obj.httpEtag);
  headers.set('cache-control', 'public, max-age=120');
  headers.set('x-content-type-options', 'nosniff');
  headers.set('referrer-policy', 'strict-origin-when-cross-origin');
  if (request.headers.get('if-none-match') === obj.httpEtag) return new Response(null, { status: 304, headers });
  if (request.method === 'HEAD') return new Response(null, { headers });
  // Trang HTML: gắn nút nhỏ "Làm Chơi · Báo cáo" ở góc (tự ẩn khi đang chạy trong khung của lamchoi.com)
  if ((headers.get('content-type') || '').startsWith('text/html') && obj.size < 5 * 1024 * 1024) {
    const html = await obj.text();
    const tag = badge(env.SITE_URL || 'https://lamchoi.com', slug);
    const i = html.toLowerCase().lastIndexOf('</body>');
    return new Response(i >= 0 ? html.slice(0, i) + tag + html.slice(i) : html + tag, { headers });
  }
  return new Response(obj.body, { headers });
}

function badge(site, slug) {
  const href = `${site}/p/${slug}`;
  return `<script>/* Làm Chơi */(function(){try{if(window.self!==window.top)return}catch(e){return}var d=document,h=d.createElement('div');h.style.cssText='position:fixed;right:10px;bottom:10px;z-index:2147483647';var s=h.attachShadow({mode:'closed'});s.innerHTML='<style>.w{display:flex;align-items:center;gap:2px;font:600 12px system-ui,-apple-system,sans-serif;background:rgba(20,17,34,.85);border:1px solid rgba(255,255,255,.18);border-radius:999px;padding:2px;backdrop-filter:blur(6px);box-shadow:0 4px 14px rgba(0,0,0,.3)}a{color:#fff;text-decoration:none;padding:5px 9px;border-radius:999px}a:hover{background:rgba(255,255,255,.12)}b{color:#f9a8d4}.r{color:#fca5a5}button{border:0;background:none;color:#aaa;cursor:pointer;font:13px system-ui;padding:4px 8px 4px 2px}</style><div class="w"><a href="${href}" target="_blank" rel="noopener">✦ <b>Làm Chơi</b></a><a class="r" href="${href}#report" target="_blank" rel="noopener" title="Báo cáo / Report">⚑</a><button title="Ẩn / Hide">✕</button></div>';s.querySelector('button').onclick=function(){h.remove()};(d.body||d.documentElement).appendChild(h)})();</script>`;
}

/** Đọc toàn bộ file của một dự án từ R2 (dùng cho Làm lại và Tải mã nguồn) */
export async function readSiteFiles(bucket, slug, ver) {
  const prefix = siteBase(slug, ver);
  const keys = [];
  let cursor;
  do {
    const list = await bucket.list({ prefix, cursor });
    keys.push(...list.objects.map((o) => o.key).filter((k) => ver || !VER_DIR.test(k.slice(prefix.length))));
    cursor = list.truncated ? list.cursor : undefined;
  } while (cursor);
  const files = [];
  for (let i = 0; i < keys.length; i += 10) {
    const got = await Promise.all(keys.slice(i, i + 10).map(async (k) => {
      const o = await bucket.get(k);
      return o ? { path: k.slice(prefix.length), data: new Uint8Array(await new Response(o.body).arrayBuffer()) } : null;
    }));
    files.push(...got.filter(Boolean));
  }
  return files;
}

/* ---------- Bộ nhớ đệm ---------- */
const STATUS = new Map(); // slug -> { row, at }
/** Quên trạng thái đã nhớ (gọi ngay sau khi ẩn, cập nhật, quay lại bản trước) */
export function forgetStatus(slug) { STATUS.delete(slug); }
async function projectStatus(env, slug, fresh = false) {
  const hit = STATUS.get(slug);
  if (!fresh && hit && Date.now() - hit.at < 20000) return hit.row && { ...hit.row, cached: true };
  const row = await env.DB.prepare("SELECT status, mode, files_ver, COALESCE(files_slug, slug) AS fslug FROM projects WHERE slug = ? AND mode IN ('hosted', 'link')").bind(slug).first();
  STATUS.set(slug, { row, at: Date.now() });
  if (STATUS.size > 5000) STATUS.clear();
  return row;
}

/** Lưu phản hồi GET vào bộ nhớ đệm Cloudflare (caches.default) trong `ttl` giây */
export async function edgeCached(request, ttl, make, variant) {
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  if (!cache || request.method !== 'GET') return make();
  const u = new URL(request.url);
  if (variant) u.searchParams.set('__lcv', variant); // mỗi phiên bản một khóa riêng → cập nhật là thấy ngay
  const key = new Request(u.toString(), { method: 'GET' });
  const hit = await cache.match(key);
  if (hit) return hit;
  const res = await make();
  if (res.status === 200) {
    const copy = new Response(res.clone().body, res);
    copy.headers.set('cache-control', `public, max-age=${ttl}`);
    await cache.put(key, copy);
  }
  return res;
}
