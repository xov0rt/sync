const cacheName = 'sync-mobile-v17'
const files = ['./','./index.html','./account.css','./account.js','./app.css','./app.js','./icon.png','./winter.jpg','./sakura.jpg','./manifest.webmanifest']
self.addEventListener('install', event => event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files))))
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys =>
  Promise.all(keys.filter(k => k.startsWith('sync-mobile-') && k !== cacheName).map(k => caches.delete(k))))))
const assets = new Set(files.map(path => new URL(path,self.registration.scope).href))
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !assets.has(event.request.url)) return
  event.respondWith(fetch(event.request).then(async response => {
    if (response.ok) {
      const cache = await caches.open(cacheName)
      await cache.put(event.request,response.clone()).catch(() => {})
    }
    return response
  }).catch(() => caches.match(event.request,{cacheName})))
})
