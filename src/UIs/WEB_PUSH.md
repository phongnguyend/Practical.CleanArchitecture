# Browser push notifications

Angular, React, BFF React, Vue, Next.js, Blazor Server and Blazor WebAssembly manage this browser's subscription on the **Notifications** page. Use **Admin → Playgrounds → Notifications → Web Push** to queue a test message for the authenticated user's subscriptions. Recipient identity is taken from authentication, never from a form field.

Web Push is separate from SignalR and native mobile push (`Notification:MobilePush`). It uses the existing notification database, alongside email and SMS. No separate DbContext is introduced.

## Configuration

Monolith and the Notification microservice use `Notification:WebPush`. ModularMonolith uses `Modules:Notification:WebPush`.

```json
"WebPush": {
  "Provider": "Fake",
  "Vapid": {
    "Subject": "",
    "PublicKey": "",
    "PrivateKey": ""
  }
}
```

`Fake` is the default: playground messages are saved, delivery is simulated, and browser registration is disabled. To enable real delivery:

1. Generate a stable VAPID key pair with `npx web-push generate-vapid-keys`.
2. Set `Subject` to your contact URI, for example `mailto:admin@example.com`, and set `PublicKey` to the generated public key.
3. Supply `PrivateKey` through .NET user secrets or your deployment secret store. Do not commit it. The environment-variable key is `Notification__WebPush__Vapid__PrivateKey` (prefix `Modules__` for ModularMonolith).
4. Set `Provider` to `Vapid` and restart the API. Use the same keys on every instance in an environment.

The VAPID sender uses an injected `HttpClient` and built-in .NET cryptography only: P-256 ECDH, HKDF-SHA256, AES-128-GCM, and ES256 VAPID signing. There is no Web Push NuGet dependency. The protocol tests verify encryption against the published RFC 8291 vector and verify JWT signatures independently. HTTP redirects are disabled. Subscription endpoints must be HTTPS on the supported Google, Mozilla, Microsoft or Apple push-service hosts; arbitrary outbound destinations are rejected.

Registration uses `POST /api/notifications/webpush/subscriptions` and returns `{ id }`. The database generates the ID; browsers save it for unsubscribe requests. Retrying the same endpoint returns the existing ID for the authenticated owner. An endpoint registered to another account is rejected.

## Browser setup and testing

Serve each UI over HTTPS (localhost is permitted for browser development). Each origin has its own subscription; all origins can share the backend's VAPID pair. The public `/web-push/sw.js` worker uses its own `/web-push/` scope and does not add offline caching or take over the app's main service worker. On iOS/iPadOS, add the web app to the Home Screen first.

Open **Notifications → Browser notifications**, click **Enable notifications**, and grant browser permission. Permission is only requested from that action. In **Admin → Playgrounds → Notifications → Web Push**, queue a title and message, then background the app to verify a system notification. Clicking it always opens the Notifications page. Denied permissions must be changed in browser settings.

The inbox reads `NotificationMessages`, independently of `WebPushMessages` and `PushMessages`. These tables have no foreign key between them. Push services create delivery records only; the push playgrounds explicitly create both a delivery record and an inbox message in one transaction. Other callers can create either or both. IDs are database-generated independently. `Section` is no longer part of the push contract.

Use **Admin > Playgrounds > Notifications > In-App** to create a notification for the signed-in account without sending a push or a SignalR message. `POST /api/notifications/playgrounds/inapp` accepts a title (1-100 characters) and body (1-500 characters) and returns the saved inbox record ID. `GET` on the same route lists the 20 most recent inbox messages for that account with their read status.

The header bell shows unread inbox messages. `GET /api/notifications/inbox?page=1` returns `items`, `total`, and `unreadCount`; `GET /api/notifications/unread-count` supplies the badge. Each item includes `messageType` (default `General`) and optional `jsonPayload` for type-specific actions when a message is opened. `PUT /api/notifications/inbox/{id}/read` marks an owned inbox message read without changing push delivery records. Push clicks do not mark an unrelated inbox message read. The badge refreshes every 30 seconds and after inbox read actions.

If a count request is running, the timer skips that tick. An explicit refresh cancels the previous request immediately. Only the latest response can update the badge. A failed request leaves the last known count visible.

On the Notifications page, click **Disable notifications** to revoke the browser subscription and remove its server registration. Logout also revokes the browser subscription and clears displayed notifications; any remaining database registration is removed on a subsequent 404/410 delivery response. Expired browser permissions or cleared browser storage require opting in again. No session token or VAPID private key is stored in the service worker.

Automated checks (no real push delivery):

```powershell
dotnet test src/Monolith/ClassifiedAds.UnitTests --filter FullyQualifiedName~WebPush
node --test src/e2e/ui/node/playwright/tests/web-push-browser.test.cjs

# Run from src/e2e/ui/node/playwright with API/Identity and the chosen UI running:
npx playwright test tests/web-push.spec.ts tests/playground-tabs.spec.ts --headed

# API checks also exist in src/e2e/api/node/tests/web-push.spec.ts and
# src/e2e/api/dotnet/ClassifiedAds.ApiIntegrationTests/WebAPI/WebPushTests.cs.
```

Real push delivery needs VAPID credentials, a granted browser subscription, and outbound access to the browser's push service. Automated worker/browser tests simulate those services; they do not claim real FCM, Mozilla, WNS or Apple delivery.

### Tracking notification opens

Push payloads include a `deliveryId`. Tapping a web notification opens `/notifications/open/{deliveryId}`; mobile apps use their notification-tap handler. After authentication, clients send one idempotent `PUT` request to `api/notifications/webpush/deliveries/{deliveryId}/opened` (web) or `api/notifications/mobilepush/deliveries/{deliveryId}/opened` (mobile). The route/handler then redirects to Notifications, including when tracking fails. There is no persistent acknowledgement queue or background retry. Receiving or dismissing a popup does not acknowledge it, and offline clicks may go unrecorded.

`PushDeliveries.OpenedAt` and `WebPushDeliveries.OpenedAt` record the first acknowledgement per device/subscription. The server checks ownership; another user's delivery returns 404. `NotificationMessages.ReadAt` stays independent and changes only when the inbox message is marked read. Push message tables no longer have `ReadAt`. Playground queue responses expose the number of opened deliveries as `opened`.

Generate/apply the `TrackPushDeliveryOpens` migration for the active backend, then restart both the API and background service. The migration moves legacy push read timestamps onto their existing deliveries before removing the old message columns; those historical timestamps cannot identify which individual device was opened. New tracking uses the delivery ID. Previously delivered notifications without `deliveryId` still open Notifications but cannot be acknowledged per delivery.
