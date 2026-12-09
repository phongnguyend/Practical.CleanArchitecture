self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
self.addEventListener("push", event => {
  let message = {};
  try {
    message = event.data?.json() || {};
  } catch {
    message = {};
  }
  const destination = new URL("/notifications", self.location.origin);
  event.waitUntil(self.registration.showNotification(message.title || "Classified Ads", {
    body: message.body || "You have a new notification.",
    tag: message.notificationId,
    data: { url: destination.href, deliveryId: message.deliveryId },
  }));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil((async () => {
    const destination = new URL("/notifications", self.location.origin);
    const id = event.notification.data?.deliveryId;
    if (typeof id === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      destination.pathname = `/notifications/open/${id}`;
    }
    if (destination.origin !== self.location.origin) {
      return;
    }
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if (new URL(client.url).origin === destination.origin) {
        await client.navigate(destination.href);
        await client.focus();
        return;
      }
    }
    await self.clients.openWindow(destination.href);
  })());
});
