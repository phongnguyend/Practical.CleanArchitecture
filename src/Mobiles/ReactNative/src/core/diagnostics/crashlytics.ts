import Constants from "expo-constants";
import { Platform } from "react-native";

let client: typeof import("@react-native-firebase/crashlytics") | undefined;

export async function initializeCrashlytics(): Promise<void> {
  const configured = Constants.expoConfig?.extra?.crashlytics?.[Platform.OS] === true;
  if (!configured || (__DEV__ && Constants.expoConfig?.extra?.crashlyticsPlayground !== true) || Platform.OS === "web") {
    return;
  }

  // Load only after the guard: unconfigured builds have no Firebase native module.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const sdk: typeof import("@react-native-firebase/crashlytics") = require("@react-native-firebase/crashlytics");
  const instance = sdk.getCrashlytics();
  await sdk.setAttribute(instance, "framework", "ReactNative");
  await sdk.setCrashlyticsCollectionEnabled(instance, true);
  client = sdk;
}

export function crashlyticsAvailable(): boolean {
  return client !== undefined;
}

export function recordCrashlyticsTest(): void {
  if (!client) {
    throw new Error("Crashlytics is not enabled for this build.");
  }
  client.recordError(client.getCrashlytics(), new Error("Crashlytics playground test"));
}

export function crashForCrashlyticsTest(): void {
  if (!__DEV__ || !client) {
    throw new Error("Test crashes require a Crashlytics-enabled debug build.");
  }
  client.crash(client.getCrashlytics());
}

// Never forward response bodies, tokens, or user input; keep only the error type and stack frames.
export function recordCrashlyticsError(error: Error): void {
  if (client) {
    client.recordError(client.getCrashlytics(), error);
  }
}
