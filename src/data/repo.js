// Lớp đọc/ghi dữ liệu. Trả về dự án và người dùng ở dạng thống nhất cho giao diện.
import * as S from './sample.js';
import { now } from '../lib/util.js';

// Khi số dự án thật còn ít hơn ngưỡng này, hiện thêm dự án mẫu (có nhãn "Mẫu") cho trang đỡ trống
const SAMPLE_UNTIL = 0; // đã bỏ dự án mẫu

export function appUrl(env, slug) {
  // APP_ORIGIN_SUFFIX chỉ dùng khi chạy thử trên máy, ví dụ ":8787"
  return `${env.APP_PROTO || 'https'}://${slug}.${env.APP_DOMAIN || 'lamchoi.app'}${env.APP_ORIGIN_SUFFIX || ''}/`;
}

function userView(r, prefix = '') {
  return {
    id: r[prefix + 'id'] ?? r.user_id,
    handle: r[prefix + 'handle'],
    name: r[prefix + 'name'],
    hue: r[prefix + 'hue'] ?? 280,
    avatar: r[prefix + 'avatar_url'] || null,
  };
}

function projectView(env, r) {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    tagline: r.tagline || '',
    description: r.description || '',
    category: r.category,
    tools: JSON.parse(r.tools || '[]'),
    license: r.license,
    hosted: r.mode === 'hosted',
    embeddable: r.mode === 'hosted',
    sandbox: 'allow-scripts allow-same-origin allow-forms allow-popups allow-modals allow-pointer-lock allow-downloads',
    url: r.mode === 'hosted' ? appUrl(env, r.slug) : r.url,
    shortUrl: r.mode === 'link' ? appUrl(env, r.slug) : null, // dự án dán link cũng có link ngắn <địa chỉ>.lamchoi.app
    github: r.github || null,
    plays: r.plays || 0,
    likes: r.likes || 0,
    comments: r.comments || 0,
    days: Math.max(0, Math.floor((now() - r.created_at) / 864e5)),
    cover: { a: r.hue1 ?? 280, b: r.hue2 ?? 330, glyph: r.glyph || '✦' },
    coverUrl: r.cover_key ? `/cover/${r.id}?v=${r.updated_at || 0}` : null, // đổi ảnh là đổi link → không bị ảnh cũ trong bộ nhớ đệm
    status: r.status,
    userId: r.user_id,
    githubRepo: r.github_repo || null,
    hasToken: !!r.deploy_token_hash,
    deployedAt: r.deployed_at || null,
    hasPrev: r.mode === 'hosted' && r.prev_ver != null,
    featured: !!r.featured_at,
    featuredAt: r.featured_at || null,
    ogUrl: r.og_key ? `/og/${r.id}.png?v=${r.og_at}` : null,
    flags: r.flags ? JSON.parse(r.flags) : [],
    challengeId: r.challenge_id || null,
    remixOf: r.remix_of || null,
    score: r.score ?? null,
    updatedAt: r.updated_at,
    createdAt: r.created_at,
    ogStale: !r.og_at || r.og_at < r.updated_at,
    author: userView(r, 'u_'),
    sample: false,
  };
}

function sampleView(p) {
  const u = S.getUser(p.author);
  return {
    ...p,
    id: 'sample-' + p.slug,
    embeddable: p.hosted,
    sandbox: 'allow-scripts allow-pointer-lock',
    comments: 0,
    coverUrl: null,
    status: 'live',
    userId: null,
    author: { id: null, handle: u.handle, name: u.name, hue: u.hue, avatar: null, sample: true },
    sample: true,
  };
}

const SELECT = `SELECT p.*, u.handle AS u_handle, u.name AS u_name, u.hue AS u_hue, u.avatar_url AS u_avatar_url, u.id AS u_id
  FROM projects p JOIN users u ON u.id = p.user_id`;

const ORDER = {
  new: 'p.created_at DESC',
  likes: 'p.likes DESC, p.created_at DESC',
  trending: '((p.plays + p.likes * 5 + p.comments * 8) * 1.0 / ((? - p.created_at) / 86400000.0 + 2)) DESC',
};

export async function listProjects(env, { sort = 'trending', category = null, limit = 60, userId = null, includeSamples = true } = {}) {
  const where = ["p.status = 'live'"];
  const binds = [];
  if (category) { where.push('p.category = ?'); binds.push(category); }
  if (userId) { where.push('p.user_id = ?'); binds.push(userId); }
  const sql = `${SELECT} WHERE ${where.join(' AND ')} ORDER BY ${ORDER[sort] || ORDER.trending} LIMIT ?`;
  if (sort === 'trending' || !ORDER[sort]) binds.push(now());
  const { results } = await env.DB.prepare(sql).bind(...binds, limit).all();
  let list = results.map((r) => projectView(env, r));
  if (SAMPLE_UNTIL > 0 && includeSamples && !userId && (await realCount(env)) < SAMPLE_UNTIL) {
    let samples = S.projects.map(sampleView).filter((p) => !category || p.category === category);
    if (sort === 'new') samples.sort((a, b) => a.days - b.days);
    else samples.sort((a, b) => b.likes - a.likes);
    list = list.concat(samples).slice(0, limit);
  }
  return list;
}

