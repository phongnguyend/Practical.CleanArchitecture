import { expect, jest, test } from "@jest/globals";
import { recordCrashlyticsError } from "../src/core/diagnostics/crashlytics";
import { recordUnexpectedError } from "../src/core/diagnostics/error-reporting";
import { recordSentryError } from "../src/core/diagnostics/sentry";

jest.mock("../src/core/diagnostics/crashlytics", () => ({ recordCrashlyticsError: jest.fn() }));
jest.mock("../src/core/diagnostics/sentry", () => ({ recordSentryError: jest.fn() }));

test("unexpected errors reach both providers without their messages, and cancellations reach neither", () => {
  const error = new TypeError("private response body");
  recordUnexpectedError(error);
  for (const record of [recordSentryError, recordCrashlyticsError]) {
    const reported = jest.mocked(record).mock.calls[0][0] as Error;
    expect(reported.name).toBe("TypeError");
    expect(reported.message).toBe("TypeError");
    expect(reported.stack).not.toContain("private response body");
  }
  const cancellation = new Error("cancelled");
  cancellation.name = "AbortError";
  recordUnexpectedError(cancellation);
  expect(recordSentryError).toHaveBeenCalledTimes(1);
  expect(recordCrashlyticsError).toHaveBeenCalledTimes(1);
});
