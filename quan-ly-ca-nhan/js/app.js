/* =========================================================
 * app.js — Giao diện: Hôm nay · Lịch · Việc · Thói quen · Cài đặt
 * ========================================================= */
(function () {
  const S = window.Store;
  const D = S.D;

  /* ---------- Hằng số ---------- */
  const PRI = {
    q1: { label: "Gấp & quan trọng", short: "Làm ngay", color: "#c0504d" },
    q2: { label: "Quan trọng, chưa gấp", short: "Lên lịch", color: "#4f6d94" },
    q3: { label: "Gấp, ít quan trọng", short: "Làm nhanh", color: "#c79233" },
    q4: { label: "Không gấp, không quan trọng", short: "Để sau", color: "#8a96a3" },
  };
  // Tông lạnh dịu (xanh đá, xanh băng...), đọc rõ trên nền sáng và tối
  const COLORS = ["#4f6d94", "#6f93ba", "#4f8a8b", "#7d9478", "#b57b85", "#8a7fae", "#c29a4c", "#75808c"];
  const REPEAT = {
    none: "Không lặp",
    daily: "Hằng ngày",
    weekdays: "Thứ 2 – Thứ 6",
    weekly: "Hằng tuần",
    monthly: "Hằng tháng",
    yearly: "Hằng năm",
  };
  const HABIT_IDEAS = [
    { name: "Uống đủ 2 lít nước", icon: "💧" },
    { name: "Tập thể dục 30 phút", icon: "🏃" },
    { name: "Đọc sách 20 trang", icon: "📖" },
    { name: "Ngủ trước 23h", icon: "😴" },
    { name: "Không lướt điện thoại sau 22h", icon: "📵" },
    { name: "Ghi chép chi tiêu", icon: "💰" },
  ];

  /* ---------- Trạng thái giao diện ---------- */
  const ui = {
    view: "today",
    taskFilter: "today",
    calSel: D.today(),
    calMonth: D.today().slice(0, 7),
    showDoneToday: false,
  };

  /* ---------- Tiện ích ---------- */
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) =>
    String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const plural = (n, w) => n + " " + w;

  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove("show"), 2400);
  }

  function timeRange(ev) {
    if (ev.allDay || !ev.start) return "Cả ngày";
    return ev.end ? ev.start + " – " + ev.end : ev.start;
  }

  function sortTasks(list) {
    return list.slice().sort((a, b) => {
      const da = a.due || "9999",
        db = b.due || "9999";
      if (da !== db) return da.localeCompare(db);
      const pa = a.priority || "q4",
        pb = b.priority || "q4";
      if (pa !== pb) return pa.localeCompare(pb);
      return (a.time || "99").localeCompare(b.time || "99");
    });
  }

  /* ---------- Hộp xác nhận (thay cho confirm() của trình duyệt) ---------- */
  window.askConfirm = function (msg, okLabel) {
    return new Promise((resolve) => {
      const box = $("#confirm");
      $("#confirmMsg").textContent = msg;
      $("#confirmOk").textContent = okLabel || "Xoá";
      box.hidden = false;
      const done = (v) => {
        box.hidden = true;
        $("#confirmOk").onclick = $("#confirmCancel").onclick = box.onclick = null;
        resolve(v);
      };
      $("#confirmOk").onclick = (e) => (e.stopPropagation(), done(true));
      $("#confirmCancel").onclick = (e) => (e.stopPropagation(), done(false));
      box.onclick = (e) => e.target === box && done(false);
      setTimeout(() => $("#confirmCancel").focus(), 50);
    });
  };

  /* ---------- Mẫu HTML dùng chung ---------- */
  function taskRow(t) {
    const today = D.today();
    const p = PRI[t.priority || "q4"];
    const overdue = !t.done && t.due && t.due < today;
    const meta = [];
    if (t.due) meta.push(`<span class="${overdue ? "danger" : ""}">${overdue ? "Quá hạn · " : ""}${D.short(t.due)}${t.time ? " " + t.time : ""}</span>`);
    meta.push(`<span class="pri" style="--c:${p.color}">${p.short}</span>`);
    if (t.note) meta.push(`<span class="muted">${Icon.inline("i:note")}</span>`);
    return `<div class="row task ${t.done ? "done" : ""}" data-act="editTask" data-id="${t.id}">
      <button class="check" data-act="toggleTask" data-id="${t.id}" aria-label="Đánh dấu xong" style="--c:${p.color}"></button>
      <div class="row-main">
        <div class="row-title">${esc(t.title)}</div>
        <div class="row-meta">${meta.join("")}</div>
      </div>
    </div>`;
  }

  function eventRow(ev, k) {
    const now = D.nowHM();
    const live = k === D.today() && !ev.allDay && ev.start && ev.start <= now && (ev.end || ev.start) > now;
    return `<div class="row event ${live ? "live" : ""}" data-act="editEvent" data-id="${ev.id}" data-date="${k}">
      <div class="bar" style="--c:${ev.color || COLORS[0]}"></div>
      <div class="time">${esc(timeRange(ev))}</div>
      <div class="row-main">
        <div class="row-title">${esc(ev.title)}${ev.repeat && ev.repeat !== "none" ? ' <span class="muted small">↻</span>' : ""}</div>
        ${ev.place || ev.note ? `<div class="row-meta"><span class="muted">${esc(ev.place || ev.note)}</span></div>` : ""}
      </div>
      ${live ? '<span class="live-badge">Đang diễn ra</span>' : ""}
    </div>`;
  }

  function empty(icon, text, act, btn) {
    return `<div class="empty"><div class="empty-icon">${Icon.tile(icon, "lg dark")}</div><p>${text}</p>${
      act ? `<button class="btn ghost" data-act="${act}">${btn}</button>` : ""
    }</div>`;
  }

  function section(title, body, extra) {
    return `<section class="card"><div class="card-head"><h2>${title}</h2>${extra || ""}</div>${body}</section>`;
  }

  /* =========================================================
   * MÀN HÌNH: HÔM NAY
   * ========================================================= */
  function viewToday() {
    const k = D.today();
    const events = S.eventsOn(k);
    const all = S.all("tasks");
    const pending = sortTasks(all.filter((t) => !t.done && ((t.due && t.due <= k) || (!t.due && t.priority === "q1"))));
    const doneToday = all.filter((t) => t.done && t.doneAt && D.key(new Date(t.doneAt)) === k);
    const habits = S.all("habits").filter((h) => S.habitScheduled(h, k));
    const habitsDone = habits.filter((h) => S.isHabitDone(h.id, k)).length;

    const now = D.nowHM();
    const next = events.find((e) => !e.allDay && e.start && (e.end || e.start) > now);

    const totalT = pending.length + doneToday.length;
    const pct = totalT ? Math.round((doneToday.length / totalT) * 100) : 0;
    const hour = new Date().getHours();
    const greet = hour < 11 ? "Chào buổi sáng" : hour < 14 ? "Chào buổi trưa" : hour < 18 ? "Chào buổi chiều" : "Chào buổi tối";

    const hero = `<section class="hero">
      <div class="hero-greet">${greet}</div>
      <div class="hero-date">${D.label(k)}</div>
      <div class="stats">
        <div class="stat"><b>${events.length}</b><span>lịch hẹn</span></div>
        <div class="stat"><b>${pending.length}</b><span>việc còn lại</span></div>
        <div class="stat"><b>${habitsDone}/${habits.length}</b><span>thói quen</span></div>
      </div>
      ${totalT ? `<div class="progress"><i style="width:${pct}%"></i></div><div class="hero-sub">Đã xong ${doneToday.length}/${totalT} việc hôm nay</div>` : ""}
      ${next ? `<div class="next">${Icon.inline("i:alarm")} Tiếp theo: <b>${esc(next.title)}</b> lúc ${next.start}</div>` : ""}
    </section>`;

    const evBody = events.length
      ? `<div class="list">${events.map((e) => eventRow(e, k)).join("")}</div>`
      : empty("📅", "Hôm nay chưa có lịch hẹn nào.", "addEvent", "+ Thêm lịch hẹn");

    let tBody = pending.length
      ? `<div class="list">${pending.map(taskRow).join("")}</div>`
      : empty("✅", doneToday.length ? "Xong hết việc hôm nay. Tuyệt vời!" : "Chưa có việc nào cho hôm nay.", "addTask", "+ Thêm việc");
    if (doneToday.length) {
      tBody += `<button class="link" data-act="toggleDoneToday">${ui.showDoneToday ? "Ẩn" : "Xem"} ${doneToday.length} việc đã xong</button>`;
      if (ui.showDoneToday) tBody += `<div class="list">${doneToday.map(taskRow).join("")}</div>`;
    }

    const hBody = habits.length
      ? `<div class="habit-chips">${habits
          .map((h) => {
            const done = S.isHabitDone(h.id, k);
            return `<button class="hchip ${done ? "on" : ""}" style="--c:${h.color || COLORS[0]}" data-act="toggleHabit" data-id="${h.id}" data-date="${k}">
              ${Icon.tile(h.icon || "⭐", "xs")}${esc(h.name)}</button>`;
          })
          .join("")}</div>`
      : empty("🌱", "Xây dựng thói quen tốt mỗi ngày.", "goHabits", "Tạo thói quen");

    return (
      hero +
      section("Lịch hôm nay", evBody, `<button class="mini" data-act="addEvent">+ Thêm</button>`) +
      section("Việc cần làm", tBody, `<button class="mini" data-act="addTask">+ Thêm</button>`) +
      window.Finance.todayCard() +
      section("Thói quen", hBody)
    );
  }

  /* =========================================================
   * MÀN HÌNH: LỊCH THÁNG
   * ========================================================= */
  function viewCalendar() {
    const [y, m] = ui.calMonth.split("-").map(Number);
    const first = new Date(y, m - 1, 1);
    const offset = (first.getDay() + 6) % 7; // tuần bắt đầu từ Thứ 2
    const start = D.addDays(D.key(first), -offset);
    const today = D.today();
    const tasks = S.all("tasks").filter((t) => !t.done && t.due);

    let cells = "";
    for (let i = 0; i < 42; i++) {
      const k = D.addDays(start, i);
      if (i === 35 && k.slice(0, 7) !== ui.calMonth) break; // bỏ hàng thứ 6 nếu thừa
      const evs = S.eventsOn(k);
      const hasTask = tasks.some((t) => t.due === k);
      const dots = evs
        .slice(0, 3)
        .map((e) => `<i style="background:${e.color || COLORS[0]}"></i>`)
        .join("");
      const cls = [
        "day",
        k.slice(0, 7) !== ui.calMonth ? "other" : "",
        k === today ? "today" : "",
        k === ui.calSel ? "sel" : "",
        D.dow(k) === 0 ? "sun" : "",
      ].join(" ");
      cells += `<button class="${cls}" data-act="pickDay" data-date="${k}">
        <span class="num">${D.parse(k).getDate()}</span>
        <span class="dots">${dots}${hasTask ? '<i class="tdot"></i>' : ""}</span>
      </button>`;
    }

    const sel = ui.calSel;
    const evs = S.eventsOn(sel);
    const tks = sortTasks(S.tasksDueOn(sel));
    let agenda = "";
    if (evs.length) agenda += `<div class="list">${evs.map((e) => eventRow(e, sel)).join("")}</div>`;
    if (tks.length) agenda += `<div class="sub-h">Việc đến hạn</div><div class="list">${tks.map(taskRow).join("")}</div>`;
    if (!agenda) agenda = empty("🗓️", "Ngày này còn trống.", null);
    agenda += `<div class="btn-row"><button class="btn ghost" data-act="addEvent" data-date="${sel}">+ Lịch hẹn</button><button class="btn ghost" data-act="addTask" data-date="${sel}">+ Việc</button></div>`;

    return `<section class="card cal">
      <div class="cal-head">
        <button class="icon-btn" data-act="calPrev" aria-label="Tháng trước">‹</button>
        <h2>Tháng ${m}, ${y}</h2>
        <button class="icon-btn" data-act="calNext" aria-label="Tháng sau">›</button>
      </div>
      <div class="wd">${["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((w) => `<span>${w}</span>`).join("")}</div>
      <div class="grid" id="calGrid">${cells}</div>
      ${sel !== today || ui.calMonth !== today.slice(0, 7) ? `<button class="link center" data-act="calToday">Về hôm nay</button>` : ""}
    </section>
    ${section(D.label(sel), agenda)}`;
  }

  /* =========================================================
   * MÀN HÌNH: VIỆC CẦN LÀM
   * ========================================================= */
  function viewTasks() {
    const k = D.today();
    const all = S.all("tasks");
    const open = all.filter((t) => !t.done);
    const filters = [
      ["today", "Hôm nay"],
      ["upcoming", "Sắp tới"],
      ["all", "Tất cả"],
      ["matrix", "Ma trận"],
      ["done", "Đã xong"],
    ];
    const seg = `<div class="seg">${filters
      .map(([id, lb]) => `<button class="${ui.taskFilter === id ? "on" : ""}" data-act="taskFilter" data-f="${id}">${lb}</button>`)
      .join("")}</div>`;

    const groupByDate = (list) => {
      const groups = {};
      list.forEach((t) => {
        const g = !t.due ? "Không có hạn" : t.due < k ? "Quá hạn" : D.short(t.due);
        (groups[g] = groups[g] || []).push(t);
      });
      return Object.entries(groups)
        .map(([g, ts]) => `<div class="sub-h ${g === "Quá hạn" ? "danger" : ""}">${g} <span class="muted">${ts.length}</span></div><div class="list">${ts.map(taskRow).join("")}</div>`)
        .join("");
    };

    let body = "";
    const f = ui.taskFilter;
    if (f === "today") {
      const list = sortTasks(open.filter((t) => t.due && t.due <= k));
      body = list.length ? groupByDate(list) : empty("☀️", "Không có việc nào đến hạn hôm nay.", "addTask", "+ Thêm việc");
    } else if (f === "upcoming") {
      const list = sortTasks(open.filter((t) => t.due && t.due > k));
      body = list.length ? groupByDate(list) : empty("🗓️", "Chưa có việc nào lên lịch cho những ngày tới.", "addTask", "+ Thêm việc");
    } else if (f === "all") {
      body = open.length ? groupByDate(sortTasks(open)) : empty("📝", "Danh sách trống. Ghi ra mọi việc trong đầu để nhẹ người hơn!", "addTask", "+ Thêm việc");
    } else if (f === "matrix") {
      body =
        `<p class="hint">Ma trận Eisenhower: làm ngay việc <b>gấp & quan trọng</b>, dành thời gian cố định cho việc <b>quan trọng</b>, làm nhanh hoặc nhờ người khác việc gấp mà ít quan trọng, và bỏ bớt phần còn lại.</p><div class="matrix">` +
        Object.entries(PRI)
          .map(([id, p]) => {
            const ts = sortTasks(open.filter((t) => (t.priority || "q4") === id));
            return `<div class="quad" style="--c:${p.color}">
              <div class="quad-h"><b>${p.short}</b><span>${p.label}</span></div>
              ${ts.length ? ts.map((t) => `<div class="qitem" data-act="editTask" data-id="${t.id}">${esc(t.title)}${t.due ? `<small>${D.short(t.due)}</small>` : ""}</div>`).join("") : '<div class="muted small">Trống</div>'}
              <button class="link small" data-act="addTask" data-pri="${id}">+ Thêm</button>
            </div>`;
          })
          .join("") +
        `</div>`;
    } else {
      const list = all.filter((t) => t.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
      body = list.length
        ? `<div class="list">${list.slice(0, 200).map(taskRow).join("")}</div><button class="btn ghost danger-t" data-act="clearDone">Xoá ${list.length} việc đã xong</button>`
        : empty("🏁", "Chưa có việc nào hoàn thành.", null);
    }
    return seg + `<section class="card">${body}</section>`;
  }

  /* =========================================================
   * MÀN HÌNH: THÓI QUEN
   * ========================================================= */
  function viewHabits() {
    const habits = S.all("habits").sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    const k = D.today();
    if (!habits.length) {
      return section(
        "Thói quen",
        `<p class="hint">Chọn nhanh một gợi ý hoặc tự tạo thói quen của bạn.</p>
        <div class="ideas">${HABIT_IDEAS.map((h, i) => `<button class="idea" data-act="addIdea" data-i="${i}">${Icon.tile(h.icon, "sm")}${esc(h.name)}</button>`).join("")}</div>
        <button class="btn" data-act="addHabit">+ Tự tạo thói quen</button>`
      );
    }
    const days = [];
    for (let i = 6; i >= 0; i--) days.push(D.addDays(k, -i));
    const cards = habits
      .map((h) => {
        const st = S.streak(h);
        let sched = 0,
          done = 0;
        for (let i = 0; i < 30; i++) {
          const d = D.addDays(k, -i);
          if (S.habitScheduled(h, d)) {
            sched++;
            if (S.isHabitDone(h.id, d)) done++;
          }
        }
        const rate = sched ? Math.round((done / sched) * 100) : 0;
        return `<div class="habit" style="--c:${h.color || COLORS[0]}">
          <div class="habit-top" data-act="editHabit" data-id="${h.id}">
            <span class="habit-icon">${Icon.tile(h.icon || "⭐")}</span>
            <div class="row-main"><div class="row-title">${esc(h.name)}</div>
            <div class="row-meta"><span>${Icon.inline("i:fire")} ${st} ngày liên tiếp</span><span class="muted">30 ngày: ${rate}%</span></div></div>
          </div>
          <div class="week">${days
            .map((d) => {
              const on = S.isHabitDone(h.id, d);
              const sc = S.habitScheduled(h, d);
              return `<button class="wday ${on ? "on" : ""} ${sc ? "" : "off"} ${d === k ? "is-today" : ""}" data-act="toggleHabit" data-id="${h.id}" data-date="${d}">
                <small>${D.WD[D.dow(d)]}</small><b>${D.parse(d).getDate()}</b></button>`;
            })
            .join("")}</div>
        </div>`;
      })
      .join("");
    return `<section class="card"><div class="card-head"><h2>Thói quen của tôi</h2><button class="mini" data-act="addHabit">+ Thêm</button></div><div class="habits">${cards}</div>
      <p class="hint small">Chạm vào ô ngày để đánh dấu đã làm. Chạm vào tên để sửa.</p></section>`;
  }

  /* =========================================================
   * MÀN HÌNH: CÀI ĐẶT
   * ========================================================= */
  function viewSettings() {
    const s = S.state.settings;
    const last = s.lastSync ? new Date(s.lastSync).toLocaleString("vi-VN") : "chưa lần nào";
    const counts = `${S.all("tasks").length} việc · ${S.all("events").length} lịch hẹn · ${S.all("habits").length} thói quen · ${S.all("txns").length} khoản thu chi`;
    const curTheme = s.theme || "ice";
    return `
    ${section(
      Icon.inline("i:sparkle") + " Màu chủ đạo",
      `<p class="hint">Chạm vào một màu để đổi màu chính của app. Màu được lưu trên máy này.</p>
      <div class="theme-pick">${Theme.list
        .map(
          (t) => `<button class="theme-sw ${t.id === curTheme ? "on" : ""}" style="--sw:${t.sw};--sw-t:${t.text}" data-act="setTheme" data-id="${t.id}" aria-pressed="${t.id === curTheme}">
            <b>${t.name}</b><span>${t.hex}</span></button>`
        )
        .join("")}</div>`
    )}
    ${section(
      Icon.inline("i:cloud") + " Đồng bộ Google Sheets",
      `<p class="hint">Dữ liệu luôn được lưu trên điện thoại. Khi bật đồng bộ, dữ liệu sẽ được sao lưu sang Google Sheets của bạn, và bạn có thể mở app trên máy khác. Xem cách lấy link trong file <b>HUONG-DAN.md</b>.</p>
      <form id="syncForm" class="form">
        <label>Link Apps Script (Web app URL)<input name="syncUrl" type="url" inputmode="url" placeholder="https://script.google.com/macros/s/.../exec" value="${esc(s.syncUrl)}"></label>
        <label>Mật khẩu đồng bộ<input name="syncKey" type="password" autocomplete="off" placeholder="Giống MAT_KHAU trong Code.gs" value="${esc(s.syncKey)}"></label>
        <label class="switch"><input name="autoSync" type="checkbox" ${s.autoSync ? "checked" : ""}> Tự động đồng bộ khi có thay đổi</label>
        <div class="btn-row"><button class="btn" type="submit">Lưu & đồng bộ ngay</button></div>
        <p class="muted small">Lần đồng bộ gần nhất: ${last}</p>
      </form>`
    )}
    ${section(
      Icon.inline("i:save") + " Sao lưu thủ công",
      `<p class="hint">${counts}</p>
      <div class="btn-row"><button class="btn ghost" data-act="exportData">Tải file sao lưu</button>
      <label class="btn ghost file-btn">Khôi phục từ file<input type="file" accept="application/json,.json" id="importFile" hidden></label></div>`
    )}
    ${section(
      Icon.inline("i:phone") + " Cài app lên điện thoại",
      `<ul class="tips">
        <li><b>iPhone (Safari):</b> bấm nút Chia sẻ <span class="kbd">⬆︎</span> → <b>Thêm vào MH chính</b>.</li>
        <li><b>Android (Chrome):</b> bấm menu <span class="kbd">⋮</span> → <b>Cài đặt ứng dụng</b> hoặc <b>Thêm vào màn hình chính</b>.</li>
      </ul>`
    )}
    ${section(
      Icon.inline("i:warning") + " Vùng nguy hiểm",
      `<p class="hint">Xoá toàn bộ dữ liệu trên máy này. Nếu đã đồng bộ, lần đồng bộ sau sẽ tải lại dữ liệu từ Google Sheets.</p>
      <button class="btn ghost danger-t" data-act="resetAll">Xoá dữ liệu trên máy này</button>`
    )}
    <p class="muted small center">Quản lý cá nhân · phiên bản 1.6</p>`;
  }

  /* =========================================================
   * BẢNG NHẬP LIỆU (bottom sheet)
   * ========================================================= */
  let sheetOnSubmit = null;
  function openSheet(title, html, onSubmit) {
    $("#sheetTitle").textContent = title;
    $("#sheetBody").innerHTML = html;
    sheetOnSubmit = onSubmit;
    document.body.classList.add("sheet-open");
    if (!history.state || !history.state.sheet) history.pushState({ sheet: true }, "");
    const first = $("#sheetBody input[autofocus]");
    if (first) setTimeout(() => first.focus(), 250);
  }
  function closeSheet(fromPop) {
    if (!document.body.classList.contains("sheet-open")) return;
    document.body.classList.remove("sheet-open");
    sheetOnSubmit = null;
    if (!fromPop && history.state && history.state.sheet) history.back();
  }

  function priRadios(cur) {
    return `<div class="pri-pick">${Object.entries(PRI)
      .map(
        ([id, p]) => `<label style="--c:${p.color}"><input type="radio" name="priority" value="${id}" ${cur === id ? "checked" : ""}>
        <span><b>${p.short}</b><small>${p.label}</small></span></label>`
      )
      .join("")}</div>`;
  }
  function colorRadios(cur) {
    return `<div class="color-pick">${COLORS.map(
      (c) => `<label style="--c:${c}"><input type="radio" name="color" value="${c}" ${cur === c ? "checked" : ""}><i></i></label>`
    ).join("")}</div>`;
  }
  function dateChips(name) {
    const t = D.today();
    const nextMon = D.addDays(t, ((8 - D.dow(t)) % 7) || 7);
    return `<div class="chips">
      <button type="button" data-set="${name}" data-v="${t}">Hôm nay</button>
      <button type="button" data-set="${name}" data-v="${D.addDays(t, 1)}">Ngày mai</button>
      <button type="button" data-set="${name}" data-v="${nextMon}">Thứ 2 tới</button>
      <button type="button" data-set="${name}" data-v="">Không hạn</button>
    </div>`;
  }

  function taskForm(t, preset) {
    t = t || {};
    preset = preset || {};
    const isNew = !t.id;
    const due = isNew ? (preset.date !== undefined ? preset.date : D.today()) : t.due || "";
    openSheet(
      isNew ? "Việc mới" : "Sửa việc",
      `<form class="form" id="sheetForm">
        <input name="title" placeholder="Cần làm gì?" required maxlength="200" value="${esc(t.title)}" ${isNew ? "autofocus" : ""} class="big">
        <div class="two"><label>Hạn<input name="due" type="date" value="${due}"></label>
        <label>Giờ<input name="time" type="time" value="${esc(t.time || "")}"></label></div>
        ${dateChips("due")}
        <div class="label">Mức ưu tiên</div>
        ${priRadios(t.priority || preset.pri || "q2")}
        <label>Ghi chú<textarea name="note" rows="2" maxlength="2000">${esc(t.note || "")}</textarea></label>
        <div class="btn-row">
          ${isNew ? "" : `<button type="button" class="btn ghost danger-t" data-act="deleteTask" data-id="${t.id}">Xoá</button>`}
          <button class="btn grow" type="submit">${isNew ? "Thêm việc" : "Lưu"}</button>
        </div>
      </form>`,
      (fd) => {
        S.upsert("tasks", {
          id: t.id,
          title: fd.get("title").trim(),
          due: fd.get("due") || "",
          time: fd.get("time") || "",
          priority: fd.get("priority") || "q2",
          note: fd.get("note").trim(),
          done: !!t.done,
          doneAt: t.doneAt || 0,
        });
        toast(isNew ? "Đã thêm việc" : "Đã lưu");
      }
    );
  }

  function eventForm(ev, date) {
    ev = ev || {};
    const isNew = !ev.id;
    const allDay = !!ev.allDay;
    openSheet(
      isNew ? "Lịch hẹn mới" : "Sửa lịch hẹn",
      `<form class="form" id="sheetForm">
        <input name="title" placeholder="Tên lịch hẹn" required maxlength="200" value="${esc(ev.title)}" ${isNew ? "autofocus" : ""} class="big">
        <label>Ngày<input name="date" type="date" required value="${ev.date || date || D.today()}"></label>
        <label class="switch"><input name="allDay" type="checkbox" ${allDay ? "checked" : ""} data-toggle="times"> Cả ngày</label>
        <div class="two" id="times" ${allDay ? "hidden" : ""}>
          <label>Bắt đầu<input name="start" type="time" value="${esc(ev.start || "08:00")}"></label>
          <label>Kết thúc<input name="end" type="time" value="${esc(ev.end || "09:00")}"></label>
        </div>
        <div class="two">
          <label>Lặp lại<select name="repeat">${Object.entries(REPEAT)
            .map(([v, l]) => `<option value="${v}" ${(ev.repeat || "none") === v ? "selected" : ""}>${l}</option>`)
            .join("")}</select></label>
          <label>Lặp đến ngày<input name="until" type="date" value="${esc(ev.until || "")}"></label>
        </div>
        <label>Địa điểm<input name="place" maxlength="200" value="${esc(ev.place || "")}"></label>
        <div class="label">Màu</div>
        ${colorRadios(ev.color || COLORS[0])}
        <label>Ghi chú<textarea name="note" rows="2" maxlength="2000">${esc(ev.note || "")}</textarea></label>
        <div class="btn-row">
          ${isNew ? "" : `<button type="button" class="btn ghost danger-t" data-act="deleteEvent" data-id="${ev.id}" data-date="${date || ""}">Xoá</button>`}
          <button class="btn grow" type="submit">${isNew ? "Thêm lịch hẹn" : "Lưu"}</button>
        </div>
      </form>`,
      (fd) => {
        const allDayV = !!fd.get("allDay");
        let start = fd.get("start") || "",
          end = fd.get("end") || "";
        if (!allDayV && end && start && end < start) end = start;
        S.upsert("events", {
          id: ev.id,
          title: fd.get("title").trim(),
          date: fd.get("date"),
          allDay: allDayV,
          start: allDayV ? "" : start,
          end: allDayV ? "" : end,
          repeat: fd.get("repeat"),
          until: fd.get("repeat") === "none" ? "" : fd.get("until") || "",
          place: fd.get("place").trim(),
          color: fd.get("color") || COLORS[0],
          note: fd.get("note").trim(),
          skip: ev.skip || [],
        });
        if (ui.view === "calendar") {
          ui.calSel = fd.get("date") && !ev.id ? fd.get("date") : ui.calSel;
          ui.calMonth = ui.calSel.slice(0, 7);
        }
        toast(isNew ? "Đã thêm lịch hẹn" : "Đã lưu");
      }
    );
  }

  function habitForm(h) {
    h = h || {};
    const isNew = !h.id;
    const days = h.days && h.days.length ? h.days : [0, 1, 2, 3, 4, 5, 6];
    const order = [1, 2, 3, 4, 5, 6, 0];
    openSheet(
      isNew ? "Thói quen mới" : "Sửa thói quen",
      `<form class="form" id="sheetForm">
        <input name="name" placeholder="Ví dụ: Đọc sách 20 trang" required maxlength="100" value="${esc(h.name)}" ${isNew ? "autofocus" : ""} class="big">
        <div class="label">Biểu tượng</div>
        ${Icon.picker("icon", h.icon || "i:star")}
        <div class="label">Những ngày trong tuần</div>
        <div class="days">${order
          .map((d) => `<label><input type="checkbox" name="days" value="${d}" ${days.includes(d) ? "checked" : ""}><span>${D.WD[d]}</span></label>`)
          .join("")}</div>
        <div class="label">Màu</div>
        ${colorRadios(h.color || COLORS[0])}
        <div class="btn-row">
          ${isNew ? "" : `<button type="button" class="btn ghost danger-t" data-act="deleteHabit" data-id="${h.id}">Xoá</button>`}
          <button class="btn grow" type="submit">${isNew ? "Thêm thói quen" : "Lưu"}</button>
        </div>
      </form>`,
      (fd) => {
        const ds = fd.getAll("days").map(Number);
        S.upsert("habits", {
          id: h.id,
          name: fd.get("name").trim(),
          icon: (fd.get("icon") || "").trim() || "i:star",
          days: ds.length ? ds : [0, 1, 2, 3, 4, 5, 6],
          color: fd.get("color") || COLORS[0],
          startDate: h.startDate || D.today(),
        });
        toast(isNew ? "Đã thêm thói quen" : "Đã lưu");
      }
    );
  }

  function quickAdd() {
    const date = ui.view === "calendar" ? ui.calSel : undefined;
    openSheet(
      "Thêm mới",
      `<div class="quick">
        <button class="qbtn" data-act="addTx">${Icon.tile("i:wallet", "dark")}Khoản thu chi<small>Ghi nhanh tiền vào, tiền ra</small></button>
        <button class="qbtn" data-act="addTask" ${date ? `data-date="${date}"` : ""}>${Icon.tile("i:tasks", "dark")}Việc cần làm<small>Có hạn chót, mức ưu tiên</small></button>
        <button class="qbtn" data-act="addEvent" ${date ? `data-date="${date}"` : ""}>${Icon.tile("i:calendar", "dark")}Lịch hẹn<small>Có giờ, có thể lặp lại</small></button>
        <button class="qbtn" data-act="addHabit">${Icon.tile("i:plant", "dark")}Thói quen<small>Theo dõi mỗi ngày</small></button>
      </div>`
    );
  }

  /* =========================================================
   * XỬ LÝ HÀNH ĐỘNG
   * ========================================================= */
  const acts = {
    toggleTask(d) {
      const t = S.get("tasks", d.id);
      if (!t) return;
      S.upsert("tasks", { id: t.id, done: !t.done, doneAt: t.done ? 0 : Date.now() });
      if (!t.done) toast("Xong 1 việc 🎉");
    },
    editTask(d) {
      taskForm(S.get("tasks", d.id));
    },
    addTask(d) {
      taskForm(null, { date: d.date, pri: d.pri });
    },
    async deleteTask(d) {
      if (!(await window.askConfirm("Xoá việc này?"))) return;
      S.remove("tasks", d.id);
      closeSheet();
      toast("Đã xoá");
    },
    async clearDone() {
      const list = S.all("tasks").filter((t) => t.done);
      if (!(await window.askConfirm(`Xoá ${list.length} việc đã xong?`))) return;
      list.forEach((t) => S.remove("tasks", t.id));
    },
    taskFilter(d) {
      ui.taskFilter = d.f;
      render();
    },
    toggleDoneToday() {
      ui.showDoneToday = !ui.showDoneToday;
      render();
    },

    addEvent(d) {
      eventForm(null, d.date);
    },
    editEvent(d) {
      eventForm(S.get("events", d.id), d.date);
    },
    async deleteEvent(d) {
      const ev = S.get("events", d.id);
      if (!ev) return;
      if (ev.repeat && ev.repeat !== "none" && d.date) {
        openSheet(
          "Xoá lịch hẹn lặp lại",
          `<div class="quick">
            <button class="qbtn" data-act="deleteOne" data-id="${ev.id}" data-date="${d.date}">${Icon.tile("i:calcheck")}Chỉ ngày ${D.short(d.date)}</button>
            <button class="qbtn" data-act="deleteFrom" data-id="${ev.id}" data-date="${d.date}">${Icon.tile("i:calendar")}Từ ngày này trở đi</button>
            <button class="qbtn danger-t" data-act="deleteAll" data-id="${ev.id}">${Icon.tile("i:trash")}Tất cả các lần</button>
          </div>`
        );
        return;
      }
      if (!(await window.askConfirm("Xoá lịch hẹn này?"))) return;
      acts.deleteAll(d);
    },
    deleteOne(d) {
      const ev = S.get("events", d.id);
      S.upsert("events", { id: ev.id, skip: (ev.skip || []).concat(d.date) });
      closeSheet();
      toast("Đã xoá lần này");
    },
    deleteFrom(d) {
      const ev = S.get("events", d.id);
      if (d.date <= ev.date) return acts.deleteAll(d);
      S.upsert("events", { id: ev.id, until: D.addDays(d.date, -1) });
      closeSheet();
      toast("Đã xoá từ ngày này");
    },
    deleteAll(d) {
      S.remove("events", d.id);
      closeSheet();
      toast("Đã xoá");
    },

    pickDay(d) {
      ui.calSel = d.date;
      if (d.date.slice(0, 7) !== ui.calMonth) ui.calMonth = d.date.slice(0, 7);
      render();
    },
    calPrev() {
      shiftMonth(-1);
    },
    calNext() {
      shiftMonth(1);
    },
    calToday() {
      ui.calSel = D.today();
      ui.calMonth = ui.calSel.slice(0, 7);
      render();
    },

    toggleHabit(d) {
      const h = S.get("habits", d.id);
      if (!h) return;
      if (d.date > D.today()) return;
      // Đánh dấu một ngày trước ngày tạo → lùi ngày bắt đầu để được tính
      if (h.startDate && d.date < h.startDate && !S.isHabitDone(h.id, d.date)) {
        S.upsert("habits", { id: h.id, startDate: d.date });
      }
      S.toggleHabit(d.id, d.date);
    },
    addHabit() {
      habitForm(null);
    },
    editHabit(d) {
      habitForm(S.get("habits", d.id));
    },
    async deleteHabit(d) {
      if (!(await window.askConfirm("Xoá thói quen này và toàn bộ lịch sử?"))) return;
      S.all("logs")
        .filter((l) => l.habitId === d.id)
        .forEach((l) => S.remove("logs", l.id));
      S.remove("habits", d.id);
      closeSheet();
      toast("Đã xoá");
    },
    addIdea(d) {
      const idea = HABIT_IDEAS[+d.i];
      S.upsert("habits", { name: idea.name, icon: idea.icon, days: [0, 1, 2, 3, 4, 5, 6], color: COLORS[+d.i % COLORS.length], startDate: D.today() });
      toast("Đã thêm thói quen");
    },
    goHabits() {
      go("habits");
    },

    exportData() {
      const blob = new Blob([S.exportJSON()], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "sao-luu-" + D.today() + ".json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    },
    async resetAll() {
      if (!(await window.askConfirm("Xoá toàn bộ dữ liệu trên máy này? Thao tác này không hoàn tác được."))) return;
      S.resetAll();
      toast("Đã xoá dữ liệu trên máy");
    },
    sync() {
      doSync(true);
    },
    setTheme(d) {
      S.state.settings.theme = Theme.apply(d.id);
      S.save(true);
      render();
      toast("Đã đổi màu chủ đạo");
    },
    settings() {
      go(ui.view === "settings" ? "today" : "settings");
    },
    quickAdd() {
      if (ui.view === "money") return acts.addTx({});
      quickAdd();
    },
    closeSheet() {
      closeSheet();
    },
  };

  // Nối phần Tài chính (js/finance.js)
  Icon.inject();
  Icon.hydrate();
  window.Finance.init({ S, D, ui, acts, esc, toast, openSheet, closeSheet, section, empty, render, go });
  window.Importer.init({ S, D, ui, acts, esc, toast, openSheet, closeSheet, section, empty, render, go });

  function shiftMonth(n) {
    const [y, m] = ui.calMonth.split("-").map(Number);
    const d = new Date(y, m - 1 + n, 1);
    ui.calMonth = D.key(d).slice(0, 7);
    const t = D.today();
    ui.calSel = t.slice(0, 7) === ui.calMonth ? t : D.key(d);
    render();
  }

  async function doSync(manual) {
    if (!S.canSync()) {
      if (manual) {
        toast("Hãy nhập link đồng bộ trong Cài đặt");
        go("settings");
      }
      return;
    }
    try {
      await S.sync();
      if (manual) toast("Đã đồng bộ ✓");
    } catch (e) {
      if (manual) toast(e.message);
      console.warn(e);
    }
  }

  /* =========================================================
   * VẼ GIAO DIỆN
   * ========================================================= */
  const VIEWS = {
    today: ["Hôm nay", viewToday],
    calendar: ["Lịch", viewCalendar],
    tasks: ["Việc cần làm", viewTasks],
    habits: ["Thói quen", viewHabits],
    money: ["Tiền", () => window.Finance.view()],
    import: ["Nhập sao kê", () => window.Importer.view()],
    settings: ["Cài đặt", viewSettings],
  };

  function go(v) {
    if (ui.view === v) return;
    ui.view = v;
    render();
    window.scrollTo(0, 0);
  }

  function render() {
    const [title, fn] = VIEWS[ui.view];
    $("#title").textContent = title;
    // Giữ nguyên nội dung ô nhập trong Cài đặt nếu đang gõ
    if (ui.view === "settings" && document.activeElement && document.activeElement.closest && document.activeElement.closest("#syncForm")) {
      updateSyncBadge();
      return;
    }
    $("#main").innerHTML = fn();
    document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("on", b.dataset.view === ui.view));
    $("#fab").hidden = ui.view === "settings" || ui.view === "import";
    updateSyncBadge();
  }

  function updateSyncBadge() {
    const b = $("#syncBtn");
    b.classList.toggle("spin", S.syncing);
    b.classList.toggle("off", !S.canSync());
    b.title = S.canSync() ? "Đồng bộ ngay" : "Chưa bật đồng bộ";
  }

  /* ---------- Gắn sự kiện ---------- */
  document.addEventListener("click", (e) => {
    const set = e.target.closest("[data-set]");
    if (set) {
      const inp = set.closest("form").querySelector(`[name="${set.dataset.set}"]`);
      inp.value = set.dataset.v;
      return;
    }
    const tab = e.target.closest(".tab");
    if (tab) return go(tab.dataset.view);
    const el = e.target.closest("[data-act]");
    if (!el) return;
    const fn = acts[el.dataset.act];
    if (!fn) return;
    e.preventDefault();
    e.stopPropagation();
    fn(Object.assign({}, el.dataset), el);
  });

  document.addEventListener("change", (e) => {
    if (e.target.dataset.toggle) {
      const box = document.getElementById(e.target.dataset.toggle);
      if (box) box.hidden = e.target.checked;
    }
    if (e.target.id === "importFile" && e.target.files[0]) {
      const r = new FileReader();
      r.onload = () => {
        try {
          const n = S.importJSON(r.result);
          toast("Đã khôi phục " + n + " mục");
        } catch (err) {
          toast("File không hợp lệ");
        }
      };
      r.readAsText(e.target.files[0]);
    }
  });

  document.addEventListener("submit", (e) => {
    e.preventDefault();
    const form = e.target;
    if (form.id === "sheetForm" && sheetOnSubmit) {
      const fn = sheetOnSubmit;
      closeSheet();
      fn(new FormData(form));
    } else if (form.id === "syncForm") {
      const fd = new FormData(form);
      const s = S.state.settings;
      s.syncUrl = fd.get("syncUrl").trim();
      s.syncKey = fd.get("syncKey");
      s.autoSync = !!fd.get("autoSync");
      document.activeElement && document.activeElement.blur();
      S.save(true);
      doSync(true);
    }
  });

  $("#backdrop").addEventListener("click", () => closeSheet());
  window.addEventListener("popstate", () => closeSheet(true));

  // Vuốt trái/phải để đổi tháng trên lịch
  let tx = null,
    ty = null;
  document.addEventListener(
    "touchstart",
    (e) => {
      if (ui.view !== "calendar" || !e.target.closest("#calGrid")) return (tx = null);
      tx = e.touches[0].clientX;
      ty = e.touches[0].clientY;
    },
    { passive: true }
  );
  document.addEventListener(
    "touchend",
    (e) => {
      if (tx === null) return;
      const dx = e.changedTouches[0].clientX - tx,
        dy = e.changedTouches[0].clientY - ty;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) shiftMonth(dx < 0 ? 1 : -1);
      tx = null;
    },
    { passive: true }
  );

  S.onChange(render);

  // Khi mở lại app: vẽ lại (qua ngày mới) và đồng bộ
  let lastDay = D.today();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    if (D.today() !== lastDay) {
      lastDay = D.today();
      ui.calSel = lastDay;
      ui.calMonth = lastDay.slice(0, 7);
    }
    render();
    if (S.state.settings.autoSync) doSync(false);
  });
  setInterval(() => {
    if (document.visibilityState === "visible" && ui.view === "today" && !document.body.classList.contains("sheet-open")) render();
  }, 60000);

  // Mở thẳng một màn hình qua đường link, ví dụ index.html#calendar
  const h = location.hash.slice(1);
  if (VIEWS[h]) ui.view = h;

  render();
  if (S.state.settings.autoSync) doSync(false);

  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
})();
