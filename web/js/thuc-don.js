{
/* ====== THỰC ĐƠN NHÀ BÊN SUỐI ======
   Dữ liệu: data/thuc-don.json ({ mon: [...], loai: [...] }).
   Nếu đã dán API trong js/cau-hinh.js, web lấy giá mới nhất từ Google Sheet (tab "Thực đơn" và "Giá theo cân"). */
const CONF = window.NBS || {};
const COC = Object.assign({ TI_LE: 0.5, HUY_TRUOC_GIO: 2 }, CONF.COC || {});
const SO_TRANG = 44;
const trangAnh = n => "thuc-don/trang-" + String(n).padStart(2, "0") + ".jpg";
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const boDau = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();
const vnd = n => Number(n).toLocaleString("vi-VN") + "đ";
const so = v => { const n = Number(String(v == null ? "" : v).replace(",", ".")); return isFinite(n) && n > 0 ? n : null; };
const tron = (v, b) => Number((Math.round(v / b) * b).toFixed(2));
const kgText = v => String(Number(v.toFixed(2))).replace(".", ",") + " kg";
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Tải dữ liệu ---------- */
const D = { mon: [], loai: [], mam: [], byId: {}, loaiById: {} };
const ready = (async () => {
  let data = { mon: [], loai: [] };
  try { const r = await fetch("data/thuc-don.json"); if (r.ok) { const j = await r.json(); data = Array.isArray(j) ? { mon: j, loai: [] } : j; } } catch (e) {}
  if (CONF.API) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 8000);
    try {
      const j = await (await fetch(CONF.API + "?thucdon=1", { signal: ctl.signal })).json();
      if (j && j.ok) {
        const gop = (cu, moi, giuAnh) => { if (!Array.isArray(moi) || !moi.length) return cu; const m = new Map(cu.map(x => [x.id, x])); return moi.filter(x => x && x.id).map(x => ({ ...(m.get(x.id) || {}), ...x, ...(giuAnh && !x.anh && m.get(x.id) ? { anh: m.get(x.id).anh } : {}) })); };
        data = { ...data, mon: gop(data.mon, j.mon, true), loai: gop(data.loai || [], j.loai, true) };
      }
    } catch (e) {} finally { clearTimeout(t); }
  }
  const het = v => v === true || String(v).toUpperCase() === "TRUE";
  D.loai = (data.loai || []).map(l => ({ ...l, giaKg: so(l.giaKg), kgNguoi: so(l.kgNguoi) || 0.3, kgMin: so(l.kgMin) || 0.3, kgBuoc: so(l.kgBuoc) || 0.1, het: het(l.het) }));
  D.loaiById = Object.fromEntries(D.loai.map(l => [l.id, l]));
  D.mon = (data.mon || []).filter(m => m.id && m.ten).map(m => ({ ...m, dv: m.dv || "đĩa", gia: so(m.gia), goc: so(m.goc), trang: Number(m.trang) || 1, het: het(m.het) }));
  D.mon.forEach(m => { if (m.dv === "kg") { m.L = D.loaiById[m.loai] || { id: m.loai, ten: m.muc, kgNguoi: 0.3, kgMin: 0.3, kgBuoc: 0.1 }; if (m.L.het) m.het = true; } });
  D.byId = Object.fromEntries(D.mon.map(m => [m.id, m]));
  D.mam = (data.mam || []).map(x => ({ ...x, mon: (x.mon || []).filter(([id]) => D.byId[id]) })).filter(x => x.mon.length);
  return D;
})();

/* ---------- Giỏ món đã chọn (lưu trên máy khách) ---------- */
const KEY = "nbs_gio_v1";
const G = (() => { try { const v = JSON.parse(localStorage.getItem(KEY)); return v && typeof v === "object" ? v : {}; } catch (e) { return {}; } })();
G.mon = G.mon || {}; G.nguoi = Number(G.nguoi) || 2;
const luu = () => { try { localStorage.setItem(KEY, JSON.stringify(G)); } catch (e) {} dispatchEvent(new CustomEvent("nbs:gio")); };
const gio = {
  get: id => G.mon[id] || 0,
  set(id, v) { if (v > 0) G.mon[id] = Number(Number(v).toFixed(2)); else delete G.mon[id]; luu(); },
  all: () => Object.entries(G.mon).filter(([id]) => !D.mon.length || D.byId[id]),
  clear() { G.mon = {}; luu(); },
  get nguoi() { return G.nguoi; },
  set nguoi(n) { G.nguoi = Math.min(50, Math.max(1, n)); luu(); }
};

