-- Đổi địa chỉ dự án: file giữ nguyên chỗ cũ (files_slug), link cũ tự chuyển sang link mới
ALTER TABLE projects ADD COLUMN files_slug TEXT;
CREATE TABLE IF NOT EXISTS slug_redirects (
  old_slug TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_slug_redirects_project ON slug_redirects(project_id, created_at);
