import React from "react";
import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";
import { sessionUnlocked } from "../src/core/auth/session";
import { Platform } from "react-native";
import { beforeEach, expect, jest, test } from "@jest/globals";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import NotificationInbox from "../src/features/notifications/NotificationInbox";
import { api } from "../src/core/network/api";
import { enablePush, initializePush, pushTarget, syncPush, acknowledgePushOpen } from "../src/core/notifications/push";

jest.mock("../src/core/network/api", () => ({ api: require("@jest/globals").jest.fn() }));
jest.mock("../src/core/auth/session", () => ({ sessionUnlocked: require("@jest/globals").jest.fn(() => false) }));
jest.mock("expo-constants", () => ({ __esModule: true, default: { expoConfig: { extra: { push: { android: false, ios: false } } } } }));
jest.mock("expo-notifications", () => ({ AndroidImportance: { DEFAULT: 3 }, setNotificationChannelAsync: require("@jest/globals").jest.fn() }));
jest.mock("expo-secure-store", () => ({ getItemAsync: require("@jest/globals").jest.fn(), setItemAsync: require("@jest/globals").jest.fn() }));
jest.mock("@react-native-firebase/messaging", () => ({ getMessaging: () => ({}), getToken: async () => "device-token" }));

beforeEach(() => {
  jest.mocked(api).mockImplementation(async (path) => path === "notifications/status" ? { enabled: false, allowTestMessages: false } : { items: [], total: 0 });
});

test("unconfigured push never initializes Firebase or requests a registration", async () => {
  await initializePush(jest.fn(), jest.fn());
  await syncPush();
  await expect(enablePush()).rejects.toThrow("not configured");
  expect(api).not.toHaveBeenCalled();
});

test("notification routes reject malformed IDs and external destinations", () => {
  expect(pushTarget({ notificationId: "bad", section: "products" })).toBeUndefined();
  const deliveryId = "22222222-2222-4222-8222-222222222222";
  expect(pushTarget({ notificationId: "11111111-1111-4111-8111-111111111111", deliveryId })?.deliveryId).toBe(deliveryId);
  expect(pushTarget({ notificationId: "11111111-1111-4111-8111-111111111111", deliveryId: "invalid" })?.deliveryId).toBeUndefined();
  expect(pushTarget({ notificationId: "11111111-1111-4111-8111-111111111111", section: "https://example.com" })?.section).toBe("notifications");
  expect(pushTarget({ notificationId: "11111111-1111-4111-8111-111111111111", section: "products" })?.section).toBe("notifications");
});

test("inbox explains disabled configuration and keeps refresh available", async () => {
  await render(<NotificationInbox onChanged={jest.fn()} />);
  await waitFor(() => expect(api).toHaveBeenCalledWith("notifications/inbox?page=1"));
  expect(screen.getByText("No saved notifications yet.")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Enable notifications" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Refresh inbox" })).toBeEnabled();
});

test("inbox pagination loads pages and disables navigation at both ends", async () => {
  jest.mocked(api).mockImplementation(async (path) => path === "notifications/status"
    ? { enabled: false, allowTestMessages: false }
    : { items: [], total: 21 });
  await render(<NotificationInbox onChanged={jest.fn()} />);
  await screen.findByText("Page 1 | 21 notifications");
  expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
  await fireEvent.press(screen.getByRole("button", { name: "Next" }));
  await waitFor(() => expect(api).toHaveBeenCalledWith("notifications/inbox?page=2"));
  expect(screen.getByText("Page 2 | 21 notifications")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  await fireEvent.press(screen.getByRole("button", { name: "Previous" }));
  await screen.findByText("Page 1 | 21 notifications");
  expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
});

test("registration stores the server ID and sends it on the next sync", async () => {
  const values = new Map<string, string>([["push.enabled", "true"]]);
  const platform = Platform.OS;
  Object.defineProperty(Platform, "OS", { configurable: true, value: "android" });
  Constants.expoConfig!.extra!.push.android = true;
  jest.mocked(sessionUnlocked).mockReturnValue(true);
  jest.mocked(SecureStore.getItemAsync).mockImplementation(async key => values.get(key) ?? null);
  jest.mocked(SecureStore.setItemAsync).mockImplementation(async (key, value) => { values.set(key, value); });
  jest.mocked(api).mockResolvedValue({ id: "server-id" });
  try {
    await syncPush();
    expect(api).toHaveBeenCalledWith("notifications/devices", "POST", { id: null, app: "ReactNative", platform: "android", token: "device-token" });
    expect(values.get("push.installation")).toBe("server-id");
    await syncPush();
    expect(api).toHaveBeenLastCalledWith("notifications/devices", "POST", { id: "server-id", app: "ReactNative", platform: "android", token: "device-token" });
  } finally {
    Constants.expoConfig!.extra!.push.android = false;
    jest.mocked(sessionUnlocked).mockReturnValue(false);
    Object.defineProperty(Platform, "OS", { configurable: true, value: platform });
  }
});


test("opening a push acknowledges once and tolerates tracking failure", async () => {
  const id = "11111111-1111-4111-8111-111111111111";
  jest.mocked(sessionUnlocked).mockReturnValue(false);
  jest.mocked(api).mockClear();
  await acknowledgePushOpen(id);
  expect(api).not.toHaveBeenCalled();
  jest.mocked(sessionUnlocked).mockReturnValue(true);
  jest.mocked(api).mockRejectedValueOnce(new Error("offline"));
  await expect(acknowledgePushOpen(id)).resolves.toBeUndefined();
  expect(api).toHaveBeenCalledTimes(1);
  expect(api).toHaveBeenCalledWith(`notifications/mobilepush/deliveries/${id}/opened`, "PUT");
  jest.mocked(sessionUnlocked).mockReturnValue(false);
});
