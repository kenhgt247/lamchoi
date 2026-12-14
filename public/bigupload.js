// Tải game lớn (chỉ quản trị viên). Trình duyệt tự giải nén file .zip rồi gửi TỪNG FILE lên máy chủ,
// file nào lớn thì chia phần. Nhờ vậy máy chủ (Cloudflare Worker gói miễn phí) không phải giữ cả game trong bộ nhớ.
// Dùng: const id = await bigUpload(file, { slug, onProgress }); rồi gửi form kèm big=id.

const MB = 1024 * 1024;
export const MAX_ZIP = 500 * MB;

// Giống quy tắc trên máy chủ (src/lib/sitefiles.js)
const TYPES = 'html htm css js mjs json map txt md csv xml svg png jpg jpeg gif webp avif ico bmp mp3 wav ogg m4a aac flac mp4 webm woff woff2 ttf otf wasm glb gltf bin obj mtl webmanifest pdf data unityweb pck'.split(' ');
const JUNK = /(^|\/)(__MACOSX|\.DS_Store|Thumbs\.db|desktop\.ini|\.git|node_modules)(\/|$)/i;
const VER_DIR = /^@\d+\//;
const ext = (p) => (p.match(/\.([a-z0-9]+)$/i) || [, ''])[1].toLowerCase();

export class BigError extends Error {
  constructor(code) { super(code); this.code = code; }
}

function cleanPath(p) {
  const parts = p.split('/').filter((x) => x && x !== '.');
  if (parts.some((x) => x === '..')) return null;
  return parts.join('/');
}

/** Đọc mục lục file .zip (không giải nén) */
async function listZip(file) {
  const tailLen = Math.min(file.size, 65557 + 22);
  const tail = new Uint8Array(await file.slice(file.size - tailLen).arrayBuffer());
  const tv = new DataView(tail.buffer);
  let eocd = -1;
  for (let i = tail.length - 22; i >= 0; i--) if (tv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new BigError('zip_bad_zip');
  const count = tv.getUint16(eocd + 10, true);
  const cdSize = tv.getUint32(eocd + 12, true);
  const cdOff = tv.getUint32(eocd + 16, true);
  if (count === 0xffff || cdOff === 0xffffffff) throw new BigError('zip_unsupported'); // ZIP64
  const cd = new Uint8Array(await file.slice(cdOff, cdOff + cdSize).arrayBuffer());
  const dv = new DataView(cd.buffer);
  const dec = new TextDecoder();
  const out = [];
  let p = 0;
  for (let n = 0; n < count; n++) {
    if (p + 46 > cd.length || dv.getUint32(p, true) !== 0x02014b50) throw new BigError('zip_bad_zip');
    const flags = dv.getUint16(p + 8, true);
    const method = dv.getUint16(p + 10, true);
    const csize = dv.getUint32(p + 20, true);
    const usize = dv.getUint32(p + 24, true);
    const nlen = dv.getUint16(p + 28, true);
    const elen = dv.getUint16(p + 30, true);
    const clen = dv.getUint16(p + 32, true);
    const local = dv.getUint32(p + 42, true);
    const name = dec.decode(cd.subarray(p + 46, p + 46 + nlen));
    p += 46 + nlen + elen + clen;
    if (name.endsWith('/')) continue;
    if (flags & 1) throw new BigError('zip_encrypted');
    if (method !== 0 && method !== 8) throw new BigError('zip_unsupported');
    if (csize === 0xffffffff || usize === 0xffffffff) throw new BigError('zip_unsupported');
    out.push({ path: name.replace(/\\/g, '/'), method, csize, size: usize, local });
  }
  return out;
}

function stripWrapper(files) {
  while (files.length && !files.some((f) => f.path.toLowerCase() === 'index.html' || f.path === 'package.json')) {
    const first = files[0].path.split('/')[0];
    if (files.every((f) => f.path.startsWith(first + '/'))) files = files.map((f) => ({ ...f, path: f.path.slice(first.length + 1) }));
    else break;
  }
  return files;
}

/** Danh sách file sẽ đưa lên (cùng quy tắc với tải file nhỏ) */
export async function planFiles(file) {
  const e = ext(file.name);
  if (e === 'html' || e === 'htm') return { files: [{ path: 'index.html', size: file.size, whole: true }], skipped: 0 };
  if (e !== 'zip') throw new BigError('bad_type');
  let files = (await listZip(file)).map((f) => ({ ...f, path: cleanPath(f.path) })).filter((f) => f.path && !JUNK.test(f.path));
  const seen = new Set();
  for (const f of files) {
    if (seen.has(f.path)) throw new BigError('dup_path');
    seen.add(f.path);
  }
  files = stripWrapper(files);
  let skipped = 0;
  files = files.filter((f) => {
    if (!TYPES.includes(ext(f.path)) || f.path.length > 300 || VER_DIR.test(f.path)) { skipped++; return false; }
    return true;
  });
  if (!files.length) throw new BigError('empty');
  files = stripWrapper(files);
  if (!files.some((f) => f.path === 'index.html')) {
    const idx = files.find((f) => f.path.toLowerCase() === 'index.html');
    const rootHtml = files.filter((f) => !f.path.includes('/') && /\.html?$/i.test(f.path));
    if (idx) idx.path = 'index.html';
    else if (rootHtml.length === 1) files.push({ ...rootHtml[0], path: 'index.html' });
    else throw new BigError('no_index');
  }
  return { files, skipped };
}

/** Lấy dữ liệu đã giải nén của một file trong zip (dạng Blob, trình duyệt tự lo bộ nhớ) */
async function extract(file, f) {
  if (f.whole) return file;
  const head = new DataView(await file.slice(f.local, f.local + 30).arrayBuffer());
  if (head.getUint32(0, true) !== 0x04034b50) throw new BigError('zip_bad_zip');
  const start = f.local + 30 + head.getUint16(26, true) + head.getUint16(28, true);
  const raw = file.slice(start, start + f.csize);
  const blob = f.method === 0 ? raw : await new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
  if (blob.size !== f.size) throw new BigError('zip_bad_zip');
  return blob;
}

/** Gửi một yêu cầu, báo tiến độ từng byte (XHR trên trình duyệt), thử lại khi mạng chập chờn */
async function send(url, body, onBytes, json = false) {
  for (let attempt = 1; ; attempt++) {
    let res;
    try {
      res = await (typeof XMLHttpRequest !== 'undefined' ? xhr(url, body, onBytes, json) : viaFetch(url, body, json));
    } catch (e) {
      res = { status: 0, data: {} };
    }
    if (res.status === 200 && res.data.ok) return res.data;
    onBytes && onBytes(0);
    // Lỗi do dữ liệu (4xx) thì báo luôn; lỗi mạng / máy chủ (0, 5xx, 429) thì thử lại tối đa 4 lần
    if ((res.status >= 400 && res.status < 500 && res.status !== 429) || attempt >= 4) {
      throw new BigError(res.data.error ? res.data.error.replace(/^upload_/, '') : 'big_missing');
    }
    await new Promise((r) => setTimeout(r, 1500 * attempt));
  }
}
function xhr(url, body, onBytes, json) {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('POST', url);
    if (json) x.setRequestHeader('content-type', 'application/json');
    if (onBytes) x.upload.onprogress = (ev) => onBytes(ev.loaded);
    x.onload = () => { let d = {}; try { d = JSON.parse(x.responseText); } catch (e) {} resolve({ status: x.status, data: d }); };
    x.onerror = () => reject(new Error('net'));
    x.send(json ? JSON.stringify(body) : body);
  });
}
async function viaFetch(url, body, json) {
  const r = await fetch(url, { method: 'POST', body: json ? JSON.stringify(body) : body, headers: json ? { 'content-type': 'application/json' } : {} });
  return { status: r.status, data: await r.json().catch(() => ({})) };
}

