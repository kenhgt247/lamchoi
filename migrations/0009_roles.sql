-- Phân quyền: 'admin' = Quản trị viên, 'mod' = Kiểm duyệt viên. Chủ sở hữu vẫn xác định bằng ADMIN_EMAILS.
ALTER TABLE users ADD COLUMN role TEXT;
-- Nhật ký thao tác quản trị: ai làm gì, lúc nào
CREATE TABLE IF NOT EXISTS admin_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_admin_log_created ON admin_log(created_at);
