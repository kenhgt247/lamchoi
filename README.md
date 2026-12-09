# Làm Chơi

Nơi khoe dự án vibe code của người Việt: web, game, phần mềm làm cùng AI.
Mỗi dự án có trang riêng, link chạy thử và điều khoản sử dụng rõ ràng.

## Đa ngôn ngữ (Việt / Anh)
- **Mọi chữ trên giao diện** nằm trong `src/i18n/vi.js` và `src/i18n/en.js`. Muốn sửa chữ thì chỉ sửa 2 file này.
- Tiếng Việt là mặc định (`/explore`), tiếng Anh có tiền tố `/en` (`/en/explore`).
- Kiểm tra 2 file có đủ khoá giống nhau: `node scripts/check-i18n.mjs`

## Chạy thử trên máy
```
node scripts/dev.mjs
```
Mở http://localhost:8787

## Đưa lên Cloudflare
Kết nối repo này với Cloudflare Workers (Workers & Pages → Create → Import a repository).
Cloudflare tự chạy `npx wrangler deploy` mỗi khi gộp code vào nhánh `main`.

## Cấu trúc
- `src/index.js`: bộ định tuyến các trang
- `src/views/`: giao diện (layout, trang chủ, khám phá, dự án, đăng dự án, hồ sơ, quy định)
- `src/i18n/`: chữ tiếng Việt và tiếng Anh
- `src/data/sample.js`: dữ liệu mẫu (bản sau thay bằng D1)
- `public/`: CSS, JS, favicon, 2 dự án demo chạy thật
