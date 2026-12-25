// Làm Chơi — Cloudflare Worker.
// Một Worker phục vụ cả 2 tên miền:
//   lamchoi.com        → trang chính (khám phá, đăng dự án, hồ sơ…)
//   <slug>.lamchoi.app → dự án người dùng tải lên (file lưu trong R2)
import { getAds, saveAds, activeSlots, adSlotPage, adsTxt, AD_SLOTS } from './lib/ads.js';
import { redirectTarget } from './lib/slugs.js';
import { staffList, recentLog } from './lib/adminlog.js';
import { splitLang, makeT, href } from './i18n/index.js';
import { layout } from './views/layout.js';
import * as P from './views/pages.js';
import * as R from './data/repo.js';
import { CATEGORIES } from './data/sample.js';
import { currentUser, startGoogle, finishGoogle, logout, upsertUser, createSession } from './lib/auth.js';
import { serveSite, readSiteFiles, edgeCached } from './lib/sitefiles.js';
import { handleClientEvent, pruneEvents, eventStats } from './lib/events.js';
import { createZip } from './lib/zip.js';
import { pruneBig } from './lib/bigupload.js';
import { TET_GAMES } from './data/seed-tet.js';
import { HOC_GAMES } from './data/seed-hoc.js';
import { VIET_GAMES } from './data/seed-viet.js';
import { THETHAO_GAMES } from './data/seed-thethao.js';
import { seedRefreshPending } from './lib/seedrefresh.js';
import { handleApi } from './api.js';
import { playRoom, pruneRooms } from './lib/rooms.js';
import { tetEvent } from './lib/tet.js';
import { scores, pruneScores } from './lib/game-scores.js';
import { handleForumApi } from './forum-api.js';
import { handleOnBaiPage, handleOnBaiApi, onbaiHomeSection } from './onbai.js';
import * as F from './data/forum.js';
import * as FV from './views/forum.js';
import { plainText } from './lib/markdown.js';
import { leaderboard, getEntry } from './lib/scores.js';
import { scoreText } from './views/util.js';
import { redirect, sameOrigin } from './lib/util.js';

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
  // Quảng cáo: vị trí đang bật cho người xem này (mặc định tắt hết)
  ctx.ads = activeSlots(await getAds(env), user);
  ctx.adBase = R.appUrl(env, 'ads');
  const notifs = user ? await R.listNotifications(env, user.id) : [];
  const sampleBanner = false;
  const render = (o, status = 200) => html(layout({ lang, t, path, user, notifs, showSampleBanner: sampleBanner, origin: url.origin, beacon: env.CF_BEACON_TOKEN || '', ...o }), status);

  if (path === '/') {
    const [newestAll, stats, topWeek, active, forumLatest, hot] = await Promise.all([
      R.listProjects(env, { sort: 'new', limit: 16 }),
      R.siteStats(env),
      R.topWeek(env, 12),
      R.activeChallenges(env, lang),
      F.listPosts(env, { sort: 'active', limit: 5 }),
      R.listProjects(env, { sort: 'trending', limit: 18 }),
    ]);
    // "Chơi ngay": dự án Tuyển chọn đứng đầu (có nhãn ⭐), sau đó là dự án đang hot chạy ngay trên Làm Chơi
    const picks = await R.featuredNow(env, 4).catch(() => []);
    const playNow = picks.concat(hot.filter((p) => p.hosted && !picks.some((x) => x.id === p.id))).slice(0, 6);
    // Mỗi dự án chỉ hiện 1 lần trên trang chủ: đã có ở "Chơi ngay" thì không lặp ở "Top tuần", đã có ở 2 mục trên thì không lặp ở "Mới lên sóng"
    const shown = new Set(playNow.length >= 3 ? playNow.map((p) => p.slug) : []);
    const top = topWeek.map((p, i) => ({ p, rank: i + 1 })).filter(({ p }) => !shown.has(p.slug)).slice(0, 4);
    const topIsWeek = topWeek.length > 0;
    // Chưa có ai lên top tuần → mục này thành "Đang hot"; có rồi thì chỉ hiện dự án thật sự có hạng (chỗ trống nhường cho "Mới lên sóng")
    if (!topIsWeek) for (const p of hot) { if (top.length >= 4) break; if (!shown.has(p.slug)) top.push({ p, rank: 0 }); }
    top.forEach(({ p }) => shown.add(p.slug));
    const newest = newestAll.filter((p) => !shown.has(p.slug)).slice(0, 4);
    return render({ active: 'home', canonical: url.origin + L('/'), jsonld: siteJsonLd(url.origin), body: P.home(ctx, { top, topIsWeek, newest, stats, challenge: active[0] || null, playNow }) + onbaiHomeSection(ctx) + FV.forumHomeSection(ctx, forumLatest.posts) });
  }
  if (path === '/forum') {
    const cat = F.FORUM_CATS.includes(url.searchParams.get('cat')) ? url.searchParams.get('cat') : null;
    const sort = ['new', 'top', 'unsolved'].includes(url.searchParams.get('sort')) ? url.searchParams.get('sort') : 'active';
    const q = (url.searchParams.get('q') || '').trim().slice(0, 80);
    const page = Math.max(1, Math.min(100, parseInt(url.searchParams.get('page') || '1', 10) || 1));
    const [{ posts, more }, counts] = await Promise.all([F.listPosts(env, { cat, sort, q, limit: 30, offset: (page - 1) * 30 }), F.catCounts(env)]);
    return render({ title: cat ? `${t('forum.cats.' + cat)} · ${t('forum.title')}` : t('forum.title'), description: t('forum.lead'), active: 'forum', body: FV.forumIndex(ctx, { posts, more, cat, sort, q, counts, page }) });
  }
  if (path === '/forum/new') {
    if (!user) return redirect(loginHref);
    const myProjects = await R.listProjects(env, { userId: user.id, sort: 'new', limit: 50 });
    return render({ title: t('forum.newPost'), active: 'forum', body: FV.forumEditor(ctx, { cat: F.FORUM_CATS.includes(url.searchParams.get('cat')) ? url.searchParams.get('cat') : 'ask', myProjects }) });
  }
  const fe = path.match(/^\/forum\/([a-z0-9-]+)\/edit$/);
  if (fe) {
    if (!user) return redirect(loginHref);
    const post = await F.getPost(env, fe[1]);
    if (!post || (post.userId !== user.id && !user.isAdmin)) return render({ body: P.notFound(ctx) }, 404);
    const proj = post.projectId ? await env.DB.prepare('SELECT slug FROM projects WHERE id = ?').bind(post.projectId).first() : null;
    const myProjects = await R.listProjects(env, { userId: user.id, sort: 'new', limit: 50 });
    return render({ title: t('forum.editTitle'), active: 'forum', body: FV.forumEditor(ctx, { post: { ...post, projectSlug: proj?.slug || '' }, myProjects }) });
  }
  const fp = path.match(/^\/forum\/([a-z0-9-]+)$/);
  if (fp) {
    const post = await F.getPost(env, fp[1]);
    if (post && (post.status === 'live' || user?.isMod || user?.id === post.userId)) {
      const replies = await F.listReplies(env, post.id);
      const voted = await F.myVotes(env, user?.id, [post.id, ...replies.map((r) => r.id)]);
      const project = post.projectId ? await env.DB.prepare("SELECT slug, name FROM projects WHERE id = ? AND status = 'live'").bind(post.projectId).first() : null;
      await F.bumpView(env, post.id);
      return render({
        title: post.title,
        description: plainText(post.body, 160),
        active: 'forum',
        type: 'article',
        jsonld: forumJsonLd(url.origin, L, post, replies),
        body: FV.forumPost(ctx, { post, replies, voted, user, project }),
      });
    }
  }
  if (path === '/top') {
    const period = url.searchParams.get('all') ? 'all' : 'week';
    const list = period === 'all' ? await R.topAll(env, 24) : await R.topWeek(env, 24);
    return render({ title: t('top.title'), active: 'top', description: t('top.lead'), body: P.top(ctx, { list, period }) });
  }
  if (path === '/tuyen-chon') {
    const list = await R.featuredAll(env);
    return render({ title: t('featured.title'), active: 'explore', description: t('featured.lead'), body: P.featuredPage(ctx, { list }) });
  }
  if (path === '/challenges') {
    return render({ title: t('challenge.title'), active: 'challenges', description: t('challenge.lead'), body: P.challenges(ctx, { list: await R.listChallenges(env, lang) }) });
  }
  const cm = path.match(/^\/c\/([a-z0-9-]+)$/);
  if (cm) {
    const c = await R.getChallenge(env, cm[1], lang);
    if (c) {
      const entries = await R.challengeEntries(env, c);
      return render({ title: c.title, description: c.desc.slice(0, 160), active: 'challenges', body: P.challenge(ctx, { c, entries, user }) });
    }
  }
  if (path === '/explore') {
    const cat = CATEGORIES.includes(url.searchParams.get('cat')) ? url.searchParams.get('cat') : 'all';
    const sort = ['new', 'likes'].includes(url.searchParams.get('sort')) ? url.searchParams.get('sort') : 'trending';
    const list = await R.listProjects(env, { sort, category: cat === 'all' ? null : cat, limit: 96 });
    return render({ title: t('explore.title'), active: 'explore', body: P.explore(ctx, { list, cat, sort }) });
  }
  if (path === '/submit') {
    ctx.challenges = await R.activeChallenges(env, lang);
    ctx.submitMode = ['paste', 'link', 'upload', 'github'].includes(url.searchParams.get('mode')) ? url.searchParams.get('mode') : 'paste';
    ctx.preChallenge = url.searchParams.get('challenge');
    return render({ title: t('submit.title'), active: 'submit', body: P.submit(ctx, { user }) });
  }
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
    // Kiểm duyệt viên cũng vào được, nhưng chỉ thấy phần kiểm duyệt
    if (!user?.isMod) return render({ body: P.notFound(ctx) }, 404);
    const reports = (await env.DB.prepare(
      `SELECT r.*, p.slug, p.name, p.status FROM reports r JOIN projects p ON p.id = r.project_id WHERE r.resolved = 0 ORDER BY r.created_at DESC LIMIT 100`
    ).all()).results;
    const projects = (await env.DB.prepare(
      `SELECT p.slug, p.name, p.mode, p.status, p.created_at, u.handle, u.email FROM projects p JOIN users u ON u.id = p.user_id ORDER BY p.created_at DESC LIMIT 100`
    ).all()).results;
    const { stats, review } = await R.adminData(env);
    const challenges = await R.listChallenges(env, lang);
    const forum = await F.forumAdmin(env);
    const metrics = user.isAdmin ? await eventStats(env).catch(() => null) : null;
    const staff = user.isAdmin ? await staffList(env).catch(() => []) : [];
    const owners = String(env.ADMIN_EMAILS || '').toLowerCase().split(/[,\s]+/).filter(Boolean);
    const log = user.isAdmin ? await recentLog(env).catch(() => []) : [];
    const adsCfg = user.isOwner ? await getAds(env, true) : null;
    const forumSeeded = await env.DB.prepare('SELECT COUNT(*) AS n FROM forum_posts').first();
    const seeded = await env.DB.prepare(`SELECT COUNT(*) AS n, SUM(cover_key IS NULL) AS nocover FROM projects WHERE slug IN (${TET_GAMES.map(() => '?').join(',')})`).bind(...TET_GAMES.map((g) => g.slug)).first();
    const hocSeeded = await env.DB.prepare(`SELECT COUNT(*) AS n FROM projects WHERE slug IN (${HOC_GAMES.map(() => '?').join(',')})`).bind(...HOC_GAMES.map((g) => g.slug)).first();
    const vietSeeded = await env.DB.prepare(`SELECT COUNT(*) AS n FROM projects WHERE slug IN (${VIET_GAMES.map(() => '?').join(',')})`).bind(...VIET_GAMES.map((g) => g.slug)).first();
    const ttSeeded = await env.DB.prepare(`SELECT COUNT(*) AS n FROM projects WHERE slug IN (${THETHAO_GAMES.map(() => '?').join(',')})`).bind(...THETHAO_GAMES.map((g) => g.slug)).first();
    const refreshLeft = user.isAdmin ? (await seedRefreshPending(env, user.id).catch(() => ({ rows: [] }))).rows.length : 0;
    return render({ title: t('admin.title'), active: 'admin', body: P.admin(ctx, { viewer: user, refreshLeft, staff, owners, log, adsCfg, metrics, reports, projects, stats, review, challenges, seedLeft: TET_GAMES.length - (seeded?.n || 0), seedNoCover: seeded?.nocover || 0, hocLeft: HOC_GAMES.length - (hocSeeded?.n || 0), vietLeft: VIET_GAMES.length - (vietSeeded?.n || 0), thethaoLeft: THETHAO_GAMES.length - (ttSeeded?.n || 0), forum, forumEmpty: !(forumSeeded?.n) }) });
  }

  // Game ôn bài cho thầy cô: /on-bai, /lop, /lop/<mã>
  const ob = await handleOnBaiPage({ env, url, user, path, lang, t, L, ctx, render, html, loginHref });
  if (ob) return ob;

  let m = path.match(/^\/p\/([a-z0-9-]+)\/edit$/);
  if (m) {
    const p = await R.getProject(env, m[1], { includeHidden: true });
    if (!user) return redirect(loginHref);
    if (p && !p.sample && p.userId === user.id) {
      ctx.challenges = await R.listChallenges(env, lang);
      return render({ title: t('edit.projectTitle'), body: P.editProject(ctx, { p }) });
    }
    return render({ body: P.notFound(ctx) }, 404);
  }
  m = path.match(/^\/p\/([a-z0-9-]+)$/);
  if (m) {
    const p = await R.getProject(env, m[1], { includeHidden: true });
    if (p && (p.status === 'live' || user?.isMod || (user && user.id === p.userId))) {
      const [comments, liked, more, following, remix, challenge] = p.sample
        ? [[], false, R.sampleProjectsOf(p.author.handle).filter((x) => x.slug !== p.slug).slice(0, 3), false, { source: null, count: 0 }, null]
        : await Promise.all([
            R.listComments(env, p.id),
            R.hasLiked(env, user?.id, p.id),
            R.listProjects(env, { userId: p.userId, sort: 'new', limit: 4 }).then((l) => l.filter((x) => x.slug !== p.slug).slice(0, 3)),
            R.isFollowing(env, user?.id, p.userId),
            R.remixInfo(env, p),
            p.challengeId ? R.getChallenge(env, p.challengeId, lang) : null,
          ]);
      // "Chơi thêm": dự án cùng loại chạy trên Làm Chơi, thiếu thì lấy dự án đang hot
      let next = [];
      if (!p.sample && p.status === 'live') {
        const pick = (l) => l.filter((x) => x.hosted && x.slug !== p.slug && !next.some((y) => y.slug === x.slug));
        next = pick(await R.listProjects(env, { category: p.category, sort: 'trending', limit: 12 })).slice(0, 4);
        if (next.length < 4) next = next.concat(pick(await R.listProjects(env, { sort: 'trending', limit: 12 }))).slice(0, 4);
      }
      // Bảng xếp hạng (chỉ game đã từng báo điểm) + link thách đấu ?thach=<mã điểm>
      let board = null, dare = null;
      if (!p.sample && p.status === 'live' && p.hosted) {
        [board, dare] = await Promise.all([
          leaderboard(env, p.id).catch(() => null),
          url.searchParams.get('thach') ? getEntry(env, url.searchParams.get('thach'), p.id) : null,
        ]);
        if (!board) dare = null;
      }
      const dareTitle = dare ? t(board.low ? 'lb.dareLow' : 'lb.dareHigh', { name: dare.name || t('lb.guest') + ' ' + dare.tag, score: scoreText(t, lang, board.unit, dare.value) }) : '';
      return render({
        title: dare ? `${dareTitle} · ${p.name}` : p.name,
        description: dare ? t('lb.dareOgDesc', { game: p.name }) : p.tagline,
        image: url.origin + (p.ogUrl || p.coverUrl || '/og-default.png'),
        canonical: url.origin + L('/p/' + p.slug),
        type: 'article',
        jsonld: p.sample ? null : projectJsonLd(url.origin, L, p),
        body: P.project({ ...ctx, isPinned: !!user && user.pinned_project_id === p.id }, { p, comments, liked, user, more, following, remix, challenge, next, board, dare }),
      });
    }
    // Địa chỉ cũ (dự án đã đổi địa chỉ) → chuyển sang địa chỉ mới
    if (!p) { const to = await redirectTarget(env, m[1]); if (to) return Response.redirect(url.origin + L('/p/' + to), 301); }
  }
  m = path.match(/^\/u\/([a-z0-9._-]+)$/i);
  if (m) {
    const u = await R.getUserByHandle(env, m[1]);
    if (u) {
      const projects = u.sample ? R.sampleProjectsOf(u.handle) : await R.listProjects(env, { userId: u.id, sort: 'new', limit: 96 });
      const isMe = !!user && user.id === u.id;
      const following = await R.isFollowing(env, user?.id, u.id);
      return render({ title: u.name, description: u.bio, active: isMe ? 'me' : '', body: P.profile(ctx, { u, projects, isMe, following, isAdmin: isMe && !!user?.isMod }) });
    }
  }
  return render({ title: t('common.notFoundTitle'), body: P.notFound(ctx) }, 404);
}

