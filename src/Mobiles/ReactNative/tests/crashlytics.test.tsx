jest.mock("@sentry/react-native", () => ({ init: jest.fn(), captureException: jest.fn(), wrap: jest.fn() }));
import { expect, jest, test } from "@jest/globals";
import Constants from "expo-constants";
import { crashForCrashlyticsTest, initializeCrashlytics, recordCrashlyticsTest } from "../src/core/diagnostics/crashlytics";
import { recordUnexpectedError } from "../src/core/diagnostics/error-reporting";
import { crash, recordError, setCrashlyticsCollectionEnabled } from "@react-native-firebase/crashlytics";

jest.mock("expo-constants", () => ({ __esModule: true, default: {
  expoConfig: { extra: { crashlytics: { android: false } } },
} }));
jest.mock("react-native", () => ({ Platform: { OS: "android" } }));
jest.mock("@react-native-firebase/crashlytics", () => ({
  getCrashlytics: jest.fn(() => "instance"),
  setAttribute: jest.fn<() => Promise<void>>().mockResolvedValue(undefined),
  setCrashlyticsCollectionEnabled: jest.fn<() => Promise<void>>().mockResolvedValue(undefined),
  recordError: jest.fn(),
  crash: jest.fn(),
}));

test("unconfigured builds do not enable reporting; reports omit messages in any build type", async () => {
  await initializeCrashlytics();
  expect(setCrashlyticsCollectionEnabled).not.toHaveBeenCalled();
  expect(() => crashForCrashlyticsTest()).toThrow("not enabled");
  Constants.expoConfig!.extra!.crashlytics.android = true;
  await initializeCrashlytics();
  expect(setCrashlyticsCollectionEnabled).toHaveBeenCalledWith(expect.anything(), true);
  const error = new TypeError("private response body");
  error.stack = "TypeError: private response body\n    at example (screen.ts:10:2)";
  recordUnexpectedError(error);
  const reported = jest.mocked(recordError).mock.calls[0][1];
  expect(reported.message).toBe("TypeError");
  expect(reported.stack).toContain("screen.ts:10:2");
  expect(reported.stack).not.toContain("private response body");
  const cancellation = new Error("cancelled");
  cancellation.name = "AbortError";
  recordUnexpectedError(cancellation);
  expect(recordError).toHaveBeenCalledTimes(1);
  recordCrashlyticsTest();
  expect(jest.mocked(recordError).mock.calls[1][1].message).toBe("Crashlytics playground test");
  crashForCrashlyticsTest();
  expect(crash).toHaveBeenCalledTimes(1);
});
