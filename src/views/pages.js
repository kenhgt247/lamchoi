import { esc, fmt, ago, cover, avatar, icons } from './util.js';
import { href } from '../i18n/index.js';
import { projects, users, getUser, stats, AI_TOOLS, CATEGORIES, LICENSES } from '../data/sample.js';

/* ---------- Thẻ dự án dùng chung ---------- */
export function card(p, { lang, t }) {
  const u = getUser(p.author);
  const L = (x) => href(lang, x);
  return `<article class="card" data-cat="${p.category}" data-name="${esc((p.name + ' ' + p.tagline).toLowerCase())}">
  <a href="${L('/p/' + p.slug)}" class="card-link" aria-label="${esc(p.name)}"></a>
  <div class="card-media">
    ${cover(p.cover)}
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
export function home(ctx) {
  const { lang, t } = ctx;
  const L = (x) => href(lang, x);
  const s = stats();
  const trending = [...projects].sort((a, b) => b.likes - a.likes).slice(0, 4);
  const newest = [...projects].sort((a, b) => a.days - b.days).slice(0, 4);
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
      <a href="${L('/submit')}" class="btn btn-primary btn-lg">${icons.spark}<span>${t('home.ctaSubmit')}</span></a>
      <a href="${L('/explore')}" class="btn btn-ghost btn-lg">${t('home.ctaExplore')} →</a>
    </div>
    <dl class="stats">
      <div><dt>${fmt(s.projects, lang)}</dt><dd>${t('home.statProjects')}</dd></div>
      <div><dt>${fmt(s.makers, lang)}</dt><dd>${t('home.statMakers')}</dd></div>
      <div><dt>${fmt(s.plays, lang)}</dt><dd>${t('home.statPlays')}</dd></div>
    </dl>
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

<section class="wrap section">
  <div class="section-head"><h2>${t('home.categories')}</h2></div>
  <div class="cat-row">
    ${CATEGORIES.map((c) => `<a class="cat-pill" href="${L('/explore')}?cat=${c}">${t('categories.' + c)}</a>`).join('')}
  </div>
</section>

<section class="wrap section">
  <div class="section-head"><h2>${t('home.trending')}</h2><a href="${L('/explore')}" class="see-all">${t('home.seeAll')} →</a></div>
  <div class="grid">${trending.map((p) => card(p, ctx)).join('')}</div>
</section>

<section class="wrap section">
  <div class="section-head"><h2>${t('home.newest')}</h2><a href="${L('/explore')}?sort=new" class="see-all">${t('home.seeAll')} →</a></div>
  <div class="grid">${newest.map((p) => card(p, ctx)).join('')}</div>
</section>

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
export function explore(ctx, query) {
  const { lang, t } = ctx;
  const cat = CATEGORIES.includes(query.get('cat')) ? query.get('cat') : 'all';
  const sort = ['new', 'likes'].includes(query.get('sort')) ? query.get('sort') : 'trending';
  let list = [...projects];
  if (sort === 'new') list.sort((a, b) => a.days - b.days);
  else if (sort === 'likes') list.sort((a, b) => b.likes - a.likes);
  else list.sort((a, b) => b.plays / (a.days + 2) - a.plays / (b.days + 2));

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
  <div class="cat-row" id="cats">
    ${['all', ...CATEGORIES]
      .map((c) => `<button class="cat-pill${cat === c ? ' on' : ''}" data-cat="${c}">${t('categories.' + c)}</button>`)
      .join('')}
  </div>
</section>
<section class="wrap section-tight">
  <div class="grid" id="grid">${list.map((p) => card(p, ctx)).join('')}</div>
  <p class="empty muted" id="empty" hidden>${t('explore.empty')}</p>
</section>`;
}

