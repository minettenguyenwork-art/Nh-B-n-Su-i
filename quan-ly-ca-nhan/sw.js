/* Service worker: cho app mở được khi không có mạng.
 * Mỗi lần sửa code, tăng số phiên bản dưới đây để điện thoại tải bản mới. */
const VERSION = "v1.6.0";
const CACHE = "qlcn-" + VERSION;
const FILES = [
  "./", "./index.html", "./css/app.css", "./js/icons.js", "./js/theme.js",
  "./js/store.js", "./js/finance.js", "./js/import.js", "./js/app.js", "./manifest.json",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("qlcn-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Có mạng: lấy bản mới nhất rồi cập nhật bộ nhớ đệm. Mất mạng: dùng bản đã lưu.
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match("./index.html")))
  );
});
