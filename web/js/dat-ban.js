{
/* ====== CẤU HÌNH ĐẶT BÀN – sửa ở đây ====== */
const CONF = window.NBS || {}; // URL Apps Script và hotline: sửa trong js/cau-hinh.js
const API = CONF.API || "";
const HOTLINE = CONF.HOTLINE || "0858 803 830";
const COC = Object.assign({ TI_LE: 0.5, HUY_TRUOC_GIO: 2 }, CONF.COC || {}); // cọc món đặt trước: sửa trong js/cau-hinh.js
const NH = CONF.NGAN_HANG || {};
const GIO = { mo: "10:00", dong: "21:00", buoc: 30, truoc: 30 }; // giờ nhận khách đầu – cuối, bước (phút), đặt trước tối thiểu (phút)
const KHU = ["Hiên ven sông", "Phòng điều hòa", "Khu vườn", "Phòng riêng (tiệc)", "Để nhà hàng sắp xếp"];
const DIP = ["Không trang trí", "Sinh nhật", "Kỷ niệm", "Cầu hôn", "Họp lớp", "Tiệc công ty", "Dịp khác"];
const KEY = "nbs_phieu_v1";
/* ========================================== */

const MARKUP = `
<div class="bk-tabs" role="tablist" id="bkApp">
  <button type="button" role="tab" id="tabDat" aria-selected="true" aria-controls="paneDat">Đặt bàn</button>
  <button type="button" role="tab" id="tabPhieu" aria-selected="false" aria-controls="panePhieu">Phiếu của tôi<span class="bk-count" id="bkCount" hidden></span></button>
</div>
<div class="bk-pane" id="paneDat" role="tabpanel" aria-labelledby="tabDat">
  <ol class="bk-steps" id="bkSteps"><li class="on">Thời gian</li><li>Chọn món</li><li>Trang trí</li><li>Liên hệ</li></ol>
  <form id="bkForm" novalidate>
    <fieldset class="bk-step">
      <legend>Bạn đến khi nào, mấy người?</legend>
      <label class="fld"><span>Ngày</span><input type="date" id="fNgay" required></label>
      <div class="fld"><span>Giờ đến</span><div class="chips" id="bkGio"></div></div>
      <div class="fld"><span>Số khách</span>
        <div class="two">
          <div class="ctr"><b>Người lớn</b><div class="sl"><button type="button" data-k="nl" data-d="-1" aria-label="Bớt người lớn">−</button><output id="oNl">2</output><button type="button" data-k="nl" data-d="1" aria-label="Thêm người lớn">+</button></div></div>
          <div class="ctr"><b>Trẻ em</b><div class="sl"><button type="button" data-k="te" data-d="-1" aria-label="Bớt trẻ em">−</button><output id="oTe">0</output><button type="button" data-k="te" data-d="1" aria-label="Thêm trẻ em">+</button></div></div>
        </div>
      </div>
      <p class="bk-hint" id="bkDoan" hidden>Đoàn từ 20 khách: lễ tân sẽ tư vấn phòng riêng (tối đa 70 khách) và thực đơn tiệc từ 250.000đ/khách.</p>
      <div class="fld"><span>Khu vực mong muốn</span><div class="chips" id="bkKhu"></div></div>
    </fieldset>
    <fieldset class="bk-step" hidden>
      <legend>Chọn món trước <small>· không bắt buộc</small></legend>
      <p class="muted">Bếp chuẩn bị sẵn, món lên ngay khi bạn tới. Hải sản theo cân: nhân viên cân con thật và báo giá khi bạn đến.</p>
      <div id="bkMonChon"></div>
      <p class="bk-total" id="bkTong"></p>
      <a class="btn btn-line" href="#menu">Mở thực đơn để chọn theo nhóm, lẩu, hải sản</a>
      <p class="bk-sub" id="bkGoiYH"></p>
      <div id="bkGoiY"><p class="muted">Đang tải thực đơn…</p></div>
      <p class="bk-sub">Tìm nhanh một món</p>
      <input type="search" class="bk-tim" id="bkTim" placeholder="Tìm món: cua, tôm hùm, lẩu…" autocomplete="off" aria-label="Tìm món">
      <div class="mr-list" id="bkKq"></div>
    </fieldset>
    <fieldset class="bk-step" hidden>
      <legend>Trang trí tiệc <small>· miễn phí</small></legend>
      <div class="fld"><span>Dịp đặc biệt</span><div class="dip" id="bkDip"></div></div>
      <label class="chk"><input type="checkbox" id="fBanh"> Tôi mang bánh kem theo</label>
      <label class="chk"><input type="checkbox" id="fLoa"> Cần loa, micro, máy chiếu (miễn phí)</label>
      <label class="fld"><span>Lời nhắn trang trí</span><textarea id="fLoiNhan" maxlength="200" placeholder="Ví dụ: chữ “Mừng sinh nhật mẹ 60 tuổi”, tông xanh nhạt"></textarea></label>
    </fieldset>
    <fieldset class="bk-step" hidden>
      <legend>Thông tin liên hệ</legend>
      <label class="fld"><span>Họ và tên</span><input id="fTen" autocomplete="name" maxlength="60" required></label>
      <label class="fld"><span>Số điện thoại</span><input id="fSdt" type="tel" inputmode="tel" autocomplete="tel" maxlength="16" placeholder="0912 345 678" required></label>
      <label class="fld"><span>Ghi chú cho nhà hàng</span><textarea id="fGhiChu" maxlength="300" placeholder="Ví dụ: có người lớn tuổi, cần ghế cho bé"></textarea></label>
      <input class="hp" id="fWeb" tabindex="-1" autocomplete="off" aria-hidden="true">
      <div class="fld"><span>Kiểm tra lại phiếu</span><div id="bkReview"></div></div>
      <div id="bkCoc"></div>
    </fieldset>
    <p class="bk-err" id="bkErr" role="alert"></p>
    <div class="bk-nav"><button type="button" class="btn btn-line" id="bkBack" hidden>Quay lại</button><button type="submit" class="btn btn-solid" id="bkNext">Tiếp tục</button></div>
  </form>
  <div class="bk-done" id="bkDone" hidden></div>
</div>
<div class="bk-pane" id="panePhieu" role="tabpanel" aria-labelledby="tabPhieu" hidden>
  <div id="bkList"></div>
  <form class="bk-lookup" id="bkTra" novalidate>
    <span class="fld-l">Tra cứu phiếu</span>
    <p class="muted" style="font-size:14px">Đặt trên máy khác? Nhập mã phiếu và số điện thoại đã dùng khi đặt.</p>
    <div class="two"><label class="fld"><span>Mã phiếu</span><input id="tMa" maxlength="12" placeholder="NBS-7KQ2" autocapitalize="characters"></label><label class="fld"><span>Số điện thoại</span><input id="tSdt" type="tel" inputmode="tel" maxlength="16"></label></div>
    <div><button type="submit" class="btn btn-line" id="tNut">Tra cứu</button></div>
    <p class="bk-err" id="tMsg" role="status"></p>
    <div id="tKq"></div>
  </form>
</div>
<p class="bk-alt">Quen đặt qua iPOS? <a href="https://booking.ipos.vn/public/booking/dad63422-0aac-4195-b2cc-13cb03507c6b?source=WEBSITE" target="_blank" rel="noopener">Mở trang đặt bàn iPOS ↗</a></p>
`;

const $ = id => document.getElementById(id);
const root = document.querySelector("#v-dat-ban .bk-form");
if (root) root.innerHTML = MARKUP;
const app = $("bkApp");
if (app) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const vnd = n => Number(n).toLocaleString("vi-VN") + "đ";
  const pad = n => String(n).padStart(2, "0");
  const iso = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const homNay = () => iso(new Date());
  const congNgay = (s, k) => { const [y, m, d] = s.split("-").map(Number); return iso(new Date(y, m - 1, d + k)); };
  const phut = s => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };
  const THU = ["Chủ nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];
  const hienNgay = s => { if (!s) return ""; const [y, m, d] = s.split("-").map(Number); return THU[new Date(y, m - 1, d).getDay()] + ", " + pad(d) + "/" + pad(m) + "/" + y; };
  const chuanSdt = s => String(s || "").replace(/[^\d+]/g, "").replace(/^\+?84/, "0");
  const sdtHopLe = s => /^0\d{9,10}$/.test(chuanSdt(s));
  /* ---- Cọc món đặt trước ---- */
  const tinhCoc = t => t > 0 ? Math.round(t * COC.TI_LE / 1000) * 1000 : 0;
  const phanTram = Math.round(COC.TI_LE * 100) + "%";
  function gioDen(p) {
    let y, m, d;
    if (p.ngay) [y, m, d] = p.ngay.split("-").map(Number);
    else { const k = String(p.ngayHien || "").match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (!k) return null; d = +k[1]; m = +k[2]; y = +k[3]; }
    const g = String(p.gio || "").match(/(\d{1,2}):(\d{2})/); if (!g) return null;
    return new Date(y, m - 1, d, +g[1], +g[2]);
  }
  const hanHuy = p => { const g = gioDen(p); return g ? new Date(g.getTime() - COC.HUY_TRUOC_GIO * 3600e3) : null; };
  const hanText = t => pad(t.getHours()) + ":" + pad(t.getMinutes()) + " ngày " + pad(t.getDate()) + "/" + pad(t.getMonth() + 1);
  const chinhSach = () => "Cọc " + phanTram + " tạm tính các món đặt trước. Muốn hủy, gọi " + HOTLINE + " trước giờ đến ít nhất " + COC.HUY_TRUOC_GIO + " tiếng để được hoàn cọc.";
  const coNH = () => !!(NH.MA && NH.SO_TK);
  const qrCoc = p => "https://img.vietqr.io/image/" + encodeURIComponent(NH.MA) + "-" + encodeURIComponent(String(NH.SO_TK).replace(/\s/g, "")) + "-compact2.png?amount=" + p.coc + "&addInfo=" + encodeURIComponent("COC " + p.ma) + (NH.CHU_TK ? "&accountName=" + encodeURIComponent(NH.CHU_TK) : "");
  function chuyenCocHtml(p) {
    if (!p.coc || !p.guiOk || p.daCoc) return "";
    if (!coNH()) return "<p class='bk-coc'>Lễ tân sẽ gọi xác nhận và gửi thông tin chuyển cọc <b>" + vnd(p.coc) + "</b>.</p>";
    return "<div class='bk-qr'><img src='" + esc(qrCoc(p)) + "' alt='Mã QR chuyển cọc " + esc(vnd(p.coc)) + "' width='180' height='180'><div><b>Chuyển cọc " + esc(vnd(p.coc)) + "</b><br>Ngân hàng: " + esc(NH.MA) + "<br>Số tài khoản: " + esc(NH.SO_TK) +
      (NH.CHU_TK ? "<br>Chủ tài khoản: " + esc(NH.CHU_TK) : "") + "<br>Nội dung: <b>COC " + esc(p.ma) + "</b><br><small>Quét mã bằng app ngân hàng, số tiền và nội dung điền sẵn.</small></div></div>";
  }
  document.addEventListener("error", e => { const t = e.target; if (t && t.closest && t.closest(".bk-qr")) t.hidden = true; }, true);
  const ma4 = () => { const a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", r = new Uint8Array(4); crypto.getRandomValues(r); return [...r].map(x => a[x % a.length]).join(""); };
  const doc = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
  const luu = a => { try { localStorage.setItem(KEY, JSON.stringify(a.slice(0, 20))); } catch (e) {} };

  const S = { step: 0, ngay: "", gio: "", nl: 2, te: 0, khu: "", timMon: "", dip: "", banh: false, loa: false, loiNhan: "", ten: "", sdt: "", ghiChu: "" };
  const steps = [...app.parentElement.querySelectorAll(".bk-step")];
  const form = $("bkForm"), nut = $("bkNext"), loi = $("bkErr");

  const TD = window.NBSMenu || {}, GIO_MON = TD.gio;   // giỏ món dùng chung với trang Menu
  const coMon = () => !!(GIO_MON && GIO_MON.all().length);
  const monText = () => TD.gioText ? TD.gioText() : "";
  const tamTinh = () => TD.tamTinh ? TD.tamTinh() : { t: 0, thieu: 0, n: 0 };
  const coTrangTri = p => p.dip || p.banh || p.loa || p.loiNhan;
  function tomTat(p) {
    const r = [["Thời gian", (p.gio || "") + " · " + (p.ngayHien || hienNgay(p.ngay))], ["Số khách", p.nl + " người lớn" + (Number(p.te) ? ", " + p.te + " trẻ em" : "")], ["Khu vực", p.khu || "Để nhà hàng sắp xếp"]];
    const mt = p.monText;
    if (mt) r.push(["Món đặt trước", mt + (p.tamTinh ? " · tạm tính ≈ " + vnd(p.tamTinh) : "")]);
    if (p.coc) {
      r.push(["Tiền cọc", vnd(p.coc) + " (" + phanTram + " món đặt trước)" + (p.daCoc ? " · nhà hàng đã nhận" : "")]);
      const h = hanHuy(p); if (h) r.push(["Hủy, hoàn cọc", "Gọi " + HOTLINE + " trước " + hanText(h)]);
    }
    if (coTrangTri(p)) r.push(["Trang trí", [p.dip, p.banh ? "mang bánh kem theo" : "", p.loa ? "cần loa, micro, máy chiếu" : "", p.loiNhan ? "“" + p.loiNhan + "”" : ""].filter(Boolean).join(" · ")]);
    if (p.ten) r.push(["Liên hệ", p.ten + " · " + p.sdt]);
    if (p.ghiChu) r.push(["Ghi chú", p.ghiChu]);
    return r;
  }
  const dl = rows => "<dl class='bk-dl'>" + rows.map(([k, v]) => "<div><dt>" + esc(k) + "</dt><dd>" + esc(v) + "</dd></div>").join("") + "</dl>";
  const lop = p => !p.guiOk ? "loi" : p.trangThai === "Đã xác nhận" || p.trangThai === "Đã đến" ? "ok" : p.trangThai === "Đã hủy" ? "huy" : "cho";
  const the = (p, qr) => "<article class='ve " + lop(p) + "'><header><div><small>Mã phiếu</small><b>" + esc(p.ma) + "</b></div><span class='tt'>" + esc(p.trangThai) + "</span></header>" + dl(tomTat(p)) + (p.ghiChuLeTan ? "<p class='lt'>Lễ tân: " + esc(p.ghiChuLeTan) + "</p>" : "") +
    (qr && coNH() && chuyenCocHtml(p) ? "<details class='bk-qrd'><summary>Mã QR chuyển cọc</summary>" + chuyenCocHtml(p) + "</details>" : "") + "</article>";
  const chu = p => ["PHIẾU ĐẶT BÀN – NHÀ BÊN SUỐI", "Mã: " + p.ma + " (" + p.trangThai + ")"].concat(tomTat(p).map(([k, v]) => k + ": " + v)).join("\n");

  /* ---- Bước 1: thời gian, số khách, khu vực ---- */
  function veGio() {
    const now = new Date(), nowM = now.getHours() * 60 + now.getMinutes(), hn = S.ngay === homNay();
    let h = "";
    for (let m = phut(GIO.mo); m <= phut(GIO.dong); m += GIO.buoc) {
      const g = pad(Math.floor(m / 60)) + ":" + pad(m % 60), het = hn && m < nowM + GIO.truoc;
      if (het && S.gio === g) S.gio = "";
      h += "<button type='button' class='chip' data-gio='" + g + "' aria-pressed='" + (S.gio === g) + "'" + (het ? " disabled" : "") + ">" + g + "</button>";
    }
    $("bkGio").innerHTML = h;
  }
  const conGioHomNay = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes() + GIO.truoc <= phut(GIO.dong); };
  function veSo() {
    $("oNl").textContent = S.nl; $("oTe").textContent = S.te;
    $("bkDoan").hidden = S.nl + S.te < 20;
  }
  const veKhu = () => { $("bkKhu").innerHTML = KHU.map(k => "<button type='button' class='chip' data-khu='" + esc(k) + "' aria-pressed='" + (S.khu === k) + "'>" + esc(k) + "</button>").join(""); };

  /* ---- Bước 2: chọn món (giỏ dùng chung với trang Menu) ---- */
  let monDaTai = !TD.ready;
  const boDau = s => TD.boDau ? TD.boDau(s) : String(s || "").toLowerCase();
  const D = () => (TD.data && TD.data.mon) || [];
  function veMon() {
    const goiY = $("bkGoiY"), kq = $("bkKq");
    if (!D().length) { goiY.innerHTML = "<p class='muted'>" + (monDaTai ? "Chưa tải được thực đơn. Bạn có thể bỏ qua bước này và gọi món tại bàn." : "Đang tải thực đơn…") + "</p>"; kq.innerHTML = ""; $("bkGoiYH").textContent = ""; veTong(); return; }
    const n = S.nl + S.te;
    $("bkGoiYH").textContent = "Combo gợi ý cho " + n + " khách";
    goiY.innerHTML = TD.comboChoN(n).map(TD.mini).join("");
    const t = boDau((S.timMon || "").trim());
    kq.innerHTML = !t ? "" : (D().filter(m => boDau([m.ten, m.en, m.muc, m.nhom].join(" ")).includes(t)).slice(0, 20)
      .map(m => "<div class='mr'><div class='mr-t'><b>" + esc(m.ten) + "</b><small>" + esc(m.muc) + "</small></div><span class='gia'>" + esc(TD.giaText(m)) + "</span>" + TD.ctl(m) + "</div>").join("") || "<p class='muted' style='padding:12px 0'>Không thấy món này. Thử tên khác, hoặc mở thực đơn.</p>");
    veTong();
  }
  function veTong() {
    const box = $("bkMonChon"), ds = GIO_MON ? GIO_MON.all() : [];
    box.innerHTML = ds.length && D().length ? "<p class='bk-sub'>Món đã chọn</p><div class='mr-list'>" + ds.map(([id, v]) => { const m = TD.data.byId[id]; const x = TD.thanhTien(m, v); return "<div class='mr'><div class='mr-t'><b>" + esc(m.ten) + "</b></div><span class='gia'>" + (x ? (m.dv === "kg" ? "≈ " : "") + esc(vnd(x)) : "Hỏi giá") + "</span>" + TD.ctl(m) + "</div>"; }).join("") + "</div>" : "";
    const { t, thieu, n } = tamTinh();
    $("bkTong").innerHTML = !n ? "Chưa chọn món nào. Bạn có thể bỏ qua bước này và gọi món tại bàn." :
      "Tạm tính: <b>" + (t ? "≈ " + vnd(t) : "0đ") + "</b>" + (thieu ? " + " + thieu + " món hỏi giá" : "") + "<br><small class='muted'>Hải sản theo cân tính theo số cân gợi ý, giá chính xác khi cân con thật.</small>" +
      (tinhCoc(t) ? "<span class='bk-coc'>Cọc giữ món: <b>" + vnd(tinhCoc(t)) + "</b> (" + phanTram + " tạm tính" + (thieu ? ", chưa gồm món hỏi giá" : "") + "). Hủy trước giờ đến " + COC.HUY_TRUOC_GIO + " tiếng (gọi hotline) để được hoàn cọc.</span>" : "");
  }

  function veCoc() {
    const box = $("bkCoc"), coc = tinhCoc(tamTinh().t);
    if (!coc) { box.innerHTML = ""; return; }
    const h = hanHuy(S), tre = h && h < new Date();
    box.innerHTML = "<div class='bk-cocbox'><b>Cọc món đặt trước: " + vnd(coc) + "</b><p>" + esc(chinhSach()) + "</p>" +
      (h && !tre ? "<p>Hạn hủy để được hoàn cọc: <b>trước " + hanText(h) + "</b>.</p>" : "") +
      (tre ? "<p class='bk-tre'>Giờ đến cách bây giờ chưa tới " + COC.HUY_TRUOC_GIO + " tiếng, nên phiếu này đã quá hạn hủy để được hoàn cọc.</p>" : "") +
      "<label class='chk'><input type='checkbox' id='fCoc'" + (S.cocDongY === coc ? " checked" : "") + "> Tôi đồng ý đặt cọc " + vnd(coc) + " và chính sách hoàn cọc</label></div>";
    $("fCoc").addEventListener("change", e => { S.cocDongY = e.target.checked ? coc : 0; loi.textContent = ""; });
  }

  /* ---- Bước 3: trang trí ---- */
  const veDip = () => { $("bkDip").innerHTML = DIP.map((d, i) => "<button type='button' class='chip' data-dip='" + (i ? esc(d) : "") + "' aria-pressed='" + (S.dip === (i ? d : "")) + "'>" + esc(d) + "</button>").join(""); };

  /* ---- Điều hướng các bước ---- */
  function nhanNut() {
    const boQua = (S.step === 1 && !coMon()) || (S.step === 2 && !coTrangTri(S));
    nut.textContent = S.step === 3 ? "Gửi phiếu đặt bàn" : boQua ? "Bỏ qua" : "Tiếp tục";
  }
  function docLienHe() { S.ten = $("fTen").value.trim(); S.sdt = $("fSdt").value.trim(); S.ghiChu = $("fGhiChu").value.trim(); S.loiNhan = $("fLoiNhan").value.trim(); }
  function diToi(i, cuon) {
    S.step = i;
    steps.forEach((f, k) => { f.hidden = k !== i; });
    $("bkSteps").querySelectorAll("li").forEach((li, k) => { li.classList.toggle("on", k === i); li.classList.toggle("xong", k < i); });
    $("bkBack").hidden = i === 0;
    loi.textContent = "";
    if (i === 1) veMon();
    if (i === 3) { docLienHe(); $("bkReview").innerHTML = dl(tomTat({ ...S, monText: monText(), tamTinh: tamTinh().t, coc: tinhCoc(tamTinh().t), ten: "", ghiChu: "" })); veCoc(); }
    nhanNut();
    if (cuon) app.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }
  function kiemTra(i) {
    if (i === 0) {
      if (!S.ngay) return "Vui lòng chọn ngày.";
      if (S.ngay < homNay()) return "Ngày này đã qua, vui lòng chọn lại.";
      if (S.ngay > congNgay(homNay(), 60)) return "Nhà hàng nhận đặt trước tối đa 60 ngày.";
      if (!S.gio) return "Vui lòng chọn giờ đến.";
    }
    if (i === 3) {
      docLienHe();
      if (S.ten.length < 2) return "Vui lòng nhập họ tên.";
      if (!sdtHopLe(S.sdt)) return "Số điện thoại chưa đúng, ví dụ 0912 345 678.";
      const coc = tinhCoc(tamTinh().t);
      if (coc && S.cocDongY !== coc) return "Vui lòng tích ô đồng ý đặt cọc trước khi gửi phiếu.";
    }
    return "";
  }

  /* ---- Gửi tới hệ thống (Apps Script) ---- */
  async function goi(body) {
    if (!API) throw new Error("chua-ket-noi");
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 15000);
    let j;
    try { const r = await fetch(API, { method: "POST", body: JSON.stringify(body), signal: ctl.signal }); j = await r.json(); }
    finally { clearTimeout(t); }
    if (!j || !j.ok) { const e = new Error((j && j.loi) || "Không gửi được phiếu."); e.server = true; throw e; }
    return j;
  }
  const goiDat = p => goi({ hanhDong: "dat", ngay: p.ngay, gio: p.gio, nl: p.nl, te: p.te, khu: p.khu, monText: p.monText, tamTinh: p.tamTinh, coc: p.coc, dip: p.dip, banh: p.banh, loa: p.loa, loiNhan: p.loiNhan, ten: p.ten, sdt: p.sdt, ghiChu: p.ghiChu, web: p.web || "" });

  async function gui() {
    nut.disabled = true; nut.textContent = "Đang gửi…";
    const p = { ngay: S.ngay, gio: S.gio, ngayHien: hienNgay(S.ngay), nl: S.nl, te: S.te, khu: S.khu, mon: GIO_MON ? Object.fromEntries(GIO_MON.all()) : {}, monText: monText(), tamTinh: tamTinh().t, coc: tinhCoc(tamTinh().t), dip: S.dip, banh: S.banh, loa: S.loa, loiNhan: S.loiNhan, ten: S.ten, sdt: chuanSdt(S.sdt), ghiChu: S.ghiChu };
    let phieu;
    try {
      const j = await goiDat({ ...p, web: $("fWeb").value });
      phieu = { ...p, ma: j.ma, trangThai: j.trangThai || "Chờ xác nhận", coc: j.coc != null ? Number(j.coc) || 0 : p.coc, guiOk: true, tao: Date.now() };
    } catch (e) {
      if (e.server) { nut.disabled = false; nhanNut(); loi.textContent = e.message; return; }
      phieu = { ...p, ma: "TAM-" + ma4(), trangThai: "Chưa gửi tới nhà hàng", guiOk: false, tao: Date.now() };
    }
    const ds = doc(); ds.unshift(phieu); luu(ds);
    if (GIO_MON) GIO_MON.clear();
    nut.disabled = false;
    hienXong(phieu); veCuaToi();
  }
  async function guiLai(ma, nutBam) {
    const ds = doc(), i = ds.findIndex(x => x.ma === ma); if (i < 0) return;
    if (nutBam) { nutBam.disabled = true; nutBam.textContent = "Đang gửi…"; }
    try {
      const j = await goiDat(ds[i]);
      ds[i] = { ...ds[i], ma: j.ma, trangThai: j.trangThai || "Chờ xác nhận", coc: j.coc != null ? Number(j.coc) || 0 : ds[i].coc, guiOk: true }; luu(ds);
      if (!$("bkDone").hidden && $("bkDone").dataset.ma === ma) hienXong(ds[i]);
    } catch (e) {
      if (nutBam) { nutBam.disabled = false; nutBam.textContent = "Thử gửi lại"; }
      baoLoi(e.server ? e.message : "Vẫn chưa gửi được. Vui lòng gọi lễ tân " + HOTLINE + ".");
      return;
    }
    veCuaToi();
  }
  function baoLoi(m) { const o = $("bkDone").hidden ? $("tMsg") : $("bkDoneMsg"); if (o) o.textContent = m; }

  function hienXong(p) {
    form.hidden = true; $("bkSteps").hidden = true;
    const d = $("bkDone"); d.hidden = false; d.dataset.ma = p.ma; d.classList.toggle("loi", !p.guiOk);
    d.innerHTML = (p.guiOk
      ? "<h3>Đã gửi phiếu đặt bàn</h3><p>Lễ tân Nhà Bên Suối sẽ gọi tới số <b>" + esc(p.sdt) + "</b> để xác nhận. Bạn theo dõi trạng thái phiếu ở mục <b>Phiếu của tôi</b>.</p>" + chuyenCocHtml(p)
      : "<h3>Phiếu chưa đến được nhà hàng</h3><p>Trang này chưa gửi được phiếu tới hệ thống đặt bàn. Để giữ bàn, vui lòng gọi lễ tân <b>" + HOTLINE + "</b> hoặc sao chép phiếu gửi qua Zalo cho nhà hàng.</p>") +
      the(p, false) +
      "<div class='bk-act'>" + (p.guiOk ? "" : "<button type='button' class='btn btn-solid' data-guilai='" + esc(p.ma) + "'>Thử gửi lại</button>") +
      "<button type='button' class='btn btn-line' data-saochep='" + esc(p.ma) + "'>Sao chép phiếu</button>" +
      "<a class='btn btn-line' href='tel:" + HOTLINE.replace(/\s/g, "") + "'>Gọi " + HOTLINE + "</a>" +
      "<button type='button' class='btn btn-line' data-moi='1'>Đặt bàn khác</button></div>" +
      "<p class='bk-err' id='bkDoneMsg' role='status'></p><div id='bkCopyBox'></div>";
    app.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }
  function datMoi() {
    Object.assign(S, { gio: "", nl: 2, te: 0, khu: "", timMon: "", cocDongY: 0, dip: "", banh: false, loa: false, loiNhan: "" }); $("bkTim").value = "";
    $("fBanh").checked = $("fLoa").checked = false; $("fLoiNhan").value = "";
    $("bkDone").hidden = true; form.hidden = false; $("bkSteps").hidden = false;
    veGio(); veSo(); veKhu(); veMon(); veDip(); diToi(0, true);
  }
  async function saoChep(ma, noi) {
    const p = doc().find(x => x.ma === ma); if (!p) return;
    const txt = chu(p), box = $(noi);
    try { await navigator.clipboard.writeText(txt); if (box) box.innerHTML = "<p class='muted' style='font-size:14px'>Đã sao chép. Dán vào Zalo hoặc Messenger để gửi cho nhà hàng.</p>"; }
    catch (e) { if (box) { box.innerHTML = "<p class='muted' style='font-size:14px'>Chọn và sao chép nội dung dưới đây:</p><textarea class='bk-copy' readonly></textarea>"; const ta = box.querySelector("textarea"); ta.value = txt; ta.focus(); ta.select(); } }
  }

  /* ---- Phiếu của tôi ---- */
  function veCuaToi() {
    const ds = doc();
    $("bkCount").textContent = ds.length; $("bkCount").hidden = !ds.length;
    $("bkList").innerHTML = ds.length ? ds.map(p => "<div class='ve-wrap'>" + the(p, true) + "<div class='ve-act'>" +
      (p.guiOk && API ? "<button type='button' class='lnk' data-capnhat='" + esc(p.ma) + "'>Cập nhật trạng thái</button>" : "") +
      (!p.guiOk ? "<button type='button' class='lnk' data-guilai='" + esc(p.ma) + "'>Thử gửi lại</button>" : "") +
      "<button type='button' class='lnk' data-saochep='" + esc(p.ma) + "' data-noi='cp-" + esc(p.ma) + "'>Sao chép</button>" +
      "<button type='button' class='lnk' data-xoa='" + esc(p.ma) + "'>Xoá khỏi máy này</button></div><div id='cp-" + esc(p.ma) + "'></div></div>").join("")
      : "<p class='muted'>Chưa có phiếu nào trên máy này. Phiếu bạn đặt sẽ hiện ở đây để tiện theo dõi.</p>";
  }
  async function capNhat(chiMot) {
    if (!API) return;
    const ds = doc();
    const can = ds.filter(p => p.guiOk && (chiMot ? p.ma === chiMot : !["Đã hủy", "Đã đến"].includes(p.trangThai))).slice(0, 5);
    for (const p of can) {
      try {
        const j = await goi({ hanhDong: "tra", ma: p.ma, sdt: p.sdt });
        const moi = doc(), i = moi.findIndex(x => x.ma === p.ma);
        if (i >= 0) { moi[i] = { ...moi[i], trangThai: j.trangThai, ghiChuLeTan: j.ghiChuLeTan || "", coc: j.coc != null ? Number(j.coc) || 0 : moi[i].coc, daCoc: !!j.daCoc }; luu(moi); }
      } catch (e) {}
    }
    veCuaToi();
  }
  function moTab(t) {
    const phieu = t === "phieu";
    $("tabDat").setAttribute("aria-selected", !phieu); $("tabPhieu").setAttribute("aria-selected", phieu);
    $("paneDat").hidden = phieu; $("panePhieu").hidden = !phieu;
    if (phieu) { veCuaToi(); capNhat(); }
  }

  /* ---- Sự kiện ---- */
  $("tabDat").addEventListener("click", () => moTab("dat"));
  $("tabPhieu").addEventListener("click", () => moTab("phieu"));
  document.querySelectorAll("[data-tab]").forEach(a => a.addEventListener("click", () => moTab(a.dataset.tab)));
  $("fNgay").addEventListener("change", e => { S.ngay = e.target.value; veGio(); loi.textContent = ""; });
  $("bkGio").addEventListener("click", e => { const b = e.target.closest("[data-gio]"); if (!b || b.disabled) return; S.gio = b.dataset.gio; veGio(); loi.textContent = ""; });
  $("bkKhu").addEventListener("click", e => { const b = e.target.closest("[data-khu]"); if (!b) return; S.khu = S.khu === b.dataset.khu ? "" : b.dataset.khu; veKhu(); });
  $("paneDat").addEventListener("click", e => {
    const b = e.target.closest("[data-k]"); if (!b) return;
    const k = b.dataset.k, d = Number(b.dataset.d);
    S[k] = Math.min(k === "nl" ? 200 : 100, Math.max(k === "nl" ? 1 : 0, S[k] + d)); veSo();
    if (GIO_MON) GIO_MON.nguoi = Math.min(50, S.nl + S.te);
  });
  addEventListener("nbs:gio", () => { if (S.step === 1) { veTong(); nhanNut(); } });
  addEventListener("nbs:datban", e => {   // từ giỏ món ở trang Menu
    const n = Number(e.detail && e.detail.nguoi) || 0;
    moTab("dat");
    if (!$("bkDone").hidden) datMoi();
    if (n && n !== S.nl + S.te) { S.nl = Math.max(1, n - S.te); veSo(); }
    setTimeout(() => { if (S.step === 1) veMon(); app.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }); }, 80);
  });
  $("bkTim").addEventListener("input", e => { S.timMon = e.target.value; veMon(); });
  $("bkDip").addEventListener("click", e => { const b = e.target.closest("[data-dip]"); if (!b) return; S.dip = b.dataset.dip; veDip(); nhanNut(); });
  $("fBanh").addEventListener("change", e => { S.banh = e.target.checked; nhanNut(); });
  $("fLoa").addEventListener("change", e => { S.loa = e.target.checked; nhanNut(); });
  $("fLoiNhan").addEventListener("input", e => { S.loiNhan = e.target.value.trim(); nhanNut(); });
  $("bkBack").addEventListener("click", () => diToi(Math.max(0, S.step - 1), true));
  $("bkSteps").addEventListener("click", e => { const li = e.target.closest("li"); if (!li || !li.classList.contains("xong")) return; diToi([...li.parentElement.children].indexOf(li), true); });
  form.addEventListener("submit", e => {
    e.preventDefault();
    if (nut.disabled) return;
    const m = kiemTra(S.step); if (m) { loi.textContent = m; return; }
    if (S.step < 3) diToi(S.step + 1, true); else gui();
  });
  app.parentElement.addEventListener("click", e => {
    const b = e.target.closest("[data-guilai],[data-saochep],[data-moi],[data-xoa],[data-capnhat]"); if (!b) return;
    if (b.dataset.guilai) guiLai(b.dataset.guilai, b);
    else if (b.dataset.saochep) saoChep(b.dataset.saochep, b.dataset.noi || "bkCopyBox");
    else if (b.dataset.moi) { moTab("dat"); datMoi(); }
    else if (b.dataset.capnhat) { b.textContent = "Đang cập nhật…"; capNhat(b.dataset.capnhat); }
    else if (b.dataset.xoa) {
      if (b.dataset.chac) { luu(doc().filter(x => x.ma !== b.dataset.xoa)); veCuaToi(); }
      else { b.dataset.chac = "1"; b.textContent = "Bấm lần nữa để xoá"; }
    }
  });
  $("bkTra").addEventListener("submit", async e => {
    e.preventDefault();
    const ma = $("tMa").value.trim().toUpperCase(), sdt = chuanSdt($("tSdt").value), msg = $("tMsg"), kq = $("tKq");
    kq.innerHTML = "";
    if (!ma || !sdtHopLe(sdt)) { msg.textContent = "Nhập mã phiếu và số điện thoại đã dùng khi đặt."; return; }
    if (!API) { msg.textContent = "Tra cứu chưa hoạt động trên trang này. Vui lòng gọi lễ tân " + HOTLINE + "."; return; }
    msg.textContent = "Đang tra cứu…"; $("tNut").disabled = true;
    try {
      const j = await goi({ hanhDong: "tra", ma, sdt });
      const p = { ...j, sdt, guiOk: true, tao: Date.now() }; delete p.ok;
      const ds = doc().filter(x => x.ma !== p.ma); ds.unshift(p); luu(ds);
      msg.textContent = ""; veCuaToi();
    } catch (err) { msg.textContent = err.server ? err.message : "Chưa kết nối được hệ thống. Vui lòng thử lại hoặc gọi " + HOTLINE + "."; }
    $("tNut").disabled = false;
  });

  /* ---- Khởi tạo ---- */
  S.ngay = conGioHomNay() ? homNay() : congNgay(homNay(), 1);
  const ip = $("fNgay"); ip.value = S.ngay; ip.min = homNay(); ip.max = congNgay(homNay(), 60);
  if (GIO_MON && GIO_MON.all().length) S.nl = Math.max(1, GIO_MON.nguoi);
  veGio(); veSo(); veKhu(); veMon(); veDip(); diToi(0, false); veCuaToi();
  if (TD.ready) TD.ready.then(() => { monDaTai = true; veMon(); nhanNut(); }); else veMon();
}
}
