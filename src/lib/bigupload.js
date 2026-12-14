// Tải game lớn (chỉ quản trị viên): trình duyệt tự giải nén .zip rồi gửi TỪNG FILE lên,
// Worker chuyển thẳng vào R2 (không giữ trong bộ nhớ, không giải nén) → hợp với gói Cloudflare miễn phí:
// - mỗi lần gửi dưới 100 MB (giới hạn thân request), file nào lớn hơn thì chia phần (R2 multipart)
// - mỗi request rất ít CPU (chỉ chuyển dữ liệu), không đụng giới hạn 128 MB bộ nhớ
// File được ghi thẳng vào thư mục phiên bản mới; chỉ khi bấm Đăng / Cập nhật xong thì dự án mới chuyển sang bản này.
import { newId, now } from './util.js';
import { validPath, siteBase, nextVersion, deletePrefix, deleteVersion, TYPES, ext, UploadError } from './sitefiles.js';
import { storeSlug } from './slugs.js';

const MB = 1024 * 1024;
export const BIG = {
  MAX_ZIP: 500 * MB, // file .zip tải lên (trình duyệt kiểm tra)
  MAX_TOTAL: 1024 * MB, // tổng dung lượng sau giải nén
  MAX_FILES: 5000,
  MAX_FILE: 500 * MB, // một file trong game
  SINGLE: 90 * MB, // file tới cỡ này gửi một lần; lớn hơn thì chia phần
  PART: 50 * MB, // cỡ mỗi phần (R2 yêu cầu các phần bằng nhau, trừ phần cuối)
};

const sessKey = (id) => `up/${id}.json`;
const ID_RE = /^[a-f0-9]{16,40}$/;

async function readSession(env, id) {
  if (!ID_RE.test(id || '')) return null;
  const o = await env.SITES.get(sessKey(id));
  if (!o) return null;
  try { return JSON.parse(await o.text()); } catch { return null; }
}

const base = (s) => siteBase(s.fslug, s.ver);

/** Bắt đầu: tạo phiên tải lên. slug = dự án cần cập nhật (bỏ trống = dự án mới) */
export async function startBig(env, user, { slug, count, total, skipped }) {
  count = Number(count) || 0;
  total = Number(total) || 0;
  if (count < 1 || count > BIG.MAX_FILES || total > BIG.MAX_TOTAL) throw new UploadError('big_too_big');
  const id = newId();
  let sess;
  if (slug) {
    const p = await env.DB.prepare('SELECT id, slug, files_slug, files_ver, user_id FROM projects WHERE slug = ?').bind(String(slug)).first();
    if (!p) throw new UploadError('big_expired');
    if (p.user_id !== user.id) throw new UploadError('forbidden');
    sess = { id, userId: user.id, kind: 'update', projectId: p.id, fslug: storeSlug(p), ver: nextVersion(p.files_ver) };
  } else {
    // Dự án mới: để file ở thư mục riêng có dấu "_" — không bao giờ trùng địa chỉ dự án thật
    sess = { id, userId: user.id, kind: 'new', fslug: 'b_' + id, ver: nextVersion(0) };
  }
  sess.at = now();
  sess.skipped = Math.max(0, Math.min(Number(skipped) || 0, 100000));
  await env.SITES.put(sessKey(id), JSON.stringify(sess), { httpMetadata: { contentType: 'application/json' } });
  return { id, single: BIG.SINGLE, part: BIG.PART };
}

/** Các bước gửi file: put (một lần), mpu (mở chia phần), part, mpu-done */
export async function bigStep(request, env, user, id, step) {
  const s = await readSession(env, id);
  if (!s) throw new UploadError('big_expired');
  if (s.userId !== user.id) throw new UploadError('forbidden');
  const q = new URL(request.url).searchParams;
  const path = q.get('path') || '';
  const size = Number(q.get('size'));
  if (!validPath(path)) throw new UploadError('big_list');
  if (!Number.isSafeInteger(size) || size < 0 || size > BIG.MAX_FILE) throw new UploadError('big_too_big');
  const key = base(s) + path;
  const meta = { httpMetadata: { contentType: TYPES[ext(path)] } };

  if (step === 'put') {
    if (size > BIG.SINGLE) throw new UploadError('big_too_big');
    if (Number(request.headers.get('content-length')) !== size || !request.body && size) throw new UploadError('big_missing');
    // Chuyển thẳng dữ liệu vào R2, không đọc vào bộ nhớ
    const obj = await env.SITES.put(key, size ? request.body : new Uint8Array(0), meta);
    if (!obj || obj.size !== size) { await env.SITES.delete(key); throw new UploadError('big_missing'); }
    return { ok: true };
  }
  if (step === 'mpu') {
    if (size <= BIG.SINGLE) throw new UploadError('big_list');
    const mpu = await env.SITES.createMultipartUpload(key, meta);
    return { ok: true, uploadId: mpu.uploadId };
  }
  const uploadId = q.get('u') || '';
  if (!uploadId) throw new UploadError('big_missing');
  const mpu = env.SITES.resumeMultipartUpload(key, uploadId);
  if (step === 'part') {
    const n = Number(q.get('n'));
    const parts = Math.ceil(size / BIG.PART);
    if (!Number.isInteger(n) || n < 1 || n > parts) throw new UploadError('big_list');
    const want = n < parts ? BIG.PART : size - BIG.PART * (parts - 1);
    if (Number(request.headers.get('content-length')) !== want || !request.body) throw new UploadError('big_missing');
    const part = await mpu.uploadPart(n, request.body);
    return { ok: true, etag: part.etag };
  }
  if (step === 'mpu-done') {
    const body = await request.json().catch(() => ({}));
    const parts = (Array.isArray(body.parts) ? body.parts : [])
      .map((p) => ({ partNumber: Number(p.partNumber), etag: String(p.etag || '') }))
      .filter((p) => Number.isInteger(p.partNumber) && p.etag);
    if (parts.length !== Math.ceil(size / BIG.PART)) throw new UploadError('big_missing');
    const obj = await mpu.complete(parts.sort((a, b) => a.partNumber - b.partNumber));
    if (!obj || obj.size !== size) { await env.SITES.delete(key); throw new UploadError('big_missing'); }
    return { ok: true };
  }
  if (step === 'mpu-abort') {
    await mpu.abort().catch(() => {});
    return { ok: true };
  }
  throw new UploadError('big_list');
}

