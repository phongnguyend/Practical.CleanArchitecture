# Firebase Crashlytics

Crashlytics is optional in Flutter, Kotlin, React Native, MAUI, Swift, and Capacitor. Without configuration, the apps continue using the existing API and Identity Server and do not initialize reporting. Firebase Auth and Analytics are not required or installed by this integration.

## Create the Firebase apps

Create a Firebase project and open **Crashlytics** in the console. Register these ten apps in Project settings. Separate development and production Firebase projects are recommended. Use the identifiers exactly, including case.

| App | Platform | Package / bundle identifier |
| --- | --- | --- |
| Kotlin | Android | `com.classifiedads.mobile.kotlin` |
| Flutter | Android | `com.classifiedads.mobile.flutter` |
| Flutter | iOS | `com.classifiedads.mobile.flutter` |
| React Native | Android | `com.classifiedads.mobile.reactnative` |
| React Native | iOS | `com.classifiedads.mobile.reactnative` |
| Capacitor | Android | `com.classifiedads.mobile.capacitor` |
| Capacitor | iOS | `com.classifiedads.mobile.capacitor` |
| MAUI | Android | `com.classifiedads.mobile.maui` |
| MAUI | iOS | `com.classifiedads.mobile.maui` |
| Swift | iOS | `com.classifiedads.mobile.swift` |

Download each registration's `google-services.json` (Android) or `GoogleService-Info.plist` (iOS). These are client configuration files, not service-account credentials. Do not use service-account JSON here. Generated configuration is ignored by Git.

From the repository root, validate and copy a downloaded file:

```powershell
python src/Mobiles/tools/prepare_firebase.py --app Kotlin --platform android --config C:/Downloads/google-services.json --require-config
python src/Mobiles/tools/prepare_firebase.py --app Flutter --platform android --config C:/Downloads/flutter-google-services.json --require-config
python src/Mobiles/tools/prepare_firebase.py --app ReactNative --platform ios --config C:/Downloads/reactnative-GoogleService-Info.plist --require-config
python src/Mobiles/tools/prepare_firebase.py --app MAUI --platform ios --config C:/Downloads/maui-GoogleService-Info.plist --require-config
```

Repeat with the other registered platforms. Supported app names are `Flutter`, `Kotlin`, `ReactNative`, `MAUI`, `Swift` and `Capacitor`. Kotlin supports Android only. Swift supports iOS only. Wrong app IDs, invalid files, and missing required values fail validation. No configuration contents are printed.

| App | Android destination | iOS destination |
| --- | --- | --- |
| Kotlin | `Kotlin/app/google-services.json` | - |
| Flutter | `Flutter/android/app/google-services.json` | `Flutter/ios/Runner/GoogleService-Info.plist` |
| React Native | `ReactNative/google-services.json` | `ReactNative/GoogleService-Info.plist` |
| Capacitor | `Capacitor/android/app/google-services.json` | `Capacitor/ios/App/App/GoogleService-Info.plist` |
| Swift | iOS only | `Swift/App/GoogleService-Info.plist` |
| MAUI | `MAUI/App/google-services.json` | `MAUI/App/GoogleService-Info.plist` |

Paths in this table are relative to `src/Mobiles`. For Flutter, the script also writes `Flutter/firebase-defines.json` with options for the **selected platform**. Run it again when switching between Android and iOS. Flutter initializes Firebase with these explicit options; its plist is retained for symbol uploads, rather than requiring an absent plist in every Xcode build.

## Build with reporting

Run commands from the corresponding app folder after preparing its configuration:

```powershell
# Kotlin (add -PcrashlyticsEnabled=true only for reporting builds)
./gradlew.bat :app:assembleDebug -PcrashlyticsEnabled=true

# Flutter: first prepare the correct platform's firebase-defines.json
flutter build apk --release --dart-define-from-file=firebase-defines.json
# On macOS, prepare the iOS configuration then:
flutter build ios --release --dart-define-from-file=firebase-defines.json

# React Native: native builds, not Expo Go. Restart Metro after config changes.
npx expo prebuild --platform android --no-install
npx expo run:android --variant release
# On macOS with iOS configuration:
npx expo run:ios --configuration Release

# MAUI
dotnet build App/ClassifiedAds.Mobile.csproj -f net11.0-android -p:EnableFirebaseCrashlytics=true
# On macOS:
dotnet build App/ClassifiedAds.Mobile.csproj -f net11.0-ios -p:MauiTargetFramework=net11.0-ios -p:EnableFirebaseCrashlytics=true
```

