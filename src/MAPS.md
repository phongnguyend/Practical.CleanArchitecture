# Location playground

Open **Admin > Playgrounds > Location** and choose **Find my location**. Web browsers require localhost or HTTPS. The app requests foreground access and displays the reported coordinates and accuracy. The blue marker represents the last device fix. Dragging pans the map, tapping leaves the marker in place, and **Recenter** returns to the original position and zoom. Choose **Find my location** to request a new fix. Pinch on mobile or scroll the mouse wheel on the web to zoom at the pointer. The plus and minus buttons zoom at the center. Use **Maximize map** beside the zoom controls to fill the window, then **Restore map** or Escape to return without losing your selection. The center readout follows the viewport.

## Optional providers

Edit the app's public `map-providers.json` before building. Each nonempty HTTPS endpoint enables a choice alongside OpenStreetMap. Replace the example URLs below with working endpoints. Leave either string empty to hide that provider.

```json
{
  "googleMapsUrl": "https://maps.example.com/google",
  "azureMapsUrl": "https://maps.example.com/azure"
}
```

| App | File relative to `src` |
| --- | --- |
| Angular | `UIs/angular/src/assets/map-providers.json` |
| ReactJS, BFF ReactJS, Next.js, VueJS | `public/map-providers.json` in each UI project |
| Blazor Server and WebAssembly | `UIs/blazor/ClassifiedAds.Blazor.Modules/wwwroot/map-providers.json` |
| Capacitor | `Mobiles/Capacitor/public/map-providers.json` |
| Kotlin | `Mobiles/Kotlin/app/src/main/assets/map-providers.json` |
| Flutter | `Mobiles/Flutter/assets/map-providers.json` |
| React Native | `Mobiles/ReactNative/map-providers.json` |
| Swift | `Mobiles/Swift/App/map-providers.json` |
| MAUI | `Mobiles/MAUI/App/Resources/Raw/map-providers.json` |

These URLs are public. Keep private keys, signing secrets and Azure subscription keys off the client. In production use an HTTPS image proxy that limits requests, validates the parameters, forwards them to a fixed upstream with server-side credentials and returns the original image with attribution intact. This repository does not provision a proxy. Existing URL query parameters are preserved. The client sends a GET without the Classified Ads bearer token.

| Provider | Upstream | Parameters supplied by the app |
| --- | --- | --- |
| [Google Maps Static API](https://developers.google.com/maps/documentation/maps-static/start) | `https://maps.googleapis.com/maps/api/staticmap` | `center=latitude,longitude`, `zoom`, `size=widthxheight`, `scale=2` |
| [Azure Maps Get Map Static Image](https://learn.microsoft.com/rest/api/maps/render/get-map-static-image?view=rest-maps-2024-04-01) | `https://atlas.microsoft.com/map/static` | `center=longitude,latitude`, `zoom`, `width`, `height`, `tilesetId=microsoft.base.road`, `api-version=2024-04-01` |

Each move or zoom requests a new image and may incur charges. OpenStreetMap requests visible tile indices, which reveal the viewed area. Google and Azure endpoints receive the exact center when selected. **Open in Maps** sends the original position to an external map handler. No location history is written to the Classified Ads API. Devices may cache map data. Follow the [OpenStreetMap tile usage policy](https://operations.osmfoundation.org/policies/tiles/) and arrange suitable hosting for production traffic.

## Verification

Run `npx playwright test location.spec.ts --headed` from `src/e2e/ui/node/playwright` with the usual app and authentication settings. The tests simulate locations and intercept map images. To check live images, use a simulated device position, switch through each configured provider, select a nearby point, zoom, and recenter. Verify landmarks and attribution in each map.

## Android emulator shows a marker on a blank map

The device can obtain a position even if it cannot download tiles. Check the emulator's DNS lookup with `adb shell ping -c 1 tile.openstreetmap.org`. An IP address means lookup succeeded even if the server does not answer ping. If you see `unknown host`, check the network's DNS resolver. Local API port forwarding does not provide Internet DNS.

If your network allows Google Public DNS, close Medium Phone and run the following in PowerShell to use it for this emulator session. This sends emulator DNS queries to Google and leaves the Windows DNS configuration unchanged.

```powershell
$sdk = "$env:LOCALAPPDATA\Android\Sdk"
Start-Process -FilePath "$sdk\emulator\emulator.exe" -ArgumentList '-avd','Medium_Phone','-dns-server','8.8.8.8','-no-snapshot-load'
$adb = "$sdk\platform-tools\adb.exe"
& $adb -e wait-for-device
foreach ($port in 44312, 44367, 8081) {
    & $adb -e reverse "tcp:$port" "tcp:$port"
}
```

After Android finishes starting, retry the map. Start the emulator normally next time to use the default DNS configuration.
