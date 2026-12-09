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
Mở http://localhost:8787 · đăng nhập thử: http://localhost:8787/auth/dev?name=Tên
(D1 giả lập bằng SQLite, R2 giả lập bằng thư mục `.dev/`; dự án chạy ở `http://<slug>.lamchoi.localhost:8787`)

## Hai tên miền
- `lamchoi.com`: trang chính
- `*.lamchoi.app`: dự án người dùng (file trong R2 `lamchoi-sites`, khoá `s/<slug>/...`)

## Bí mật cần đặt trên Cloudflare (Worker lamchoi → Settings → Variables and Secrets)
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`: đăng nhập Google
- `ADMIN_EMAILS`: email quản trị, cách nhau dấu phẩy

## Cơ sở dữ liệu
Cấu trúc nằm trong `migrations/`. Thêm bảng mới: tạo file `0002_...sql`.

## Đưa lên Cloudflare
Kết nối repo này với Cloudflare Workers (Workers & Pages → Create → Import a repository).
Cloudflare tự chạy `npx wrangler deploy` mỗi khi gộp code vào nhánh `main`.

## Cấu trúc
- `src/index.js`: bộ định tuyến các trang
- `src/views/`: giao diện (layout, trang chủ, khám phá, dự án, đăng dự án, hồ sơ, quy định)
- `src/i18n/`: chữ tiếng Việt và tiếng Anh
- `src/data/repo.js`: đọc dữ liệu từ D1 (kèm dự án mẫu khi còn ít dự án thật)
- `src/api.js`: API đăng dự án, thích, góp ý, báo cáo, xoá, quản trị
- `src/lib/`: đăng nhập Google, giải nén zip, phục vụ dự án trên lamchoi.app
- `public/`: CSS, JS, favicon, 2 dự án demo chạy thật