let _countCache = { at: 0, n: 0 };
export async function realCount(env) {
  if (now() - _countCache.at < 30000) return _countCache.n;
  const r = await env.DB.prepare("SELECT COUNT(*) AS n FROM projects WHERE status = 'live'").first();
  _countCache = { at: now(), n: r?.n || 0 };
  return _countCache.n;
}

export async function siteStats(env) {
  const p = await env.DB.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(plays),0) AS plays FROM projects WHERE status = 'live'").first();
  const u = await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first();
  return { projects: p?.n || 0, plays: p?.plays || 0, makers: u?.n || 0 };
}

export async function getProject(env, slug, { includeHidden = false } = {}) {
  const r = await env.DB.prepare(`${SELECT} WHERE p.slug = ?`).bind(slug).first();
  if (r && (r.status === 'live' || includeHidden)) return projectView(env, r);
  const s = S.getProject(slug);
  return s ? sampleView(s) : null;
}

export async function getUserByHandle(env, handle) {
  const r = await env.DB.prepare('SELECT * FROM users WHERE handle = ? AND banned = 0').bind(handle).first();
  if (r) {
    // Tổng số dự án, lượt chạy, lượt thích của các dự án đang công khai (số thật, không cộng dồn giả)
    const c = await env.DB.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(plays), 0) AS plays, COALESCE(SUM(likes), 0) AS likes, SUM(featured_at IS NOT NULL) AS featured FROM projects WHERE user_id = ? AND status = 'live'").bind(r.id).first();
    const fl = await env.DB.prepare('SELECT COUNT(*) AS n FROM follows WHERE followee_id = ?').bind(r.id).first();
    let links = {};
    try { links = JSON.parse(r.links || '{}'); } catch {}
    return { id: r.id, handle: r.handle, name: r.name, hue: r.hue, avatar: r.avatar_url, bio: r.bio || '', links, joined: r.created_at, projectCount: c?.n || 0, totalPlays: c?.plays || 0, totalLikes: c?.likes || 0, featuredCount: c?.featured || 0, pinnedId: r.pinned_project_id || null, followers: fl?.n || 0, sample: false };
  }
  const s = S.getUser(handle);
  if (!s) return null;
  return { ...s, id: null, avatar: null, joined: new Date(s.joined).getTime(), projectCount: S.projects.filter((p) => p.author === s.handle).length, followers: s.followers, sample: true };
}

export function sampleProjectsOf(handle) {
  return S.projects.filter((p) => p.author === handle).map(sampleView);
}

export async function listComments(env, projectId) {
  const { results } = await env.DB.prepare(
    `SELECT c.id, c.body, c.created_at, c.user_id, u.handle, u.name, u.hue, u.avatar_url
     FROM comments c JOIN users u ON u.id = c.user_id WHERE c.project_id = ? ORDER BY c.created_at DESC LIMIT 100`
  )
    .bind(projectId)
    .all();
  return results.map((c) => ({ id: c.id, body: c.body, at: c.created_at, userId: c.user_id, author: { handle: c.handle, name: c.name, hue: c.hue, avatar: c.avatar_url } }));
}

export async function hasLiked(env, userId, projectId) {
  if (!userId) return false;
  return !!(await env.DB.prepare('SELECT 1 FROM likes WHERE user_id = ? AND project_id = ?').bind(userId, projectId).first());
}

export async function listNotifications(env, userId) {
  const { results } = await env.DB.prepare(
    `SELECT n.*, a.name AS a_name, a.hue AS a_hue, a.avatar_url AS a_avatar, a.handle AS a_handle, p.name AS p_name, p.slug AS p_slug
     FROM notifications n LEFT JOIN users a ON a.id = n.actor_id LEFT JOIN projects p ON p.id = n.project_id
     WHERE n.user_id = ? ORDER BY n.created_at DESC LIMIT 20`
  )
    .bind(userId)
    .all();
  return results.map((n) => ({
    id: n.id,
    type: n.type,
    unread: !n.is_read,
    at: n.created_at,
    data: JSON.parse(n.data || '{}'),
    actor: n.actor_id ? { name: n.a_name, hue: n.a_hue, avatar: n.a_avatar, handle: n.a_handle } : null,
    project: n.p_slug ? { name: n.p_name, slug: n.p_slug } : null,
  }));
}

