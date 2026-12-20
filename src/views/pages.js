import { esc, fmt, ago, cover, avatar, icons, timeAgo, scoreText } from './util.js';
import { href } from '../i18n/index.js';
import { renderMarkdown } from '../lib/markdown.js';
import { AI_TOOLS, CATEGORIES, LICENSES } from '../data/sample.js';

/* ---------- Thẻ dự án dùng chung ---------- */
/** Khung quảng cáo: chỗ cố định (không làm nhảy trang), ghi rõ "Quảng cáo", mã chạy trong khung riêng ở ads.lamchoi.app */
export function adBox(ctx, slot, cls = '') {
  if (!ctx.ads || !ctx.ads[slot]) return '';
  return `<aside class="ad-box ad-${slot} ${cls}" aria-label="${esc(ctx.t('ads.label'))}">
    <span class="ad-label">${ctx.t('ads.label')}</span>
    <iframe src="${ctx.adBase}slot/${slot}" loading="lazy" title="${esc(ctx.t('ads.label'))}" scrolling="no" referrerpolicy="strict-origin-when-cross-origin"
      sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"></iframe>
  </aside>`;
}

export function card(p, { lang, t }, rank = 0) {
  const u = p.author;
  const L = (x) => href(lang, x);
  return `<article class="card" data-cat="${p.category}" data-name="${esc((p.name + ' ' + p.tagline).toLowerCase())}">
  <a href="${L('/p/' + p.slug)}" class="card-link" aria-label="${esc(p.name)}"></a>
  <div class="card-media">
    ${cover(p)}
    ${p.sample ? `<span class="chip chip-sample">${t('card.sample')}</span>` : ''}
    ${p.featured && !rank ? `<span class="chip chip-featured">⭐ ${t('featured.badge')}</span>` : ''}
    ${rank ? `<span class="rank rank-${Math.min(rank, 4)}">${rank <= 3 ? ['🥇', '🥈', '🥉'][rank - 1] : '#' + rank}</span>` : ''}
    <span class="chip chip-float ${p.hosted ? 'chip-live' : ''}">${p.hosted ? '<i class="dot"></i>' + t('card.runsHere') : icons.external + t('card.external')}</span>
    <span class="card-play">${icons.play}</span>
  </div>
  <div class="card-body">
    <h3 class="card-title">${esc(p.name)}</h3>
    <p class="card-tag">${esc(p.tagline)}</p>
    <div class="card-meta">
      <a href="${L('/u/' + u.handle)}" class="by">${avatar(u, 'xs')}<span>${esc(u.name)}</span></a>
      <span class="nums"><span>${icons.play}${fmt(p.plays, lang)}</span><span>${icons.heart}${fmt(p.likes, lang)}</span></span>
    </div>
    <div class="tools">${p.tools.map((x) => `<span class="tool">${esc(x)}</span>`).join('')}</div>
  </div>
</article>`;
}

/* ---------- Trang chủ ---------- */
export function home(ctx, { top = [], topIsWeek = false, newest, stats: s, challenge = null, playNow = [] }) {
  const { lang, t } = ctx;
  const L = (x) => href(lang, x);
  const prompts = t('home.prompts');

  return `
<section class="hero wrap">
  <div class="hero-copy">
    <span class="badge">${icons.spark}${t('home.badge')}</span>
    <h1 class="hero-title">
      <span>${t('home.titleA')}</span>
      <span class="grad">${t('home.titleB')}</span>
      <span>${t('home.titleC')}</span>
    </h1>
    <p class="lead">${t('home.subtitle')}</p>
    <div class="hero-cta">
      <a href="${L('/submit')}" class="btn btn-primary btn-lg">${icons.spark}<span class="lg-only">${t('home.ctaSubmit')}</span><span class="sm-only">${t('nav.submit')}</span></a>
      <a href="${L('/explore')}" class="btn btn-ghost btn-lg"><span class="lg-only">${t('home.ctaExplore')}</span><span class="sm-only">${t('nav.explore')}</span> →</a>
    </div>
    ${s.projects >= 50 ? `<dl class="stats">
      <div><dt>${fmt(s.projects, lang)}</dt><dd>${t('home.statProjects')}</dd></div>
      <div><dt>${fmt(s.makers, lang)}</dt><dd>${t('home.statMakers')}</dd></div>
      <div><dt>${fmt(s.plays, lang)}</dt><dd>${t('home.statPlays')}</dd></div>
    </dl>` : ''}
  </div>

  <div class="hero-demo" aria-hidden="true">
    <div class="prompt-box glass">
      <div class="prompt-head"><span class="dots"><i></i><i></i><i></i></span><span class="mono muted">vibe.prompt</span></div>
      <div class="prompt-line"><span class="prompt-label">${t('home.promptLabel')} ›</span> <span id="typed" class="typed"></span><span class="caret"></span></div>
      <div class="prompt-code mono" id="code-rain"></div>
      <div class="prompt-status"><span class="spinner"></span><span id="prompt-status" data-busy="${esc(t('home.promptStatus'))}" data-done="${esc(t('home.promptDone'))}">${t('home.promptStatus')}</span></div>
    </div>
    <div class="live-card glass" id="live-card">
      <div class="live-url mono"><i class="dot"></i><span id="live-url">lamchoi.app/…</span></div>
      <div class="live-preview"><span id="live-glyph">✦</span></div>
    </div>
    <script type="application/json" id="prompts-data">${JSON.stringify(prompts).replace(/</g, '\\u003c')}</script>
  </div>
</section>

${playNow.length >= 3 ? `<section class="wrap play-now" aria-labelledby="play-now-h">
  <div class="section-head"><h2 id="play-now-h">🎮 ${t('home.playNow')} <small class="muted">${t('home.playNowHint')}</small></h2><a class="see-all" href="${L(playNow.some((p) => p.featured) ? '/tuyen-chon' : '/explore')}">${playNow.some((p) => p.featured) ? '⭐ ' + t('featured.all') : t('home.seeAll')} →</a></div>
  <div class="strip">${playNow.map((p) => `<a class="play-tile${p.featured ? ' is-featured' : ''}" href="${L('/p/' + p.slug)}${p.hosted ? '#play' : ''}">
    <span class="play-tile-media">${cover(p)}${p.featured ? `<span class="chip chip-featured">⭐ ${t('featured.badge')}</span>` : ''}<span class="play-tile-btn">${icons.play}<span>${t('home.play')}</span></span></span>
    <b>${esc(p.name)}</b></a>`).join('')}</div>
</section>` : ''}

${challenge ? `<section class="wrap section">${challengeBanner(ctx, challenge)}</section>` : ''}

<section class="wrap section">
  <div class="section-head"><h2>${t('home.categories')}</h2></div>
  <div class="cat-row">
    ${CATEGORIES.map((c) => `<a class="cat-pill" href="${L('/explore')}?cat=${c}">${t('categories.' + c)}</a>`).join('')}
  </div>
</section>

${top.length ? `<section class="wrap section">
  <div class="section-head"><h2>${topIsWeek ? '🔥 ' + t('top.weekTitle') : t('home.trending')}</h2><a href="${L(topIsWeek ? '/top' : '/explore')}" class="see-all">${t('home.seeAll')} →</a></div>
  <div class="grid">${top.map(({ p, rank }) => card(p, ctx, rank)).join('')}</div>
</section>` : ''}

${newest.length ? `<section class="wrap section">
  <div class="section-head"><h2>${t('home.newest')}</h2><a href="${L('/explore')}?sort=new" class="see-all">${t('home.seeAll')} →</a></div>
  <div class="grid">${newest.map((p) => card(p, ctx)).join('')}</div>
</section>` : ''}

<section class="wrap section" id="how">
  <div class="section-head center"><h2>${t('home.howTitle')}</h2></div>
  <div class="steps">
    ${[1, 2, 3]
      .map(
        (i) => `<div class="step glass"><span class="step-n mono">0${i}</span><h3>${t(`home.how${i}Title`)}</h3><p>${t(`home.how${i}Text`)}</p></div>`
      )
      .join('')}
  </div>
</section>

<section class="wrap section">
  <div class="cta-band">
    <div><h2>${t('home.ctaBandTitle')}</h2><p>${t('home.ctaBandText')}</p></div>
    <a href="${L('/submit')}" class="btn btn-light btn-lg">${icons.spark}<span>${t('home.ctaSubmit')}</span></a>
  </div>
</section>`;
}

/* ---------- Khám phá ---------- */
export function explore(ctx, { list, cat, sort }) {
  const { t } = ctx;
  return `
<section class="wrap page-head">
  <h1>${t('explore.title')}</h1>
  <p class="lead">${t('explore.subtitle')}</p>
  <div class="toolbar">
    <label class="search">${icons.search}<input id="q" type="search" placeholder="${esc(t('explore.searchPlaceholder'))}"></label>
    <div class="seg" role="tablist">
      ${['trending', 'new', 'likes']
        .map((s) => `<a href="?sort=${s}${cat !== 'all' ? '&cat=' + cat : ''}" class="${sort === s ? 'on' : ''}">${t('explore.sort' + s[0].toUpperCase() + s.slice(1))}</a>`)
        .join('')}
    </div>
  </div>
  <div class="quick-links"><a href="${href(ctx.lang, '/top')}" class="ql">🔥 ${t('nav.top')}</a><a href="${href(ctx.lang, '/challenges')}" class="ql">🏆 ${t('nav.challenges')}</a></div>
  <div class="cat-row" id="cats">
    ${['all', ...CATEGORIES]
      .map((c) => `<a class="cat-pill${cat === c ? ' on' : ''}" href="?${c !== 'all' ? 'cat=' + c + '&' : ''}sort=${sort}">${t('categories.' + c)}</a>`)
      .join('')}
  </div>
</section>
<section class="wrap section-tight">
  <div class="grid" id="grid">${list.map((p, i) => card(p, ctx) + (i === 7 && list.length > 8 ? adBox(ctx, 'explore', 'ad-wide') : '')).join('')}</div>
  <p class="empty muted" id="empty" ${list.length ? 'hidden' : ''}>${t('explore.empty')}</p>
</section>`;
}

/* ---------- Trang dự án ---------- */
/** Tên hiện trên bảng xếp hạng: tên tài khoản, tên khách tự đặt, hoặc "Khách #A1B" */
const lbName = (t, r) => r.name || `${t('lb.guest')} #${r.tag}`;

