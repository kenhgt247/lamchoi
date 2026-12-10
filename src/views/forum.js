import { esc, fmt, avatar, icons, timeAgo } from './util.js';
import { href } from '../i18n/index.js';
import { FORUM_CATS, FORUM_EMOJI } from '../data/forum.js';
import { renderMarkdown } from '../lib/markdown.js';

const md = (t, s) => renderMarkdown(s, { copyLabel: t('forum.copyCode') });

function catChip(t, c, L) {
  return `<a class="f-cat f-cat-${c}" href="${L('/forum')}?cat=${c}">${FORUM_EMOJI[c]} ${t('forum.cats.' + c)}</a>`;
}

function postRow(t, L, p) {
  const solved = p.category === 'ask' && p.solvedReplyId;
  return `<article class="f-row${p.pinned ? ' pinned' : ''}">
    <div class="f-stats">
      <span class="f-stat"><b>${p.votes}</b><small>${t('forum.votes')}</small></span>
      <span class="f-stat ${solved ? 'solved' : p.replies ? 'has' : ''}"><b>${p.replies}</b><small>${solved ? '✓ ' : ''}${t('forum.replies')}</small></span>
    </div>
    <div class="f-main">
      <a class="f-title" href="${L('/forum/' + p.slug)}">${p.pinned ? '📌 ' : ''}${esc(p.title)}</a>
      <div class="f-meta">
        <span class="f-mini${solved ? ' solved' : ''}">▲ ${p.votes} · 💬 ${p.replies}${solved ? ' ✓' : ''}</span>
        ${catChip(t, p.category, L)}
        ${p.tags.map((x) => `<a class="f-tag" href="${L('/forum')}?q=${encodeURIComponent(x)}">#${esc(x)}</a>`).join('')}
        <span class="f-by">${avatar(p.author, 'xs')}<a href="${L('/u/' + p.author.handle)}">${esc(p.author.name)}</a> · ${timeAgo(p.lastActivity, t)}</span>
      </div>
    </div>
  </article>`;
}

export function forumIndex(ctx, { posts, more, cat, sort, q, counts, page }) {
  const { t, lang } = ctx;
  const L = (x) => href(lang, x);
  const qs = (o) => {
    const p = new URLSearchParams({ ...(cat ? { cat } : {}), ...(sort !== 'active' ? { sort } : {}), ...(q ? { q } : {}), ...o });
    for (const [k, v] of [...p]) if (!v) p.delete(k);
    const s = p.toString();
    return s ? '?' + s : '';
  };
  return `
<section class="wrap page-head">
  <div class="f-head">
    <div><h1>💬 ${t('forum.title')}</h1><p class="lead">${t('forum.lead')}</p></div>
    <a class="btn btn-primary btn-lg" href="${L('/forum/new')}${cat ? '?cat=' + cat : ''}">${icons.spark}<span>${t('forum.newPost')}</span></a>
  </div>
</section>
<section class="wrap section-tight f-layout">
  <aside class="f-side">
    <a class="f-side-link${!cat ? ' on' : ''}" href="${L('/forum')}">🗂 ${t('forum.all')}</a>
    ${FORUM_CATS.map((c) => `<a class="f-side-link${cat === c ? ' on' : ''}" href="${L('/forum')}?cat=${c}">${FORUM_EMOJI[c]} ${t('forum.cats.' + c)} <small>${counts[c] || 0}</small></a>`).join('')}
    <p class="muted small f-side-note">${t('forum.sideNote')}</p>
  </aside>
  <div class="f-content">
    <form class="toolbar f-toolbar" method="get">
      ${cat ? `<input type="hidden" name="cat" value="${cat}">` : ''}
      <label class="search">${icons.search}<input name="q" type="search" value="${esc(q)}" placeholder="${esc(t('forum.search'))}"></label>
      <div class="seg">
        ${['active', 'new', 'top', 'unsolved'].map((s) => `<a href="${qs({ sort: s === 'active' ? '' : s, page: '' })}" class="${sort === s ? 'on' : ''}">${t('forum.sort_' + s)}</a>`).join('')}
      </div>
    </form>
    <div class="f-cats-mobile">${FORUM_CATS.map((c) => `<a class="cat-pill${cat === c ? ' on' : ''}" href="${L('/forum')}?cat=${c}">${FORUM_EMOJI[c]} ${t('forum.cats.' + c)}</a>`).join('')}</div>
    <div class="f-list panel">
      ${posts.length ? posts.map((p) => postRow(t, L, p)).join('') : `<div class="f-empty"><p class="muted">${q ? t('forum.noResult') : t('forum.empty')}</p><a class="btn btn-primary" href="${L('/forum/new')}">${t('forum.newPost')}</a></div>`}
    </div>
    ${page > 1 || more ? `<div class="pager">${page > 1 ? `<a class="btn btn-ghost btn-sm" href="${qs({ page: page - 1 > 1 ? page - 1 : '' })}">← ${t('forum.prev')}</a>` : ''}${more ? `<a class="btn btn-ghost btn-sm" href="${qs({ page: page + 1 })}">${t('forum.next')} →</a>` : ''}</div>` : ''}
  </div>
</section>`;
}

function voteBtn(t, id, votes, voted, own) {
  return `<button class="vote${voted ? ' on' : ''}" data-vote="${id}" ${own ? 'disabled' : ''} title="${t('forum.voteHint')}"><span>▲</span><b>${votes}</b></button>`;
}

export function forumPost(ctx, { post: p, replies, voted, user, project }) {
  const { t, lang } = ctx;
  const L = (x) => href(lang, x);
  const isAuthor = user && user.id === p.userId;
  const canEdit = isAuthor || user?.isAdmin; // sửa bài: tác giả hoặc quản trị viên
  const canMod = canEdit || user?.isMod; // xoá bài: thêm cả kiểm duyệt viên
  const solved = replies.find((r) => r.id === p.solvedReplyId);
  const ordered = solved ? [solved, ...replies.filter((r) => r !== solved)] : replies;
  return `
<section class="wrap narrow-ish f-post" data-slug="${esc(p.slug)}">
  <a href="${L('/forum')}?cat=${p.category}" class="back muted">← ${FORUM_EMOJI[p.category]} ${t('forum.cats.' + p.category)}</a>
  ${p.status !== 'live' ? `<p class="warn">${t('forum.hiddenNote')}</p>` : ''}
  <article class="panel f-article">
    <div class="f-article-head">
      ${voteBtn(t, p.id, p.votes, voted.has(p.id), isAuthor)}
      <div>
        <h1>${esc(p.title)}</h1>
        <div class="f-meta">${catChip(t, p.category, L)}${p.category === 'ask' ? (p.solvedReplyId ? `<span class="chip chip-live">✓ ${t('forum.solved')}</span>` : `<span class="chip">${t('forum.open')}</span>`) : ''}
          ${p.tags.map((x) => `<a class="f-tag" href="${L('/forum')}?q=${encodeURIComponent(x)}">#${esc(x)}</a>`).join('')}</div>
      </div>
    </div>
    <div class="f-author">${avatar(p.author, 'sm')}<div><a href="${L('/u/' + p.author.handle)}"><b>${esc(p.author.name)}</b></a><small class="muted">${timeAgo(p.createdAt, t)}${p.updatedAt > p.createdAt + 60000 ? ' · ' + t('forum.edited') : ''} · 👁 ${fmt(p.views, lang)}</small></div></div>
    <div class="md">${md(t, p.body)}</div>
    ${project ? `<a class="f-project" href="${L('/p/' + project.slug)}">${icons.play}<span><small class="muted">${t('forum.attached')}</small><b>${esc(project.name)}</b></span></a>` : ''}
    <div class="f-actions">
      <button class="link-btn" data-share>${t('project.share')}</button>
      <button class="link-btn" data-freport="">${t('project.report')}</button>
      ${canEdit ? `<a class="link-btn" href="${L('/forum/' + p.slug + '/edit')}">${t('forum.edit')}</a>` : ''}${canMod ? `<button class="link-btn danger" data-fdelete>${t('forum.delete')}</button>` : ''}
    </div>
  </article>

  <h2 class="f-replies-title" id="replies">${replies.length} ${t('forum.replies')}</h2>
  ${ordered.map((r) => `
  <article class="panel f-reply${r.id === p.solvedReplyId ? ' accepted' : ''}" id="r-${r.id}">
    <div class="f-reply-side">${voteBtn(t, r.id, r.votes, voted.has(r.id), user && user.id === r.userId)}
      ${r.id === p.solvedReplyId ? `<span class="accepted-mark" title="${t('forum.accepted')}">✓</span>` : ''}</div>
    <div class="f-reply-main">
      ${r.id === p.solvedReplyId ? `<p class="accepted-label">✓ ${t('forum.accepted')}</p>` : ''}
      <div class="f-author">${avatar(r.author, 'sm')}<div><a href="${L('/u/' + r.author.handle)}"><b>${esc(r.author.name)}</b></a>${r.userId === p.userId ? ` <span class="op">${t('forum.op')}</span>` : ''}<small class="muted">${timeAgo(r.createdAt, t)}</small></div></div>
      <div class="md">${md(t, r.body)}</div>
      <div class="f-actions">
        ${p.category === 'ask' && canEdit ? `<button class="link-btn ok" data-solve="${r.id}">${r.id === p.solvedReplyId ? t('forum.unaccept') : t('forum.accept')}</button>` : ''}
        <button class="link-btn" data-freport="${r.id}">${t('project.report')}</button>
        ${user && (user.id === r.userId || user.isMod) ? `<button class="link-btn danger" data-rdelete="${r.id}">${t('forum.delete')}</button>` : ''}
      </div>
    </div>
  </article>`).join('')}

  <div class="panel f-reply-form">
    ${
      !user
        ? `<p>${t('forum.loginToReply')}</p><a class="btn btn-primary" href="${esc(ctx.loginHref)}">${t('nav.login')}</a>`
        : p.status !== 'live'
        ? ''
        : `<h3>${t('forum.yourReply')}</h3>${editorBox(t, 'reply-body', '', t('forum.replyPlaceholder'))}
           <p class="form-error" id="form-error"></p>
           <button class="btn btn-primary" id="send-reply">${t('forum.sendReply')}</button>`
    }
  </div>
</section>
<dialog class="modal" id="freport-dialog">
  <form method="dialog" id="freport-form">
    <h3>${t('project.report')}</h3>
    ${['spam', 'scam', 'adult', 'rude', 'other'].map((r, i) => `<label class="radio"><input type="radio" name="reason" value="${r}" ${i === 0 ? 'checked' : ''}> ${t('forum.reasons.' + r)}</label>`).join('')}
    <div class="modal-foot"><button class="btn btn-ghost" value="cancel">${t('common.cancel')}</button><button class="btn btn-primary" value="send">${t('project.reportSend')}</button></div>
  </form>
</dialog>`;
}

function editorBox(t, id, value, placeholder) {
  return `<div class="editor" data-editor="${id}">
    <div class="ed-tabs"><button type="button" class="on" data-tab="write">${t('forum.write')}</button><button type="button" data-tab="preview">${t('forum.preview')}</button></div>
    <div class="ed-bar">
      <button type="button" data-md="**|**" title="${t('forum.tb_bold')}"><b>B</b></button>
      <button type="button" data-md="*|*" title="${t('forum.tb_italic')}"><i>I</i></button>
      <button type="button" data-md="\`|\`" title="${t('forum.tb_code')}" class="mono">\`c\`</button>
      <button type="button" data-md="\n\`\`\`\n|\n\`\`\`\n" title="${t('forum.tb_codeblock')}" class="mono">&lt;/&gt;</button>
      <button type="button" data-md="[|](https://)" title="${t('forum.tb_link')}">🔗</button>
      <button type="button" data-md="\n- |" title="${t('forum.tb_list')}">•</button>
      <label class="ed-img" title="${t('forum.tb_image')}">🖼<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden></label>
    </div>
    <textarea id="${id}" rows="10" maxlength="20000" placeholder="${esc(placeholder)}">${esc(value)}</textarea>
    <div class="md ed-preview" hidden></div>
    <p class="hint">${t('forum.mdHint')}</p>
  </div>`;
}

