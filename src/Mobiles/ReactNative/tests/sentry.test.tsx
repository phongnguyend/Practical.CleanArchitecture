import { expect, jest, test } from "@jest/globals";
import Constants from "expo-constants";
import * as Sentry from "@sentry/react-native";
import { initializeSentry, recordSentryError } from "../src/core/diagnostics/sentry";
jest.mock("expo-constants", () => ({ __esModule: true, default: { expoConfig: { extra: { sentry: {} } } } }));
jest.mock("@sentry/react-native", () => ({ init: jest.fn(), captureException: jest.fn(), wrap: jest.fn() }));
test("Sentry is opt-in, starts in any build type, and scrubs event values", () => {
  initializeSentry();
  expect(Sentry.init).not.toHaveBeenCalled();
  Constants.expoConfig!.extra!.sentry = { SENTRY_ENABLED: true, SENTRY_DSN: "https://public@example.com/123" };
  initializeSentry();
  const options = jest.mocked(Sentry.init).mock.calls[0][0]!;
  const event = options.beforeSend!({ type: undefined, user: { email: "private" }, message: "private", request: { data: "secret" }, exception: { values: [{ type: "TypeError", value: "secret" }] } }, {});
  expect(JSON.stringify(event)).not.toMatch(/private|secret/);
  recordSentryError(new Error("handled"));
  expect(Sentry.captureException).toHaveBeenCalledTimes(1);
});
