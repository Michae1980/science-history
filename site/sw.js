const CACHE_NAME = "science-history-pwa-69259d4b";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon.svg",
  "./data/index.js",
  "./assets/app.css",
  "./assets/i18n-ui.js",
  "./assets/timeline.js",
  "./assets/graph.js",
  "./assets/cosmos.js",
  "./assets/analytics.js",
  "./assets/workbench.js",
  "./data/docs/docs_astronomy_earth_era_01.js",
  "./data/ft/ft_astronomy_earth_era_01.js",
  "./data/docs/docs_astronomy_earth_era_02.js",
  "./data/ft/ft_astronomy_earth_era_02.js",
  "./data/docs/docs_astronomy_earth_era_03.js",
  "./data/ft/ft_astronomy_earth_era_03.js",
  "./data/docs/docs_astronomy_earth_era_04.js",
  "./data/ft/ft_astronomy_earth_era_04.js",
  "./data/docs/docs_astronomy_earth_era_05.js",
  "./data/ft/ft_astronomy_earth_era_05.js",
  "./data/docs/docs_astronomy_earth_era_06.js",
  "./data/ft/ft_astronomy_earth_era_06.js",
  "./data/docs/docs_astronomy_earth_era_07.js",
  "./data/ft/ft_astronomy_earth_era_07.js",
  "./data/docs/docs_astronomy_earth_era_08.js",
  "./data/ft/ft_astronomy_earth_era_08.js",
  "./data/docs/docs_biology_era_01.js",
  "./data/ft/ft_biology_era_01.js",
  "./data/docs/docs_biology_era_02.js",
  "./data/ft/ft_biology_era_02.js",
  "./data/docs/docs_biology_era_03.js",
  "./data/ft/ft_biology_era_03.js",
  "./data/docs/docs_biology_era_04.js",
  "./data/ft/ft_biology_era_04.js",
  "./data/docs/docs_biology_era_05.js",
  "./data/ft/ft_biology_era_05.js",
  "./data/docs/docs_biology_era_06.js",
  "./data/ft/ft_biology_era_06.js",
  "./data/docs/docs_biology_era_07.js",
  "./data/ft/ft_biology_era_07.js",
  "./data/docs/docs_biology_era_08.js",
  "./data/ft/ft_biology_era_08.js",
  "./data/docs/docs_chemistry_era_01.js",
  "./data/ft/ft_chemistry_era_01.js",
  "./data/docs/docs_chemistry_era_02.js",
  "./data/ft/ft_chemistry_era_02.js",
  "./data/docs/docs_chemistry_era_03.js",
  "./data/ft/ft_chemistry_era_03.js",
  "./data/docs/docs_chemistry_era_04.js",
  "./data/ft/ft_chemistry_era_04.js",
  "./data/docs/docs_chemistry_era_05.js",
  "./data/ft/ft_chemistry_era_05.js",
  "./data/docs/docs_chemistry_era_06.js",
  "./data/ft/ft_chemistry_era_06.js",
  "./data/docs/docs_chemistry_era_07.js",
  "./data/ft/ft_chemistry_era_07.js",
  "./data/docs/docs_chemistry_era_08.js",
  "./data/ft/ft_chemistry_era_08.js",
  "./data/docs/docs_computer_info_era_01.js",
  "./data/ft/ft_computer_info_era_01.js",
  "./data/docs/docs_computer_info_era_02.js",
  "./data/ft/ft_computer_info_era_02.js",
  "./data/docs/docs_computer_info_era_03.js",
  "./data/ft/ft_computer_info_era_03.js",
  "./data/docs/docs_computer_info_era_04.js",
  "./data/ft/ft_computer_info_era_04.js",
  "./data/docs/docs_computer_info_era_05.js",
  "./data/ft/ft_computer_info_era_05.js",
  "./data/docs/docs_computer_info_era_06.js",
  "./data/ft/ft_computer_info_era_06.js",
  "./data/docs/docs_computer_info_era_07.js",
  "./data/ft/ft_computer_info_era_07.js",
  "./data/docs/docs_computer_info_era_08.js",
  "./data/ft/ft_computer_info_era_08.js",
  "./data/docs/docs_mathematics_era_01.js",
  "./data/ft/ft_mathematics_era_01.js",
  "./data/docs/docs_mathematics_era_02.js",
  "./data/ft/ft_mathematics_era_02.js",
  "./data/docs/docs_mathematics_era_03.js",
  "./data/ft/ft_mathematics_era_03.js",
  "./data/docs/docs_mathematics_era_04.js",
  "./data/ft/ft_mathematics_era_04.js",
  "./data/docs/docs_mathematics_era_05.js",
  "./data/ft/ft_mathematics_era_05.js",
  "./data/docs/docs_mathematics_era_06.js",
  "./data/ft/ft_mathematics_era_06.js",
  "./data/docs/docs_mathematics_era_07.js",
  "./data/ft/ft_mathematics_era_07.js",
  "./data/docs/docs_mathematics_era_08.js",
  "./data/ft/ft_mathematics_era_08.js",
  "./data/docs/docs_physics_era_01.js",
  "./data/ft/ft_physics_era_01.js",
  "./data/docs/docs_physics_era_02.js",
  "./data/ft/ft_physics_era_02.js",
  "./data/docs/docs_physics_era_03.js",
  "./data/ft/ft_physics_era_03.js",
  "./data/docs/docs_physics_era_04.js",
  "./data/ft/ft_physics_era_04.js",
  "./data/docs/docs_physics_era_05.js",
  "./data/ft/ft_physics_era_05.js",
  "./data/docs/docs_physics_era_06.js",
  "./data/ft/ft_physics_era_06.js",
  "./data/docs/docs_physics_era_07.js",
  "./data/ft/ft_physics_era_07.js",
  "./data/docs/docs_physics_era_08.js",
  "./data/ft/ft_physics_era_08.js",
  "./data/i18n/en_index.js",
  "./data/i18n/en_docs.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const reqUrl = new URL(event.request.url);
  const isNetworkFirst =
    event.request.mode === "navigate" ||
    reqUrl.pathname.endsWith("/") ||
    reqUrl.pathname.endsWith(".html") ||
    reqUrl.pathname.endsWith(".js");

  if (isNetworkFirst) {
    event.respondWith(
      fetch(event.request)
        .then((resp) => {
          if (resp.ok && reqUrl.origin === self.location.origin) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return resp;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((resp) => {
        const copy = resp.clone();
        if (resp.ok && reqUrl.origin === self.location.origin) {
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return resp;
      });
    })
  );
});