export async function isFollowing(env, followerId, followeeId) {
  if (!followerId || !followeeId || followerId === followeeId) return false;
  return !!(await env.DB.prepare('SELECT 1 FROM follows WHERE follower_id = ? AND followee_id = ?').bind(followerId, followeeId).first());
}

export async function adminData(env) {
  const day = now() - 864e5;
  const one = (sql, ...b) => env.DB.prepare(sql).bind(...b).first();
  const [users, usersToday, projects, projectsToday, storage, reportsOpen, reviewCount] = await Promise.all([
    one('SELECT COUNT(*) AS n FROM users'),
    one('SELECT COUNT(*) AS n FROM users WHERE created_at > ?', day),
    one('SELECT COUNT(*) AS n FROM projects'),
    one('SELECT COUNT(*) AS n FROM projects WHERE created_at > ?', day),
    one('SELECT COALESCE(SUM(size_bytes),0) AS n FROM projects'),
    one('SELECT COUNT(*) AS n FROM reports WHERE resolved = 0'),
    one("SELECT COUNT(*) AS n FROM projects WHERE status = 'review'"),
  ]);
  const review = (await env.DB.prepare(
    `SELECT p.slug, p.name, p.flags, p.created_at, u.handle, u.email FROM projects p JOIN users u ON u.id = p.user_id WHERE p.status = 'review' ORDER BY p.updated_at DESC LIMIT 100`
  ).all()).results.map((x) => ({ ...x, flags: x.flags ? JSON.parse(x.flags) : [] }));
  return {
    stats: {
      users: users?.n || 0, usersToday: usersToday?.n || 0,
      projects: projects?.n || 0, projectsToday: projectsToday?.n || 0,
      storageMB: Math.round(((storage?.n || 0) / 1048576) * 10) / 10,
      reports: reportsOpen?.n || 0, review: reviewCount?.n || 0,
    },
    review,
  };
}

/* ---------- Top tuần & thử thách ---------- */
export const vnDay = (ms) => new Date(ms + 7 * 3600e3).toISOString().slice(0, 10);

/** Điểm = lượt chạy + lượt thích × 5 + số người góp ý × 8, tính trong khoảng thời gian */
async function ranked(env, { from, to, extraWhere = '', binds = [], limit = 20 }) {
  const sql = `SELECT * FROM (
      SELECT p.*, u.handle AS u_handle, u.name AS u_name, u.hue AS u_hue, u.avatar_url AS u_avatar_url, u.id AS u_id,
        COALESCE(pl.n, 0) + COALESCE(lk.n, 0) * 5 + COALESCE(cm.n, 0) * 8 AS score
      FROM projects p JOIN users u ON u.id = p.user_id
      LEFT JOIN (SELECT project_id, SUM(n) AS n FROM plays_daily WHERE day >= ? AND day <= ? GROUP BY project_id) pl ON pl.project_id = p.id
      LEFT JOIN (SELECT project_id, COUNT(*) AS n FROM likes WHERE created_at >= ? AND created_at <= ? GROUP BY project_id) lk ON lk.project_id = p.id
      LEFT JOIN (SELECT project_id, COUNT(DISTINCT user_id) AS n FROM comments WHERE created_at >= ? AND created_at <= ? GROUP BY project_id) cm ON cm.project_id = p.id
      WHERE p.status = 'live' ${extraWhere}
    ) WHERE score > 0 ORDER BY score DESC, created_at DESC LIMIT ?`;
  const { results } = await env.DB.prepare(sql).bind(vnDay(from), vnDay(to), from, to, from, to, ...binds, limit).all();
  return results.map((x) => projectView(env, x));
}

export function topWeek(env, limit = 20) {
  const to = now();
  return ranked(env, { from: to - 7 * 864e5, to, limit });
}

export async function topAll(env, limit = 20) {
  const { results } = await env.DB.prepare(
    `${SELECT} WHERE p.status = 'live' ORDER BY (p.plays + p.likes * 5 + p.comments * 8) DESC LIMIT ?`
  ).bind(limit).all();
  return results.map((x) => projectView(env, x));
}

/**
 * Đếm lượt chơi chống gian lận: mỗi người (phiên trình duyệt) chỉ được tính 1 lượt / dự án / ngày,
 * và một địa chỉ mạng chỉ góp tối đa PER_IP lượt / dự án / ngày (chặn xóa cookie để bơm lượt).
 * @param {string} who  "<ip băm>:<mã phiên>"
 * @returns {Promise<boolean>} có được tính hay không
 */