React Native enables each platform when its config exists. Provide both files before prebuilding both platforms. `FIREBASE_ANDROID_CONFIG` and `FIREBASE_IOS_CONFIG` can instead point to EAS file environment variables. RNFirebase v27 uses Swift Package Manager and dynamic iOS frameworks, configured by `app.config.js`. JavaScript and native crash reporting are active in any configured build, including debug and development clients.

For local UI tests, leave Kotlin's Gradle property MAUI, and Capacitor's MSBuild property unset, omit Flutter's `--dart-define-from-file`, and build React Native with `CRASHLYTICS_ENABLED=false`. Rebuild after changing configuration. When switching a previously reporting installation to tests, uninstall/clear app data first: Firebase collection preferences and unsent reports can persist between launches. This also clears the login session.

## Captured errors

- Kotlin: native JVM crashes and ANRs through the Android SDK; `ErrorReporting.record(error)` is available for unexpected caught failures and reports to both Sentry and Crashlytics.
- Flutter: framework errors and uncaught asynchronous platform errors; `ErrorReporting.record(error, stack)` for unexpected caught failures.
- React Native: RNFirebase's JavaScript exception handler and native crash handling; `recordUnexpectedError(error)` for unexpected caught failures.
- MAUI: native SDK reporting plus managed unhandled and unobserved task exception forwarding; `ErrorReporting.Record(exception)` for unexpected caught failures. Managed reports are recorded as non-fatal by the community binding, even when the process is terminating.

The adapters attach the framework name. The explicit record helpers strip exception messages and preserve stack frames; they do not attach request bodies, tokens, account IDs, or user input. Native SDK automatic reports can contain exception messages, so do not put sensitive data in thrown exception messages or native logs. Expected validation errors, cancellations, and ordinary HTTP failures should not be reported as crashes. No deliberate crash is part of the normal UI test suite.

MAUI uses the community `Plugin.Firebase.Crashlytics` binding; it is not an official Firebase .NET SDK. Its native dependencies are included only when `EnableFirebaseCrashlytics=true`.

## GitHub Actions and Expo EAS

The mobile workflows call the same preparation script. Set the appropriate repository secrets to the **base64 contents of the downloaded file**:

- `FIREBASE_KOTLIN_ANDROID_CONFIG_BASE64`
- `FIREBASE_FLUTTER_ANDROID_CONFIG_BASE64`
- `FIREBASE_FLUTTER_IOS_CONFIG_BASE64`
- `FIREBASE_REACTNATIVE_ANDROID_CONFIG_BASE64`
- `FIREBASE_REACTNATIVE_IOS_CONFIG_BASE64`
- `FIREBASE_CAPACITOR_ANDROID_CONFIG_BASE64`
- `FIREBASE_CAPACITOR_IOS_CONFIG_BASE64`
- `FIREBASE_MAUI_ANDROID_CONFIG_BASE64`
- `FIREBASE_MAUI_IOS_CONFIG_BASE64`

