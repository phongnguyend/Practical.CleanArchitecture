"use client";

import Script from "next/script";
import { createElement, useState } from "react";

async function findPosition() {
  if (!navigator.geolocation) {
    throw new Error("Location requires a supported browser and a secure connection.");
  }
  const { coords } = await new Promise<GeolocationPosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, error => {
      const message = error.code === 1 ? "Allow location access in your browser and try again."
        : error.code === 3 ? "Location timed out. Try again." : "Location unavailable. Check your device settings and try again.";
      reject(new Error(message));
    }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
  });
  const point = coords.latitude.toFixed(6) + "," + coords.longitude.toFixed(6);
  return {
    point,
    accuracy: Math.round(coords.accuracy),
    url: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(point),
  };
}

export default function LocationPlayground() {
  const [result, setResult] = useState<Awaited<ReturnType<typeof findPosition>>>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function locate() {
    setBusy(true);
    setError("");
    setResult(undefined);
    try {
      setResult(await findPosition());
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Location unavailable.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <Script src="/location-map.js" type="module" />
      <h1>Location</h1>
      <div className="location-request">
        <p>Show your current position. Your browser may ask for location access.</p>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={locate}>
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg> {busy ? "Finding your location..." : "Find my location"}
        </button>
      </div>
      {error && <p role="alert" className="text-danger mt-3">{error}</p>}
      {result && (
        <div className="location-result">
          <p role="status">Coordinates: {result.point} - Accuracy: {result.accuracy} m</p>
          <p className="small text-body-secondary">Drag to pan and scroll to zoom. The blue marker stays at your location.</p>
          {createElement("location-map", { point: result.point })}
          <a className="btn btn-secondary" href={result.url} target="_blank" rel="noopener noreferrer">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m2 6 6-3 8 3 6-3v15l-6 3-8-3-6 3zM8 3v15M16 6v15"/></svg> Open in Maps
          </a>
        </div>
      )}
    </section>
  );
}
