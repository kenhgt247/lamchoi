// Phòng chơi online (đấu nhau, và cùng săn drone trong coop.js) cho game trên <slug>.lamchoi.app (hiện dùng cho Bắn Ánh Sáng).
// Game gửi POST /api/room ngay trên tên miền của nó. Server giữ máu, đạn, thời gian bắn, đội;
// tin vào vùng trúng (đầu/thân/tay chân) do máy người chơi báo. Phòng tự hết hạn sau 20 phút.
import { player, act } from './photon-rules.js';
import { coopRoom } from './coop.js';

const LIFE = 20 * 60 * 1000;
const MAX_ROOMS = 500; // giới hạn số phòng đang mở cùng lúc, chống lạm dụng

// Tự tạo bảng nếu chưa có (giống migrations/0015_game_rooms.sql), để gộp code là chạy được ngay.
let ready = null;
function ensure(db) {
  ready ??= db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS game_rooms (code TEXT PRIMARY KEY, slug TEXT NOT NULL, data TEXT NOT NULL, rev INTEGER NOT NULL DEFAULT 0, expires INTEGER NOT NULL)'),
    db.prepare('CREATE INDEX IF NOT EXISTS game_rooms_expires ON game_rooms (expires)'),
  ]).catch((e) => { ready = null; throw e; });
  return ready;
}

export async function playRoom(req, env, slug) {
  const db = env.DB;
  const fail = (e, status = 400) => Response.json({ error: e }, { status });
  const body = (await req.json().catch(() => ({}))) || {};
  let { a, z, code, key, size, target } = body;
  if (a === 'ping') return Response.json({ ok: true, coop: true });
  if (typeof key !== 'string' || !/^[-a-f0-9]{36}$/.test(key)) return fail('key');
  await ensure(db);
  if (body.kind === 'coop') return coopRoom(db, body, slug);
  const now = Date.now();
  if (a === 'new') {
    size = [4, 6].includes(size) ? size : 2;
    await db.prepare('DELETE FROM game_rooms WHERE expires < ?').bind(now).run();
    const open = await db.prepare('SELECT COUNT(*) AS n FROM game_rooms').first();
    if ((open?.n || 0) >= MAX_ROOMS) return fail('busy', 503);
    code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
    const state = { keys: [key], size, points: [0, 0], ps: Array.from({ length: size }, player), start: 0 };
    const result = await db.prepare('INSERT OR IGNORE INTO game_rooms (code, slug, data, rev, expires) VALUES (?, ?, ?, 0, ?)')
      .bind(code, slug, JSON.stringify(state), now + LIFE).run();
    if (!result.meta.changes) return fail('busy');
    a = 'poll';
  }
  if (typeof code !== 'string' || !/^\d{6}$/.test(code)) return fail('room');
  for (let attempt = 0; attempt < 5; attempt++) {
    const row = await db.prepare('SELECT * FROM game_rooms WHERE code = ? AND slug = ? AND expires > ?').bind(code, slug, now).first();
    if (!row) return fail('room');
    const s = JSON.parse(row.data);
    if (s.coop) return fail('coop'); // phòng cùng săn drone: máy phải vào bằng kind 'coop'
    let i = s.keys.indexOf(key), change = false;
    const n = s.size || 2;
    if (i < 0 && a === 'join' && s.keys.length < n) {
      i = s.keys.push(key) - 1;
      if (s.keys.length === n) s.start = now + 3200;
      change = true;
    }
    if (i < 0) return fail('full');
    const me = s.ps[i], team = n > 2;
    const valid = Number.isInteger(target) && target >= 0 && target < n && target % 2 !== i % 2;
    const other = s.ps[team && valid ? target : 1 - (i % 2)];
    const limit = n === 4 ? 15 : 20;
    const done = () => team && s.start > 0 && (Math.max(...s.points) >= limit || now >= s.start + 420000);
    if (team && s.start && now >= s.start && !done()) {
      for (const p of s.ps) if (!p.hp && now >= p.revive) { Object.assign(p, player(), { revive: 0 }); change = true; }
      if (me.hp) {
        const zone = a === 'fire' && (!valid || !other.hp) ? 'miss' : z;
        if (act(me, other, a, zone, now)) {
          change = true;
          if (a === 'fire' && zone !== 'miss' && !other.hp) { other.revive = now + 5000; s.points[i % 2]++; }
        }
      }
    } else if (!team) {
      if (s.start && now >= s.start && me.hp && other.hp) change = !!act(me, other, a, z, now);
    }
    if (change) {
      const r = await db.prepare('UPDATE game_rooms SET data = ?, rev = rev + 1 WHERE code = ? AND rev = ?').bind(JSON.stringify(s), code, row.rev).run();
      if (!r.meta.changes) continue;
    }
    return Response.json({ size: n, index: i, count: s.keys.length, points: s.points, done: done(), me, other, code, start: s.start, now, rev: row.rev + (change ? 1 : 0) });
  }
  return fail('busy');
}

export async function pruneRooms(env) {
  await ensure(env.DB);
  await env.DB.prepare('DELETE FROM game_rooms WHERE expires < ?').bind(Date.now()).run();
}
