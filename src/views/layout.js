import { esc, icons, avatar, timeAgo } from './util.js';
import { href, LANGS } from '../i18n/index.js';

// Đổi số này mỗi khi sửa styles.css / app.js / md.js để trình duyệt tải bản mới
export const ASSET_V = 25;

export function layout({ lang, t, path, title, description, body, active = '', user = null, notifs = [], showSampleBanner = false, image = null, canonical = null, type = 'website', jsonld = null, origin = 'https://lamchoi.com', beacon = '' }) {
  const pageTitle = title ? `${title} · Làm Chơi` : t('meta.title');
  const desc = description || t('meta.description');
  const other = lang === 'vi' ? 'en' : 'vi';
  const L = (p) => href(lang, p);
  const nav = (key, p) => `<a href="${L(p)}" class="nav-link${active === key ? ' is-active' : ''}">${t('nav.' + key)}</a>`;
  const unread = notifs.filter((n) => n.unread).length;
  const loginHref = `/auth/google?next=${encodeURIComponent(L(path))}`;

  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(pageTitle)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:title" content="${esc(pageTitle)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:site_name" content="Làm Chơi">
<meta property="og:type" content="${type}">
<meta property="og:locale" content="${lang === 'en' ? 'en_US' : 'vi_VN'}">
<meta property="og:url" content="${esc(canonical || origin + href(lang, path))}"><link rel="canonical" href="${esc(canonical || origin + href(lang, path))}">
<meta property="og:image" content="${esc(image || 'https://lamchoi.com/og-default.png')}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0b0a14">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
<link rel="icon" type="image/png" sizes="32x32" href="/icons/favicon-32.png">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Làm Chơi">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="application-name" content="Làm Chơi">
${Object.keys(LANGS).map((l) => `<link rel="alternate" hreflang="${l}" href="${origin}${href(l, path)}">`).join('\n')}
<link rel="alternate" hreflang="x-default" href="${origin}${href('vi', path)}">
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, '\\u003c')}</script>` : ''}
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet" media="print" onload="this.media='all'">
<link rel="stylesheet" href="/styles.css?v=${ASSET_V}">
</head>
<body>
<div class="aurora" aria-hidden="true"><i></i><i></i><i></i></div>
<header class="site-header">
  <div class="wrap header-inner">
    <a href="${L('/')}" class="logo" aria-label="Làm Chơi">
      <span class="logo-mark">${icons.spark}</span>
      <span class="logo-text">Làm<b>Chơi</b></span>
    </a>
    <nav class="nav" aria-label="main">
      ${nav('explore', '/explore')}
      ${nav('forum', '/forum')}
      ${nav('top', '/top')}
      ${nav('challenges', '/challenges')}
      <a href="${L('/on-bai')}" class="nav-link${active === 'onbai' ? ' is-active' : ''}">${t('onbai.nav')}</a>
      ${nav('guide', '/guide')}
      ${user?.isMod ? nav('admin', '/admin') : ''}
    </nav>
    <div class="header-actions">
      <div class="lang-switch" role="group" aria-label="${t('nav.language')}">
        <a href="${href('vi', path)}" class="${lang === 'vi' ? 'on' : ''}" hreflang="vi" data-lang="vi">VI</a>
        <a href="${href('en', path)}" class="${lang === 'en' ? 'on' : ''}" hreflang="en" data-lang="en">EN</a>
      </div>
      ${
        user
          ? `<div class="notif">
        <button class="icon-btn bell" id="bell" aria-label="${t('notif.title')}" aria-expanded="false" aria-controls="notif-panel">${icons.bell}${unread ? `<span class="bell-badge" id="bell-badge">${unread > 9 ? '9+' : unread}</span>` : ''}</button>
        <div class="notif-panel" id="notif-panel" hidden>
          <div class="notif-head"><b>${t('notif.title')}</b>${unread ? `<button class="link-btn" id="notif-read">${t('notif.markRead')}</button>` : ''}</div>
          <ul class="notif-list">${notifs.length ? notifs.map((n) => notifItem(n, t, L)).join('') : `<li class="notif-empty muted">${t('notif.empty')}</li>`}</ul>
        </div>
      </div>
      <a href="${L('/u/' + user.handle)}" class="me-link" title="${esc(user.name)}">${avatar({ name: user.name, hue: user.hue, avatar: user.avatar_url }, 'sm')}</a>`
          : `<a class="btn btn-ghost btn-sm header-login" href="${esc(loginHref)}">${t('nav.login')}</a>`
      }
      <a href="${L('/submit')}" class="btn btn-primary btn-sm header-submit">${icons.spark}<span>${t('nav.submit')}</span></a>
    </div>
  </div>
</header>
${showSampleBanner ? `<div class="demo-banner">${t('common.demoBanner')}</div>` : ''}
<main>
${body}
</main>
<footer class="site-footer">
  <div class="wrap footer-grid">
    <div>
      <a href="${L('/')}" class="logo"><span class="logo-mark">${icons.spark}</span><span class="logo-text">Làm<b>Chơi</b></span></a>
      <p class="muted">${t('footer.tagline')}</p>
    </div>
    <div>
      <h4>${t('footer.product')}</h4>
      <a href="${L('/explore')}">${t('nav.explore')}</a>
      <a href="${L('/tuyen-chon')}">⭐ ${t('featured.title')}</a>
      <a href="${L('/submit')}">${t('nav.submit')}</a>
      <a href="${L('/guide')}">${t('nav.guide')}</a>
      <a href="${L('/on-bai')}">🍎 ${t('onbai.nav')}</a>
      <a href="${L('/forum')}">${t('nav.forum')}</a>
      <a href="${L('/top')}">${t('nav.top')}</a>
      ${user?.isMod ? `<a href="${L('/admin')}">⚙ ${t('nav.admin')}</a>` : ''}
      ${user ? `<a href="/auth/logout">${t('nav.logout')}</a>` : ''}
      <a href="#" data-install hidden>📲 ${t('pwa.footer')}</a>
    </div>
    <div>
      <h4>${t('footer.legal')}</h4>
      <a href="${L('/terms')}">${t('footer.terms')}</a>
      <a href="${L('/terms')}#privacy">${t('footer.privacy')}</a>
      <a href="${L('/terms')}#report">${t('footer.report')}</a>
    </div>
  </div>
  <div class="wrap footer-bottom muted">
    <span>© 2026 Làm Chơi. ${t('footer.rights')}</span>
    <span class="footer-lang" role="group" aria-label="${lang === 'en' ? 'Language' : 'Ngôn ngữ'}"><a href="${href('vi', path)}" data-lang="vi" lang="vi" title="Tiếng Việt" class="${lang === 'vi' ? 'on' : ''}">VI</a><a href="${href('en', path)}" data-lang="en" lang="en" title="English" class="${lang === 'en' ? 'on' : ''}">EN</a></span>
  </div>
</footer>
<nav class="tabbar" aria-label="mobile">
  <a href="${L('/')}" class="${active === 'home' ? 'on' : ''}"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/></svg><span>${t('nav.home')}</span></a>
  <a href="${L('/explore')}" class="${active === 'explore' ? 'on' : ''}">${icons.search}<span>${t('nav.explore')}</span></a>
  <a href="${L('/submit')}" class="tab-post ${active === 'submit' ? 'on' : ''}"><b>${icons.spark}</b><span>${t('nav.post')}</span></a>
  <a href="${L('/forum')}" class="${active === 'forum' ? 'on' : ''}"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 11h7M8.5 14h4"/></svg><span>${t('nav.forum')}</span></a>
  <a href="${L('/me')}" class="${active === 'me' ? 'on' : ''}"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg><span>${t('nav.me')}</span></a>
</nav>
<div class="toast" id="toast" role="status" aria-live="polite"></div>
<div class="install-bar" id="install-bar" hidden>
  <img src="/icons/icon-192.png" alt="" width="40" height="40">
  <div class="install-text"><b>${t('pwa.title')}</b><span>${t('pwa.text')}</span></div>
  <button type="button" class="btn btn-primary btn-sm" data-install>${t('pwa.install')}</button>
  <button type="button" class="install-close" aria-label="${t('common.close')}">✕</button>
</div>
<dialog class="modal ios-install" id="ios-install">
  <form method="dialog">
    <img src="/icons/icon-192.png" alt="" width="64" height="64">
    <h3>${t('pwa.iosTitle')}</h3>
    <ol>${t('pwa.iosSteps').map((s) => `<li>${s}</li>`).join('')}</ol>
    <div class="modal-foot"><button class="btn btn-primary" value="ok">${t('pwa.gotIt')}</button></div>
  </form>
</dialog>
<script>window.LC=${JSON.stringify({ v: ASSET_V, lang, loggedIn: !!user, admin: !!user?.isAdmin, login: loginHref, soon: t('common.soon'), copied: t('project.copied'), errors: t('errors'), msg: t('msg'), og: { by: t('edit.ogBy'), run: t('edit.ogRun'), visit: t('edit.ogVisit') }, saved: t('edit.saved'), cd: { d: t('challenge.d'), h: t('challenge.h'), m: t('challenge.m') }, remixDone: t('remix.done'), cover: { pasted: t('submit.coverPasted'), bad: t('submit.coverBad') }, paste: t('paste'), pwa: { installed: t('pwa.installed') }, roleGranted: t('admin.roleGranted'), slug: t('slug'), adsSaved: t('ads.saved'), pin: { pin: t('project.pin'), unpin: t('project.unpin'), pinned: t('project.pinned'), unpinned: t('project.unpinned') }, forumDel: t('forum.deleteConfirm'), lb: t('lb') }).replace(/</g, '\\u003c')};</script>
<script src="/app.js?v=${ASSET_V}" defer></script>
${beacon && /^[a-f0-9]{16,64}$/i.test(beacon) ? `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token":"${beacon}"}'></script>` : ''}
</body>
</html>`;
}

function notifItem(n, t, L) {
  const vars = {
    name: esc(n.actor?.name || n.data?.name || (n.type === 'beaten' ? t('lb.guest') : '')),
    project: esc(n.project?.name || ''),
    text: esc(n.data?.text || ''),
  };
  const pic = n.actor ? avatar(n.actor, 'sm') : `<span class="avatar sm notif-star">★</span>`;
  if (n.type.startsWith('forum')) {
    vars.project = esc(n.data?.title || '');
  }
  const link = n.type.startsWith('forum') && n.data?.slug
    ? L('/forum/' + n.data.slug) + (n.data.reply ? '#r-' + n.data.reply : '')
    : n.type === 'follow' && n.actor ? L('/u/' + n.actor.handle) : n.project ? L('/p/' + n.project.slug) + (n.type === 'comment' ? '#comments' : '') : '#';
  return `<li class="${n.unread ? 'unread' : ''}"><a href="${link}" class="notif-a">${pic}<div><p>${t('notif.' + n.type + 'One', vars)}</p><small class="muted">${timeAgo(n.at, t)}</small></div></a></li>`;
}
