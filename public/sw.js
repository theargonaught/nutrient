// Nutrient service worker: makes the app shell available offline.
//
// - Page loads (navigations): network first, revalidating with the server,
//   so a new deploy shows up on the next load whenever you're online. Falls
//   back to the cached index.html when offline.
// - /assets/* (content-hashed by Vite, never change): cache first. Every
//   asset in /asset-manifest.json (written by the build) is precached, so
//   lazy-loaded screens work offline without having been opened first.
// - Other same-origin files (icons, manifest): stale-while-revalidate.
// - Everything cross-origin (Firestore, Auth, USDA) is left alone. Firestore
//   has its own offline cache (see src/config/firebase.ts).
//
// Bump VERSION only if the caching logic itself changes; deploys don't need it.

const VERSION = 'v1';
const SHELL = `nutrient-shell-${VERSION}`;
const ASSETS = `nutrient-assets-${VERSION}`;
const SHELL_FILES = ['/', '/manifest.webmanifest', '/icon.svg', '/icon-192.png', '/apple-touch-icon.png'];

/** Asset URLs referenced by an index.html body. */
function assetUrls(html) {
  return [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]);
}

/** Every asset of the current build, or null if the list can't be fetched. */
async function manifestUrls() {
  try {
    const res = await fetch('/asset-manifest.json', { cache: 'no-cache' });
    if (!res.ok) return null;
    const data = await res.json(); // throws on the index.html fallback page
    return Array.isArray(data.assets) ? data.assets : null;
  } catch {
    return null;
  }
}

/** Cache index.html plus all assets of its build, and drop assets from older builds. */
async function cacheIndex(response) {
  const html = await response.clone().text();
  const shell = await caches.open(SHELL);
  await shell.put('/', response.clone());

  const listed = await manifestUrls();
  const wanted = new Set(
    [...assetUrls(html), ...(listed || [])].map((u) => new URL(u, self.location.origin).href),
  );
  const assets = await caches.open(ASSETS);
  await Promise.all(
    [...wanted].map(async (url) => {
      if (!(await assets.match(url))) {
        const res = await fetch(url);
        if (res.ok) await assets.put(url, res);
      }
    }),
  );
  // Without the full list we can't tell lazy chunks from stale ones; keep everything.
  if (!listed) return;
  for (const req of await assets.keys()) {
    if (!wanted.has(req.url)) await assets.delete(req);
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const shell = await caches.open(SHELL);
      await shell.addAll(SHELL_FILES.filter((f) => f !== '/'));
      const index = await fetch('/', { cache: 'no-cache' });
      if (index.ok) await cacheIndex(index);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith('nutrient-') && key !== SHELL && key !== ASSETS) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const res = await fetch(request, { cache: 'no-cache' });
          if (res.ok) event.waitUntil(cacheIndex(res.clone()));
          return res;
        } catch {
          const cached = await caches.match('/', { cacheName: SHELL });
          return cached || Response.error();
        }
      })(),
    );
    return;
  }

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      (async () => {
        const cached = await caches.match(request, { cacheName: ASSETS });
        if (cached) return cached;
        const res = await fetch(request);
        if (res.ok) {
          const copy = res.clone();
          event.waitUntil(caches.open(ASSETS).then((c) => c.put(request, copy)));
        }
        return res;
      })(),
    );
    return;
  }

  event.respondWith(
    (async () => {
      const cached = await caches.match(request, { cacheName: SHELL });
      const network = fetch(request)
        .then(async (res) => {
          if (res.ok) await (await caches.open(SHELL)).put(request, res.clone());
          return res;
        })
        .catch(() => cached || Response.error());
      return cached || network;
    })(),
  );
});