export default {
  // Hằng ngày: xóa sự kiện đo lường cũ hơn 90 ngày
  async scheduled(event, env, ctx) {
    ctx.waitUntil(pruneEvents(env).catch(() => {}));
    ctx.waitUntil(R.prunePlaysSeen(env).catch(() => {}));
    ctx.waitUntil(pruneBig(env).catch(() => {}));
    ctx.waitUntil(pruneRooms(env).catch(() => {}));
    ctx.waitUntil(pruneScores(env).catch(() => {}));
  },

  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const host = url.hostname;
    const appDomain = env.APP_DOMAIN || 'lamchoi.app';
    const siteUrl = env.SITE_URL || 'https://lamchoi.com';

    // 1) Dự án người dùng: <slug>.lamchoi.app
    // ads.txt (mạng quảng cáo yêu cầu đặt ở tên miền gốc) — chỉ có nội dung khi Chủ sở hữu đã điền
    if (url.pathname === '/ads.txt' && (host === appDomain || host === new URL(siteUrl).hostname)) return adsTxt(await getAds(env));
    if (host === appDomain || host === 'www.' + appDomain) return redirect(siteUrl, 301);
    if (host === 'ads.' + appDomain) return adSlotPage(env, request);
    if (host.endsWith('.' + appDomain)) {
      const slug = host.slice(0, -(appDomain.length + 1));
      // Phòng chơi online cho game (Bắn Ánh Sáng): POST /api/room trên chính tên miền của game
      if (url.pathname === '/api/room' && request.method === 'POST') return playRoom(request, env, slug);
      // Bảng xếp hạng tuần cho game: GET/POST /api/scores
      if (url.pathname === '/api/scores') return scores(request, env, slug, url);
      // Game Tết: đếm lượt mở thiệp, lượt chơi, lượt gửi
      if (url.pathname === '/api/tet' && request.method === 'POST') return tetEvent(request, env, ctx, slug);
      return serveSite(request, env, slug);
    }

    // 2) www.lamchoi.com → lamchoi.com
    if (host.startsWith('www.')) return redirect(url.href.replace('://www.', '://'), 301);

    // 3) File tĩnh (CSS, JS, ảnh, demo)
    if (/\.(css|js|svg|png|jpg|webp|ico|txt|webmanifest|html)$/.test(url.pathname)) {
      const res = await env.ASSETS.fetch(request);
      if (res.status !== 404) {
        // Có ?v= thì lưu lâu (đổi phiên bản là tải mới), không có thì lưu 1 giờ
        const out = new Response(res.body, res);
        out.headers.set('cache-control', url.pathname === '/sw.js' ? 'no-cache' : url.searchParams.has('v') ? 'public, max-age=31536000, immutable' : 'public, max-age=3600');
        if (url.pathname === '/sw.js') out.headers.set('service-worker-allowed', '/');
        return out;
      }
    }

    // 4) Ảnh bìa dự án + ảnh chia sẻ Facebook/Zalo
    const m = url.pathname.match(/^\/(cover|og|media)\/([a-f0-9]+)(\.png)?$/);
    if (m) {
      return edgeCached(request, 86400, async () => {
        const obj = await env.SITES.get(m[1] === 'og' ? `og/${m[2]}.png` : m[1] === 'media' ? `m/${m[2]}` : `c/${m[2]}`);
        if (!obj) return new Response('Not found', { status: 404 });
        const h = new Headers();
        obj.writeHttpMetadata(h);
        h.set('cache-control', 'public, max-age=86400');
        h.set('x-content-type-options', 'nosniff');
        // Ảnh người dùng tải lên: cấm chạy bất kỳ mã nào nếu lỡ không phải ảnh thật
        h.set('content-security-policy', "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox");
        return new Response(obj.body, { headers: h });
      });
    }

    // 4b) SEO: sitemap + robots
    if (url.pathname === '/sitemap.xml') return sitemap(env, url.origin);
    if (url.pathname === '/robots.txt') {
      return new Response(`User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /admin\nDisallow: /settings\nDisallow: /auth/\nDisallow: /download/\n\nSitemap: ${url.origin}/sitemap.xml\n`, {
        headers: { 'content-type': 'text/plain; charset=utf-8' },
      });
    }

    // 5) Đăng nhập
    if (url.pathname === '/auth/google') return startGoogle(request, env);
    if (url.pathname === '/auth/google/callback') return finishGoogle(request, env, ctx);
    if (url.pathname === '/auth/logout') return logout(request, env);
    if (url.pathname === '/auth/dev' && env.DEV_LOGIN === '1') {
      // Chỉ dùng khi chạy thử trên máy (scripts/dev.mjs). Trên Cloudflare không có biến DEV_LOGIN.
      const name = url.searchParams.get('name') || 'Người Thử';
      const u = await upsertUser(env, { sub: 'dev-' + name, email: name.replace(/\s/g, '').toLowerCase() + '@dev.local', name, picture: null });
      return createSession(env, u.id, url.searchParams.get('next') || '/');
    }

    const user = await currentUser(request, env);

    // 5b) Tải mã nguồn (.zip) — theo điều khoản tác giả chọn
    const dl = url.pathname.match(/^\/download\/([a-z0-9-]+)\.zip$/);
    if (dl) {
      const p = await env.DB.prepare("SELECT * FROM projects WHERE slug = ? AND mode = 'hosted'").bind(dl[1]).first();
      const allowed = p && (['personal', 'remix', 'commercial'].includes(p.license) || (user && user.id === p.user_id)) && (p.status === 'live' || (user && user.id === p.user_id));
      if (!allowed) return new Response('Not allowed', { status: 403 });
      // Game rất lớn (quản trị viên tải lên) không đóng gói lại được trong một lần chạy Worker
      if ((p.size_bytes || 0) > 60 * 1024 * 1024) return new Response('Dự án quá lớn để tải mã nguồn. / Project too large to download.', { status: 413, headers: { 'content-type': 'text/plain; charset=utf-8' } });
      const zip = createZip(await readSiteFiles(env.SITES, p.files_slug || p.slug, p.files_ver));
      return new Response(zip, {
        headers: { 'content-type': 'application/zip', 'content-disposition': `attachment; filename="${p.slug}.zip"`, 'cache-control': 'no-store' },
      });
    }

    // 6) API
    if (url.pathname.startsWith('/api/')) {
      if (url.pathname === '/api/e') {
        if (request.method !== 'POST' || !sameOrigin(request)) return new Response(null, { status: 204 });
        return handleClientEvent(request, env, user, ctx);
      }
      if (url.pathname.startsWith('/api/on-bai/')) return handleOnBaiApi(request, env, user, url.pathname);
      if (/^\/api\/(forum\/|admin\/forum|admin\/seed-forum)/.test(url.pathname)) {
        if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
        if (request.headers.get('origin') && request.headers.get('origin') !== url.origin) return new Response('Forbidden', { status: 403 });
        const r = await handleForumApi(request, env, user, url.pathname);
        if (r) return r;
      }
      return handleApi(request, env, user, url.pathname, ctx);
    }

    // 7) Gợi ý tiếng Anh cho khách nước ngoài lần đầu vào trang chủ
    if (url.pathname === '/' && !request.headers.get('cookie')?.includes('lc_lang=')) {
      const al = (request.headers.get('accept-language') || '').toLowerCase();
      if (al && !al.startsWith('vi') && al.startsWith('en')) return redirect(href('en', '/'));
    }
    return page(request, env, url, user);
  },
};

