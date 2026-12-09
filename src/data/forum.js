// Đọc dữ liệu diễn đàn
import { now } from '../lib/util.js';

export const FORUM_CATS = ['ask', 'guide', 'prompt', 'tools', 'showcase'];
export const FORUM_EMOJI = { ask: '❓', guide: '📘', prompt: '💬', tools: '🛠', showcase: '🎨' };

const SEL = `SELECT f.*, u.handle AS u_handle, u.name AS u_name, u.hue AS u_hue, u.avatar_url AS u_avatar
  FROM forum_posts f JOIN users u ON u.id = f.user_id`;

function view(r) {
  return {
    id: r.id,
    slug: r.slug,
    category: r.category,
    title: r.title,
    body: r.body,
    projectId: r.project_id,
    tags: JSON.parse(r.tags || '[]'),
    status: r.status,
    pinned: !!r.pinned,
    solvedReplyId: r.solved_reply_id,
    replies: r.replies,
    votes: r.votes,
    views: r.views,
    lastActivity: r.last_activity_at,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    userId: r.user_id,
    author: { handle: r.u_handle, name: r.u_name, hue: r.u_hue, avatar: r.u_avatar },
  };
}

const ORDER = {
  active: 'f.pinned DESC, f.last_activity_at DESC',
  new: 'f.created_at DESC',
  top: 'f.votes DESC, f.replies DESC, f.created_at DESC',
  unsolved: 'f.created_at DESC',
};

export async function listPosts(env, { cat = null, sort = 'active', q = '', userId = null, limit = 30, offset = 0 } = {}) {
  const where = ["f.status = 'live'"];
  const binds = [];
  if (cat) { where.push('f.category = ?'); binds.push(cat); }
  if (userId) { where.push('f.user_id = ?'); binds.push(userId); }
  if (sort === 'unsolved') where.push("f.category = 'ask' AND f.solved_reply_id IS NULL");
  if (q) {
    for (const w of q.split(/\s+/).filter(Boolean).slice(0, 5)) {
      where.push('(f.title LIKE ? OR f.body LIKE ?)');
      binds.push(`%${w}%`, `%${w}%`);
    }
  }
  const { results } = await env.DB.prepare(`${SEL} WHERE ${where.join(' AND ')} ORDER BY ${ORDER[sort] || ORDER.active} LIMIT ? OFFSET ?`)
    .bind(...binds, limit + 1, offset)
    .all();
  return { posts: results.slice(0, limit).map(view), more: results.length > limit };
}

export async function getPost(env, slug) {
  const r = await env.DB.prepare(`${SEL} WHERE f.slug = ?`).bind(slug).first();
  return r ? view(r) : null;
}

export async function listReplies(env, postId) {
  const { results } = await env.DB.prepare(
    `SELECT r.*, u.handle, u.name, u.hue, u.avatar_url FROM forum_replies r JOIN users u ON u.id = r.user_id
     WHERE r.post_id = ? AND r.status = 'live' ORDER BY r.created_at ASC LIMIT 500`
  )
    .bind(postId)
    .all();
  return results.map((r) => ({
    id: r.id, body: r.body, votes: r.votes, createdAt: r.created_at, updatedAt: r.updated_at, userId: r.user_id,
    author: { handle: r.handle, name: r.name, hue: r.hue, avatar: r.avatar_url },
  }));
}

export async function myVotes(env, userId, ids) {
  if (!userId || !ids.length) return new Set();
  const { results } = await env.DB.prepare(`SELECT target_id FROM forum_votes WHERE user_id = ? AND target_id IN (${ids.map(() => '?').join(',')})`)
    .bind(userId, ...ids)
    .all();
  return new Set(results.map((r) => r.target_id));
}

export async function catCounts(env) {
  const { results } = await env.DB.prepare("SELECT category, COUNT(*) AS n FROM forum_posts WHERE status = 'live' GROUP BY category").all();
  return Object.fromEntries(results.map((r) => [r.category, r.n]));
}

export async function bumpView(env, id) {
  await env.DB.prepare('UPDATE forum_posts SET views = views + 1 WHERE id = ?').bind(id).run();
}

export async function forumAdmin(env) {
  const reports = (await env.DB.prepare(
    `SELECT r.*, f.slug, f.title, f.status FROM forum_reports r JOIN forum_posts f ON f.id = r.post_id WHERE r.resolved = 0 ORDER BY r.created_at DESC LIMIT 100`
  ).all()).results;
  const posts = (await env.DB.prepare(
    `SELECT f.slug, f.title, f.status, f.category, f.created_at, u.handle FROM forum_posts f JOIN users u ON u.id = f.user_id ORDER BY f.created_at DESC LIMIT 50`
  ).all()).results;
  return { reports, posts };
}

export async function forumSitemap(env) {
  return (await env.DB.prepare("SELECT slug, updated_at FROM forum_posts WHERE status = 'live' ORDER BY updated_at DESC LIMIT 5000").all()).results;
}

export const ago = (ms) => now() - ms;
