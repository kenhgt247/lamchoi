## Photon 10
Open /duel in landscape. VI/EN. Run node test.mjs with Node 22.13+.
- Solo and Zombie save per-device gear, XP and coins. Drag the armory model. Tap a pickup or aim for 700 ms. Drops use orientation, not room depth. PvP ignores purchased stats.
- Up to 6 players. Join in order red (A), blue (B), yellow (A), green (B), pink (A), cyan (B). Solid shirts and one visible player at a time. Pose and color estimates run locally and may be wrong. The server trusts client reports, enforces teams, timing and HP. Use with consenting friends.
- Opt-in solo highlight keeps the highest scoring segment (up to 10 seconds) locally, including camera when enabled, no microphone. Share or download manually on supported browsers.

## Earlier setup notes
# Bắn Ánh Sáng / Photon Duel

Game laser 1v1 trên điện thoại. Chuyển VI / EN ở góc phải. Thử súng trong phòng tập hoặc tạo phòng rồi gửi mã cho một người chơi khác. Đứng ở chỗ trống và chỉ để đối thủ đồng ý tham gia xuất hiện trên camera.

Mobile 1v1 camera game with a local training range. Room codes expire after 20 minutes. Client-side MediaPipe uses jsDelivr and Google model hosting. Frames stay on the device. Zone estimates assume a single visible partner. The server applies cooldowns and damage but trusts the reported hit zone. Supplies rotate on screen. No world anchoring.

## Run from this directory

Node 22.13+ and Cloudflare Wrangler 4. Run node test.mjs for SQLite room tests. Create a separate D1 database with npx wrangler@4 d1 create photon-duel and set its ID in wrangler.jsonc. Apply npx wrangler@4 d1 migrations apply photon-duel --local then npx wrangler@4 dev. For a new HTTPS deployment apply the migrations with --remote and run npx wrangler@4 deploy. Use a separate Worker origin, not a subdirectory. The hosted preview uses a Vinext adapter for the same play() function.

## V2 · Landscape
Xoay điện thoại ngang. Chọn Drone tấn công để chơi với camera hoặc cảnh giả lập. Kéo màn hình khi máy không có cảm biến. Giữ BẮN với VOLT 24, chạm ô súng hoặc vuốt ngang để đổi. Nút NẠP hoặc vuốt xuống để nạp. Chạm thùng tiếp tế hoặc ngắm vào thùng một giây. Trận 1v1 dùng nút tiếp tế.

90-second drone mode supports orientation-based aiming or drag, 2x zoom, evasion, combos and local best scores. The two weapon slots keep separate magazines with a shared reserve. Tilt and camera support depend on device permissions. No room geometry or floor detection.

## V3 · Săn drone 360°
Chọn Camera + xoay 360° hoặc 360° không camera. Cho phép chuyển động, xoay thử rồi hướng máy về trước và bấm Vào trận. Chấm vàng và âm thanh trái/phải chỉ vị trí tương đối của drone. Trong trận cảm biến, thao tác kéo không di chuyển mục tiêu. Chế độ tập bằng tay được tách riêng.

The motion check requires an actual heading change. Each round uses one fixed reference orientation, with integrated rate fallback. Radar is relative to the camera direction. No room mapping or positional tracking. A user gesture requests fullscreen on supported browsers. On iPhone use Safari → Share → Add to Home Screen → Open as Web App. Verify a full turn in both grips on physical devices. Run node test.mjs for simulated rotation, projection, inventory and room tests.
