// Do not cache authenticated HTML, message bodies, attachments or API responses.
self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate' || new URL(event.request.url).origin !== self.location.origin) return
  event.respondWith(
    fetch(event.request).catch(
      () =>
        new Response(
          '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Cohab offline</title><main style="max-width:32rem;margin:15vh auto;padding:2rem;font:18px system-ui"><h1>Cohab</h1><p>You’re offline. Reconnect to view your matches and chats.</p><a href="/">Try again</a></main>',
          { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } },
        ),
    ),
  )
})
self.addEventListener('push', (event) => {
  event.waitUntil(
    self.registration.showNotification('Cohab', {
      body: 'You have a new match update.',
      tag: 'cohab-match',
      icon: '/cohab-192.png',
    }),
  )
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(self.clients.openWindow('/matches'))
})
