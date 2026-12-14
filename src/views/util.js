export function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function fmt(n, lang) {
  return new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'vi-VN', { notation: n >= 10000 ? 'compact' : 'standard' }).format(n);
}

/** Điểm kèm đơn vị: "2.450 điểm", "12,5 giây", "cấp 7"… */
export function scoreText(t, lang, unit, v) {
  const n = new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'vi-VN', { maximumFractionDigits: 2 }).format(+v || 0);
  return t('lb.units.' + (unit || 'points'), { n });
}

export function ago(days, t) {
  return days === 0 ? t('common.today') : t('common.daysAgo', { n: days });
}

const CAT_EMOJI = { game: '🎮', web: '🌐', tool: '🛠️', education: '📚', app: '📱', software: '💻', ai: '🤖' };

/** Ảnh bìa: ảnh người dùng tải lên, hoặc tự tạo kiểu áp phích (dải màu + biểu tượng + tên dự án + loại) */
export function cover(p, size = '') {
  const c = p.cover || p;
  if (p.coverUrl) return `<div class="cover ${size}"><img src="${esc(p.coverUrl)}" alt="" loading="lazy"></div>`;
  const glyph = String(c.glyph || '✦');
  const long = [...glyph].length > 2 ? ' cover-glyph-long' : '';
  const cat = CAT_EMOJI[p.category] || '';
  return `<div class="cover cover-auto ${size}" style="--h1:${+c.a || 0};--h2:${+c.b || 0}"><span class="cover-grid"></span><span class="cover-orb cover-orb-a"></span><span class="cover-orb cover-orb-b"></span>
    ${cat ? `<span class="cover-cat" aria-hidden="true">${cat}</span>` : ''}
    <span class="cover-tile"><span class="cover-glyph${long}">${esc(glyph)}</span></span>
    ${p.name ? `<span class="cover-name">${esc(p.name)}</span>` : ''}</div>`;
}

export function avatar(u, size = '') {
  if (u.avatar) return `<img class="avatar ${size}" src="${esc(u.avatar)}" alt="" referrerpolicy="no-referrer" loading="lazy">`;
  const initials = String(u.name || '?')
    .split(' ')
    .filter(Boolean)
    .slice(-2)
    .map((w) => [...w][0])
    .join('')
    .toUpperCase();
  return `<span class="avatar ${size}" style="--h:${+u.hue || 0}" aria-hidden="true">${esc(initials)}</span>`;
}

export function timeAgo(ms, t) {
  const m = Math.floor((Date.now() - ms) / 60000);
  if (m < 1) return t('common.justNow');
  if (m < 60) return t('notif.minutesAgo', { n: m });
  const h = Math.floor(m / 60);
  if (h < 24) return t('notif.hoursAgo', { n: h });
  return t('common.daysAgo', { n: Math.floor(h / 24) });
}

export const icons = {
  github: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 .5a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2.1c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1.1-.7.1-.7.1-.7 1.2.1 1.9 1.2 1.9 1.2 1.1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-6 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0C17.3 4.7 18.3 5 18.3 5c.7 1.7.3 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .5z"/></svg>',
  bell: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>',
  play: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
  heart: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>',
  external: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 3h7v7M10 14L21 3M21 14v7H3V3h7"/></svg>',
  spark: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 2l2.2 6.3L20.5 10l-6.3 2.2L12 18.5l-2.2-6.3L3.5 10l6.3-1.7z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z" opacity=".6"/></svg>',
  upload: '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 16V4M6 10l6-6 6 6M4 20h16"/></svg>',
  link: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>',
  share: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>',
  flag: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 22V4s1-1 4-1 5 2 8 2 4-1 4-1v11s-1 1-4 1-5-2-8-2-4 1-4 1"/></svg>',
  expand: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>',
  search: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>',
  code: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 18l6-6-6-6M8 6l-6 6 6 6"/></svg>',
};
