export function deviceRegistration(applicationName: string) {
  try {
    const key = "classifiedads.installation." + applicationName;
    const deviceIdentifier = localStorage.getItem(key) || crypto.randomUUID();
    localStorage.setItem(key, deviceIdentifier);
    const agent = navigator.userAgent;
    const browser = agent.includes("Edg/") ? "Edge" : agent.includes("Firefox/") ? "Firefox" :
      agent.includes("Chrome/") ? "Chrome" : agent.includes("Safari/") ? "Safari" : "Browser";
    const operatingSystem = agent.includes("Android") ? "Android" : /iPhone|iPad/.test(agent) ? "iOS" :
      agent.includes("Windows") ? "Windows" : agent.includes("Macintosh") ? "macOS" :
      agent.includes("Linux") ? "Linux" : undefined;
    return {
      deviceIdentifier, applicationName, operatingSystem, browser, deviceType: "Browser",
      deviceName: operatingSystem ? browser + " on " + operatingSystem : browser,
    };
  } catch {
    // Storage may be blocked. Avoid creating a new registration on every visit.
    return null;
  }
}
