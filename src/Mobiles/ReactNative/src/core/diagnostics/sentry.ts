import Constants from "expo-constants";
import * as Sentry from "@sentry/react-native";
let enabled = false;
export function initializeSentry(): void {
  const config = Constants.expoConfig?.extra?.sentry;
  if (__DEV__ || !config?.SENTRY_ENABLED || !config.SENTRY_DSN || enabled) {
    return;
  }
  Sentry.init({
    dsn: config.SENTRY_DSN,
    environment: config.SENTRY_ENVIRONMENT || "development",
    release: config.SENTRY_RELEASE || undefined,
    sendDefaultPii: false,
    maxBreadcrumbs: 0,
    tracesSampleRate: 0,
    beforeSend(event) {
      delete event.user;
      delete event.request;
      delete event.extra;
      delete event.breadcrumbs;
      delete event.message;
      for (const exception of event.exception?.values ?? []) {
        exception.value = exception.type || "Unexpected error";
      }
      return event;
    },
  });
  enabled = true;
}
export function recordSentryError(error: Error): void {
  if (enabled) {
    Sentry.captureException(error);
  }
}
export function sentryAvailable(): boolean {
  return enabled;
}
export function recordSentryTest(): void {
  if (!enabled) {
    throw new Error("Sentry is not enabled for this build.");
  }
  const error = new Error("Sentry playground test");
  error.name = "SentryPlaygroundTestException";
  Sentry.captureException(error);
}
export function crashForSentryTest(): void {
  if (!enabled) {
    throw new Error("Sentry is not enabled for this build.");
  }
  Sentry.nativeCrash();
}
export const wrapWithSentry = Sentry.wrap;
