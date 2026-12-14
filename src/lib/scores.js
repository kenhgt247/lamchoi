// Bảng xếp hạng từng game + thách đấu bạn bè.
// Game báo điểm cho trang chơi bằng: parent.postMessage({ lamchoi: 'score', score: 123 }, '*')
// Trang chơi (public/app.js) gửi điểm lên /api/projects/<slug>/score.
// Mỗi người chơi có 1 dòng / game: điểm tốt nhất mọi lúc + điểm tốt nhất tuần này (tuần tính theo giờ Việt Nam, bắt đầu thứ Hai).
import { newId, now } from './util.js';
import { scanText } from './scan.js';

/** Đơn vị điểm game được phép báo. Các đơn vị "càng ít càng giỏi" tự đảo chiều xếp hạng. */
export const UNITS = ['points', 'seconds', 'moves', 'mistakes', 'level', 'meters', 'correct'];
const LOW_UNITS = new Set(['seconds', 'moves', 'mistakes']);
const MAX_ABS = 1e9;
const MIN_GAP = 3000; // mỗi người tối đa 1 lần gửi điểm / 3 giây / game
const NEW_GUESTS_PER_IP = 40; // mỗi mạng tối đa 40 dòng khách mới / ngày (chống làm đầy bảng bằng tên giả)

const SCHEMA = [
  'CREATE TABLE IF NOT EXISTS score_boards (project_id TEXT PRIMARY KEY, low INTEGER NOT NULL DEFAULT 0, unit TEXT NOT NULL DEFAULT \'points\', created_at INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS scores (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, player_key TEXT NOT NULL, user_id TEXT, name TEXT, best REAL NOT NULL, best_at INTEGER NOT NULL, week_key INTEGER NOT NULL, week_best REAL NOT NULL, week_at INTEGER NOT NULL, plays INTEGER NOT NULL DEFAULT 1, ip_hash TEXT, hidden INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)',
  'CREATE UNIQUE INDEX IF NOT EXISTS idx_scores_player ON scores(project_id, player_key)',
  'CREATE INDEX IF NOT EXISTS idx_scores_best ON scores(project_id, best)',
  'CREATE INDEX IF NOT EXISTS idx_scores_week ON scores(project_id, week_key, week_best)',
  'CREATE INDEX IF NOT EXISTS idx_scores_key ON scores(player_key)',
  'CREATE INDEX IF NOT EXISTS idx_scores_ip ON scores(ip_hash, created_at)',
];
let schemaReady = false;
/** Tự tạo bảng nếu chưa chạy migration 0013 (chỉ chạy 1 lần mỗi lần Worker khởi động, và chỉ khi có người gửi điểm) */
async function ensureSchema(env) {
  if (schemaReady) return;
  await env.DB.batch(SCHEMA.map((s) => env.DB.prepare(s)));
  schemaReady = true;
}

/** Số tuần theo giờ Việt Nam, tuần bắt đầu thứ Hai */
export function weekKey(ms = now()) {
  const day = Math.floor((ms + 7 * 3600e3) / 864e5); // 1/1/1970 là thứ Năm
  return Math.floor((day + 3) / 7);
}

