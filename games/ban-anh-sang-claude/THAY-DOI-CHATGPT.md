# Bắn Ánh Sáng · Bản so sánh ChatGPT

Nhánh `chatgpt-ban-anh-sang` tách từ `claude-ban-anh-sang` tại `b794629a8b74ede2ecb861a22a0b580d97dfed88`. Mục tiêu là 30 giây đầu của Săn 360° → Zombie → Camera + xoay 360°. Giữ nguyên Three.js r179, tài sản có sẵn và cách chạy ES module. Chưa triển khai lên tên miền đang chơi.

## Cách chơi và lý do thay đổi

| Tệp | Thay đổi và mục đích |
|---|---|
| cadence.mjs, duel.mjs | VECTOR và M4A1 ở trận xử lý cục bộ dùng đồng hồ riêng khi giữ BẮN. Mỗi viên được luật gốc chấp nhận sẽ cập nhật mốc tiếp theo theo cấp súng. Chỉ bù tối đa 400 ms và 5 viên mỗi lần để tránh xả cả băng sau khi treo. Các viên bù dùng kết quả ngắm gần nhất. Đấu trực tuyến giữ cơ chế gửi yêu cầu cũ. |
| duel.mjs, fpv.mjs | Giới hạn số điểm ảnh của lớp phủ Zombie và hình súng. Sau hai khoảng đo liên tiếp dưới 28 FPS trong trận Zombie, hạ độ phân giải một lần cho đến trận mới. Không thay độ phân giải luồng camera. Tránh tạo lại hình nút đổi súng mỗi lần đạn giảm. |
| fpv.mjs, feedback.mjs, duel.mjs | Tinh chỉnh nhịp thở, quán tính, độ giật và hồi. Chạm ⇄ để hạ khẩu cũ và rút khẩu mới. Giữ ⇄ khoảng 0,42 giây để xem súng khi chơi đơn. Bắn hoặc nạp sẽ ngắt động tác xem. |
| fpv.mjs | Tách các tam giác băng đạn của AK-47, VECTOR và M4A1 từ GLB hiện có, đồng bộ chuyển động với tay trái. Nếu thay GLB cần kiểm tra lại dải chỉ số. Các mẫu khác giữ kiểu nạp mô phỏng. Khi thiếu WebGL, hình thay thế không thể hiện đầy đủ động tác 3D. |
| terrain.mjs, field.mjs | Ước lượng vùng trúng theo tọa độ trên ảnh. Ngực bị đẩy lùi, vai xoay theo bên trúng, chân khuỵu và chậm khoảng 0,92 giây. Hai lần trúng cách nhau dưới 420 ms gây loạng choạng. Bốn biến thể dáng nghiêng, nhịp, tốc độ và khung đứng giúp phân biệt quái cùng đợt. |
| index.html, arena.css, duel.mjs | ĐẨY xuất hiện cạnh BẮN khi Zombie phía trước ở trong tầm 3,1 đơn vị game. Đẩy ngắt cú vồ của mục tiêu, không gây sát thương, hồi 2,2 giây. Quái lớn lùi ít hơn. Nút ẩn trong khi nạp hoặc đổi súng. |
| duel.mjs, index.html, sw.js | Đồng bộ tên VECTOR và sức chứa sau nâng cấp. Phiên bản bộ nhớ đệm bas-c51. Đã cập nhật tham số phiên bản ở các điểm nhập và thêm cadence.mjs vào danh sách ngoại tuyến. |

## Kiểm thử ngày 21/12/2026

- Môi trường Linux x86_64, Node.js 24.24.0. Chạy `node --test combat.test.mjs` từ thư mục game. Đạt 8/8 bài, gồm 30 giây mô phỏng ở 3, 5, 15, 30, 60 và 120 FPS với băng đạn mở rộng chỉ trong phép thử để đo nhịp của VECTOR và M4A1 ở cấp tốc độ 0 và 5. Các bài còn lại kiểm tra nạp, hết đạn, dáng đi, phản ứng và khoảng lùi. Các mức FPS là đầu vào giả lập.
- Đã kiểm tra cú pháp các mô-đun và sw.js. Mô phỏng riêng vòng lặp với DOM, camera, thời gian và bộ vẽ giả lập ở 390 × 844 và 844 × 390. Qua đợt Zombie đầu tiên ở cả hai kích thước, kiểm tra nút ĐẨY, thử đổi súng, bắn và nạp ở trường bắn, khởi chạy Drone. Dùng GLTFLoader thực đọc tám GLB và kiểm tra vị trí ba băng đạn ở đầu, giữa và cuối thao tác nạp. Chưa kiểm tra hình ảnh kết xuất trên GPU.
- Chưa thử trên iPhone hoặc Android thật. Trình duyệt thử nghiệm không truy cập được máy chủ nội bộ. Chưa đo FPS, độ trễ cảm biến, độ nóng, âm thanh, rung hoặc camera thật. Chưa xác nhận đấu mạng, săn chung, lưu clip, bảng xếp hạng và cập nhật ngoại tuyến xuyên suốt trên máy chủ thật.

## Đối chiếu trên thiết bị

1. Dùng hai địa chỉ HTTPS riêng cho hai nhánh để tránh dùng chung cache và hồ sơ. Bản này hiện v2.8 GPT trong menu tạm dừng.
2. Trên cùng điện thoại, chọn cùng khẩu và cấp nâng cấp. Chơi Zombie có camera 30 giây mỗi lượt, thử cả dọc và ngang. So sánh FPS trong menu tạm dừng, số viên tiêu hao khi giữ BẮN 2 giây và cảm giác xoay ngắm. Lặp lại khi bật quay clip.
3. Thử ngắm 2×, bắn vai, chân, thân, giữ ⇄, đổi nhanh, nạp và ĐẨY khi báo đỏ. Thử chuyển ứng dụng khi giữ BẮN rồi quay lại, xác nhận không tự bắn.
4. Kiểm tra đấu phòng, săn chung, phát lại clip, bảng điểm và tải lại ngoại tuyến trước khi cân nhắc sử dụng chính thức.
