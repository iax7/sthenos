// One-off cleanup worker for clients stuck on old versioned sw-<commit>.js
// registrations: those URLs 404 after a deploy, so the browser can never fetch
// an update. Precache-served shells keep running until the worker unregisters.
self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      await self.clients.claim()
      const keys = await caches.keys()
      await Promise.all(keys.map((key) => caches.delete(key)))
      await self.registration.unregister()
      const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      for (const client of clients) client.navigate(client.url).catch(() => {})
    })(),
  )
})
