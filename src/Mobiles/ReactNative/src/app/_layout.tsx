import { initializeSentry, wrapWithSentry } from "../core/diagnostics/sentry";
import { Stack } from "expo-router";
import { useEffect } from "react";
import { initializeCrashlytics } from "../core/diagnostics/crashlytics";
initializeSentry();

function Layout() {
  useEffect(() => {
    void initializeCrashlytics().catch(() => {
      console.warn("Crash reporting could not be initialized.");
    });
  }, []);
  return <Stack screenOptions={{ headerShown: false }} />;
}

export default wrapWithSentry(Layout);