/* ---------- Giá ---------- */
const donGia = m => m.dv === "kg" ? (m.gia || (m.L && m.L.giaKg) || null) : (m.gia || null);
const thanhTien = (m, v) => { const g = donGia(m); return g ? Math.round(g * v / 100) * 100 : null; };
const giaText = m => m.het ? "Tạm hết" : m.dv === "kg" ? (donGia(m) ? vnd(donGia(m)) + "/kg" : "Giá/kg: hỏi lễ tân") : m.gia ? vnd(m.gia) : "Hỏi giá";
const kgGoiY = (L, n) => tron(Math.max(L.kgMin, n * L.kgNguoi), L.kgBuoc);
const slText = (m, v) => m.dv === "kg" ? "~" + kgText(v) : v + " " + m.dv;
const tamTinh = () => { let t = 0, thieu = 0, n = 0; gio.all().forEach(([id, v]) => { const m = D.byId[id]; if (!m) return; n++; const x = thanhTien(m, v); x == null ? thieu++ : (t += x); }); return { t, thieu, n }; };
const gioText = () => gio.all().map(([id, v]) => { const m = D.byId[id]; return m ? (m.dv === "kg" ? m.ten + " ~" + kgText(v) : v + " × " + m.ten) : ""; }).filter(Boolean).join(", ");

/* ---------- Nút chọn số lượng / số cân ---------- */
function ctlHtml(m) {
  if (m.het) return "<span class='c-het'>Tạm hết</span>";
  const v = gio.get(m.id), id = esc(m.id);
  if (!v) return "<button type='button' class='c-them' data-them='" + id + "'>" + (m.dv === "kg" ? "Chọn ~" + kgText(kgGoiY(m.L, gio.nguoi)) : "+ Chọn") + "</button>";
  return "<span class='c-sl'><button type='button' data-bot='" + id + "' aria-label='Bớt " + esc(m.ten) + "'>−</button><output>" + esc(m.dv === "kg" ? kgText(v) : v + " " + m.dv) + "</output><button type='button' data-tang='" + id + "' aria-label='Thêm " + esc(m.ten) + "'>+</button></span>";
}
const ctl = m => "<span class='ctl' data-ctl='" + esc(m.id) + "'>" + ctlHtml(m) + "</span>";
const tagHtml = m => m.tag ? "<span class='td-tag t-" + esc(boDau(m.tag).replace(/\s+/g, "-")) + "'>" + esc(m.tag) + "</span>" : "";
const giaHtml = m => "<span class='gia'>" + esc(giaText(m)) + (m.gia && m.dv !== "kg" && !m.het ? "<small>/" + esc(m.dv) + "</small>" : "") + (m.goc && !m.het ? " <s>" + esc(vnd(m.goc)) + "</s>" : "") + "</span>";
const timKey = m => esc(boDau([m.ten, m.en, m.mo, m.muc, m.nhom].join(" ")));

function the(m) {   // thẻ món có ảnh
  return "<article class='mc' data-tim='" + timKey(m) + "'><button type='button' class='mc-anh' data-xem='" + esc(m.anh) + "' data-trang='" + m.trang + "' aria-label='Xem ảnh lớn: " + esc(m.ten) + "'><img src='" + esc(m.anh) + "' alt='' loading='lazy'></button>" + tagHtml(m) +
    "<div class='mc-b'><h4>" + esc(m.ten) + "</h4>" + (m.en ? "<p class='en'>" + esc(m.en) + "</p>" : "") + (m.mo ? "<p class='mo'>" + esc(m.mo) + "</p>" : "") + (m.can ? "<p class='mo'>" + esc(m.can) + "</p>" : "") +
    "<div class='mc-f'>" + giaHtml(m) + ctl(m) + "</div></div></article>";
}
function dong(m) {   // dòng món không có ảnh
  return "<div class='mr' data-tim='" + timKey(m) + "'><div class='mr-t'><b>" + esc(m.ten) + "</b> " + tagHtml(m) + (m.en || m.mo ? "<small>" + esc(m.mo || m.en) + "</small>" : "") + "</div>" + giaHtml(m) + ctl(m) + "</div>";
}
const ds = list => { const a = list.filter(m => m.anh), b = list.filter(m => !m.anh); return (a.length ? "<div class='mc-grid'>" + a.map(the).join("") + "</div>" : "") + (b.length ? "<div class='mr-list'>" + b.map(dong).join("") + "</div>" : ""); };
const theoMuc = list => { const muc = [...new Set(list.map(m => m.muc))]; return muc.map(mc => "<div class='td-muc'><h3>" + esc(mc) + "</h3>" + ds(list.filter(m => m.muc === mc)) + "</div>").join(""); };

