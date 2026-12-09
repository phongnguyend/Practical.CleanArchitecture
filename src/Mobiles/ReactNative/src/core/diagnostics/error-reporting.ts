import { recordCrashlyticsError } from "./crashlytics";
import { recordSentryError } from "./sentry";

// Unexpected caught failures only; omit response bodies, tokens, and user input.
export function recordUnexpectedError(error: unknown): void {
  if (!(error instanceof Error) || error.name === "AbortError") {
    return;
  }
  const safeError = new Error(error.name);
  safeError.name = error.name;
  // Preserve frames without copying the original message at the top of the stack.
  safeError.stack = [error.name, ...(error.stack?.split("\n").slice(1) || [])].join("\n");
  recordSentryError(safeError);
  recordCrashlyticsError(safeError);
}
