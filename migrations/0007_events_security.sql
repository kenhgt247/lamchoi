-- Đo lường sự kiện, chống gian lận lượt chơi, phiên bản file dự án, ghim dự án lên hồ sơ
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  sid TEXT,
  user_id TEXT,
  device TEXT,
  path TEXT,
  ref TEXT,
  slug TEXT,
  data TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_events_name ON events(name, created_at);
CREATE INDEX IF NOT EXISTS idx_events_created ON events(created_at);
CREATE TABLE IF NOT EXISTS plays_seen (
  project_id TEXT NOT NULL,
  day TEXT NOT NULL,
  who TEXT NOT NULL,
  PRIMARY KEY (project_id, day, who)
);
ALTER TABLE projects ADD COLUMN files_ver INTEGER;
ALTER TABLE users ADD COLUMN pinned_project_id TEXT;
