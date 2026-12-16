const CACHE = "tilawah-student-v15";
const ASSETS = [
  "./",
  "./index.html",
  "./student.html",
  "./account.html",
  "./register.html",
  "./style.css",
  "./accounts.css",
  "./portal.css",
  "./config.js",
  "./dialog.js",
  "./accounts.js",
  "./notifications.js",
  "./portal.js",
  "./cert.js",
  "./card.js",
  "./rating.js",
  "./assets/quran.png",
  "./assets/mosque.png",
  "./assets/tasmee-bg.jpg",
  "./teacher-finder.js",
  "./icons.js",
  "./manifest.webmanifest",
  "./assets/logo.png",
  "./assets/icon-192.png"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || !req.url.startsWith(self.location.origin)) return;
  if (req.url.includes("notifications.json")) return;
  e.respondWith(
    fetch(req).then(res => {
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
      }
      return res;
    }).catch(() => caches.match(req))
  );
});
