import { expect, it, vi } from "vitest";
const record = vi.hoisted(() => vi.fn());
const setKey = vi.hoisted(() => vi.fn());
const setEnabled = vi.hoisted(() => vi.fn());
const available = vi.hoisted(() => ({ value: false }));
vi.mock("@capacitor/core", () => ({
  Capacitor: {
    isNativePlatform: () => true,
    isPluginAvailable: () => available.value,
  },
}));
vi.mock("@capacitor-firebase/crashlytics", () => ({
  FirebaseCrashlytics: { recordException: record, setCustomKey: setKey, setEnabled },
}));
import { initializeCrashlytics, recordCrashlyticsError } from "../../src/core/diagnostics/crashlytics";
it("does not initialize Firebase when its configuration is missing", async () => {
  await recordCrashlyticsError("javascript");
  expect(record).not.toHaveBeenCalled();
});
it("reports a fixed error category without application data", async () => {
  available.value = true;
  await recordCrashlyticsError("react");
  expect(record).toHaveBeenCalledWith({ message: "Unhandled react failure" });
});

it("preserves bundle positions without leaking exception messages or origins", async () => {
  available.value = true;
  const error = new Error("sensitive user input");
  error.stack =
    "Error: sensitive user input\n at fn (https://localhost/assets/index-abc.js:42:9)\n at https://private.example/customer?id=secret";
  await recordCrashlyticsError("javascript", error);
  expect(record).toHaveBeenLastCalledWith({
    message: "Unhandled javascript failure",
    stacktrace: [{ fileName: "assets/index-abc.js", lineNumber: 42 }],
  });
});

it("ignores cancelled requests", async () => {
  available.value = true;
  record.mockClear();
  const cancellation = new Error("cancelled");
  cancellation.name = "AbortError";
  await recordCrashlyticsError("promise", cancellation);
  expect(record).not.toHaveBeenCalled();
});

it("labels the framework and enables collection only when Firebase is configured", async () => {
  available.value = false;
  initializeCrashlytics();
  expect(setKey).not.toHaveBeenCalled();
  available.value = true;
  initializeCrashlytics();
  await vi.waitFor(() => expect(setEnabled).toHaveBeenCalledWith({ enabled: true }));
  expect(setKey).toHaveBeenCalledWith({ key: "framework", value: "Capacitor", type: "string" });
});