/* ---------- Gợi ý theo số người ---------- */
const soNguoi = s => { const m = String(s || "").match(/(\d+)\s*(?:–|-)\s*(\d+)/) || String(s || "").match(/(\d+)\s*người/); return m ? [Number(m[1]), Number(m[2] || m[1])] : null; };
function comboChoN(n) {
  const cb = D.mon.filter(m => m.nhom === "Combo").map(m => ({ m, k: (soNguoi(m.ten) || [0])[0] }));
  const co = [...new Set(cb.map(x => x.k))].sort((a, b) => a - b);
  const k = co.find(x => x >= Math.min(n, co[co.length - 1])) || co[co.length - 1];
  return cb.filter(x => x.k === k).map(x => x.m);
}
function setLauChoN(n) {
  const sets = D.mon.filter(m => m.muc === "Set lẩu").map(m => ({ m, r: soNguoi(m.mo) })).filter(x => x.r);
  const vua = sets.filter(x => n >= x.r[0] - 1 && n <= x.r[1] + 1).map(x => x.m);
  return vua.length ? vua : sets.sort((a, b) => Math.abs(a.r[1] - n) - Math.abs(b.r[1] - n)).slice(0, 1).map(x => x.m);
}
function monLeChoN(n) {   // thực đơn gợi ý từ món bán chạy: [id, số lượng hoặc số cân]
  const c4 = Math.ceil(n / 4), out = [];
  const them = (id, v) => { const m = D.byId[id]; if (m && !m.het) out.push([m, v != null ? v : (m.dv === "kg" ? kgGoiY(m.L, n) : 1)]); };
  them("salad-rau-da-lat-sot-chanh-leo", c4);
  them("soup-mang-tay-thit-cua-be", n);
  them(n <= 6 ? "ca-chinh-nuong-muoi-ot" : "ca-tam-nuong-muoi-ot");
  if (n >= 3) { them("tom-cang-xanh-xoc-chay-toi"); them("ngao-hap-sa"); }
  if (n >= 4) them("bo-fuji-sot-tieu-den-dia", c4);
  them("rau-muong-xao-toi", c4);
  them("com-rang-hai-san", c4);
  return out;
}
const tienGoiY = list => { let t = 0, thieu = 0; list.forEach(([m, v]) => { const x = thanhTien(m, v); x == null ? thieu++ : (t += x); }); return (t ? "≈ " + vnd(t) : "") + (thieu ? (t ? " + " : "") + thieu + " món hỏi giá" : ""); };
function mini(m) {
  return "<div class='mini'>" + (m.anh ? "<img src='" + esc(m.anh) + "' alt='' loading='lazy'>" : "") + "<div class='mini-b'><b>" + esc(m.ten) + "</b>" +
    (m.mo ? "<details><summary>Gồm những món gì?</summary><p>" + esc(m.mo) + "</p></details>" : "") +
    "<div class='mc-f'>" + giaHtml(m) + ctl(m) + "</div></div></div>";
}
let mamChon = 0;
function mamHtml() {
  const mam = D.mam[Math.min(mamChon, D.mam.length - 1)], list = mam.mon.map(([id, q]) => [D.byId[id], q]);
  return "<div class='gy-c'><h3>Mâm 2 người nhà hàng gợi ý</h3><div class='seg seg-so' role='tablist' aria-label='Chọn mâm'>" +
    D.mam.map((x, k) => "<button type='button' role='tab' data-mam='" + k + "' aria-selected='" + (x === mam) + "'>" + esc(x.ten) + "</button>").join("") + "</div>" +
    "<ul class='gy-le'>" + list.map(([m, q]) => { const x = thanhTien(m, q); return "<li><span>" + esc(m.ten) + " <small>" + esc(slText(m, q)) + "</small></span><span>" + (x ? esc(vnd(x)) : "hỏi giá") + "</span></li>"; }).join("") + "</ul>" +
    "<p class='gy-tong'>" + esc(tienGoiY(list)) + "</p><button type='button' class='btn btn-solid gy-btn' data-themmam='" + D.mam.indexOf(mam) + "'>Thêm mâm này</button></div>";
}
function goiYHtml(n) {
  const le = monLeChoN(n);
  return "<h2 class='h-sec'>Gợi ý cho bàn " + n + " người</h2><p class='td-note'>Chọn nhanh một combo, một set lẩu, hoặc thực đơn món lẻ gợi ý từ các món bán chạy. Mọi số lượng đều chỉnh lại được.</p>" +
    "<div class='gy'>" +
    "<div class='gy-c'><h3>Combo vừa " + n + " người</h3>" + comboChoN(n).map(mini).join("") + (n > 10 ? "<p class='td-note'>Đoàn trên 10 người: ghép thêm combo, hoặc gọi lễ tân đặt tiệc từ 250.000đ/khách.</p>" : "") + "</div>" +
    "<div class='gy-c'><h3>Ăn lẩu</h3>" + setLauChoN(n).map(mini).join("") + "<button type='button' class='btn btn-line gy-btn' data-di='td-lau' data-lau='le'>Tự chọn lẩu: nước lẩu → đồ nhúng → rau</button></div>" +
    (n <= 2 && D.mam.length ? mamHtml() :
    "<div class='gy-c'><h3>Món lẻ gợi ý</h3><ul class='gy-le'>" + le.map(([m, v]) => "<li><span>" + esc(m.ten) + "</span><span>" + esc(slText(m, v)) + "</span></li>").join("") + "</ul>" +
    "<p class='gy-tong'>" + esc(tienGoiY(le)) + "</p><button type='button' class='btn btn-solid gy-btn' data-themgoiy='1'>Thêm cả thực đơn này</button></div>") +
    "</div>";
}