const PER_IP = 20;
export async function recordPlay(env, projectId, who) {
  const day = vnDay(now());
  const ipPart = who.split(':')[0] + ':';
  const fromIp = await env.DB.prepare('SELECT COUNT(*) AS n FROM plays_seen WHERE project_id = ? AND day = ? AND who >= ? AND who < ?')
    .bind(projectId, day, ipPart, ipPart.slice(0, -1) + ';').first();
  if ((fromIp?.n || 0) >= PER_IP) return false;
  const ins = await env.DB.prepare('INSERT OR IGNORE INTO plays_seen (project_id, day, who) VALUES (?, ?, ?)').bind(projectId, day, who).run();
  if (!ins.meta?.changes) return false;
  await env.DB.batch([
    env.DB.prepare('UPDATE projects SET plays = plays + 1 WHERE id = ?').bind(projectId),
    env.DB.prepare('INSERT INTO plays_daily (project_id, day, n) VALUES (?, ?, 1) ON CONFLICT(project_id, day) DO UPDATE SET n = n + 1').bind(projectId, day),
  ]);
  return true;
}

/** Dọn bảng chống trùng lượt chơi (chỉ cần giữ 2 ngày gần nhất) */
export async function prunePlaysSeen(env) {
  await env.DB.prepare('DELETE FROM plays_seen WHERE day < ?').bind(vnDay(now() - 2 * 864e5)).run();
}

function challengeView(c, lang) {
  if (!c) return null;
  const t = now();
  return {
    ...c,
    title: lang === 'en' ? c.title_en || c.title_vi : c.title_vi,
    desc: lang === 'en' ? c.desc_en || c.desc_vi : c.desc_vi,
    state: t < c.starts_at ? 'upcoming' : t > c.ends_at ? 'ended' : 'active',
  };
}

export async function listChallenges(env, lang) {
  const { results } = await env.DB.prepare('SELECT * FROM challenges ORDER BY starts_at DESC LIMIT 50').all();
  return results.map((c) => challengeView(c, lang));
}

export async function activeChallenges(env, lang) {
  const t = now();
  const { results } = await env.DB.prepare('SELECT * FROM challenges WHERE starts_at <= ? AND ends_at >= ? ORDER BY ends_at ASC').bind(t, t).all();
  return results.map((c) => challengeView(c, lang));
}

export async function getChallenge(env, slugOrId, lang) {
  const c = await env.DB.prepare('SELECT * FROM challenges WHERE slug = ? OR id = ?').bind(slugOrId, slugOrId).first();
  return challengeView(c, lang);
}

export async function challengeEntries(env, c) {
  const scored = await ranked(env, { from: c.starts_at, to: c.ends_at, extraWhere: 'AND p.challenge_id = ?', binds: [c.id], limit: 200 });
  const { results } = await env.DB.prepare(`${SELECT} WHERE p.status = 'live' AND p.challenge_id = ? ORDER BY p.created_at DESC LIMIT 200`).bind(c.id).all();
  const seen = new Set(scored.map((p) => p.id));
  return scored.concat(results.filter((x) => !seen.has(x.id)).map((x) => ({ ...projectView(env, x), score: 0 })));
}

/* ---------- Làm lại (remix) ---------- */
export async function remixInfo(env, p) {
  const src = p.remixOf
    ? await env.DB.prepare('SELECT p.slug, p.name, u.name AS author, u.handle FROM projects p JOIN users u ON u.id = p.user_id WHERE p.id = ?').bind(p.remixOf).first()
    : null;
  const c = await env.DB.prepare("SELECT COUNT(*) AS n FROM projects WHERE remix_of = ? AND status = 'live'").bind(p.id).first();
  return { source: src, count: c?.n || 0 };
}

/* ---------- SEO ---------- */
export async function sitemapData(env) {
  const p = (await env.DB.prepare("SELECT slug, updated_at FROM projects WHERE status = 'live' ORDER BY updated_at DESC LIMIT 5000").all()).results;
  const u = (await env.DB.prepare("SELECT DISTINCT u.handle FROM users u JOIN projects p ON p.user_id = u.id WHERE p.status = 'live' LIMIT 5000").all()).results;
  const c = (await env.DB.prepare('SELECT slug, created_at FROM challenges LIMIT 500').all()).results;
  return { projects: p, users: u, challenges: c };
}

/* ---------- Tuyển chọn ---------- */
/** Dự án tuyển chọn đang hiện ở trang chủ: được chọn trong 14 ngày gần nhất, mới nhất trước */
export async function featuredNow(env, limit = 4) {
  const { results } = await env.DB.prepare(`${SELECT} WHERE p.status = 'live' AND p.featured_at > ? ORDER BY p.featured_at DESC LIMIT ?`).bind(now() - 14 * 864e5, limit).all();
  return results.map((r) => projectView(env, r));
}
/** Tất cả dự án từng được tuyển chọn (cho trang lưu trữ theo tuần) */
export async function featuredAll(env, limit = 200) {
  const { results } = await env.DB.prepare(`${SELECT} WHERE p.status = 'live' AND p.featured_at IS NOT NULL ORDER BY p.featured_at DESC LIMIT ?`).bind(limit).all();
  return results.map((r) => projectView(env, r));
}
