import { Component, CUSTOM_ELEMENTS_SCHEMA, signal } from "@angular/core";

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

@Component({
  selector: "app-location-playground",
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: "./location-playground.component.html",
})
export class LocationPlaygroundComponent {
  readonly busy = signal(false);
  readonly error = signal("");
  readonly result = signal<Awaited<ReturnType<typeof findPosition>> | undefined>(undefined);

  async locate() {
    this.busy.set(true);
    this.result.set(undefined);
    this.error.set("");
    try {
      this.result.set(await findPosition());
    } catch (reason) {
      this.error.set(reason instanceof Error ? reason.message : "Location unavailable.");
    } finally {
      this.busy.set(false);
    }
  }
}
