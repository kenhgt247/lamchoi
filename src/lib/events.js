// Đo lường sự kiện của Làm Chơi — ghi vào bảng `events` trong D1.
// Nguyên tắc: không bao giờ làm hỏng trải nghiệm người dùng. Mọi lỗi ở đây đều bị nuốt im lặng.
import { getCookie } from './util.js';

// Chỉ nhận đúng các sự kiện này
export const EVENTS = ['visit', 'play', 'submit_start', 'submit_ok', 'submit_fail', 'signup', 'share', 'paste_preview', 'next_game', 'cta_make', 'app_install', 'app_open', 'tet_open'];
// Trình duyệt chỉ được tự gửi các sự kiện này; còn lại do máy chủ ghi (không giả mạo được)
const CLIENT_EVENTS = new Set(['visit', 'submit_start', 'share', 'paste_preview', 'next_game', 'cta_make', 'app_install', 'app_open']);
const KEEP_DAYS = 90;

const BOT = /bot|crawl|spider|slurp|facebookexternalhit|preview|headless|lighthouse|curl|wget|python|axios|node-fetch/i;

export function deviceOf(ua = '') {
  if (BOT.test(ua)) return 'bot';
  if (/ipad|tablet/i.test(ua)) return 'tablet';
  if (/mobi|android|iphone/i.test(ua)) return 'mobile';
  return 'desktop';
}

/** Mã phiên ẩn danh do trình duyệt tạo (cookie lc_sid) — không chứa thông tin cá nhân */
export function sidOf(request) {
  const s = getCookie(request, 'lc_sid');
  return s && /^[a-z0-9]{8,32}$/i.test(s) ? s : null;
}

/* Chống spam: mỗi phiên/IP tối đa 60 sự kiện mỗi 10 phút, mỗi máy chủ tối đa 600 sự kiện mỗi phút */
const BUCKET = new Map();
let minute = 0, perMinute = 0;
function allowed(key) {
  const t = Date.now();
  const m = Math.floor(t / 60000);
  if (m !== minute) { minute = m; perMinute = 0; }
  if (++perMinute > 600) return false;
  let b = BUCKET.get(key);
  if (!b || t - b.at > 600000) { b = { at: t, n: 0 }; BUCKET.set(key, b); }
  if (BUCKET.size > 20000) BUCKET.clear();
  return ++b.n <= 60;
}

const cut = (v, n) => (v == null || v === '' ? null : String(v).slice(0, n));

