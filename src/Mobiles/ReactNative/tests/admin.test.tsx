import React from "react";
import { expect, jest, test } from "@jest/globals";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Alert } from "react-native";
import AdminScreen, { type AdminPage } from "../src/features/admin/AdminScreen";
import { crashForCrashlyticsTest, crashlyticsAvailable, recordCrashlyticsTest } from "../src/core/diagnostics/crashlytics";
import { crashForSentryTest, recordSentryTest, sentryAvailable } from "../src/core/diagnostics/sentry";
import { api } from "../src/core/network/api";
import { tokenTimes } from "../src/core/auth/tokenTimes";
import { recordRefresh, resetRefreshStatus, timeAgo } from "../src/features/notifications/refreshStatus";
import NotificationPlayground from "../src/features/admin/NotificationPlayground";

jest.mock("../src/core/network/api", () => ({ api: jest.fn() }));
jest.mock("../src/core/diagnostics/crashlytics", () => ({
  crashlyticsAvailable: jest.fn(() => false),
  recordCrashlyticsTest: jest.fn(),
  crashForCrashlyticsTest: jest.fn(),
}));
jest.mock("../src/core/diagnostics/sentry", () => ({
  sentryAvailable: jest.fn(() => false),
  recordSentryTest: jest.fn(),
  crashForSentryTest: jest.fn(),
}));

test("Diagnostics formats issue and expiry times without inventing opaque token dates", () => {
  const now = 1800000000000;
  const payload = btoa(JSON.stringify({ iat: now / 1000 - 60, exp: now / 1000 + 7200 }));
  const times = tokenTimes(`header.${payload}.signature`, "opaque");
  expect(timeAgo(now, times.access.issuedAt)).toBe("1 minute ago");
  expect(timeAgo(now, times.access.expiresAt)).toBe("in 2 hours");
  expect(times.refresh?.issuedAt).toBeUndefined();
  expect(times.refresh?.expiresAt).toBeUndefined();
  expect(tokenTimes("opaque", undefined, now).access.expiresAt).toBe(now);
  expect(tokenTimes("invalid.%.token").refresh).toBeNull();
});

const reauthenticate = jest.fn<() => void>();

function AdminFlow() {
  const [page, setPage] = React.useState<AdminPage>("admin");
  return <AdminScreen onReauthenticate={reauthenticate} onCalendar={jest.fn<() => void>()} page={page} onNavigate={setPage} />;
}

async function press(name: string) {
  await fireEvent.press(screen.getByRole("button", { name }));
}

test("Diagnostics shows only the latest refresh attempt", async () => {
  resetRefreshStatus();
  await render(<AdminFlow />);
  await press("Diagnostics");
  expect(screen.getByText("Access token issued")).toBeTruthy();
  expect(screen.getByText("Access token expires")).toBeTruthy();
  expect(screen.getByText("Refresh token status")).toBeTruthy();
  expect(screen.getByText("Not issued")).toBeTruthy();
  expect(screen.queryByText("Refresh token issued")).toBeNull();
  await press("Reauthenticate");
  expect(reauthenticate).toHaveBeenCalledTimes(1);
  expect(screen.getByText("SignalR")).toBeTruthy();
  expect(screen.getByText("Disconnected")).toBeTruthy();
  expect(screen.getByText("Waiting")).toBeTruthy();
  await act(async () => recordRefresh("Refreshing"));
  expect(screen.getByText("Refreshing")).toBeTruthy();
  await act(async () => recordRefresh("Refreshed"));
  expect(screen.getAllByText(/seconds? ago/)).toHaveLength(2);
  await act(async () => recordRefresh("Refreshing"));
  expect(screen.getByText("-")).toBeTruthy();
  await act(async () => recordRefresh("Failed"));
  expect(screen.getByText("Failed")).toBeTruthy();
  expect(screen.queryByText("Refreshed")).toBeNull();
  await press("Back to Admin");
  resetRefreshStatus();
});

async function openPlayground(name: string) {
  await render(<AdminFlow />);
  await press("Playgrounds");
  if (name !== "Crashlytics" && name !== "Sentry") {
    await press("Notifications");
  }
  await press(name);
}

test.each(["email", "sms"] as const)("%s playground validates fields and queues trimmed data", async (channel) => {
  jest.mocked(api).mockClear();
  jest.mocked(api).mockImplementation(async (_path, method) => method === "POST" ? { id: "queued-id" } : { provider: "Fake", items: [] });
  await render(<NotificationPlayground channel={channel} />);
  await waitFor(() => expect(screen.getByRole("button", { name: "Queue message" })).toBeEnabled());
  await fireEvent.press(screen.getByRole("button", { name: "Queue message" }));
  expect(screen.getByText("Complete all required fields.")).toBeTruthy();
  if (channel === "email") {
    await fireEvent.changeText(screen.getByLabelText("From"), " from@example.com ");
    await fireEvent.changeText(screen.getByLabelText("Subject"), " Subject ");
  }
  await fireEvent.changeText(screen.getByLabelText(channel === "email" ? "To" : "Phone number"), "invalid");
  await fireEvent.changeText(screen.getByLabelText("Message"), " Message ");
  await fireEvent.press(screen.getByRole("button", { name: "Queue message" }));
  expect(api).not.toHaveBeenCalledWith(`notifications/playgrounds/${channel}`, "POST", expect.anything());
  await fireEvent.changeText(screen.getByLabelText(channel === "email" ? "To" : "Phone number"), channel === "email" ? " to@example.com " : " +15551234567 ");
  await fireEvent.press(screen.getByRole("button", { name: "Queue message" }));
  await waitFor(() => expect(api).toHaveBeenCalledWith(`notifications/playgrounds/${channel}`, "POST", expect.objectContaining({ body: "Message", recipient: channel === "email" ? "to@example.com" : "+15551234567" })));
  expect(screen.getByText("Message queued successfully.")).toBeTruthy();
});

