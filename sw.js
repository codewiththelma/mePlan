/* Keeps a copy of the app on the phone, so it opens with no signal.
   Your own files: newest first, saved copy if there's no signal.
   If you add a file, add it to APP. If you change the Firebase version, change VERSION too. */
const VERSION = "meplan-1";
const FIREBASE = "https://www.gstatic.com/firebasejs/12.6.0/";
const APP = [
  "./", "index.html", "login.html", "login.js", "signup.html", "signup.js", "manifest.json", "style.css", "theme.js",
  "app.js", "firebase.js", "data.js", "dates.js", "ui.js", "today.js", "planner.js", "timetable.js", "goals.js", "trips.js", "profile.js",
  "fonts/nunito.woff2", "images/logo.png", "images/icon-192.png", "images/trip.jpg",
];
const LIBRARIES = ["app", "auth", "firestore"].map((n) => `${FIREBASE}firebase-${n}.js`);

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION)
    .then((c) => c.addAll([...APP.map((u) => new Request(u, { cache: "reload" })), ...LIBRARIES]))
    .then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  // GymLog shares this web address, so only tidy up mePlan's own copies
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith("meplan") && k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function newestFirst(request) {
  const cache = await caches.open(VERSION);
  const saved = await cache.match(request, { ignoreSearch: true });
  const fetched = fetch(request).then((res) => { if (res.ok) cache.put(request, res.clone()); return res; });
  if (!saved) return fetched;
  // Weak signal is worse than none: after 3 seconds, use the saved copy
  return Promise.race([fetched.catch(() => saved), new Promise((ok) => setTimeout(() => ok(saved), 3000))]);
}
async function savedFirst(request) {
  const cache = await caches.open(VERSION);
  const saved = await cache.match(request, { ignoreVary: true });
  if (saved) return saved;
  const res = await fetch(request);
  if (res.ok || res.type === "opaque") cache.put(request, res.clone());
  return res;
}
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin === location.origin) e.respondWith(newestFirst(e.request));
  else if (LIBRARIES.includes(url.href.split("?")[0])) e.respondWith(savedFirst(e.request));
});
