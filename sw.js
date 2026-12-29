/* 全球 AI 模型信息 · Service Worker
   v28 策略（安装弹窗滑一点就弹，策略同 v25）：stale-while-revalidate 秒开。
   导航：有缓存先出缓存（打开即见，不等网络），后台 no-store 拉新版
   更新缓存，下次打开生效；无缓存才等网络。断网用缓存，不白屏。
   取舍：新数据/新版本晚一次打开才看到，顶栏 v 号显示当前实际版本。
   字体 /fonts/*.woff2 静态不变：cache-first 长期缓存。
   更新策略时改 VERSION，旧缓存 activate 时清掉。 */
var VERSION = "ai-info-v4-20261229-v31";
var CACHE = VERSION;
var PRECACHE = [
  "/manifest.webmanifest?v=2",
  "/icon-192.png?v=2",
  "/icon-512.png?v=2",
  "/apple-touch-icon.png?v=2",
  "/fonts/NotoSansSC-subset.woff2",
  "/fonts/Inter-subset.woff2",
  "/fonts/SpaceGrotesk-subset.woff2"
];
self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.add(new Request("/", { cache: "no-store" }))
        .then(function () { return cache.addAll(PRECACHE); });
    }).then(function () { return self.skipWaiting(); })
  );
});
self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        return key === CACHE ? null : caches.delete(key);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});
self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;
  var isNav = req.mode === "navigate" ||
    (req.headers.get("accept") || "").indexOf("text/html") !== -1;
  var isFont = url.pathname.indexOf("/fonts/") === 0;
  if (isFont) {
    event.respondWith(
      caches.match(req, { ignoreSearch: true }).then(function (hit) {
        if (hit) return hit;
        return fetch(req).then(function (res) {
          if (res && res.ok) {
            var copy = res.clone();
            caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
          }
          return res;
        });
      })
    );
    return;
  }
  var isHome = isNav && (url.pathname === "/" || url.pathname === "/index.html");
  if (isNav && url.pathname === "/shop.html") {
    event.respondWith(fetch(new Request(req, { cache: "no-store" })).catch(function () {
      return caches.match(req, { ignoreSearch: true });
    }));
    return;
  }
  var netFetch = fetch(isNav ? new Request(req, { cache: "no-store" }) : req)
    .then(function (res) {
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) {
          cache.put(isHome ? "/" : req, copy);
        });
      }
      return res;
    });
  event.respondWith(
    caches.match(isHome ? "/" : req, { ignoreSearch: true }).then(function (hit) {
      if (hit) {
        event.waitUntil(netFetch.catch(function () {}));
        return hit;
      }
      return netFetch.catch(function () {
        if (isHome) return caches.match("/");
        return Response.error();
      });
    })
  );
});
