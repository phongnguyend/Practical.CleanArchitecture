# Mobile applications

Six independent mobile clients for the API used by `src/UIs`:

| Project | Toolkit | Platforms |
| --- | --- | --- |
| [Flutter](Flutter/README.md) | Flutter Material 3 | Android, iOS |
| [Kotlin](Kotlin/README.md) | Jetpack Compose Material 3 | Android |
| [ReactNative](ReactNative/README.md) | React Native / Expo | Android, iOS |
| [Capacitor](Capacitor/README.md) | React + Capacitor | Android, iOS |
| [MAUI](MAUI/README.md) | .NET MAUI native controls | Android, iOS |
| [Swift](Swift/README.md) | SwiftUI | iOS |

All six include browser OIDC login with PKCE, secure session storage/refresh, logout, persisted System/Light/Dark appearance, search, paging, loading/error states, confirmation dialogs, editors, expandable JSON inspection/copy, and foreground SignalR notifications.

## Features

| Area | Mobile features |
| --- | --- |
| Products | Name filtering, image visibility, ratings, readable details, create/edit/delete, highlighted audit history, confirmed CSV import, CSV/PDF exports |
| Files | List/details, multipart upload with encryption choice, metadata edit with read-only filename/encryption, delete, download/share, highlighted audit history |
| Users | List/details, all account fields, create/edit/delete, highlighted audit history, password with matching confirmation, confirmed password-reset and confirmation emails |
| Roles | List, view, create, edit, delete |
| Configuration | List/details, create/edit/delete, masked sensitive values, confirmed Excel import/export |
| Audit logs | Five-entry server paging, date/user/action, search within loaded page, JSON details/copy |
| Notifications | Saved inbox with pagination, unread badge, read status, connection status and live SignalR toasts |
| Home | Developer information, project link, live clock |

The existing CSV/Excel import endpoints parse and return rows without persisting them. Like the web clients, mobile clients ask for confirmation before processing, then reload the list; they report processing rather than claiming records were saved. Backend authorization remains authoritative.

The feature reference is the implementation in `src/UIs/angular`, `src/UIs/reactjs`, and `src/UIs/vuejs`. Native screens retain the same API operations and validation, with date/time pickers, platform file sharing, and mobile layouts. Details show labeled fields; history shows snapshots and changed fields, with JSON available for inspection. Editors distinguish unchanged cancellation from discarding edits.

## Location playground

Open **Admin > Playgrounds > Location** and tap **Find my location**. The app requests foreground access and shows one position with its estimated accuracy. The embedded map loads OpenStreetMap tiles for that area. Drag to pan and pinch or use the minus and plus buttons to zoom. The marker stays at the last device fix. **Maximize map** fills the screen and **Restore map** keeps the viewport and zoom. **Recenter** returns to the device position at zoom 15. Switching providers preserves the center. **Open in Maps** still opens the original position externally.

See [Map providers](../MAPS.md) for Google Maps and Azure Maps configuration, location privacy and testing.

On Android Emulator, set a test position in Extended controls under Location. On iOS Simulator, choose a simulated location. If the request fails, check device location services and the app's foreground permission, then retry.

## Media playground

Open **Admin > Playgrounds > Media** to take a picture, record voice or video, record the screen, scan a QR code, or draw a signature. The tools work locally. Camera capture uses the system camera. For a QR code, take a clear photo and confirm it to see the decoded text. The app never follows the link automatically.

- Tap **Stop recording** to finish a voice or screen recording. Both have a three-minute limit. Android also provides a system stop action. On iOS, ReplayKit captures the current app and opens its preview when recording ends.
- Draw on the signature pad, then use **Undo**, **Clear**, or **Preview**. Signatures are exported as PNG images.
- Use **Share** to keep a copy or send it through the system share sheet. Captures use temporary storage. Leave private information off screen while recording.

Each project owns its Media screen and platform adapters. Android uses the system capture intents, MediaRecorder, MediaProjection and ZXing. iOS uses the camera picker, AVFoundation, ReplayKit and Vision. The apps do not require a hosted media page or an upload API.

