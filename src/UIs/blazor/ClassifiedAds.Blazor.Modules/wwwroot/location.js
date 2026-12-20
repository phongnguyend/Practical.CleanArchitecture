import "./location-map.js";

async function findPosition() {
  if (!navigator.geolocation) {
    throw new Error("Location requires a supported browser and a secure connection.");
  }
  const { coords } = await new Promise((resolve, reject) => {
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

// Keep coordinates on the client, including in Blazor Server.
export function mountLocation(root) {
  const button = root.querySelector("button");
  const error = root.querySelector("[role=alert]");
  const status = root.querySelector("[role=status]");
  const link = root.querySelector("a.btn");
  const map = root.querySelector("location-map");
  const label = button.querySelector("span");
  button.disabled = false;
  button.onclick = async () => {
    button.disabled = true;
    label.textContent = "Finding your location...";
    status.parentElement.hidden = true;
    map.removeAttribute("point");
    link.removeAttribute("href");
    error.hidden = true;
    try {
      const { point, accuracy, url } = await findPosition();
      status.textContent = "Coordinates: " + point + " - Accuracy: " + accuracy + " m";
      map.setAttribute("point", point);
      link.href = url;
      status.parentElement.hidden = false;
    } catch (reason) {
      error.textContent = reason.message;
      error.hidden = false;
    } finally {
      label.textContent = "Find my location";
      button.disabled = false;
    }
  };
}
