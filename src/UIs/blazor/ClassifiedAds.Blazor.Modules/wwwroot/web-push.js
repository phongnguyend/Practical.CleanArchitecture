const storageKey = "classifiedads.webpush.id";
const workerUrl = new URL("web-push/sw.js", document.baseURI).href;
const workerScope = new URL("web-push/", document.baseURI).href;

export function supported() {
  return window.isSecureContext && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

export async function prepare() {
  if (!supported()) {
    return "Browser notifications require HTTPS and a supported browser. On iOS, add this app to your Home Screen.";
  }
  await navigator.serviceWorker.register(workerUrl, { scope: workerScope });
  const registration = await navigator.serviceWorker.getRegistration(workerScope);
  const subscription = await registration?.pushManager.getSubscription();
  return Notification.permission === "denied" ? "Notifications are blocked. Change this site's browser permissions to enable them." : subscription ? "Browser notifications are enabled on this device." : "Browser notifications are not enabled on this device.";
}

export async function subscribe(publicKey) {
  if (!supported()) {
    throw new Error("This browser does not support Web Push.");
  }
  // Called directly from a button gesture, before any network request.
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error("Notification permission was not granted.");
  }
  const registration = await navigator.serviceWorker.register(workerUrl, { scope: workerScope });
  if (!registration.active) {
    const worker = registration.installing || registration.waiting;
    if (worker) {
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("The notification worker did not start. Try again.")), 15000);
        worker.addEventListener("statechange", () => {
          if (worker.state === "activated") {
            clearTimeout(timer);
            resolve();
          }
        });
      });
    }
  }
  const padding = "=".repeat((4 - publicKey.length % 4) % 4);
  const bytes = Uint8Array.from(atob((publicKey + padding).replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
  let subscription = await registration.pushManager.getSubscription();
  subscription = subscription || await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes });
  const data = subscription.toJSON();
  return { endpoint: data.endpoint, p256dh: data.keys.p256dh, auth: data.keys.auth };
}

export function saveRegistration(id) {
  localStorage.setItem(storageKey, id);
}

export async function stopBrowserPush() {
  const id = localStorage.getItem(storageKey);
  if (supported()) {
    const registration = await navigator.serviceWorker.getRegistration(workerScope);
    const subscription = await registration?.pushManager.getSubscription();
    if (subscription && !await subscription.unsubscribe()) {
      throw new Error("Could not disable browser notifications. Please try again.");
    }
    const notifications = await registration?.getNotifications();
    for (const notification of notifications || []) {
      notification.close();
    }
  }
  localStorage.removeItem(storageKey);
  return id;
}

export function bindEnable(id, publicKey, receiver) {
  const button = document.getElementById(id);
  button.onclick = async () => {
    button.disabled = true;
    try {
      const registration = await subscribe(publicKey);
      await receiver.invokeMethodAsync("Register", registration);
    } catch {
      await receiver.invokeMethodAsync("PermissionFailed");
    } finally {
      button.disabled = false;
    }
  };
}
