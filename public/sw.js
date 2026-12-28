// Shows alerts, and opens the right page when one is tapped. Nothing is cached offline.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  const a = e.data ? e.data.json() : { title: "Let's Gather", body: '', url: '/' };
  e.waitUntil(self.registration.showNotification(a.title, { body: a.body, icon: '/icon-192.png', data: { url: a.url } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || '/', self.location.origin).href;
  e.waitUntil((async () => {
    const open = (await self.clients.matchAll({ type: 'window' }))[0];
    if (open) {
      await open.focus();
      return open.navigate(url);
    }
    return self.clients.openWindow(url);
  })());
});