/* ---------- Hải sản theo cân: chọn con → cách chế biến → số cân ---------- */
const chon = {};
const nhanChe = (m, L) => {
  let t = m.ten;
  for (const k of [L.ten, L.ten.split(" ").slice(0, 2).join(" ")]) {
    const r = new RegExp("\\s*" + k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*", "iu");
    if (r.test(t)) { t = t.replace(r, " ").trim(); break; }
  }
  t = t.replace(/^[–-]\s*/, "");
  return t ? t[0].toUpperCase() + t.slice(1) : m.ten;
};
function theLoai(L) {
  const mon = D.mon.filter(m => m.loai === L.id);
  const daChon = mon.filter(m => gio.get(m.id));
  const cur = D.byId[chon[L.id]] || daChon[0] || mon.find(m => m.tag && m.anh) || mon.find(m => m.tag) || mon[0];
  chon[L.id] = cur.id;
  const anh = cur.anh || L.anh, v = gio.get(cur.id) || kgGoiY(L, gio.nguoi), tt = thanhTien(cur, v);
  return "<article class='sp' id='sp-" + esc(L.id) + "' data-tim='" + esc(boDau(L.ten + " " + mon.map(m => m.ten).join(" "))) + "'>" +
    (anh ? "<button type='button' class='mc-anh' data-xem='" + esc(anh) + "' data-trang='" + cur.trang + "' aria-label='Xem ảnh lớn'><img src='" + esc(anh) + "' alt='' loading='lazy'>" + (cur.anh ? "" : "<span class='sp-mh'>Ảnh minh họa món khác</span>") + "</button>" : "") +
    "<div class='sp-b'><h3>" + esc(L.ten) + "</h3><p class='mo'>" + esc([L.can, "cân thực tế khi chọn con tại nhà hàng"].filter(Boolean).join(" · ")) + "</p>" +
    "<p class='sp-gia" + (donGia(cur) && !L.het ? "" : " hoi") + "'>" + (L.het ? "Hôm nay tạm hết" : donGia(cur) ? vnd(donGia(cur)) + "<small>/kg" + (cur.gia && L.giaKg && cur.gia !== L.giaKg ? " · " + esc(nhanChe(cur, L).toLowerCase()) : "") + "</small>" : "Giá/kg theo thời giá hôm nay · hỏi lễ tân") + "</p>" +
    "<p class='lbl'>1. Cách chế biến</p><div class='chips sp-che'>" + mon.map(m => "<button type='button' class='chip' data-loai='" + esc(L.id) + "' data-che='" + esc(m.id) + "' aria-pressed='" + (m.id === cur.id) + "'>" + (gio.get(m.id) ? "✓ " : "") + esc(nhanChe(m, L)) + (m.tag ? " ★" : "") + "</button>").join("") + "</div>" +
    (cur.tag || cur.en ? "<p class='mo'>" + esc([cur.tag, cur.en].filter(Boolean).join(" · ")) + "</p>" : "") +
    "<p class='lbl'>2. Số cân <span>gợi ý cho " + gio.nguoi + " người: " + esc(kgText(kgGoiY(L, gio.nguoi))) + "</span></p>" +
    "<div class='sp-f'>" + ctl(cur) + "<span class='sp-tt'>" + (tt ? "≈ " + vnd(tt) : "") + "</span></div></div></article>";
}

/* ---------- Lẩu ---------- */
let lauCach = "set";
function lauTong() {
  const ds = D.mon.filter(m => ["Nước lẩu tùy chọn", "Đồ nhúng lẩu", "Rau lẩu tùy chọn"].includes(m.muc) && gio.get(m.id));
  let t = 0, thieu = 0; ds.forEach(m => { const x = thanhTien(m, gio.get(m.id)); x == null ? thieu++ : (t += x); });
  const coNuoc = ds.some(m => m.muc === "Nước lẩu tùy chọn");
  return ds.length ? "Nồi lẩu của bạn: " + ds.length + " món" + (t ? " · ≈ <b>" + vnd(t) + "</b>" : "") + (thieu ? " · " + thieu + " món hỏi giá" : "") + (coNuoc ? "" : "<br><small>Nhớ chọn nước lẩu ở bước 1.</small>") : "Chưa chọn món lẩu nào.";
}
function lauHtml() {
  const mon = mc => D.mon.filter(m => m.muc === mc);
  const sets = mon("Set lẩu"), nuoc = mon("Nước lẩu tùy chọn"), nhung = mon("Đồ nhúng lẩu"), rau = mon("Rau lẩu tùy chọn");
  const kem = nhung.filter(m => /^(bún|váng đậu|đậu phụ)/i.test(m.ten)), doNhung = nhung.filter(m => !kem.includes(m));
  const n = gio.nguoi;
  return "<h2 class='h-sec'>Lẩu</h2><div class='seg' role='tablist'><button type='button' role='tab' data-lau='set' aria-selected='" + (lauCach === "set") + "'>Gọi set lẩu</button><button type='button' role='tab' data-lau='le' aria-selected='" + (lauCach === "le") + "'>Tự chọn lẩu</button></div>" +
    (lauCach === "set"
      ? "<p class='td-note'>Set đã gồm nước lẩu, đồ nhúng và rau, chỉ việc chọn theo số người.</p>" + ds(sets)
      : "<p class='td-note'>Bàn " + n + " người thường gọi: 1 nồi nước lẩu · khoảng " + Math.max(2, Math.ceil(n / 2)) + " đĩa đồ nhúng · 1 đĩa rau lẩu · " + Math.max(1, Math.ceil(n / 3)) + " đĩa bún.</p>" +
        "<div class='buoc'><h3><span>1</span>Chọn nước lẩu</h3>" + ds(nuoc) + "</div>" +
        "<div class='buoc'><h3><span>2</span>Chọn đồ nhúng</h3>" + ds(doNhung) + "</div>" +
        "<div class='buoc'><h3><span>3</span>Rau lẩu & ăn kèm</h3>" + ds([...rau, ...kem]) + "</div>" +
        "<p class='lau-tong' id='lauTong'>" + lauTong() + "</p>");
}

/* ---------- Món nổi bật ---------- */
const TAB_NB = ["Bán chạy", "Nên thử", "Món đặc biệt"];
let tabNB = "Bán chạy";
const noiBatHtml = () => "<h2 class='h-sec'>Món nổi bật</h2><div class='seg' role='tablist'>" + TAB_NB.map(t => "<button type='button' role='tab' data-nb='" + esc(t) + "' aria-selected='" + (t === tabNB) + "'>" + esc(t) + " <small>" + D.mon.filter(m => m.tag === t).length + "</small></button>").join("") + "</div>" + ds(D.mon.filter(m => m.tag === tabNB));

/* ---------- Dựng trang Menu ---------- */
const MUC = [["td-goi-y", "Gợi ý"], ["td-noi-bat", "Nổi bật"], ["td-lau", "Lẩu"], ["td-hai-san", "Hải sản tươi"], ["td-khai-vi", "Khai vị"], ["td-mon-no", "Món ăn no"], ["td-do-uong", "Đồ uống"], ["td-combo", "Combo"]];
const root = document.getElementById("tdRoot");
let spChon = "";
const NHOM_HS = ["Cá", "Tôm – Cua", "Ngao – Ốc – Hàu – Mực"];
function nhomLoai(L) {
  const m = D.mon.find(x => x.loai === L.id && NHOM_HS.includes(x.nhom)), n = m ? m.nhom : "";
  return n === "Cá" ? "Cá" : n === "Tôm – Cua" ? (/^tom/.test(L.id) ? "Tôm" : "Cua – ghẹ") : "Ngao – ốc – ba ba";
}
const giaK = v => v >= 1e6 ? String(Math.round(v / 1e4) / 100).replace(".", ",") + "tr" : Math.round(v / 1000) + "k";
function spChipHtml(L) {
  const co = D.mon.some(m => m.loai === L.id && gio.get(m.id));
  return "<button type='button' class='chip sp-chip' data-sp='" + esc(L.id) + "' aria-pressed='" + (L.id === spChon) + "'>" + (co ? "✓ " : "") + esc(L.ten) +
    "<small>" + (L.het ? "tạm hết" : L.giaKg ? giaK(L.giaKg) + "/kg" : "hỏi giá") + "</small></button>";
}
function veHaiSan() {
  if (!D.loaiById[spChon]) spChon = (D.loai[0] || {}).id || "";
  const nhom = [...new Set(D.loai.map(nhomLoai))];
  const theoPhan = D.mon.filter(m => NHOM_HS.includes(m.nhom) && m.dv !== "kg");
  return "<h2 class='h-sec'>Hải sản tươi</h2><p class='td-note'>Chọn con, chọn cách chế biến, web gợi ý số cân theo số người và tính giá tạm. Nhân viên cân con thật trước khi chế biến.</p>" +
    "<div class='sp-pick' id='spPick'>" + nhom.map(g => "<div class='sp-nhom'><span>" + esc(g) + "</span><div class='chips'>" + D.loai.filter(L => nhomLoai(L) === g).map(spChipHtml).join("") + "</div></div>").join("") + "</div>" +
    "<div class='sp-grid' id='spThe'>" + (spChon ? theLoai(D.loaiById[spChon]) : "") + "</div><h3 class='td-h3'>Hải sản tính theo con, đĩa, set</h3>" + theoMuc(theoPhan);
}
function veSpPick() { const p = document.getElementById("spPick"); if (p) p.querySelectorAll("[data-sp]").forEach(b => { b.outerHTML = spChipHtml(D.loaiById[b.dataset.sp]); }); }
function veMuc(id) {
  const el = document.getElementById(id); if (!el) return;
  const nhom = n => D.mon.filter(m => m.nhom === n);
  el.innerHTML = id === "td-goi-y" ? goiYHtml(gio.nguoi) : id === "td-noi-bat" ? noiBatHtml() : id === "td-lau" ? lauHtml() : id === "td-hai-san" ? veHaiSan()
    : id === "td-khai-vi" ? "<h2 class='h-sec'>Khai vị</h2>" + theoMuc(nhom("Khai vị"))
    : id === "td-mon-no" ? "<h2 class='h-sec'>Món ăn no & ngoài hải sản</h2>" + theoMuc(nhom("Ngoài hải sản"))
    : id === "td-do-uong" ? "<h2 class='h-sec'>Đồ uống</h2>" + theoMuc(nhom("Đồ uống"))
    : "<h2 class='h-sec'>Tất cả combo</h2>" + theoMuc(nhom("Combo"));
}
function veGio() {
  const bar = document.getElementById("tdGio"); if (!bar) return;
  const { t, thieu, n } = tamTinh(), onMenu = location.hash === "#menu";
  bar.hidden = !n || !onMenu; document.body.classList.toggle("co-gio", !bar.hidden);
  bar.querySelector("[data-so]").textContent = n + " món";
  bar.querySelector("[data-tien]").textContent = (t ? "≈ " + vnd(t) : "") + (thieu ? (t ? " + " : "") + thieu + " món hỏi giá" : "");
  const p = document.getElementById("tdGioDs");
  if (p && !document.getElementById("tdGioPanel").hidden) {
    p.innerHTML = n ? gio.all().map(([id, v]) => { const m = D.byId[id]; const x = thanhTien(m, v); return "<div class='mr'><div class='mr-t'><b>" + esc(m.ten) + "</b></div><span class='gia'>" + (x ? (m.dv === "kg" ? "≈ " : "") + esc(vnd(x)) : "Hỏi giá") + "</span>" + ctl(m) + "</div>"; }).join("") : "<p class='muted'>Chưa chọn món nào.</p>";
    document.getElementById("tdGioTong").innerHTML = n ? "Tạm tính: <b>" + (t ? "≈ " + vnd(t) : "0đ") + "</b>" + (thieu ? " + " + thieu + " món hỏi giá" : "") + "<br><small>Hải sản theo cân tính theo số cân gợi ý; giá chính xác khi cân con thật tại nhà hàng.</small>" +
      (t ? "<br><small>Đặt món trước khi đặt bàn: cọc " + Math.round(COC.TI_LE * 100) + "% = <b>" + vnd(Math.round(t * COC.TI_LE / 1000) * 1000) + "</b>. Gọi hotline hủy trước giờ đến " + COC.HUY_TRUOC_GIO + " tiếng để được hoàn cọc.</small>" : "") : "";
  }
}
function lamMoi(id) {   // cập nhật mọi chỗ hiển thị một món
  document.querySelectorAll(".ctl[data-ctl='" + CSS.escape(id) + "']").forEach(el => { const m = D.byId[id]; if (m) el.innerHTML = ctlHtml(m); });
  const m = D.byId[id];
  if (m && m.dv === "kg") { const sp = document.getElementById("sp-" + m.loai); if (sp) sp.outerHTML = theLoai(m.L); veSpPick(); }
  const lt = document.getElementById("lauTong"); if (lt) lt.innerHTML = lauTong();
  veGio();
}

if (root) ready.then(() => {
  if (!D.mon.length) { root.innerHTML = "<p class='muted'>Chưa tải được thực đơn. <button type='button' class='lnk' data-trang='1'>Xem menu bản in</button></p>"; return; }
  root.innerHTML =
    "<div class='td-dau'><div class='td-nguoi'><span>Bàn của bạn</span><span class='c-sl'><button type='button' data-nguoi='-1' aria-label='Bớt người'>−</button><output id='tdNguoi'>" + gio.nguoi + "</output><button type='button' data-nguoi='1' aria-label='Thêm người'>+</button></span><span>người</span></div>" +
    "<label class='td-tim'><span class='sr'>Tìm món</span><input type='search' id='tdQ' placeholder='Tìm món: cua, tôm hùm, lẩu, matcha…' autocomplete='off'></label>" +
    "<button type='button' class='lnk' data-trang='1'>Xem menu bản in (44 trang)</button></div>" +
    "<nav class='td-cats' id='tdCats' aria-label='Mục thực đơn'>" + MUC.map(([id, t]) => "<a href='#menu' data-di='" + id + "'>" + esc(t) + "</a>").join("") + "</nav>" +
    "<div id='tdKq' hidden></div><div id='tdCacMuc'>" + MUC.map(([id]) => "<section class='td-sec' id='" + id + "'></section>").join("") + "</div>";
  MUC.forEach(([id]) => veMuc(id));
  const bar = document.createElement("div");
  bar.innerHTML = "<div class='td-gio' id='tdGio' hidden><div><b data-so></b><span data-tien></span></div><button type='button' class='btn btn-solid' data-mogio='1'>Xem món đã chọn</button></div>" +
    "<div class='td-panel' id='tdGioPanel' hidden role='dialog' aria-label='Món đã chọn'><div class='td-panel-in'><div class='td-panel-h'><h3>Món đã chọn</h3><button type='button' class='lnk' data-donggio='1'>Đóng</button></div><div id='tdGioDs'></div><p id='tdGioTong' class='td-note'></p>" +
    "<div class='bk-act'><button type='button' class='btn btn-line' data-xoagio='1'>Xoá hết</button><a class='btn btn-solid' href='#dat-ban' data-datban='1'>Đặt bàn với các món này</a></div></div></div>";
  document.body.appendChild(bar);
  veGio();

  const q = document.getElementById("tdQ"), kq = document.getElementById("tdKq"), cac = document.getElementById("tdCacMuc");
  q.addEventListener("input", () => {
    const t = boDau(q.value.trim());
    cac.hidden = !!t; kq.hidden = !t;
    if (!t) return;
    const hit = D.mon.filter(m => boDau([m.ten, m.en, m.mo, m.muc, m.nhom].join(" ")).includes(t)).slice(0, 60);
    kq.innerHTML = "<h2 class='h-sec'>Kết quả</h2>" + (hit.length ? ds(hit) : "<p class='muted'>Không thấy món này. Thử tên khác, hoặc <button type='button' class='lnk' data-trang='1'>xem menu bản in</button>.</p>");
  });
  const nav = document.getElementById("tdCats");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(es => es.forEach(en => {
      if (!en.isIntersecting) return;
      nav.querySelectorAll("a").forEach(a => a.classList.toggle("on", a.dataset.di === en.target.id));
      const on = nav.querySelector("a.on"); if (on) nav.scrollTo({ left: on.offsetLeft - 16, behavior: reduce ? "auto" : "smooth" });
    }), { rootMargin: "-150px 0px -60% 0px" });
    root.querySelectorAll(".td-sec").forEach(s => io.observe(s));
  }
});
addEventListener("hashchange", veGio);
let nguoiDaVe = gio.nguoi;
addEventListener("nbs:gio", () => {
  const o = document.getElementById("tdNguoi"); if (o) o.textContent = gio.nguoi;
  if (gio.nguoi === nguoiDaVe || !D.mon.length || !document.getElementById("td-goi-y")) return;
  nguoiDaVe = gio.nguoi;
  veMuc("td-goi-y"); D.loai.forEach(L => { const sp = document.getElementById("sp-" + L.id); if (sp) sp.outerHTML = theLoai(L); });
  if (lauCach === "le") veMuc("td-lau");
  document.querySelectorAll(".ctl[data-ctl]").forEach(el => { const m = D.byId[el.dataset.ctl]; if (m && m.dv === "kg") el.innerHTML = ctlHtml(m); });
});

