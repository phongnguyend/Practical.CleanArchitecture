// Loaded locally so that each UI can be deployed independently.
class LocationMap extends HTMLElement {
  static observedAttributes = ["point"];

  connectedCallback() {
    if (this.picker) {
      this.observer.observe(this.viewport);
      return;
    }
    this.innerHTML = `
      <div data-map-panel>
        <div data-map-stage>
          <div role="region" tabindex="0" aria-label="Location map" style="position:relative;overflow:hidden;background:#e5eaf0;border-radius:12px;height:100%;touch-action:none;cursor:grab;user-select:none"></div>
          <select aria-label="Map provider" class="form-select"></select>
          <button type="button" data-expand aria-label="Maximize map" title="Maximize map">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M9 3H3v6M15 3h6v6M3 15v6h6M21 15v6h-6"/>
              </svg>
            </button>
          <div data-map-tools>
            <button type="button" data-in aria-label="Zoom in" title="Zoom in">+</button>
            <button type="button" data-out aria-label="Zoom out" title="Zoom out">&minus;</button>
            <button type="button" data-center aria-label="Recenter" title="Recenter">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3"/></svg>
            </button>
          </div>
          <div data-map-actions>
            <span data-zoom aria-live="polite" aria-atomic="true"></span>
            <div>
              <button type="button" data-locate aria-label="Find my location" title="Find my location">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
              </button>
              <a data-open target="_blank" rel="noopener noreferrer">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3h7v7M21 3 11 13M10 5H4v15h15v-6"/></svg>Open in Maps
              </a>
            </div>
          </div>
        </div>
        <div class="my-2 d-flex justify-content-between flex-wrap gap-1">
          <output></output>
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">&copy; OpenStreetMap contributors</a>
        </div>
        <div role="alert" class="alert alert-warning" hidden>
          <span></span>
          <button type="button" class="btn btn-outline-secondary ms-2">Retry map</button>
        </div>
      </div>
      <dialog aria-label="Maximized map" style="box-sizing:border-box;position:fixed;inset:0;margin:0;border:0;border-radius:0;width:100%;height:100%;max-width:none;max-height:none;padding:0 max(12px,env(safe-area-inset-right)) env(safe-area-inset-bottom) max(12px,env(safe-area-inset-left));padding-top:env(safe-area-inset-top);background:var(--bs-body-bg,Canvas);color:inherit;overscroll-behavior:contain"></dialog>`;
    this.panel = this.querySelector("[data-map-panel]");
    this.dialog = this.querySelector("dialog");
    this.expand = this.querySelector("[data-expand]");
    this.expand.onclick = () => {
      if (this.dialog.open) {
        this.dialog.close();
      } else {
        this.dialog.append(this.panel);
        this.dialog.showModal();
        this.setExpanded(true);
      }
    };
    this.dialog.onclose = () => {
      this.prepend(this.panel);
      this.setExpanded(false);
    };
    this.picker = this.querySelector("select");
    this.viewport = this.querySelector("[role=region]");
    this.error = this.querySelector("[role=alert]");
    this.zoomLabel = this.querySelector("[data-zoom]");
    this.stage = this.querySelector("[data-map-stage]");
    this.zoomIn = this.querySelector("[data-in]");
    this.zoomOut = this.querySelector("[data-out]");
    this.querySelector("[data-locate]").onclick = () => {
      if (this.dialog.open) {
        this.dialog.close();
      }
      this.dispatchEvent(new Event("locate"));
    };
    this.error.querySelector("button").onclick = () => this.draw();
    this.picker.add(new Option("OpenStreetMap", ""));
    this.picker.hidden = true;
    this.picker.onchange = () => this.draw();
    this.zoomOut.onclick = () => this.zoomBy(-1);
    this.querySelector("[data-center]").onclick = () => this.reset();
    this.zoomIn.onclick = () => this.zoomBy(1);
    let wheelDelta = 0;
    let lastWheel = 0;
    this.viewport.addEventListener("wheel", event => {
      if (event.ctrlKey || event.metaKey || !event.deltaY) {
        return;
      }
      event.preventDefault();
      if (this.start) {
        return;
      }
      // Accumulate small trackpad gestures, with at most one step per wheel event.
      if (event.timeStamp - lastWheel > 200 || wheelDelta * event.deltaY < 0) {
        wheelDelta = 0;
      }
      lastWheel = event.timeStamp;
      wheelDelta += event.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? event.deltaY : Math.sign(event.deltaY) * 50;
      if (Math.abs(wheelDelta) >= 50) {
        const bounds = this.viewport.getBoundingClientRect();
        this.zoomBy(-Math.sign(wheelDelta),
          event.clientX - bounds.left - bounds.width / 2,
          event.clientY - bounds.top - bounds.height / 2);
        wheelDelta = 0;
      }
    }, { passive: false });
    const touches = new Map();
    let pinch;
    const span = (a, b) => Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY));
    const endPinch = (event, cancelled) => {
      touches.delete(event.pointerId);
      if (!pinch) {
        return false;
      }
      const { scale, x, y } = pinch;
      pinch = null;
      this.viewport.style.cursor = "grab";
      const previous = this.zoom;
      if (!cancelled) {
        this.zoomBy(Math.round(Math.log2(scale)), x, y);
      }
      if (this.zoom === previous) {
        this.draw();
      }
      return true;
    };
    this.viewport.onpointerdown = event => {
      if (event.pointerType === "touch") {
        this.viewport.setPointerCapture(event.pointerId);
        touches.set(event.pointerId, event);
        if (touches.size === 2) {
          this.start = null;
          const [a, b] = touches.values();
          const bounds = this.viewport.getBoundingClientRect();
          pinch = {
            x: (a.clientX + b.clientX - bounds.width) / 2 - bounds.left,
            y: (a.clientY + b.clientY - bounds.height) / 2 - bounds.top,
            distance: span(a, b),
            scale: 1,
          };
          for (const layer of this.viewport.children) {
            layer.style.translate = "";
          }
          return;
        }
      }
      if (!event.isPrimary || event.button !== 0) {
        return;
      }
      this.viewport.setPointerCapture(event.pointerId);
      this.viewport.style.cursor = "grabbing";
      this.start = event;
    };
    this.viewport.onpointermove = event => {
      if (pinch && touches.has(event.pointerId)) {
        touches.set(event.pointerId, event);
        const [a, b] = touches.values();
        pinch.scale = Math.max(0.25, Math.min(4, span(a, b) / pinch.distance));
        for (const layer of this.viewport.children) {
          const dx = this.viewport.clientWidth / 2 + pinch.x - layer.offsetLeft - layer.offsetWidth / 2;
          const dy = this.viewport.clientHeight / 2 + pinch.y - layer.offsetTop - layer.offsetHeight / 2;
          layer.style.translate = (dx * (1 - pinch.scale)) + "px " + (dy * (1 - pinch.scale)) + "px";
          layer.style.scale = String(pinch.scale);
        }
        return;
      }
      if (this.start?.pointerId !== event.pointerId) {
        return;
      }
      const dx = event.clientX - this.start.clientX;
      const dy = event.clientY - this.start.clientY;
      for (const layer of this.viewport.children) {
        layer.style.translate = dx + "px " + dy + "px";
      }
    };
    this.viewport.onpointercancel = event => {
      if (endPinch(event, true)) {
        return;
      }
      if (this.start?.pointerId === event.pointerId) {
        this.start = null;
        this.viewport.style.cursor = "grab";
        this.draw();
      }
    };
    this.viewport.onpointerup = event => {
      if (endPinch(event, false)) {
        return;
      }
      const start = this.start;
      if (!start || start.pointerId !== event.pointerId) {
        return;
      }
      this.start = null;
      this.viewport.style.cursor = "grab";
      const dx = start.clientX - event.clientX;
      const dy = start.clientY - event.clientY;
      const scale = 256 * 2 ** this.zoom;
      if (Math.hypot(dx, dy) < 5) {
        for (const layer of this.viewport.children) {
          layer.style.translate = "";
        }
        return;
      }
      this.x = (this.x + dx / scale + 1) % 1;
      this.y = Math.max(0, Math.min(1, this.y + dy / scale));
      this.draw();
    };
    this.observer = new ResizeObserver(() => this.draw());
    this.observer.observe(this.viewport);
    this.reset();
    fetch(new URL("map-providers.json", import.meta.url)).then(response => response.json()).then(config => {
      for (const [name, url] of [["Google Maps", config.googleMapsUrl], ["Azure Maps", config.azureMapsUrl]]) {
        if (typeof url === "string" && url.startsWith("https://") && URL.canParse(url)) {
          this.picker.add(new Option(name, url));
          this.picker.hidden = false;
        }
      }
    }).catch(() => {
      // OpenStreetMap works without optional configuration.
    });
  }

  setExpanded(expanded) {
    const title = expanded ? "Restore map" : "Maximize map";
    this.expand.title = title;
    this.expand.setAttribute("aria-label", title);
    this.expand.querySelector("path").setAttribute("d", expanded
      ? "M3 9h6V3M15 3v6h6M3 15h6v6M21 15h-6v6"
      : "M9 3H3v6M15 3h6v6M3 15v6h6M21 15v6h-6");
    this.panel.style.cssText = expanded ? "display:flex;flex-direction:column;height:100%" : "";
    this.stage.style.flex = expanded ? "1 0 242px" : "";
    this.expand.focus({ preventScroll: true });
    this.draw();
  }

  disconnectedCallback() {
    this.dialog?.close();
    this.observer?.disconnect();
  }

  attributeChangedCallback() {
    if (this.picker) {
      this.reset();
    }
  }

  reset() {
    this.zoom = 15;
    const point = this.getAttribute("point");
    this.hidden = !point;
    if (point) {
      const maps = this.hasAttribute("apple-maps") ? "https://maps.apple.com/?q=" : "https://www.google.com/maps/search/?api=1&query=";
      this.querySelector("[data-open]").href = maps + encodeURIComponent(point);
      const [lat, lon] = point.split(",").map(Number);
      this.x = (lon + 180) / 360;
      this.y = (1 - Math.asinh(Math.tan(Math.max(-85.051128, Math.min(85.051128, lat)) * Math.PI / 180)) / Math.PI) / 2;
      this.devicePosition = { x: this.x, y: this.y };
      this.draw();
    } else {
      this.viewport.replaceChildren();
      this.querySelector("output").textContent = "";
    }
  }

  zoomBy(delta, offsetX = 0, offsetY = 0) {
    const next = Math.max(3, Math.min(19, this.zoom + delta));
    if (next === this.zoom) {
      return;
    }
    // Keep the same geographic point under the cursor at the new scale.
    const shift = 1 / (256 * 2 ** this.zoom) - 1 / (256 * 2 ** next);
    this.x = (this.x + offsetX * shift + 1) % 1;
    this.y = Math.max(0, Math.min(1, this.y + offsetY * shift));
    this.zoom = next;
    this.draw();
  }

  draw() {
    this.stage.style.maxWidth = this.picker.value && !this.dialog.open ? "640px" : "none";
    const width = this.viewport.clientWidth;
    const height = this.viewport.clientHeight;
    if (this.hidden || !width || !height) {
      return;
    }
    const zoomText = "Zoom " + this.zoom;
    if (this.zoomLabel.textContent !== zoomText) {
      this.zoomLabel.textContent = zoomText;
    }
    this.zoomOut.disabled = this.zoom <= 3;
    this.zoomIn.disabled = this.zoom >= 19;
    this.viewport.replaceChildren();
    this.error.hidden = true;
    this.error.querySelector("span").textContent = this.picker.value
      ? "Map unavailable. Check the provider configuration or switch maps."
      : "Could not load tiles from tile.openstreetmap.org. Check your network or DNS settings.";
    const lon = (this.x * 360 - 180).toFixed(6);
    const lat = (Math.atan(Math.sinh(Math.PI * (1 - 2 * this.y))) * 180 / Math.PI).toFixed(6);
    this.querySelector("output").textContent = "Center: " + lat + ", " + lon;
    const endpoint = this.picker.value;
    this.querySelector("a:not([data-open])").hidden = !!endpoint;
    const image = (url, left, top, w, h) => {
      const img = new Image();
      img.alt = "";
      img.draggable = false;
      img.style.cssText = "position:absolute;visibility:hidden;max-width:none;pointer-events:none;left:" + left + "px;top:" + top + "px;width:" + w + "px;height:" + h + "px";
      img.onload = () => {
        img.style.visibility = "visible";
      };
      img.onerror = () => {
        if (img.isConnected) {
          img.remove();
          this.error.hidden = false;
        }
      };
      this.viewport.append(img);
      img.src = url;
    };
    if (!endpoint) {
      const count = 2 ** this.zoom;
      const left = Math.round(this.x * count * 256 - width / 2);
      const top = Math.round(this.y * count * 256 - height / 2);
      for (let x = Math.floor(left / 256); x * 256 < left + width; x++) {
        for (let y = Math.max(0, Math.floor(top / 256)); y < count && y * 256 < top + height; y++) {
          image("https://tile.openstreetmap.org/" + this.zoom + "/" + ((x + count) % count) + "/" + y + ".png", x * 256 - left, y * 256 - top, 256, 256);
        }
      }
    } else {
      const url = new URL(endpoint);
      const google = this.picker.selectedOptions[0].text === "Google Maps";
      // Each level halves the requested dimensions while preserving the visible area.
      const limit = google ? 640 : 1500;
      const levels = Math.max(0, Math.ceil(Math.log2(Math.max(width, height) / limit)));
      const w = Math.ceil(width / 2 ** levels);
      const h = Math.ceil(height / 2 ** levels);
      const params = google
        ? { center: lat + "," + lon, zoom: this.zoom - levels, size: w + "x" + h, scale: 2 }
        : { center: lon + "," + lat, zoom: this.zoom - 1 - levels, width: w, height: h, tilesetId: "microsoft.base.road", "api-version": "2024-04-01" };
      for (const [key, value] of Object.entries(params)) {
        url.searchParams.set(key, value);
      }
      image(url.href, 0, 0, width, height);
    }
    const pin = document.createElement("span");
    pin.style.cssText = "position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:19px;height:19px;background:#245be0;border:3px solid white;border-radius:50%;box-shadow:0 0 0 9px #245be033,0 2px 6px #0005;pointer-events:none";
    pin.dataset.marker = "";
    pin.setAttribute("role", "img");
    pin.setAttribute("aria-label", "Current location");
    this.viewport.append(pin);
    // Use the nearest copy of the marker when panning across the date line.
    const world = 256 * 2 ** this.zoom;
    const offset = this.devicePosition.x - this.x;
    pin.style.left = width / 2 + (offset - Math.round(offset)) * world + "px";
    pin.style.top = height / 2 + (this.devicePosition.y - this.y) * world + "px";
  }
}

if (!customElements.get("location-map")) {
  customElements.define("location-map", LocationMap);
}
