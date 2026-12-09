import { afterEach, expect, it, vi } from "vitest";
const recordCrashlytics = vi.hoisted(() => vi.fn());
const recordSentry = vi.hoisted(() => vi.fn());
vi.mock("../../src/core/diagnostics/crashlytics", () => ({ recordCrashlyticsError: recordCrashlytics }));
vi.mock("../../src/core/diagnostics/sentry", () => ({ recordSentryError: recordSentry }));
import { recordUnexpectedError } from "../../src/core/diagnostics/error-reporting";
afterEach(() => vi.clearAllMocks());
it("forwards unexpected React failures to both providers", async () => {
  const error = new Error("render failed");
  await recordUnexpectedError(error);
  expect(recordSentry).toHaveBeenCalledWith(error);
  expect(recordCrashlytics).toHaveBeenCalledWith("react", error);
});