/**
 * Đưa cả game lên. Trả về mã lần tải lên để gửi kèm form (big=...).
 * @param {File} file  file .zip hoặc .html
 * @param {{slug?:string, onProgress?:(p:number)=>void, origin?:string}} opt  slug = dự án cần cập nhật
 */
export async function bigUpload(file, { slug = '', onProgress = () => {}, origin = '' } = {}) {
  if (file.size > MAX_ZIP) throw new BigError('big_too_big');
  const { files, skipped } = await planFiles(file);
  const total = files.reduce((t, f) => t + f.size, 0) || 1;
  const start = await send(origin + '/api/big/start', { slug, count: files.length, total, skipped }, null, true);
  const { id, single, part } = start;

  let done = 0; // byte đã gửi xong hẳn
  const live = new Map(); // byte đang gửi dở của từng yêu cầu
  const report = () => {
    let s = done;
    for (const v of live.values()) s += v;
    onProgress(Math.min(99, Math.floor((s / total) * 100)));
  };
  const q = () => `${origin}/api/big/${id}/`;
  const qs = (f, extra = '') => `?path=${encodeURIComponent(f.path)}&size=${f.size}${extra}`;

  async function one(f, key) {
    const blob = await extract(file, f);
    const track = (b) => { live.set(key, b); report(); };
    if (f.size <= single) {
      await send(q() + 'put' + qs(f), blob, track);
      live.delete(key); done += f.size; report();
      return;
    }
    // File lớn: chia phần 50 MB
    const { uploadId } = await send(q() + 'mpu' + qs(f), '', null);
    const parts = [];
    try {
      for (let n = 1, off = 0; off < f.size; n++, off += part) {
        const chunk = blob.slice(off, Math.min(off + part, f.size));
        const r = await send(q() + 'part' + qs(f, `&u=${encodeURIComponent(uploadId)}&n=${n}`), chunk, track);
        parts.push({ partNumber: n, etag: r.etag });
        live.delete(key); done += chunk.size; report();
      }
      await send(q() + 'mpu-done' + qs(f, `&u=${encodeURIComponent(uploadId)}`), { parts }, null, true);
    } catch (e) {
      send(q() + 'mpu-abort' + qs(f, `&u=${encodeURIComponent(uploadId)}`), '', null).catch(() => {});
      throw e;
    }
  }

  // Gửi 3 file cùng lúc
  let next = 0;
  const worker = async () => {
    while (next < files.length) {
      const i = next++;
      await one(files[i], i);
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  onProgress(100);
  return id;
}
