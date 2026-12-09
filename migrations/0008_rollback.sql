-- Giữ lại 1 phiên bản trước để "Quay lại bản trước"
ALTER TABLE projects ADD COLUMN prev_ver INTEGER;
CREATE TABLE IF NOT EXISTS report_seen ( project_id TEXT NOT NULL, who TEXT NOT NULL, day TEXT NOT NULL, PRIMARY KEY (project_id, who) );
CREATE INDEX IF NOT EXISTS idx_report_seen_who ON report_seen(who, day);