## Unread notifications

Open **Admin > Playgrounds > Notifications > In-App**, enter a title and message, then choose **Create notification**. This saves an unread message to your own inbox and refreshes the badge. The playground shows your 20 most recent inbox messages and their read status. No push subscription or delivery provider is required.

The bell refreshes the unread count every 30 seconds. The timer skips a tick if a request is already running. An explicit refresh cancels the previous request immediately. Only the latest response can update the badge. A failed request leaves the last known count visible.

## Biometric login

All five apps support optional biometric unlock of a saved Identity Server session. Sign in normally, then select **Enable biometric login** on Home and complete the system biometric prompt. Enabling requires a refresh token and an enrolled biometric. Biometrics stay on the device; passwords and biometric data are never sent to the API.

When enabled, **Lock app**, backgrounding, or restarting the app hides the workspace and requires **Unlock with biometrics** before accessing the saved session. Cancellation leaves the app locked. The normal **Sign in** action remains available if biometrics are unavailable or the session has expired or been revoked. Signing in again resets biometric enrollment for that app; signing out deletes it. **Disable biometric login** requires another biometric check before returning to normal session storage.

| App | Protected credential storage |
| --- | --- |
| Kotlin | Android Keystore private key with per-operation strong biometric authentication; AES-GCM encrypted session |
| Flutter | `flutter_secure_storage` biometric storage, strong biometrics on Android and current biometric enrollment on iOS |
| React Native | Expo SecureStore with `requireAuthentication` and a separate device-only keychain service |
| MAUI | Android Keystore biometric private key and AES-GCM session; iOS Keychain with `BiometryCurrentSet` |
| Capacitor | Native biometric plugin protected data API with `BIOMETRY_CURRENT_SET`; no browser fallback |

Kotlin and MAUI biometric unlock require Android 11 or later with strong biometrics. Unsupported devices retain normal sign-in. iOS apps include the Face ID usage description. React Native needs a native development or release build, rather than Expo Go. Token rotation can produce additional system prompts in Flutter, React Native, and Capacitor because writes use their protected storage APIs.

For device verification, enroll a fingerprint or Face ID in the device settings first. On an Android emulator, use **Extended controls ? Fingerprint ? Touch sensor** to complete prompts for the enrolled fingerprint. Verify enrollment, manual lock/unlock, cancelled unlock, background/foreground, cold restart, disabling, and sign-out. Changing enrolled biometrics may invalidate the saved key; recover through normal sign-in and enable biometric login again. Unit tests cover storage migration, locked startup, successful and cancelled reads, interrupted unlock/disable, and credential cleanup. Native biometric prompts still require device testing; mocked storage tests do not verify hardware-backed authentication.

## GitHub Actions builds

Each mobile app has a path-filtered workflow that runs on pushes, pull requests, and manual dispatch from the Actions tab:

| Workflow | Android artifact | iOS artifact |
| --- | --- | --- |
| [Build Mobile Flutter](../../.github/workflows/build-mobile-flutter.yml) | Debug APK | Debug simulator app |
| [Build Mobile Kotlin](../../.github/workflows/build-mobile-kotlin.yml) | Debug APK | Not applicable: this project uses Android Jetpack Compose, not Kotlin Multiplatform |
| [Build Mobile React Native](../../.github/workflows/build-mobile-reactnative.yml) | Release-mode APK signed with the generated debug key, with JavaScript bundled | Release-mode simulator app with JavaScript bundled |
| [Build Mobile Capacitor](../../.github/workflows/build-mobile-capacitor.yml) | Bundled debug APK | Debug simulator app |
| [Build Mobile MAUI](../../.github/workflows/build-mobile-maui.yml) | Standalone Release APK with debug signing | Release arm64 simulator app |

Android builds run on Ubuntu; Flutter/React Native iOS builds run on macOS 15 and MAUI on macOS 26. Flutter is pinned to 3.50.1, React Native uses Node 24, and Flutter/Kotlin/React Native Android builds use Java 17; MAUI uses Java 21. The workflows run Flutter analysis/widget tests, Kotlin lint/unit tests, and React Native lint/typechecking/contract/rendered-screen tests, and MAUI xUnit validation/API contract tests. They do not run the authenticated device UI suite or require running backend services.

