// Các API (đăng dự án, thích, góp ý, báo cáo, xoá, quản trị)
import { json, newId, now, slugify, hashHue, glyphFor, isHttpUrl, sameOrigin } from './lib/util.js';
import { prepareFiles, storeFiles, deletePrefix, UploadError } from './lib/sitefiles.js';
import { CATEGORIES, LICENSES, AI_TOOLS } from './data/sample.js';

const RESERVED_SLUGS = new Set(['www', 'api', 'admin', 'app', 'mail', 'static', 'cdn', 'assets', 'lamchoi', 'blog', 'help', 'status', 'docs', 'dev', 'test']);
const DAILY_LIMIT = 10;
const fail = (error, status = 400) => json({ ok: false, error }, status);

async function uniqueSlug(env, name) {
  let base = slugify(name, 40) || 'du-an';
  if (base.length < 3) base = `${base}-app`;
  if (RESERVED_SLUGS.has(base)) base += '-1';
  let slug = base;
  for (let i = 2; await env.DB.prepare('SELECT 1 FROM projects WHERE slug = ?').bind(slug).first(); i++) slug = `${base}-${i}`;
  return slug;
}

async function notify(env, { userId, type, actorId, projectId, data = {} }) {
  if (!userId || userId === actorId) return;
  await env.DB.prepare('INSERT INTO notifications (id, user_id, type, actor_id, project_id, data, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(newId(), userId, type, actorId, projectId, JSON.stringify(data), now())
    .run();
}

async function createProject(request, env, user) {
  const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM projects WHERE user_id = ? AND created_at > ?').bind(user.id, now() - 864e5).first();
  if ((n?.n || 0) >= DAILY_LIMIT) return fail('daily_limit', 429);

  let form;
  try { form = await request.formData(); } catch { return fail('bad_form'); }
  const get = (k) => String(form.get(k) || '').trim();
  const mode = get('mode') === 'upload' ? 'hosted' : 'link';
  const name = get('name');
  const tagline = get('tagline').slice(0, 120);
  const description = get('description').slice(0, 3000);
  const category = get('category');
  const license = get('license');
  const github = get('github');
  const url = get('url');
  const tools = form.getAll('tools').map(String).filter((x) => AI_TOOLS.includes(x)).slice(0, 8);

  if (name.length < 2 || name.length > 60) return fail('name');
  if (!CATEGORIES.includes(category)) return fail('category');
  if (!LICENSES.includes(license)) return fail('license');
  if (form.get('agree') !== 'on') return fail('agree');
  if (github && !/^https:\/\/github\.com\/[\w.-]+/i.test(github)) return fail('github');
  if (mode === 'link' && !isHttpUrl(url)) return fail('url');

  let prepared = null;
  if (mode === 'hosted') {
    try { prepared = await prepareFiles(form.get('file')); } catch (e) {
      if (e instanceof UploadError) return fail('upload_' + e.code);
      throw e;
    }
  }

  const id = newId();
  const slug = await uniqueSlug(env, name);

  let coverKey = null;
  const cover = form.get('cover');
  if (cover && typeof cover !== 'string' && cover.size) {
    if (cover.size > 2 * 1024 * 1024 || !/^image\/(png|jpe?g|webp|gif)$/.test(cover.type)) return fail('cover');
    coverKey = `c/${id}`;
    await env.SITES.put(coverKey, await cover.arrayBuffer(), { httpMetadata: { contentType: cover.type } });
  }
  if (prepared) await storeFiles(env.SITES, slug, prepared.files);

  const t = now();
  await env.DB.prepare(
    `INSERT INTO projects (id, slug, user_id, name, tagline, description, category, tools, license, mode, url, github, cover_key, hue1, hue2, glyph, file_count, size_bytes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(id, slug, user.id, name, tagline, description, category, JSON.stringify(tools), license, mode, mode === 'link' ? url : null, github || null, coverKey,
      hashHue(slug), hashHue(slug, 7), glyphFor(name), prepared?.files.length || 0, prepared?.size || 0, t, t)
    .run();

  return json({ ok: true, slug, skipped: prepared?.skipped || 0 });
}

async function projectRow(env, slug) {
  return env.DB.prepare('SELECT * FROM projects WHERE slug = ?').bind(slug).first();
}

export async function handleApi(request, env, user, path) {
  if (request.method !== 'POST') return fail('method', 405);
  if (!sameOrigin(request)) return fail('origin', 403);

  if (path === '/api/projects') {
    if (!user) return fail('login', 401);
    return createProject(request, env, user);
  }

  if (path === '/api/notifications/read') {
    if (!user) return fail('login', 401);
    await env.DB.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').bind(user.id).run();
    return json({ ok: true });
  }

  let m = path.match(/^\/api\/projects\/([a-z0-9-]+)\/(like|comments|play|report|delete)$/);
  if (m) {
    const [, slug, action] = m;
    const p = await projectRow(env, slug);
    if (!p) return action === 'play' ? json({ ok: true }) : fail('sample', 404);

    if (action === 'play') {
      await env.DB.prepare('UPDATE projects SET plays = plays + 1 WHERE id = ?').bind(p.id).run();
      return json({ ok: true });
    }
    if (action === 'report') {
      const body = await request.json().catch(() => ({}));
      const reason = ['scam', 'malware', 'adult', 'copyright', 'other'].includes(body.reason) ? body.reason : 'other';
      await env.DB.prepare('INSERT INTO reports (id, project_id, user_id, reason, note, created_at) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(newId(), p.id, user?.id || null, reason, String(body.note || '').slice(0, 500), now())
        .run();
      return json({ ok: true });
    }
    if (!user) return fail('login', 401);

    if (action === 'like') {
      const had = await env.DB.prepare('SELECT 1 FROM likes WHERE user_id = ? AND project_id = ?').bind(user.id, p.id).first();
      if (had) {
        await env.DB.batch([
          env.DB.prepare('DELETE FROM likes WHERE user_id = ? AND project_id = ?').bind(user.id, p.id),
          env.DB.prepare('UPDATE projects SET likes = MAX(likes - 1, 0) WHERE id = ?').bind(p.id),
        ]);
      } else {
        await env.DB.batch([
          env.DB.prepare('INSERT INTO likes (user_id, project_id, created_at) VALUES (?, ?, ?)').bind(user.id, p.id, now()),
          env.DB.prepare('UPDATE projects SET likes = likes + 1 WHERE id = ?').bind(p.id),
        ]);
        await notify(env, { userId: p.user_id, type: 'like', actorId: user.id, projectId: p.id });
      }
      const r = await env.DB.prepare('SELECT likes FROM projects WHERE id = ?').bind(p.id).first();
      return json({ ok: true, liked: !had, likes: r.likes });
    }
    if (action === 'comments') {
      const body = await request.json().catch(() => ({}));
      const text = String(body.text || '').trim().slice(0, 1000);
      if (text.length < 2) return fail('comment');
      const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM comments WHERE user_id = ? AND created_at > ?').bind(user.id, now() - 60000).first();
      if ((recent?.n || 0) >= 5) return fail('slow_down', 429);
      await env.DB.batch([
        env.DB.prepare('INSERT INTO comments (id, project_id, user_id, body, created_at) VALUES (?, ?, ?, ?, ?)').bind(newId(), p.id, user.id, text, now()),
        env.DB.prepare('UPDATE projects SET comments = comments + 1 WHERE id = ?').bind(p.id),
      ]);
      await notify(env, { userId: p.user_id, type: 'comment', actorId: user.id, projectId: p.id, data: { text: text.slice(0, 140) } });
      return json({ ok: true });
    }
    if (action === 'delete') {
      if (p.user_id !== user.id && !user.isAdmin) return fail('forbidden', 403);
      await deletePrefix(env.SITES, `s/${p.slug}/`);
      if (p.cover_key) await env.SITES.delete(p.cover_key);
      await env.DB.batch([
        env.DB.prepare('DELETE FROM projects WHERE id = ?').bind(p.id),
        env.DB.prepare('DELETE FROM likes WHERE project_id = ?').bind(p.id),
        env.DB.prepare('DELETE FROM comments WHERE project_id = ?').bind(p.id),
        env.DB.prepare('DELETE FROM notifications WHERE project_id = ?').bind(p.id),
        env.DB.prepare('DELETE FROM reports WHERE project_id = ?').bind(p.id),
      ]);
      return json({ ok: true });
    }
  }

  // Quản trị
  m = path.match(/^\/api\/admin\/projects\/([a-z0-9-]+)\/(hide|show)$/);
  if (m) {
    if (!user?.isAdmin) return fail('forbidden', 403);
    await env.DB.prepare('UPDATE projects SET status = ? WHERE slug = ?').bind(m[2] === 'hide' ? 'hidden' : 'live', m[1]).run();
    return json({ ok: true });
  }
  m = path.match(/^\/api\/admin\/reports\/([a-f0-9]+)\/resolve$/);
  if (m) {
    if (!user?.isAdmin) return fail('forbidden', 403);
    await env.DB.prepare('UPDATE reports SET resolved = 1 WHERE id = ?').bind(m[1]).run();
    return json({ ok: true });
  }
  return fail('not_found', 404);
}
