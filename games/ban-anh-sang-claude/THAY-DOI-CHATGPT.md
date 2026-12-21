# Bắn Ánh Sáng 2.9 · Tư thế tay và súng

Nhánh `chatgpt-ban-anh-sang` đã cập nhật thẳng đến `c9d3a3e` trước khi chỉnh tư thế. [So sánh mã với Claude](https://github.com/kenhgt247/lamchoi/compare/claude-ban-anh-sang...chatgpt-ban-anh-sang).

**Cách đọc ảnh** — Cột mẫu được tách từ tấm sáu tư thế của bố. Hai cột còn lại là khung kiểm thử CPU từ mô hình GLB, xương tay, góc nhìn và phép chiếu của `fpv.mjs`. Bấm ảnh để phóng to. Các ảnh chỉ nằm trong tài liệu, game không tải chúng.

**Giới hạn** — Trình duyệt thử không có WebGL 2. Thỏ dùng Three.js r179 trên Node để tính tư thế rồi dựng hình bằng Blender Cycles trên CPU. Nền xám giúp nhìn khoảng trống. Ảnh bỏ qua lớp kính mờ, chấm đỏ và giao diện 2D, hiệu ứng nhuộm găng và ánh sáng WebGL. Chưa kiểm tra trực tiếp trên điện thoại, camera thật hay đo FPS.

## Dọc · 390 × 844

| Nhịp | Mẫu | AK | M4 |
|---|---|---|---|
| 01 · Cầm thường | ![ref Cầm thường](docs/poses/ref-01.jpg) | ![ak Cầm thường](docs/poses/ak-01-v.jpg) | ![m4 Cầm thường](docs/poses/m4-01-v.jpg) |
| 02 · Ngắm | ![ref Ngắm](docs/poses/ref-02.jpg) | ![ak Ngắm](docs/poses/ak-02-v.jpg) | ![m4 Ngắm](docs/poses/m4-02-v.jpg) |
| 03 · Rút băng sang trái | ![ref Rút băng sang trái](docs/poses/ref-03.jpg) | ![ak Rút băng sang trái](docs/poses/ak-03-v.jpg) | ![m4 Rút băng sang trái](docs/poses/m4-03-v.jpg) |
| 04 · Đã lắp, vỗ thân súng | ![ref Đã lắp, vỗ thân súng](docs/poses/ref-04.jpg) | ![ak Đã lắp, vỗ thân súng](docs/poses/ak-04-v.jpg) | ![m4 Đã lắp, vỗ thân súng](docs/poses/m4-04-v.jpg) |
| 05 · Hạ súng | ![ref Hạ súng](docs/poses/ref-05.jpg) | ![ak Hạ súng](docs/poses/ak-05-v.jpg) | ![m4 Hạ súng](docs/poses/m4-05-v.jpg) |
| 06 · Xem súng | ![ref Xem súng](docs/poses/ref-06.jpg) | ![ak Xem súng](docs/poses/ak-06-v.jpg) | ![m4 Xem súng](docs/poses/m4-06-v.jpg) |

## Ngang · 844 × 390

| Nhịp | Mẫu | AK | M4 |
|---|---|---|---|
| 01 · Cầm thường | ![ref Cầm thường](docs/poses/ref-01.jpg) | ![ak Cầm thường](docs/poses/ak-01-h.jpg) | ![m4 Cầm thường](docs/poses/m4-01-h.jpg) |
| 02 · Ngắm | ![ref Ngắm](docs/poses/ref-02.jpg) | ![ak Ngắm](docs/poses/ak-02-h.jpg) | ![m4 Ngắm](docs/poses/m4-02-h.jpg) |
| 03 · Rút băng sang trái | ![ref Rút băng sang trái](docs/poses/ref-03.jpg) | ![ak Rút băng sang trái](docs/poses/ak-03-h.jpg) | ![m4 Rút băng sang trái](docs/poses/m4-03-h.jpg) |
| 04 · Đã lắp, vỗ thân súng | ![ref Đã lắp, vỗ thân súng](docs/poses/ref-04.jpg) | ![ak Đã lắp, vỗ thân súng](docs/poses/ak-04-h.jpg) | ![m4 Đã lắp, vỗ thân súng](docs/poses/m4-04-h.jpg) |
| 05 · Hạ súng | ![ref Hạ súng](docs/poses/ref-05.jpg) | ![ak Hạ súng](docs/poses/ak-05-h.jpg) | ![m4 Hạ súng](docs/poses/m4-05-h.jpg) |
| 06 · Xem súng | ![ref Xem súng](docs/poses/ref-06.jpg) | ![ak Xem súng](docs/poses/ak-06-h.jpg) | ![m4 Xem súng](docs/poses/m4-06-h.jpg) |

## Những điểm thay đổi

- **Cầm và ngắm** trong `fpv.mjs` giữ góc phải dưới, hiệu chỉnh độ cao theo màn hình và tính hướng nòng theo độ nghiêng cùng tỉ lệ mô hình. AK dùng thước ngắm cơ. VECTOR giảm độ đục của kính. M4 gắn thêm vành red dot 3D rỗng trên mô hình hiện có. MOSIN dùng vòng ngắm nhỏ trong `duel.mjs` và để hở vùng xung quanh.
- **Nạp** trong `fpv.mjs` dùng băng có sẵn của AK, VECTOR và M4. Từ 16% đến 70% thời gian nạp, băng là con của xương `WristL`. Cổ tay rút, xoay ra trái, đổi sang bản sao dùng chung hình học rồi đẩy vào ổ. Tay vỗ thân súng và về vị trí đỡ. Ảnh 03 và 04 lấy ở 45% và 79,5%. Nhịp chạy theo đồng hồ nạp hiện có, mặc định 950 ms hoặc 760 ms khi có nâng cấp nạp nhanh. Không đặt lại thông số súng.
- **Hạ và xem** trong `duel.mjs` và `fpv.mjs` dùng nhịp đổi 330 ms, thêm nhịp hạ sau ĐẨY. Giữ ⇄ để xem trong 1,5 giây. Bắn hoặc nạp ngắt động tác xem.
- **Bộ nhớ đệm** dùng `c53` trong `index.html`, `duel.mjs` và `sw.js`.

## Kiểm tra

| Chiều cao từ mép dưới tới điểm cao nhất lúc cầm thường | AK | M4 |
|---|---:|---:|
| Dọc | 28,7% | 28,7% |
| Ngang | 29,1% | 27,5% |

Đo trên đỉnh lưới chiếu vào khung hình, ở một nhịp thở đứng yên. Kiểm tra 101 mốc mỗi lượt nạp trên AK, VECTOR và M4 ở hai chiều, gồm quan hệ cha con với xương, ma trận tương đối cố định khi cầm, đổi băng và trả về ổ. Kiểm tra trục nòng cắt đường tâm ở 6 m khi về tư thế thường. Cả 8 kiểm thử trong `combat.test.mjs` đều đạt. Chưa thử lại toàn bộ chế độ trực tuyến trên máy thật.

---

## Lịch sử bản trước 2.9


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
