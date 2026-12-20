import LocationMap from "./LocationMap";
import * as Location from "expo-location";
import { useState } from "react";
import { Linking, Platform, Text } from "react-native";
import { ScreenHeader } from "../../shared/ui/ScreenHeader";
import { Button, useStyles } from "../../shared/ui/ui";

export default function LocationPlaygroundScreen() {
  const s = useStyles();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [point, setPoint] = useState("");

  async function locate() {
    setBusy(true);
    setPoint("");
    setStatus("Finding your location...");
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setStatus("Allow location access in Settings and try again.");
        return;
      }
      if (!(await Location.hasServicesEnabledAsync())) {
        setStatus("Enable location services and try again.");
        return;
      }
      const { coords } = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error("Timeout")), 20000);
        }),
      ]);
      setPoint(coords.latitude.toFixed(6) + "," + coords.longitude.toFixed(6));
      setStatus(coords.accuracy === null ? "" : "Accuracy: " + Math.round(coords.accuracy) + " m");
    } catch {
      setStatus("Location unavailable. Check your device settings and try again.");
    } finally {
      clearTimeout(timer);
      setBusy(false);
    }
  }

  async function openMap() {
    const url = Platform.OS === "ios" ? "https://maps.apple.com/?q=" : "https://www.google.com/maps/search/?api=1&query=";
    try {
      await Linking.openURL(url + encodeURIComponent(point));
    } catch {
      setStatus("No map app or browser available.");
    }
  }

  return (
    <>
      <ScreenHeader title="Location" />
      {!point && <>
        <Text style={s.text}>Show your current position on the map. Location is checked only when you request it.</Text>
        <Button title="Find my location" onPress={locate} disabled={busy} />
      </>}
      {status !== "" && <Text accessibilityLiveRegion="polite" style={s.muted}>{status}</Text>}
      {point !== "" && (
        <>
          <Text selectable style={s.secondaryButtonText}>Latitude     {point.split(",")[0]}{"\n"}Longitude  {point.split(",")[1]}</Text>
          <LocationMap point={point} onLocate={locate} onOpen={openMap} />
          <Text style={s.muted}>Drag to pan or pinch to zoom. The marker stays at your location.</Text>
        </>
      )}
    </>
  );
}
