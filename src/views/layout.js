import { esc, icons } from './util.js';
import { href, LANGS } from '../i18n/index.js';

export function layout({ lang, t, path, title, description, body, active = '' }) {
  const pageTitle = title ? `${title} · Làm Chơi` : t('meta.title');
  const desc = description || t('meta.description');
  const other = lang === 'vi' ? 'en' : 'vi';
  const L = (p) => href(lang, p);
  const nav = (key, p) =>
    `<a href="${L(p)}" class="nav-link${active === key ? ' is-active' : ''}">${t('nav.' + key)}</a>`;

  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(pageTitle)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:title" content="${esc(pageTitle)}">
<meta property="og:description" content="${esc(desc)}">
<meta name="theme-color" content="#0b0a14">
${Object.keys(LANGS)
  .map((l) => `<link rel="alternate" hreflang="${l}" href="${href(l, path)}">`)
  .join('\n')}
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/styles.css?v=1">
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
      <a href="${L('/')}#how" class="nav-link">${t('nav.how')}</a>
    </nav>
    <div class="header-actions">
      <div class="lang-switch" role="group" aria-label="${t('nav.language')}">
        <a href="${href('vi', path)}" class="${lang === 'vi' ? 'on' : ''}" hreflang="vi" data-lang="vi">VI</a>
        <a href="${href('en', path)}" class="${lang === 'en' ? 'on' : ''}" hreflang="en" data-lang="en">EN</a>
      </div>
      <button class="btn btn-ghost btn-sm" data-soon>${t('nav.login')}</button>
      <a href="${L('/submit')}" class="btn btn-primary btn-sm">${icons.spark}<span>${t('nav.submit')}</span></a>
    </div>
  </div>
</header>
<div class="demo-banner">${t('common.demoBanner')}</div>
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
      <a href="${L('/submit')}">${t('nav.submit')}</a>
    </div>
    <div>
      <h4>${t('footer.legal')}</h4>
      <a href="${L('/terms')}">${t('footer.terms')}</a>
      <a href="${L('/terms')}#privacy">${t('footer.privacy')}</a>
      <a href="${L('/terms')}#report">${t('footer.report')}</a>
    </div>
  </div>
  <div class="wrap footer-bottom muted">
    <span>© 2026 Làm Chơi</span>
    <span>${t('footer.madeIn')}</span>
    <a href="${href(other, path)}">${other === 'en' ? 'English' : 'Tiếng Việt'}</a>
  </div>
</footer>
<nav class="tabbar" aria-label="mobile">
  <a href="${L('/')}" class="${active === 'home' ? 'on' : ''}"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/></svg><span>${t('nav.home')}</span></a>
  <a href="${L('/explore')}" class="${active === 'explore' ? 'on' : ''}">${icons.search}<span>${t('nav.explore')}</span></a>
  <a href="${L('/submit')}" class="tab-post ${active === 'submit' ? 'on' : ''}"><b>${icons.spark}</b><span>${t('nav.post')}</span></a>
  <a href="${L('/u/bac.lamchoi')}" class="${active === 'me' ? 'on' : ''}"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg><span>${t('nav.me')}</span></a>
  <a href="${href(other, path)}" class="tab-lang" data-lang="${other}"><b class="mono">${other.toUpperCase()}</b><span>${t('nav.language')}</span></a>
</nav>
<div class="toast" id="toast" role="status" aria-live="polite"></div>
<script>window.LC={lang:${JSON.stringify(lang)},soon:${JSON.stringify(t('common.soon'))},copied:${JSON.stringify(t('project.copied'))}};</script>
<script src="/app.js?v=1" defer></script>
</body>
</html>`;
}
