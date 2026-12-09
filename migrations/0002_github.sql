-- Kết nối GitHub: mã tự động cập nhật (lưu dạng băm) và repo nguồn
ALTER TABLE projects ADD COLUMN deploy_token_hash TEXT;
ALTER TABLE projects ADD COLUMN github_repo TEXT;
ALTER TABLE projects ADD COLUMN deployed_at INTEGER;
