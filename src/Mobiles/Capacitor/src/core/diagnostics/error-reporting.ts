import { recordCrashlyticsError } from "./crashlytics";
import { recordSentryError } from "./sentry";

// React's error boundary hides render errors from the global handlers that both providers
// use for other failures, so forward them to each provider explicitly.
export async function recordUnexpectedError(error: unknown) {
  recordSentryError(error);
  await recordCrashlyticsError("react", error);
}