/* ---------- Trang dự án ---------- */
export function project(ctx, p) {
  const { lang, t } = ctx;
  const L = (x) => href(lang, x);
  const u = getUser(p.author);
  const canEmbed = p.hosted || p.embeddable;
  const more = projects.filter((x) => x.author === p.author && x.slug !== p.slug).slice(0, 3);
  const others = more.length ? more : projects.filter((x) => x.slug !== p.slug).slice(0, 3);

  return `
<section class="wrap project">
  <a href="${L('/explore')}" class="back muted">← ${t('common.back')}</a>
  <div class="project-grid">
    <div class="project-main">
      <div class="stage glass">
        <div class="stage-bar">
          <span class="dots"><i></i><i></i><i></i></span>
          <span class="mono stage-url">${p.hosted ? `<i class="dot"></i>${esc(p.slug)}.lamchoi.app` : esc(p.url)}</span>
          <span class="stage-actions">
            ${canEmbed ? `<button class="icon-btn" data-fullscreen title="${t('project.fullscreen')}">${icons.expand}</button>` : ''}
            <a class="icon-btn" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer nofollow" title="${t('project.openNew')}">${icons.external}</a>
          </span>
        </div>
        ${
          canEmbed
            ? `<div class="stage-frame" id="stage">
                 <div class="stage-poster" id="poster">${cover(p.cover, 'cover-xl')}<button class="btn btn-primary btn-lg run-btn" data-run="${esc(p.url)}">${icons.play}<span>${t('project.run')}</span></button></div>
               </div>`
            : `<div class="stage-frame"><div class="stage-poster">${cover(p.cover, 'cover-xl')}
                 <div class="poster-note"><p>${t('project.noPreview')}</p>
                 <a class="btn btn-primary btn-lg" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer nofollow">${icons.external}<span>${t('project.openProject')}</span></a></div></div></div>`
        }
      </div>
      ${p.hosted ? '' : `<p class="warn">${icons.external}${t('project.externalWarn')}</p>`}

    </div>

    <aside class="project-side">
      <div class="panel">
        <span class="chip ${p.hosted ? 'chip-live' : ''}">${p.hosted ? '<i class="dot"></i>' + t('project.hostedHere') : icons.external + t('project.hostedExternal')}</span>
        <h1 class="project-title">${esc(p.name)}</h1>
        <p class="lead-sm">${esc(p.tagline)}</p>
        <a href="${L('/u/' + u.handle)}" class="author">${avatar(u, 'sm')}<span><b>${esc(u.name)}</b><small class="muted">@${esc(u.handle)} · ${t('project.published')} ${ago(p.days, t)}</small></span></a>
        <div class="actions">
          <button class="btn btn-ghost" data-like>${icons.heart}<span>${t('project.like')}</span><b>${fmt(p.likes, lang)}</b></button>
          <button class="btn btn-ghost" data-share>${icons.share}<span>${t('project.share')}</span></button>
          <button class="btn btn-ghost btn-icon" data-soon title="${t('project.report')}">${icons.flag}</button>
        </div>
        <div class="kv"><span>${icons.play}${fmt(p.plays, lang)} ${t('card.plays')}</span><span>${t('categories.' + p.category)}</span></div>
      </div>

      <div class="panel">
        <h3>${t('project.about')}</h3>
        <p>${esc(p.description)}</p>
        <h3>${t('project.builtWith')}</h3>
        <div class="tools">${p.tools.map((x) => `<span class="tool">${esc(x)}</span>`).join('')}</div>
      </div>

      <div class="panel license lic-${p.license}">
        <h3>${t('project.license')}</h3>
        <div class="lic-badge"><span class="lic-dot"></span><b>${t('licenses.' + p.license + '.name')}</b></div>
        <p class="muted">${t('licenses.' + p.license + '.short')}</p>
        <h3>${t('project.source')}</h3>
        ${
          p.github
            ? `<a class="btn btn-ghost btn-sm" href="${esc(p.github)}" target="_blank" rel="noopener noreferrer nofollow">${icons.code}<span>${t('project.sourceOpen')}</span></a>`
            : `<p class="muted">${t('project.sourceClosed')}</p>`
        }
      </div>
    </aside>
    <div class="project-comments">
      <div class="panel">
        <h2>${t('project.comments')}</h2>
        <div class="comment-box">
          ${avatar({ name: '?', hue: 260 }, 'sm')}
          <textarea placeholder="${esc(t('project.commentPlaceholder'))}" rows="2"></textarea>
          <button class="btn btn-primary btn-sm" data-soon>${t('project.commentLogin')}</button>
        </div>
      </div>
    </div>
  </div>

  <div class="section">
    <div class="section-head"><h2>${t('project.more')} ${esc(u.name)}</h2></div>
    <div class="grid grid-3">${others.map((x) => card(x, ctx)).join('')}</div>
  </div>
</section>`;
}

/* ---------- Đăng dự án ---------- */
export function submit(ctx) {
  const { t } = ctx;
  return `
<section class="wrap page-head narrow">
  <h1>${t('submit.title')}</h1>
  <p class="lead">${t('submit.subtitle')}</p>
