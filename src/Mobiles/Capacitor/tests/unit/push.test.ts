import { Capacitor } from "@capacitor/core";
import { isAuthenticated } from "../../src/containers/Auth/authService";
import { secureStore } from "../../src/core/auth/secure-store";
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: vi.fn(() => false), getPlatform: vi.fn(() => "web") } }));
vi.mock("@capacitor-firebase/messaging", () => ({ FirebaseMessaging: { getToken: vi.fn(), requestPermissions: vi.fn(), addListener: vi.fn() } }));
vi.mock("../../src/containers/Auth/authService", () => ({ isAuthenticated: vi.fn(() => false), getAccessToken: vi.fn() }));
vi.mock("../../src/core/auth/secure-store", () => ({ secureStore: { getItem: vi.fn(), setItem: vi.fn(), removeItem: vi.fn() } }));
import { FirebaseMessaging } from "@capacitor-firebase/messaging";
import { consumePush, enablePush, initializePush, pushTarget, syncPush, acknowledgePushOpen } from "../../src/core/push";

describe("mobile push", () => {
  beforeEach(() => vi.clearAllMocks());
  it("does not load native messaging or request permission when disabled", async () => {
    await initializePush();
    await syncPush();
    await expect(enablePush()).rejects.toThrow("not configured");
    expect(FirebaseMessaging.getToken).not.toHaveBeenCalled();
    expect(FirebaseMessaging.requestPermissions).not.toHaveBeenCalled();
    expect(FirebaseMessaging.addListener).not.toHaveBeenCalled();
  });
  it("does not navigate an unauthenticated session", async () => {
    expect(await consumePush()).toBeUndefined();
  });
  it("accepts only known destinations and valid notification IDs", () => {
    expect(pushTarget({ notificationId: "bad" })).toBeUndefined();
    const deliveryId = "22222222-2222-4222-8222-222222222222";
    expect(pushTarget({ notificationId: "11111111-1111-4111-8111-111111111111", deliveryId })?.deliveryId).toBe(deliveryId);
    expect(pushTarget({ notificationId: "11111111-1111-4111-8111-111111111111", deliveryId: "invalid" })?.deliveryId).toBeUndefined();
    const notificationId = "11111111-1111-4111-8111-111111111111";
    expect(pushTarget({ notificationId, section: "https://example.com" })?.section).toBe("notifications");
    expect(pushTarget({ notificationId, section: "products" })?.section).toBe("notifications");
  });
});

it("stores the server-generated registration ID and reuses it for token updates", async () => {
  const values = new Map<string, string>([["push.enabled", "true"]]);
  vi.stubEnv("VITE_PUSH_NOTIFICATIONS_ENABLED", "true");
  vi.mocked(Capacitor.isNativePlatform).mockReturnValue(true);
  vi.mocked(Capacitor.getPlatform).mockReturnValue("android");
  vi.mocked(isAuthenticated).mockReturnValue(true);
  vi.mocked(secureStore.getItem).mockImplementation(async key => values.get(key) ?? null);
  vi.mocked(secureStore.setItem).mockImplementation(async (key, value) => { values.set(key, value); });
  vi.mocked(FirebaseMessaging.getToken).mockResolvedValue({ token: "device-token" });
  const fetch = vi.fn().mockImplementation(async () => new Response(JSON.stringify({ id: "server-id" }), { status: 200 }));
  vi.stubGlobal("fetch", fetch);
  try {
    await syncPush();
    expect(values.get("push.installation")).toBe("server-id");
    expect(fetch.mock.calls[0][0]).toMatch(/notifications\/devices$/);
    expect(fetch.mock.calls[0][1].method).toBe("POST");
    expect(JSON.parse(fetch.mock.calls[0][1].body).id).toBeNull();
    await syncPush();
    expect(JSON.parse(fetch.mock.calls[1][1].body).id).toBe("server-id");
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.mocked(Capacitor.isNativePlatform).mockReturnValue(false);
    vi.mocked(isAuthenticated).mockReturnValue(false);
  }
});


it("opening a push acknowledges once and tolerates tracking failure", async () => {
  const id = "11111111-1111-4111-8111-111111111111";
  vi.mocked(isAuthenticated).mockReturnValue(false);
  const fetch = vi.fn().mockRejectedValue(new Error("offline"));
  vi.stubGlobal("fetch", fetch);
  try {
    await acknowledgePushOpen(id);
    expect(fetch).not.toHaveBeenCalled();
    vi.mocked(isAuthenticated).mockReturnValue(true);
    await expect(acknowledgePushOpen(id)).resolves.toBeUndefined();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][0]).toMatch(new RegExp(`mobilepush/deliveries/${id}/opened$`));
  } finally {
    vi.unstubAllGlobals();
    vi.mocked(isAuthenticated).mockReturnValue(false);
  }
});