/* ---------- SEO ---------- */
function xmlEsc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
}

async function sitemap(env, origin) {
  const d = await R.sitemapData(env);
  const urls = [];
  const add = (path, lastmod) => {
    for (const l of ['vi', 'en']) {
      urls.push(`<url><loc>${xmlEsc(origin + href(l, path))}</loc>${lastmod ? `<lastmod>${new Date(lastmod).toISOString().slice(0, 10)}</lastmod>` : ''}<xhtml:link rel="alternate" hreflang="vi" href="${xmlEsc(origin + href('vi', path))}"/><xhtml:link rel="alternate" hreflang="en" href="${xmlEsc(origin + href('en', path))}"/></url>`);
    }
  };
  ['/', '/explore', '/tuyen-chon', '/top', '/challenges', '/guide', '/submit', '/terms', '/on-bai', '/lop'].forEach((p) => add(p));
  d.projects.forEach((p) => add('/p/' + p.slug, p.updated_at));
  d.users.forEach((u) => add('/u/' + u.handle));
  d.challenges.forEach((c) => add('/c/' + c.slug, c.created_at));
  add('/forum');
  (await F.forumSitemap(env)).forEach((f) => add('/forum/' + f.slug, f.updated_at));
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${urls.join('')}</urlset>`,
    { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } }
  );
}

function siteJsonLd(origin) {
  return { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Làm Chơi', url: origin, inLanguage: ['vi', 'en'] };
}

function projectJsonLd(origin, L, p) {
  return {
    '@context': 'https://schema.org',
    '@type': p.category === 'game' ? 'VideoGame' : 'SoftwareApplication',
    name: p.name,
    description: p.tagline || p.description.slice(0, 200),
    url: origin + L('/p/' + p.slug),
    applicationCategory: p.category === 'game' ? 'GameApplication' : 'WebApplication',
    operatingSystem: 'Web',
    image: origin + (p.ogUrl || p.coverUrl || '/og-default.png'),
    dateCreated: new Date(p.createdAt).toISOString(),
    dateModified: new Date(p.updatedAt).toISOString(),
    author: { '@type': 'Person', name: p.author.name, url: origin + L('/u/' + p.author.handle) },
    offers: { '@type': 'Offer', price: 0, priceCurrency: 'VND' },
    interactionStatistic: [
      { '@type': 'InteractionCounter', interactionType: 'https://schema.org/LikeAction', userInteractionCount: p.likes },
      { '@type': 'InteractionCounter', interactionType: 'https://schema.org/PlayAction', userInteractionCount: p.plays },
    ],
  };
}

function forumJsonLd(origin, L, p, replies) {
  const person = (a) => ({ '@type': 'Person', name: a.name, url: origin + L('/u/' + a.handle) });
  const answer = (r) => ({ '@type': 'Answer', text: plainText(r.body, 500), upvoteCount: r.votes, dateCreated: new Date(r.createdAt).toISOString(), author: person(r.author), url: origin + L('/forum/' + p.slug) + '#r-' + r.id });
  if (p.category === 'ask') {
    const accepted = replies.find((r) => r.id === p.solvedReplyId);
    return {
      '@context': 'https://schema.org',
      '@type': 'QAPage',
      mainEntity: {
        '@type': 'Question', name: p.title, text: plainText(p.body, 500), answerCount: replies.length, upvoteCount: p.votes,
        dateCreated: new Date(p.createdAt).toISOString(), author: person(p.author),
        ...(accepted ? { acceptedAnswer: answer(accepted) } : {}),
        ...(replies.length ? { suggestedAnswer: replies.filter((r) => r !== accepted).slice(0, 5).map(answer) } : {}),
      },
    };
  }
  return {
    '@context': 'https://schema.org', '@type': 'DiscussionForumPosting', headline: p.title, text: plainText(p.body, 500),
    url: origin + L('/forum/' + p.slug), datePublished: new Date(p.createdAt).toISOString(), dateModified: new Date(p.updatedAt).toISOString(),
    author: person(p.author),
    interactionStatistic: { '@type': 'InteractionCounter', interactionType: 'https://schema.org/CommentAction', userInteractionCount: p.replies },
  };
}
