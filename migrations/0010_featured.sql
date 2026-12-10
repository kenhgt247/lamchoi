-- Tuyển chọn: thời điểm dự án được ban quản trị chọn (NULL = chưa chọn)
ALTER TABLE projects ADD COLUMN featured_at INTEGER;
CREATE INDEX IF NOT EXISTS idx_projects_featured ON projects(featured_at);