/** Dải "X thách bạn vượt N điểm" khi mở link thách đấu */
function dareBanner(ctx, p, board, d) {
  const { t, lang } = ctx;
  const score = `<b>${esc(scoreText(t, lang, board.unit, d.value))}</b>`;
  return `<div class="dare glass" id="dare">
  <span class="dare-icon" aria-hidden="true">⚔️</span>
  <div class="dare-text"><p>${t(board.low ? 'lb.dareLow' : 'lb.dareHigh', { name: `<b>${esc(lbName(t, d))}</b>`, score })}</p><small class="muted">${t('lb.dareHint')}</small></div>
  <button class="btn btn-primary btn-sm" type="button" data-dare-play>${icons.play}<span>${t('lb.darePlay')}</span></button>
</div>`;
}

/** Bảng xếp hạng: Tuần này / Mọi lúc, 10 người đứng đầu */
function leaderboardPanel(ctx, board, user) {
  const { t, lang } = ctx;
  const L = (x) => href(lang, x);
  const medal = (i) => (i < 3 ? ['🥇', '🥈', '🥉'][i] : `<small>#${i + 1}</small>`);
  const row = (r, i) => {
    const name = esc(lbName(t, r));
    const who = r.handle ? `<a href="${L('/u/' + r.handle)}">${name}</a>` : name;
    const mine = user && r.userId === user.id;
    return `<li data-id="${esc(r.id)}"${mine ? ' class="me"' : ''}><span class="lb-rank">${medal(i)}</span>${avatar({ name: lbName(t, r), avatar: r.avatar, hue: r.hue }, 'xs')}<span class="lb-name">${who}</span><b class="lb-score">${esc(scoreText(t, lang, board.unit, r.value))}</b>${user?.isMod ? `<button class="lb-hide" type="button" data-lb-hide="${esc(r.id)}" title="${t('lb.hide')}">✕</button>` : ''}</li>`;
  };
  const list = (rows, kind, hidden) => `<ol class="lb-list" data-lb-list="${kind}"${hidden ? ' hidden' : ''}>${rows.length ? rows.map(row).join('') : `<li class="lb-empty muted">${t(kind === 'week' ? 'lb.emptyWeek' : 'lb.empty')}</li>`}</ol>`;
  const onWeek = board.week.length > 0;
  return `<div class="panel lb" id="leaderboard">
  <div class="lb-head"><h3>🏆 ${t('lb.title')}</h3>
    <div class="lb-tabs" role="tablist"><button type="button" role="tab" data-lb-tab="week" aria-selected="${onWeek}">${t('lb.week')}</button><button type="button" role="tab" data-lb-tab="all" aria-selected="${!onWeek}">${t('lb.all')}</button></div></div>
  ${list(board.week, 'week', !onWeek)}${list(board.all, 'all', onWeek)}
  <p class="lb-foot muted">${t('lb.foot', { n: fmt(board.total, lang) })}</p>
</div>`;
}

