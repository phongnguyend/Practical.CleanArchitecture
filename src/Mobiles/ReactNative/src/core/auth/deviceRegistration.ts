import { randomUUID } from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { api } from "../network/api";

export async function registerDevice() {
  const key = "classifiedads.installation";
  const deviceIdentifier = (await SecureStore.getItemAsync(key)) || randomUUID();
  await SecureStore.setItemAsync(key, deviceIdentifier);
  await api("me/devices", "POST", {
    deviceIdentifier,
    applicationName: "React Native",
    deviceType: "Mobile",
    deviceName: "React Native on " + Platform.OS,
    operatingSystem: Platform.OS,
  });
}