/* ---------- Xem ảnh lớn / menu bản in ---------- */
const lb = document.getElementById("lb"), lbImg = document.getElementById("lbImg");
let trang = 1, cheDo = "trang";
function moTrang(n) {
  if (!lb) return;
  cheDo = "trang"; trang = Math.min(SO_TRANG, Math.max(1, n || 1));
  lbImg.src = trangAnh(trang); lbImg.alt = "Menu Nhà Bên Suối – trang " + trang + "/" + SO_TRANG;
  lb.classList.remove("mot"); lb.hidden = false; document.body.style.overflow = "hidden";
}
function moAnh(src, n) { if (!lb) return; cheDo = "anh"; trang = n || 1; lbImg.src = src; lbImg.alt = "Ảnh món"; lb.classList.add("mot"); lb.hidden = false; document.body.style.overflow = "hidden"; }
function dongLb() { if (lb) { lb.hidden = true; document.body.style.overflow = ""; } }
const sang = d => cheDo === "anh" ? moTrang(trang) : moTrang(trang + d > SO_TRANG ? 1 : trang + d < 1 ? SO_TRANG : trang + d);
if (lb) {
  document.getElementById("lbClose").addEventListener("click", dongLb);
  document.getElementById("lbPrev").addEventListener("click", () => sang(-1));
  document.getElementById("lbNext").addEventListener("click", () => sang(1));
  lb.addEventListener("click", e => { if (e.target === lb) dongLb(); });
  addEventListener("keydown", e => { if (lb.hidden) return; if (e.key === "Escape") dongLb(); if (e.key === "ArrowLeft") sang(-1); if (e.key === "ArrowRight") sang(1); });
}

