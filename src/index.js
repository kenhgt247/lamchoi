// Làm Chơi — Cloudflare Worker.
// File tĩnh (CSS, JS, ảnh, demo) nằm trong /public và được Cloudflare phục vụ trực tiếp.
// Các trang còn lại do Worker này dựng ra theo ngôn ngữ.
import { splitLang, makeT, href, DEFAULT_LANG } from './i18n/index.js';
import { layout } from './views/layout.js';
import * as P from './views/pages.js';
import { getProject, getUser } from './data/sample.js';

function html(body, status = 200) {
  return new Response(body, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'strict-origin-when-cross-origin',
      'cache-control': 'public, max-age=60',
    },
  });
}

export function route(url) {
  const { lang, path } = splitLang(url.pathname.replace(/\/+$/, '') || '/');
  const t = makeT(lang);
  const ctx = { lang, t };
  const page = (o) => html(layout({ lang, t, path, ...o }));

  if (path === '/') return page({ active: 'home', body: P.home(ctx) });
  if (path === '/explore') return page({ title: t('explore.title'), active: 'explore', body: P.explore(ctx, url.searchParams) });
  if (path === '/submit') return page({ title: t('submit.title'), active: 'submit', body: P.submit(ctx) });
  if (path === '/terms') return page({ title: t('terms.title'), body: P.terms(ctx) });

  let m = path.match(/^\/p\/([a-z0-9-]+)$/);
  if (m) {
    const p = getProject(m[1]);
    if (p) return page({ title: p.name, description: p.tagline, body: P.project(ctx, p) });
  }
  m = path.match(/^\/u\/([a-z0-9._-]+)$/i);
  if (m) {
    const u = getUser(m[1]);
    if (u) return page({ title: u.name, description: u.bio, body: P.profile(ctx, u) });
  }
  return html(layout({ lang, t, path, title: t('common.notFoundTitle'), body: P.notFound(ctx) }), 404);
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    // Gợi ý ngôn ngữ lần đầu: khách nước ngoài vào trang chủ thì chuyển sang /en
    if (url.pathname === '/' && !request.headers.get('cookie')?.includes('lc_lang=')) {
      const al = (request.headers.get('accept-language') || '').toLowerCase();
      if (al && !al.startsWith('vi') && al.startsWith('en')) {
        return Response.redirect(new URL(href('en', '/'), url), 302);
      }
    }
    return route(url);
  },
};

export { DEFAULT_LANG };
