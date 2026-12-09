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

export async function crashForCrashlyticsTest() {
  if (import.meta.env.MODE !== "development" || !crashlyticsAvailable()) {
    throw new Error("Test crashes require a Crashlytics-enabled development build.");
  }
  await FirebaseCrashlytics.crash({ message: "Crashlytics playground test crash" });
}
// Never forward response bodies, URLs, tokens, field values, or raw error messages.
export async function recordCrashlyticsError(
  source: "javascript" | "promise" | "react",
  error?: unknown,
) {
  // Cancelled requests are expected and are not failures.
  if (error instanceof Error && error.name === "AbortError") {
    return;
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
  if (crashlyticsAvailable()) {
    void (async () => {
      try {
        await FirebaseCrashlytics.setCustomKey({ key: "framework", value: "Capacitor", type: "string" });
        await FirebaseCrashlytics.setEnabled({ enabled: true });
      } catch {
        // Reporting must never prevent application startup.
      }
    })();
  }
  window.addEventListener("error", (event) => {
    void recordCrashlyticsError("javascript", event.error);
  });
  window.addEventListener("unhandledrejection", (event) => {
    void recordCrashlyticsError("promise", event.reason);
  });
}