/* ---------- Mọi nút trên trang (menu, giỏ, form đặt bàn) ---------- */
document.addEventListener("click", e => {
  const b = e.target.closest("[data-them],[data-tang],[data-bot],[data-nguoi],[data-sp],[data-mam],[data-themmam],[data-che],[data-lau],[data-nb],[data-di],[data-themgoiy],[data-mogio],[data-donggio],[data-xoagio],[data-datban],[data-xem],[data-trang]");
  if (!b || !D.mon.length && !b.dataset.trang) return;
  const d = b.dataset;
  if (d.them) {
    const m = D.byId[d.them]; if (!m) return;
    if (m.muc === "Nước lẩu tùy chọn") D.mon.filter(x => x.muc === m.muc && x.id !== m.id && gio.get(x.id)).forEach(x => { gio.set(x.id, 0); lamMoi(x.id); });
    gio.set(m.id, m.dv === "kg" ? kgGoiY(m.L, gio.nguoi) : 1); lamMoi(m.id);
  } else if (d.tang || d.bot) {
    const id = d.tang || d.bot, m = D.byId[id]; if (!m) return;
    const v = gio.get(id), up = !!d.tang;
    if (m.dv === "kg") { const b2 = m.L.kgBuoc; const nv = tron(v + (up ? b2 : -b2), b2); gio.set(id, nv < m.L.kgMin - 1e-9 ? 0 : Math.min(nv, 50)); }
    else gio.set(id, Math.min(99, v + (up ? 1 : -1)));
    lamMoi(id);
  } else if (d.nguoi) gio.nguoi = gio.nguoi + Number(d.nguoi);
  else if (d.sp) { spChon = d.sp; veSpPick(); const t = document.getElementById("spThe"); if (t) { t.innerHTML = theLoai(D.loaiById[spChon]); t.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }); } }
  else if (d.mam) { mamChon = Number(d.mam); veMuc("td-goi-y"); }
  else if (d.themmam) { D.mam[Number(d.themmam)].mon.forEach(([id, q]) => { const m = D.byId[id]; if (m && !m.het) { gio.set(id, q); lamMoi(id); } }); b.textContent = "Đã thêm mâm vào món đã chọn"; }
  else if (d.che) {
    chon[d.loai] = d.che; const L = D.loaiById[d.loai]; const sp = document.getElementById("sp-" + d.loai); if (sp && L) sp.outerHTML = theLoai(L);
  } else if (d.lau) {
    lauCach = d.lau; veMuc("td-lau");
    if (d.di) document.getElementById(d.di).scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
  } else if (d.nb) { tabNB = d.nb; veMuc("td-noi-bat"); }
  else if (d.di) { e.preventDefault(); const s = document.getElementById(d.di); if (s) s.scrollIntoView({ behavior: reduce ? "auto" : "smooth" }); }
  else if (d.themgoiy) { monLeChoN(gio.nguoi).forEach(([m, v]) => { gio.set(m.id, v); lamMoi(m.id); }); b.textContent = "Đã thêm vào món đã chọn"; }
  else if (d.mogio) { document.getElementById("tdGioPanel").hidden = false; veGio(); }
  else if (d.donggio) document.getElementById("tdGioPanel").hidden = true;
  else if (d.xoagio) { const ids = gio.all().map(([id]) => id); gio.clear(); ids.forEach(lamMoi); }
  else if (d.datban) { document.getElementById("tdGioPanel").hidden = true; dispatchEvent(new CustomEvent("nbs:datban", { detail: { nguoi: gio.nguoi } })); }
  else if (d.xem) moAnh(d.xem, Number(d.trang));
  else if (d.trang) moTrang(Number(d.trang));
});

window.NBSMenu = { ready, gio, giaText, vnd, boDau, ctl, ctlHtml, thanhTien, tamTinh, gioText, slText, comboChoN, setLauChoN, mini, data: D };
}
