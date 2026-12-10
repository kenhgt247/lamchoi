-- Cài đặt chung của trang (VD: quảng cáo), lưu dạng khoá → JSON
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
