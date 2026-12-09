// 15 bài mở màn cho diễn đàn. Quản trị viên bấm "Đăng 15 bài hướng dẫn" trong trang Quản trị.
export const FORUM_SEED = [
  {
    category: 'guide',
    pinned: true,
    title: 'Nội quy diễn đàn Làm Chơi: đọc trước khi đăng bài',
    tags: ['noi-quy'],
    body: `Chào mừng bạn đến diễn đàn Làm Chơi, nơi người Việt chia sẻ cách làm web, game, phần mềm cùng AI.

## 5 chuyên mục
- ❓ **Hỏi đáp**: kẹt ở đâu hỏi ở đó. Khi có câu trả lời đúng, người hỏi bấm **"Chọn là câu trả lời đúng"** để người sau tìm lại dễ.
- 📘 **Hướng dẫn**: chia sẻ cách làm từng bước.
- 💬 **Chia sẻ prompt**: câu lệnh hay để nhờ AI làm việc.
- 🛠 **Công cụ AI**: bàn về Claude, ChatGPT, Gemini, Cursor, Lovable…
- 🎨 **Khoe & góp ý**: đăng dự án lên xin nhận xét.

## Hỏi sao cho nhanh có người trả lời
1. Tiêu đề nói rõ vấn đề, ví dụ: *"Game chạy trên máy tính nhưng điện thoại không bấm được"* thay vì *"Cứu với!!!"*.
2. Ghi bạn dùng công cụ gì (Claude, ChatGPT…), đã thử những gì.
3. Dán đoạn code lỗi vào khung code (bấm nút \`</>\` trên thanh công cụ).
4. Nếu dự án đã đăng trên Làm Chơi, gắn link dự án để mọi người chạy thử.

## Không được
- Quảng cáo, spam link, bán hàng không liên quan.
- Lừa đảo, chia sẻ mã độc, cách vượt bản quyền, cờ bạc.
- Công kích cá nhân. Ai cũng từng là người mới 🙂

Thấy bài vi phạm, bấm nút **⚑ Báo cáo**. Chúc bạn làm chơi vui, ăn thật nhiều!`,
  },
  {
    category: 'guide',
    title: 'Đưa game AI làm lên mạng trong 2 phút (không cần GitHub, không cần Vercel)',
    tags: ['bat-dau', 'dang-du-an'],
    body: `Bạn vừa nhờ AI làm xong một game và muốn gửi cho bạn bè chơi? Làm theo 4 bước sau.

## Bước 1: Lưu code thành file
Khi Claude hoặc ChatGPT đưa code, tạo file mới tên \`index.html\` (dùng Notepad trên Windows), dán toàn bộ code vào rồi lưu.

> Mẹo: Lúc lưu, chọn "Save as type: All files" để file không bị thành \`index.html.txt\`.

## Bước 2: Nhiều file thì nén lại
Nếu AI chia ra nhiều file (\`index.html\`, \`style.css\`, \`game.js\`, ảnh…), bỏ tất cả vào một thư mục, chuột phải → **Send to → Compressed (zipped) folder**.

## Bước 3: Đăng lên Làm Chơi
Vào [Đăng dự án](/submit) → chọn **Tải file lên** → kéo file \`.html\` hoặc \`.zip\` vào → điền tên → bấm **Lên sóng**.

## Bước 4: Gửi link
Bạn có ngay link dạng \`ten-game.lamchoi.app\`. Gửi qua Zalo, Facebook là ai cũng mở chơi được, trên cả điện thoại.

Sửa game xong muốn cập nhật? Vào trang dự án → **Quản lý dự án** → **Tải file mới**. Link giữ nguyên.`,
  },
  {
    category: 'guide',
    title: 'Làm game đầu tiên với Claude/ChatGPT: cách ra đề để AI làm đúng ý',
    tags: ['bat-dau', 'game', 'prompt'],
    body: `Người mới hay nói với AI: *"làm cho tôi game rắn"*. AI sẽ làm, nhưng thường không đúng ý. Bí quyết là **ra đề rõ ràng**.

## Công thức 5 phần
1. **Làm gì**: game gì, chơi thế nào.
2. **Chạy ở đâu**: "1 file index.html duy nhất, mở bằng trình duyệt là chạy, không cần cài gì".
3. **Điều khiển**: bàn phím, chuột, cảm ứng điện thoại.
4. **Giao diện**: màu sắc, phong cách, tiếng Việt.
5. **Thêm gì**: điểm cao, âm thanh, cấp độ.

## Ví dụ prompt
\`\`\`text
Hãy làm game "Hứng lì xì" trong 1 file index.html duy nhất (HTML + CSS + JavaScript, không dùng thư viện ngoài).
- Người chơi kéo một chiếc túi qua lại để hứng bao lì xì rơi từ trên xuống, né pháo.
- Chơi được trên máy tính (chuột, phím mũi tên) và điện thoại (vuốt/chạm).
- Giao diện màu đỏ vàng ngày Tết, chữ tiếng Việt.
- Có điểm, 3 mạng, lưu kỷ lục bằng localStorage, có âm thanh khi hứng được.
- Màn hình bắt đầu và màn hình thua có nút Chơi lại.
\`\`\`

## Sau khi có code
- Chạy thử. Lỗi chỗ nào thì **mô tả lại cho AI** đúng hiện tượng: *"bấm nút Chơi lại không có tác dụng"*.
- Mỗi lần chỉ xin sửa 1–2 việc, AI làm chuẩn hơn là xin sửa 10 việc cùng lúc.
- Xong thì đăng lên Làm Chơi để khoe nhé!`,
  },
  {
    category: 'guide',
    title: 'Kết nối GitHub: push code là Làm Chơi tự cập nhật (cả React, Vite, Next)',
    tags: ['github', 'tu-dong'],
    body: `Nếu code của bạn đã nằm trên GitHub, bạn không cần tải file lên tay mỗi lần sửa.

## Repo chỉ có HTML/CSS/JS
[Đăng dự án](/submit) → chọn **Từ GitHub** → dán link repo công khai. Xong! Mỗi lần sửa, vào trang dự án bấm **Lấy lại từ GitHub**.

## Tự động hoàn toàn (kể cả dự án cần build)
1. Trang dự án → **Quản lý dự án** → **Tạo mã**, chép mã.
2. Trên GitHub: repo → **Settings → Secrets and variables → Actions → New repository secret**, đặt tên \`LAMCHOI_TOKEN\`, dán mã.
3. Trong repo: **Add file → Create new file**, tên \`.github/workflows/lamchoi.yml\`, dán nội dung có sẵn trên trang dự án → Commit.
4. Từ giờ mỗi lần push lên nhánh \`main\`, GitHub tự build rồi gửi bản mới sang Làm Chơi (xem tiến trình ở tab **Actions**).

## Lưu ý
- Vite: giữ \`base\` mặc định là \`/\`.
- Next.js: cần \`output: 'export'\` trong \`next.config.js\`.
- Cách tự động chạy được cả với repo **riêng tư**.

Xem thêm: [Hướng dẫn đầy đủ](/guide).`,
  },
  {
    category: 'guide',
    title: 'Game chạy trên máy tính nhưng lỗi trên điện thoại: 5 nguyên nhân hay gặp',
    tags: ['dien-thoai', 'sua-loi'],
    body: `## 1. Chỉ có điều khiển bằng bàn phím
Điện thoại không có phím mũi tên. Nhờ AI: *"thêm điều khiển bằng vuốt và nút bấm trên màn hình cho điện thoại"*.

## 2. Thiếu thẻ viewport
Thiếu dòng này thì trang bị thu nhỏ xíu trên điện thoại:
\`\`\`html
<meta name="viewport" content="width=device-width, initial-scale=1">
\`\`\`

## 3. Canvas cố định kích thước
\`width=800\` sẽ tràn màn hình điện thoại. Nhờ AI: *"cho canvas tự co giãn theo kích thước màn hình"*.

## 4. Chạm vào bị cuộn trang hoặc phóng to
Thêm CSS cho vùng chơi:
\`\`\`css
body { touch-action: none; overscroll-behavior: none; }
\`\`\`

## 5. Âm thanh không phát trên iPhone
iPhone chỉ cho phát âm thanh **sau khi người dùng chạm** lần đầu. Hãy khởi tạo âm thanh trong sự kiện bấm nút "Bắt đầu".

Mẹo: trên máy tính, bấm F12 → biểu tượng điện thoại để xem thử giao diện di động.`,
  },
  {
    category: 'guide',
    title: 'Lưu điểm cao, tiến trình game bằng localStorage (giải thích cho người mới)',
    tags: ['game', 'localstorage'],
    body: `**localStorage** là "cuốn sổ nhỏ" của trình duyệt: lưu được chữ, số ngay trên máy người chơi, tắt trình duyệt mở lại vẫn còn.

## Lưu và đọc kỷ lục
\`\`\`js
// Đọc kỷ lục (chưa có thì là 0)
let best = Number(localStorage.getItem('ky-luc') || 0);

// Khi người chơi thua
if (score > best) {
  best = score;
  localStorage.setItem('ky-luc', best);
}
\`\`\`

## Lưu nhiều thứ một lúc
\`\`\`js
const save = { level: 3, coins: 120, skin: 'do' };
localStorage.setItem('save', JSON.stringify(save));
const loaded = JSON.parse(localStorage.getItem('save') || '{}');
\`\`\`

## Lưu ý trên Làm Chơi
- Mỗi dự án có tên miền riêng (\`ten-game.lamchoi.app\`) nên dữ liệu **không lẫn** với game khác.
- Dữ liệu nằm trên máy từng người chơi. Muốn bảng xếp hạng chung cho mọi người thì cần cơ sở dữ liệu (ví dụ Supabase, Firebase), hỏi trong chuyên mục Hỏi đáp nhé.`,
  },
  {
    category: 'prompt',
    title: '5 prompt sửa lỗi code hiệu quả (dán là dùng được)',
    tags: ['sua-loi', 'prompt'],
    body: `## 1. Khi có thông báo lỗi
\`\`\`text
Code của tôi báo lỗi sau: [dán lỗi]
Đây là đoạn code liên quan: [dán code]
Hãy giải thích nguyên nhân bằng tiếng Việt dễ hiểu, rồi đưa code đã sửa hoàn chỉnh.
\`\`\`

## 2. Khi không báo lỗi nhưng chạy sai
\`\`\`text
Tôi mong đợi: [điều nên xảy ra]
Thực tế: [điều đang xảy ra]
Các bước để thấy lỗi: [1, 2, 3]
Hãy tìm nguyên nhân và sửa, đừng thay đổi phần khác đang chạy tốt.
\`\`\`

## 3. Khi AI sửa xong lại hỏng chỗ khác
\`\`\`text
Hãy chỉ sửa đúng hàm [tên hàm]. Trả về toàn bộ file, giữ nguyên mọi phần khác.
\`\`\`

## 4. Nhờ AI tự kiểm tra
\`\`\`text
Trước khi đưa code, hãy tự đọc lại và liệt kê các lỗi có thể xảy ra trên điện thoại và trên Safari, rồi sửa luôn.
\`\`\`

## 5. Khi đoạn hội thoại quá dài, AI bắt đầu "quên"
Mở cuộc trò chuyện mới, dán **toàn bộ file mới nhất** và mô tả ngắn: game làm gì, đang lỗi gì. AI sẽ tỉnh táo hơn hẳn.`,
  },
  {
    category: 'prompt',
    title: 'Prompt mẫu làm game chủ đề Tết (chỉ cần thay tên game)',
    tags: ['tet', 'game', 'prompt'],
    body: `Dùng prompt này cho thử thách **Tuần game Tết**:

\`\`\`text
Hãy làm game "[TÊN GAME]" trong 1 file index.html duy nhất, chỉ dùng HTML, CSS, JavaScript thuần.
Chủ đề: Tết Nguyên Đán Việt Nam năm Đinh Mùi 2027 (con dê).
Cách chơi: [MÔ TẢ 2–3 CÂU]
Yêu cầu:
- Chạy tốt trên điện thoại (cảm ứng) và máy tính (chuột/bàn phím).
- Màu đỏ, vàng; dùng emoji Tết như 🧧🏮🌸🍊🎆🐐 thay cho ảnh.
- Chữ tiếng Việt, có màn hình bắt đầu, điểm số, kỷ lục lưu bằng localStorage, nút Chơi lại.
- Có âm thanh đơn giản bằng Web Audio (không cần file âm thanh).
- Code gọn, có chú thích tiếng Việt.
\`\`\`

## Gợi ý ý tưởng
- 🧧 Hứng lì xì, né pháo
- 🍃 Gói bánh chưng theo thứ tự
- 🐐 Dê nhảy qua chướng ngại vật
- 🎆 Bắn pháo hoa nhiều màu
- 🧠 Đố vui phong tục Tết

Làm xong nhớ đăng lên Làm Chơi và chọn **Tham gia thử thách** nhé!`,
  },
  {
    category: 'prompt',
    title: 'Prompt để AI làm giao diện đẹp, chuyên nghiệp trên điện thoại',
    tags: ['giao-dien', 'prompt'],
    body: `AI hay làm giao diện "đúng nhưng xấu". Thêm đoạn này vào cuối yêu cầu:

\`\`\`text
Về giao diện:
- Thiết kế mobile-first, rộng tối đa 480px, căn giữa trên máy tính.
- Dùng font hệ thống: system-ui. Cỡ chữ tối thiểu 16px.
- Nút bấm cao tối thiểu 44px, bo góc 12px, có hiệu ứng khi bấm.
- Bảng màu: [VD: nền tối #0f0f1a, chính #ec4899, phụ #fbbf24].
- Khoảng cách đều nhau theo bội số 8px.
- Không để chữ tràn ra ngoài màn hình 360px.
- Có trạng thái trống, trạng thái đang tải, thông báo lỗi thân thiện bằng tiếng Việt.
\`\`\`

## Mẹo thêm
- Gửi kèm **ảnh chụp màn hình** một app bạn thích và nói *"làm giao diện theo phong cách này"*.
- Nhờ AI *"đưa 3 phương án màu, mỗi phương án một dòng CSS biến"* rồi chọn.`,
  },
  {
    category: 'tools',
    title: 'Claude, ChatGPT, Gemini: nên dùng con nào để vibe code?',
    tags: ['claude', 'chatgpt', 'gemini'],
    body: `Câu hỏi này ai mới vào cũng hỏi. Câu trả lời thật lòng: **cả ba đều làm được web, game đơn giản**, khác nhau chủ yếu ở cách làm việc. Các công cụ cập nhật liên tục, nên hãy tự thử với chính dự án của bạn.

## Gợi ý cách chọn
- **Muốn viết code dài, sửa nhiều file**: thử Claude, nhiều người thấy nó giữ mạch code dài tốt.
- **Đã quen ChatGPT**: cứ dùng tiếp, ra đề rõ ràng quan trọng hơn chọn công cụ.
- **Dùng nhiều dịch vụ Google**: Gemini tiện vì nằm sẵn trong hệ sinh thái.

## Mẹo dùng chung cho mọi AI
1. Ra đề rõ: làm gì, chạy ở đâu, điều khiển thế nào.
2. Mỗi lần sửa 1–2 việc.
3. Hội thoại dài quá thì mở cuộc mới, dán file mới nhất.
4. Bị kẹt ở một AI? Đưa nguyên file sang AI khác hỏi thử, nhiều khi gỡ được ngay.

**Bạn đang dùng công cụ nào, có mẹo gì hay?** Chia sẻ bên dưới nhé 👇`,
  },
  {
    category: 'tools',
    title: 'Cursor, Lovable, Bolt, v0, Replit là gì? Khi nào nên dùng?',
    tags: ['cong-cu'],
    body: `Ngoài khung chat AI, còn có các công cụ chuyên để "làm app bằng lời nói".

## Hai nhóm chính
**1. Làm app trên trình duyệt** (Lovable, Bolt, v0, Replit…)
- Gõ yêu cầu, xem kết quả ngay bên cạnh.
- Hợp với: web có nhiều trang, có đăng nhập, cơ sở dữ liệu.
- Lưu ý: thường có giới hạn lượt dùng miễn phí.

**2. Trình soạn code có AI** (Cursor, VS Code + Copilot…)
- Cài lên máy, AI đọc và sửa cả dự án nhiều file.
- Hợp với: dự án lớn dần, cần quản lý code bằng GitHub.

## Lộ trình gợi ý cho người mới
1. Bắt đầu bằng **khung chat** (Claude/ChatGPT), làm game 1 file.
2. Đăng lên Làm Chơi, nhận góp ý.
3. Dự án lớn hơn → thử Lovable/Bolt hoặc Cursor.
4. Học GitHub cơ bản để không bao giờ mất code.

Đăng dự án làm bằng công cụ nào, nhớ chọn đúng ở mục **"Làm bằng công cụ AI nào?"** để mọi người tham khảo.`,
  },
  {
    category: 'guide',
    title: 'Git và GitHub cho người không biết code: 8 khái niệm cần biết',
    tags: ['github', 'bat-dau'],
    body: `GitHub giống **Google Drive dành cho code**, nhưng nhớ được mọi lần sửa.

1. **Repository (repo)**: thư mục dự án trên GitHub.
2. **Commit**: một lần "lưu kèm ghi chú". Sai thì quay lại commit cũ được.
3. **Push**: đẩy các commit từ máy lên GitHub.
4. **Pull**: kéo bản mới nhất từ GitHub về máy.
5. **Branch (nhánh)**: bản sao để thử nghiệm, không ảnh hưởng bản chính \`main\`.
6. **Pull Request (PR)**: đề nghị gộp nhánh thử nghiệm vào \`main\`, xem lại trước khi gộp.
7. **Public / Private**: công khai ai cũng xem, hay riêng tư chỉ mình bạn.
8. **Actions**: "người máy" tự chạy việc mỗi khi bạn push, ví dụ build rồi gửi sang Làm Chơi.

## Không muốn gõ lệnh?
- Dùng **GitHub Desktop** (có giao diện, bấm nút là commit/push).
- Hoặc tải file lên thẳng trên web: repo → **Add file → Upload files**.

Mẹo: Đặt repo Public và đăng lên Làm Chơi bằng chế độ **Từ GitHub** để mọi người cùng học từ code của bạn.`,
  },
  {
    category: 'ask',
    title: 'Tải file .zip lên Làm Chơi báo "Không tìm thấy index.html" thì làm sao?',
    tags: ['dang-du-an', 'sua-loi'],
    body: `Mình nén thư mục game rồi tải lên thì báo **"Không tìm thấy index.html"**. Trong thư mục có \`game.html\`, \`style.css\`, \`script.js\` và thư mục \`img\`. Mình làm sai ở đâu ạ?`,
    answer: `Lỗi này là do Làm Chơi cần biết **trang chính** của dự án là file nào. Bạn sửa một trong hai cách:

**Cách 1 (khuyên dùng):** đổi tên \`game.html\` thành \`index.html\`, nén lại và tải lên.

**Cách 2:** nếu thư mục chỉ có **một** file \`.html\` ở ngoài cùng thì Làm Chơi tự nhận đó là trang chính. Bạn kiểm tra xem có lỡ để thêm file \`.html\` thứ hai (ví dụ \`test.html\`) không.

Ngoài ra lưu ý:
- Đường dẫn ảnh viết dạng \`img/ten-anh.png\` (không có dấu \`/\` ở đầu, không có \`C:\\Users\\...\`).
- Tên file nên viết không dấu, không khoảng trắng: \`hinh-nen.png\` thay vì \`Hình nền.png\`.`,
  },
  {
    category: 'showcase',
    title: '10 game Tết trên Làm Chơi: mời mọi người chơi thử và góp ý',
    tags: ['tet', 'game'],
    body: `Để mở màn, Làm Chơi có sẵn 10 game Tết làm bằng Claude:

- 🕛 [Đếm Ngược Giao Thừa 2027](/p/dem-nguoc-giao-thua)
- 🧧 [Hứng Lì Xì](/p/hung-li-xi)
- 🎴 [Lật Thẻ Tết](/p/lat-the-tet)
- 🌼 [Hái Lộc Đầu Xuân](/p/hai-loc-dau-xuan)
- 🎆 [Bắn Pháo Hoa Giao Thừa](/p/ban-phao-hoa)
- 🧠 [Đố Vui Ngày Tết](/p/do-vui-tet)
- 🎋 [Rút Quẻ Đầu Năm](/p/rut-que-dau-nam)
- 🐍 [Rắn Săn Lì Xì](/p/ran-san-li-xi)
- 🐐 [Dê Nhảy Đón Xuân](/p/de-nhay-xuan)
- 🍃 [Gói Bánh Chưng Cùng Bà](/p/goi-banh-chung)

Tất cả đều để điều khoản **Được làm lại**: bấm **🔁 Làm lại** để có bản sao của riêng bạn, hoặc **⬇ Tải mã nguồn** để mở code ra học.

Bạn thích game nào nhất? Game nào cần sửa gì? Góp ý bên dưới nhé 👇`,
  },
  {
    category: 'ask',
    title: 'Mới bắt đầu vibe code thì nên học gì trước?',
    tags: ['bat-dau'],
    body: `Mình chưa biết gì về lập trình, muốn tự làm vài web và game nhỏ bằng AI. Nên bắt đầu từ đâu để không bị ngợp ạ?`,
    answer: `Lộ trình mình gợi ý, mỗi bước khoảng 1 tuần:

1. **Làm 3 game 1 file** bằng khung chat AI (xem bài [ra đề cho AI](/forum)). Đăng lên Làm Chơi để có link khoe.
2. **Học đọc code ở mức "nhận mặt"**: biết đâu là HTML (khung), CSS (trang trí), JavaScript (hành động). Không cần thuộc, chỉ cần biết sửa chỗ nào.
3. **Bấm "Làm lại" một dự án** trên Làm Chơi, nhờ AI thêm 1 tính năng mới. Học từ code người khác là nhanh nhất.
4. **Tạo tài khoản GitHub**, cất code lên đó để không bao giờ mất.
5. **Thử một công cụ như Lovable/Bolt/Cursor** khi muốn làm web nhiều trang.

Quan trọng nhất: **làm xong rồi khoe**. Mỗi lần có người chơi thử, góp ý, bạn sẽ có động lực làm tiếp. Gặp khó cứ đăng vào chuyên mục Hỏi đáp!`,
  },
];
