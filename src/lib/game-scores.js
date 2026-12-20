// Bảng xếp hạng tuần cho game trên <slug>.lamchoi.app (hiện dùng cho Bắn Ánh Sáng).
// GET  /api/scores?mode=drone&key=…  → top 20 tuần này + hạng của người chơi
// POST /api/scores {key, name, score, mode} → lưu điểm cao nhất tuần của người chơi
// Điểm do máy người chơi gửi lên nên chỉ là bảng vui; có giới hạn điểm và tần suất để chống phá.
const MODES = ['drone', 'horde', 'quick'];
const MAX_SCORE = 500000;

let ready = null;
function ensure(db) {
  ready ??= db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS game_scores (slug TEXT NOT NULL, week INTEGER NOT NULL, mode TEXT NOT NULL, player TEXT NOT NULL, name TEXT NOT NULL, score INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (slug, week, mode, player))'),
    db.prepare('CREATE INDEX IF NOT EXISTS game_scores_top ON game_scores (slug, week, mode, score DESC)'),
  ]).catch((e) => { ready = null; throw e; });
  return ready;
}

// Tuần bắt đầu từ thứ Hai 00:00 giờ Việt Nam (UTC+7)
export function weekOf(now = Date.now()) {
  return Math.floor((now + 7 * 3600e3 + 3 * 86400e3) / (7 * 86400e3));
}

function clean(name) {
  return String(name || '').replace(/[\u0000-\u001f<>"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 18);
}

export async function scores(req, env, slug, url) {
  const db = env.DB;
  await ensure(db);
  const week = weekOf();
  if (req.method === 'GET') {
    const mode = MODES.includes(url.searchParams.get('mode')) ? url.searchParams.get('mode') : 'drone';
    const key = url.searchParams.get('key') || '';
    const { results } = await db.prepare('SELECT name, score FROM game_scores WHERE slug = ? AND week = ? AND mode = ? ORDER BY score DESC, at ASC LIMIT 20').bind(slug, week, mode).all();
    let me = null;
    if (/^[-a-f0-9]{36}$/.test(key)) {
      const row = await db.prepare('SELECT name, score FROM game_scores WHERE slug = ? AND week = ? AND mode = ? AND player = ?').bind(slug, week, mode, key).first();
      if (row) {
        const above = await db.prepare('SELECT COUNT(*) AS n FROM game_scores WHERE slug = ? AND week = ? AND mode = ? AND score > ?').bind(slug, week, mode, row.score).first();
        me = { ...row, rank: (above?.n || 0) + 1 };
      }
    }
    const ends = (week + 1) * 7 * 86400e3 - 7 * 3600e3 - 3 * 86400e3;
    return Response.json({ week, ends, top: results || [], me }, { headers: { 'Cache-Control': 'no-store' } });
  }
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const body = (await req.json().catch(() => ({}))) || {};
  const key = body.key, name = clean(body.name), mode = MODES.includes(body.mode) ? body.mode : 'drone';
  const score = Math.floor(Number(body.score));
  if (typeof key !== 'string' || !/^[-a-f0-9]{36}$/.test(key)) return Response.json({ error: 'key' }, { status: 400 });
  if (!name) return Response.json({ error: 'name' }, { status: 400 });
  if (!Number.isFinite(score) || score < 0 || score > MAX_SCORE) return Response.json({ error: 'score' }, { status: 400 });
  const now = Date.now();
  const prev = await db.prepare('SELECT score, at FROM game_scores WHERE slug = ? AND week = ? AND mode = ? AND player = ?').bind(slug, week, mode, key).first();
  if (prev && now - prev.at < 8000) return Response.json({ error: 'slow' }, { status: 429 });
  await db.prepare(`INSERT INTO game_scores (slug, week, mode, player, name, score, at) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (slug, week, mode, player) DO UPDATE SET name = excluded.name,
      score = MAX(game_scores.score, excluded.score), at = excluded.at`).bind(slug, week, mode, key, name, score, now).run();
  const best = Math.max(score, prev?.score || 0);
  const above = await db.prepare('SELECT COUNT(*) AS n FROM game_scores WHERE slug = ? AND week = ? AND mode = ? AND score > ?').bind(slug, week, mode, best).first();
  return Response.json({ ok: true, best, rank: (above?.n || 0) + 1 });
}

// Xóa bảng của các tuần quá cũ (giữ 8 tuần gần nhất)
export async function pruneScores(env) {
  await ensure(env.DB);
  await env.DB.prepare('DELETE FROM game_scores WHERE week < ?').bind(weekOf() - 8).run();
}
