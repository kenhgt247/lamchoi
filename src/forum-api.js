// API diễn đàn
import { logAction } from './lib/adminlog.js';
import { imageType } from './lib/image.js';
import { json, newId, now, slugify } from './lib/util.js';
import { FORUM_CATS } from './data/forum.js';
import { FORUM_SEED } from './data/seed-forum.js';

const fail = (error, status = 400) => json({ ok: false, error }, status);

async function uniqueSlug(env, title) {
  const base = slugify(title, 70) || 'bai-viet';
  let slug = base;
  for (let i = 2; await env.DB.prepare('SELECT 1 FROM forum_posts WHERE slug = ?').bind(slug).first(); i++) slug = `${base}-${i}`;
  return slug;
}

function cleanTags(tags) {
  const arr = Array.isArray(tags) ? tags : String(tags || '').split(',');
  return [...new Set(arr.map((x) => slugify(String(x), 20)).filter(Boolean))].slice(0, 5);
}

async function notify(env, userId, actorId, type, data) {
  if (!userId || userId === actorId) return;
  await env.DB.prepare('INSERT INTO notifications (id, user_id, type, actor_id, project_id, data, created_at) VALUES (?, ?, ?, ?, NULL, ?, ?)')
    .bind(newId(), userId, type, actorId, JSON.stringify(data), now())
    .run();
}

async function projectIdFrom(env, user, slug) {
  if (!slug) return null;
  const p = await env.DB.prepare("SELECT id FROM projects WHERE slug = ? AND status = 'live'").bind(String(slug).trim()).first();
  return p ? p.id : null;
}

function validPost(b) {
  const title = String(b.title || '').trim();
  const body = String(b.body || '').trim();
  if (!FORUM_CATS.includes(b.category)) return { error: 'forum_cat' };
  if (title.length < 8 || title.length > 150) return { error: 'forum_title' };
  if (body.length < 10 || body.length > 20000) return { error: 'forum_body' };
  return { title, body, category: b.category, tags: cleanTags(b.tags) };
}