</section>
<section class="wrap narrow">
  <form class="submit-form" id="submit-form" novalidate>
    <div class="mode-tabs" role="tablist">
      <label class="mode glass"><input type="radio" name="mode" value="link" checked>
        <span class="mode-icon">${icons.link}</span><b>${t('submit.modeLink')}</b><small>${t('submit.modeLinkHint')}</small></label>
      <label class="mode glass"><input type="radio" name="mode" value="upload">
        <span class="mode-icon">${icons.upload}</span><b>${t('submit.modeUpload')}</b><small>${t('submit.modeUploadHint')}</small></label>
    </div>

    <div class="field" data-show="link">
      <label for="url">${t('submit.url')}</label>
      <input id="url" type="url" placeholder="${esc(t('submit.urlPlaceholder'))}">
    </div>
    <div class="field" data-show="upload" hidden>
      <div class="drop" id="drop">
        ${icons.upload}
        <b>${t('submit.dropTitle')}</b>
        <span class="muted">${t('submit.dropText')}</span>
        <label class="btn btn-ghost btn-sm">${t('submit.dropButton')}<input type="file" accept=".html,.htm,.zip" hidden id="file"></label>
        <span class="mono file-name" id="file-name"></span>
      </div>
      <p class="hint">${t('submit.noExe')}</p>
    </div>

    <div class="field-row">
      <div class="field"><label for="name">${t('submit.name')}</label><input id="name" maxlength="60" placeholder="${esc(t('submit.namePlaceholder'))}"></div>
      <div class="field"><label for="cat">${t('submit.category')}</label>
        <select id="cat">${CATEGORIES.map((c) => `<option value="${c}">${t('categories.' + c)}</option>`).join('')}</select></div>
    </div>
    <div class="field"><label for="tagline">${t('submit.tagline')}</label><input id="tagline" maxlength="120" placeholder="${esc(t('submit.taglinePlaceholder'))}"></div>
    <div class="field"><label for="desc">${t('submit.description')}</label><textarea id="desc" rows="4" placeholder="${esc(t('submit.descriptionPlaceholder'))}"></textarea></div>

    <div class="field">
      <label>${t('submit.tools')} <small class="muted">${t('submit.toolsHint')}</small></label>
      <div class="chips-select">${AI_TOOLS.map((x) => `<label class="chip-check"><input type="checkbox" value="${esc(x)}"><span>${esc(x)}</span></label>`).join('')}</div>
    </div>

    <div class="field">
      <label>${t('submit.license')} <small class="muted">${t('submit.licenseHint')}</small></label>
      <div class="lic-grid">
        ${LICENSES.map(
          (l, i) => `<label class="lic-opt lic-${l}"><input type="radio" name="license" value="${l}" ${i === 2 ? 'checked' : ''}>
            <span class="lic-dot"></span><b>${t('licenses.' + l + '.name')}</b><small>${t('licenses.' + l + '.short')}</small></label>`
        ).join('')}
      </div>
    </div>

    <div class="field-row">
      <div class="field"><label for="gh">${t('submit.github')}</label><input id="gh" type="url" placeholder="https://github.com/…"></div>
      <div class="field"><label for="cover">${t('submit.cover')}</label><input id="cover" type="file" accept="image/*"><p class="hint">${t('submit.coverHint')}</p></div>
    </div>

    <label class="agree"><input type="checkbox" id="agree"> <span>${t('submit.agree')}</span></label>
    <div class="form-foot">
      <p class="muted small">${t('submit.soon')}</p>
      <button class="btn btn-primary btn-lg" type="submit" data-soon>${icons.spark}<span>${t('submit.publish')}</span></button>
    </div>
  </form>
</section>`;
}

/* ---------- Hồ sơ ---------- */
export function profile(ctx, u) {
  const { lang, t } = ctx;
  const mine = projects.filter((p) => p.author === u.handle);
  return `
<section class="wrap profile-head">
  <div class="profile-banner" style="--h:${u.hue}"></div>
  <div class="profile-row">
    ${avatar(u, 'xl')}
    <div class="profile-info">
      <h1>${esc(u.name)}</h1>
      <p class="muted">@${esc(u.handle)} · ${t('profile.joined')} ${new Date(u.joined).toLocaleDateString(lang === 'en' ? 'en-US' : 'vi-VN', { month: 'long', year: 'numeric' })}</p>
      <p>${esc(u.bio)}</p>
      <div class="kv"><span><b>${mine.length}</b> ${t('profile.projects').toLowerCase()}</span><span><b>${fmt(u.followers, lang)}</b> ${t('profile.followers')}</span></div>
    </div>
    <button class="btn btn-primary" data-soon>${t('profile.follow')}</button>
  </div>
</section>
<section class="wrap section">
  <div class="section-head"><h2>${t('profile.showcase')}</h2></div>
  <div class="grid">${mine.map((p) => card(p, ctx)).join('')}</div>
</section>`;
}

/* ---------- Quy định (bản nháp) ---------- */
export function terms(ctx) {
  const { t } = ctx;
  const items = t('terms.items');
  return `
<section class="wrap page-head narrow"><h1>${t('terms.title')}</h1><p class="lead">${t('terms.intro')}</p></section>
<section class="wrap narrow terms">
  ${items.map(([h, p], i) => `<div class="panel" ${i === 4 ? 'id="report"' : ''}><h3>${esc(h)}</h3><p>${esc(p)}</p></div>`).join('')}
  <div class="panel" id="privacy"><h3>${t('footer.privacy')}</h3><p class="muted">${t('common.soon')}</p></div>
</section>`;
}

export function notFound(ctx) {
  const { lang, t } = ctx;
  return `<section class="wrap page-head narrow center nf"><div class="nf-code grad mono">404</div><h1>${t('common.notFoundTitle')}</h1><p class="lead">${t('common.notFoundText')}</p><a class="btn btn-primary" href="${href(lang, '/')}">${t('common.home')}</a></section>`;
}

export { users };
