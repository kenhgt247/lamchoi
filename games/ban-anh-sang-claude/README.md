# Bắn Ánh Sáng (bản Claude)

Bản riêng do Claude phát triển, tách khỏi bản ChatGPT (games/ban-anh-sang-ar) để so sánh.
Chạy hoàn toàn tĩnh (không cần server): đăng lên Làm Chơi bằng cách nén cả thư mục này thành .zip (index.html ở gốc).

- Ứng dụng cài được (PWA): manifest.webmanifest, icons/, sw.js (chơi được khi mất mạng sau lần mở đầu).
- Súng và tay 3D: fpv.mjs + models/ (nguồn và giấy phép trong models/CREDITS.md), three.js trong vendor/ (MIT).
- Đấu online (tạo phòng) cần server nên đang ẩn ở bản này.
- Mỗi lần sửa file: tăng VERSION trong sw.js để máy người chơi nhận bản mới.

## Bản 1.1 (Claude)
- Đồ họa & âm thanh: nổ drone (cầu lửa, tia lửa, khói, mảnh vỡ, sóng xung kích), lửa đầu nòng hình sao, rung màn hình, rung máy, nhạc nền tự tạo (music.mjs, đổi nhịp khi gặp boss). Màn hình chính và kho súng hiện súng 3D thật xoay chậm.
- Kho súng: 5 súng thật (AK-47, VECTOR, MOSIN, P38 60 xu, SHOTGUN 500 140 xu), chọn súng chính và súng phụ, phụ kiện.
- Chế độ chơi: 5 chương chiến dịch (mỗi chương mạnh hơn, boss riêng, thưởng 100×chương xu, mở khóa chương sau), 3 nhiệm vụ mới mỗi ngày.

## Bản 1.4
- Thêm M4A1 (260 xu, liên thanh) và RPG-7 (420 xu, nổ to). Tổng 7 súng thật.
- Nâng cấp từng súng: Sát thương, Băng đạn, Tốc độ bắn, mỗi loại 5 sao (chỉ áp dụng khi chơi đơn).
- Phòng online: nút "Mời bạn vào phòng" gửi link có sẵn mã phòng (photon.lamchoi.app/?room=123456).

## Bản 1.5 (trải nghiệm người chơi)
- Hỗ trợ ngắm khi chơi bằng tay: drone gần tâm thì góc nhìn tự kéo nhẹ vào drone.
- Quà chào mừng 150 xu, thưởng đăng nhập mỗi ngày 25 xu.
- Hiện "+3 🪙" bay lên khi hạ drone; màn kết quả cho biết còn bao nhiêu xu để mua súng tiếp theo.
- Lần chơi đầu có 3 lời nhắc: kéo để ngắm, bắn vào lõi, bấm NÉ khi báo đỏ.

## Bản 1.6
- Bảng xếp hạng tuần (Chiến dịch / Zombie / Nhanh 90s) qua server Làm Chơi /api/scores; ghi tên một lần.
- Màn kết quả: Chơi lại, Chia sẻ ảnh điểm, Xếp hạng tuần.
- Phòng online: chấm tròn cho từng chỗ, hiện số người đã vào và "sắp bắt đầu".
- Chuỗi đăng nhập: 20, 30 … 100 xu, nghỉ một ngày thì tính lại.
- Sửa lỗi "Mất kết nối" trên iPhone đời cũ (iOS dưới 16).

## 1.7
- 📌 Ghi đối thủ: trong trận online, ngắm vào đối thủ và bấm 📌 một lần. Sau đó chỉ người đó mới tính trúng; tâm ngắm hiện ĐỐI THỦ / KHÔNG PHẢI ĐỐI THỦ. Giữ nút để xoá. Không bấm thì chơi như cũ.
- Hai người trong khung hình: chọn người gần tâm ngắm nhất.
- 1.6.1: nút Quay lại luôn về màn hình chính; nút tạo phòng đấu lại.

## 1.8 – Cùng săn drone
- Tạo phòng → 🤝 Cùng săn drone (2/3/4 người). Đủ người tự bắt đầu, hoặc chủ phòng bấm Bắt đầu khi có từ 2 người.
- Mỗi máy bắn drone của mình; cả đội sang đợt mới cùng lúc (người xong trước đợi tối đa 25 giây).
- Boss có máu chung = máu boss × số người, ai bắn cũng trừ vào.
- Gục thì đồng đội hạ 3 drone để cứu (hồi 50 máu). Cả đội gục là thua.
- Thanh đồng đội trên màn hình, bảng điểm cả đội khi kết thúc. Cần máy chủ Làm Chơi có src/lib/coop.js (nhánh san-chung).

## 1.9 – Clip khoảnh khắc
- Tùy chọn quay clip được nhớ và bật sẵn. Hai bộ ghi lệch nhau 6 giây, giữ đoạn 12 giây có nhiều pha hạ drone/boss nhất.
- Clip có dòng "Chơi miễn phí • photon.lamchoi.app"; nút Chia sẻ kèm link, nút Lưu video.