export async function createForumPost(env, user, b, { pinned = 0, at = now() } = {}) {
  const v = validPost(b);
  if (v.error) return v;
  const id = newId();
  const slug = await uniqueSlug(env, v.title);
  await env.DB.prepare(
    `INSERT INTO forum_posts (id, slug, user_id, category, title, body, project_id, tags, pinned, last_activity_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(id, slug, user.id, v.category, v.title, v.body, await projectIdFrom(env, user, b.project), JSON.stringify(v.tags), pinned, at, at, at)
    .run();
  return { id, slug };
}

export async function handleForumApi(request, env, user, path) {
  // Ảnh trong bài viết
  if (path === '/api/forum/upload') {
    if (!user) return fail('login', 401);
    const form = await request.formData().catch(() => null);
    const f = form && form.get('image');
    if (!f || typeof f === 'string' || f.size > 2 * 1024 * 1024) return fail('cover');
    const buf = await f.arrayBuffer();
    const type = imageType(buf); // kiểm tra nội dung thật, không tin loại file trình duyệt khai báo
    if (!type) return fail('cover');
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM forum_posts WHERE user_id = ? AND created_at > ?').bind(user.id, now() - 864e5).first();
    if ((n?.n || 0) > 30) return fail('daily_limit', 429);
    const id = newId();
    await env.SITES.put(`m/${id}`, buf, { httpMetadata: { contentType: type } });
    return json({ ok: true, url: `/media/${id}` });
  }

  if (path === '/api/forum/posts') {
    if (!user) return fail('login', 401);
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM forum_posts WHERE user_id = ? AND created_at > ?').bind(user.id, now() - 864e5).first();
    if ((n?.n || 0) >= 10) return fail('daily_limit', 429);
    const r = await createForumPost(env, user, await request.json().catch(() => ({})));
    return r.error ? fail(r.error) : json({ ok: true, slug: r.slug });
  }

  // Bình chọn bài hoặc trả lời
  let m = path.match(/^\/api\/forum\/vote\/([a-f0-9]+)$/);
  if (m) {
    if (!user) return fail('login', 401);
    const id = m[1];
    const post = await env.DB.prepare('SELECT id, user_id FROM forum_posts WHERE id = ?').bind(id).first();
    const reply = post ? null : await env.DB.prepare('SELECT id, user_id FROM forum_replies WHERE id = ?').bind(id).first();
    const target = post || reply;
    if (!target) return fail('not_found', 404);
    if (target.user_id === user.id) return fail('forbidden', 403);
    const table = post ? 'forum_posts' : 'forum_replies';
    const had = await env.DB.prepare('SELECT 1 FROM forum_votes WHERE user_id = ? AND target_id = ?').bind(user.id, id).first();
    await env.DB.batch(
      had
        ? [env.DB.prepare('DELETE FROM forum_votes WHERE user_id = ? AND target_id = ?').bind(user.id, id), env.DB.prepare(`UPDATE ${table} SET votes = MAX(votes - 1, 0) WHERE id = ?`).bind(id)]
        : [env.DB.prepare('INSERT INTO forum_votes (user_id, target_id, created_at) VALUES (?, ?, ?)').bind(user.id, id, now()), env.DB.prepare(`UPDATE ${table} SET votes = votes + 1 WHERE id = ?`).bind(id)]
    );
    const r = await env.DB.prepare(`SELECT votes FROM ${table} WHERE id = ?`).bind(id).first();
    return json({ ok: true, voted: !had, votes: r.votes });
  }

  m = path.match(/^\/api\/forum\/replies\/([a-f0-9]+)\/(edit|delete)$/);
  if (m) {
    if (!user) return fail('login', 401);
    const r = await env.DB.prepare('SELECT * FROM forum_replies WHERE id = ?').bind(m[1]).first();
    if (!r) return fail('not_found', 404);
    // Kiểm duyệt viên được xoá (ẩn) bình luận người khác, không được sửa
    if (r.user_id !== user.id && !user.isAdmin && !(user.isMod && m[2] === 'delete')) return fail('forbidden', 403);
    if (m[2] === 'delete' && r.user_id !== user.id) await logAction(env, user, 'forum_reply_delete', r.id);
    if (m[2] === 'delete') {
      await env.DB.batch([
        env.DB.prepare("UPDATE forum_replies SET status = 'hidden' WHERE id = ?").bind(r.id),
        env.DB.prepare('UPDATE forum_posts SET replies = MAX(replies - 1, 0), solved_reply_id = CASE WHEN solved_reply_id = ? THEN NULL ELSE solved_reply_id END WHERE id = ?').bind(r.id, r.post_id),
      ]);
      return json({ ok: true });
    }
    const body = String((await request.json().catch(() => ({}))).body || '').trim();
    if (body.length < 2 || body.length > 10000) return fail('forum_body');
    await env.DB.prepare('UPDATE forum_replies SET body = ?, updated_at = ? WHERE id = ?').bind(body, now(), r.id).run();
    return json({ ok: true });
  }

  m = path.match(/^\/api\/forum\/posts\/([a-z0-9-]+)\/(edit|delete|replies|solve|report)$/);
  if (m) {
    const [, slug, action] = m;
    const p = await env.DB.prepare('SELECT * FROM forum_posts WHERE slug = ?').bind(slug).first();
    if (!p) return fail('not_found', 404);
    const b = await request.json().catch(() => ({}));

    if (action === 'report') {
      const reason = ['spam', 'scam', 'adult', 'rude', 'other'].includes(b.reason) ? b.reason : 'other';
      await env.DB.prepare('INSERT INTO forum_reports (id, post_id, reply_id, user_id, reason, created_at) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(newId(), p.id, b.replyId || null, user?.id || null, reason, now())
        .run();
      return json({ ok: true });
    }
    if (!user) return fail('login', 401);

    if (action === 'replies') {
      if (p.status !== 'live') return fail('forbidden', 403);
      const body = String(b.body || '').trim();
      if (body.length < 2 || body.length > 10000) return fail('forum_body');
      const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM forum_replies WHERE user_id = ? AND created_at > ?').bind(user.id, now() - 3600e3).first();
      if ((recent?.n || 0) >= 60) return fail('slow_down', 429);
      const id = newId();
      const t = now();
      await env.DB.batch([
        env.DB.prepare('INSERT INTO forum_replies (id, post_id, user_id, body, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)').bind(id, p.id, user.id, body, t, t),
        env.DB.prepare('UPDATE forum_posts SET replies = replies + 1, last_activity_at = ? WHERE id = ?').bind(t, p.id),
      ]);
      await notify(env, p.user_id, user.id, 'forum_reply', { slug: p.slug, title: p.title, text: body.slice(0, 120), reply: id });
      return json({ ok: true, id });
    }
    if (action === 'solve') {
      if (p.user_id !== user.id && !user.isAdmin) return fail('forbidden', 403);
      const r = b.replyId ? await env.DB.prepare("SELECT id, user_id FROM forum_replies WHERE id = ? AND post_id = ? AND status = 'live'").bind(b.replyId, p.id).first() : null;
      const newVal = r && p.solved_reply_id !== r.id ? r.id : null;
      await env.DB.prepare('UPDATE forum_posts SET solved_reply_id = ? WHERE id = ?').bind(newVal, p.id).run();
      if (newVal) await notify(env, r.user_id, user.id, 'forum_solved', { slug: p.slug, title: p.title, reply: r.id });
      return json({ ok: true, solved: newVal });
    }
    if (p.user_id !== user.id && !user.isAdmin && !(user.isMod && action === 'delete')) return fail('forbidden', 403);
    if (action === 'delete' && p.user_id !== user.id) await logAction(env, user, 'forum_delete', p.slug);
    if (action === 'delete') {
      await env.DB.prepare("UPDATE forum_posts SET status = 'hidden' WHERE id = ?").bind(p.id).run();
      return json({ ok: true });
    }
    if (action === 'edit') {
      const v = validPost(b);
      if (v.error) return fail(v.error);
      await env.DB.prepare('UPDATE forum_posts SET category = ?, title = ?, body = ?, tags = ?, project_id = ?, updated_at = ? WHERE id = ?')
        .bind(v.category, v.title, v.body, JSON.stringify(v.tags), await projectIdFrom(env, user, b.project), now(), p.id)
        .run();
      return json({ ok: true, slug: p.slug });
    }
  }

  // Quản trị diễn đàn
  m = path.match(/^\/api\/admin\/forum\/([a-z0-9-]+)\/(hide|show|pin|unpin)$/);
  if (m) {
    if (!user?.isMod) return fail('forbidden', 403);
    await logAction(env, user, 'forum_' + m[2], m[1]);
    const set = { hide: "status = 'hidden'", show: "status = 'live'", pin: 'pinned = 1', unpin: 'pinned = 0' }[m[2]];
    await env.DB.prepare(`UPDATE forum_posts SET ${set} WHERE slug = ?`).bind(m[1]).run();
    return json({ ok: true });
  }
  m = path.match(/^\/api\/admin\/forum-reports\/([a-f0-9]+)\/resolve$/);
  if (m) {
    if (!user?.isMod) return fail('forbidden', 403);
    await logAction(env, user, 'forum_report_resolve', m[1]);
    await env.DB.prepare('UPDATE forum_reports SET resolved = 1 WHERE id = ?').bind(m[1]).run();
    return json({ ok: true });
  }
  if (path === '/api/admin/seed-forum') {
    if (!user?.isAdmin) return fail('forbidden', 403);
    let added = 0;
    const base = now() - FORUM_SEED.length * 3600e3;
    for (const [i, s] of FORUM_SEED.entries()) {
      if (await env.DB.prepare('SELECT 1 FROM forum_posts WHERE title = ?').bind(s.title).first()) continue;
      const at = base + i * 3600e3;
      const r = await createForumPost(env, user, s, { pinned: s.pinned ? 1 : 0, at });
      if (r.error) continue;
      if (s.answer) {
        const rid = newId();
        await env.DB.batch([
          env.DB.prepare('INSERT INTO forum_replies (id, post_id, user_id, body, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)').bind(rid, r.id, user.id, s.answer, at + 600e3, at + 600e3),
          env.DB.prepare('UPDATE forum_posts SET replies = 1, solved_reply_id = ?, last_activity_at = ? WHERE id = ?').bind(rid, at + 600e3, r.id),
        ]);
      }
      added++;
    }
    return json({ ok: true, added });
  }
  return null;
}
