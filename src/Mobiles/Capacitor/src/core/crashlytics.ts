import { reportSentryFailure } from "./sentry";
import { Capacitor } from "@capacitor/core";
import { FirebaseCrashlytics } from "@capacitor-firebase/crashlytics";

export function crashlyticsAvailable() {
  return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("FirebaseCrashlytics");
}

export async function recordCrashlyticsTest() {
  if (!crashlyticsAvailable()) {
    throw new Error("Crashlytics is not enabled for this build.");
  }
  await FirebaseCrashlytics.recordException({ message: "Crashlytics playground test" });
}

export async function crashForTest() {
  if (import.meta.env.MODE !== "development" || !crashlyticsAvailable()) {
    throw new Error("Test crashes require a Crashlytics-enabled development build.");
  }
  await FirebaseCrashlytics.crash({ message: "Crashlytics playground test crash" });
}
// Never forward response bodies, URLs, tokens, field values, or raw error messages.
export async function reportFailure(
  source: "javascript" | "promise" | "react",
  error?: unknown,
) {
  // Window errors are captured automatically by Sentry; only forward caught React failures.
  if (source === "react") {
    reportSentryFailure(error);
  }
  if (
    !Capacitor.isNativePlatform() ||
    !Capacitor.isPluginAvailable("FirebaseCrashlytics")
  ) {
    return;
  }
  try {
    await FirebaseCrashlytics.recordException({
      message: `Unhandled ${source} failure`,
      ...(error instanceof Error
        ? {
            stacktrace: (error.stack ?? "")
              .split("\n")
              .slice(1)
              .flatMap((line) => {
                // Only bundled asset basenames and line numbers; no messages or URL queries.
                const match = line.match(
                  /\/(assets\/[A-Za-z0-9_-]+\.js):(\d+):\d+/,
                );
                return match
                  ? [{ fileName: match[1], lineNumber: Number(match[2]) }]
                  : [];
              }),
          }
        : {}),
    });
  } catch {
    // Reporting must never prevent application startup or recovery.
  }
}
export function initializeCrashlytics() {
  window.addEventListener("error", (event) => {
    void reportFailure("javascript", event.error);
  });
  window.addEventListener("unhandledrejection", (event) => {
    void reportFailure("promise", event.reason);
  });
}
