# App Quản lý cá nhân: Hướng dẫn

App chạy trên trình duyệt và cài lên màn hình điện thoại như một app thật (PWA). Dữ liệu lưu ngay trên điện thoại, mở được khi không có mạng. Bạn có thể bật thêm sao lưu và đồng bộ sang Google Sheets của mình.

**Giai đoạn 1 (đã xong): Thời gian & lịch trình**
- **Hôm nay**: lời chào, số lịch hẹn, số việc còn lại, tiến độ, lịch hẹn kế tiếp, việc đến hạn hoặc quá hạn, thói quen trong ngày.
- **Lịch**: lịch tháng (tuần bắt đầu từ Thứ 2), chấm màu theo lịch hẹn, vuốt trái/phải để đổi tháng, chạm vào một ngày để xem chi tiết.
- **Lịch hẹn**: giờ bắt đầu/kết thúc hoặc cả ngày, lặp lại (hằng ngày, Thứ 2–Thứ 6, hằng tuần, hằng tháng, hằng năm), địa điểm, màu. Với lịch lặp lại, có thể xoá chỉ một lần, từ ngày đó trở đi, hoặc tất cả.
- **Việc cần làm**: hạn, giờ, 4 mức ưu tiên theo ma trận Eisenhower, ghi chú. Có bộ lọc Hôm nay, Sắp tới, Tất cả, Ma trận và Đã xong.
- **Thói quen**: chọn ngày trong tuần, đánh dấu 7 ngày gần nhất, chuỗi ngày liên tiếp 🔥, tỉ lệ hoàn thành 30 ngày.
- **Cài đặt**: đồng bộ Google Sheets, tải file sao lưu hoặc khôi phục, hướng dẫn cài app.
- Tự đổi sang giao diện tối theo cài đặt của điện thoại.

```
quan-ly-ca-nhan/
├── index.html          ← khung app
├── css/app.css         ← giao diện (đổi màu ở đầu file)
├── js/store.js         ← lưu dữ liệu + đồng bộ (không cần sửa)
├── js/app.js           ← các màn hình
├── manifest.json, sw.js, icons/   ← để cài như app, chạy khi không có mạng
└── apps-script/Code.gs ← code đồng bộ với Google Sheets
```

---

## Bước 1: Đưa app lên mạng (Vercel, miễn phí)

App cần chạy trên link `https://` thì mới cài lên điện thoại được.

1. Vào **vercel.com** → *Add New Project* → chọn kho GitHub này.
2. Ở mục **Root Directory**, chọn thư mục `quan-ly-ca-nhan` → *Deploy*.
3. Bạn nhận được một link dạng `https://ten-du-an.vercel.app`. Từ đó, mỗi lần code trên GitHub thay đổi, Vercel tự cập nhật.

> Cách khác: Netlify (kéo-thả thư mục `quan-ly-ca-nhan` vào app.netlify.com/drop).

## Bước 2: Cài lên điện thoại

- **iPhone**: mở link bằng **Safari** → nút Chia sẻ ⬆︎ → **Thêm vào MH chính**.
- **Android**: mở bằng **Chrome** → menu ⋮ → **Cài đặt ứng dụng** (hoặc *Thêm vào màn hình chính*).

Từ giờ app có biểu tượng riêng, mở toàn màn hình và dùng được cả khi không có mạng.

## Bước 3 (nên làm): Bật đồng bộ Google Sheets

Mục đích: sao lưu để không mất dữ liệu khi đổi hoặc mất điện thoại, và dùng được trên máy tính.

1. Tạo một **Google Sheet** mới, đặt tên ví dụ "Quản lý cá nhân – dữ liệu".
2. Menu **Tiện ích mở rộng → Apps Script**. Xoá code mẫu, dán toàn bộ nội dung file `apps-script/Code.gs`.
3. Ở dòng `const MAT_KHAU = "doi-mat-khau-nay";`, **đổi thành mật khẩu của riêng bạn** (dài, khó đoán). Bấm 💾 Lưu.
4. Bấm **Triển khai → Tùy chọn triển khai mới**:
   - Loại: **Ứng dụng web**
   - Thực thi với tư cách: **Tôi**
   - Người có quyền truy cập: **Bất kỳ ai**
   - Bấm *Triển khai* → cấp quyền cho tài khoản Google của bạn (chọn *Nâng cao → Đi tới… (không an toàn)*, vì đây là code của chính bạn).
5. Sao chép **URL ứng dụng web** (kết thúc bằng `/exec`).
6. Mở app → ⚙️ **Cài đặt** → dán link, nhập đúng mật khẩu ở bước 3 → **Lưu & đồng bộ ngay**.

Sau đó:
- App tự đồng bộ vài giây sau mỗi thay đổi và mỗi khi bạn mở lại app. Nút ↻ ở góc trên để đồng bộ ngay.
- Trong Google Sheet có các tab **Việc cần làm**, **Lịch hẹn**, **Thói quen** để bạn xem. Tab `_data` là dữ liệu của app: **đừng sửa tay**.
- Trên máy khác: mở link app, nhập cùng link và mật khẩu, bấm đồng bộ là có đủ dữ liệu.
- Sửa cùng lúc trên 2 máy: mục nào được sửa sau cùng sẽ được giữ.

> **Khi sửa Code.gs sau này**: *Triển khai → Quản lý các bản triển khai → ✏️ → Phiên bản: Mới → Triển khai* để giữ nguyên link cũ.

## Sửa và cập nhật app

- Đổi màu chủ đạo: sửa `--primary` ở đầu `css/app.css`.
- Sau khi sửa code, **tăng số phiên bản** trong `sw.js` (`const VERSION = "v1.0.1"`) để điện thoại tải bản mới. Có thể phải đóng hẳn app rồi mở lại 1–2 lần.
- Xem thử trên máy tính: VS Code + Live Server, mở `index.html`, bật chế độ điện thoại (F12 → biểu tượng điện thoại).

## Giới hạn hiện tại

- **Chưa có thông báo nhắc giờ** khi app đang đóng: muốn có thì cần máy chủ gửi thông báo đẩy. Tạm thời bạn có thể tạo lịch hẹn quan trọng trong Google Calendar. Thêm đồng bộ hai chiều với Google Calendar nằm trong kế hoạch.
- Dữ liệu nằm trong bộ nhớ trình duyệt: **xoá dữ liệu Safari/Chrome sẽ mất dữ liệu** nếu chưa bật đồng bộ. Hãy bật Bước 3 hoặc thỉnh thoảng *Tải file sao lưu*.

## Lộ trình tiếp theo

| Giai đoạn | Nội dung |
|---|---|
| 2 | Pomodoro / bấm giờ cho từng việc, thống kê thời gian theo tuần, việc lặp lại |
| 3 | **Tài chính cá nhân**: ví, thu chi, danh mục, báo cáo tháng (tab mới trong cùng app) |
| 4 | Ngân sách và cảnh báo, hoá đơn định kỳ tự hiện trên lịch, mục tiêu tiết kiệm |
| 5 | Đồng bộ Google Calendar, nhắc nhở, xuất Excel |
