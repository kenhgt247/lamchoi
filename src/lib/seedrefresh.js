// Cập nhật bản đang chạy của các game làm sẵn khi file trong public/seed/ được sửa
// (VD: lần này gắn báo điểm cho bảng xếp hạng). Giữ nguyên dự án, lượt chơi, lượt thích, góp ý;
// chỉ thay file index.html bằng phiên bản mới và giữ bản đang chạy làm "bản trước" để quay lại.
import { TET_GAMES } from '../data/seed-tet.js';
import { HOC_GAMES } from '../data/seed-hoc.js';
import { VIET_GAMES } from '../data/seed-viet.js';
import { THETHAO_GAMES } from '../data/seed-thethao.js';
import { storeFiles, deleteVersion, nextVersion, forgetStatus } from './sitefiles.js';
import { storeSlug } from './slugs.js';
import { now } from './util.js';

// Đổi tên này mỗi khi sửa file game làm sẵn và muốn đẩy bản mới lên
export const SEED_REV = 'tet-thiep-1';
// Lần này chỉ cập nhật các game dưới đây (null = tất cả)
const ONLY = ['hung-li-xi', 'goi-banh-chung', 'rut-que-dau-nam'];
const KEY = 'seed_rev:' + SEED_REV;
const ALL = [['tet', TET_GAMES], ['hoc', HOC_GAMES], ['viet', VIET_GAMES], ['thethao', THETHAO_GAMES]].flatMap(([dir, games]) => games.map((g) => ({ dir, slug: g.slug }))).filter((g) => !ONLY || ONLY.includes(g.slug));
const DIR = new Map(ALL.map((g) => [g.slug, g.dir]));

async function doneSet(env) {
  try {
    const row = await env.DB.prepare('SELECT value FROM settings WHERE key = ?').bind(KEY).first();
    return new Set(row ? JSON.parse(row.value) : []);
  } catch (e) { return new Set(); }
}

/** Các game làm sẵn của người này còn chạy bản cũ (chỉ những dự án vẫn là 1 file như lúc đăng) */
export async function seedRefreshPending(env, userId) {
  const done = await doneSet(env);
  const rows = (await env.DB.prepare(
    `SELECT id, slug, files_slug, files_ver, prev_ver FROM projects WHERE user_id = ? AND mode = 'hosted' AND file_count = 1 AND slug IN (${ALL.map(() => '?').join(',')})`
  ).bind(userId, ...ALL.map((g) => g.slug)).all()).results || [];
  return { rows: rows.filter((r) => !done.has(r.slug)), done };
}

/** Cập nhật tối đa `budget` game mỗi lần gọi (gói miễn phí giới hạn số lượt đọc ghi mỗi lần) */
export async function seedRefresh(env, request, userId, budget = 4) {
  const { rows, done } = await seedRefreshPending(env, userId);
  let updated = 0;
  for (const p of rows.slice(0, budget)) {
    const res = await env.ASSETS.fetch(new Request(new URL(`/seed/${DIR.get(p.slug)}/${p.slug}.html`, request.url)));
    if (res.ok) {
      const data = new Uint8Array(await res.arrayBuffer());
      const cur = p.files_ver || 0;
      const ver = nextVersion(p.files_ver);
      await storeFiles(env.SITES, storeSlug(p), [{ path: 'index.html', data }], ver);
      // Ảnh bìa đi kèm bản mới
      const img = await env.ASSETS.fetch(new Request(new URL(`/seed/${DIR.get(p.slug)}/${p.slug}.webp`, request.url)));
      const r = await env.DB.prepare('UPDATE projects SET files_ver = ?, prev_ver = ?, size_bytes = ?, deployed_at = ?, updated_at = ? WHERE id = ? AND files_ver IS ?')
        .bind(ver, cur, data.length, now(), now(), p.id, p.files_ver ?? null).run();
      if (!r.meta?.changes) { await deleteVersion(env.SITES, storeSlug(p), ver).catch(() => {}); continue; }
      if (img.ok) { await env.SITES.put(`c/${p.id}`, await img.arrayBuffer(), { httpMetadata: { contentType: 'image/webp' } }); await env.DB.prepare('UPDATE projects SET cover_key = ? WHERE id = ?').bind(`c/${p.id}`, p.id).run(); }
      forgetStatus(p.slug);
      if (p.prev_ver != null && p.prev_ver !== cur && p.prev_ver !== ver) await deleteVersion(env.SITES, storeSlug(p), p.prev_ver).catch(() => {});
      updated++;
    }
    // File làm sẵn không đọc được thì cũng đánh dấu xong để không lặp mãi
    done.add(p.slug);
  }
  await env.DB.prepare("INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at")
    .bind(KEY, JSON.stringify([...done]), now()).run();
  return { updated, left: Math.max(0, rows.length - budget) };
}