test.each(["Mobile Push", "Web Push", "In-App"])("%s validates fields and saves trimmed content for the current account", async (label) => {
  jest.mocked(api).mockClear();
  const inApp = label === "In-App";
  const action = inApp ? "Create notification" : "Queue message";
  const path = inApp ? "notifications/playgrounds/inapp" : label === "Web Push" ? "notifications/playgrounds/webpush" : "notifications/playground";
  jest.mocked(api).mockImplementation(async (_path, method) => method === "POST" ? { id: "queued-id" } : { provider: "Fake", deviceCount: 0, items: [] });
  await openPlayground(label);
  await waitFor(() => expect(screen.getByRole("button", { name: action })).toBeEnabled());
  await fireEvent.press(screen.getByRole("button", { name: action }));
  expect(screen.getByText("Title and message are required.")).toBeTruthy();
  expect(api).not.toHaveBeenCalledWith(path, "POST", expect.anything());
  await fireEvent.changeText(screen.getByLabelText("Title"), " Update ");
  await fireEvent.changeText(screen.getByLabelText("Message"), " Details ");
  await fireEvent.press(screen.getByRole("button", { name: action }));
  await waitFor(() => expect(api).toHaveBeenCalledWith(path, "POST", {
    title: "Update", body: "Details",
  }));
  expect(screen.getByText(inApp ? "Notification created." : "Message queued successfully.")).toBeTruthy();
});


test("Admin lists playgrounds and back buttons return to their parent", async () => {
  jest.mocked(api).mockClear();
  jest.mocked(api).mockImplementation(async () => ({ provider: "Fake", items: [] }));
  await render(<AdminFlow />);
  expect(screen.queryByText("Web Push")).toBeNull();
  await press("Playgrounds");
  expect(api).not.toHaveBeenCalled();
  expect(screen.queryByText("Web Push")).toBeNull();
  await press("Notifications");
  expect(screen.queryByText("Crashlytics")).toBeNull();
  expect(api).not.toHaveBeenCalled();
  for (const name of ["Web Push", "Mobile Push", "In-App", "Email", "SMS"]) {
    await press(name);
    expect(screen.queryByText("Back to Admin")).toBeNull();
    const action = name === "In-App" ? "Create notification" : "Queue message";
    await waitFor(() => expect(screen.getByRole("button", { name: action })).toBeEnabled());
    await press("Back to Notifications");
    expect(screen.queryByText("Queue message")).toBeNull();
  }
  await press("Back to Playgrounds");
  for (const name of ["Crashlytics", "Sentry"]) {
    await press(name);
    await press("Back to Playgrounds");
  }
  await press("Back to Admin");
  expect(screen.getByRole("button", { name: "Playgrounds" })).toBeTruthy();
  expect(screen.queryByText("Web Push")).toBeNull();
});

test("Crashlytics playground does not offer executable actions without reporting", async () => {
  jest.mocked(api).mockImplementation(async () => ({ provider: "Fake", items: [] }));
  await openPlayground("Crashlytics");
  expect(screen.getByRole("button", { name: "Record non-fatal test report" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Trigger test crash" })).toBeDisabled();
  expect(screen.queryByRole("button", { name: "Queue message" })).toBeNull();
});

test("Crashlytics records a non-fatal test without crashing and requires confirmation for a crash", async () => {
  jest.mocked(crashlyticsAvailable).mockReturnValue(true);
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  try {
    await openPlayground("Crashlytics");
    await fireEvent.press(screen.getByRole("button", { name: "Record non-fatal test report" }));
    expect(recordCrashlyticsTest).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByRole("button", { name: "Trigger test crash" }));
    expect(crashForCrashlyticsTest).not.toHaveBeenCalled();
    const actions = alert.mock.calls[0][2];
    expect(actions?.find(action => action.text === "Cancel")?.style).toBe("cancel");
    actions?.find(action => action.text === "Confirm crash")?.onPress?.();
    expect(crashForCrashlyticsTest).toHaveBeenCalledTimes(1);
  } finally {
    alert.mockRestore();
    jest.mocked(crashlyticsAvailable).mockReturnValue(false);
  }
});

test("Sentry playground does not offer executable actions without reporting", async () => {
  jest.mocked(api).mockImplementation(async () => ({ provider: "Fake", items: [] }));
  await openPlayground("Sentry");
  expect(screen.getByText("Sentry is not enabled for this build.")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Record non-fatal test event" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Trigger test crash" })).toBeDisabled();
  expect(screen.queryByRole("button", { name: "Queue message" })).toBeNull();
});

test("Sentry sends a test event and requires confirmation for a crash", async () => {
  jest.mocked(sentryAvailable).mockReturnValue(true);
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  try {
    await openPlayground("Sentry");
    await fireEvent.press(screen.getByRole("button", { name: "Record non-fatal test event" }));
    expect(recordSentryTest).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Test event recorded locally. Check Sentry for delivery.")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Trigger test crash" }));
    expect(crashForSentryTest).not.toHaveBeenCalled();
    const actions = alert.mock.calls[0][2];
    expect(actions?.find(action => action.text === "Cancel")?.style).toBe("cancel");
    actions?.find(action => action.text === "Confirm crash")?.onPress?.();
    expect(crashForSentryTest).toHaveBeenCalledTimes(1);
  } finally {
    alert.mockRestore();
    jest.mocked(sentryAvailable).mockReturnValue(false);
  }
});
