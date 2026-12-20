// Phòng "Cùng săn drone" (co-op) cho Bắn Ánh Sáng: 2–4 người cùng phòng, mỗi máy tự bắn drone của mình,
// server chỉ giữ phần chung: đợt hiện tại của cả đội, máu chung của boss, ai gục / được cứu, điểm từng người.
// Dùng chung bảng game_rooms với phòng đấu (cột data là JSON, có cờ coop: 1).

const LIFE = 30 * 60 * 1000;
const MAX_ROOMS = 500;
const AWAY = 15000; // không thấy máy nào 15 giây thì coi như đã rời phòng
const GRACE = 25000; // đợt mới bắt đầu sau 25 giây kể cả khi có người chưa xong
const RESCUE = 3; // đồng đội hạ 3 drone thì người gục được cứu

const clean = (v) => String(v || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 18);
const int = (v, min, max) => Math.max(min, Math.min(max, Math.round(Number(v) || 0)));

function view(s, i, now) {
  const here = (p) => now - p.seen < AWAY;
  return {
    coop: true, code: s.code, size: s.size, index: i, count: s.keys.length, start: s.start, now,
    chapter: s.chapter, wave: s.wave, boss: s.boss, bossMax: s.bossMax, bossWave: s.bossWave, done: s.done,
    ps: s.ps.slice(0, s.keys.length).map((p) => ({ name: p.name, score: p.score, kills: p.kills, wave: p.cleared, hp: p.hp, down: p.down, saved: p.saved, on: here(p) })),
  };
}

// a: new | join | go | poll.  r: báo cáo của máy này {name, score, kills, cleared, hp, saved}. dmg: sát thương lên boss từ lần báo trước.
export async function coopRoom(db, body, slug) {
  const fail = (e, status = 400) => Response.json({ error: e }, { status });
  let { a, code, key, size, chapter, r, dmg, bossLife, bossWave } = body;
  const now = Date.now();
  if (a === 'new') {
    size = int(size, 2, 4);
    await db.prepare('DELETE FROM game_rooms WHERE expires < ?').bind(now).run();
    const open = await db.prepare('SELECT COUNT(*) AS n FROM game_rooms').first();
    if ((open?.n || 0) >= MAX_ROOMS) return fail('busy', 503);
    code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
    const state = {
      coop: 1, code, keys: [key], size, chapter: int(chapter, 1, 5), start: 0, wave: 1, waveAt: 0, done: '',
      boss: 0, bossMax: 0, bossWave: 0,
      ps: [{ name: clean(r?.name) || 'P1', score: 0, kills: 0, cleared: 0, hp: 100, down: false, mark: 0, saved: 0, seen: now }],
    };
    const res = await db.prepare('INSERT OR IGNORE INTO game_rooms (code, slug, data, rev, expires) VALUES (?, ?, ?, 0, ?)')
      .bind(code, slug, JSON.stringify(state), now + LIFE).run();
    if (!res.meta.changes) return fail('busy');
    return Response.json(view(state, 0, now));
  }
  if (typeof code !== 'string' || !/^\d{6}$/.test(code)) return fail('room');
  for (let attempt = 0; attempt < 6; attempt++) {
    const row = await db.prepare('SELECT * FROM game_rooms WHERE code = ? AND slug = ? AND expires > ?').bind(code, slug, now).first();
    if (!row) return fail('room');
    const s = JSON.parse(row.data);
    if (!s.coop) return fail('duel'); // mã này là phòng đấu, máy sẽ vào theo kiểu đấu
    let i = s.keys.indexOf(key);
    if (i < 0) {
      if (a !== 'join' || s.start || s.keys.length >= s.size) return fail(s.start ? 'started' : 'full');
      i = s.keys.push(key) - 1;
      s.ps[i] = { name: clean(r?.name) || 'P' + (i + 1), score: 0, kills: 0, cleared: 0, hp: 100, down: false, mark: 0, saved: 0, seen: now };
      if (s.keys.length === s.size) s.start = now + 3500;
    }
    const me = s.ps[i];
    me.seen = now;
    if (a === 'go' && i === 0 && !s.start && s.keys.length >= 2) s.start = now + 3500;
    if (r && typeof r === 'object' && s.start && !s.done) {
      if (r.name) me.name = clean(r.name) || me.name;
      me.score = Math.max(me.score, int(r.score, 0, 999999));
      me.kills = Math.max(me.kills, int(r.kills, 0, 9999));
      me.cleared = Math.max(me.cleared, int(r.cleared, 0, 10));
      if (r.hp !== undefined) me.hp = int(r.hp, 0, 100);
      // Gục: nhớ tổng số drone đồng đội đã hạ lúc đó; đủ thêm RESCUE con thì được cứu.
      const others = () => s.ps.reduce((t, p, j) => t + (j === i || !p ? 0 : p.kills), 0);
      if (!me.hp && !me.down && int(r.saved, 0, 99) === me.saved) { me.down = true; me.mark = others(); }
    }
    // Máu chung của boss: máy đầu tiên gặp boss của đợt này khởi tạo, nhân theo số người đang chơi.
    const active = s.ps.filter((p) => p && now - p.seen < AWAY);
    if (s.start && bossWave === s.wave && s.bossWave !== s.wave && Number(bossLife) > 0) {
      s.bossWave = s.wave;
      s.bossMax = s.boss = int(bossLife, 1, 3000) * Math.max(1, active.length);
    }
    if (s.bossWave === s.wave && Number(dmg) > 0) s.boss = Math.max(0, s.boss - int(dmg, 0, 400));
    // Cứu người gục.
    for (let j = 0; j < s.keys.length; j++) {
      const p = s.ps[j];
      if (!p?.down) continue;
      const team = s.ps.reduce((t, q, k) => t + (k === j || !q ? 0 : q.kills), 0);
      if (team >= p.mark + RESCUE) { p.down = false; p.saved++; p.hp = 50; }
    }
    // Đợt tiếp theo khi mọi người đang chơi đã xong đợt này (hoặc hết thời gian chờ).
    if (s.start && !s.done) {
      const playing = active.length ? active : s.ps.filter(Boolean);
      const finished = playing.filter((p) => p.cleared >= s.wave || p.down);
      if (finished.some((p) => p.cleared >= s.wave)) {
        s.waveAt ||= now;
        if (finished.length === playing.length || now - s.waveAt > GRACE) { s.wave++; s.waveAt = 0; }
      }
      if (s.wave > 10) s.done = 'won';
      else if (playing.length && playing.every((p) => p.down)) s.done = 'lost';
    }
    const r2 = await db.prepare('UPDATE game_rooms SET data = ?, rev = rev + 1 WHERE code = ? AND rev = ?').bind(JSON.stringify(s), code, row.rev).run();
    if (!r2.meta.changes) continue;
    return Response.json(view(s, i, now));
  }
  return fail('busy');
}
