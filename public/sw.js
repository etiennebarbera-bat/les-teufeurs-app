/* Web Push worker. Servi à /sw.js depuis Vite public/ et la racine du domaine. */
self.addEventListener('push', event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; }
  catch { data = { body: event.data?.text() || 'Vous avez une nouvelle notification.' }; }
  const title = data.title || 'Les Teufeurs';
  const options = {
    body: data.body || data.message || 'Vous avez une nouvelle notification.',
    icon: '/icon-192.png', badge: '/badge-96.png',
    data: { url: typeof data.url === 'string' ? data.url : '/' },
    tag: data.tag || 'teufeurs-notification', renotify: false, requireInteraction: false
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  let target = '/';
  try {
    const candidate = new URL(event.notification.data?.url || '/', self.location.origin);
    if (candidate.origin === self.location.origin) target = candidate.href;
  } catch { /* fallback to app root */ }
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if (new URL(client.url).origin === self.location.origin) {
        await client.navigate(target);
        return client.focus();
      }
    }
    return self.clients.openWindow(target);
  })());
});