async function sha(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Tên khách tự đặt: 2–24 ký tự, bỏ ký tự lạ, không chứa nội dung xấu */
export function cleanName(raw) {
  const s = String(raw || '')
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f<>"'`\\{}[\]]/g, '')
    .replace(/https?:\/\/\S*/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 24);
  if ([...s].length < 2) return null;
  if (scanText(s).suspicious) return null;
  return s;
}

const better = (low, a, b) => (low ? a < b : a > b);

/** Bảng điểm của game (null nếu game chưa từng báo điểm) */
export async function getBoard(env, projectId) {
  try {
    return await env.DB.prepare('SELECT low, unit FROM score_boards WHERE project_id = ?').bind(projectId).first();
  } catch {
    return null; // chưa có bảng (chưa chạy migration, chưa ai gửi điểm)
  }
}

function rowView(r) {
  return {
    id: r.id,
    value: r.v,
    name: r.user_id ? r.u_name : r.name || null,
    handle: r.user_id ? r.u_handle : null,
    avatar: r.user_id ? r.u_avatar : null,
    hue: r.user_id ? r.u_hue ?? 280 : 200,
    userId: r.user_id || null,
    tag: r.id.slice(-3).toUpperCase(),
  };
}

const TOP_SQL = (col, low, extra) => `SELECT s.id, s.${col} AS v, s.name, s.user_id, u.name AS u_name, u.handle AS u_handle, u.avatar_url AS u_avatar, u.hue AS u_hue
  FROM scores s LEFT JOIN users u ON u.id = s.user_id
  WHERE s.project_id = ? AND s.hidden = 0${extra}
  ORDER BY s.${col} ${low ? 'ASC' : 'DESC'}, s.${col === 'best' ? 'best_at' : 'week_at'} ASC LIMIT ?`;

/** Top 10 tuần này + mọi lúc, cho trang game */
export async function leaderboard(env, projectId, limit = 10) {
  const board = await getBoard(env, projectId);
  if (!board) return null;
  const low = !!board.low;
  const [all, week, count] = await Promise.all([
    env.DB.prepare(TOP_SQL('best', low, '')).bind(projectId, limit).all(),
    env.DB.prepare(TOP_SQL('week_best', low, ' AND s.week_key = ?')).bind(projectId, weekKey(), limit).all(),
    env.DB.prepare('SELECT COUNT(*) AS n FROM scores WHERE project_id = ? AND hidden = 0').bind(projectId).first(),
  ]);
  return { low, unit: board.unit, all: all.results.map(rowView), week: week.results.map(rowView), total: count?.n || 0 };
}

/** Một dòng điểm (dùng cho link thách đấu ?thach=<id>) */
export async function getEntry(env, id, projectId) {
  if (!/^[a-f0-9]{8,40}$/.test(String(id || ''))) return null;
  try {
    const r = await env.DB.prepare(
      `SELECT s.id, s.best AS v, s.name, s.user_id, u.name AS u_name, u.handle AS u_handle, u.avatar_url AS u_avatar, u.hue AS u_hue
       FROM scores s LEFT JOIN users u ON u.id = s.user_id WHERE s.id = ? AND s.project_id = ? AND s.hidden = 0`
    ).bind(id, projectId).first();
    return r ? rowView(r) : null;
  } catch {
    return null;
  }
}

/** Khoá người chơi: tài khoản đăng nhập, hoặc mã ngẫu nhiên trình duyệt tự tạo (chỉ lưu bản băm) */
async function playerOf(user, pid) {
  if (user) return 'u:' + user.id;
  if (!/^[a-z0-9]{16,40}$/.test(String(pid || ''))) return null;
  return 'g:' + (await sha('lc-player|' + pid)).slice(0, 32);
}

/**
 * Nhận điểm từ trang chơi.
 * body: { score, low, unit, pid, name, vs }
 */
export async function submitScore(env, { user, project: p, body, ipHash, notify }) {
  const v = Number(body.score);
  if (!Number.isFinite(v) || Math.abs(v) > MAX_ABS) return { error: 'score_bad' };
  const value = Math.round(v * 100) / 100;
  const key = await playerOf(user, body.pid);
  if (!key) return { error: 'score_bad' };
  await ensureSchema(env);

  // Bảng điểm: lần báo điểm đầu tiên quyết định đơn vị và chiều xếp hạng của game
  let board = await env.DB.prepare('SELECT low, unit FROM score_boards WHERE project_id = ?').bind(p.id).first();
  if (!board) {
    const unit = UNITS.includes(body.unit) ? body.unit : 'points';
    board = { low: body.low === true || LOW_UNITS.has(unit) ? 1 : 0, unit };
    await env.DB.prepare('INSERT OR IGNORE INTO score_boards (project_id, low, unit, created_at) VALUES (?, ?, ?, ?)').bind(p.id, board.low, board.unit, now()).run();
  }
  const low = !!board.low;
  if (low && value < 0) return { error: 'score_bad' };

  const t = now();
  const wk = weekKey(t);
  const name = user ? null : cleanName(body.name);
  let row = await env.DB.prepare('SELECT * FROM scores WHERE project_id = ? AND player_key = ?').bind(p.id, key).first();
  let newBest = false;
  if (row) {
    if (t - row.updated_at < MIN_GAP) return { error: 'score_fast', status: 429 };
    newBest = better(low, value, row.best);
    const weekReset = row.week_key !== wk;
    const weekBetter = weekReset || better(low, value, row.week_best);
    await env.DB.prepare(
      `UPDATE scores SET best = ?, best_at = ?, week_key = ?, week_best = ?, week_at = ?, plays = plays + 1, updated_at = ?, name = COALESCE(?, name) WHERE id = ?`
    )
      .bind(newBest ? value : row.best, newBest ? t : row.best_at, wk, weekBetter ? value : row.week_best, weekBetter ? t : row.week_at, t, name, row.id)
      .run();
    row = { ...row, best: newBest ? value : row.best, name: name || row.name };
  } else {
    if (!user) {
      const many = await env.DB.prepare('SELECT COUNT(*) AS n FROM scores WHERE ip_hash = ? AND created_at > ? AND user_id IS NULL').bind(ipHash, t - 864e5).first();
      if ((many?.n || 0) >= NEW_GUESTS_PER_IP) return { error: 'score_fast', status: 429 };
    }
    newBest = true;
    row = { id: newId(), best: value, name, user_id: user?.id || null };
    await env.DB.prepare(
      `INSERT OR IGNORE INTO scores (id, project_id, player_key, user_id, name, best, best_at, week_key, week_best, week_at, plays, ip_hash, hidden, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 0, ?, ?)`
    )
      .bind(row.id, p.id, key, row.user_id, name, value, t, wk, value, t, ipHash, t, t)
      .run();
  }

  // Hạng của điểm tốt nhất (số người giỏi hơn + 1)
  const [ahead, total] = await Promise.all([
    env.DB.prepare(`SELECT COUNT(*) AS n FROM scores WHERE project_id = ? AND hidden = 0 AND best ${low ? '<' : '>'} ?`).bind(p.id, row.best).first(),
    env.DB.prepare('SELECT COUNT(*) AS n FROM scores WHERE project_id = ? AND hidden = 0').bind(p.id).first(),
  ]);

  // Đang chơi theo link thách đấu: so với người thách
  let vs = null;
  if (body.vs) {
    const e = await getEntry(env, body.vs, p.id);
    if (e && e.id !== row.id) {
      const beat = better(low, value, e.value);
      vs = { id: e.id, name: e.name, tag: e.tag, value: e.value, beat };
      // Người thách có tài khoản → báo cho họ biết đã bị vượt (tối đa 1 thông báo / game / ngày)
      if (beat && e.userId && e.userId !== user?.id && notify) {
        const had = await env.DB.prepare("SELECT 1 FROM notifications WHERE user_id = ? AND type = 'beaten' AND project_id = ? AND created_at > ?").bind(e.userId, p.id, t - 864e5).first();
        if (!had) await notify({ userId: e.userId, type: 'beaten', actorId: user?.id || null, projectId: p.id, data: user ? {} : { name: name || row.name || '' } });
      }
    }
  }
  return {
    ok: true,
    id: row.id,
    value,
    best: row.best,
    newBest,
    rank: (ahead?.n || 0) + 1,
    total: total?.n || 1,
    low,
    unit: board.unit,
    named: !!(user || row.name),
    vs,
  };
}

/** Khách đổi tên hiện trên bảng xếp hạng (đổi ở mọi game đã chơi) */
export async function renameGuest(env, { body }) {
  const key = await playerOf(null, body.pid);
  const name = cleanName(body.name);
  if (!key || !name) return { error: 'score_name' };
  await ensureSchema(env);
  await env.DB.prepare('UPDATE scores SET name = ? WHERE player_key = ?').bind(name, key).run();
  return { ok: true, name };
}

/** Kiểm duyệt viên ẩn một dòng (tên xấu, điểm gian) */
export async function hideEntry(env, id, projectId) {
  await env.DB.prepare('UPDATE scores SET hidden = 1 WHERE id = ? AND project_id = ?').bind(String(id || ''), projectId).run();
  return { ok: true };
}
