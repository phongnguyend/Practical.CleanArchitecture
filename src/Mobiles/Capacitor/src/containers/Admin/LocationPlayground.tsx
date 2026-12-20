import { Capacitor } from "@capacitor/core";
import { Geolocation } from "@capacitor/geolocation";
import { createElement, useState } from "react";
import ActionIcon from "../../components/ActionIcon/ActionIcon";
import ScreenHeader from "../../components/PageHeader/ScreenHeader";

export default function LocationPlayground() {
  const [busy, setBusy] = useState(false);
  const [point, setPoint] = useState("");
  const [status, setStatus] = useState("");

  async function locate() {
    setBusy(true);
    setPoint("");
    setStatus("Finding your location...");
    try {
      if (Capacitor.isNativePlatform()) {
        const permission = await Geolocation.requestPermissions({ permissions: ["location"] });
        if (permission.location !== "granted" && permission.coarseLocation !== "granted") {
          setStatus("Allow location access in Settings and try again.");
          return;
        }
      }
      const { coords } = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
      setPoint(coords.latitude.toFixed(6) + "," + coords.longitude.toFixed(6));
      setStatus("Accuracy: " + Math.round(coords.accuracy) + " m");
    } catch {
      setStatus("Location unavailable. Check permissions and location services and try again.");
    } finally {
      setBusy(false);
    }
  }

  const map = Capacitor.getPlatform() === "ios" ? "https://maps.apple.com/?q=" : "https://www.google.com/maps/search/?api=1&query=";
  return (
    <>
      <ScreenHeader title="Location" />
      <p className="mb-0">Show your current position on the map. Location is checked only when you request it.</p>
      <button className="btn btn-primary" disabled={busy} onClick={locate}>
        <ActionIcon action="location" /> Find my location
      </button>
      {status && <p role="status" className="mb-0">{status}</p>}
      {point && (
        <>
          <p className="mb-0 fw-semibold">Latitude {point.split(",")[0]}<br />Longitude {point.split(",")[1]}</p>
          {createElement("location-map", { point })}
          <p className="small mb-0">Drag to pan or pinch to zoom. The marker stays at your location.</p>
          <a className="btn btn-secondary" href={map + encodeURIComponent(point)} target="_blank" rel="noopener noreferrer">
            <ActionIcon action="location" /> Open in Maps
          </a>
        </>
      )}
    </>
  );
}
