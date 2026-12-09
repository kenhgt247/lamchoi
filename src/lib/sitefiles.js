// Xử lý file người dùng tải lên và phục vụ chúng ở <slug>.lamchoi.app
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
};

const JUNK = /(^|\/)(__MACOSX|\.DS_Store|Thumbs\.db|desktop\.ini|\.git|node_modules)(\/|$)/i;

export class UploadError extends Error {
  constructor(code) { super(code); this.code = code; }
}

const ext = (p) => (p.match(/\.([a-z0-9]+)$/i) || [, ''])[1].toLowerCase();

function cleanPath(p) {
  const parts = p.split('/').filter((x) => x && x !== '.');
  if (parts.some((x) => x === '..')) return null;
  return parts.join('/');
}

/** Biến file tải lên (.html hoặc .zip) thành danh sách file sạch, có index.html ở gốc */
export async function prepareFiles(file) {
  if (!file || typeof file === 'string' || !file.size) throw new UploadError('no_file');
  if (file.size > MAX_UPLOAD) throw new UploadError('too_big');
  const e = ext(file.name);
  let files;
  if (e === 'html' || e === 'htm') {
    files = [{ path: 'index.html', data: new Uint8Array(await file.arrayBuffer()) }];
  } else if (e === 'zip') {
    try {
      files = await unzip(await file.arrayBuffer(), { maxEntries: 1000, maxTotal: MAX_TOTAL });
    } catch (err) {
      if (err instanceof ZipError) throw new UploadError('zip_' + err.message);
      throw new UploadError('zip_bad_zip');
    }
  } else {
    throw new UploadError('bad_type');
  }

  let skipped = 0;
  files = files
    .map((f) => ({ ...f, path: cleanPath(f.path) }))
    .filter((f) => {
      if (!f.path || JUNK.test(f.path)) return false;
      if (!TYPES[ext(f.path)]) { skipped++; return false; }
      return true;
    });
  if (!files.length) throw new UploadError('empty');

  // Bỏ thư mục bọc ngoài: "my-game/index.html" -> "index.html"
  while (!files.some((f) => f.path.toLowerCase() === 'index.html')) {
    const first = files[0].path.split('/')[0];
    if (files.every((f) => f.path.startsWith(first + '/'))) {
      files = files.map((f) => ({ ...f, path: f.path.slice(first.length + 1) }));
    } else break;
  }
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

export async function storeFiles(bucket, slug, files) {
  for (let i = 0; i < files.length; i += 10) {
    await Promise.all(
      files.slice(i, i + 10).map((f) =>
        bucket.put(`s/${slug}/${f.path}`, f.data, { httpMetadata: { contentType: TYPES[ext(f.path)] } })
      )
    );
  }
}

export async function deletePrefix(bucket, prefix) {
  let cursor;
  do {
    const list = await bucket.list({ prefix, cursor });
    if (list.objects.length) await bucket.delete(list.objects.map((o) => o.key));
    cursor = list.truncated ? list.cursor : undefined;
  } while (cursor);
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
  const row = await env.DB.prepare("SELECT status FROM projects WHERE slug = ? AND mode = 'hosted'").bind(slug).first();
  if (!row) return notFound('Không tìm thấy dự án này.');
  if (row.status !== 'live') return notFound('Dự án này đã bị tạm ẩn.');

  const url = new URL(request.url);
  let path;
  try { path = cleanPath(decodeURIComponent(url.pathname)); } catch { path = null; }
  if (path == null) return notFound('Đường dẫn không hợp lệ.');
  if (path === '' || url.pathname.endsWith('/')) path = (path ? path + '/' : '') + 'index.html';

  let obj = await env.SITES.get(`s/${slug}/${path}`);
  if (!obj && !ext(path)) obj = (await env.SITES.get(`s/${slug}/${path}/index.html`)) || (await env.SITES.get(`s/${slug}/index.html`));
  if (!obj) return notFound('Không tìm thấy file này trong dự án.');

  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set('etag', obj.httpEtag);
  headers.set('cache-control', 'public, max-age=120');
  headers.set('x-content-type-options', 'nosniff');
  headers.set('referrer-policy', 'strict-origin-when-cross-origin');
  if (request.headers.get('if-none-match') === obj.httpEtag) return new Response(null, { status: 304, headers });
  return new Response(request.method === 'HEAD' ? null : obj.body, { headers });
}
