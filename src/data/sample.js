// Dữ liệu mẫu để xem giao diện. Bản sau sẽ thay bằng cơ sở dữ liệu thật (Cloudflare D1).
// Nội dung dự án do người dùng viết nên chỉ có 1 ngôn ngữ, giao diện xung quanh thì đổi theo ngôn ngữ.

// Đã bỏ dự án mẫu: Làm Chơi chỉ hiện dự án thật.
export const users = [];
export const projects = [];

export const AI_TOOLS = ['Claude', 'ChatGPT', 'Gemini', 'Cursor', 'Lovable', 'Bolt', 'v0', 'Replit', 'Copilot', 'FlutterFlow', 'DeepSeek', 'Khác'];
export const CATEGORIES = ['game', 'web', 'tool', 'education', 'app', 'software', 'ai'];
export const LICENSES = ['view', 'personal', 'remix', 'commercial', 'contact'];

export function getUser(handle) {
  return users.find((u) => u.handle === handle);
}
export function getProject(slug) {
  return projects.find((p) => p.slug === slug);
}
