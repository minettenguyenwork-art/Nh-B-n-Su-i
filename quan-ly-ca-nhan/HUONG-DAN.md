# App Quản lý cá nhân: Hướng dẫn (phiên bản 1.2)

App chạy trên trình duyệt và cài lên màn hình điện thoại như một app thật (PWA). Dữ liệu lưu ngay trên điện thoại, mở được khi không có mạng. Bạn có thể bật thêm sao lưu và đồng bộ sang Google Sheets của mình.

**Giai đoạn 1 (đã xong): Thời gian & lịch trình**
- **Hôm nay**: lời chào, số lịch hẹn, số việc còn lại, tiến độ, lịch hẹn kế tiếp, việc đến hạn hoặc quá hạn, thói quen trong ngày.
- **Lịch**: lịch tháng (tuần bắt đầu từ Thứ 2), chấm màu theo lịch hẹn, vuốt trái/phải để đổi tháng, chạm vào một ngày để xem chi tiết.
- **Lịch hẹn**: giờ bắt đầu/kết thúc hoặc cả ngày, lặp lại (hằng ngày, Thứ 2–Thứ 6, hằng tuần, hằng tháng, hằng năm), địa điểm, màu. Với lịch lặp lại, có thể xoá chỉ một lần, từ ngày đó trở đi, hoặc tất cả.
- **Việc cần làm**: hạn, giờ, 4 mức ưu tiên theo ma trận Eisenhower, ghi chú. Có bộ lọc Hôm nay, Sắp tới, Tất cả, Ma trận và Đã xong.
- **Thói quen**: chọn ngày trong tuần, đánh dấu 7 ngày gần nhất, chuỗi ngày liên tiếp 🔥, tỉ lệ hoàn thành 30 ngày.
- **Cài đặt**: đồng bộ Google Sheets, tải file sao lưu hoặc khôi phục, hướng dẫn cài app.
- Tự đổi sang giao diện tối theo cài đặt của điện thoại.

**Giai đoạn 2 (đã xong): Tài chính cá nhân**, nằm ở tab 💰 **Tiền**
- **Ghi thu chi nhanh**: nút **+** → gõ số tiền (tự thêm dấu chấm; nút `+000` để gõ 45 → 45.000; có sẵn 20k/50k/100k/500k) → chạm chọn danh mục → Lưu. App nhớ ví bạn dùng lần trước.
- 3 loại: **Chi**, **Thu**, **Chuyển ví** (ví dụ rút tiền từ ngân hàng ra tiền mặt).
- **Sổ thu chi**: các khoản trong tháng, nhóm theo ngày, có tổng chi/thu mỗi ngày. Nút ‹ › để xem tháng khác.
- **Báo cáo**:
  - chi theo danh mục, xếp từ nhiều đến ít (chạm vào một danh mục để xem các khoản);
  - so sánh với cùng kỳ tháng trước;
  - biểu đồ thu – chi 6 tháng (chạm vào cột để xem số, có bảng số liệu);
  - biểu đồ chi từng ngày, kèm trung bình/ngày và dự kiến cả tháng;
  - danh sách nguồn thu.
- **Ngân sách**: hạn mức tổng và theo từng danh mục. Thanh màu xanh / vàng (≥ 80%) / đỏ (vượt). Vạch dọc cho biết hôm nay đang ở đâu trong tháng. Hiện số tiền còn được tiêu mỗi ngày. Có cảnh báo ngay khi ghi một khoản làm vượt ngưỡng.
- **Ví**: tiền mặt, ngân hàng, ví điện tử, thẻ tín dụng, tiết kiệm, mỗi ví một số dư; xem tổng tài sản; sửa, thêm, xoá danh mục thu chi.
- Màn hình **Hôm nay** có thêm thẻ **Chi tiêu**: chi hôm nay, chi tháng này, thanh ngân sách.

**Nhập sao kê ngân hàng (phiên bản 1.2)**: Tiền → **Ví** → **📥 Nhập sao kê ngân hàng**
1. Tải sao kê từ internet banking hoặc app ngân hàng dưới dạng **Excel (.xlsx)** hoặc **CSV**. File **.xls** được xuất từ trang web của ngân hàng thường cũng đọc được.
2. Chọn file. App tự tìm dòng tiêu đề và các cột: ngày, nội dung, tiền ra (ghi nợ), tiền vào (ghi có), hoặc một cột số tiền có dấu âm, và số dư.
3. App tự xếp từng khoản vào danh mục theo nội dung (Grab, Shopee, Highlands, Bách Hoá Xanh, EVN, Viettel, lương…). Bạn xem lại, sửa danh mục, bỏ chọn khoản không muốn nhập.
4. Khi sửa danh mục, app hỏi có **nhớ quy tắc** không (ví dụ "AN CUOI" → Hiếu hỉ). Lần sau các khoản giống vậy sẽ tự xếp đúng. Xem và xoá quy tắc ở Tiền → Ví → *Quy tắc tự phân loại*.
5. Bấm **Nhập**. Có thể chọn **cập nhật số dư ví** theo số dư cuối trong sao kê.

