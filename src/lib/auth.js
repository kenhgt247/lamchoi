// Đăng nhập bằng Google + phiên đăng nhập lưu trong D1
import { track, bg } from './events.js';
import { newId, newToken, now, getCookie, setCookie, redirect, slugify, hashHue } from './util.js';

const SESSION_DAYS = 30;
export const RESERVED = new Set(['admin', 'api', 'auth', 'me', 'lamchoi', 'www', 'support', 'help', 'root', 'system']);

export async function currentUser(request, env) {
  const token = getCookie(request, 'lc_sess');
  if (!token) return null;
  const u = await env.DB.prepare(
    'SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires_at > ?'
  )
    .bind(token, now())
    .first();
  if (!u || u.banned) return null;
  const admins = String(env.ADMIN_EMAILS || '').toLowerCase().split(/[,\s]+/).filter(Boolean);
  // Ba cấp: Chủ sở hữu (ADMIN_EMAILS) > Quản trị viên > Kiểm duyệt viên
  u.isOwner = admins.includes(String(u.email).toLowerCase());
  u.isAdmin = u.isOwner || !!u.is_admin || u.role === 'admin';
  u.isMod = u.isAdmin || u.role === 'mod';
  return u;
}

function safeNext(next) {
  return typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') ? next : '/';
}

export function startGoogle(request, env) {
  const url = new URL(request.url);
  if (!env.GOOGLE_CLIENT_ID) return new Response('Chưa cấu hình GOOGLE_CLIENT_ID', { status: 500 });
  const state = newToken();
  const next = safeNext(url.searchParams.get('next'));
  const auth = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  auth.search = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: `${url.origin}/auth/google/callback`,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });
  return redirect(auth.toString(), 302, { 'set-cookie': setCookie('lc_oauth', `${state}|${next}`, { maxAge: 600 }) });
}

export async function finishGoogle(request, env, ctx) {
  const url = new URL(request.url);
  const saved = getCookie(request, 'lc_oauth') || '';
  const [state, next] = saved.split('|');
  if (!state || state !== url.searchParams.get('state') || !url.searchParams.get('code')) {
    return redirect('/?login=failed');
  }
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code: url.searchParams.get('code'),
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: `${url.origin}/auth/google/callback`,
      grant_type: 'authorization_code',
    }),
  });
  if (!res.ok) return redirect('/?login=failed');
  const tok = await res.json();
  // id_token nhận trực tiếp từ Google qua HTTPS nên đọc phần nội dung là đủ tin cậy
  // Giải mã base64url rồi đọc theo UTF-8 để giữ đúng dấu tiếng Việt (atob chỉ trả về byte)
  const b64 = tok.id_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  const bytes = Uint8Array.from(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4)), (c) => c.charCodeAt(0));
  const payload = JSON.parse(new TextDecoder().decode(bytes));
  if (!payload.sub || payload.aud !== env.GOOGLE_CLIENT_ID) return redirect('/?login=failed');
  const user = await upsertUser(env, {
    sub: payload.sub,
    email: payload.email || '',
    name: payload.name || (payload.email || 'Bạn mới').split('@')[0],
    picture: payload.picture || null,
  });
  if (user.isNew) bg(ctx, track(env, request, 'signup', { user }));
  return createSession(env, user.id, safeNext(next));
}

export async function upsertUser(env, { sub, email, name, picture }) {
  const existing = await env.DB.prepare('SELECT * FROM users WHERE google_sub = ?').bind(sub).first();
  if (existing) {
    // Lấy lại tên mới nhất từ Google, trừ khi người dùng đã tự đổi tên trong hồ sơ
    await env.DB.prepare('UPDATE users SET email = ?, avatar_url = ?, name = CASE WHEN name_locked = 1 THEN name ELSE ? END WHERE id = ?')
      .bind(email, picture, name.slice(0, 60), existing.id)
      .run();
    return existing;
  }
  let base = slugify(email.split('@')[0] || name, 20).replace(/-/g, '.') || 'ban';
  if (RESERVED.has(base)) base += '.lc';
  let handle = base;
  for (let i = 2; await env.DB.prepare('SELECT 1 FROM users WHERE handle = ?').bind(handle).first(); i++) handle = `${base}${i}`;
  const user = { id: newId(), handle, isNew: true };
  await env.DB.prepare(
    'INSERT INTO users (id, google_sub, email, name, handle, avatar_url, hue, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  )
    .bind(user.id, sub, email, name.slice(0, 60), handle, picture, hashHue(sub), now())
    .run();
  return user;
}

export async function createSession(env, userId, next = '/') {
  const token = newToken();
  await env.DB.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)')
    .bind(token, userId, now() + SESSION_DAYS * 864e5)
    .run();
  const secure = env.DEV_LOGIN !== '1';
  return new Response(null, {
    status: 302,
    headers: [
      ['location', next],
      ['set-cookie', setCookie('lc_sess', token, { maxAge: SESSION_DAYS * 86400, secure })],
      ['set-cookie', setCookie('lc_oauth', '', { maxAge: 0, secure })],
    ],
  });
}

export async function logout(request, env) {
  const token = getCookie(request, 'lc_sess');
  if (token) await env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(token).run();
  return redirect('/', 302, { 'set-cookie': setCookie('lc_sess', '', { maxAge: 0, secure: env.DEV_LOGIN !== '1' }) });
}
