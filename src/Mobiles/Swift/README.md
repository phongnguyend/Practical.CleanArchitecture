# Classified Ads for iOS

This independent SwiftUI client targets iOS 17 or later. It shares the backend contracts and [Maestro tests](../tests/maestro/README.md) with the other mobile projects. XcodeGen reads `project.yml` and Swift Package Manager resolves AppAuth, Firebase and Sentry.

## Run from Windows using GitHub Actions

1. Run **Build Mobile - Swift**. The macOS job runs XCTest and uploads the signed `swift-ios-simulator` archive for 14 days.
2. Run **E2E Mobile iOS - Swift** or select **Swift** in **E2E Mobile iOS - Multiple Apps**. Select `latest` to reuse the archive on your branch, a run ID in the single-app workflow, or `new` to build first.
3. The signed-out smoke check works without backend credentials. Authenticated tests use the shared disposable backend and the existing Tailscale secrets. Choose the screenshot mode before dispatch. The gallery is named `swift-ios-screenshots`.

Builds run on changes to the project or its build tooling. UI tests run manually.

## Develop on a Mac

Run the API and either identity server with a trusted HTTPS certificate. Restart the identity server after updating its client seed. The simulator connects to `https://localhost:44312/api/`, `wss://localhost:44312/hubs/notification` and `https://localhost:44367`. For another host update the endpoints in `App/Core`. On a physical device localhost points to the device.

Use a Firebase iOS app registered as `com.classifiedads.mobile.swift`. Copy its client plist to `App/GoogleService-Info.plist` and configure `sentry.config.json` from the sample using a public DSN. Run these commands from this folder with Xcode 26.2 selected.

```bash
brew install xcodegen
MOBILE_PUSH_ENABLED=true python3 ../tools/prepare_firebase.py --app Swift --platform ios --require-config
xcodegen generate
open ClassifiedAds.xcodeproj
```

Select the ClassifiedAds scheme and run the tests with Command-U. Regenerate the project after adding files. For a device choose a signing team, provision the Push Notifications capability and configure APNs in Firebase. Push opt-in is in Notifications.

## CI configuration

The build uses `FIREBASE_SWIFT_IOS_CONFIG_BASE64` for the base64 client plist, `MOBILE_PUSH_ENABLED` for push, `SENTRY_SWIFT_DSN` for reporting and `SENTRY_SWIFT_PROJECT` with the shared Sentry upload settings for debug symbols. Missing provider settings leave that provider disabled in CI. Never put service-account credentials or upload tokens in the app.

## Features

- AppAuth browser sign-in with PKCE, Keychain persistence, biometric lock, token refresh, sign-out and reauthentication.
- Home, theme selection, permission-based navigation, products, files, users, roles and grants, configuration groups and entries, and audit history.
- Inbox, unread count, SignalR messages, push registration, Diagnostics and notification playgrounds.
- EventKit calendar, Contacts, photo, audio, video, screen recording, QR scanning, signatures and [location maps](../../MAPS.md).

Use a test device for hardware checks. Contacts and calendar changes affect the actual device stores. Queuing notifications, sending mail and triggering crash reports can have external effects. The shared simulator scenarios use validation and navigation checks.
