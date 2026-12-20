# Bắn Ánh Sáng (bản Claude)

Bản riêng do Claude phát triển, tách khỏi bản ChatGPT (games/ban-anh-sang-ar) để so sánh.
Chạy hoàn toàn tĩnh (không cần server): đăng lên Làm Chơi bằng cách nén cả thư mục này thành .zip (index.html ở gốc).

- Ứng dụng cài được (PWA): manifest.webmanifest, icons/, sw.js (chơi được khi mất mạng sau lần mở đầu).
- Súng và tay 3D: fpv.mjs + models/ (nguồn và giấy phép trong models/CREDITS.md), three.js trong vendor/ (MIT).
- Đấu online (tạo phòng) cần server nên đang ẩn ở bản này.
- Mỗi lần sửa file: tăng VERSION trong sw.js để máy người chơi nhận bản mới.
