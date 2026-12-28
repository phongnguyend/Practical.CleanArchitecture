import { Capacitor } from "@capacitor/core";

export function deviceRegistration(applicationName: string) {
  try {
    const key = "classifiedads.installation." + applicationName;
    const deviceIdentifier = localStorage.getItem(key) || crypto.randomUUID();
    localStorage.setItem(key, deviceIdentifier);
    const operatingSystem = Capacitor.getPlatform();
    return {
      deviceIdentifier, applicationName, operatingSystem, deviceType: "Mobile",
      deviceName: "Capacitor on " + operatingSystem,
    };
  } catch {
    // Storage may be blocked. Avoid creating a new registration on every visit.
    return null;
  }
}