Chống trùng:
- Nhập lại cùng một file, hoặc hai sao kê có ngày gối nhau, sẽ không bị ghi hai lần.
- Khoản trùng ngày và số tiền với khoản bạn đã **ghi tay** được đánh dấu ⚠️ và mặc định bỏ chọn.

🔒 File được đọc ngay trên điện thoại, không gửi lên mạng. Chỉ các khoản bạn bấm nhập mới được lưu (và đồng bộ lên Google Sheet của bạn nếu bật đồng bộ).

Giới hạn:
- **Chưa đọc được PDF.**
- File .xls đời cũ (dạng nhị phân) cần mở bằng Excel hoặc Google Sheets rồi lưu lại dạng .xlsx.
- Mỗi ngân hàng xuất file một kiểu. Nếu app không tự nhận ra cột, mở mục *Cột dữ liệu* để chọn tay.

> **Lần đầu dùng phần Tiền:** vào tab Tiền → **Ví** → chạm vào từng ví để nhập **số dư hiện có**, rồi thêm các tài khoản ngân hàng / ví điện tử của bạn. Từ đó số dư tự cộng trừ theo các khoản thu chi.

```
quan-ly-ca-nhan/
├── index.html          ← khung app
├── css/app.css         ← giao diện (đổi màu ở đầu file)
├── js/store.js         ← lưu dữ liệu + đồng bộ (không cần sửa)
├── js/app.js           ← màn hình Hôm nay, Lịch, Việc, Thói quen, Cài đặt
├── js/finance.js       ← phần Tiền: thu chi, báo cáo, ngân sách, ví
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
- Trong Google Sheet có các tab **Việc cần làm**, **Lịch hẹn**, **Thu chi**, **Thói quen** để bạn xem. Tab **Thu chi** có thể dùng để lọc hoặc làm Pivot Table trong Google Sheets. Tab `_data` là dữ liệu của app: **đừng sửa tay**.
- Trên máy khác: mở link app, nhập cùng link và mật khẩu, bấm đồng bộ là có đủ dữ liệu.
- Sửa cùng lúc trên 2 máy: mục nào được sửa sau cùng sẽ được giữ.

> **Đã cài đồng bộ từ bản trước (chỉ có lịch)?** Dán lại toàn bộ `Code.gs` mới (giữ nguyên `MAT_KHAU` của bạn), rồi làm bước dưới đây để cập nhật. Nếu chưa cập nhật, dữ liệu thu chi sẽ **không** được sao lưu.
>
> **Khi sửa Code.gs sau này**: *Triển khai → Quản lý các bản triển khai → ✏️ → Phiên bản: Mới → Triển khai* để giữ nguyên link cũ.

## Sửa và cập nhật app

- Đổi màu chủ đạo: sửa `--primary` ở đầu `css/app.css`.
- Sau khi sửa code, **tăng số phiên bản** trong `sw.js` (ví dụ từ `"v1.1.0"` lên `"v1.1.1"`) để điện thoại tải bản mới. Có thể phải đóng hẳn app rồi mở lại 1–2 lần.
- Xem thử trên máy tính: VS Code + Live Server, mở `index.html`, bật chế độ điện thoại (F12 → biểu tượng điện thoại).

## Giới hạn hiện tại

- **Chưa có thông báo nhắc giờ** khi app đang đóng: muốn có thì cần máy chủ gửi thông báo đẩy. Tạm thời bạn có thể tạo lịch hẹn quan trọng trong Google Calendar. Thêm đồng bộ hai chiều với Google Calendar nằm trong kế hoạch.
- Dữ liệu nằm trong bộ nhớ trình duyệt: **xoá dữ liệu Safari/Chrome sẽ mất dữ liệu** nếu chưa bật đồng bộ. Hãy bật Bước 3 hoặc thỉnh thoảng *Tải file sao lưu*.

## Lộ trình tiếp theo

| Giai đoạn | Nội dung |
|---|---|
| 3 | Hoá đơn định kỳ (tiền nhà, điện, nước, trả góp) tự ghi và tự hiện trên Lịch; mục tiêu tiết kiệm; theo dõi nợ / cho vay |
| 4 | Pomodoro / bấm giờ cho từng việc, thống kê thời gian theo tuần, việc lặp lại |
| 5 | Đồng bộ Google Calendar, nhắc nhở, xuất Excel |
