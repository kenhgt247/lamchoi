-- Bảng xếp hạng từng game + link thách đấu bạn bè
-- Mỗi người chơi giữ 1 dòng cho mỗi game: điểm cao nhất mọi lúc và điểm cao nhất tuần này.
-- (Mã cũng tự tạo các bảng này ở lần gửi điểm đầu tiên nếu chưa chạy file này.)
CREATE TABLE IF NOT EXISTS score_boards (
  project_id TEXT PRIMARY KEY,
  low INTEGER NOT NULL DEFAULT 0,
  unit TEXT NOT NULL DEFAULT 'points',
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS scores (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  player_key TEXT NOT NULL,
  user_id TEXT,
  name TEXT,
  best REAL NOT NULL,
  best_at INTEGER NOT NULL,
  week_key INTEGER NOT NULL,
  week_best REAL NOT NULL,
  week_at INTEGER NOT NULL,
  plays INTEGER NOT NULL DEFAULT 1,
  ip_hash TEXT,
  hidden INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_scores_player ON scores(project_id, player_key);
CREATE INDEX IF NOT EXISTS idx_scores_best ON scores(project_id, best);
CREATE INDEX IF NOT EXISTS idx_scores_week ON scores(project_id, week_key, week_best);
CREATE INDEX IF NOT EXISTS idx_scores_key ON scores(player_key);
CREATE INDEX IF NOT EXISTS idx_scores_ip ON scores(ip_hash, created_at);