export function project(ctx, { p, comments, liked, user, more, following, remix = { source: null, count: 0 }, challenge = null, next = [], board = null, dare = null }) {
  const { lang, t } = ctx;
  const L = (x) => href(lang, x);
  const u = p.author;
  const canEmbed = p.embeddable;
  const isOwner = user && p.userId && user.id === p.userId;
  const canDelete = isOwner || user?.isAdmin;
  const shownUrl = p.hosted && !p.sample ? p.url.replace(/^https?:\/\//, '').replace(/\/$/, '') : p.hosted ? `${p.slug}.lamchoi.app` : p.url;

  return `
<section class="wrap project" data-slug="${esc(p.slug)}" data-sample="${p.sample ? 1 : 0}" data-name="${esc(p.name)}"${dare ? ` data-vs="${esc(dare.id)}"` : ''}${isOwner && p.ogStale ? ` data-og="1" data-og-name="${esc(p.name)}" data-og-tagline="${esc(p.tagline)}" data-og-author="${esc(u.name)}" data-og-host="${esc(shownUrl)}" data-og-glyph="${esc(p.cover.glyph)}" data-og-h1="${+p.cover.a}" data-og-h2="${+p.cover.b}" data-og-cover="${esc(p.coverUrl || '')}" data-og-runs="${p.hosted ? 1 : 0}"` : ''}>
  <a href="${L('/explore')}" class="back muted">← ${t('common.back')}</a>
  ${p.status === 'review' ? `<p class="warn review-note">⏳ ${t('project.reviewNote')}${p.flags.length && user?.isAdmin ? ` <code>${esc(p.flags.join(', '))}</code>` : ''}</p>` : p.status !== 'live' ? `<p class="warn">${t('project.hiddenNote')}</p>` : ''}
  <div class="project-grid">
    <div class="project-main">
      ${dare ? dareBanner(ctx, p, board, dare) : ''}
      <div class="stage glass">
        <div class="stage-bar">
          <span class="dots"><i></i><i></i><i></i></span>
          <span class="mono stage-url">${p.hosted ? '<i class="dot"></i>' : ''}${esc(shownUrl)}</span>
          <span class="stage-actions">
            ${canEmbed ? `<button class="icon-btn" data-fullscreen title="${t('project.fullscreen')}">${icons.expand}</button>` : ''}
            <a class="icon-btn" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer${p.hosted ? '' : ' nofollow ugc'}" title="${t('project.openNew')}">${icons.external}</a>
          </span>
        </div>
        ${
          canEmbed
            ? `<div class="stage-frame" id="stage">
                 <div class="stage-poster" id="poster">${cover(p, 'cover-xl')}<button class="btn btn-primary btn-lg run-btn" data-run="${esc(p.url)}" data-sandbox="${esc(p.sandbox)}">${icons.play}<span>${t('project.run')}</span></button>
                   <div class="stage-loading" role="status" aria-live="polite" hidden><span class="spinner spinner-lg"></span><b>${t('project.loading')}</b><small data-slow="${esc(t('project.loadingSlow'))}">${t('project.loadingHint')}</small></div></div>
                 <button type="button" class="stage-fs" data-fullscreen hidden>${icons.expand}<span>${t('project.fullscreen')}</span></button>
               </div>`
            : `<div class="stage-frame"><div class="stage-poster">${cover(p, 'cover-xl')}
                 <div class="poster-note"><p>${t('project.noPreview')}</p>
                 <a class="btn btn-primary btn-lg" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer nofollow ugc">${icons.external}<span>${t('project.openProject')}</span></a></div></div></div>`
        }
      </div>
      ${p.hosted ? '' : `<p class="warn">${icons.external}${t('project.externalWarn')}</p>`}
      ${next.length ? `<div class="play-more">
        <div class="section-head"><h2>🎮 ${t('project.playMore')}</h2><a class="see-all" href="${L('/explore')}">${t('home.seeAll')} →</a></div>
        <div class="strip strip-4">${next.map((x) => `<a class="play-tile" href="${L('/p/' + x.slug)}#play" data-next="${esc(x.slug)}">
          <span class="play-tile-media">${cover(x)}<span class="play-tile-btn">${icons.play}<span>${t('home.play')}</span></span></span>
          <b>${esc(x.name)}</b></a>`).join('')}</div>
      </div>` : ''}
      ${isOwner ? '' : `<div class="make-cta glass">
        <div class="make-cta-text"><b>✨ ${t('project.makeTitle')}</b><p>${t('project.makeText')}</p></div>
        <a class="btn btn-primary" href="${L('/submit')}" data-cta-make>${icons.code}<span>${t('project.makeButton')}</span></a>
      </div>`}
    </div>

    <aside class="project-side">
      <div class="panel">
        <span class="chip ${p.hosted ? 'chip-live' : ''}">${p.hosted ? '<i class="dot"></i>' + t('project.hostedHere') : icons.external + t('project.hostedExternal')}</span>
        ${p.sample ? `<span class="chip chip-sample-inline">${t('card.sample')}</span>` : ''}
        ${isOwner ? `<span class="chip chip-own">${t('project.yours')}</span>` : ''}
        ${p.featured ? `<a class="chip chip-featured-inline" href="${L('/tuyen-chon')}">⭐ ${t('featured.badge')}</a>` : ''}
        <h1 class="project-title">${esc(p.name)}</h1>
        ${remix.source ? `<p class="remix-src">🔁 ${t('remix.from')} <a href="${L('/p/' + remix.source.slug)}"><b>${esc(remix.source.name)}</b></a> ${t('card.by')} <a href="${L('/u/' + remix.source.handle)}">${esc(remix.source.author)}</a></p>` : ''}
        ${challenge ? `<a class="chip chip-challenge" href="${L('/c/' + challenge.slug)}">${esc(challenge.emoji)} ${esc(challenge.title)}</a>` : ''}
        <p class="lead-sm">${esc(p.tagline)}</p>
        <div class="author-row"><a href="${L('/u/' + u.handle)}" class="author">${avatar(u, 'sm')}<span><b>${esc(u.name)}</b><small class="muted">@${esc(u.handle)} · ${t('project.published')} ${ago(p.days, t)}</small></span></a>
        ${!p.sample && !isOwner ? followBtn(t, u.handle, following, true) : ''}</div>
        <div class="actions">
          <button class="btn btn-ghost${liked ? ' liked' : ''}" data-like>${icons.heart}<span>${t('project.like')}</span><b>${fmt(p.likes, lang)}</b></button>
          <button class="btn btn-ghost" data-share="${esc(p.slug)}">${icons.share}<span>${t('project.share')}</span></button>
          <button class="btn btn-ghost btn-icon" data-report title="${t('project.report')}">${icons.flag}</button>
        </div>
        ${user?.isMod && !p.sample && p.status === 'live' ? `<button class="btn btn-ghost btn-sm feature-btn" data-admin="/api/admin/projects/${esc(p.slug)}/feature">${p.featured ? '✖ ' + t('featured.remove') : '⭐ ' + t('featured.add')}</button>` : ''}
        <div class="kv"><span>${icons.play}${fmt(p.plays, lang)} ${t('card.plays')}</span><span>${t('categories.' + p.category)}</span>${remix.count ? `<span>🔁 ${remix.count} ${t('remix.count')}</span>` : ''}</div>
        ${
          p.hosted && !p.sample && (['remix', 'commercial'].includes(p.license) || ['personal', 'remix', 'commercial'].includes(p.license) || isOwner)
            ? `<div class="remix-row">
                ${['remix', 'commercial'].includes(p.license) && !isOwner ? `<button class="btn btn-primary btn-sm" data-remix>🔁 ${t('remix.button')}</button>` : ''}
                ${['personal', 'remix', 'commercial'].includes(p.license) || isOwner ? `<a class="btn btn-ghost btn-sm" href="/download/${esc(p.slug)}.zip" rel="nofollow">⬇ ${t('remix.download')}</a>` : ''}
              </div>
              ${['remix', 'commercial'].includes(p.license) && !isOwner ? `<p class="hint">${t('remix.hint')}</p>` : ''}`
            : ''
        }
        ${p.hosted && !p.sample ? `<div class="live-link"><span class="mono">${esc(shownUrl)}</span><button class="link-btn" data-copy="${esc(p.url)}">${t('project.copyLink')}</button></div>` : ''}
        ${!p.hosted && !p.sample && p.shortUrl ? `<div class="live-link"><span class="mono">🔗 ${esc(p.shortUrl.replace(/^https?:\/\//, ''))}</span><button class="link-btn" data-copy="${esc(p.shortUrl)}">${t('project.copyShort')}</button></div>` : ''}
      </div>

      ${board ? leaderboardPanel(ctx, board, user) : ''}

      <div class="panel">
        <h3>${t('project.about')}</h3>
        <div class="md md-desc">${renderMarkdown(p.description || p.tagline)}</div>
        ${p.tools.length ? `<h3>${t('project.builtWith')}</h3><div class="tools">${p.tools.map((x) => `<span class="tool">${esc(x)}</span>`).join('')}</div>` : ''}
      </div>

      <div class="panel license lic-${p.license}">
        <h3>${t('project.license')}</h3>
        <div class="lic-badge"><span class="lic-dot"></span><b>${t('licenses.' + p.license + '.name')}</b></div>
        <p class="muted">${t('licenses.' + p.license + '.short')}</p>
        <h3>${t('project.source')}</h3>
        ${
          p.github
            ? `<a class="btn btn-ghost btn-sm" href="${esc(p.github)}" target="_blank" rel="noopener noreferrer nofollow ugc">${icons.code}<span>${t('project.sourceOpen')}</span></a>`
            : `<p class="muted">${t('project.sourceClosed')}</p>`
        }
      </div>
      ${isOwner ? `<a class="btn btn-ghost btn-edit" href="${L('/p/' + p.slug + '/edit')}">${t('edit.editProject')}</a>` : ''}
      ${canDelete ? `<button class="btn btn-ghost btn-danger" data-delete>${t('project.delete')}</button>` : ''}
      ${isOwner || p.sample ? '' : adBox(ctx, 'project')}
    </aside>

    <div class="project-comments" id="comments">
      <div class="panel">
        <h2>${t('project.comments')} <small class="muted">${comments.length || ''}</small></h2>
        ${
          p.sample
            ? `<p class="muted">${t('project.sampleNote')}</p>`
            : user
            ? `<form class="comment-box" id="comment-form">
                 ${avatar({ name: user.name, hue: user.hue, avatar: user.avatar_url }, 'sm')}
                 <textarea name="text" placeholder="${esc(t('project.commentPlaceholder'))}" rows="2" maxlength="1000" required></textarea>
                 <button class="btn btn-primary btn-sm" type="submit">${t('project.commentSend')}</button>
               </form>`
            : `<div class="comment-box">${avatar({ name: '?', hue: 260 }, 'sm')}<a class="btn btn-primary btn-sm" href="${esc(ctx.loginHref)}">${t('project.commentLogin')}</a></div>`
        }
        <ul class="comment-list">
          ${
            comments.length
              ? comments
                  .map(
                    (c) => `<li>${avatar(c.author, 'sm')}<div><a href="${L('/u/' + c.author.handle)}"><b>${esc(c.author.name)}</b></a> <small class="muted">${timeAgo(c.at, t)}</small><p class="pre">${esc(c.body)}</p></div></li>`
                  )
                  .join('')
              : p.sample ? '' : `<li class="muted">${t('project.noComments')}</li>`
          }
        </ul>
      </div>
    </div>
    ${isOwner ? manage(ctx, p) : user?.isAdmin && p.hosted && !p.sample ? adminUpdate(ctx, p) : ''}
  </div>

  ${more.length ? `<div class="section">
    <div class="section-head"><h2>${t('project.more')} ${esc(u.name)}</h2></div>
    <div class="grid grid-3">${more.map((x) => card(x, ctx)).join('')}</div>
  </div>` : ''}
</section>

<dialog class="modal" id="report-dialog">
  <form method="dialog" id="report-form">
    <h3>${t('project.reportTitle')}</h3>
    ${['scam', 'malware', 'adult', 'copyright', 'other'].map((r, i) => `<label class="radio"><input type="radio" name="reason" value="${r}" ${i === 0 ? 'checked' : ''}> ${t('project.reasons.' + r)}</label>`).join('')}
    <textarea name="note" rows="2" maxlength="500" placeholder="${esc(t('project.reportNote'))}"></textarea>
    <div class="modal-foot"><button class="btn btn-ghost" value="cancel" formnovalidate>${t('common.cancel')}</button><button class="btn btn-primary" value="send">${t('project.reportSend')}</button></div>
  </form>
</dialog>
<dialog class="modal" id="delete-dialog">
  <form method="dialog">
    <h3>${t('project.delete')}</h3>
    <p class="muted">${t('project.deleteConfirm')}</p>
    <div class="modal-foot"><button class="btn btn-ghost" value="cancel">${t('common.cancel')}</button><button class="btn btn-primary btn-danger-solid" value="delete">${t('project.delete')}</button></div>
  </form>
</dialog>`;
}

/* ---------- Đăng dự án ---------- */
export function submit(ctx, { user }) {
  const { t } = ctx;
  // Chưa đăng nhập vẫn được dán code và xem thử; chỉ khi bấm Đăng mới cần đăng nhập
  return `
<section class="wrap page-head narrow">
  <h1>${t('submit.title')}</h1>
  <p class="lead">${t('submit.subtitle')}</p>
  <p class="guide-note">${t('submit.guideLink', { guide: href(ctx.lang, '/guide') })}</p>
</section>
<section class="wrap narrow">
  <form class="submit-form" id="submit-form" novalidate>
    <div class="mode-tabs" role="tablist">
      <label class="mode glass mode-paste"><input type="radio" name="mode" value="paste"${ctx.submitMode === 'paste' ? ' checked' : ''}>
        <span class="mode-icon">${icons.code}</span><b>${t('submit.modePaste')}</b><small>${t('submit.modePasteHint')}</small></label>
      <label class="mode glass"><input type="radio" name="mode" value="link"${ctx.submitMode === 'link' ? ' checked' : ''}>
        <span class="mode-icon">${icons.link}</span><b>${t('submit.modeLink')}</b><small>${t('submit.modeLinkHint')}</small></label>
      <label class="mode glass"><input type="radio" name="mode" value="upload"${ctx.submitMode === 'upload' ? ' checked' : ''}>
        <span class="mode-icon">${icons.upload}</span><b>${t('submit.modeUpload')}</b><small>${t('submit.modeUploadHint')}</small></label>
      <label class="mode glass"><input type="radio" name="mode" value="github"${ctx.submitMode === 'github' ? ' checked' : ''}>
        <span class="mode-icon">${icons.github}</span><b>${t('submit.modeGithub')}</b><small>${t('submit.modeGithubHint')}</small></label>
    </div>

    <div class="field paste-field" data-show="paste">
      <label for="code">${t('paste.label')}</label>
      <ol class="paste-steps"><li class="on">${t('paste.step1')}</li><li>${t('paste.step2')}</li><li>${t('paste.step3')}</li></ol>
      <textarea id="code" class="code-input" spellcheck="false" autocomplete="off" autocapitalize="off" rows="10" placeholder="${esc(t('paste.placeholder'))}"></textarea>
      <div class="paste-bar">
        <button type="button" class="btn btn-ghost btn-sm" id="paste-clip">📋 <span>${t('paste.fromClipboard')}</span></button>
        <button type="button" class="btn btn-primary btn-sm" id="paste-run">${icons.play}<span>${t('paste.preview')}</span></button>
        <span class="muted small" id="paste-info"></span>
        <button type="button" class="link-btn" id="paste-clear">${t('paste.clear')}</button>
      </div>
      <div class="paste-note" id="paste-note" role="status" hidden></div>
      <div class="paste-preview" id="paste-preview" hidden>
        <div class="paste-preview-head"><b>👀 ${t('paste.previewTitle')}</b><small class="muted">${t('paste.previewSafe')}</small><button type="button" class="link-btn" id="paste-full">${icons.expand}</button></div>
        <iframe id="paste-frame" title="${esc(t('paste.previewTitle'))}" sandbox="allow-scripts allow-modals allow-pointer-lock" allow="fullscreen; autoplay; gamepad"></iframe>
      </div>
      <p class="hint">${t('paste.hint')}</p>
    </div>
    <div class="field" data-show="link" hidden>
      <label for="url">${t('submit.url')}</label>
      <input id="url" name="url" type="url" placeholder="${esc(t('submit.urlPlaceholder'))}">
    </div>
    <div class="field" data-show="github" hidden>
      <label for="repo">${t('submit.repo')}</label>
      <input id="repo" name="repo" type="url" placeholder="${esc(t('submit.repoPlaceholder'))}">
      <p class="hint">${t('submit.repoHint', { guide: href(ctx.lang, '/guide') })}</p>
    </div>
    <div class="field" data-show="upload" hidden>
      <div class="drop" id="drop">
        ${icons.upload}
        <b>${t('submit.dropTitle')}</b>
        <span class="muted">${t('submit.dropText')}</span>
        ${user?.isAdmin ? `<span class="muted admin-big">⚙ ${t('submit.dropAdmin')}</span>` : ''}
        <label class="btn btn-ghost btn-sm">${t('submit.dropButton')}<input type="file" accept=".html,.htm,.zip" hidden id="file" name="file"></label>
        <span class="mono file-name" id="file-name"></span>
      </div>
      <p class="hint">${t('submit.noExe')}</p>
    </div>

${projectFields(t, { challengeId: ctx.preChallenge, askSlug: true }, ctx.challenges || [])}
    <label class="agree"><input type="checkbox" id="agree" name="agree"> <span>${t('submit.agree')}</span></label>
    <div class="form-foot">
      <div class="progress" id="progress" hidden><i></i><span id="progress-text"></span></div>
      <p class="form-error" id="form-error" role="alert"></p>
      ${user
        ? `<button class="btn btn-primary btn-lg" type="submit" id="publish">${icons.spark}<span>${t('submit.publish')}</span></button>`
        : `<div class="guest-publish"><p class="muted small">${t('submit.guestNote')}</p><a class="btn btn-light btn-lg" href="${esc(ctx.loginHref)}" id="publish-login">${GOOGLE}<span>${t('submit.loginToPublish')}</span></a></div>`}
    </div>
  </form>
</section>`;
}

/* ---------- Hồ sơ ---------- */
export function profile(ctx, { u, projects, isMe, following, isAdmin = false }) {
  const { lang, t } = ctx;
  const L = (x) => href(lang, x);
  // Dự án ghim: hiện to ở đầu hồ sơ (chỉ khi dự án còn công khai)
  const pinned = u.pinnedId ? projects.find((p) => p.id === u.pinnedId) : null;
  const rest = pinned ? projects.filter((p) => p !== pinned) : projects;
  return `
<section class="wrap profile-head">
  <div class="profile-banner" style="--h:${+u.hue || 0}"></div>
  <div class="profile-row">
    ${avatar(u, 'xl')}
    <div class="profile-info">
      <h1>${esc(u.name)}</h1>
      <p class="muted">@${esc(u.handle)} · ${t('profile.joined')} ${new Date(u.joined).toLocaleDateString(lang === 'en' ? 'en-US' : 'vi-VN', { month: 'long', year: 'numeric' })}</p>
      ${u.bio ? `<p class="pre">${esc(u.bio)}</p>` : ''}
      ${Object.keys(u.links || {}).length ? `<div class="social">${Object.entries(u.links).map(([k, v]) => `<a href="${esc(v)}" target="_blank" rel="noopener noreferrer nofollow ugc">${t('edit.link_' + k)}</a>`).join('')}</div>` : ''}
      <div class="kv"><span><b>${u.projectCount}</b> ${t('profile.projects').toLowerCase()}</span>${u.sample ? '' : `<span>${icons.play}<b>${fmt(u.totalPlays || 0, lang)}</b> ${t('profile.plays')}</span><span>${icons.heart}<b>${fmt(u.totalLikes || 0, lang)}</b> ${t('profile.likes')}</span>${u.featuredCount ? `<span class="chip chip-featured-inline">⭐ ${t('featured.profile', { n: u.featuredCount })}</span>` : ''}`}<span><b data-followers>${fmt(u.followers || 0, lang)}</b> ${t('profile.followers')}</span></div>
    </div>
    ${!isMe && !u.sample ? `<div class="profile-btns">${followBtn(t, u.handle, following)}</div>` : ''}
    ${isMe ? `<div class="profile-btns"><a class="btn btn-primary" href="${L('/settings')}">${t('edit.editProfile')}</a>${isAdmin ? `<a class="btn btn-ghost" href="${L('/admin')}">⚙ ${t('nav.admin')}</a>` : ''}<a class="btn btn-ghost" href="/auth/logout">${t('nav.logout')}</a></div>` : ''}
  </div>
</section>
<section class="wrap section">
  ${pinned ? `<div class="pinned">
    <div class="section-head"><h2>📌 ${t('profile.pinned')}</h2></div>
    <a class="pinned-card glass" href="${L('/p/' + pinned.slug)}${pinned.hosted ? '#play' : ''}">
      <span class="pinned-media">${cover(pinned, 'cover-xl')}${pinned.hosted ? `<span class="play-tile-btn">${icons.play}<span>${t('home.play')}</span></span>` : ''}</span>
      <span class="pinned-body"><b>${esc(pinned.name)}</b><span class="muted">${esc(pinned.tagline)}</span>
        <span class="nums"><span>${icons.play}${fmt(pinned.plays, lang)}</span><span>${icons.heart}${fmt(pinned.likes, lang)}</span></span></span>
    </a>
  </div>` : ''}
  ${rest.length || !projects.length ? `<div class="section-head"><h2>${t('profile.showcase')}</h2></div>` : ''}
  ${
    rest.length
      ? `<div class="grid">${rest.map((p) => card(p, ctx)).join('')}</div>`
      : projects.length ? ''
      : `<div class="panel center"><p class="muted">${t('profile.noProjects')}</p>${isMe ? `<a class="btn btn-primary" href="${L('/submit')}">${icons.spark}<span>${t('profile.firstProject')}</span></a>` : ''}</div>`
  }
</section>`;
}

/* ---------- Quản trị ---------- */
/** Bảng số liệu đo lường trong trang Quản trị */
function metricsPanel(ctx, m) {
  if (!m) return '';
  const { lang, t } = ctx;
  const L = (x) => href(lang, x);
  const T = m.totals;
  const pctOf = (a, b) => (b ? Math.round((a / b) * 100) + '%' : '—');
  const tile = (n, label, sub = '') => `<div class="stat-tile glass"><b>${n}</b><span>${label}</span>${sub ? `<small>${sub}</small>` : ''}</div>`;
  const list = (rows, label) => rows.length
    ? `<table class="tbl"><tbody>${rows.map((r) => `<tr><td>${label(r)}</td><td class="num">${fmt(r.n, lang)}</td></tr>`).join('')}</tbody></table>`
    : `<p class="muted small">${t('admin.m.none')}</p>`;
  const errs = t('errors');
  const empty = !T.visitors && !T.plays && !T.starts && !T.ok;
  return `<div class="panel metrics">
    <h2>📊 ${t('admin.m.title', { n: m.days })}</h2>
    <p class="muted small">${empty ? t('admin.m.empty') : t('admin.m.hint')}</p>
    <div class="stat-grid">
      ${tile(fmt(T.visitors, lang), t('admin.m.visitors'))}
      ${tile(fmt(T.plays, lang), t('admin.m.plays'))}
      ${tile(fmt(T.players, lang), t('admin.m.players'))}
      ${tile(pctOf(T.multi, T.players), t('admin.m.multi'), `${fmt(T.multi, lang)} ${t('admin.m.ofPlayers')}`)}
      ${tile(fmt(T.starts, lang), t('admin.m.starts'))}
      ${tile(fmt(T.ok, lang), t('admin.m.ok'), T.starts ? `${pctOf(T.ok, T.starts)} ${t('admin.m.ofStarts')}` : '')}
      ${tile(fmt(T.fail, lang), t('admin.m.fail'))}
      ${tile(fmt(T.signups, lang), t('admin.m.signups'))}
      ${tile(fmt(T.shares, lang), t('admin.m.shares'))}
      ${tile(fmt(T.nextGame, lang), t('admin.m.nextGame'))}
      ${tile(fmt(T.ctaMake, lang), t('admin.m.ctaMake'))}
      ${tile(fmt(T.previews, lang), t('admin.m.previews'))}
      ${tile(fmt(T.installs, lang), t('admin.m.installs'))}
      ${tile(fmt(T.appUsers, lang), t('admin.m.appUsers'))}
    </div>
    ${m.daily.length ? `<div class="tbl-scroll"><table class="tbl metrics-daily"><thead><tr><th>${t('admin.m.day')}</th><th>${t('admin.m.visitors')}</th><th>${t('admin.m.plays')}</th><th>${t('admin.m.players')}</th><th>${t('admin.m.starts')}</th><th>${t('admin.m.ok')}</th><th>${t('admin.m.fail')}</th><th>${t('admin.m.signups')}</th></tr></thead><tbody>
      ${m.daily.map((d) => `<tr><td class="nowrap">${esc(d.day.slice(5).split('-').reverse().join('/'))}</td><td class="num">${d.visitors || 0}</td><td class="num">${d.plays || 0}</td><td class="num">${d.players || 0}</td><td class="num">${d.starts || 0}</td><td class="num">${d.ok || 0}</td><td class="num">${d.fail || 0}</td><td class="num">${d.signups || 0}</td></tr>`).join('')}
    </tbody></table></div>` : ''}
    <div class="metrics-cols">
      <div><h3>${t('admin.m.refs')}</h3>${list(m.refs, (r) => (r.ref ? esc(r.ref) : `<span class="muted">${t('admin.m.direct')}</span>`))}</div>
      <div><h3>${t('admin.m.top')}</h3>${m.topPlayed.length
        ? `<table class="tbl"><tbody>${m.topPlayed.map((r) => `<tr><td><a href="${L('/p/' + r.slug)}">${esc(r.slug)}</a></td><td class="num">${fmt(r.players, lang)} 👤 · ${fmt(r.plays, lang)} ▶</td></tr>`).join('')}</tbody></table>`
        : `<p class="muted small">${t('admin.m.none')}</p>`}</div>
      <div><h3>${t('admin.m.fails')}</h3>${list(m.fails, (r) => `${esc((errs && errs[r.code]) || r.code)} <small class="muted">${esc(r.code)}</small>`)}</div>
      <div><h3>${t('admin.m.devices')}</h3>${list(m.devices, (r) => esc(t('admin.m.dev.' + r.device)))}</div>
    </div>
  </div>`;
}

// Ngày theo giờ Việt Nam dạng YYYY-MM-DD cho ô chọn ngày
const vnDate = (ms) => new Date(ms + 7 * 3600e3).toISOString().slice(0, 10);

export function admin(ctx, { viewer = {}, staff = [], owners = [], log = [], adsCfg = null, metrics = null, reports, projects, stats, review, challenges = [], seedLeft = 0, seedNoCover = 0, hocLeft = 0, vietLeft = 0, thethaoLeft = 0, refreshLeft = 0, forum = { reports: [], posts: [] }, forumEmpty = false }) {
  const { lang, t } = ctx;
  const L = (x) => href(lang, x);
  const pct = Math.min(100, Math.round((stats.storageMB / 10240) * 1000) / 10);
  const tile = (n, label, extra = '') => `<div class="stat-tile glass"><b>${n}</b><span>${label}</span>${extra}</div>`;
  const isAdmin = !!viewer.isAdmin;
  const mail = (e) => (isAdmin ? esc(e) : ''); // kiểm duyệt viên không xem email người dùng
  const btn = (slug, status) => `<button class="btn btn-ghost btn-sm" data-admin="/api/admin/projects/${esc(slug)}/${status === 'live' ? 'hide' : 'show'}">${status === 'live' ? t('admin.hide') : status === 'review' ? t('admin.approve') : t('admin.show')}</button>`;
  return `
<section class="wrap page-head"><h1>${t('admin.title')}</h1>${isAdmin ? '' : `<p class="lead">${t('admin.modLead')}</p>`}</section>
<section class="wrap section-tight admin">
  <div class="stat-grid">
    ${tile(fmt(stats.users, lang), t('admin.users'), `<small>+${stats.usersToday} ${t('admin.today')}</small>`)}
    ${tile(fmt(stats.projects, lang), t('admin.projectsCount'), `<small>+${stats.projectsToday} ${t('admin.today')}</small>`)}
    ${tile(stats.storageMB + ' MB', t('admin.storage'), `<div class="meter"><i style="width:${Math.max(pct, 1)}%"></i></div><small>${pct}% / 10 GB ${t('admin.free')}</small>`)}
    ${tile(stats.review, t('admin.review'), '')}
    ${tile(stats.reports, t('admin.reports'), '')}
  </div>

  ${metricsPanel(ctx, metrics)}

  ${isAdmin ? staffPanel(ctx, { viewer, staff, owners }) : ''}

  ${viewer.isOwner && adsCfg ? adsPanel(ctx, adsCfg) : ''}

  ${!isAdmin ? '' : seedLeft ? `<div class="panel seed-panel"><h2>🧧 ${t('admin.seedTitle')}</h2><p class="muted">${t('admin.seedText', { n: seedLeft })}</p><button class="btn btn-primary" data-admin="/api/admin/seed-tet">${t('admin.seedButton')}</button></div>`
    : seedNoCover ? `<div class="panel seed-panel"><h2>🖼️ ${t('admin.seedCoverTitle')}</h2><p class="muted">${t('admin.seedCoverText', { n: seedNoCover })}</p><button class="btn btn-primary" data-admin="/api/admin/seed-tet">${t('admin.seedCoverButton')}</button></div>` : ''}

  ${isAdmin && hocLeft ? `<div class="panel seed-panel"><h2>📚 ${t('admin.seedHocTitle')}</h2><p class="muted">${t('admin.seedHocText', { n: hocLeft })}</p><button class="btn btn-primary" data-admin="/api/admin/seed-hoc">${t('admin.seedHocButton', { n: hocLeft })}</button></div>` : ''}
  ${isAdmin && vietLeft ? `<div class="panel seed-panel"><h2>🇻🇳 ${t('admin.seedVietTitle')}</h2><p class="muted">${t('admin.seedVietText', { n: vietLeft })}</p><button class="btn btn-primary" data-admin="/api/admin/seed-viet">${t('admin.seedVietButton', { n: vietLeft })}</button></div>` : ''}
  ${isAdmin && thethaoLeft ? `<div class="panel seed-panel"><h2>⚽ ${t('admin.seedThethaoTitle')}</h2><p class="muted">${t('admin.seedThethaoText', { n: thethaoLeft })}</p><button class="btn btn-primary" data-admin="/api/admin/seed-thethao">${t('admin.seedThethaoButton', { n: thethaoLeft })}</button></div>` : ''}
  ${isAdmin && refreshLeft ? `<div class="panel seed-panel"><h2>🏆 ${t('admin.seedRefreshTitle')}</h2><p class="muted">${t('admin.seedRefreshText', { n: refreshLeft })}</p><button class="btn btn-primary" data-admin="/api/admin/seed-refresh">${t('admin.seedRefreshButton', { n: refreshLeft })}</button></div>` : ''}

  <div class="panel">
    <h2>⏳ ${t('admin.review')} <small class="muted">${review.length}</small></h2>
    <p class="muted small">${t('admin.reviewHint')}</p>
    ${review.length ? `<table class="tbl"><tbody>${review.map((r) => `<tr>
      <td><a href="${L('/p/' + r.slug)}"><b>${esc(r.name)}</b></a><br><small class="muted">${esc(r.slug)}</small></td>
      <td>${r.flags.map((f) => `<span class="flag">${t('admin.flags.' + f)}</span>`).join(' ')}</td>
      <td><a href="${L('/u/' + r.handle)}">@${esc(r.handle)}</a><br><small class="muted">${mail(r.email)}</small></td>
      <td class="nowrap">${btn(r.slug, 'review')} <button class="btn btn-ghost btn-sm" data-admin="/api/admin/projects/${esc(r.slug)}/hide">${t('admin.hide')}</button></td></tr>`).join('')}</tbody></table>` : `<p class="muted">${t('admin.noReview')}</p>`}
  </div>

  <div class="panel">
    <h2>⚑ ${t('admin.reports')} <small class="muted">${reports.length}</small></h2>
    ${reports.length ? `<table class="tbl"><tbody>${reports.map((r) => `<tr>
      <td><a href="${L('/p/' + r.slug)}"><b>${esc(r.name)}</b></a><br><small class="muted">${esc(r.slug)}</small></td>
      <td>${t('project.reasons.' + r.reason)}${r.note ? `<br><small class="muted">${esc(r.note)}</small>` : ''}</td>
      <td><small class="muted">${timeAgo(r.created_at, t)}</small></td>
      <td class="nowrap">${btn(r.slug, r.status)}
      <button class="btn btn-ghost btn-sm" data-admin="/api/admin/reports/${esc(r.id)}/resolve">${t('admin.resolve')}</button></td></tr>`).join('')}</tbody></table>` : `<p class="muted">${t('admin.noReports')}</p>`}
  </div>

  ${forumEmpty && isAdmin ? `<div class="panel seed-panel"><h2>💬 ${t('admin.forumSeedTitle')}</h2><p class="muted">${t('admin.forumSeedText')}</p><button class="btn btn-primary" data-admin="/api/admin/seed-forum">${t('admin.forumSeedButton')}</button></div>` : ''}

  <div class="panel" id="admin-forum">
    <h2>💬 ${t('admin.forumTitle')}</h2>
    <h3>${t('admin.reports')} (${forum.reports.length})</h3>
    ${forum.reports.length ? `<table class="tbl"><tbody>${forum.reports.map((r) => `<tr>
      <td><a href="${L('/forum/' + r.slug)}${r.reply_id ? '#r-' + r.reply_id : ''}"><b>${esc(r.title)}</b></a>${r.reply_id ? ` <small class="muted">(${t('admin.inReply')})</small>` : ''}</td>
      <td>${t('forum.reasons.' + r.reason)}</td><td><small class="muted">${timeAgo(r.created_at, t)}</small></td>
      <td class="nowrap"><button class="btn btn-ghost btn-sm" data-admin="/api/admin/forum/${esc(r.slug)}/hide">${t('admin.hide')}</button>
      <button class="btn btn-ghost btn-sm" data-admin="/api/admin/forum-reports/${r.id}/resolve">${t('admin.resolve')}</button></td></tr>`).join('')}</tbody></table>` : `<p class="muted">${t('admin.noReports')}</p>`}
    <h3>${t('admin.forumLatest')}</h3>
    <table class="tbl"><tbody>${forum.posts.map((f) => `<tr>
      <td><a href="${L('/forum/' + f.slug)}"><b>${esc(f.title)}</b></a><br><small class="muted">${t('forum.cats.' + f.category)} · @${esc(f.handle)}</small></td>
      <td><small class="muted">${timeAgo(f.created_at, t)}</small></td>
      <td>${f.status === 'live' ? t('admin.live') : `<b class="danger">${t('admin.hidden')}</b>`}</td>
      <td class="nowrap"><button class="btn btn-ghost btn-sm" data-admin="/api/admin/forum/${esc(f.slug)}/${f.status === 'live' ? 'hide' : 'show'}">${f.status === 'live' ? t('admin.hide') : t('admin.show')}</button>
      <button class="btn btn-ghost btn-sm" data-admin="/api/admin/forum/${esc(f.slug)}/pin">📌</button></td></tr>`).join('')}</tbody></table>
  </div>

  ${isAdmin ? `<div class="panel" id="admin-challenges">
    <h2>🏆 ${t('admin.challenges')}</h2>
    <form class="challenge-form" id="challenge-form">
      <input type="hidden" name="id" value="">
      <p class="ch-editing" id="ch-editing" hidden>✏️ <span>${t('admin.chEditing')}</span> <b id="ch-editing-name"></b></p>
      <div class="field-row">
        <div class="field"><label>${t('admin.chTitleVi')}</label><input name="title_vi" required maxlength="80" placeholder="Tuần game Tết"></div>
        <div class="field"><label>${t('admin.chTitleEn')}</label><input name="title_en" maxlength="80" placeholder="Tết games week"></div>
      </div>
      <div class="field-row">
        <div class="field"><label>${t('admin.chDescVi')}</label><textarea name="desc_vi" rows="3" placeholder="Làm một game chủ đề Tết bằng AI…"></textarea></div>
        <div class="field"><label>${t('admin.chDescEn')}</label><textarea name="desc_en" rows="3"></textarea></div>
      </div>
      <div class="field-row ch-dates">
        <div class="field"><label>Emoji</label><input name="emoji" value="🏆" maxlength="8"></div>
        <div class="field"><label>${t('admin.chStart')}</label><input name="starts" type="date" required></div>
        <div class="field"><label>${t('admin.chEnd')}</label><input name="ends" type="date" required></div>
      </div>
      <p class="form-error" id="ch-error"></p>
      <div class="ch-actions">
        <button class="btn btn-primary" type="submit" id="ch-submit" data-create="${esc(t('admin.chCreate'))}" data-save="${esc(t('admin.chSave'))}">${t('admin.chCreate')}</button>
        <button class="btn btn-ghost" type="button" id="ch-cancel" hidden>${t('admin.chCancel')}</button>
      </div>
    </form>
    ${challenges.length ? `<table class="tbl"><tbody>${challenges.map((c) => `<tr>
      <td><a href="${L('/c/' + c.slug)}"><b>${esc(c.emoji)} ${esc(c.title)}</b></a></td>
      <td><small class="muted">${fmtDate(c.starts_at, lang)} → ${fmtDate(c.ends_at, lang)}</small></td>
      <td>${t('challenge.state_' + c.state)}</td>
      <td class="nowrap"><button class="btn btn-ghost btn-sm" type="button" data-ch-edit="${esc(JSON.stringify({ id: c.id, emoji: c.emoji, title_vi: c.title_vi, title_en: c.title_en, desc_vi: c.desc_vi, desc_en: c.desc_en, starts: vnDate(c.starts_at), ends: vnDate(c.ends_at) }))}">✏️ ${t('admin.chEdit')}</button>
      <button class="btn btn-ghost btn-sm" data-admin="/api/admin/challenges/${c.id}/delete">${t('admin.chDelete')}</button></td></tr>`).join('')}</tbody></table>` : ''}
  </div>` : ''}

  <div class="panel">
    <h2>${t('admin.projects')}</h2>
    <table class="tbl"><tbody>${projects.map((p) => `<tr>
      <td><a href="${L('/p/' + p.slug)}"><b>${esc(p.name)}</b></a><br><small class="muted">${esc(p.slug)} · ${p.mode}</small></td>
      <td><a href="${L('/u/' + p.handle)}">@${esc(p.handle)}</a><br><small class="muted">${mail(p.email)}</small></td>
      <td><small class="muted">${timeAgo(p.created_at, t)}</small></td>
      <td>${p.status === 'live' ? t('admin.live') : p.status === 'review' ? `<b class="warn-text">${t('admin.review')}</b>` : `<b class="danger">${t('admin.hidden')}</b>`}</td>
      <td class="nowrap">${btn(p.slug, p.status)}</td></tr>`).join('')}</tbody></table>
  </div>

  ${isAdmin ? logPanel(ctx, log) : ''}
</section>`;
}

/** Trang Tuyển chọn: tiêu chí + các lựa chọn theo tuần */
export function featuredPage(ctx, { list }) {
  const { lang, t } = ctx;
  // Gom theo tuần (thứ Hai → Chủ nhật, giờ Việt Nam)
  const weekOf = (ms) => { const d = new Date(ms + 7 * 3600e3); const day = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - day); return d.toISOString().slice(0, 10); };
  const groups = [];
  for (const p of list) {
    const w = weekOf(p.featuredAt);
    const g = groups.find((x) => x.w === w) || (groups.push({ w, items: [] }), groups[groups.length - 1]);
    g.items.push(p);
  }
  const label = (w) => { const a = new Date(w + 'T00:00:00Z'); const b = new Date(a); b.setUTCDate(b.getUTCDate() + 6); const f = (d) => `${d.getUTCDate()}/${d.getUTCMonth() + 1}`; return t('featured.week', { from: f(a), to: f(b) + '/' + b.getUTCFullYear() }); };
  return `
<section class="wrap page-head"><h1>⭐ ${t('featured.title')}</h1><p class="lead">${t('featured.lead')}</p></section>
<section class="wrap section-tight">
  <div class="panel featured-criteria">
    <h2>${t('featured.criteriaTitle')}</h2>
    <ul>${t('featured.criteria').map((c) => `<li>${c}</li>`).join('')}</ul>
  </div>
  ${groups.length ? groups.map((g, i) => `<div class="section-head"><h2>${i === 0 && Date.now() - new Date(g.w + 'T00:00:00+07:00').getTime() < 7 * 864e5 ? '🔥 ' + t('featured.thisWeek') : label(g.w)}</h2></div>
  <div class="grid">${g.items.map((p) => card(p, ctx)).join('')}</div>`).join('') : `<div class="panel empty-state"><p class="muted">${t('featured.empty')}</p><a class="btn btn-primary" href="${href(lang, '/submit')}">${t('project.makeButton')}</a></div>`}
</section>`;
}

/** Cài đặt quảng cáo (chỉ Chủ sở hữu) */
function adsPanel(ctx, a) {
  const { t } = ctx;
  const slotRow = (k) => `<div class="ad-slot-row">
      <label class="switch"><input type="checkbox" name="slot_${k}" ${a.slots[k].on ? 'checked' : ''}><span></span><b>${t('ads.slots.' + k)}</b></label>
      <p class="muted small">${t('ads.slotHint.' + k)}</p>
      <textarea name="code_${k}" rows="4" spellcheck="false" placeholder="${esc(t('ads.codePlaceholder'))}">${esc(a.slots[k].code)}</textarea>
      <button type="button" class="link-btn" data-ad-preview="${k}">👁 ${t('ads.preview')}</button>
      <div class="ad-preview" id="ad-preview-${k}" hidden></div>
    </div>`;
  return `<div class="panel" id="admin-ads">
    <h2>📢 ${t('ads.title')} <span class="role-badge ${a.enabled ? 'role-mod' : 'role-owner'}">${a.enabled ? t('ads.stateOn') : t('ads.stateOff')}</span></h2>
    <p class="muted small">${t('ads.intro')}</p>
    <form id="ads-form" class="ads-form">
      <label class="switch big"><input type="checkbox" name="enabled" ${a.enabled ? 'checked' : ''}><span></span><b>${t('ads.master')}</b></label>
      <label class="agree small"><input type="checkbox" name="hideLoggedIn" ${a.hideLoggedIn ? 'checked' : ''}> <span>${t('ads.hideLoggedIn')}</span></label>
      <h3>${t('ads.slotsTitle')}</h3>
      ${['link', 'project', 'explore'].map(slotRow).join('')}
      <h3>ads.txt</h3>
      <p class="muted small">${t('ads.adsTxtHint')}</p>
      <textarea name="adsTxt" rows="3" spellcheck="false" placeholder="google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0">${esc(a.adsTxt)}</textarea>
      <div class="ads-rules"><b>${t('ads.rulesTitle')}</b><ul>${t('ads.rules').map((r) => `<li>${r}</li>`).join('')}</ul></div>
      <p class="form-error" id="ads-error"></p>
      <button class="btn btn-primary" type="submit">${t('ads.save')}</button>
    </form>
  </div>`;
}

/** Quản lý nhân sự: ai đang có quyền, cấp / thu quyền (chỉ Chủ sở hữu thao tác) */
function staffPanel(ctx, { viewer, staff, owners }) {
  const { lang, t } = ctx;
  const L = (x) => href(lang, x);
  const roleOf = (u) => (owners.includes(String(u.email || '').toLowerCase()) ? 'owner' : u.role === 'mod' ? 'mod' : 'admin');
  const badge = (r) => `<span class="role-badge role-${r}">${t('admin.roles.' + r)}</span>`;
  const can = !!viewer.isOwner;
  return `<div class="panel" id="admin-staff">
    <h2>👥 ${t('admin.staffTitle')}</h2>
    <div class="role-help">
      <div>${badge('owner')}<span>${t('admin.roleHelp.owner')}</span></div>
      <div>${badge('admin')}<span>${t('admin.roleHelp.admin')}</span></div>
      <div>${badge('mod')}<span>${t('admin.roleHelp.mod')}</span></div>
    </div>
    <table class="tbl staff-tbl"><tbody>
      ${owners.map((e) => `<tr><td>${esc(e)}</td><td>${badge('owner')}</td><td class="muted small">${t('admin.ownerNote')}</td></tr>`).join('')}
      ${staff.filter((u) => roleOf(u) !== 'owner').map((u) => `<tr>
        <td><a href="${L('/u/' + u.handle)}"><b>${esc(u.name)}</b></a> <small class="muted">@${esc(u.handle)}</small><br><small class="muted">${esc(u.email)}</small></td>
        <td>${badge(roleOf(u))}</td>
        <td class="nowrap">${can ? `${roleOf(u) === 'mod'
          ? `<button class="btn btn-ghost btn-sm" data-role-who="${esc(u.handle)}" data-role="admin">⬆ ${t('admin.makeAdmin')}</button>`
          : `<button class="btn btn-ghost btn-sm" data-role-who="${esc(u.handle)}" data-role="mod">⬇ ${t('admin.makeMod')}</button>`}
          <button class="btn btn-ghost btn-sm danger" data-role-who="${esc(u.handle)}" data-role="" data-confirm="${esc(t('admin.revokeConfirm', { name: u.name }))}">${t('admin.revoke')}</button>` : ''}</td></tr>`).join('')}
    </tbody></table>
    ${can ? `<form class="staff-form" id="staff-form">
      <div class="field"><label for="staff-who">${t('admin.grantWho')}</label><input id="staff-who" name="who" required placeholder="ten@gmail.com hoặc @tenrieng" autocomplete="off"></div>
      <div class="field"><label for="staff-role">${t('admin.grantRole')}</label><select id="staff-role" name="role"><option value="mod">${t('admin.roles.mod')}</option><option value="admin">${t('admin.roles.admin')}</option></select></div>
      <button class="btn btn-primary" type="submit">${t('admin.grant')}</button>
      <p class="hint">${t('admin.grantHint')}</p>
      <p class="form-error" id="staff-error"></p>
    </form>` : `<p class="muted small">${t('admin.onlyOwner')}</p>`}
  </div>`;
}

/** Nhật ký thao tác của những người quản lý */
function logPanel(ctx, log) {
  const { t } = ctx;
  return `<div class="panel" id="admin-log">
    <h2>📝 ${t('admin.logTitle')}</h2>
    ${log.length ? `<table class="tbl"><tbody>${log.map((l) => `<tr>
      <td class="nowrap"><small class="muted">${timeAgo(l.created_at, t)}</small></td>
      <td>${l.handle ? `@${esc(l.handle)}` : '—'}</td>
      <td>${esc(t('admin.log.' + l.action) || l.action)}</td>
      <td><small class="muted">${esc(l.target || '')}</small></td></tr>`).join('')}</tbody></table>` : `<p class="muted">${t('admin.logEmpty')}</p>`}
  </div>`;
}

function followBtn(t, handle, following, small = false) {
  return `<button class="btn ${following ? 'btn-ghost' : 'btn-primary'} ${small ? 'btn-sm' : ''}" data-follow="${esc(handle)}" data-on="${following ? 1 : 0}" data-l-follow="${esc(t('profile.follow'))}" data-l-following="${esc(t('profile.following'))}">${following ? t('profile.following') : t('profile.follow')}</button>`;
}

/* ---------- Quy định (bản nháp) ---------- */
export function terms(ctx) {
  const { t } = ctx;
  const items = t('terms.items');
  return `
<section class="wrap page-head narrow"><h1>${t('terms.title')}</h1><p class="lead">${t('terms.intro')}</p></section>
<section class="wrap narrow terms">
  ${items.map(([h, p], i) => `<div class="panel" ${i === 4 ? 'id="report"' : ''}><h3>${esc(h)}</h3><p>${esc(p)}</p></div>`).join('')}
  <div class="panel" id="privacy"><h3>${t('footer.privacy')}</h3><p>${t('terms.privacyText')}</p></div>
</section>`;
}

export function notFound(ctx) {
  const { lang, t } = ctx;
  return `<section class="wrap page-head narrow center nf"><div class="nf-code grad mono">404</div><h1>${t('common.notFoundTitle')}</h1><p class="lead">${t('common.notFoundText')}</p><a class="btn btn-primary" href="${href(lang, '/')}">${t('common.home')}</a></section>`;
}


const GOOGLE = '<svg width="18" height="18" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';

/* ---------- Quản lý dự án (chỉ chủ dự án thấy) ---------- */
function workflowYaml(slug, siteUrl) {
  return `name: Lên sóng Làm Chơi
on:
  push:
    branches: [main]
  workflow_dispatch:
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - name: Build (nếu có package.json)
        run: |
          if [ -f package.json ]; then
            npm ci || npm install
            npm run build --if-present
          fi
      - name: Gửi sang Làm Chơi
        env:
          LAMCHOI_TOKEN: \${{ secrets.LAMCHOI_TOKEN }}
        run: |
          OUT=.
          for d in dist build out docs; do
            if [ -f "$d/index.html" ]; then OUT=$d; break; fi
          done
          cd "$OUT"
          zip -qr /tmp/site.zip . -x ".git/*" "node_modules/*" ".github/*"
          curl -fsS -X POST \\
            -H "Authorization: Bearer $LAMCHOI_TOKEN" \\
            -F "file=@/tmp/site.zip" \\
            ${siteUrl}/api/deploy/${slug}`;
}

// Quản trị viên (không phải chủ dự án): chỉ cập nhật file và quay lại bản trước
function adminUpdate(ctx, p) {
  const { t } = ctx;
  return `
<div class="project-manage panel" id="manage">
  <h2>🛡 ${t('project.updateTitle')}</h2>
  <div class="update-row">
    <label class="btn btn-ghost btn-sm">${icons.upload}<span>${t('project.updateFile')}</span><input type="file" accept=".html,.htm,.zip" hidden id="update-file"></label>
  </div>
  <p class="form-error" id="update-error" role="alert"></p>
  ${p.hasPrev ? `<div class="rollback-row"><button class="btn btn-ghost btn-sm" id="rollback">↶ <span>${t('project.rollback')}</span></button><span class="muted small">${t('project.rollbackHint')}</span></div>` : ''}
</div>`;
}

function manage(ctx, p) {
  const { t, lang } = ctx;
  const yaml = workflowYaml(p.slug, ctx.siteUrl || 'https://lamchoi.com');
  return `
<div class="project-manage panel" id="manage">
  <h2>${t('project.manage')}</h2>
  ${p.deployedAt ? `<p class="muted small">${t('project.lastDeploy')}: ${timeAgo(p.deployedAt, t)}</p>` : ''}
  ${p.status === 'live' ? `<div class="pin-row"><button class="btn btn-ghost btn-sm" id="pin-btn" data-pinned="${ctx.isPinned ? 1 : 0}">📌 <span>${ctx.isPinned ? t('project.unpin') : t('project.pin')}</span></button><span class="muted small">${t('project.pinHint')}</span></div>` : ''}
  ${ctx.needsBuild ? `<p class="warn">${t('project.waitingBuild')}</p>` : ''}

  <details class="rename-box"${''}>
    <summary>🔗 ${t('slug.change')} <small class="muted">${esc(p.slug)}.lamchoi.app</small></summary>
    <form id="rename-form" data-slug="${esc(p.slug)}">
      ${slugField(t, p.slug, p.slug)}
      <p class="muted small">${t('slug.changeHint')}</p>
      <button class="btn btn-primary btn-sm" type="submit">${t('slug.save')}</button>
    </form>
  </details>

  <h3>${t('project.updateTitle')}</h3>
  <div class="update-row">
    <label class="btn btn-ghost btn-sm">${icons.upload}<span>${t('project.updateFile')}</span><input type="file" accept=".html,.htm,.zip" hidden id="update-file"></label>
    ${p.githubRepo ? `<button class="btn btn-ghost btn-sm" id="update-github">${icons.github}<span>${t('project.updateFromGithub')}</span></button><span class="mono small muted">${esc(p.githubRepo)}</span>` : ''}
  </div>
  <p class="form-error" id="update-error" role="alert"></p>
  ${p.hasPrev ? `<div class="rollback-row"><button class="btn btn-ghost btn-sm" id="rollback">↶ <span>${t('project.rollback')}</span></button><span class="muted small">${t('project.rollbackHint')}</span></div>` : ''}

  <h3 id="auto">${t('project.autoTitle')}</h3>
  <p class="muted">${t('project.autoText')}</p>
  <ol class="auto-steps">
    <li>${t('project.autoStep1')}
      <div class="token-row">
        <button class="btn btn-primary btn-sm" id="make-token">${p.hasToken ? t('project.remakeToken') : t('project.makeToken')}</button>
        ${p.hasToken ? `<span class="muted small">${t('project.tokenReady')}</span>` : ''}
      </div>
      <div class="codebox" id="token-box" hidden><code id="token-value"></code><button class="link-btn" data-copy-from="token-value">${t('project.copy')}</button></div>
    </li>
    <li>${t('project.autoStep2')}</li>
    <li>${t('project.autoStep3')}
      <div class="codebox"><pre id="yaml">${esc(yaml)}</pre><button class="link-btn" data-copy-from="yaml">${t('project.copy')}</button></div>
    </li>
    <li>${t('project.autoStep4')}</li>
  </ol>
  <p class="small muted"><a href="${href(lang, '/guide')}#github">${t('nav.guide')} →</a></p>
</div>`;
}

/* ---------- Hướng dẫn ---------- */
export function guide(ctx) {
  const { t, lang } = ctx;
  const L = (x) => href(lang, x);
  const steps = (arr) => `<ol class="g-steps">${arr.map((s) => `<li>${s}</li>`).join('')}</ol>`;
  return `
<section class="wrap page-head narrow">
  <h1>${t('guide.title')}</h1>
  <p class="lead">${t('guide.intro')}</p>
</section>
<section class="wrap narrow guide">
  <div class="panel">
    <h3>${t('guide.pick')}</h3>
    <table class="tbl pick">${t('guide.pickRows').map(([a, b], i) => `<tr><td>${a}</td><td><a href="#${['paste', 'upload', 'github', 'github-auto', 'link'][i]}"><b>${b}</b></a></td></tr>`).join('')}</table>
  </div>

  <div class="panel" id="paste">
    <h2>${icons.code} ${t('guide.s0Title')}</h2>
    <p class="muted">${t('guide.s0Lead')}</p>
    ${steps(t('guide.s0Steps'))}
    <p class="tip">${t('guide.s0Tips')}</p>
    <a class="btn btn-primary" href="${L('/submit')}">${icons.spark}<span>${t('submit.modePaste')}</span></a>
  </div>

  <div class="panel" id="bang-xep-hang">
    <h2>🏆 ${t('guide.lbTitle')}</h2>
    <p class="muted">${t('guide.lbLead')}</p>
    <div class="codebox"><pre id="lb-snippet">parent.postMessage({ lamchoi: 'score', score: diem }, '*');</pre><button class="link-btn" data-copy-from="lb-snippet">${t('project.copy')}</button></div>
    <p class="tip">${esc(t('guide.lbTips'))}</p>
  </div>

  <div class="panel" id="upload">
    <h2>${icons.upload} ${t('guide.s1Title')}</h2>
    <p class="muted">${t('guide.s1Lead')}</p>
    ${steps(t('guide.s1Steps'))}
    <p class="tip">${t('guide.s1Tips')}</p>
    <a class="btn btn-primary" href="${L('/submit?mode=upload')}">${icons.spark}<span>${t('nav.submit')}</span></a>
  </div>

  <div class="panel" id="github">
    <h2>${icons.github} ${t('guide.s2Title')}</h2>
    <p class="muted">${t('guide.s2Lead')}</p>
    <h3>${t('guide.s2aTitle')}</h3>
    ${steps(t('guide.s2aSteps'))}
    <h3 id="github-auto">${t('guide.s2bTitle')}</h3>
    ${steps(t('guide.s2bSteps'))}
    <p class="tip">${t('guide.s2Tips')}</p>
  </div>

  <div class="panel" id="link">
    <h2>${icons.link} ${t('guide.s3Title')}</h2>
    <p class="muted">${t('guide.s3Lead')}</p>
    ${steps(t('guide.s3Steps'))}
  </div>

  <div class="panel" id="faq">
    <h2>${t('guide.faqTitle')}</h2>
    ${t('guide.faq').map(([q, a]) => `<details class="faq"><summary>${q}</summary><p>${a}</p></details>`).join('')}
  </div>
</section>`;
}

/** Ô chọn địa chỉ <địa chỉ>.lamchoi.app, báo còn trống / đã có ngay khi gõ */
function slugField(t, value = '', slugOf = '') {
  return `<div class="field slug-field" data-slug-field${slugOf ? ` data-of="${esc(slugOf)}"` : ''}>
      <label for="slug">${t('slug.label')}</label>
      <div class="slug-input"><span class="slug-pre">https://</span><input id="slug" name="slug" maxlength="30" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(value)}" placeholder="${esc(t('slug.placeholder'))}"><span class="slug-suffix">.lamchoi.app</span></div>
      <p class="slug-status" aria-live="polite"><span class="muted small">${t('slug.hint')}</span></p>
    </div>`;
}

/* ---------- Các ô thông tin dự án (dùng chung cho Đăng và Sửa) ---------- */
function projectFields(t, v = {}, challenges = []) {
  const tools = v.tools || [];
  const chOpts = challenges.filter((c) => c.state === 'active' || c.id === v.challengeId);
  const lic = v.license || 'remix';
  return `
    <div class="field-row">
      <div class="field"><label for="name">${t('submit.name')}</label><input id="name" name="name" maxlength="60" required value="${esc(v.name || '')}" placeholder="${esc(t('submit.namePlaceholder'))}"></div>
      <div class="field"><label for="cat">${t('submit.category')}</label>
        <select id="cat" name="category">${CATEGORIES.map((c) => `<option value="${c}" ${v.category === c ? 'selected' : ''}>${t('categories.' + c)}</option>`).join('')}</select></div>
    </div>
    ${v.askSlug ? slugField(t) : ''}
    <div class="field"><label for="tagline">${t('submit.tagline')}</label><input id="tagline" name="tagline" maxlength="120" value="${esc(v.tagline || '')}" placeholder="${esc(t('submit.taglinePlaceholder'))}"></div>
    <div class="field"><label for="desc">${t('submit.description')}</label><textarea id="desc" name="description" rows="5" maxlength="3000" placeholder="${esc(t('submit.descriptionPlaceholder'))}">${esc(v.description || '')}</textarea><p class="hint">${t('submit.descriptionHint')}</p></div>
    ${chOpts.length ? `<div class="field challenge-field"><label for="challenge">🏆 ${t('challenge.join')}</label>
      <select id="challenge" name="challenge"><option value="">${t('challenge.none')}</option>${chOpts.map((c) => `<option value="${c.id}" ${c.id === v.challengeId ? 'selected' : ''}>${esc(c.emoji)} ${esc(c.title)}</option>`).join('')}</select></div>` : ''}
    <div class="field">
      <label>${t('submit.tools')} <small class="muted">${t('submit.toolsHint')}</small></label>
      <div class="chips-select">${AI_TOOLS.map((x) => `<label class="chip-check"><input type="checkbox" name="tools" value="${esc(x)}" ${tools.includes(x) ? 'checked' : ''}><span>${esc(x)}</span></label>`).join('')}</div>
    </div>
    <div class="field">
      <label>${t('submit.license')} <small class="muted">${t('submit.licenseHint')}</small></label>
      <div class="lic-grid">
        ${LICENSES.map(
          (l) => `<label class="lic-opt lic-${l}"><input type="radio" name="license" value="${l}" ${l === lic ? 'checked' : ''}>
            <span class="lic-dot"></span><b>${t('licenses.' + l + '.name')}</b><small>${t('licenses.' + l + '.short')}</small></label>`
        ).join('')}
      </div>
    </div>
    <div class="field"><label for="gh">${t('submit.github')}</label><input id="gh" name="github" type="url" value="${esc(v.github || '')}" placeholder="https://github.com/…"></div>
    <div class="field cover-field" data-cover>
      <label for="cover">${t('submit.cover')}</label>
      <div class="cover-box" tabindex="0" role="button" aria-label="${esc(t('submit.coverPick'))}">
        <canvas class="cover-canvas" width="1200" height="750" hidden></canvas>
        ${v.coverUrl ? `<img class="cover-current" src="${esc(v.coverUrl)}" alt="">` : ''}
        <div class="cover-empty"${v.coverUrl ? ' hidden' : ''}><span class="cover-ico">🖼️</span><b>${t('submit.coverPick')}</b><small>${t('submit.coverPickHint')}</small></div>
      </div>
      <input id="cover" name="cover" type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden>
      <div class="cover-tools" hidden>
        <label class="cover-zoom-wrap">🔍 <input type="range" class="cover-zoom" min="1" max="3" step="0.01" value="1" aria-label="Zoom"></label>
        <span class="muted small cover-drag-hint">${t('submit.coverDrag')}</span>
        <button type="button" class="link-btn cover-change">${t('submit.coverChange')}</button>
        <button type="button" class="link-btn cover-clear">${t('submit.coverRemove')}</button>
      </div>
      ${v.coverUrl ? `<label class="agree small"><input type="checkbox" name="removeCover"> <span>${t('edit.removeCover')}</span></label>` : `<p class="hint">${t('submit.coverHint')}</p>`}
    </div>`;
}

/* ---------- Sửa thông tin dự án ---------- */
export function editProject(ctx, { p }) {
  const { t, lang } = ctx;
  return `
<section class="wrap page-head narrow">
  <a href="${href(lang, '/p/' + p.slug)}" class="back muted">← ${esc(p.name)}</a>
  <h1>${t('edit.projectTitle')}</h1>
  <p class="lead">${t('edit.projectLead')}</p>
</section>
<section class="wrap narrow">
  <form class="submit-form" id="edit-form" data-slug="${esc(p.slug)}" novalidate>
    ${projectFields(t, p, ctx.challenges || [])}
    <div class="form-foot">
      <p class="form-error" id="form-error" role="alert"></p>
      <a class="btn btn-ghost btn-lg" href="${href(lang, '/p/' + p.slug)}">${t('common.cancel')}</a>
      <button class="btn btn-primary btn-lg" type="submit" id="publish">${t('edit.save')}</button>
    </div>
  </form>
</section>`;
}

/* ---------- Sửa hồ sơ ---------- */
export function settings(ctx, { me }) {
  const { t, lang } = ctx;
  const links = me.links || {};
  const linkField = (k, ph) => `<div class="field"><label for="l-${k}">${t('edit.link_' + k)}</label><input id="l-${k}" name="link_${k}" type="url" value="${esc(links[k] || '')}" placeholder="${ph}"></div>`;
  return `
<section class="wrap page-head narrow">
  <h1>${t('edit.profileTitle')}</h1>
  <p class="lead">${t('edit.profileLead')}</p>
</section>
<section class="wrap narrow">
  <form class="submit-form" id="settings-form" novalidate>
    <div class="profile-preview">${avatar({ name: me.name, hue: me.hue, avatar: me.avatar_url }, 'xl')}<p class="muted small">${t('edit.avatarNote')}</p></div>
    <div class="field-row">
      <div class="field"><label for="s-name">${t('edit.name')}</label><input id="s-name" name="name" maxlength="60" required value="${esc(me.name)}"></div>
      <div class="field"><label for="s-handle">${t('edit.handle')}</label>
        <div class="prefix-input"><span class="mono">lamchoi.com/u/</span><input id="s-handle" name="handle" maxlength="24" required value="${esc(me.handle)}" pattern="[a-z0-9._]{3,24}"></div>
        <p class="hint">${t('edit.handleHint')}</p></div>
    </div>
    <div class="field"><label for="s-bio">${t('edit.bio')}</label><textarea id="s-bio" name="bio" rows="3" maxlength="300" placeholder="${esc(t('edit.bioPlaceholder'))}">${esc(me.bio || '')}</textarea></div>
    <div class="field-row">${linkField('facebook', 'https://facebook.com/…')}${linkField('youtube', 'https://youtube.com/@…')}</div>
    <div class="field-row">${linkField('tiktok', 'https://tiktok.com/@…')}${linkField('website', 'https://…')}</div>
    <div class="form-foot">
      <p class="form-error" id="form-error" role="alert"></p>
      <a class="btn btn-ghost btn-lg" href="${href(lang, '/u/' + me.handle)}">${t('common.cancel')}</a>
      <button class="btn btn-primary btn-lg" type="submit" id="publish">${t('edit.save')}</button>
    </div>
  </form>
</section>`;
}

/* ---------- Top ---------- */
const fmtDate = (ms, lang) => new Date(ms).toLocaleDateString(lang === 'en' ? 'en-US' : 'vi-VN', { day: 'numeric', month: 'short', timeZone: 'Asia/Ho_Chi_Minh' });

export function top(ctx, { list, period }) {
  const { t, lang } = ctx;
  return `
<section class="wrap page-head">
  <h1>🔥 ${t('top.title')}</h1>
  <p class="lead">${t('top.lead')}</p>
  <div class="toolbar"><div class="seg">
    <a href="${href(lang, '/top')}" class="${period === 'week' ? 'on' : ''}">${t('top.week')}</a>
    <a href="${href(lang, '/top')}?all=1" class="${period === 'all' ? 'on' : ''}">${t('top.all')}</a>
  </div></div>
</section>
<section class="wrap section-tight">
  ${list.length ? `<div class="grid">${list.map((p, i) => card(p, ctx, i + 1)).join('')}</div>` : `<div class="panel center"><p class="muted">${t('top.empty')}</p><a class="btn btn-primary" href="${href(lang, '/submit')}">${icons.spark}<span>${t('nav.submit')}</span></a></div>`}
  <p class="muted small center top-note">${t('top.how')}</p>
</section>`;
}

/* ---------- Thử thách ---------- */
function countdown(c, t) {
  return c.state === 'active'
    ? `<span class="countdown" data-ends="${c.ends_at}">${t('challenge.endsIn')} <b>…</b></span>`
    : c.state === 'upcoming'
    ? `<span class="countdown">${t('challenge.state_upcoming')}</span>`
    : `<span class="countdown">${t('challenge.state_ended')}</span>`;
}

function challengeBanner(ctx, c) {
  const { t, lang } = ctx;
  return `<a class="challenge-banner" href="${href(lang, '/c/' + c.slug)}">
    <span class="cb-emoji">${esc(c.emoji)}</span>
    <span class="cb-text"><small>${t('challenge.thisWeek')}</small><b>${esc(c.title)}</b>${countdown(c, t)}</span>
    <span class="btn btn-light btn-sm">${t('challenge.join')} →</span>
  </a>`;
}

export function challenges(ctx, { list }) {
  const { t, lang } = ctx;
  return `
<section class="wrap page-head">
  <h1>🏆 ${t('challenge.title')}</h1>
  <p class="lead">${t('challenge.lead')}</p>
</section>
<section class="wrap section-tight ch-list">
  ${list.length ? list.map((c) => `<a class="panel ch-item ch-${c.state}" href="${href(lang, '/c/' + c.slug)}">
      <span class="cb-emoji">${esc(c.emoji)}</span>
      <span><b>${esc(c.title)}</b><small class="muted">${fmtDate(c.starts_at, lang)} → ${fmtDate(c.ends_at, lang)} · ${t('challenge.state_' + c.state)}</small></span>
    </a>`).join('') : `<div class="panel center"><p class="muted">${t('challenge.none_yet')}</p></div>`}
</section>`;
}

export function challenge(ctx, { c, entries, user }) {
  const { t, lang } = ctx;
  const winners = c.state === 'ended' ? entries.filter((e) => e.score > 0).slice(0, 3) : [];
  return `
<section class="wrap page-head narrow-ish">
  <a href="${href(lang, '/challenges')}" class="back muted">← ${t('challenge.title')}</a>
  <div class="ch-hero glass">
    <span class="cb-emoji big">${esc(c.emoji)}</span>
    <div>
      <h1>${esc(c.title)}</h1>
      <p class="muted">${fmtDate(c.starts_at, lang)} → ${fmtDate(c.ends_at, lang)} · ${countdown(c, t)}</p>
      ${c.desc ? `<p class="pre">${esc(c.desc)}</p>` : ''}
      ${c.state === 'active' ? `<a class="btn btn-primary" href="${href(lang, '/submit')}?challenge=${c.id}">${icons.spark}<span>${t('challenge.submit')}</span></a>` : ''}
    </div>
  </div>
  <p class="muted small">${t('challenge.rules')}</p>
</section>
${winners.length ? `<section class="wrap section-tight"><div class="section-head"><h2>🎉 ${t('challenge.winners')}</h2></div><div class="grid grid-3">${winners.map((p, i) => card(p, ctx, i + 1)).join('')}</div></section>` : ''}
<section class="wrap section">
  <div class="section-head"><h2>${t('challenge.entries')} <small class="muted">${entries.length}</small></h2></div>
  ${entries.length ? `<div class="grid">${entries.map((p, i) => card(p, ctx, p.score > 0 ? i + 1 : 0)).join('')}</div>` : `<div class="panel center"><p class="muted">${t('challenge.noEntries')}</p></div>`}
</section>`;
}
