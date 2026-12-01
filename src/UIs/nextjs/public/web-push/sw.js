self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
self.addEventListener("push", event => {
  let message = {};
  try {
    message = event.data?.json() || {};
  } catch {
    message = {};
  }
  const origin = self.location.origin;
  let destination = new URL("/home", origin);
  try {
    const requested = new URL(message.url || "/home", origin);
    if (requested.origin === origin && requested.protocol === "https:") {
      destination = requested;
    }
  } catch {
    // Keep the safe home destination.
  }
  event.waitUntil(self.registration.showNotification(message.title || "Classified Ads", {
    body: message.body || "You have a new notification.",
    tag: message.notificationId,
    data: { url: destination.href },
  }));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil((async () => {
    const destination = new URL(event.notification.data?.url || "/home", self.location.origin);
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
