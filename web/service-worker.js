/* 小窩記帳 Service Worker：離線開啟基本介面。
 * 每次發布新版：1) 改下面 VERSION  2) 改 js/config.js 的 APP_VERSION，使用者會看到「有新版本」提示。
 * 只快取本站的程式與圖示；Google Apps Script 的請求一律走網路（不快取），使用者資料在 IndexedDB，不受更新影響。 */
const VERSION = "1.20.3";
const CACHE = `cozy-shell-${VERSION}`;
const SHELL = [
  "./", "index.html", "manifest.json",
  "css/main.css", "css/layout.css", "css/components.css", "css/mobile.css", "css/themes.css",
  "js/app.js", "js/config.js", "js/utils.js", "js/math.js", "js/state.js", "js/database.js", "js/google-sheets.js", "js/sync.js", "js/pwa.js",
  "js/modules/records.js", "js/modules/toast.js", "js/modules/syncwatch.js", "js/modules/filters.js", "js/modules/home.js", "js/modules/entry-sheet.js", "js/modules/settings.js", "js/modules/charts.js", "js/modules/budgets.js", "js/modules/stats.js", "js/modules/settle.js", "js/modules/memo.js", "js/modules/manage.js", "js/modules/fixed.js", "js/modules/voice.js", "js/modules/calendar.js", "js/settings-store.js", "js/backup.js", "js/authentication.js", "js/theme.js", "js/accordion.js",
  "assets/themes/cal-sakura.webp", "assets/themes/cal-mist.webp", "assets/themes/cal-lavender.webp", "assets/themes/cal-sky.webp", "assets/themes/cal-green.webp", "assets/themes/sakura-top-v2.webp", "assets/themes/sakura-bot-v2.webp", "assets/themes/sakura-mid.webp", "assets/themes/sky-top-v2.webp", "assets/themes/sky-bot-v2.webp", "assets/themes/sky-mid.webp", "assets/themes/green-top-v2.webp", "assets/themes/green-bot-v2.webp", "assets/themes/green-mid.webp", "assets/themes/lavender-top-v2.webp", "assets/themes/lavender-bot-v2.webp", "assets/themes/lavender-mid.webp", "assets/themes/mist-bot-v2.webp", "assets/themes/mist-mid.webp",
  "assets/icons/icon-192.png", "assets/icons/icon-512.png", "assets/icons/apple-touch-icon.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)));
  // 不主動 skipWaiting：等使用者在提示上按「更新」，避免操作到一半突然換版
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("cozy-shell-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("message", (e) => { if (e.data && e.data.type === "SKIP_WAITING") self.skipWaiting(); });

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return; // 雲端請求不攔截
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => (req.mode === "navigate" ? caches.match("index.html") : Response.error()))),
  );
});
