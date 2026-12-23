// Prisijungus prie interneto visada rodoma naujausia versija, be interneto – išsaugota kopija.
const CACHE = 'nuolaidu-pinigine-v2';
const FILES = ['./', 'manifest.json', 'icon.png'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', e => e.waitUntil((async () => {
  const old = (await caches.keys()).filter(k => k.startsWith('nuolaidu-pinigine-') && k !== CACHE);
  await Promise.all(old.map(k => caches.delete(k)));
  await self.clients.claim();
  // Jei buvo atidaryta sena versija, ji iškart perkraunama.
  if (old.length) for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {});
})()));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const key = e.request.mode === 'navigate' ? './' : e.request;
  const cached = caches.open(CACHE).then(c => c.match(key));
  const fresh = fetch(e.request.mode === 'navigate' ? new Request(url, { cache: 'no-cache' }) : e.request).then(async r => {
    if (r.ok) await (await caches.open(CACHE)).put(key, r.clone());
    return r;
  });
  e.waitUntil(fresh.catch(() => {}));
  // Silpnas ryšys kasoje: po 2,5 s rodoma išsaugota kopija.
  const slow = new Promise(r => setTimeout(r, 2500)).then(() => cached).then(hit => hit || fresh);
  e.respondWith(Promise.race([fresh.catch(() => cached.then(hit => hit || Response.error())), slow]));
});