Download artifacts from the completed workflow run; retention is 14 days. The iOS workflows verify each simulator app signature before packaging. iOS apps are packaged as `.tar.gz` files to preserve permissions and symlinks. Extract and install them on a matching iOS Simulator; they are not device-installable IPAs. The native CI jobs do not require Apple signing credentials, Android release keys, or an Expo account and do not publish to stores. React Native also offers an opt-in [Expo EAS cloud build job](ReactNative/README.md#expo-eas-cloud-builds), which requires an Expo project and token. Production distribution requires a separate signing/release workflow. Apps retain their default backend URLs; configure reachable endpoints before using them against a deployed backend.

## Backend setup

1. Start a Monolith, ModularMonolith, or Microservices backend and its identity server using that project's README.
2. Run identity-server seeding/startup after updating the repository. OpenIddict and Duende seeders register the clients below. Other providers need equivalent public clients with authorization-code + PKCE, refresh tokens, and no secret.
3. Configure API base URL (including `/api/`), OIDC issuer, and hub URL. Defaults match web development: `https://localhost:44312/api/`, `https://localhost:44367`, `https://localhost:44312/hubs/notification`.
4. Use addresses reachable from both device and system browser, with trusted HTTPS certificates. `localhost` refers to the device. Android emulator's host alias is `10.0.2.2`, but certificates and the advertised OIDC issuer must match the chosen hostname too. Configure backend listeners/issuer accordingly; merely replacing the app hostname is insufficient. A trusted HTTPS development hostname/tunnel is an alternative. No certificate-validation bypass is included.

| Client ID | Login redirect | Logout redirect |
| --- | --- | --- |
| `ClassifiedAds.Mobile.Flutter` | `classifiedads.flutter:/oauthredirect` | `classifiedads.flutter:/logout` |
| `ClassifiedAds.Mobile.Kotlin` | `classifiedads.kotlin:/oauthredirect` | `classifiedads.kotlin:/logout` |
| `ClassifiedAds.Mobile.ReactNative` | `classifiedads.rn:/oauthredirect` | `classifiedads.rn:/logout` |
| `ClassifiedAds.Mobile.Capacitor` | `classifiedads.capacitor:/oauthredirect` | `classifiedads.capacitor:/logout` |
| `ClassifiedAds.Mobile.Swift` | `classifiedads.swift:/oauthredirect` | `classifiedads.swift:/logout` |
| `ClassifiedAds.Mobile.MAUI` | `classifiedads.maui:/oauthredirect` | `classifiedads.maui:/logout` |

Native integrations provide authentication, secure storage, file picking/sharing, and SignalR. Dialogs, JSON viewers, and notifications use framework UI primitives.

## Source organization

Each app separates application composition, feature code, infrastructure, and reusable UI:

| Responsibility | Flutter (`lib/`) | Kotlin (`com.classifiedads.mobile`) | React Native (`src/`) |
| --- | --- | --- | --- |
| Entry and composition | `main.dart`, `app/` | `MainActivity.kt` | `app/` route adapters |
| Feature code | `features/<feature>/` | `features.<feature>` | `features/<feature>/` |
| Platform services | `core/config/`, `core/services/` | `core.auth`, `core.network` | `core/auth/`, `network/`, `files/`, `notifications/`, `storage/`, `config/` |
| Reusable models and UI | `shared/models/`, `shared/widgets/` | `shared.model`, `shared.ui` | `shared/models/`, `shared/ui/` |

Each resource owns its typed model, validation, API/repository operations, form, details/history presentation, and screen. Navigation selects concrete screens explicitly. Shared UI does not import resource implementations or workspace screens; infrastructure does not import screens.

There are no field-definition arrays, feature registries, or schema interpreters. Forms declare their native inputs directly. Shared record-page components manage reusable loading, paging, editor/dialog state, and confirmations through typed callbacks; they do not choose fields, validate domain data, or construct resource endpoints. JSON maps remain at API and audit-log boundaries, where the server supplies JSON.

For example, product changes belong in `Flutter/lib/features/products/`, Kotlin's `features.products` package, and `ReactNative/src/features/products/`. Modify the product model/validation, form, repository, and tests as needed rather than adding schema entries. File upload/encryption, user password/email actions, and import/export controls stay in their respective feature folders.

## Integration checklist

Repeatable Android UI tests for all five apps are available in [tests/README.md](tests/README.md). Run `./src/Mobiles/tests/Run-UiTests.ps1 -App All` from the repository root after installing and signing in to the apps. The suite uses AndroidX UI Automator.

The runner first verifies the installed apps' development certificates against the running API and Identity Server, including the selected Android trust configuration and Flutter's separate Dart certificate. Run `./src/Mobiles/tools/Test-AndroidCertificates.ps1 -App All` for this check alone. Export the public certificate actually served by the local servers rather than selecting an arbitrary localhost certificate from the Windows store. Browser certificate trust is separate from native-app trust.

With a reachable backend and seeded account, verify in each app:

1. Sign in, background/resume, restore session and refresh tokens.
2. Product CRUD/history, image toggling, ratings, CSV/PDF sharing, CSV import confirmation/cancellation.
3. File upload/download/metadata, picker cancellation and unsaved-edit cancellation.
4. User password/email actions, role CRUD, configuration CRUD and Excel import/export.
5. Audit paging, JSON copy, live notification, theme switching.
6. Disconnected backend, denied permission, expired session, and logout clearing protected records.

iOS requires macOS/Xcode. Configure production signing before distribution.

## Validation performed

- Flutter: analyzer clean; eight widget/payload tests passed, covering feature validation, password confirmation, file edit restrictions, sensitive values, history rendering, signed-out access and the product editor.
- Kotlin: six feature workflow tests and Android debug APK build passed.
- React Native: lint, TypeScript checks, five contract tests, eight rendered-screen tests and Android JavaScript/Hermes export passed. Tests cover feature-specific validation/payloads, details/history, passwords, import confirmation, navigation, role creation, sensitive configuration editing and discard confirmation.
- OpenIddict and Duende projects containing the client registrations built successfully (existing analyzer warnings remain).
- Flutter and React Native APK packaging has not been revalidated for these changes. An earlier attempt exhausted disk space during native dependency extraction; repair/install any interrupted SDK components in Android Studio before building. React Native requires NDK `27.1.12297006`.
- Kotlin, Flutter and React Native Android authentication and selected UI/API flows were exercised as described below. iOS builds remain unverified. Follow the integration checklist above for remaining coverage.

### Live backend checks — 2026-11-10

Tested the running ModularMonolith API at `https://localhost:44312` and OpenIddict at `https://localhost:44367` using the supplied development account. These were host-side HTTP integration tests, not native UI tests.

- All three mobile client registrations completed authorization-code login with S256 PKCE, token exchange, refresh-token exchange, and an API call using the refreshed token.
- Authenticated product, file, user, role, configuration and paged audit lists returned HTTP 200. Unauthenticated requests returned HTTP 401.
- Product, role and configuration create/update/read/delete checks passed. Configuration value whitespace was preserved.
- File upload, download content comparison, metadata update, history and deletion passed.
- Product CSV export, configuration Excel export and SignalR negotiation passed. PDF conversion, import processing and live notification delivery were not exercised.
- All temporary product, role, configuration and file records were deleted. Their normal audit events remain. The supplied user was not modified; no email actions were invoked.
- **Backend gap found during this run:** `GET /api/users/{id}/auditlogs` returned HTTP 404. The route has since been implemented in ModularMonolith with regression coverage; restart the API after rebuilding to load it. It returns existing user audit snapshots, or an empty list when there are none.
- **Native emulator follow-up:** Medium_Phone now connects as ADB `device`. Kotlin APK installation, launch, signed-out screen rendering, dark-theme switching and theme persistence after process restart passed. Sign-in displayed `Network error`; AppAuth logged `SSLHandshakeException` / `Trust anchor for certification path not found` while fetching Identity Server discovery. Port forwarding for 44312 and 44367 was active. Android certificate trust blocks native login and authenticated UI checks; Flutter and React Native emulator UI checks remain unverified. Dark mode also leaves dark status-bar icons against a dark background, making them hard to read.
- **Kotlin fixes verified:** system-bar icon appearance now follows the selected theme; light icons were verified against the dark background on Medium_Phone. Six workflow tests and the debug APK build passed. The optional `debugCertificatePath` build property trusts a specific public development certificate for `localhost` only, using debug-only generated resources; the release manifest excludes this trust configuration. With the certificate actually served by the API/Identity Server (which differed from the Windows certificate-store certificate), discovery succeeded and opened Chrome. Chrome then displayed `NET::ERR_CERT_AUTHORITY_INVALID`; browser trust and authenticated UI checks remain blocked. See [Kotlin HTTPS setup](Kotlin/README.md) for the separate browser trust requirement.

### Kotlin authenticated UI follow-up — 2026-11-10

After the user bypassed Chrome's local certificate warning and completed login, testing continued on Medium_Phone. This enabled testing but did not establish browser certificate trust.

- Passed: browser redirect back to the native workspace; product, file (empty state), user, role and configuration lists; product details; product history's empty state; required-name validation; unsaved-edit discard confirmation and cancellation of the editor without saving.
- Passed: audit JSON expansion/collapse and server pagination from page 1 to page 2; Notifications displayed `Connected` (actual message delivery was not tested).
- Passed: force-stop/relaunch restored the signed-in session and dark theme; products loaded again without another login. No AndroidRuntime crash was logged during the checks. Token expiry/refresh was not forced in this UI run.
- Reproduced: user History displays `Request failed (404)`, matching the missing backend endpoint.
- UI defect: after an empty product save, `Name is required` also appears in the discard-confirmation dialog. Validation feedback should remain scoped to the editor.
- No backend records were created, changed or deleted in this Kotlin UI run; no password or email actions were invoked. Kotlin native save/delete workflows, file transfers, imports/exports, logout and live notification delivery remain to be tested. Earlier host-side API checks do not substitute for those native UI checks.

### Flutter authenticated UI follow-up — 2026-11-10

- Built and installed the Android debug APK on Medium_Phone. Debug-only trust for the actual localhost server certificate covers both Dart HTTP and Android AppAuth. Removing the empty Android `taskAffinity` fixed the browser return reporting a cancelled login. Release builds do not enable this certificate trust.
- Passed: login return; product, file, user, role and configuration lists; required product fields; product create/edit/history/delete; audit JSON expansion/collapse and pagination; notification hub connection; dark theme.
- Passed: native file picker, required description validation, upload, download to the Android share sheet, and deletion. The downloaded 44-byte test file matched the uploaded contents. Product CSV export also produced a file and opened the share sheet; the product image toggle showed placeholders for records without images. No file was shared to another application.
- Passed: force-stop/relaunch restored the session and dark theme; authenticated products loaded without another login.
- Temporary product and file records were deleted; normal audit events remain. Password/email actions, import processing, PDF/Excel exports, forced token expiry, logout, actual notification delivery and iOS were not tested in this native run.

### React Native Android follow-up — 2026-11-10

- Android debug APK built and installed on Medium_Phone after repairing the incomplete local NDK installation and resolving Windows CMake/Ninja path-length failures. The Expo config plugin limits CMake object paths to 240 characters; testing used a short physical project path.
- Lint, TypeScript, five contract tests, eight rendered-screen tests and the Android Metro bundle passed. The installed app displayed its signed-out screen and opened Identity Server in Chrome after Android local-network permission was granted by the user.
- Fixed and verified readable status-bar icons in light and dark themes. A stalled, blank Chrome custom tab recovered after restarting Chrome and retrying sign-in.
- Passed on the emulator: login return; product, file (empty state), user, role and configuration lists; required-name validation; product create/update/history/delete; audit JSON expansion; notification hub connection. The temporary product was deleted and its normal audit events remain.
- Passed: force-stop/relaunch restored the signed-in session and dark theme. Native React Native file transfers, imports/exports, forced token expiry, logout, audit pagination and actual notification delivery remain unverified. No password/email actions were invoked.

### Shared mobile appearance

All five apps use the same visual tokens with native controls: indigo primary actions (`#4f46e5`), outlined secondary actions, a left navigation drawer with Sign out pinned below the scrollable menu, section headings, rounded cards and inputs, and separate dialog header/body/footer areas. Light backgrounds use `#f3f6fb` with white cards; dark backgrounds use `#0b1220` with `#172033` cards. Status-bar icons follow the selected theme.

Keep styling aligned in Flutter's `lib/shared/widgets/app_theme.dart`, Kotlin's `shared/ui/AppTheme.kt`, and React Native's `src/shared/ui/ui.tsx`. Feature forms remain explicit native components; these themes do not introduce field definitions or a runtime UI schema.

Home navigation, Sign out, and the `Practical.CleanArchitecture` project link use a dedicated native `HomeButton`: full width, minimum height 48, corner radius 10, neutral 14-point semibold text, and an outlined surface. Navigation buttons have 16-unit vertical gaps; the project link fills its welcome card. Destructive actions and delete confirmations use the same light/dark red text, background, and border colors across all four apps.

Navigation and common actions pair their text labels with matching outline icons. The icons inherit each control's normal, selected, disabled or destructive color and are decorative for screen readers. Regenerate the bundled assets for all four apps with `python src/Mobiles/tools/generate_icons.py` from the repository root; no runtime icon dependency is required.

Check action-label coverage and identical assets across all four apps with `python src/Mobiles/tools/check_icons.py`. This includes pagination, file/date pickers, account actions, theme choices, popup footers and import/export buttons.

Record lists and Audit logs share a pagination layout in each app: a centered page/record summary above equal-width Previous and Next buttons, 12-unit spacing and a minimum 48-unit height. Both buttons remain visible and are disabled while loading or at the relevant page boundary.

### .NET MAUI

See [MAUI setup, feature structure, build commands and tests](MAUI/README.md). Its Android and iOS jobs run independently in `build-mobile-maui.yml`.

## Crash reporting

See [Firebase Crashlytics setup](FIREBASE.md) for optional reporting, Firebase app registrations, local configuration, CI secrets, and verification. Ordinary builds work without Firebase configuration.

### React + Capacitor

See [Capacitor setup and tests](Capacitor/README.md). It bundles React feature screens in native Android/iOS apps, uses secure native OIDC storage, and supports the shared Android UI suite. Its Android CI uses Java 21 and Node 24; iOS uses macOS 15 with Xcode 26.2.

## Sentry

All five apps support optional Sentry reporting alongside Crashlytics. See [Sentry setup](SENTRY.md) for local configuration, GitHub/Expo settings, symbol uploads, and verification. Reporting stays disabled until configured.

## Calendar

Open **Admin > Playgrounds > Calendar** and choose **Allow calendar access**. On iOS choose full access. Use the month arrows or Today, then tap a date to see its agenda. Use the **Calendar view** icon beside the month arrows to switch between **Compact** (colored dots), **Stacked** (event bars), **Details** (event titles, the default), and **List** (the month's agenda grouped by date). The view stays selected as you move between months. In List, multi-day events appear on each day they cover. Refresh reloads changes made in the phone's calendar app. Events stay in the phone's calendar provider. Changes to synced calendars can reach other devices and invitees.

Choose **Add event** to start on the selected date. Select a writable calendar and enter the title, location and times, or choose **All day**. Open a writable event to edit or delete it. For all-day events, the end date is the first day outside the event. Recurring events and calendars without write access are read-only. If there is no writable calendar, add a calendar account on the device first.

Each app renders Calendar and Contacts in its own UI framework. The platform adapters handle permissions and device operations through Android providers or iOS EventKit and Contacts. The event form works without a separate calendar app.

## Contacts

Open **Admin > Playgrounds > Contacts**, directly below Calendar. Select **Allow contacts access** to see contacts on this phone. If access is denied, use **Open settings** and then refresh. On iOS 18 or later you can share selected contacts.

- Search by name, organization, phone number or email. **Phone** and **Email** filter the list to people with that contact method.
- Tap **Add contact** to open the phone's contact editor. Choose the account and save there. Tap an existing contact to view details, edit it, or open the dialer, messaging or email app. Refresh reloads changes made outside the app.
- Open the contact and choose **Delete**. Android requests write access only when needed. If prompted, grant permission and choose **Delete** again. Confirm only if you intend to remove the contact from the phone and linked accounts. Changes may sync to other devices.

The playground uses the phone's address book. It does not upload contacts to the Classified Ads API.

## Mobile push and playground

The signed-in footer provides **Home**, **Admin**, **Notifications** and **Menu**. Tap **Menu** to open the drawer for all sections and Sign out. The header keeps the app name and theme switcher.

Open **Admin** from the footer or drawer and select **Playgrounds**. Choose **Notifications** for Web Push, Mobile Push, In-App, Email, or SMS. Calendar, Contacts, Crashlytics and Sentry open directly from **Playgrounds**. The Back button at the top of each screen returns to its parent menu.

All five apps have **Admin → Playgrounds → Notifications → Mobile Push**. Enter a title and message to queue a notification for the signed-in account. The page shows the provider, registered-device count, and the latest 20 messages with delivery counts. It never accepts another user's recipient ID.

The default **Fake** provider saves messages to the existing notification database and simulates delivery without contacting Firebase. With no registered devices, messages remain available in **Notifications**. Device registration is available only when Firebase is configured in both the app and backend. See [Firebase mobile push setup](FIREBASE.md#mobile-push-fcm).

Apps register using `POST /api/notifications/devices`. The backend returns a database-generated `{ id }`, which the app saves for unsubscribe and sends with subsequent registrations when the Firebase token rotates. Retries recover the same registration by token; IDs and tokens belonging to another account are rejected. Deploy the updated backend and apply `UseDatabaseGeneratedPushRegistrationIds` before updating clients.

All five apps also expose **Admin → Playgrounds → Notifications → Web Push**, using the same notification playground component. It queues messages for the signed-in account's browser subscriptions and shows subscription and delivery counts. Browser permission and subscription management remain in the web apps.

The web projects (Angular, React, Vue, Next.js, and BFF React) expose the same playground. Restart the updated API and apply its notification schema migration before using it. The Notifications screen shows the saved inbox. Live SignalR messages appear as temporary toasts.

**Email** and **SMS** are also available under **Admin → Playgrounds → Notifications** in all five mobile apps. The `NotificationPlaygrounds` screen lists the five channels. Each channel opens the shared `NotificationPlayground` form. Email accepts From, To, Subject, and Message. SMS accepts an international phone number and Message. Both show the configured provider and the latest 20 entries from the existing queues, including delivery status and attempts.

Email/SMS requests save directly to the existing `EmailMessages` and `SmsMessages` tables. Start the existing notification workers to process them. No new context, ownership column, or schema migration is needed for these two playgrounds. `Fake` simulates delivery; other configured Email/SMS providers can deliver to the entered recipient. Backend playground routes are registered together in `NotificationPlaygroundEndpoints`; Mobile Push keeps its existing URL.

### Mobile dependency compatibility

Flutter uses the Android Gradle/Kotlin versions recommended by its stable SDK template. Kotlin uses Kotlin 2.5.0, AGP 9.5.3, and Android SDK 37.1. React Native uses Expo 58.1.1 with React Native 0.88.1 and Expo-compatible native packages; ESLint stays on 9 because the Expo React lint plugin is not compatible with ESLint 10. Both JavaScript apps retain TypeScript 6 until their lint tooling supports TypeScript 7. Capacitor uses version 9 and requires iOS 16 or later; its Sentry React dependency remains exactly 10.76.2 as required by Sentry Capacitor.