const SCAN_EXT = /\.(html?|m?js|json|css|txt|md|map|xml|csv)$/i;

/**
 * Bấm Đăng / Cập nhật: kiểm tra đủ file, đọc các file chữ nhỏ để quét như bình thường.
 * Trả về giống prepareFiles + `stored` (file đã nằm sẵn trong R2). `projectId` = dự án cần cập nhật (null = dự án mới).
 */
export async function loadBig(env, user, id, projectId) {
  const s = await readSession(env, id);
  if (!s) throw new UploadError('big_expired');
  if (s.userId !== user.id || (projectId ? s.kind !== 'update' || s.projectId !== projectId : s.kind !== 'new')) throw new UploadError('forbidden');
  const prefix = base(s);
  const objects = [];
  let cursor;
  do {
    const list = await env.SITES.list({ prefix, cursor });
    for (const o of list.objects) {
      const path = o.key.slice(prefix.length);
      if (s.kind === 'new' || !/^@\d+\//.test(path)) objects.push({ path, size: o.size });
    }
    if (objects.length > BIG.MAX_FILES) throw new UploadError('big_too_big');
    cursor = list.truncated ? list.cursor : undefined;
  } while (cursor);
  if (!objects.length) throw new UploadError('big_missing');
  if (!objects.some((o) => o.path === 'index.html')) throw new UploadError('no_index');
  const size = objects.reduce((t, o) => t + o.size, 0);
  if (size > BIG.MAX_TOTAL) throw new UploadError('big_too_big');

  // Quét file chữ (HTML/JS/JSON…) nhỏ: ưu tiên HTML, tối đa 30 file / 6 MB để giữ CPU thấp (gói miễn phí 10 ms)
  const pick = objects
    .filter((o) => SCAN_EXT.test(o.path) && o.size <= 3 * MB)
    .sort((a, b) => (/\.html?$/i.test(b.path) - /\.html?$/i.test(a.path)) || a.size - b.size);
  const files = [];
  let read = 0;
  for (const o of pick.slice(0, 30)) {
    if (read + o.size > 6 * MB) break;
    const obj = await env.SITES.get(prefix + o.path);
    if (!obj) continue;
    files.push({ path: o.path, data: new Uint8Array(await obj.arrayBuffer()) });
    read += o.size;
  }
  return { files, count: objects.length, size, skipped: Number(s.skipped) || 0, stored: { fslug: s.fslug, ver: s.ver, id } };
}

/** Đăng / cập nhật xong: xoá phiên (file đã thuộc về dự án) */
export const endBig = (env, id) => env.SITES.delete(sessKey(id)).catch(() => {});

/** Hằng ngày: dọn các lần tải lên bỏ dở hơn 2 ngày */
export async function pruneBig(env) {
  const list = await env.SITES.list({ prefix: 'up/', limit: 50 });
  let n = 0;
  for (const o of list.objects) {
    const id = o.key.slice(3, -5);
    const s = await readSession(env, id);
    if (s && now() - s.at < 2 * 864e5) continue;
    if (s && n++ >= 10) break; // mỗi ngày dọn tối đa 10 lần bỏ dở
    if (s) {
      if (s.kind === 'new') {
        const used = await env.DB.prepare('SELECT 1 FROM projects WHERE files_slug = ?').bind(s.fslug).first();
        if (!used) await deletePrefix(env.SITES, `s/${s.fslug}/`);
      } else {
        const p = await env.DB.prepare('SELECT files_slug, slug, files_ver, prev_ver FROM projects WHERE id = ?').bind(s.projectId).first();
        if (p && storeSlug(p) === s.fslug && p.files_ver !== s.ver && p.prev_ver !== s.ver) await deleteVersion(env.SITES, s.fslug, s.ver);
      }
    }
    await env.SITES.delete(o.key);
  }
}
