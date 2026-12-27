/* 全球 AI 模型信息 · Service Worker
   策略：network-first。页面与数据永远优先走网络拿最新版，
   只有断网/请求失败时才回退到缓存，绝不让用户看到过期数据。
   更新缓存策略时改 VERSION 即可，旧缓存会在 activate 时清掉。 */
var VERSION = "ai-info-v2-20261227";
var CACHE = VERSION;
var PRECACHE = [
  "/",
  "/manifest.webmanifest?v=2",
  "/icon-192.png?v=2",
  "/icon-512.png?v=2",
  "/apple-touch-icon.png?v=2"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(PRECACHE);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        return key === CACHE ? null : caches.delete(key);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;

  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  /* 跨域请求（统计等）不拦截 */
  if (url.origin !== self.location.origin) return;

  var isNav = req.mode === "navigate" ||
    (req.headers.get("accept") || "").indexOf("text/html") !== -1;

  event.respondWith(
    fetch(req).then(function (res) {
      /* 网络成功：顺手刷新缓存副本（导航统一存到 "/"，忽略 ?install=1 等参数） */
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) {
          cache.put(isNav ? "/" : req, copy);
        });
      }
      return res;
    }).catch(function () {
      /* 断网才回退缓存 */
      return caches.match(isNav ? "/" : req, { ignoreSearch: true }).then(function (hit) {
        if (hit) return hit;
        if (isNav) return caches.match("/");
        return Response.error();
      });
    })
  );
});
