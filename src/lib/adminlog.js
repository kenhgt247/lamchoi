// Nhật ký thao tác quản trị: ai làm gì, lúc nào (để nhiều người cùng quản lý vẫn minh bạch)
export async function logAction(env, user, action, target) {
  try {
    await env.DB.prepare('INSERT INTO admin_log (user_id, action, target, created_at) VALUES (?, ?, ?, ?)')
      .bind(user.id, action, String(target || '').slice(0, 120), Date.now()).run();
  } catch (e) {} // lỗi ghi nhật ký không làm hỏng thao tác chính
}

export async function recentLog(env, limit = 40) {
  const { results } = await env.DB.prepare(
    'SELECT l.action, l.target, l.created_at, u.handle, u.name FROM admin_log l LEFT JOIN users u ON u.id = l.user_id ORDER BY l.id DESC LIMIT ?'
  ).bind(limit).all();
  return results;
}

/** Danh sách người có quyền quản lý */
export async function staffList(env) {
  const { results } = await env.DB.prepare(
    "SELECT id, handle, name, email, avatar_url, role, is_admin FROM users WHERE role IN ('admin', 'mod') OR is_admin = 1 ORDER BY role, created_at"
  ).all();
  return results;
}
