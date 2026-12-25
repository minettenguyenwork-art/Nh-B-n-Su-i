/**
 * Đồng bộ app "Quản lý cá nhân" với Google Sheets.
 * Dán toàn bộ file này vào Apps Script của một Google Sheet mới.
 * Xem HUONG-DAN.md, phần "Bật đồng bộ Google Sheets".
 *
 * BẮT BUỘC: đổi mật khẩu dưới đây, rồi nhập đúng mật khẩu đó trong Cài đặt của app.
 */
const MAT_KHAU = "doi-mat-khau-nay";

const TAB_DATA = "_data"; // app dùng tab này, đừng sửa tay
const KINDS = ["tasks", "events", "habits", "logs", "wallets", "categories", "txns", "budgets", "rules"];

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function tab_(name, header) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    if (header) {
      sh.appendRow(header);
      sh.setFrozenRows(1);
      sh.getRange(1, 1, 1, header.length).setFontWeight("bold");
    }
  }
  return sh;
}

function readAll_() {
  const sh = tab_(TAB_DATA, ["kind", "id", "updatedAt", "json"]);
  const last = sh.getLastRow();
  const map = {};
  if (last < 2) return map;
  sh.getRange(2, 1, last - 1, 4).getValues().forEach(function (r) {
    if (!r[1]) return;
    try {
      map[r[0] + "|" + r[1]] = JSON.parse(r[3]);
    } catch (e) {}
  });
  return map;
}

function writeAll_(map) {
  const sh = tab_(TAB_DATA, ["kind", "id", "updatedAt", "json"]);
  const rows = Object.keys(map).map(function (k) {
    const it = map[k];
    return [it.kind, it.id, it.updatedAt || 0, JSON.stringify(it)];
  });
  const last = sh.getLastRow();
  if (last > 1) sh.getRange(2, 1, last - 1, 4).clearContent();
  if (rows.length) sh.getRange(2, 1, rows.length, 4).setValues(rows);
}

// Các tab dễ đọc để bạn xem trên Google Sheets (chỉ để xem, app không đọc lại)
function writeReadable_(items) {
  const alive = items.filter(function (x) { return !x.deleted; });
  const PRI = { q1: "Làm ngay", q2: "Lên lịch", q3: "Làm nhanh", q4: "Để sau" };
  const REP = { none: "", daily: "Hằng ngày", weekdays: "T2–T6", weekly: "Hằng tuần", monthly: "Hằng tháng", yearly: "Hằng năm" };

  function put(name, header, rows) {
    const sh = tab_(name, header);
    const last = sh.getLastRow();
    if (last > 1) sh.getRange(2, 1, last - 1, Math.max(sh.getLastColumn(), header.length)).clearContent();
    if (rows.length) sh.getRange(2, 1, rows.length, header.length).setValues(rows);
  }

  put("Việc cần làm", ["Việc", "Hạn", "Giờ", "Ưu tiên", "Xong", "Ghi chú"],
    alive.filter(function (x) { return x.kind === "tasks"; })
      .sort(function (a, b) { return String(a.due || "9999").localeCompare(String(b.due || "9999")); })
      .map(function (t) { return [t.title, t.due || "", t.time || "", PRI[t.priority] || "", t.done ? "✓" : "", t.note || ""]; }));

  put("Lịch hẹn", ["Lịch hẹn", "Ngày", "Bắt đầu", "Kết thúc", "Lặp lại", "Đến ngày", "Địa điểm", "Ghi chú"],
    alive.filter(function (x) { return x.kind === "events"; })
      .sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); })
      .map(function (e) { return [e.title, e.date, e.allDay ? "Cả ngày" : e.start || "", e.end || "", REP[e.repeat || "none"], e.until || "", e.place || "", e.note || ""]; }));

  const catName = {}, walletName = {};
  alive.forEach(function (x) {
    if (x.kind === "categories") catName[x.id] = iconText(x.icon) + x.name;
    if (x.kind === "wallets") walletName[x.id] = x.name;
  });
  const LOAI = { out: "Chi", in: "Thu", transfer: "Chuyển ví" };
  put("Thu chi", ["Ngày", "Loại", "Số tiền", "Danh mục", "Ví", "Đến ví", "Ghi chú"],
    alive.filter(function (x) { return x.kind === "txns"; })
      .sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); })
      .map(function (t) {
        return [t.date, LOAI[t.type] || t.type, t.type === "out" ? -t.amount : t.amount, catName[t.categoryId] || "",
          walletName[t.walletId] || "", walletName[t.toWalletId] || "", t.note || ""];
      }));

  const habits = alive.filter(function (x) { return x.kind === "habits"; });
  const logs = alive.filter(function (x) { return x.kind === "logs"; });
  put("Thói quen", ["Thói quen", "Số ngày đã làm", "Lần gần nhất"],
    habits.map(function (h) {
      const mine = logs.filter(function (l) { return l.habitId === h.id; }).map(function (l) { return l.date; }).sort();
      return [iconText(h.icon) + h.name, mine.length, mine.length ? mine[mine.length - 1] : ""];
    }));
}

// App gửi toàn bộ dữ liệu lên → gộp với dữ liệu đã lưu → trả về bản đã gộp
function doPost(e) {
  let body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, error: "Dữ liệu gửi lên không hợp lệ" });
  }
  if (MAT_KHAU === "doi-mat-khau-nay") return json_({ ok: false, error: "Bạn chưa đổi MAT_KHAU trong Code.gs" });
  if (body.key !== MAT_KHAU) return json_({ ok: false, error: "Sai mật khẩu đồng bộ" });

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const map = readAll_();
    (body.items || []).forEach(function (it) {
      if (!it || !it.id || KINDS.indexOf(it.kind) < 0) return;
      const k = it.kind + "|" + it.id;
      if (!map[k] || (it.updatedAt || 0) > (map[k].updatedAt || 0)) map[k] = it;
    });
    writeAll_(map);
    const items = Object.keys(map).map(function (k) { return map[k]; });
    writeReadable_(items);
    return json_({ ok: true, items: items });
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  return json_({ ok: true, message: "Link đồng bộ đang hoạt động. Hãy dán link này vào Cài đặt của app." });
}

/** Biểu tượng 3D của app lưu dạng "i:tên" → không ghi ra bảng; emoji thì giữ */
function iconText(v) {
  if (!v || String(v).indexOf("i:") === 0) return "";
  return v + " ";
}
