-- Sửa hồ sơ (link mạng xã hội, giữ tên tự đặt) + ảnh chia sẻ Facebook/Zalo
ALTER TABLE users ADD COLUMN links TEXT DEFAULT '{}';
ALTER TABLE users ADD COLUMN name_locked INTEGER DEFAULT 0;
ALTER TABLE projects ADD COLUMN og_key TEXT;
ALTER TABLE projects ADD COLUMN og_at INTEGER;
