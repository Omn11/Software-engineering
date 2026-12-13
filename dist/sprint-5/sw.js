/* ===========================================================================
   sw.js                                                Sprint 4, US51
   Lets a hosted copy of the app open with no internet connection.

   THE PROBLEM, FOUND IN SPRINT 3 TESTING (test T3)
   The app never talks to a server, so once a page is open it keeps working
   when the wifi drops. But a copy opened from a web address, such as
   GitHub Pages or Netlify, could not be reloaded offline. The browser had
   to fetch index.html again and showed its own "no internet" page.

   THE METHOD
   A service worker is a small script the browser keeps for a site. On the
   first visit it saves every file the app needs into a cache on the
   device. After that, every request for one of those files is answered
   from the cache first, so the network is never needed.

     install    save every file in FILES into the cache
     activate   delete caches left by older versions
     fetch      answer from the cache; fall back to the network; if both
                fail on a page load, answer with the cached index.html

   build.py writes the real file list and a VERSION made from the files'
   contents. Changing any file changes the VERSION, so the next visit
   while online installs the new copy and removes the old one.

   This file only handles the app's own files. The user's data is in
   localStorage and is never touched here.
   =========================================================================== */

var VERSION = "45ad12e0b86c"; // VERSION
var FILES = ["./", "css/design.css", "css/styles.css", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/icon.svg", "index.html", "js/app.js", "js/coach.js", "js/config.js", "js/core.js", "js/reminders.js", "js/ui.js", "js/views/coach.js", "js/views/dashboard.js", "js/views/habits.js", "js/views/money.js", "js/views/notes.js", "js/views/onboarding.js", "js/views/settings.js", "js/views/shared.js", "js/views/tasks.js", "manifest.webmanifest"]; // FILES
var CACHE = "personal-manager-" + VERSION;

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function (cache) { return cache.addAll(FILES); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (k) {
          if (k.indexOf("personal-manager-") === 0 && k !== CACHE) return caches.delete(k);
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  if (new URL(req.url).origin !== self.location.origin) return;

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(req)
        .then(function (res) {
          // Keep anything new as well, so a file added later is also saved.
          if (res && res.ok) {
            var copy = res.clone();
            caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
          }
          return res;
        })
        .catch(function () {
          if (req.mode === "navigate") return caches.match("index.html");
          return Response.error();
        });
    })
  );
});
