import { Capacitor } from "@capacitor/core";
import { FirebaseMessaging } from "@capacitor-firebase/messaging";
import { secureStore } from "./auth/secure-store";
import { getAccessToken, isAuthenticated, reportUnauthorized } from "../containers/Auth/authService";
import env from "../environments";
import { toast } from "../components/Toast/toast";

export const pushConfigured = () => Capacitor.isNativePlatform() && import.meta.env.VITE_PUSH_NOTIFICATIONS_ENABLED === "true";
export type InboxMessage = { id: string; title: string; body: string; messageType: string; jsonPayload: string | null; createdAt: string; readAt: string | null };
export function pushTarget(data: Record<string, unknown> | undefined) {
  if (typeof data?.notificationId !== "string" || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(data.notificationId)) {
    return undefined;
  }
  return {
    id: data.notificationId,
    section: "notifications",
    ...(typeof data.deliveryId === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(data.deliveryId) ? { deliveryId: data.deliveryId } : {}),
  };
}
const notificationTimeoutMs = 20_000;

export async function pushApi(path: string, method = "GET", body?: unknown, signal?: AbortSignal) {
  // Older Android WebViews lack AbortSignal.any and AbortSignal.timeout.
  if (signal?.aborted) {
    throw signal.reason ?? new DOMException("Request cancelled", "AbortError");
  }
  const controller = new AbortController();
  const cancel = () => controller.abort(signal?.reason);
  signal?.addEventListener("abort", cancel, { once: true });
  const timeout = setTimeout(() => {
    controller.abort(new DOMException("Notification request timed out", "TimeoutError"));
  }, notificationTimeoutMs);
  try {
    const authorization = `Bearer ${await getAccessToken()}`;
    const response = await fetch(`${env.ResourceServer.Endpoint}notifications/${path}`, {
      method,
      headers: { Authorization: authorization, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    if (response.status === 401 && !signal?.aborted) {
      void reportUnauthorized(authorization);
    }
    if (!response.ok) {
      throw new Error(`Notification request failed (${response.status}).`);
    }
    return response.status === 204 ? undefined : await response.json();
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", cancel);
  }
}
let initialized = false;
let pending: ReturnType<typeof pushTarget>;
let generation = 0;
const enabledKey = "push.enabled";
const installationKey = "push.installation";
async function register(token: string) {
  if (!isAuthenticated() || await secureStore.getItem(enabledKey) !== "true") {
    return;
  }
  const id = await secureStore.getItem(installationKey);
  const registration = await pushApi("devices", "POST", { id, app: "Capacitor", platform: Capacitor.getPlatform(), token });
  await secureStore.setItem(installationKey, registration.id);
}
export async function initializePush() {
  if (!pushConfigured() || initialized) {
    return;
  }
  initialized = true;
  await FirebaseMessaging.addListener("tokenReceived", ({ token }) => {
    void register(token).catch(() => undefined);
  });
  await FirebaseMessaging.addListener("notificationReceived", () => {
    if (isAuthenticated()) {
      window.dispatchEvent(new Event("notifications-changed"));
      toast.info("You have a new notification.");
    }
  });
  await FirebaseMessaging.addListener("notificationActionPerformed", ({ notification }) => {
    pending = pushTarget(notification.data as Record<string, unknown> | undefined);
    window.dispatchEvent(new Event("push-opened"));
  });
}
export async function syncPush() {
  if (pushConfigured() && isAuthenticated() && await secureStore.getItem(enabledKey) === "true") {
    await register((await FirebaseMessaging.getToken()).token);
  }
}
export async function enablePush() {
  if (!pushConfigured() || !(await pushApi("status")).enabled) {
    throw new Error("Push notifications are not configured.");
  }
  const epoch = generation;
  if ((await FirebaseMessaging.requestPermissions()).receive !== "granted") {
    throw new Error("Allow notifications in device settings to receive updates.");
  }
  if (epoch !== generation || !isAuthenticated()) {
    throw new Error("Unlock your workspace before enabling notifications.");
  }
  if (Capacitor.getPlatform() === "android") {
    await FirebaseMessaging.createChannel({ id: "classifiedads_updates", name: "Classified Ads updates", importance: 3 });
  }
  await secureStore.setItem(enabledKey, "true");
  await syncPush();
}
export async function disablePush() {
  generation++;
  pending = undefined;
  if (!Capacitor.isNativePlatform()) {
    return;
  }
  const id = await secureStore.getItem(installationKey);
  await secureStore.removeItem(enabledKey);
  try {
    if (id && isAuthenticated()) {
      await pushApi(`devices/${id}`, "DELETE");
    }
  } finally {
    await secureStore.removeItem(installationKey);
    if (pushConfigured()) {
      await FirebaseMessaging.deleteToken();
      await FirebaseMessaging.removeAllDeliveredNotifications();
    }
  }
}
export async function consumePush() {
  if (!isAuthenticated() || !pending) {
    return undefined;
  }
  const target = pending;
  pending = undefined;
  await acknowledgePushOpen(target.deliveryId);
  return target.section === "auditlogentries" ? "auditlogs" : target.section;
}

export async function acknowledgePushOpen(id: string | undefined) {
  if (!isAuthenticated() || !id || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
    return;
  }
  try {
    await pushApi(`mobilepush/deliveries/${id}/opened`, "PUT");
  } catch {
    // Tracking must not prevent opening Notifications.
  }
}
