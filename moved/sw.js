// Replaces the old game's offline copy, clears it and steps aside, so returning players see that the game has moved.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil((async () => {
  // Caches belong to the whole address, so only this game's are touched.
  for (const key of await caches.keys()) if (key.includes('/rowquest/')) await caches.delete(key)
  await self.registration.unregister()
  for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url.split('#')[0])
})()))