export function forumEditor(ctx, { post = null, cat = 'ask', myProjects = [] }) {
  const { t, lang } = ctx;
  const L = (x) => href(lang, x);
  const v = post || { category: cat, title: '', body: '', tags: [], projectSlug: '' };
  return `
<section class="wrap page-head narrow">
  <a href="${L(post ? '/forum/' + post.slug : '/forum')}" class="back muted">← ${t('forum.title')}</a>
  <h1>${post ? t('forum.editTitle') : t('forum.newPost')}</h1>
</section>
<section class="wrap narrow">
  <form class="submit-form" id="forum-form" data-slug="${post ? esc(post.slug) : ''}" novalidate>
    <div class="field"><label>${t('forum.category')}</label>
      <div class="f-cat-pick">${FORUM_CATS.map((c) => `<label class="lic-opt"><input type="radio" name="category" value="${c}" ${v.category === c ? 'checked' : ''}><b>${FORUM_EMOJI[c]} ${t('forum.cats.' + c)}</b><small>${t('forum.catHint.' + c)}</small></label>`).join('')}</div>
    </div>
    <div class="field"><label for="f-title">${t('forum.postTitle')}</label><input id="f-title" name="title" maxlength="150" required value="${esc(v.title)}" placeholder="${esc(t('forum.titlePlaceholder'))}"></div>
    <div class="field"><label>${t('forum.content')}</label>${editorBox(t, 'f-body', v.body, t('forum.bodyPlaceholder'))}</div>
    <div class="field-row">
      <div class="field"><label for="f-tags">${t('forum.tags')}</label><input id="f-tags" name="tags" value="${esc(v.tags.join(', '))}" placeholder="game, sua-loi, claude"></div>
      <div class="field"><label for="f-project">${t('forum.attachProject')}</label>
        <select id="f-project" name="project"><option value="">—</option>${myProjects.map((p) => `<option value="${esc(p.slug)}" ${v.projectSlug === p.slug ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>
    </div>
    <div class="form-foot">
      <p class="form-error" id="form-error"></p>
      <button class="btn btn-primary btn-lg" type="submit" id="publish">${post ? t('edit.save') : t('forum.publish')}</button>
    </div>
  </form>
</section>`;
}

export function forumHomeSection(ctx, posts) {
  const { t, lang } = ctx;
  const L = (x) => href(lang, x);
  if (!posts.length) return '';
  return `<section class="wrap section">
  <div class="section-head"><h2>💬 ${t('forum.homeTitle')}</h2><a href="${L('/forum')}" class="see-all">${t('home.seeAll')} →</a></div>
  <div class="f-list panel">${posts.map((p) => postRow(t, L, p)).join('')}</div>
</section>`;
}
