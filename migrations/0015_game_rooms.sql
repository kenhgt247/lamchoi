-- Phòng chơi online của game trên <slug>.lamchoi.app (Bắn Ánh Sáng). Mỗi phòng tự hết hạn sau 20 phút.
CREATE TABLE IF NOT EXISTS game_rooms (
  code TEXT PRIMARY KEY,
  slug TEXT NOT NULL,
  data TEXT NOT NULL,
  rev INTEGER NOT NULL DEFAULT 0,
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS game_rooms_expires ON game_rooms (expires);
