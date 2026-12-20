/* =========================================================
 * store.js — Lưu dữ liệu trên máy + đồng bộ Google Sheets
 * Không cần sửa file này.
 * ========================================================= */
(function () {
  const STORAGE_KEY = "qlcn.v1";
  const KINDS = ["tasks", "events", "habits", "logs", "wallets", "categories", "txns", "budgets", "rules"];

  /* ---------- Tiện ích ngày giờ ---------- */
  const pad = (n) => String(n).padStart(2, "0");
  const D = {
    key(d) {
      d = d || new Date();
      return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
    },
    parse(k) {
      const [y, m, d] = k.split("-").map(Number);
      return new Date(y, m - 1, d);
    },
    today() {
      return D.key(new Date());
    },
    addDays(k, n) {
      const d = D.parse(k);
      d.setDate(d.getDate() + n);
      return D.key(d);
    },
    dow(k) {
      return D.parse(k).getDay(); // 0 = Chủ nhật
    },
    diffDays(a, b) {
      return Math.round((D.parse(b) - D.parse(a)) / 86400000);
    },
    WD: ["CN", "T2", "T3", "T4", "T5", "T6", "T7"],
    WD_FULL: ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"],
    label(k) {
      const d = D.parse(k);
      return D.WD_FULL[d.getDay()] + ", " + d.getDate() + " tháng " + (d.getMonth() + 1);
    },
    short(k) {
      const t = D.today();
      if (k === t) return "Hôm nay";
      if (k === D.addDays(t, 1)) return "Ngày mai";
      if (k === D.addDays(t, -1)) return "Hôm qua";
      const d = D.parse(k);
      const s = D.WD[d.getDay()] + " " + d.getDate() + "/" + (d.getMonth() + 1);
      return d.getFullYear() === new Date().getFullYear() ? s : s + "/" + d.getFullYear();
    },
    nowHM() {
      const d = new Date();
      return pad(d.getHours()) + ":" + pad(d.getMinutes());
    },
  };

  /* ---------- Trạng thái ---------- */
  function emptyState() {
    return {
      tasks: [],
      events: [],
      habits: [],
      logs: [],
      wallets: [],
      categories: [],
      txns: [],
      budgets: [],
      rules: [],
      settings: { syncUrl: "", syncKey: "", autoSync: true, lastSync: 0 },
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return emptyState();
      const s = Object.assign(emptyState(), JSON.parse(raw));
      KINDS.forEach((k) => (s[k] = Array.isArray(s[k]) ? s[k] : []));
      s.settings = Object.assign(emptyState().settings, s.settings || {});
      return s;
    } catch (e) {
      console.error(e);
      return emptyState();
    }
  }

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  const listeners = [];
  let syncTimer = null;

  const Store = {
    D,
    KINDS,
    state: load(),

    onChange(fn) {
      listeners.push(fn);
    },
    emit() {
      listeners.forEach((fn) => fn());
    },

    save(skipSync) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(Store.state));
      Store.emit();
      if (!skipSync) Store.scheduleSync();
    },

    all(kind) {
      return Store.state[kind].filter((x) => !x.deleted);
    },
    get(kind, id) {
      return Store.state[kind].find((x) => x.id === id && !x.deleted);
    },
    upsert(kind, obj) {
      const list = Store.state[kind];
      const now = Date.now();
      if (!obj.id) obj.id = uid();
      const i = list.findIndex((x) => x.id === obj.id);
      const item = Object.assign(i >= 0 ? list[i] : { createdAt: now }, obj, { updatedAt: now });
      delete item.deleted;
      if (i >= 0) list[i] = item;
      else list.push(item);
      Store.save();
      return item;
    },
    // Thêm/sửa nhiều mục cùng lúc (nhập sao kê), chỉ lưu và vẽ lại 1 lần
    upsertMany(kind, objs) {
      const list = Store.state[kind];
      const now = Date.now();
      objs.forEach((obj) => {
        if (!obj.id) obj.id = uid();
        const i = list.findIndex((x) => x.id === obj.id);
        const item = Object.assign(i >= 0 ? list[i] : { createdAt: now }, obj, { updatedAt: now });
        delete item.deleted;
        if (i >= 0) list[i] = item;
        else list.push(item);
      });
      Store.save();
    },
    remove(kind, id) {
      const item = Store.state[kind].find((x) => x.id === id);
      if (!item) return;
      // Giữ lại "bia mộ" để thiết bị khác biết là đã xoá khi đồng bộ
      Object.keys(item).forEach((k) => {
        if (!["id", "createdAt"].includes(k)) delete item[k];
      });
      item.deleted = true;
      item.updatedAt = Date.now();
      Store.save();
    },

    /* ---------- Sự kiện lặp lại ---------- */
    occursOn(ev, k) {
      if (k < ev.date) return false;
      if (ev.until && k > ev.until) return false;
      if (ev.skip && ev.skip.includes(k)) return false;
      switch (ev.repeat || "none") {
        case "daily":
          return true;
        case "weekdays": {
          const w = D.dow(k);
          return w >= 1 && w <= 5;
        }
        case "weekly":
          return D.dow(k) === D.dow(ev.date);
        case "monthly":
          return D.parse(k).getDate() === D.parse(ev.date).getDate();
        case "yearly":
          return k.slice(5) === ev.date.slice(5);
        default:
          return k === ev.date;
      }
    },
    eventsOn(k) {
      return Store.all("events")
        .filter((e) => Store.occursOn(e, k))
        .sort((a, b) => (a.allDay ? "" : a.start || "").localeCompare(b.allDay ? "" : b.start || ""));
    },
    tasksDueOn(k) {
      return Store.all("tasks").filter((t) => t.due === k);
    },

    /* ---------- Thói quen ---------- */
    habitScheduled(h, k) {
      const days = h.days && h.days.length ? h.days : [0, 1, 2, 3, 4, 5, 6];
      return days.includes(D.dow(k)) && (!h.startDate || k >= h.startDate);
    },
    isHabitDone(hid, k) {
      return !!Store.get("logs", hid + "_" + k);
    },
    toggleHabit(hid, k) {
      const id = hid + "_" + k;
      if (Store.get("logs", id)) Store.remove("logs", id);
      else Store.upsert("logs", { id, habitId: hid, date: k });
    },
    streak(h) {
      let k = D.today();
      if (!Store.isHabitDone(h.id, k)) k = D.addDays(k, -1);
      let n = 0;
      for (let i = 0; i < 1000; i++) {
        if (h.startDate && k < h.startDate) break;
        if (Store.habitScheduled(h, k)) {
          if (Store.isHabitDone(h.id, k)) n++;
          else break;
        }
        k = D.addDays(k, -1);
      }
      return n;
    },

    /* ---------- Sao lưu ---------- */
    exportJSON() {
      const data = {};
      KINDS.forEach((k) => (data[k] = Store.state[k]));
      return JSON.stringify({ app: "quan-ly-ca-nhan", version: 1, exportedAt: new Date().toISOString(), data }, null, 2);
    },
    importJSON(text) {
      const obj = JSON.parse(text);
      const data = obj.data || obj;
      const items = [];
      KINDS.forEach((kind) => (data[kind] || []).forEach((it) => items.push(Object.assign({ kind }, it))));
      Store.mergeItems(items);
      Store.save();
      return items.length;
    },

    /* ---------- Đồng bộ ---------- */
    // Gộp theo từng mục: mục nào sửa sau cùng (updatedAt lớn hơn) thì giữ
    mergeItems(items) {
      let changed = 0;
      items.forEach((raw) => {
        const kind = raw.kind;
        if (!KINDS.includes(kind) || !raw.id) return;
        const it = Object.assign({}, raw);
        delete it.kind;
        const list = Store.state[kind];
        const i = list.findIndex((x) => x.id === it.id);
        if (i < 0) {
          list.push(it);
          changed++;
        } else if ((it.updatedAt || 0) > (list[i].updatedAt || 0)) {
          list[i] = it;
          changed++;
        }
      });
      return changed;
    },
    allItems() {
      const out = [];
      KINDS.forEach((kind) => Store.state[kind].forEach((it) => out.push(Object.assign({ kind }, it))));
      return out;
    },
    canSync() {
      const s = Store.state.settings;
      return !!(s.syncUrl && /^https:\/\//.test(s.syncUrl));
    },
    scheduleSync() {
      if (!Store.canSync() || !Store.state.settings.autoSync) return;
      clearTimeout(syncTimer);
      syncTimer = setTimeout(() => Store.sync().catch(() => {}), 4000);
    },
    syncing: false,
    async sync() {
      if (!Store.canSync()) throw new Error("Chưa nhập link đồng bộ trong Cài đặt");
      if (!navigator.onLine) throw new Error("Đang không có mạng");
      if (Store.syncing) return;
      Store.syncing = true;
      Store.emit();
      try {
        const s = Store.state.settings;
        const res = await fetch(s.syncUrl, {
          method: "POST",
          // text/plain để Google Apps Script nhận được mà không bị chặn CORS
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({ key: s.syncKey, items: Store.allItems() }),
        });
        const txt = await res.text();
        let data;
        try {
          data = JSON.parse(txt);
        } catch (e) {
          throw new Error("Link đồng bộ trả về sai định dạng. Kiểm tra lại bước triển khai Apps Script.");
        }
        if (!data.ok) throw new Error(data.error || "Đồng bộ thất bại");
        Store.mergeItems(data.items || []);
        s.lastSync = Date.now();
        Store.save(true);
        return data.items.length;
      } finally {
        Store.syncing = false;
        Store.emit();
      }
    },

    resetAll() {
      const settings = Store.state.settings;
      Store.state = emptyState();
      Store.state.settings = settings;
      Store.state.settings.lastSync = 0;
      seedDefaults();
      Store.save(true);
    },
  };

  /* ---------- Danh mục & ví mặc định ----------
   * Dùng id cố định và updatedAt = 1 để 2 máy cùng tạo mặc định không bị trùng,
   * và mọi chỉnh sửa của bạn luôn "thắng" bản mặc định khi đồng bộ. */
  const DEFAULT_CATS = [
    ["out", "an_uong", "Ăn uống", "🍜"],
    ["out", "di_cho", "Đi chợ, siêu thị", "🛒"],
    ["out", "cafe", "Cà phê, trà sữa", "☕"],
    ["out", "di_lai", "Đi lại, xăng xe", "🛵"],
    ["out", "nha_cua", "Nhà cửa, tiền nhà", "🏠"],
    ["out", "hoa_don", "Điện, nước, internet", "💡"],
    ["out", "mua_sam", "Mua sắm", "🛍️"],
    ["out", "suc_khoe", "Sức khoẻ", "💊"],
    ["out", "giao_duc", "Học tập", "📚"],
    ["out", "giai_tri", "Giải trí, du lịch", "🎬"],
    ["out", "hieu_hi", "Hiếu hỉ, quà tặng", "🎁"],
    ["out", "gia_dinh", "Gia đình, con cái", "👨‍👩‍👧"],
    ["out", "lam_dep", "Làm đẹp", "💇"],
    ["out", "khac_chi", "Khác", "📦"],
    ["in", "luong", "Lương", "💼"],
    ["in", "thuong", "Thưởng", "🎉"],
    ["in", "kinh_doanh", "Kinh doanh, làm thêm", "🏪"],
    ["in", "lai", "Lãi tiết kiệm, đầu tư", "📈"],
    ["in", "duoc_tang", "Được cho, tặng", "🧧"],
    ["in", "khac_thu", "Khác", "💵"],
  ];
  function seedDefaults() {
    const has = (kind, id) => Store.state[kind].some((x) => x.id === id);
    let added = false;
    DEFAULT_CATS.forEach(([type, id, name, icon], i) => {
      if (!has("categories", "c_" + id)) {
        Store.state.categories.push({ id: "c_" + id, type, name, icon, order: i, createdAt: 1, updatedAt: 1 });
        added = true;
      }
    });
    if (!has("wallets", "w_tien_mat")) {
      Store.state.wallets.push({ id: "w_tien_mat", name: "Tiền mặt", type: "cash", initial: 0, order: 0, createdAt: 1, updatedAt: 1 });
      added = true;
    }
    if (added) localStorage.setItem(STORAGE_KEY, JSON.stringify(Store.state));
  }
  Store.seedDefaults = seedDefaults;
  seedDefaults();

  window.Store = Store;
})();