/** Ghi một sự kiện. Trả về Promise không bao giờ lỗi. */
export function track(env, request, name, { user = null, slug = null, data = null, ref = null, path = null } = {}) {
  return (async () => {
    if (!EVENTS.includes(name) || !env.DB) return;
    const ua = request.headers.get('user-agent') || '';
    const device = deviceOf(ua);
    if (device === 'bot') return;
    const sid = sidOf(request);
    const ip = request.headers.get('cf-connecting-ip') || '';
    if (!allowed(sid || ip || 'x')) return;
    await env.DB.prepare('INSERT INTO events (name, sid, user_id, device, path, ref, slug, data, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(name, sid, user?.id || null, device, cut(path, 200), cut(ref, 100), cut(slug, 60), data ? cut(JSON.stringify(data), 500) : null, Date.now())
      .run();
  })().catch(() => {});
}

/** Chạy nền nếu có ctx (Cloudflare), không thì chờ luôn (máy dev) */
export function bg(ctx, promise) {
  if (ctx?.waitUntil) ctx.waitUntil(promise);
  return promise;
}

/** Chỉ lấy tên miền nguồn, bỏ chính trang mình */
function refHost(raw, ownHosts) {
  try {
    const h = new URL(raw).hostname.replace(/^www\.|^m\.|^l\.|^lm\./, '');
    if (!h || ownHosts.some((o) => h === o || h.endsWith('.' + o))) return null;
    return h;
  } catch { return null; }
}

/** POST /api/e — sự kiện từ trình duyệt */
export async function handleClientEvent(request, env, user, ctx) {
  const ok = new Response(null, { status: 204 });
  try {
    const body = await request.json().catch(() => ({}));
    const name = String(body.n || '');
    if (!CLIENT_EVENTS.has(name)) return ok;
    const own = [new URL(env.SITE_URL || 'https://lamchoi.com').hostname, env.APP_DOMAIN || 'lamchoi.app'];
    const data = {};
    if (name === 'visit') {
      const utm = cut(body.utm, 40);
      if (utm) data.utm = utm;
    }
    if (name === 'share') data.via = body.via === 'native' ? 'native' : 'copy';
    bg(ctx, track(env, request, name, {
      user,
      slug: /^[a-z0-9-]{1,60}$/.test(body.s || '') ? body.s : null,
      path: typeof body.p === 'string' && body.p.startsWith('/') ? body.p : null,
      ref: name === 'visit' ? (body.utm ? cut(body.utm, 40) : refHost(body.r, own)) : null,
      data: Object.keys(data).length ? data : null,
    }));
  } catch {}
  return ok;
}

/** Xóa sự kiện cũ hơn 90 ngày (chạy hằng ngày bằng Cron) */
export async function pruneEvents(env) {
  await env.DB.prepare('DELETE FROM events WHERE created_at < ?').bind(Date.now() - KEEP_DAYS * 864e5).run();
}

/* ---------- Thống kê cho trang Quản trị ---------- */
let STATS_CACHE = null; // { at, data } — đỡ tốn lượt đọc D1 khi bấm tải lại trang
const VN_DAY = "strftime('%Y-%m-%d', created_at / 1000 + 25200, 'unixepoch')";

export async function eventStats(env, days = 7) {
  if (STATS_CACHE && Date.now() - STATS_CACHE.at < 120000) return STATS_CACHE.data;
  const since = Date.now() - days * 864e5;
  const all = (sql, ...b) => env.DB.prepare(sql).bind(...b).all().then((r) => r.results);
  const one = (sql, ...b) => env.DB.prepare(sql).bind(...b).first();
  const [daily, totals, multi, refs, fails, devices, topPlayed] = await Promise.all([
    all(`SELECT ${VN_DAY} AS day,
        COUNT(DISTINCT CASE WHEN name = 'visit' THEN sid END) AS visitors,
        SUM(name = 'play') AS plays,
        COUNT(DISTINCT CASE WHEN name = 'play' THEN sid END) AS players,
        COUNT(DISTINCT CASE WHEN name = 'submit_start' THEN sid END) AS starts,
        SUM(name = 'submit_ok') AS ok,
        SUM(name = 'submit_fail') AS fail,
        SUM(name = 'signup') AS signups
      FROM events WHERE created_at > ? GROUP BY day ORDER BY day DESC`, since),
    one(`SELECT
        COUNT(DISTINCT CASE WHEN name = 'visit' THEN sid END) AS visitors,
        SUM(name = 'play') AS plays,
        COUNT(DISTINCT CASE WHEN name = 'play' THEN sid END) AS players,
        COUNT(DISTINCT CASE WHEN name = 'submit_start' THEN sid END) AS starts,
        SUM(name = 'submit_ok') AS ok,
        SUM(name = 'submit_fail') AS fail,
        SUM(name = 'signup') AS signups,
        SUM(name = 'share') AS shares,
        SUM(name = 'next_game') AS nextGame,
        SUM(name = 'cta_make') AS ctaMake,
        SUM(name = 'paste_preview') AS previews,
        SUM(name = 'app_install') AS installs,
        COUNT(DISTINCT CASE WHEN name = 'app_open' THEN sid END) AS appUsers
      FROM events WHERE created_at > ?`, since),
    // "Chơi tiếp": người chơi đã mở từ 2 dự án khác nhau trở lên
    one(`SELECT COUNT(*) AS n FROM (SELECT sid FROM events WHERE name = 'play' AND created_at > ? AND sid IS NOT NULL GROUP BY sid HAVING COUNT(DISTINCT slug) >= 2)`, since),
    all(`SELECT COALESCE(ref, '') AS ref, COUNT(DISTINCT sid) AS n FROM events WHERE name = 'visit' AND created_at > ? GROUP BY ref ORDER BY n DESC LIMIT 10`, since),
    all(`SELECT COALESCE(json_extract(data, '$.code'), '?') AS code, COUNT(*) AS n FROM events WHERE name = 'submit_fail' AND created_at > ? GROUP BY code ORDER BY n DESC LIMIT 8`, since),
    all(`SELECT device, COUNT(DISTINCT sid) AS n FROM events WHERE name = 'visit' AND created_at > ? GROUP BY device ORDER BY n DESC`, since),
    all(`SELECT slug, COUNT(*) AS plays, COUNT(DISTINCT sid) AS players FROM events WHERE name = 'play' AND created_at > ? AND slug IS NOT NULL GROUP BY slug ORDER BY players DESC, plays DESC LIMIT 10`, since),
  ]);
  const t = totals || {};
  const data = {
    days, daily, refs, fails, devices, topPlayed,
    totals: {
      visitors: t.visitors || 0, plays: t.plays || 0, players: t.players || 0, starts: t.starts || 0,
      ok: t.ok || 0, fail: t.fail || 0, signups: t.signups || 0, shares: t.shares || 0,
      multi: multi?.n || 0, nextGame: t.nextGame || 0, ctaMake: t.ctaMake || 0, previews: t.previews || 0, installs: t.installs || 0, appUsers: t.appUsers || 0,
    },
  };
  STATS_CACHE = { at: Date.now(), data };
  return data;
}
