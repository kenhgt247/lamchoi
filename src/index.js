// Làm Chơi — Cloudflare Worker.
// Một Worker phục vụ cả 2 tên miền:
//   lamchoi.com        → trang chính (khám phá, đăng dự án, hồ sơ…)
//   <slug>.lamchoi.app → dự án người dùng tải lên (file lưu trong R2)
import { splitLang, makeT, href } from './i18n/index.js';
import { layout } from './views/layout.js';
import * as P from './views/pages.js';
import * as R from './data/repo.js';
import { CATEGORIES } from './data/sample.js';
import { currentUser, startGoogle, finishGoogle, logout, upsertUser, createSession } from './lib/auth.js';
import { serveSite } from './lib/sitefiles.js';
import { handleApi } from './api.js';
import { redirect } from './lib/util.js';

function html(body, status = 200, extra = {}) {
  return new Response(body, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'strict-origin-when-cross-origin',
      'x-frame-options': 'SAMEORIGIN',
      'cache-control': 'private, no-cache',
      ...extra,
    },
  });
}

async function page(request, env, url, user) {
  const { lang, path } = splitLang(url.pathname.replace(/\/+$/, '') || '/');
  const t = makeT(lang);
  const L = (p) => href(lang, p);
  const loginHref = `/auth/google?next=${encodeURIComponent(L(path))}`;
  const ctx = { lang, t, loginHref, siteUrl: env.SITE_URL || 'https://lamchoi.com', needsBuild: url.searchParams.get('build') === '1' };
  const notifs = user ? await R.listNotifications(env, user.id) : [];
  const sampleBanner = (await R.realCount(env)) < 8;
  const render = (o, status = 200) => html(layout({ lang, t, path, user, notifs, showSampleBanner: sampleBanner, ...o }), status);

  if (path === '/') {
    const [trending, newest, stats] = await Promise.all([
      R.listProjects(env, { sort: 'trending', limit: 4 }),
      R.listProjects(env, { sort: 'new', limit: 4 }),
      R.siteStats(env),
    ]);
    return render({ active: 'home', body: P.home(ctx, { trending, newest, stats }) });
  }
  if (path === '/explore') {
    const cat = CATEGORIES.includes(url.searchParams.get('cat')) ? url.searchParams.get('cat') : 'all';
    const sort = ['new', 'likes'].includes(url.searchParams.get('sort')) ? url.searchParams.get('sort') : 'trending';
    const list = await R.listProjects(env, { sort, category: cat === 'all' ? null : cat, limit: 96 });
    return render({ title: t('explore.title'), active: 'explore', body: P.explore(ctx, { list, cat, sort }) });
  }
  if (path === '/submit') return render({ title: t('submit.title'), active: 'submit', body: P.submit(ctx, { user }) });
  if (path === '/terms') return render({ title: t('terms.title'), body: P.terms(ctx) });
  if (path === '/guide') return render({ title: t('guide.title'), description: t('guide.intro'), active: 'guide', body: P.guide(ctx) });
  if (path === '/settings') {
    if (!user) return redirect(loginHref);
    let links = {};
    try { links = JSON.parse(user.links || '{}'); } catch {}
    return render({ title: t('edit.profileTitle'), active: 'me', body: P.settings(ctx, { me: { ...user, links } }) });
  }
  if (path === '/me') return user ? redirect(L('/u/' + user.handle)) : redirect(loginHref);

  if (path === '/admin') {
    if (!user?.isAdmin) return render({ body: P.notFound(ctx) }, 404);
    const reports = (await env.DB.prepare(
      `SELECT r.*, p.slug, p.name, p.status FROM reports r JOIN projects p ON p.id = r.project_id WHERE r.resolved = 0 ORDER BY r.created_at DESC LIMIT 100`
    ).all()).results;
    const projects = (await env.DB.prepare(
      `SELECT p.slug, p.name, p.mode, p.status, p.created_at, u.handle, u.email FROM projects p JOIN users u ON u.id = p.user_id ORDER BY p.created_at DESC LIMIT 100`
    ).all()).results;
    const { stats, review } = await R.adminData(env);
    return render({ title: t('admin.title'), active: 'admin', body: P.admin(ctx, { reports, projects, stats, review }) });
  }

  let m = path.match(/^\/p\/([a-z0-9-]+)\/edit$/);
  if (m) {
    const p = await R.getProject(env, m[1], { includeHidden: true });
    if (!user) return redirect(loginHref);
    if (p && !p.sample && p.userId === user.id) return render({ title: t('edit.projectTitle'), body: P.editProject(ctx, { p }) });
    return render({ body: P.notFound(ctx) }, 404);
  }
  m = path.match(/^\/p\/([a-z0-9-]+)$/);
  if (m) {
    const p = await R.getProject(env, m[1], { includeHidden: true });
    if (p && (p.status === 'live' || user?.isAdmin || (user && user.id === p.userId))) {
      const [comments, liked, more, following] = p.sample
        ? [[], false, R.sampleProjectsOf(p.author.handle).filter((x) => x.slug !== p.slug).slice(0, 3), false]
        : await Promise.all([
            R.listComments(env, p.id),
            R.hasLiked(env, user?.id, p.id),
            R.listProjects(env, { userId: p.userId, sort: 'new', limit: 4 }).then((l) => l.filter((x) => x.slug !== p.slug).slice(0, 3)),
            R.isFollowing(env, user?.id, p.userId),
          ]);
      return render({
        title: p.name,
        description: p.tagline,
        image: url.origin + (p.ogUrl || p.coverUrl || '/og-default.png'),
        canonical: url.origin + L('/p/' + p.slug),
        type: 'article',
        body: P.project(ctx, { p, comments, liked, user, more, following }),
      });
    }
  }
  m = path.match(/^\/u\/([a-z0-9._-]+)$/i);
  if (m) {
    const u = await R.getUserByHandle(env, m[1]);
    if (u) {
      const projects = u.sample ? R.sampleProjectsOf(u.handle) : await R.listProjects(env, { userId: u.id, sort: 'new', limit: 96 });
      const isMe = !!user && user.id === u.id;
      const following = await R.isFollowing(env, user?.id, u.id);
      return render({ title: u.name, description: u.bio, active: isMe ? 'me' : '', body: P.profile(ctx, { u, projects, isMe, following }) });
    }
  }
  return render({ title: t('common.notFoundTitle'), body: P.notFound(ctx) }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const host = url.hostname;
    const appDomain = env.APP_DOMAIN || 'lamchoi.app';
    const siteUrl = env.SITE_URL || 'https://lamchoi.com';

    // 1) Dự án người dùng: <slug>.lamchoi.app
    if (host === appDomain || host === 'www.' + appDomain) return redirect(siteUrl, 301);
    if (host.endsWith('.' + appDomain)) {
      return serveSite(request, env, host.slice(0, -(appDomain.length + 1)));
    }

    // 2) www.lamchoi.com → lamchoi.com
    if (host.startsWith('www.')) return redirect(url.href.replace('://www.', '://'), 301);

    // 3) File tĩnh (CSS, JS, ảnh, demo)
    if (/\.(css|js|svg|png|ico|txt|webmanifest|html)$/.test(url.pathname) || url.pathname.startsWith('/demo/')) {
      const res = await env.ASSETS.fetch(request);
      if (res.status !== 404) return res;
    }

    // 4) Ảnh bìa dự án + ảnh chia sẻ Facebook/Zalo
    const m = url.pathname.match(/^\/(cover|og)\/([a-f0-9]+)(\.png)?$/);
    if (m) {
      const obj = await env.SITES.get(m[1] === 'og' ? `og/${m[2]}.png` : `c/${m[2]}`);
      if (!obj) return new Response('Not found', { status: 404 });
      const h = new Headers();
      obj.writeHttpMetadata(h);
      h.set('cache-control', 'public, max-age=86400');
      h.set('x-content-type-options', 'nosniff');
      return new Response(obj.body, { headers: h });
    }

    // 5) Đăng nhập
    if (url.pathname === '/auth/google') return startGoogle(request, env);
    if (url.pathname === '/auth/google/callback') return finishGoogle(request, env);
    if (url.pathname === '/auth/logout') return logout(request, env);
    if (url.pathname === '/auth/dev' && env.DEV_LOGIN === '1') {
      // Chỉ dùng khi chạy thử trên máy (scripts/dev.mjs). Trên Cloudflare không có biến DEV_LOGIN.
      const name = url.searchParams.get('name') || 'Người Thử';
      const u = await upsertUser(env, { sub: 'dev-' + name, email: name.replace(/\s/g, '').toLowerCase() + '@dev.local', name, picture: null });
      return createSession(env, u.id, url.searchParams.get('next') || '/');
    }

    const user = await currentUser(request, env);

    // 6) API
    if (url.pathname.startsWith('/api/')) return handleApi(request, env, user, url.pathname);

    // 7) Gợi ý tiếng Anh cho khách nước ngoài lần đầu vào trang chủ
    if (url.pathname === '/' && !request.headers.get('cookie')?.includes('lc_lang=')) {
      const al = (request.headers.get('accept-language') || '').toLowerCase();
      if (al && !al.startsWith('vi') && al.startsWith('en')) return redirect(href('en', '/'));
    }
    return page(request, env, url, user);
  },
};
