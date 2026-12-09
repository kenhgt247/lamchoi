-- Top tuần (lượt chạy theo ngày), thử thách tuần, làm lại (remix)
CREATE TABLE IF NOT EXISTS plays_daily (
  project_id TEXT NOT NULL,
  day TEXT NOT NULL,
  n INTEGER DEFAULT 0,
  PRIMARY KEY (project_id, day)
);
CREATE TABLE IF NOT EXISTS challenges (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  emoji TEXT DEFAULT '🏆',
  title_vi TEXT NOT NULL,
  title_en TEXT NOT NULL,
  desc_vi TEXT DEFAULT '',
  desc_en TEXT DEFAULT '',
  starts_at INTEGER NOT NULL,
  ends_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_likes_created ON likes(created_at);
CREATE INDEX IF NOT EXISTS idx_comments_created ON comments(created_at);
ALTER TABLE projects ADD COLUMN challenge_id TEXT;
ALTER TABLE projects ADD COLUMN remix_of TEXT;
