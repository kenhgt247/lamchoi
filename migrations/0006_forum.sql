-- Diễn đàn: bài viết, trả lời, bình chọn, báo cáo
CREATE TABLE IF NOT EXISTS forum_posts (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  user_id TEXT NOT NULL,
  category TEXT NOT NULL,          -- ask | guide | prompt | tools | showcase
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  project_id TEXT,
  tags TEXT DEFAULT '[]',
  status TEXT DEFAULT 'live',      -- live | hidden
  pinned INTEGER DEFAULT 0,
  solved_reply_id TEXT,
  replies INTEGER DEFAULT 0,
  votes INTEGER DEFAULT 0,
  views INTEGER DEFAULT 0,
  last_activity_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_fp_cat ON forum_posts(category, last_activity_at);
CREATE INDEX IF NOT EXISTS idx_fp_activity ON forum_posts(last_activity_at);
CREATE INDEX IF NOT EXISTS idx_fp_user ON forum_posts(user_id);
CREATE TABLE IF NOT EXISTS forum_replies (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  body TEXT NOT NULL,
  votes INTEGER DEFAULT 0,
  status TEXT DEFAULT 'live',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_fr_post ON forum_replies(post_id, created_at);
CREATE TABLE IF NOT EXISTS forum_votes (
  user_id TEXT NOT NULL,
  target_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, target_id)
);
CREATE TABLE IF NOT EXISTS forum_reports (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL,
  reply_id TEXT,
  user_id TEXT,
  reason TEXT NOT NULL,
  resolved INTEGER DEFAULT 0,
  created_at INTEGER NOT NULL
);
