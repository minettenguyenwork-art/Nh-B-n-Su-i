/* Bảng màu chủ đạo. Chạy sớm trong <head> để không bị chớp màu cũ khi mở app. */
(function () {
  const THEMES = [
    { id: "ice", name: "Ice Blue", hex: "#4F6D94", sw: "#5f7ea6", text: "#f4f7fb", bar: "#e3eaf2", night: "#141c27" },
    { id: "charcoal", name: "Charcoal Grey", hex: "#3C3C3C", sw: "#3c3c3c", text: "#ecebe8", bar: "#e7e6e3", night: "#161616" },
    { id: "slate", name: "Slate Blue Grey", hex: "#6B7B84", sw: "#6b7b84", text: "#f2f5f6", bar: "#e2e8eb", night: "#161b1e" },
    { id: "pine", name: "Dark Pine", hex: "#2D4530", sw: "#2d4530", text: "#e9eee6", bar: "#e0e6db", night: "#121912" },
    { id: "sand", name: "Beige Sand", hex: "#E1DBC9", sw: "#e1dbc9", text: "#2f2b24", bar: "#eeeadf", night: "#1c1a15" },
    { id: "earth", name: "Earth Brown", hex: "#5E4B3B", sw: "#5e4b3b", text: "#f1ebe4", bar: "#ebe3da", night: "#1b1511" },
  ];
  function apply(id) {
    const t = THEMES.find((x) => x.id === id) || THEMES[0];
    document.documentElement.dataset.theme = t.id;
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
      m.content = /dark/.test(m.media || "") ? t.night : t.bar;
    });
    return t.id;
  }
  let saved = "ice";
  try { saved = (JSON.parse(localStorage.getItem("qlcn.v1") || "{}").settings || {}).theme || "ice"; } catch (e) {}
  apply(saved);
  window.Theme = { list: THEMES, apply };
})();
