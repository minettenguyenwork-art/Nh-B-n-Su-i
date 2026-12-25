/* =========================================================
 * finance.js — Tài chính cá nhân: Sổ thu chi · Báo cáo · Ngân sách · Ví
 * app.js gọi Finance.init(h) để nối vào giao diện chung.
 * ========================================================= */
(function () {
  let S, D, h, ui;

  const WALLET_TYPES = {
    cash: { label: "Tiền mặt", icon: "💵" },
    bank: { label: "Ngân hàng", icon: "🏦" },
    ewallet: { label: "Ví điện tử", icon: "📱" },
    credit: { label: "Thẻ tín dụng", icon: "💳" },
    saving: { label: "Tiết kiệm", icon: "🐷" },
  };
  const TYPE_LABEL = { out: "Chi", in: "Thu", transfer: "Chuyển" };

  /* ---------- Định dạng tiền ---------- */
  const nf = new Intl.NumberFormat("vi-VN");
  const money = (n) => nf.format(Math.round(n || 0)) + " ₫";
  const signed = (n) => (n > 0 ? "+" : n < 0 ? "−" : "") + nf.format(Math.abs(Math.round(n))) + " ₫";
  function short(n) {
    const a = Math.abs(n),
      s = n < 0 ? "−" : "";
    const f = (v) => (Math.round(v * 10) / 10).toString().replace(".", ",");
    if (a >= 1e9) return s + f(a / 1e9) + " tỷ";
    if (a >= 1e6) return s + f(a / 1e6) + "tr";
    if (a >= 1e3) return s + Math.round(a / 1e3) + "k";
    return s + Math.round(a);
  }
  const parseMoney = (v) => parseInt(String(v || "").replace(/\D/g, ""), 10) || 0;

  /* ---------- Dữ liệu ---------- */
  const monthOf = (k) => k.slice(0, 7);
  function shiftMonth(m, n) {
    const [y, mm] = m.split("-").map(Number);
    const d = new Date(y, mm - 1 + n, 1);
    return D.key(d).slice(0, 7);
  }
  function monthLabel(m) {
    const [y, mm] = m.split("-").map(Number);
    return "Tháng " + mm + "/" + y;
  }
  function cats(type) {
    return S.all("categories")
      .filter((c) => c.type === type)
      .sort((a, b) => (a.order ?? 999) - (b.order ?? 999) || (a.createdAt || 0) - (b.createdAt || 0));
  }
  function cat(id) {
    return S.get("categories", id) || { id, name: "Danh mục đã xoá", icon: "❔" };
  }
  function wallets() {
    return S.all("wallets").sort((a, b) => (a.order ?? 999) - (b.order ?? 999) || (a.createdAt || 0) - (b.createdAt || 0));
  }
  function wallet(id) {
    return S.get("wallets", id);
  }
  function txns() {
    return S.all("txns");
  }
  function txIn(m) {
    return txns().filter((t) => monthOf(t.date) === m);
  }
  function balance(wid) {
    const w = wallet(wid);
    let b = (w && w.initial) || 0;
    txns().forEach((t) => {
      if (t.type === "in" && t.walletId === wid) b += t.amount;
      else if (t.type === "out" && t.walletId === wid) b -= t.amount;
      else if (t.type === "transfer") {
        if (t.walletId === wid) b -= t.amount;
        if (t.toWalletId === wid) b += t.amount;
      }
    });
    return b;
  }
  function totalBalance() {
    return wallets().reduce((s, w) => s + balance(w.id), 0);
  }
  function sums(list) {
    let inc = 0,
      out = 0;
    list.forEach((t) => {
      if (t.type === "in") inc += t.amount;
      else if (t.type === "out") out += t.amount;
    });
    return { inc, out, net: inc - out };
  }
  function byCategory(list, type) {
    const map = {};
    list.filter((t) => t.type === type).forEach((t) => (map[t.categoryId] = (map[t.categoryId] || 0) + t.amount));
    return Object.entries(map)
      .map(([id, v]) => ({ cat: cat(id), value: v }))
      .sort((a, b) => b.value - a.value);
  }
  function budget(catId) {
    return S.get("budgets", "b_" + (catId || "total"));
  }

  /* =========================================================
   * BIỂU ĐỒ (SVG thuần, chạm để xem số liệu)
   * ========================================================= */
  // Thanh có 2 góc trên bo 4px, chân bám đường gốc
  function barPath(x, y, w, hgt) {
    if (hgt <= 0) return "";
    const r = Math.min(4, w / 2, hgt);
    return `M${x},${y + hgt}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + hgt}Z`;
  }
  function niceMax(v) {
    if (v <= 0) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
    return 10 * p;
  }
  /* groups: [{label, values:[...], tip}], series: [{name, cls}] */
  function barChart(groups, series, opt) {
    opt = opt || {};
    const W = 340,
      H = opt.height || 170,
      L = 34,
      R = 4,
      T = 8,
      B = 22;
    const pw = W - L - R,
      ph = H - T - B;
    const max = niceMax(Math.max(0, ...groups.flatMap((g) => g.values)));
    const gw = pw / groups.length;
    const inner = Math.min(gw * 0.72, series.length * 16);
    const bw = (inner - 2 * (series.length - 1)) / series.length;
    let grid = "";
    [0, 0.5, 1].forEach((f) => {
      const y = T + ph - ph * f;
      grid += `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" class="${f === 0 ? "axis" : "gridl"}"/>`;
      grid += `<text x="${L - 5}" y="${y + 3.5}" text-anchor="end" class="tick">${f === 0 ? "0" : short(max * f)}</text>`;
    });
    let bars = "",
      hits = "",
      labels = "";
    const every = opt.labelEvery || 1;
    groups.forEach((g, i) => {
      const gx = L + gw * i + (gw - inner) / 2;
      g.values.forEach((v, j) => {
        const bh = (v / max) * ph;
        bars += `<path d="${barPath(gx + j * (bw + 2), T + ph - bh, bw, bh)}" class="${series[j].cls}${g.dim ? " dim" : ""}"/>`;
      });
      hits += `<rect x="${L + gw * i}" y="${T}" width="${gw}" height="${ph + B}" class="hit" data-tip="${h.esc(g.tip)}"/>`;
      if (i % every === 0 || g.always)
        labels += `<text x="${L + gw * i + gw / 2}" y="${H - 6}" text-anchor="middle" class="tick${g.bold ? " b" : ""}">${h.esc(g.label)}</text>`;
    });
    const legend =
      series.length > 1
        ? `<div class="legend">${series.map((s) => `<span><i class="${s.cls}"></i>${s.name}</span>`).join("")}</div>`
        : "";
    return `${legend}<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${h.esc(opt.label || "")}">${grid}${bars}${labels}${hits}</svg><div class="tip" hidden></div></div>`;
  }

  /* =========================================================
   * MẪU HTML
   * ========================================================= */
  function txRow(t) {
    let icon, title, sub, amt, cls;
    if (t.type === "transfer") {
      const a = wallet(t.walletId),
        b = wallet(t.toWalletId);
      icon = "🔁";
      title = "Chuyển tiền";
      sub = (a ? a.name : "?") + " → " + (b ? b.name : "?");
      amt = money(t.amount);
      cls = "neutral";
    } else {
      const c = cat(t.categoryId),
        w = wallet(t.walletId);
      icon = c.icon;
      title = t.note || c.name;
      sub = (t.note ? c.name + " · " : "") + (w ? w.name : "");
      amt = (t.type === "in" ? "+" : "−") + money(t.amount);
      cls = t.type === "in" ? "inc" : "exp";
    }
    return `<div class="row tx" data-act="editTx" data-id="${t.id}">
      <span class="tx-icon">${Icon.tile(icon, t.type === "transfer" ? "dark" : "")}</span>
      <div class="row-main"><div class="row-title">${h.esc(title)}</div><div class="row-meta"><span>${h.esc(sub)}</span></div></div>
      <div class="amt ${cls}">${amt}</div>
    </div>`;
  }

  function progress(spent, limit) {
    const pct = limit ? spent / limit : 0;
    const st = pct >= 1 ? ["crit", "⛔ Vượt ngân sách"] : pct >= 0.8 ? ["warn", "⚠️ Sắp hết"] : ["good", ""];
    return {
      bar: `<div class="pbar ${st[0]}"><i style="width:${Math.min(100, pct * 100).toFixed(1)}%"></i></div>`,
      status: st[1],
      pct,
    };
  }

  /* =========================================================
   * MÀN HÌNH TIỀN
   * ========================================================= */
  function view() {
    const m = ui.moneyMonth;
    const list = txIn(m);
    const s = sums(list);
    const head = `<section class="money-hero">
      <div class="mh-top">
        <button class="icon-btn" data-act="mMonth" data-n="-1" aria-label="Tháng trước">‹</button>
        <b>${monthLabel(m)}</b>
        <button class="icon-btn" data-act="mMonth" data-n="1" aria-label="Tháng sau">›</button>
      </div>
      <div class="mh-bal"><span>Tổng số dư các ví</span><b>${money(totalBalance())}</b></div>
      <div class="stats">
        <div class="stat"><span>Thu</span><b>${short(s.inc)}</b></div>
        <div class="stat"><span>Chi</span><b>${short(s.out)}</b></div>
        <div class="stat"><span>Còn lại</span><b>${s.net < 0 ? "−" : ""}${short(Math.abs(s.net))}</b></div>
      </div>
    </section>`;
    const tabs = [
      ["book", "Sổ thu chi"],
      ["report", "Báo cáo"],
      ["budget", "Ngân sách"],
      ["wallets", "Ví"],
    ];
    const seg = `<div class="seg">${tabs
      .map(([id, lb]) => `<button class="${ui.moneyTab === id ? "on" : ""}" data-act="mTab" data-t="${id}">${lb}</button>`)
      .join("")}</div>`;
    const body = { book: viewBook, report: viewReport, budget: viewBudget, wallets: viewWallets }[ui.moneyTab](list);
    return head + seg + body;
  }

  function viewBook(list) {
    let items = list;
    let filter = "";
    if (ui.moneyCat) {
      const c = cat(ui.moneyCat);
      items = list.filter((t) => t.categoryId === ui.moneyCat);
      filter = `<div class="filter-chip">Đang lọc: ${Icon.label(c.icon, c.name)} <button data-act="mClearCat" aria-label="Bỏ lọc">✕</button></div>`;
    }
    if (!items.length)
      return `<section class="card">${filter}${h.empty("🧾", "Chưa có khoản thu chi nào trong tháng này.", "addTx", "+ Ghi khoản chi")}<div class="btn-row"><button class="btn ghost" data-act="openImport">📥 Nhập từ sao kê ngân hàng</button></div></section>`;
    const groups = {};
    items
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0))
      .forEach((t) => (groups[t.date] = groups[t.date] || []).push(t));
    return (
      `<section class="card">${filter}` +
      Object.entries(groups)
        .map(([k, ts]) => {
          const s = sums(ts);
          return `<div class="sub-h day-h"><span>${D.short(k)}</span><span>${s.out ? "−" + short(s.out) : ""}${s.inc ? " +" + short(s.inc) : ""}</span></div><div class="list">${ts.map(txRow).join("")}</div>`;
        })
        .join("") +
      `</section>`
    );
  }

  function viewReport(list) {
    const m = ui.moneyMonth;
    const s = sums(list);
    if (!txns().length) return `<section class="card">${h.empty("📊", "Ghi vài khoản thu chi để xem báo cáo.", "addTx", "+ Ghi khoản chi")}</section>`;

    // 1. Chi theo danh mục — thanh ngang xếp hạng (một màu, độ dài = số tiền)
    // Tháng đang diễn ra: so với cùng kỳ tháng trước (cùng số ngày), tránh so 8 ngày với cả tháng
    const pm = shiftMonth(m, -1);
    const isCur = m === monthOf(D.today());
    const upTo = isCur ? D.today().slice(8) : "31";
    const prevOut = sums(txIn(pm).filter((t) => t.date.slice(8) <= upTo)).out;
    const pLabel = isCur ? `cùng kỳ tháng trước (1–${Number(upTo)}/${Number(pm.slice(5))})` : "tháng trước";
    const cmp =
      prevOut > 0
        ? `<p class="hint">So với ${pLabel}: <b class="${s.out > prevOut ? "danger" : ""}">${s.out >= prevOut ? "tăng" : "giảm"} ${Math.round(
            (Math.abs(s.out - prevOut) / prevOut) * 100
          )}%</b> (${short(prevOut)} → ${short(s.out)})</p>`
        : "";
    const bc = byCategory(list, "out");
    const top = bc.length ? bc[0].value : 1;
    const catRows = bc.length
      ? bc
          .map(
            (r) => `<button class="cat-bar" data-act="mFilterCat" data-id="${r.cat.id}">
          <span class="cb-icon">${Icon.tile(r.cat.icon, "sm")}</span>
          <span class="cb-main"><span class="cb-top"><span>${h.esc(r.cat.name)}</span><b>${money(r.value)}</b></span>
          <span class="cb-track"><i style="width:${((r.value / top) * 100).toFixed(1)}%"></i></span></span>
          <span class="cb-pct">${Math.round((r.value / (s.out || 1)) * 100)}%</span>
        </button>`
          )
          .join("")
      : `<p class="muted">Tháng này chưa có khoản chi.</p>`;

    // 2. Thu – chi 6 tháng
    const months = [];
    for (let i = 5; i >= 0; i--) months.push(shiftMonth(m, -i));
    const g6 = months.map((mm) => {
      const x = sums(txIn(mm));
      return {
        label: "T" + Number(mm.slice(5)),
        values: [x.inc, x.out],
        bold: mm === m,
        tip: `${monthLabel(mm)}\nThu: ${money(x.inc)}\nChi: ${money(x.out)}\nCòn lại: ${signed(x.net)}`,
      };
    });
    const chart6 = barChart(g6, [
      { name: "Thu", cls: "s1" },
      { name: "Chi", cls: "s2" },
    ], { label: "Thu và chi 6 tháng gần nhất" });

    // 3. Chi từng ngày trong tháng
    const [y, mm] = m.split("-").map(Number);
    const nDays = new Date(y, mm, 0).getDate();
    const today = D.today();
    const daily = [];
    for (let d = 1; d <= nDays; d++) {
      const k = m + "-" + String(d).padStart(2, "0");
      const v = list.filter((t) => t.type === "out" && t.date === k).reduce((a, t) => a + t.amount, 0);
      daily.push({ label: String(d), values: [v], dim: k > today, always: d === 1 || d === nDays, tip: `${D.short(k)}\nChi: ${money(v)}` });
    }
    const daysPassed = m < monthOf(today) ? nDays : m > monthOf(today) ? 0 : Number(today.slice(8));
    const avg = daysPassed ? s.out / daysPassed : 0;
    const chartD = barChart(daily, [{ name: "Chi", cls: "s2" }], { height: 140, labelEvery: 5, label: "Chi tiêu từng ngày" });

    // 4. Nguồn thu
    const bi = byCategory(list, "in");
    const incRows = bi.length
      ? `<table class="tbl">${bi
          .map((r) => `<tr><td>${Icon.label(r.cat.icon, r.cat.name)}</td><td>${money(r.value)}</td></tr>`)
          .join("")}<tr class="sum"><td>Tổng thu</td><td>${money(s.inc)}</td></tr></table>`
      : `<p class="muted">Tháng này chưa có khoản thu.</p>`;

    return (
      h.section("Chi theo danh mục", `<div class="big-num">${money(s.out)}</div>${cmp}<div class="cat-bars">${catRows}</div><p class="hint small">Chạm vào danh mục để xem chi tiết các khoản.</p>`) +
      h.section(
        "Thu – chi 6 tháng",
        chart6 +
          `<details class="tbl-wrap"><summary>Xem bảng số liệu</summary><table class="tbl"><tr class="th"><td>Tháng</td><td>Thu</td><td>Chi</td></tr>${months
            .map((mm) => {
              const x = sums(txIn(mm));
              return `<tr><td>${monthLabel(mm)}</td><td>${money(x.inc)}</td><td>${money(x.out)}</td></tr>`;
            })
            .join("")}</table></details>`
      ) +
      h.section("Chi từng ngày", chartD + (avg ? `<p class="hint small">Trung bình <b>${money(avg)}</b>/ngày${daysPassed < nDays ? ` · Dự kiến cả tháng ≈ <b>${short(avg * nDays)}</b>` : ""}</p>` : "")) +
      h.section("Nguồn thu", incRows)
    );
  }

  function viewBudget(list) {
    const m = ui.moneyMonth;
    const today = D.today();
    const [y, mm] = m.split("-").map(Number);
    const nDays = new Date(y, mm, 0).getDate();
    const passed = m < monthOf(today) ? 1 : m > monthOf(today) ? 0 : Number(today.slice(8)) / nDays;
    const spent = byCategory(list, "out");
    const spentOf = (id) => (spent.find((r) => r.cat.id === id) || { value: 0 }).value;
    const totalOut = sums(list).out;

    const tb = budget(null);
    let top;
    if (tb) {
      const p = progress(totalOut, tb.amount);
      const left = tb.amount - totalOut;
      const daysLeft = m === monthOf(today) ? nDays - Number(today.slice(8)) + 1 : 0;
      top = `<div class="bud big" data-act="editBudget" data-cat="">
        <div class="bud-top"><b>Tổng chi tiêu tháng</b><span>${money(totalOut)} / ${money(tb.amount)}</span></div>
        <div class="pwrap">${p.bar}<span class="today-mark" style="left:${(passed * 100).toFixed(1)}%" title="Hôm nay"></span></div>
        <div class="bud-sub"><span>${p.status || (left >= 0 ? "Còn " + money(left) : "")}</span>${
          daysLeft && left > 0 ? `<span>≈ ${money(left / daysLeft)}/ngày</span>` : ""
        }</div>
      </div>`;
    } else {
      top = `<div class="empty"><div class="empty-icon">${Icon.tile("i:target", "lg dark")}</div><p>Đặt hạn mức chi tiêu mỗi tháng để biết mình còn được tiêu bao nhiêu.</p>
        <button class="btn ghost" data-act="editBudget" data-cat="">Đặt ngân sách tổng</button></div>`;
    }

    const catBudgets = S.all("budgets")
      .filter((b) => b.categoryId)
      .map((b) => ({ b, c: cat(b.categoryId), spent: spentOf(b.categoryId) }))
      .sort((a, b) => b.spent / b.b.amount - a.spent / a.b.amount);
    const rows = catBudgets
      .map(({ b, c, spent: sp }) => {
        const p = progress(sp, b.amount);
        return `<div class="bud" data-act="editBudget" data-cat="${c.id}">
          <div class="bud-top"><span>${Icon.label(c.icon, c.name)}</span><span>${short(sp)} / ${short(b.amount)}</span></div>
          <div class="pwrap">${p.bar}<span class="today-mark" style="left:${(passed * 100).toFixed(1)}%"></span></div>
          ${p.status ? `<div class="bud-sub"><span>${p.status}</span></div>` : ""}
        </div>`;
      })
      .join("");

    return (
      h.section("Ngân sách " + monthLabel(m).toLowerCase(), top + `<p class="hint small">Vạch dọc là vị trí của hôm nay trong tháng: nếu thanh chi tiêu vượt qua vạch là đang tiêu nhanh hơn kế hoạch.</p>`) +
      h.section(
        "Theo danh mục",
        (rows || `<p class="muted">Chưa đặt ngân sách cho danh mục nào.</p>`) +
          `<div class="btn-row"><button class="btn ghost" data-act="editBudget" data-cat="pick">+ Đặt ngân sách danh mục</button></div>`
      ) +
      `<p class="muted small center">Ngân sách áp dụng giống nhau cho mọi tháng.</p>`
    );
  }

  function viewWallets() {
    const ws = wallets();
    const rows = ws
      .map((w) => {
        const t = WALLET_TYPES[w.type] || WALLET_TYPES.cash;
        const b = balance(w.id);
        return `<div class="row" data-act="editWallet" data-id="${w.id}">
          <span class="tx-icon">${Icon.tile(t.icon)}</span>
          <div class="row-main"><div class="row-title">${h.esc(w.name)}</div><div class="row-meta"><span>${t.label}</span></div></div>
          <div class="amt ${b < 0 ? "exp" : ""}">${money(b)}</div>
        </div>`;
      })
      .join("");
    return (
      h.section(
        "Ví & tài khoản",
        `<div class="list">${rows}</div>
        <div class="row total-row"><b>Tổng cộng</b><b>${money(totalBalance())}</b></div>
        <div class="btn-row"><button class="btn ghost" data-act="addWallet">+ Thêm ví</button><button class="btn ghost" data-act="addTx" data-type="transfer">${Icon.inline("i:transfer")} Chuyển tiền</button></div>
        <div class="btn-row"><button class="btn ghost" data-act="openImport">${Icon.inline("i:import")} Nhập sao kê ngân hàng (Excel, CSV)</button></div>`
      ) +
      h.section(
        "Danh mục",
        `<p class="hint">${cats("out").length} danh mục chi · ${cats("in").length} danh mục thu</p>
        <div class="btn-row"><button class="btn ghost" data-act="manageCats">Sửa danh mục</button><button class="btn ghost" data-act="manageRules">Quy tắc tự phân loại (${S.all("rules").length})</button></div>`
      )
    );
  }

  /* ---------- Thẻ trên màn hình Hôm nay ---------- */
  function todayCard() {
    const k = D.today();
    const m = monthOf(k);
    const list = txIn(m);
    const todayOut = list.filter((t) => t.type === "out" && t.date === k).reduce((a, t) => a + t.amount, 0);
    const mOut = sums(list).out;
    const tb = budget(null);
    let bud = "";
    if (tb) {
      const p = progress(mOut, tb.amount);
      bud = `<div class="pwrap">${p.bar}</div><div class="bud-sub"><span>${p.status || "Còn " + money(tb.amount - mOut)}</span><span>Ngân sách ${short(tb.amount)}</span></div>`;
    }
    return h.section(
      "Chi tiêu",
      `<div class="money-today" data-act="goMoney">
        <div><span class="muted small">Hôm nay</span><b>${money(todayOut)}</b></div>
        <div><span class="muted small">Tháng này</span><b>${money(mOut)}</b></div>
      </div>${bud}`,
      `<button class="mini" data-act="addTx">+ Ghi chi</button>`
    );
  }

  /* =========================================================
   * BẢNG NHẬP LIỆU
   * ========================================================= */
  function catGrid(type, cur) {
    const list = cats(type);
    const sel = cur && list.some((c) => c.id === cur) ? cur : list[0] && list[0].id;
    return `<div class="cat-grid" data-for="${type}">${list
      .map(
        (c) => `<label><input type="radio" name="cat_${type}" value="${c.id}" ${c.id === sel ? "checked" : ""}>
        <span>${Icon.tile(c.icon, "sm")}${h.esc(c.name)}</span></label>`
      )
      .join("")}</div>`;
  }
  function walletSelect(name, cur) {
    return `<select name="${name}">${wallets()
      .map((w) => `<option value="${w.id}" ${w.id === cur ? "selected" : ""}>${h.esc(w.name)} (${short(balance(w.id))})</option>`)
      .join("")}</select>`;
  }

  function txForm(t, preset) {
    t = t || {};
    preset = preset || {};
    const isNew = !t.id;
    const type = t.type || preset.type || "out";
    const ws = wallets();
    const lastWallet = (S.state.settings.lastWallet && wallet(S.state.settings.lastWallet) && S.state.settings.lastWallet) || (ws[0] && ws[0].id);
    const toDefault = t.toWalletId || (ws.find((w) => w.id !== lastWallet) || {}).id;
    h.openSheet(
      isNew ? "Ghi thu chi" : "Sửa khoản " + TYPE_LABEL[type].toLowerCase(),
      `<form class="form" id="sheetForm" data-type="${type}">
        <div class="type-pick">${["out", "in", "transfer"]
          .map((v) => `<label class="tp-${v}"><input type="radio" name="type" value="${v}" ${type === v ? "checked" : ""}><span>${TYPE_LABEL[v]}${v === "transfer" ? " ví" : ""}</span></label>`)
          .join("")}</div>
        <div class="amount-box">
          <input name="amount" class="money-input" inputmode="numeric" autocomplete="off" placeholder="0" required value="${t.amount ? nf.format(t.amount) : ""}" ${isNew ? "autofocus" : ""}>
          <span>₫</span>
        </div>
        <div class="chips">
          <button type="button" data-act="mAppend" data-v="000">+000</button>
          <button type="button" data-act="mQuick" data-v="20000">20k</button>
          <button type="button" data-act="mQuick" data-v="50000">50k</button>
          <button type="button" data-act="mQuick" data-v="100000">100k</button>
          <button type="button" data-act="mQuick" data-v="500000">500k</button>
        </div>
        <div class="only-out">${catGrid("out", t.categoryId)}</div>
        <div class="only-in">${catGrid("in", t.categoryId)}</div>
        <div class="two">
          <label><span class="not-transfer">Ví</span><span class="only-transfer">Từ ví</span>${walletSelect("walletId", t.walletId || lastWallet)}</label>
          <label>Ngày<input name="date" type="date" required value="${t.date || preset.date || D.today()}"></label>
        </div>
        <label class="only-transfer">Đến ví${walletSelect("toWalletId", toDefault)}</label>
        <label>Ghi chú<input name="note" maxlength="200" placeholder="Ví dụ: Ăn trưa với đồng nghiệp" value="${h.esc(t.note || "")}"></label>
        <div class="btn-row">
          ${isNew ? "" : `<button type="button" class="btn ghost danger-t" data-act="deleteTx" data-id="${t.id}">Xoá</button>`}
          <button class="btn grow" type="submit">${isNew ? "Lưu" : "Lưu thay đổi"}</button>
        </div>
      </form>`,
      (fd) => {
        const ty = fd.get("type");
        const amount = parseMoney(fd.get("amount"));
        if (!amount) return h.toast("Hãy nhập số tiền");
        const obj = { id: t.id, type: ty, amount, walletId: fd.get("walletId"), date: fd.get("date"), note: fd.get("note").trim() };
        if (ty === "transfer") {
          obj.toWalletId = fd.get("toWalletId");
          obj.categoryId = "";
          if (obj.toWalletId === obj.walletId) return h.toast("Hai ví phải khác nhau");
        } else {
          obj.categoryId = fd.get("cat_" + ty);
          obj.toWalletId = "";
        }
        S.state.settings.lastWallet = obj.walletId;
        S.upsert("txns", obj);
        h.toast(isNew ? (ty === "out" ? "Đã ghi khoản chi " : ty === "in" ? "Đã ghi khoản thu " : "Đã chuyển ") + short(amount) : "Đã lưu");
        if (isNew && ui.view === "money") ui.moneyMonth = monthOf(obj.date);
        warnBudget(obj);
      }
    );
  }

  // Cảnh báo khi một khoản chi làm vượt 80% hoặc 100% ngân sách
  function warnBudget(t) {
    if (t.type !== "out") return;
    const m = monthOf(t.date);
    const list = txIn(m);
    const checks = [
      [budget(t.categoryId), byCategory(list, "out").find((r) => r.cat.id === t.categoryId), cat(t.categoryId).name],
      [budget(null), { value: sums(list).out }, "tổng chi tiêu"],
    ];
    for (const [b, r, name] of checks) {
      if (!b || !r) continue;
      const pct = r.value / b.amount;
      const before = (r.value - t.amount) / b.amount;
      if (pct >= 1) return setTimeout(() => h.toast(`⛔ Vượt ngân sách ${name}: ${short(r.value)}/${short(b.amount)}`), 1600);
      if (pct >= 0.8 && before < 0.8) return setTimeout(() => h.toast("⚠️ Đã dùng " + Math.round(pct * 100) + "% ngân sách " + name), 1600);
    }
  }

  function walletForm(w) {
    w = w || {};
    const isNew = !w.id;
    h.openSheet(
      isNew ? "Ví mới" : "Sửa ví",
      `<form class="form" id="sheetForm">
        <input name="name" class="big" required maxlength="60" placeholder="Ví dụ: Vietcombank, MoMo" value="${h.esc(w.name)}" ${isNew ? "autofocus" : ""}>
        <label>Loại<select name="type">${Object.entries(WALLET_TYPES)
          .map(([v, t]) => `<option value="${v}" ${(w.type || "bank") === v ? "selected" : ""}>${t.label}</option>`)
          .join("")}</select></label>
        <label>Số dư ban đầu (lúc bắt đầu dùng app)<input name="initial" class="money-input" inputmode="numeric" value="${w.initial ? nf.format(Math.abs(w.initial)) : ""}" placeholder="0"></label>
        <label class="switch"><input type="checkbox" name="negative" ${w.initial < 0 ? "checked" : ""}> Đây là số tiền đang nợ (thẻ tín dụng)</label>
        ${isNew ? "" : `<p class="hint">Số dư hiện tại: <b>${money(balance(w.id))}</b></p>`}
        <div class="btn-row">
          ${isNew ? "" : `<button type="button" class="btn ghost danger-t" data-act="deleteWallet" data-id="${w.id}">Xoá</button>`}
          <button class="btn grow" type="submit">${isNew ? "Thêm ví" : "Lưu"}</button>
        </div>
      </form>`,
      (fd) => {
        const v = parseMoney(fd.get("initial"));
        S.upsert("wallets", { id: w.id, name: fd.get("name").trim(), type: fd.get("type"), initial: fd.get("negative") ? -v : v, order: w.order ?? wallets().length });
        h.toast(isNew ? "Đã thêm ví" : "Đã lưu");
      }
    );
  }

  function budgetForm(catId) {
    const pick = catId === "pick";
    const b = pick ? null : budget(catId || null);
    const c = catId && !pick ? cat(catId) : null;
    const avail = cats("out").filter((x) => !budget(x.id));
    if (pick && !avail.length) return h.toast("Tất cả danh mục đều đã có ngân sách");
    h.openSheet(
      c ? "Ngân sách: " + c.name : pick ? "Ngân sách danh mục" : "Ngân sách tổng mỗi tháng",
      `<form class="form" id="sheetForm">
        ${pick ? `<label>Danh mục<select name="categoryId">${avail.map((x) => `<option value="${x.id}">${h.esc(Icon.text(x.icon) + x.name)}</option>`).join("")}</select></label>` : ""}
        <div class="amount-box"><input name="amount" class="money-input" inputmode="numeric" required placeholder="0" value="${b ? nf.format(b.amount) : ""}" autofocus><span>₫</span></div>
        <p class="hint">Hạn mức chi mỗi tháng. App cảnh báo khi bạn chi tới 80% và khi vượt 100%.</p>
        <div class="btn-row">
          ${b ? `<button type="button" class="btn ghost danger-t" data-act="deleteBudget" data-id="${b.id}">Bỏ ngân sách</button>` : ""}
          <button class="btn grow" type="submit">Lưu</button>
        </div>
      </form>`,
      (fd) => {
        const amount = parseMoney(fd.get("amount"));
        if (!amount) return h.toast("Hãy nhập số tiền");
        const cid = pick ? fd.get("categoryId") : catId || null;
        S.upsert("budgets", { id: "b_" + (cid || "total"), categoryId: cid || "", amount });
        h.toast("Đã lưu ngân sách");
      }
    );
  }

  function catsSheet(type) {
    type = type || "out";
    h.openSheet(
      "Danh mục",
      `<div class="seg in-sheet">${["out", "in"]
        .map((v) => `<button class="${type === v ? "on" : ""}" data-act="manageCats" data-type="${v}">${v === "out" ? "Khoản chi" : "Khoản thu"}</button>`)
        .join("")}</div>
      <div class="list">${cats(type)
        .map((c) => `<div class="row" data-act="editCat" data-id="${c.id}"><span class="tx-icon">${Icon.tile(c.icon)}</span><div class="row-main"><div class="row-title">${h.esc(c.name)}</div></div><span class="muted">›</span></div>`)
        .join("")}</div>
      <div class="btn-row"><button class="btn ghost" data-act="editCat" data-type="${type}">+ Thêm danh mục</button></div>`
    );
  }

  function catForm(c, type) {
    c = c || {};
    const isNew = !c.id;
    const ty = c.type || type || "out";
    h.openSheet(
      isNew ? "Danh mục mới" : "Sửa danh mục",
      `<form class="form" id="sheetForm">
        <input name="name" class="big" required maxlength="40" placeholder="Tên danh mục" value="${h.esc(c.name)}" ${isNew ? "autofocus" : ""}>
        <p class="hint">Danh mục ${ty === "out" ? "khoản chi" : "khoản thu"}. Chọn một biểu tượng bên dưới.</p>
        ${Icon.picker("icon", c.icon || "i:pin")}
        <div class="btn-row">
          ${isNew ? "" : `<button type="button" class="btn ghost danger-t" data-act="deleteCat" data-id="${c.id}">Xoá</button>`}
          <button class="btn grow" type="submit">${isNew ? "Thêm" : "Lưu"}</button>
        </div>
      </form>`,
      (fd) => {
        S.upsert("categories", { id: c.id, type: ty, name: fd.get("name").trim(), icon: (fd.get("icon") || "").trim() || "i:pin", order: c.order ?? 900 + cats(ty).length });
        setTimeout(() => catsSheet(ty), 300);
      }
    );
  }

  /* =========================================================
   * HÀNH ĐỘNG
   * ========================================================= */
  const acts = {
    goMoney() {
      h.go("money");
    },
    addTx(d) {
      txForm(null, { type: d.type, date: ui.view === "money" && monthOf(D.today()) !== ui.moneyMonth ? ui.moneyMonth + "-01" : undefined });
    },
    editTx(d) {
      txForm(S.get("txns", d.id));
    },
    async deleteTx(d) {
      if (!(await window.askConfirm("Xoá khoản này?"))) return;
      S.remove("txns", d.id);
      h.closeSheet();
      h.toast("Đã xoá");
    },
    mTab(d) {
      ui.moneyTab = d.t;
      h.render();
    },
    mMonth(d) {
      ui.moneyMonth = shiftMonth(ui.moneyMonth, +d.n);
      h.render();
    },
    mFilterCat(d) {
      ui.moneyCat = d.id;
      ui.moneyTab = "book";
      h.render();
      window.scrollTo(0, 0);
    },
    mClearCat() {
      ui.moneyCat = "";
      h.render();
    },
    mAppend(d, el) {
      const inp = el.closest("form").querySelector(".money-input");
      const v = parseMoney(inp.value);
      inp.value = nf.format(v ? v * 1000 : 0) || "";
      if (!v) inp.value = "";
      inp.focus();
    },
    mQuick(d, el) {
      const inp = el.closest("form").querySelector(".money-input");
      inp.value = nf.format(+d.v);
    },
    addWallet() {
      walletForm(null);
    },
    editWallet(d) {
      walletForm(wallet(d.id));
    },
    async deleteWallet(d) {
      if (wallets().length <= 1) return h.toast("Cần giữ lại ít nhất 1 ví");
      const n = txns().filter((t) => t.walletId === d.id || t.toWalletId === d.id).length;
      if (!(await window.askConfirm(n ? `Ví này có ${n} khoản thu chi. Xoá ví sẽ xoá luôn các khoản đó. Tiếp tục?` : "Xoá ví này?"))) return;
      txns()
        .filter((t) => t.walletId === d.id || t.toWalletId === d.id)
        .forEach((t) => S.remove("txns", t.id));
      S.remove("wallets", d.id);
      h.closeSheet();
      h.toast("Đã xoá ví");
    },
    editBudget(d) {
      budgetForm(d.cat);
    },
    deleteBudget(d) {
      S.remove("budgets", d.id);
      h.closeSheet();
      h.toast("Đã bỏ ngân sách");
    },
    manageCats(d) {
      catsSheet(d.type);
    },
    editCat(d) {
      catForm(d.id ? S.get("categories", d.id) : null, d.type);
    },
    async deleteCat(d) {
      const c = S.get("categories", d.id);
      const n = txns().filter((t) => t.categoryId === d.id).length;
      if (cats(c.type).length <= 1) return h.toast("Cần giữ lại ít nhất 1 danh mục");
      if (!(await window.askConfirm(n ? `Có ${n} khoản thuộc danh mục này. Các khoản đó vẫn được giữ, nhưng hiện là "Danh mục đã xoá". Tiếp tục?` : "Xoá danh mục này?"))) return;
      const b = budget(d.id);
      if (b) S.remove("budgets", b.id);
      S.remove("categories", d.id);
      setTimeout(() => catsSheet(c.type), 50);
    },
  };

  /* ---------- Sự kiện riêng của form tiền ---------- */
  function bindForms() {
    // Tự thêm dấu chấm phân cách hàng nghìn khi gõ số tiền
    document.addEventListener("input", (e) => {
      if (!e.target.classList.contains("money-input")) return;
      const v = parseMoney(e.target.value);
      e.target.value = v ? nf.format(v) : "";
    });
    // Đổi loại Chi / Thu / Chuyển → hiện phần tương ứng
    document.addEventListener("change", (e) => {
      if (e.target.name === "type" && e.target.form && e.target.form.id === "sheetForm") e.target.form.dataset.type = e.target.value;
    });
    // Chạm vào cột biểu đồ → hiện số liệu
    const showTip = (e) => {
      const hit = e.target.closest && e.target.closest(".chart .hit");
      document.querySelectorAll(".chart .hit.on").forEach((x) => x !== hit && x.classList.remove("on"));
      document.querySelectorAll(".chart .tip").forEach((t) => {
        if (!hit || !t.parentNode.contains(hit)) t.hidden = true;
      });
      if (!hit) return;
      const chart = hit.closest(".chart");
      const tip = chart.querySelector(".tip");
      hit.classList.add("on");
      tip.innerHTML = h.esc(hit.dataset.tip).replace(/\n/g, "<br>");
      tip.hidden = false;
      const cr = chart.getBoundingClientRect(),
        hr = hit.getBoundingClientRect();
      const x = hr.left + hr.width / 2 - cr.left;
      tip.style.left = Math.max(4, Math.min(cr.width - tip.offsetWidth - 4, x - tip.offsetWidth / 2)) + "px";
    };
    document.addEventListener("pointerover", (e) => e.pointerType === "mouse" && showTip(e));
    document.addEventListener("click", showTip, true);
  }

  window.Finance = {
    init(helpers) {
      h = helpers;
      S = h.S;
      D = h.D;
      ui = h.ui;
      ui.moneyMonth = D.today().slice(0, 7);
      ui.moneyTab = "book";
      ui.moneyCat = "";
      Object.assign(h.acts, acts);
      bindForms();
    },
    view,
    todayCard,
    money,
    short,
  };
})();
