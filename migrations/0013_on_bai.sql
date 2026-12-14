-- Game ôn bài cho thầy cô: bộ câu hỏi (mã lớp) và kết quả học sinh
CREATE TABLE IF NOT EXISTS quiz_sets (
  code TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  style TEXT NOT NULL DEFAULT 'quiz',
  items TEXT NOT NULL,
  src TEXT DEFAULT '',
  n INTEGER NOT NULL DEFAULT 0,
  plays INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_quiz_sets_user ON quiz_sets(user_id, created_at);

CREATE TABLE IF NOT EXISTS quiz_results (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  style TEXT NOT NULL DEFAULT 'quiz',
  correct INTEGER NOT NULL,
  total INTEGER NOT NULL,
  secs INTEGER NOT NULL,
  wrong TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_quiz_results_code ON quiz_results(code, created_at);
