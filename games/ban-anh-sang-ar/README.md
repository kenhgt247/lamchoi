# Bắn Ánh Sáng / Photon Duel

Game laser 1v1 trên điện thoại. Chuyển VI / EN ở góc phải. Thử súng trong phòng tập hoặc tạo phòng rồi gửi mã cho một người chơi khác. Đứng ở chỗ trống và chỉ để đối thủ đồng ý tham gia xuất hiện trên camera.

Mobile 1v1 camera game with a local training range. Room codes expire after 20 minutes. Client-side MediaPipe uses jsDelivr and Google model hosting. Frames stay on the device. Zone estimates assume a single visible partner. The server applies cooldowns and damage but trusts the reported hit zone. Supplies rotate on screen. No world anchoring.

## Run from this directory

Node 22.13+ and Cloudflare Wrangler 4. Run node test.mjs for SQLite room tests. Create a separate D1 database with npx wrangler@4 d1 create photon-duel and set its ID in wrangler.jsonc. Apply npx wrangler@4 d1 migrations apply photon-duel --local then npx wrangler@4 dev. For a new HTTPS deployment apply the migrations with --remote and run npx wrangler@4 deploy. Use a separate Worker origin, not a subdirectory. The hosted preview uses a Vinext adapter for the same play() function.
