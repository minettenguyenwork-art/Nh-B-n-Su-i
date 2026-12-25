/* =========================================================
 * import.js — Nhập sao kê ngân hàng (Excel .xlsx / CSV / .xls dạng HTML)
 * File được đọc ngay trên máy, không gửi đi đâu.
 * Các bước: đọc file → tìm dòng tiêu đề → nhận diện cột → tự phân loại
 *           → bạn duyệt, sửa → nhập vào ví đã chọn.
 * ========================================================= */
(function () {
  let S, D, h, ui;
  const PAGE = 100;

  /* ---------- Chuẩn hoá chữ: bỏ dấu, viết hoa, chỉ giữ chữ và số ---------- */
  const norm = (s) =>
    String(s == null ? "" : s)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[đĐ]/g, "D")
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, " ")
      .trim();
  const has = (text, kw) => (" " + text + " ").includes(" " + kw + " ");

  function hash(str) {
    let x = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      x ^= str.charCodeAt(i);
      x = Math.imul(x, 0x01000193);
    }
    return (x >>> 0).toString(36);
  }

  /* =========================================================
   * 1. ĐỌC FILE → BẢNG (mảng các dòng)
   * ========================================================= */
  async function readTable(file) {
    const buf = await file.arrayBuffer();
    const b = new Uint8Array(buf);
    if (b[0] === 0x50 && b[1] === 0x4b) return readXlsx(buf);
    if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46)
      throw new Error("App chưa đọc được file PDF. Hãy tải sao kê dạng Excel (.xlsx) hoặc CSV từ internet banking / app ngân hàng.");
    if (b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11 && b[3] === 0xe0)
      throw new Error("Đây là file .xls đời cũ. Hãy mở bằng Excel hoặc Google Sheets rồi lưu lại dạng .xlsx (hoặc .csv) và nhập lại.");
    const text = decodeText(b);
    if (/<table[\s>]/i.test(text.slice(0, 200000))) return readHtml(text);
    return readCsv(text);
  }

  function decodeText(b) {
    if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder("utf-16le").decode(b);
    if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder("utf-16be").decode(b);
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(b).replace(/^\uFEFF/, "");
    } catch (e) {
      return new TextDecoder("windows-1258").decode(b);
    }
  }

  function readCsv(text) {
    const first = text.split(/\r?\n/).slice(0, 15).join("\n");
    const count = (c) => first.split(c).length;
    const delim = [",", ";", "\t", "|"].sort((a, b) => count(b) - count(a))[0];
    const rows = [];
    let row = [],
      cell = "",
      q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') {
          if (text[i + 1] === '"') {
            cell += '"';
            i++;
          } else q = false;
        } else cell += c;
      } else if (c === '"') q = true;
      else if (c === delim) {
        row.push(cell);
        cell = "";
      } else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(cell);
        rows.push(row);
        row = [];
        cell = "";
      } else cell += c;
    }
    if (cell || row.length) {
      row.push(cell);
      rows.push(row);
    }
    return { rows: rows.map((r) => r.map((x) => x.trim())), date1904: false };
  }

  function readHtml(text) {
    const doc = new DOMParser().parseFromString(text, "text/html");
    const tables = [...doc.querySelectorAll("table")];
    if (!tables.length) throw new Error("Không tìm thấy bảng dữ liệu trong file.");
    const t = tables.sort((a, b) => b.rows.length - a.rows.length)[0];
    const rows = [...t.rows].map((tr) => {
      const out = [];
      [...tr.cells].forEach((td) => {
        out.push(td.textContent.replace(/\s+/g, " ").trim());
        for (let k = 1; k < (td.colSpan || 1); k++) out.push("");
      });
      return out;
    });
    return { rows, date1904: false };
  }

  /* ----- Đọc .xlsx: giải nén zip bằng DecompressionStream, đọc XML ----- */
  async function unzip(buf) {
    const dv = new DataView(buf);
    let e = buf.byteLength - 22;
    while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error("File Excel bị lỗi hoặc không đúng định dạng.");
    const n = dv.getUint16(e + 10, true);
    let p = dv.getUint32(e + 16, true);
    const td = new TextDecoder();
    const entries = {};
    for (let i = 0; i < n; i++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true);
      const csize = dv.getUint32(p + 20, true);
      const nl = dv.getUint16(p + 28, true),
        xl = dv.getUint16(p + 30, true),
        cl = dv.getUint16(p + 32, true);
      const off = dv.getUint32(p + 42, true);
      const name = td.decode(new Uint8Array(buf, p + 46, nl));
      entries[name.replace(/\\/g, "/")] = { method, csize, off };
      p += 46 + nl + xl + cl;
    }
    return {
      names: Object.keys(entries),
      async text(name) {
        const key = Object.keys(entries).find((k) => k.toLowerCase() === name.toLowerCase());
        if (!key) return null;
        const en = entries[key];
        const ln = dv.getUint16(en.off + 26, true),
          le = dv.getUint16(en.off + 28, true);
        const data = new Uint8Array(buf, en.off + 30 + ln + le, en.csize);
        if (en.method === 0) return td.decode(data);
        if (typeof DecompressionStream === "undefined") throw new Error("Trình duyệt này quá cũ để đọc file Excel. Hãy cập nhật trình duyệt hoặc dùng file CSV.");
        const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
        return td.decode(await new Response(stream).arrayBuffer());
      },
    };
  }

  const xml = (s) => new DOMParser().parseFromString(s, "application/xml");
  const tags = (node, name) => [...node.getElementsByTagNameNS("*", name)];
  const colIndex = (ref) => {
    const m = /^([A-Z]+)/.exec(ref || "");
    if (!m) return -1;
    let n = 0;
    for (const ch of m[1]) n = n * 26 + ch.charCodeAt(0) - 64;
    return n - 1;
  };

  async function readXlsx(buf) {
    const z = await unzip(buf);
    const wbText = await z.text("xl/workbook.xml");
    if (!wbText) throw new Error("Không đọc được file Excel này.");
    const date1904 = /date1904\s*=\s*"(1|true)"/i.test(wbText);
    const ssText = await z.text("xl/sharedStrings.xml");
    const shared = ssText ? tags(xml(ssText), "si").map((si) => tags(si, "t").map((t) => t.textContent).join("")) : [];
    const sheetNames = z.names.filter((n) => /^xl\/worksheets\/[^/]+\.xml$/i.test(n));
    let best = [];
    for (const name of sheetNames) {
      const doc = xml(await z.text(name));
      const rows = [];
      tags(doc, "row").forEach((r, ri) => {
        const rn = parseInt(r.getAttribute("r"), 10) || ri + 1;
        const out = [];
        tags(r, "c").forEach((c, ci) => {
          let idx = colIndex(c.getAttribute("r"));
          if (idx < 0) idx = ci;
          const t = c.getAttribute("t");
          const v = tags(c, "v")[0];
          let val = "";
          if (t === "s") val = v ? shared[+v.textContent] ?? "" : "";
          else if (t === "inlineStr") val = tags(c, "t").map((x) => x.textContent).join("");
          else if (t === "str" || t === "e") val = v ? v.textContent : "";
          else if (t === "b") val = v ? v.textContent === "1" : "";
          else if (v && v.textContent !== "") val = Number(v.textContent);
          out[idx] = val;
        });
        rows[rn - 1] = Array.from(out, (x) => (x === undefined ? "" : x));
      });
      const dense = Array.from(rows, (x) => x || []);
      if (dense.length > best.length) best = dense;
    }
    return { rows: best, date1904 };
  }

  /* =========================================================
   * 2. NHẬN DIỆN CỘT
   * ========================================================= */
  // Thứ tự ưu tiên khi một tiêu đề khớp nhiều vai trò
  const ROLES = [
    ["balance", ["SO DU", "BALANCE", "DU CUOI"]],
    ["desc", ["NOI DUNG", "MO TA", "DIEN GIAI", "CHI TIET", "DESCRIPTION", "REMARK", "REMARKS", "DETAIL", "DETAILS", "NARRATIVE", "GHI CHU", "TRANSACTION CONTENT", "PARTICULARS"]],
    ["date", ["NGAY", "DATE", "THOI GIAN", "TIME", "NGAY GD"]],
    ["debit", ["NO", "GHI NO", "DEBIT", "DEBITS", "RUT", "RUT RA", "WITHDRAWAL", "WITHDRAWALS", "TIEN RA", "PS NO", "CHI", "SO TIEN CHI", "DR"]],
    ["credit", ["CO", "GHI CO", "CREDIT", "CREDITS", "GUI", "GUI VAO", "DEPOSIT", "DEPOSITS", "TIEN VAO", "PS CO", "THU", "SO TIEN THU", "CR"]],
    ["amount", ["SO TIEN", "AMOUNT", "GIA TRI", "PHAT SINH", "SO TIEN GD"]],
  ];
  function roleOf(header) {
    const t = norm(header);
    if (!t || t.length > 60) return null;
    for (const [role, kws] of ROLES) if (kws.some((k) => has(t, k))) return role;
    return null;
  }
  function mapRow(cells) {
    const map = {};
    cells.forEach((c, i) => {
      const r = roleOf(c);
      if (!r || map[r] !== undefined) return;
      // Ưu tiên cột "Ngày giao dịch" hơn "Ngày hiệu lực"
      map[r] = i;
    });
    const dates = cells.map((c, i) => [norm(c), i]).filter(([t]) => roleOf(t) === "date");
    const gd = dates.find(([t]) => has(t, "GIAO DICH") || has(t, "GD") || has(t, "TRANSACTION"));
    if (gd) map.date = gd[1];
    const score =
      Object.keys(map).length +
      (map.date !== undefined ? 1 : 0) +
      (map.debit !== undefined || map.credit !== undefined || map.amount !== undefined ? 1 : 0) +
      (map.debit !== undefined && map.credit !== undefined ? 1 : 0); // tách Nợ/Có rõ ràng hơn 1 cột số tiền
    const ok = map.date !== undefined && (map.debit !== undefined || map.credit !== undefined || map.amount !== undefined);
    return { map, score: ok ? score : 0 };
  }
  function detect(rows) {
    let best = { score: 0 };
    const lim = Math.min(rows.length - 1, 60);
    for (let i = 0; i < lim; i++) {
      const r = rows[i] || [];
      const single = mapRow(r);
      if (single.score > best.score) best = { ...single, row: i, skip: 1, headers: r.map(String) };
      // Tiêu đề 2 tầng: "Số tiền" gộp ô ở trên, "Nợ | Có" ở dưới
      const nx = rows[i + 1] || [];
      if (single.score && parseDate(nx[single.map.date])) continue; // dòng dưới đã là dữ liệu
      let carry = "";
      const merged = [];
      for (let c = 0; c < Math.max(r.length, nx.length); c++) {
        const top = String(r[c] ?? "").trim();
        if (top) carry = top;
        const bottom = String(nx[c] ?? "").trim();
        merged.push(bottom ? (top || carry) + " " + bottom : top);
      }
      const two = mapRow(merged);
      if (two.score > best.score) best = { ...two, row: i, skip: 2, headers: merged };
    }
    if (!best.score) return null;
    return { map: best.map, start: best.row + best.skip, headers: best.headers };
  }

  /* ---------- Đọc giá trị ---------- */
  function parseDate(v, date1904) {
    if (typeof v === "number" && v > 20000 && v < 80000) {
      const days = Math.floor(v) + (date1904 ? 1462 : 0);
      const d = new Date(Date.UTC(1899, 11, 30) + days * 86400000);
      return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0");
    }
    const s = String(v || "").trim();
    let m = /(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})/.exec(s);
    let y, mo, d;
    if (m) [, y, mo, d] = m.map(Number);
    else {
      m = /(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})/.exec(s);
      if (!m) return null;
      [, d, mo, y] = m.map(Number);
      if (y < 100) y += 2000;
    }
    if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 2000 || y > 2100) return null;
    return y + "-" + String(mo).padStart(2, "0") + "-" + String(d).padStart(2, "0");
  }
  function parseAmount(v) {
    if (typeof v === "number") return v;
    let s = String(v || "").trim();
    if (!s) return 0;
    const neg = /^\(.*\)$/.test(s) || /^-|-$|^−/.test(s.replace(/\s/g, ""));
    s = s.replace(/[^0-9.,]/g, "");
    if (!s) return 0;
    s = s.replace(/[.,]\d{1,2}$/, ""); // bỏ phần thập phân ",00" / ".00"
    const n = parseInt(s.replace(/[.,]/g, ""), 10) || 0;
    return neg ? -n : n;
  }

  function extract(table, map, start) {
    const out = [];
    const { rows, date1904 } = table;
    for (let i = start; i < rows.length; i++) {
      const r = rows[i] || [];
      const date = parseDate(r[map.date], date1904);
      if (!date) continue;
      let amt = 0;
      if (map.debit !== undefined || map.credit !== undefined) {
        const dr = Math.abs(parseAmount(r[map.debit]));
        const cr = Math.abs(parseAmount(r[map.credit]));
        amt = cr - dr;
      } else if (map.amount !== undefined) amt = parseAmount(r[map.amount]);
      if (!amt) continue;
      const desc = String(map.desc !== undefined ? r[map.desc] : "").replace(/\s+/g, " ").trim();
      const bal = map.balance !== undefined && r[map.balance] !== "" ? parseAmount(r[map.balance]) : null;
      out.push({ date, amount: Math.abs(Math.round(amt)), dir: amt > 0 ? "in" : "out", desc, bal, signed: amt });
    }
    // Chỉ có 1 cột số tiền mà không khoản nào âm (ví dụ sao kê thẻ tín dụng) → coi tất cả là khoản chi
    if (map.debit === undefined && map.credit === undefined && out.length && out.every((r) => r.signed > 0)) out.forEach((r) => (r.dir = "out"));
    return out;
  }

  /* =========================================================
   * 3. TỰ PHÂN LOẠI
   * ========================================================= */
  // Từ khoá (đã bỏ dấu, viết hoa) → danh mục. Từ khoá dài hơn được ưu tiên.
  const BUILTIN = {
    out: {
      c_an_uong: ["GRAB FOOD", "GRABFOOD", "SHOPEE FOOD", "SHOPEEFOOD", "BAEMIN", "BE FOOD", "BEFOOD", "KFC", "LOTTERIA", "JOLLIBEE", "MCDONALD", "MCDONALDS", "PIZZA", "PIZZA HUT", "DOMINO", "NHA HANG", "QUAN AN", "QUAN AN NGON", "BUN BO", "BUN CHA", "BUN RIEU", "HU TIEU", "MI QUANG", "BANH CUON", "XOI", "PHO BO", "PHO GA", "COM TAM", "LAU NUONG", "NUONG", "BANH MI", "RESTAURANT", "FOOD", "AN SANG", "AN TRUA", "AN TOI", "TIEN AN"],
      c_cafe: ["HIGHLANDS", "HIGHLAND", "PHUC LONG", "STARBUCKS", "THE COFFEE HOUSE", "COFFEE HOUSE", "KATINAT", "CONG CAPHE", "CONG CA PHE", "TRUNG NGUYEN", "GONG CHA", "KOI THE", "TOCOTOCO", "MIXUE", "PHE LA", "CAFE", "CA PHE", "CAPHE", "COFFEE", "TRA SUA"],
      c_di_cho: ["BACH HOA XANH", "BHX", "WINMART", "VINMART", "COOPMART", "CO OPMART", "CO OP", "COOP", "LOTTE MART", "AEON", "BIG C", "MM MEGA", "MEGA MARKET", "EMART", "KINGFOOD", "CIRCLE K", "CIRCLEK", "GS25", "FAMILYMART", "MINISTOP", "7 ELEVEN", "SIEU THI", "DI CHO", "CHO DAU MOI"],
      c_di_lai: ["GRAB", "BE GROUP", "XANH SM", "GSM", "VINFAST", "PETROLIMEX", "PVOIL", "XANG", "DO XANG", "VETC", "EPASS", "GUI XE", "GIU XE", "VE XE", "VEXERE", "VIETJET", "VIETNAM AIRLINES", "BAMBOO AIRWAYS", "TAXI", "MAI LINH", "VINASUN", "GOJEK", "BE BIKE", "BE CAR"],
      c_hoa_don: ["EVN", "DIEN LUC", "TIEN DIEN", "TIEN NUOC", "CAP NUOC", "SAWACO", "VIETTEL", "VNPT", "MOBIFONE", "VINAPHONE", "FPT TELECOM", "INTERNET", "CUOC", "TRUYEN HINH", "NAP DIEN THOAI", "PHI SMS", "SMS BANKING", "PHI QUAN LY TAI KHOAN", "PHI DICH VU", "PHI THUONG NIEN"],
      c_mua_sam: ["SHOPEE", "SHOPEEPAY", "LAZADA", "TIKI", "SENDO", "TIKTOK SHOP", "TIKTOK", "UNIQLO", "ZARA", "H M", "THE GIOI DI DONG", "TGDD", "DIEN MAY XANH", "FPT SHOP", "CELLPHONES", "IKEA", "NGUYEN KIM"],
      c_suc_khoe: ["PHARMACITY", "LONG CHAU", "AN KHANG", "NHA THUOC", "BENH VIEN", "PHONG KHAM", "VINMEC", "MEDLATEC", "HOAN MY", "TIEN THUOC", "MUA THUOC", "NHA KHOA"],
      c_giai_tri: ["CGV", "LOTTE CINEMA", "GALAXY", "BHD", "NETFLIX", "SPOTIFY", "YOUTUBE", "STEAM", "APPLE COM", "APPLE COM BILL", "GOOGLE", "AGODA", "BOOKING", "TRAVELOKA", "KLOOK", "KHACH SAN", "HOTEL", "DU LICH"],
      c_lam_dep: ["HASAKI", "GUARDIAN", "WATSONS", "SPA", "SALON", "NAIL", "CAT TOC", "LAM TOC"],
      c_giao_duc: ["HOC PHI", "FAHASA", "TIKI BOOK", "UDEMY", "COURSERA", "ELSA", "KHOA HOC", "MUA SACH"],
      c_nha_cua: ["TIEN NHA", "THUE NHA", "TIEN PHONG", "PHI QUAN LY", "CHUNG CU", "PHI DICH VU CHUNG CU"],
      c_hieu_hi: ["MUNG CUOI", "DAM CUOI", "DAM HIEU", "PHONG BI", "VIENG", "SINH NHAT", "QUA TANG"],
    },
    in: {
      c_luong: ["LUONG", "TIEN LUONG", "SALARY", "PAYROLL", "TRA LUONG"],
      c_thuong: ["THUONG", "BONUS", "THUONG TET"],
      c_lai: ["LAI TIEN GUI", "TRA LAI", "TIEN LAI", "INTEREST", "LAI TK", "LAI TIET KIEM"],
      c_khac_thu: ["HOAN TIEN", "REFUND", "CASHBACK"],
    },
  };
  const BUILTIN_LIST = { out: [], in: [] };
  Object.entries(BUILTIN).forEach(([dir, map]) =>
    Object.entries(map).forEach(([cid, kws]) => kws.forEach((k) => BUILTIN_LIST[dir].push({ k, cid })))
  );
  BUILTIN_LIST.out.sort((a, b) => b.k.length - a.k.length);
  BUILTIN_LIST.in.sort((a, b) => b.k.length - a.k.length);

  const catType = (cid) => (S.get("categories", cid) || {}).type;
  function fallback(dir) {
    const id = dir === "in" ? "c_khac_thu" : "c_khac_chi";
    if (S.get("categories", id)) return id;
    const c = S.all("categories").find((x) => x.type === dir);
    return c ? c.id : "";
  }
  function suggest(desc, dir) {
    const t = norm(desc);
    const rules = S.all("rules")
      .filter((r) => r.type === dir && catType(r.categoryId) === dir)
      .sort((a, b) => b.keyword.length - a.keyword.length);
    for (const r of rules) if (has(t, r.keyword)) return { cid: r.categoryId, by: "rule", kw: r.keyword };
    for (const b of BUILTIN_LIST[dir]) if (has(t, b.k) && catType(b.cid) === dir) return { cid: b.cid, by: "auto", kw: b.k };
    return { cid: fallback(dir), by: "none" };
  }

  const STOP = new Set(
    ("TT CT TU TOI DEN CHUYEN TIEN KHOAN THANH TOAN GIAO DICH NOI DUNG MA SO TAI TK ACCT NGAN HANG MBVCB VCB IBFT FT QR POS ATM VISA MASTER MASTERCARD CARD THE PAYMENT " +
      "TRANSFER TO FROM FOR REF TRACE NAPAS VNPAY QRPAY CK NHAN GD VIETCOMBANK TECHCOMBANK MB MBBANK BIDV ACB VPBANK TPBANK SACOMBANK AGRIBANK VIETINBANK HDBANK " +
      "SHB OCB MSB VIB NGAY LUC VND VA CUA CHO MUA HANG BANK THANG NAM PHI ONLINE INTERNET MOBILE APP SMARTBANKING DIGIBANK QUA BOI VE ID REFNO VIET NAM VN HCM HN HA NOI HO CHI MINH " +
      // họ và tên đệm phổ biến, để không lấy tên người làm từ khoá
      "NGUYEN TRAN LE PHAM HOANG HUYNH PHAN VU VO DANG BUI DO HO NGO DUONG LY DINH TRUONG LAM MAI CAO LUONG TRINH VAN THI DUC HUU MINH NGOC THANH QUOC XUAN")
      .split(" ")
  );
  function guessKeyword(row) {
    if (row.kw) return row.kw;
    const toks = norm(row.desc)
      .split(" ")
      .filter((w) => w.length >= 3 && !/\d/.test(w) && !STOP.has(w));
    return toks.slice(0, 2).join(" ");
  }

  /* =========================================================
   * 4. TRẠNG THÁI DUYỆT
   * ========================================================= */
  function buildRows(raw, walletId) {
    const seen = {};
    const existing = S.all("txns").filter((t) => t.src !== "import");
    return raw.map((r, i) => {
      const base = [walletId, r.date, r.dir, r.amount, norm(r.desc)].join("|");
      seen[base] = (seen[base] || 0) + 1;
      const id = "imp_" + hash(base + "|" + seen[base]) + hash(base.split("").reverse().join("") + seen[base]);
      const prev = S.state.txns.some((t) => t.id === id); // đã nhập lần trước (kể cả đã xoá)
      const dup = !prev && existing.some((t) => t.date === r.date && t.amount === r.amount && t.type === r.dir);
      const sg = suggest(r.desc, r.dir);
      return { ...r, i, id, prev, dup, cid: sg.cid, by: sg.by, kw: sg.kw, manual: false, inc: !prev && !dup };
    });
  }

  function startReview(table, fileName) {
    const det = detect(table.rows);
    const ws = S.all("wallets");
    const walletId =
      (S.state.settings.importWallet && S.get("wallets", S.state.settings.importWallet) && S.state.settings.importWallet) ||
      (ws.find((w) => w.type === "bank") || ws[0] || {}).id;
    ui.imp = { table, fileName, det, map: det ? { ...det.map } : {}, start: det ? det.start : 0, walletId, filter: "all", page: 1, rows: [] };
    if (det) recompute();
    h.go("import");
    window.scrollTo(0, 0);
    h.toast(ui.imp.rows.length ? `Đã đọc ${ui.imp.rows.length} giao dịch` : "Chưa nhận diện được, hãy chọn cột");
  }
  function recompute() {
    const st = ui.imp;
    const raw = extract(st.table, st.map, st.start);
    st.rows = buildRows(raw, st.walletId);
    const bals = raw.filter((r) => r.bal !== null);
    st.endBal = null;
    if (bals.length) {
      const desc = raw.length > 1 && raw[0].date > raw[raw.length - 1].date;
      st.endBal = desc ? bals[0].bal : bals[bals.length - 1].bal;
    }
    const w = S.get("wallets", st.walletId);
    st.adjust = st.endBal !== null && w && !w.initial && !S.all("txns").some((t) => t.walletId === w.id);
  }

  /* =========================================================
   * 5. GIAO DIỆN
   * ========================================================= */
  function catOptions(cur) {
    const group = (type, label) =>
      `<optgroup label="${label}">${S.all("categories")
        .filter((c) => c.type === type)
        .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
        .map((c) => `<option value="${c.id}" ${c.id === cur ? "selected" : ""}>${h.esc(Icon.text(c.icon) + c.name)}</option>`)
        .join("")}</optgroup>`;
    return group("out", "Khoản chi") + group("in", "Khoản thu");
  }

  function rowHtml(r) {
    const type = catType(r.cid) || r.dir;
    const badge = r.prev
      ? `<span class="imp-badge">↩︎ Đã nhập trước đó</span>`
      : r.dup
        ? `<span class="imp-badge warn">${Icon.inline("i:warning")} Có thể trùng với khoản bạn đã ghi tay</span>`
        : r.by === "none"
          ? `<span class="imp-badge q">${Icon.inline("i:question")} Chưa rõ, hãy chọn danh mục</span>`
          : r.by === "rule"
            ? `<span class="imp-badge ok">✓ Theo quy tắc của bạn</span>`
            : "";
    return `<div class="imp-row ${r.inc ? "" : "off"}" data-row="${r.i}">
      <label class="imp-check"><input type="checkbox" data-imp="inc" data-i="${r.i}" ${r.inc ? "checked" : ""} ${r.prev ? "disabled" : ""} aria-label="Nhập khoản này"></label>
      <div class="imp-main">
        <div class="imp-top"><span class="muted small">${D.short(r.date)}</span><b class="amt ${type === "in" ? "inc" : "exp"}">${type === "in" ? "+" : "−"}${window.Finance.money(r.amount)}</b></div>
        <div class="imp-desc">${h.esc(r.desc || "(không có nội dung)")}</div>
        <select data-imp="cat" data-i="${r.i}" ${r.prev ? "disabled" : ""}>${catOptions(r.cid)}</select>
        ${badge}
        <div class="rule-slot"></div>
      </div>
    </div>`;
  }

  function mappingHtml(st) {
    const heads = st.det ? st.det.headers : (st.table.rows.find((r) => r && r.filter((x) => x !== "").length >= 3) || []).map(String);
    const roles = [
      ["date", "Ngày giao dịch"],
      ["desc", "Nội dung"],
      ["debit", "Số tiền ghi nợ (tiền ra)"],
      ["credit", "Số tiền ghi có (tiền vào)"],
      ["amount", "Số tiền (âm là chi)"],
      ["balance", "Số dư"],
    ];
    return `<div class="form map-form">${roles
      .map(
        ([role, label]) => `<label>${label}<select data-imp="map" data-role="${role}"><option value="">— Không dùng —</option>${heads
          .map((hd, i) => (String(hd).trim() ? `<option value="${i}" ${st.map[role] === i ? "selected" : ""}>${h.esc(String(hd).slice(0, 40))}</option>` : ""))
          .join("")}</select></label>`
      )
      .join("")}
      <label>Dữ liệu bắt đầu từ dòng<input type="number" min="1" data-imp="start" value="${st.start + 1}" inputmode="numeric"></label></div>`;
  }

  function view() {
    const st = ui.imp;
    if (!st) return h.empty("📥", "Chưa chọn file sao kê.", "openImport", "Chọn file");
    const wsel = `<select data-imp="wallet">${S.all("wallets")
      .map((w) => `<option value="${w.id}" ${w.id === st.walletId ? "selected" : ""}>${h.esc(w.name)}</option>`)
      .join("")}</select>`;
    if (!st.det || !st.rows.length) {
      return h.section(
        "Chưa nhận diện được sao kê",
        `<p class="hint">File <b>${h.esc(st.fileName)}</b> đã đọc được ${st.table.rows.length} dòng, nhưng app chưa tìm thấy cột ngày và số tiền${st.det ? " có dữ liệu hợp lệ" : ""}. Hãy chọn tay các cột bên dưới (lấy từ dòng tiêu đề của bảng).</p>
        ${mappingHtml(st)}
        <div class="btn-row"><button class="btn ghost" data-act="impCancel">Huỷ</button></div>`
      );
    }
    const rows = st.rows;
    const n = {
      auto: rows.filter((r) => !r.prev && r.by !== "none").length,
      none: rows.filter((r) => !r.prev && r.by === "none").length,
      dup: rows.filter((r) => r.dup).length,
      prev: rows.filter((r) => r.prev).length,
    };
    const dates = rows.map((r) => r.date).sort();
    let list = rows;
    if (st.filter === "none") list = rows.filter((r) => !r.prev && r.by === "none");
    if (st.filter === "dup") list = rows.filter((r) => r.dup || r.prev);
    const shown = list.slice(0, st.page * PAGE);
    const w = S.get("wallets", st.walletId);
    const onlyCash = !S.all("wallets").some((x) => x.type !== "cash");

    return `
    <section class="card">
      <div class="card-head"><h2>${Icon.inline("i:file")} ${h.esc(st.fileName)}</h2></div>
      <p class="hint">${rows.length} giao dịch · ${D.short(dates[0])} → ${D.short(dates[dates.length - 1])}. File chỉ được đọc trên máy này, không gửi đi đâu.</p>
      <div class="form"><label>Nhập vào ví${wsel}</label></div>
      ${onlyCash ? `<p class="hint small">Bạn chưa có ví ngân hàng. <button class="link" data-act="addWallet">+ Tạo ví ngân hàng</button></p>` : ""}
      <div class="imp-stats">
        <span>${Icon.inline("i:check")} Tự phân loại <b>${n.auto}</b></span>
        <span>${Icon.inline("i:question")} Chưa rõ <b>${n.none}</b></span>
        ${n.dup ? `<span>${Icon.inline("i:warning")} Có thể trùng <b>${n.dup}</b></span>` : ""}
        ${n.prev ? `<span>↩︎ Đã nhập trước <b>${n.prev}</b></span>` : ""}
      </div>
      ${
        st.endBal !== null && w
          ? `<label class="switch imp-adjust"><input type="checkbox" data-imp="adjust" ${st.adjust ? "checked" : ""}> Cập nhật số dư ví "${h.esc(w.name)}" thành <b>${window.Finance.money(st.endBal)}</b> (số dư cuối trong sao kê)</label>`
          : ""
      }
      <details class="tbl-wrap"><summary>Cột dữ liệu (app tự nhận diện, sửa nếu sai)</summary>${mappingHtml(st)}</details>
    </section>
    <div class="seg">
      <button class="${st.filter === "all" ? "on" : ""}" data-act="impFilter" data-f="all">Tất cả ${rows.length}</button>
      <button class="${st.filter === "none" ? "on" : ""}" data-act="impFilter" data-f="none">Chưa rõ ${n.none}</button>
      <button class="${st.filter === "dup" ? "on" : ""}" data-act="impFilter" data-f="dup">Trùng ${n.dup + n.prev}</button>
    </div>
    <section class="card imp-list">
      ${shown.length ? shown.map(rowHtml).join("") : `<p class="muted center">Không có khoản nào.</p>`}
      ${list.length > shown.length ? `<button class="btn ghost" data-act="impMore">Xem thêm ${list.length - shown.length} khoản</button>` : ""}
    </section>
    <div class="imp-bar">
      <button class="btn ghost" data-act="impCancel">Huỷ</button>
      <button class="btn grow" data-act="impCommit" id="impCommitBtn">${commitLabel()}</button>
    </div>`;
  }
  function commitLabel() {
    const k = ui.imp.rows.filter((r) => r.inc).length;
    return k ? `Nhập ${k} khoản` : "Chưa chọn khoản nào";
  }

  function openSheet() {
    h.openSheet(
      "Nhập sao kê ngân hàng",
      `<div class="form">
        <p class="hint">Tải sao kê từ internet banking hoặc app ngân hàng dưới dạng <b>Excel (.xlsx)</b> hoặc <b>CSV</b>, rồi chọn file ở đây. App sẽ tự nhận diện các cột, tự xếp từng khoản vào danh mục, rồi để bạn xem lại trước khi nhập.</p>
        <label class="btn file-btn">${Icon.inline("i:folder")} Chọn file sao kê<input type="file" id="stmtFile" accept=".xlsx,.xls,.csv,.txt,.htm,.html,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" hidden></label>
        <ul class="tips small">
          <li>${Icon.inline("i:lock")} File được đọc ngay trên điện thoại, <b>không gửi đi đâu</b>.</li>
          <li>Nhập lại cùng một sao kê (hoặc sao kê có ngày trùng nhau) sẽ không bị ghi trùng.</li>
          <li>Khi bạn sửa danh mục, app có thể <b>nhớ quy tắc</b> để lần sau tự xếp đúng.</li>
          <li>Chưa đọc được PDF.</li>
        </ul>
      </div>`
    );
  }

  /* =========================================================
   * 6. HÀNH ĐỘNG
   * ========================================================= */
  const acts = {
    openImport() {
      openSheet();
    },
    impCancel() {
      ui.imp = null;
      h.go("money");
    },
    impFilter(d) {
      ui.imp.filter = d.f;
      ui.imp.page = 1;
      h.render();
    },
    impMore() {
      ui.imp.page++;
      h.render();
    },
    impRule(d, el) {
      const st = ui.imp;
      const r = st.rows[+d.i];
      const kw = norm(el.closest(".rule-bar").querySelector("input").value);
      if (kw.length < 2) return h.toast("Từ khoá quá ngắn");
      const type = catType(r.cid);
      S.upsert("rules", { id: "r_" + hash(type + "|" + kw), keyword: kw, categoryId: r.cid, type });
      let k = 0;
      st.rows.forEach((x) => {
        if (x === r || x.manual || x.prev || x.dir !== type) return;
        if (has(norm(x.desc), kw)) {
          x.cid = r.cid;
          x.by = "rule";
          k++;
        }
      });
      h.render();
      h.toast(k ? `Đã nhớ và áp dụng cho ${k} khoản khác` : "Đã nhớ quy tắc cho lần sau");
    },
    impCommit() {
      const st = ui.imp;
      const pick = st.rows.filter((r) => r.inc && !r.prev);
      if (!pick.length) return h.toast("Chưa chọn khoản nào");
      const items = pick.map((r) => ({
        id: r.id,
        type: catType(r.cid) || r.dir,
        amount: r.amount,
        categoryId: r.cid,
        walletId: st.walletId,
        toWalletId: "",
        date: r.date,
        note: r.desc.slice(0, 160),
        src: "import",
      }));
      S.upsertMany("txns", items);
      if (st.adjust && st.endBal !== null) {
        const w = S.get("wallets", st.walletId);
        let effect = 0;
        S.all("txns").forEach((t) => {
          if (t.walletId === w.id) effect += t.type === "in" ? t.amount : -t.amount;
          if (t.type === "transfer" && t.toWalletId === w.id) effect += t.amount;
        });
        S.upsert("wallets", { id: w.id, initial: st.endBal - effect });
      }
      S.state.settings.importWallet = st.walletId;
      const last = pick.map((r) => r.date).sort().pop();
      ui.imp = null;
      ui.moneyMonth = last.slice(0, 7);
      ui.moneyTab = "book";
      h.go("money");
      h.toast(`Đã nhập ${items.length} khoản`);
    },
    manageRules() {
      rulesSheet();
    },
    async deleteRule(d) {
      S.remove("rules", d.id);
      rulesSheet();
    },
  };

  function rulesSheet() {
    const rules = S.all("rules").sort((a, b) => a.keyword.localeCompare(b.keyword));
    h.openSheet(
      "Quy tắc tự phân loại",
      `<p class="hint">Khi nhập sao kê, khoản nào có nội dung chứa từ khoá sẽ được xếp vào danh mục tương ứng. Quy tắc được tạo khi bạn sửa danh mục lúc duyệt sao kê.</p>
      ${
        rules.length
          ? `<div class="list">${rules
              .map((r) => {
                const c = S.get("categories", r.categoryId) || { icon: "❔", name: "Danh mục đã xoá" };
                return `<div class="row"><div class="row-main"><div class="row-title">“${h.esc(r.keyword)}”</div><div class="row-meta"><span>→ ${Icon.label(c.icon, c.name)}</span></div></div><button class="icon-btn" data-act="deleteRule" data-id="${r.id}" aria-label="Xoá quy tắc">✕</button></div>`;
              })
              .join("")}</div>`
          : `<p class="muted">Chưa có quy tắc nào.</p>`
      }`
    );
  }

  function bind() {
    document.addEventListener("change", async (e) => {
      const el = e.target;
      if (el.id === "stmtFile" && el.files[0]) {
        const f = el.files[0];
        try {
          h.toast("Đang đọc file…");
          const table = await readTable(f);
          h.closeSheet();
          setTimeout(() => startReview(table, f.name), 80);
        } catch (err) {
          console.warn(err);
          h.toast(err.message || "Không đọc được file này");
        }
        el.value = "";
        return;
      }
      const kind = el.dataset && el.dataset.imp;
      if (!kind || !ui.imp) return;
      const st = ui.imp;
      if (kind === "inc") {
        const r = st.rows[+el.dataset.i];
        r.inc = el.checked;
        el.closest(".imp-row").classList.toggle("off", !r.inc);
        document.getElementById("impCommitBtn").textContent = commitLabel();
      } else if (kind === "cat") {
        const r = st.rows[+el.dataset.i];
        r.cid = el.value;
        r.manual = true;
        r.by = "manual";
        const row = el.closest(".imp-row");
        const type = catType(r.cid);
        const amt = row.querySelector(".amt");
        amt.className = "amt " + (type === "in" ? "inc" : "exp");
        amt.textContent = (type === "in" ? "+" : "−") + window.Finance.money(r.amount);
        const b = row.querySelector(".imp-badge.q");
        if (b) b.remove();
        const c = S.get("categories", r.cid);
        row.querySelector(".rule-slot").innerHTML = `<div class="rule-bar">
          <span>Lần sau tự xếp các khoản có chữ</span>
          <input value="${h.esc(guessKeyword(r))}" aria-label="Từ khoá">
          <span>vào <b>${Icon.label(c.icon, c.name)}</b>?</span>
          <button class="btn ghost" data-act="impRule" data-i="${r.i}">Nhớ</button></div>`;
      } else if (kind === "wallet") {
        st.walletId = el.value;
        recompute();
        h.render();
      } else if (kind === "adjust") {
        st.adjust = el.checked;
      } else if (kind === "map") {
        const v = el.value === "" ? undefined : +el.value;
        if (v === undefined) delete st.map[el.dataset.role];
        else st.map[el.dataset.role] = v;
        if (!st.det) st.det = { headers: (st.table.rows.find((r) => r && r.filter((x) => x !== "").length >= 3) || []).map(String), map: st.map, start: st.start };
        recompute();
        h.render();
      } else if (kind === "start") {
        st.start = Math.max(0, (+el.value || 1) - 1);
        recompute();
        h.render();
      }
    });
  }

  window.Importer = {
    init(helpers) {
      h = helpers;
      S = h.S;
      D = h.D;
      ui = h.ui;
      Object.assign(h.acts, acts);
      bind();
    },
    view,
    // để kiểm thử
    _: { readTable, detect, extract, suggest, parseAmount, parseDate, norm },
  };
})();