For example, copy a local file's encoded contents to the secret value:

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes('C:/Downloads/google-services.json')) | Set-Clipboard
```

Missing secrets leave reporting disabled, including fork pull requests. Invalid supplied configuration fails the build. These changes do not change existing CI signing or simulator/debug build choices. React Native's CI builds report when configured.

The manually triggered Expo workflow prepares both files before submitting the cloud build. `.easignore` includes these two client config files in the build archive. For direct EAS builds outside GitHub Actions, prepare the files locally first, or supply the two EAS file environment variables above. Never upload service-account keys.

## Symbols and first verification

Android Kotlin/Flutter/RN builds with configuration apply the Crashlytics Gradle plugin, which handles build IDs and mapping uploads for applicable minified variants. MAUI uses the binding's documented Android mapping marker; it does not provide Gradle/R8 mapping uploads. Keep managed PDBs with MAUI release artifacts.

For production iOS device builds, generate and retain dSYMs and upload them with the Firebase Apple SDK's `Crashlytics/upload-symbols` utility for that SDK version:

```sh
/path/to/Crashlytics/upload-symbols -gsp /path/to/GoogleService-Info.plist -p ios /path/to/App.app.dSYM
```

Locate that utility in the Firebase SDK downloaded by SPM, CocoaPods, or the MAUI native package. The current CI iOS jobs build simulator apps, not signed device archives; they do not constitute production symbol-upload verification. Before distributing a device release, confirm there are no missing-dSYM warnings in Firebase. Flutter obfuscated builds also need the matching `--split-debug-info` output uploaded using the Firebase CLI as described in the Flutter guide below. Crashlytics native symbols do not replace JavaScript source maps; retain React Native bundle/source maps when diagnosing minified JavaScript stacks.

After real configuration is available:

1. Build and install a reporting-enabled app against the development Firebase project.
2. Open **Admin → Playgrounds → Crashlytics** and select **Record non-fatal test report**. The app records a synthetic event with no user input. Check the Firebase console for delivery.
3. To verify fatal reports, use a Crashlytics-enabled build without a debugger attached. The **Trigger test crash** action is available in any build type where Crashlytics is configured. Select it, confirm, then relaunch the app to allow the pending report to upload. React Native's native collection in debug builds also depends on `crashlytics_debug_enabled` in the local `firebase.json`; do not commit that override. Only use a development Firebase project and do not hand builds with the crash action to end users.
4. Verify useful stacks and correct app/version in Firebase, then remove the temporary crash action. Repeat for every platform registration; iOS needs macOS/device or simulator testing.

Configuration preparation is tested with `python -m unittest discover -s src/Mobiles/tools -p test_prepare_firebase.py`. React Native's `npm test` also tests configured and disabled Expo settings. No reports can be verified in the Firebase console until a project and real configuration files exist.

References: [Android setup](https://firebase.google.com/docs/crashlytics/android/get-started), [Flutter setup](https://firebase.google.com/docs/crashlytics/flutter/get-started), [React Native Firebase](https://rnfirebase.io/crashlytics/usage), [MAUI binding](https://github.com/TobiasBuchholz/Plugin.Firebase/blob/master/docs/crashlytics.md).

## Swift

Register the iOS app and configure `FIREBASE_SWIFT_IOS_CONFIG_BASE64` with its client plist. The preparation tool generates `Swift/App/push.json` for this build. See [Swift setup](Swift/README.md) for simulator tests and device signing.

## Capacitor

See [Capacitor Crashlytics setup](Capacitor/README.md#firebase-crashlytics). Run the preparation script with `--app Capacitor`, then rebuild and `npx cap sync`. Use CI secrets `FIREBASE_CAPACITOR_ANDROID_CONFIG_BASE64` and `FIREBASE_CAPACITOR_IOS_CONFIG_BASE64`. Native plugin inclusion depends on each platform configuration file; omit those files for UI test builds. JavaScript reports contain sanitized categories; native crashes use the native SDK. iOS Release device builds upload dSYMs through the Swift Package Manager Crashlytics run script.

## Sentry

[Sentry](SENTRY.md) can be configured independently or alongside Crashlytics for all five apps.

## Mobile push (FCM)

Live push is opt-in and disabled by default. Firebase configuration files identify the native app; backend service-account credentials must never be bundled in a mobile app or committed.

Backend settings belong under `Notification.MobilePush` in Monolith and Microservices Notification, and under `Modules.Notification.MobilePush` in ModularMonolith:

```json
"MobilePush": {
  "Provider": "Fake",
  "Firebase": { "ProjectId": "", "CredentialsPath": "" },
  "AllowTestMessages": false
}
```

`Fake` persists inbox messages and queued deliveries, then simulates successful delivery. It does not initialize Firebase. To enable actual delivery, use `Provider: "Firebase"` and set `Firebase.ProjectId`. Set `Firebase.CredentialsPath` to an absolute path to a server-side service-account JSON file when Mobile Push needs credentials separate from other Firebase features. An empty path uses Application Default Credentials (ADC), including `GOOGLE_APPLICATION_CREDENTIALS`. An invalid explicit file fails delivery rather than falling back to ADC. Never commit or bundle the service-account file with a mobile app.
`AllowTestMessages` enables the separate self-test endpoint; the playground is available with either provider and queues only for the authenticated account.

Persistence uses the same context and connection as EmailMessages and SmsMessages: Monolith `AdsDbContext`, ModularMonolith `NotificationDbContext`, and the Microservices Notification context. Generate and apply an EF migration in the respective existing migrator project before starting the updated API. The new tables are `PushDevices`, `PushMessages`, and `PushDeliveries`. This repository intentionally excludes generated migration files from version control; follow each backend's migration instructions. Do not create a separate push database.

For mobile builds, supply the existing app-specific Firebase configuration files and set `MOBILE_PUSH_ENABLED=true` when running `tools/prepare_firebase.py`. CI reads the repository variable `MOBILE_PUSH_ENABLED` (default `false`) and the existing Firebase configuration secrets. Preparation fails if push is enabled without matching configuration. Native flags are:

- Kotlin: `-PpushNotificationsEnabled=true`.
- Flutter: `PUSH_NOTIFICATIONS_ENABLED` in the generated `firebase-defines.json`.
- React Native: generated `push.config.json` or `PUSH_NOTIFICATIONS_ENABLED=true`; rebuild the development client.
- MAUI: `-p:EnableMobilePush=true`.
- Swift uses the generated `push.json`. Regenerate the Xcode project after preparation.
- Capacitor: `VITE_PUSH_NOTIFICATIONS_ENABLED=true`; rebuild and sync native projects.

For iOS, enable Push Notifications on each App ID and upload its APNs key to Firebase. Signed device builds and matching entitlements are required for real-device verification. Never put the APNs private key in the app. Android 13+ and iOS request notification permission only when the user chooses **Enable notifications**.

Notification taps always open the Notifications screen after authentication/unlock. OS notifications contain generic text; message details are fetched from the authenticated `NotificationMessages` inbox. The Notifications bell in the footer displays the unread inbox count. Marking a message read updates that count, independently of push delivery state. Sign-out unregisters the installation and deletes the token. Tokens are refreshed and re-registered as needed. Delivery failures are retried with backoff; invalid registrations are removed.

`NotificationMessages`, `PushMessages`, and `WebPushMessages` are independent tables with independently generated IDs and no foreign keys between them. Push services create delivery records only. The push playgrounds explicitly create both an inbox message and a push record in a transaction; other callers can create either or both. The `Section` destination is no longer sent or stored. Apply the `AddNotificationMessages` migration through the existing migrator before running the updated API; it preserves existing inbox history and removes the obsolete destination columns.

To verify without live delivery, use **Admin → Playgrounds → Notifications → Mobile Push**, confirm `Provider: Fake`, queue a message, refresh its history, then open the notification inbox. Live Firebase/APNs verification must be performed after credentials and native provisioning are supplied.

### Tracking notification opens

Push payloads include a `deliveryId`. Tapping a web notification opens `/notifications/open/{deliveryId}`; mobile apps use their notification-tap handler. After authentication, clients send one idempotent `PUT` request to `api/notifications/webpush/deliveries/{deliveryId}/opened` (web) or `api/notifications/mobilepush/deliveries/{deliveryId}/opened` (mobile). The route/handler then redirects to Notifications, including when tracking fails. There is no persistent acknowledgement queue or background retry. Receiving or dismissing a popup does not acknowledge it, and offline clicks may go unrecorded.

`PushDeliveries.OpenedAt` and `WebPushDeliveries.OpenedAt` record the first acknowledgement per device/subscription. The server checks ownership; another user's delivery returns 404. `NotificationMessages.ReadAt` stays independent and changes only when the inbox message is marked read. Push message tables no longer have `ReadAt`. Playground queue responses expose the number of opened deliveries as `opened`.

Generate/apply the `TrackPushDeliveryOpens` migration for the active backend, then restart both the API and background service. The migration moves legacy push read timestamps onto their existing deliveries before removing the old message columns; those historical timestamps cannot identify which individual device was opened. New tracking uses the delivery ID. Previously delivered notifications without `deliveryId` still open Notifications but cannot be acknowledged per delivery.
