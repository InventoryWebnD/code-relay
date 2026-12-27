/* Code Relay dashboard: opens the pass offline and shows notifications. */
const CACHE = "cr5-dash-v2";
const SHELL = ["/dashboard", "/brand/cr-logo-128.png", "/brand/webby-run.webp"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith("cr5-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const { request } = e;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin) return;

  // the page itself: network first, last good copy when offline (it holds no personal data)
  if (request.mode === "navigate" && url.pathname === "/dashboard") {
    e.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok && !res.redirected) {
            const copy = res.clone();
            e.waitUntil(caches.open(CACHE).then((c) => c.put("/dashboard", copy)));
          }
          return res;
        })
        .catch(async () => (await caches.match("/dashboard")) || Response.error()),
    );
    return;
  }
  // build files never change under the same name: keep the ones the dashboard loads
  const fromDash = request.referrer && new URL(request.referrer).pathname.startsWith("/dashboard");
  if (url.pathname.startsWith("/_next/static/") || (fromDash && url.pathname.startsWith("/brand/"))) {
    e.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ||
          fetch(request).then((res) => {
            if (res.ok && fromDash) {
              const copy = res.clone();
              e.waitUntil(caches.open(CACHE).then((c) => c.put(request, copy)));
            }
            return res;
          }),
      ),
    );
  }
});

self.addEventListener("push", (e) => {
  let m = {};
  try {
    m = e.data.json();
  } catch {
    /* empty push */
  }
  e.waitUntil(
    self.registration.showNotification(m.title || "Code Relay 5.0", {
      body: m.body || "",
      icon: "/icon.png",
      badge: "/brand/cr-logo-128.png",
      data: { url: m.url || "/dashboard#alerts" },
      requireInteraction: Boolean(m.urgent),
      vibrate: m.urgent ? [120, 60, 120] : [80],
    }),
  );
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL(e.notification.data.url, location.origin);
  if (url.origin !== location.origin) return;
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((all) => {
      const open = all.find((c) => new URL(c.url).pathname === url.pathname);
      return open ? open.navigate(url.href).then((c) => c && c.focus()) : self.clients.openWindow(url.href);
    }),
  );
});
