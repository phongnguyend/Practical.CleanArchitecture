# Mobile UI automation

See [Android and iOS screenshots and shared Maestro flows](maestro/README.md) for GitHub Actions and dedicated backend setup.

## Android UI automation

These are real-device tests of the installed Flutter, Kotlin, React Native, MAUI and Capacitor apps, using AndroidX UI Automator. They interact with native accessibility elements without relying on screen coordinates or application test-mode bypasses. A small separate test-host APK lets the suite test all five apps without adding dependencies to production apps. Existing Flutter widget, Kotlin unit, and React Native rendered-screen tests remain the fastest first layer.

## Run

Start one Android emulator, install the apps, and run the API/Identity Server. Sign in once in each app; tests preserve stored sessions and never enter passwords or bypass certificate warnings. Configure localhost certificates as described in each app's README. For a React Native debug APK, keep Metro running on port 8081.

Before tests start, the runner checks each selected app's installed APK against the certificates actually served by the local API and Identity Server. It checks the manifest's selected trust configuration and referenced certificate; for Flutter it also checks the Dart certificate. A mismatch stops the run instead of producing repeated connection failures. Temporary APK copies are removed after inspection. Run this check separately with `src/Mobiles/tools/Test-AndroidCertificates.ps1 -App All` (or select individual apps). Use `-ServerUrls` on that checker when inspecting different localhost HTTPS ports.

For MAUI, `src/Mobiles/MAUI/Build-AndroidDebug.ps1 -Install` exports the live server certificate, builds, verifies, and installs the debug APK. For the other apps, follow their documented debug-certificate build options. Flutter needs `DEBUG_CERTIFICATE_BASE64` for both Dart and Android trust; supplying only the Gradle certificate path is insufficient for Dart HTTPS requests.

From the repository root (PowerShell):

```powershell
./src/Mobiles/tests/Run-UiTests.ps1 -App Flutter
./src/Mobiles/tests/Run-UiTests.ps1 -App Kotlin
./src/Mobiles/tests/Run-UiTests.ps1 -App ReactNative
./src/Mobiles/tests/Run-UiTests.ps1 -App MAUI
./src/Mobiles/tests/Run-UiTests.ps1 -App Capacitor
./src/Mobiles/tests/Run-UiTests.ps1 -App All

# Optional live API writes, using uniquely named products with cleanup:
./src/Mobiles/tests/Run-UiTests.ps1 -App All -IncludeCrud

# Run a single scenario when fixing a regression:
./src/Mobiles/tests/Run-UiTests.ps1 -App Kotlin -Feature Products -TestMethod productValidationAndPopupActionSpacing

# Run one feature across all apps:
./src/Mobiles/tests/Run-UiTests.ps1 -App All -Feature Files

# PDF export across all five apps (requires the HTML-to-PDF service):
./src/Mobiles/tests/Run-UiTests.ps1 -App All -Feature Products -TestMethod productPdfExportCreatesValidFileAndOpensShareSheet -IncludePdf
```

The opt-in PDF export check opens Products, taps Export PDF, verifies Android's share sheet shows `Products.pdf`, and checks that a fresh export has a `%PDF-` signature and `%%EOF` marker. It dismisses sharing without sending the file. Install debuggable APKs so the test can inspect each app's export cache using `run-as`; no authentication data is read. PDF tests are skipped unless `-IncludePdf` is supplied.

The script locates the standard Android Studio SDK/JDK, forwards the local API/Identity/Metro ports, builds only the small test host, and returns a nonzero exit code for failures. It does not rebuild the five apps: rebuild/install the affected app after native or Flutter/Kotlin changes. React Native JavaScript changes can use Metro.

## Coverage

Run `./src/Mobiles/tests/Run-UiTests.ps1 -App All -Feature Admin -TestMethod calendarOpensAndReturnsToPlaygrounds` to check Calendar navigation, the app header and footer, opening and dismissing the workspace drawer without leaving Calendar, compact Back and Refresh actions, and the shortcut to the notification inbox without granting access or editing events. With calendar access already granted, this test also checks Compact, Stacked, Details and List, including month navigation in List.

Use `-Feature Admin -TestMethod locationOpensAndReturnsToPlaygrounds` to check the Location screen and back navigation without requesting device location. To exercise panning, pinch zoom, the zoom controls, and full-screen restore, set a simulated position on an emulator, grant the app foreground location permission, and run with `-Feature Admin -TestMethod locationMapGestures -IncludeLocation`. This opt-in test requests map images for the simulated area and test artifacts can contain those coordinates.

To check a map handoff manually, set a simulated position, tap **Find my location**, confirm the reported coordinates, and select **Open in Maps**.

Use `-Feature Admin -TestMethod mediaOpensAndReturnsToPlaygrounds` to verify all six Media actions, the signature controls and back navigation without opening the camera, microphone or screen recorder.

Use `-Feature Admin -TestMethod contactsOpenBelowCalendarAndReturnToPlaygrounds` to check Contacts navigation. The test leaves permissions unchanged. With access already granted it also checks the floating Add contact action and the contact filters.

On Android 10 or later, the following test uses an in-memory address book and intercepts editor and dialer intents. It does not grant contacts permissions or modify the phone's address book. The harness uses the same app selection as the calendar test.

```powershell
./src/Mobiles/Kotlin/gradlew.bat -p src/Mobiles/tests/android connectedDebugAndroidTest -PdeviceApp=Kotlin "-Pandroid.testInstrumentationRunnerArguments.class=com.classifiedads.contacts.ContactsProviderTest"
```

On a test emulator, run the isolated Android calendar provider test from the repository root. Set `-PdeviceApp` to `Kotlin` (default), `Flutter`, `ReactNative`, `MAUI` or `Capacitor` to compile that app's implementation. It grants calendar access to the test harness, creates a unique local calendar, checks event creation, updates, all-day conversion, loading and deletion through the device adapter, and removes that calendar in cleanup.

```powershell
./src/Mobiles/Kotlin/gradlew.bat -p src/Mobiles/tests/android connectedDebugAndroidTest -PdeviceApp=Kotlin "-Pandroid.testInstrumentationRunnerArguments.class=com.classifiedads.calendar.CalendarProviderTest"
```

The shared `Admin` feature covers **Playgrounds → Crashlytics** and **Playgrounds → Sentry** on all five apps. The Crashlytics cases verify navigation, the disabled-build explanation, and that the crash confirmation can be cancelled. The cancellation case skips when Crashlytics is not configured. Neither case records a report or confirms a crash. Run just these cases in sequence with `-Feature Admin -TestMethod crashlyticsPlaygroundReplacesNotificationQueue` and `-Feature Admin -TestMethod crashlyticsTestCrashCanBeCancelled`. The Sentry cases (`-Feature Admin -TestMethod sentryPlaygroundReplacesNotificationQueue` and `-TestMethod sentryTestCrashCanBeCancelled`) mirror them: **Record non-fatal test event** and **Trigger test crash** must be enabled exactly when Sentry is configured, and the crash confirmation can be cancelled. The cancellation case skips unless Sentry is active (a configured build of any type). Neither sends an event or crashes. See [Crashlytics setup](../FIREBASE.md) for building a configured client.

Use development Firebase projects for the opt-in case that clicks **Record non-fatal test report**. It queues one synthetic report per app and verifies the local acknowledgement and that the app stays open. It does not verify delivery to Firebase or trigger a crash.

```powershell
./src/Mobiles/tests/Run-UiTests.ps1 -App All -Feature Admin -TestMethod crashlyticsRecordsNonFatalTestReport -IncludeCrashlyticsReports
```

Likewise, use a development Sentry project for the opt-in case that clicks **Record non-fatal test event**. It needs a build with Sentry configured, queues one synthetic event per app, and verifies the local acknowledgement and that the app stays open. It does not verify delivery to Sentry or trigger a crash.

```powershell
./src/Mobiles/tests/Run-UiTests.ps1 -App All -Feature Admin -TestMethod sentryRecordsNonFatalTestEvent -IncludeSentryReports
```

Each app has a JUnit suite (`FlutterUiTest`, `KotlinUiTest`, `ReactNativeUiTest`, `MAUIUiTest`, `CapacitorUiTest`) composed of the same feature groups. Under `android/app/src/androidTest/java/com/classifiedads/mobile/uitests/`:

| Folder | Coverage |
| --- | --- |
| `features/home/` | App-specific title, home layout, sign-out cancellation, theme/session persistence |
| `features/products/` | Search, unsaved changes, validation, optional CRUD/history |
| `features/files/` | Open Upload file, verify required name validation and cancel without selecting a file |
| `features/users/` | User form validation |
| `features/roles/` | Role form validation; with `-IncludeCrud`, assign a temporary user, view assigned roles, cancel/confirm removal, and clean up fixtures |
| `features/configuration/` | Configuration form validation |
| `features/navigation/` | Resource lists, audit-log refresh, paging, event details and inbox navigation |
| `features/notifications/` | Inbox refresh, paging, read status and optional push delivery |
| `support/` | App launch, selectors, waits, scrolling and diagnostic capture; no test cases |

Use `-Feature` with `Home`, `Products`, `Files`, `Users`, `Roles`, `Configuration`, `Navigation`, `Notifications`, or `Admin` to select a group. The default `All` runs these groups. Select `Biometrics` separately on an enrolled emulator. `-TestMethod` requires a feature group.

The scenarios cover:

- App title: identifies the framework, stays within the screen bounds, and does not overlap the compact theme control.
- Open the left menu, check all eight destinations, then dismiss it without leaving Home. Check the project link on Home and the pinned Sign out button at the bottom of the drawer.
- Verify the footer shows Home, Admin, Notifications and Menu in order, with aligned touch targets. Open the inbox from Notifications, then return Home.
- Notification badges stay inside the bell's bounds, including multi-digit and `99+` counts, without overlapping adjacent actions. The footer check also verifies the exposed badge bounds when unread messages are present.
- Product toolbar buttons have 48dp touch targets and fit within the screen.
- Add and Upload actions stay in the lower-right corner above the footer as record lists scroll. The configuration entry validation test opens the editor with the floating button. Calendar checks Add event and cancels the editor without saving when a writable calendar is available.
- Products, files, users, roles and configuration: navigation, completed API loading, paging/status, and visible API errors.
- Audit logs: open Audit logs from the drawer, load and refresh the page, check equal-width pagination buttons, 12dp spacing and 48dp touch targets, verify disabled Previous on page one, move forward/back when another page exists, and return Home.
- With an empty audit log, verify `No audit logs found.`, `Page 1 · 0 records` and both disabled paging controls. Only the scrolling and event detail scenarios require audit events.
- Open the inbox from the footer bell, refresh it and verify the notification total and paging controls. Connection status belongs in Diagnostics.
- Product editor: required-name validation, Cancel/Save spacing, cancellation without saving.
- Product search: unmatched query, empty-state actions, refresh preserving the query, clearing the filter and returning to page one.
- Unsaved product draft: cancel discarding to keep the draft, confirm discarding, then verify a new editor is empty.
- Submit empty product, file upload, role, user and configuration entry forms. The first validation message, Cancel and Save must be visible together without scrolling. Cancel must restore the list and its floating action.
- Verify the `Sign out of this device?` prompt. Cancel must return to Home with the drawer closed. Relaunch and open Products to confirm the session persists.
- Dark/light appearance and authenticated session persistence across force-stop/relaunch. The theme test restores System afterward.
- Optional CRUD: create a unique product, edit its description, verify update history, delete it and assert its disappearance. Cleanup only confirms deletion when the dialog names that exact fixture. Normal backend audit entries remain.

Tests use visible text/content descriptions, accessibility text entry, bounded waits and fresh queries after recomposition. They intentionally fail when an app is signed out, missing, or unable to reach the API; these are not silently skipped. The opt-in CRUD and PDF export cases are skipped in the default run. Do not interact with the emulator while tests run.

Ordinary scenarios return home to dispose the previous feature's state. Cold launches remain explicit in session/theme persistence checks. This avoids downloading the React Native development bundle for every case. Empty accessibility text is normalized across frameworks; selectors are scoped to the target app so keyboard controls cannot be mistaken for app actions.

The PDF export scenario adds five opt-in checks, one per app, to the existing feature suites. Both CRUD and PDF export require their corresponding opt-in switches. The `Home` group runs 21 checks across all five apps. Biometric scenarios are opt-in and excluded from these totals. Form validation and discard tests do not save records or send account emails. The audit event detail check requires at least one audit event in the backend.

## Results and limitations

On 2026-11-27, the product PDF export check passed for all five apps on Medium_Phone (Android 17), with no skips or failures. Each app opened the share sheet and produced a fresh PDF with valid header and end-of-file markers. Local report: `artifacts/20261127-162642-All-Products/reports/debug/index.html`.

On 2026-11-25, all 21 workspace/home checks passed across Flutter, Kotlin, React Native, MAUI and Capacitor on Medium_Phone (Android 17), with no skips or failures. This includes compact titles/theme controls, home action spacing, theme persistence and sign-out cancellation. Local report: `artifacts/20261125-112459-All-Home/reports/debug/index.html`. The separate biometric lifecycle scenario also passed for each of the five apps; iOS biometrics were not device-tested in this run.

Verified on Medium_Phone (Android 17): the original 33 scenarios passed with `-App All -IncludeCrud`, including temporary-product cleanup in Flutter, Kotlin and React Native. After adding Audit logs and Notifications, all nine navigation checks passed with `-App All -Feature Navigation` (three checks per app, no skips).

MAUI was verified on Medium_Phone (Android 17) on 2026-11-21: the default suite passed all 12 non-destructive scenarios, with the optional CRUD case skipped. A separate `-Feature Products -TestMethod productCreateUpdateHistoryDelete -IncludeCrud` run passed the remaining scenario, including temporary-product cleanup. Testing uncovered and fixed editable-field accessibility labels that were being included in field values. Local HTTPS used the optional localhost-only Debug certificate configuration documented in the MAUI README.

`tests/artifacts/<timestamp>-<app>-<feature>/` contains the Gradle log, JUnit XML, HTML report, screenshots and accessibility trees. Artifacts are ignored by Git and may contain development record data. Screenshots aid diagnosis; the suite asserts control geometry and theme brightness, not pixel-identical rendering across frameworks.

This suite covers Android, including Flutter and React Native on Android. It does not cover iOS, browser login itself, file pickers/uploads, imports or exports other than the opt-in product PDF export, password/email actions, notification delivery, or offline/expired-token handling. Never run optional CRUD against production data. Use disposable development backends/accounts.

Advanced: the independent Gradle project is `tests/android`; it reuses the repository's Kotlin Gradle wrapper. Standard Android Studio/Gradle `connectedDebugAndroidTest` execution and JUnit XML consumption work without the PowerShell wrapper.

Capacitor was verified on Medium_Phone (Android 17) on 2026-11-22 using `-App Capacitor -IncludeCrud`: all 13 shared scenarios passed, with no skips. The run includes theme/session persistence, form validation and spacing, discard protection, product CRUD/history/cleanup, resource lists, audit pagination, and notifications. Local report: `artifacts/20261122-123907-Capacitor-All/reports/debug/index.html`. Its separate browser suite also checks aligned action groups and preserved product searches.

## Biometric login

Enroll an Android emulator fingerprint and sign in normally in each app before running this opt-in group. The runner sends the enrolled fingerprint only when the test requests it; it does not change screen-lock or enrollment settings. Other feature groups do not enable biometrics.

```powershell
./Run-UiTests.ps1 -App All -Feature Biometrics -Fingerprint 1
```

This covers enabling protection, manual locking, cancelling and retrying unlock, background locking, cold-start locking, and disabling protection. A successful run leaves biometrics disabled so the normal authenticated suite can run. If a test fails after enrollment, unlock and disable biometric login before rerunning. The `-Fingerprint` number matches Extended controls (Finger 1 through Finger 10). The runner maps it to the emulator console ID; for fingerprints enrolled directly through the console, supply the raw ID with `-FingerprintId`.
# Mobile push playground coverage

The shared `Admin` feature checks the **Admin** footer shortcut, **Admin → Playgrounds → Notifications → Mobile Push / Web Push / In-App / Email / SMS**, all three levels of Back navigation, required fields, queue refresh, and recent-message history for all five apps. It does not send a message. The `Notifications` feature checks the disabled-configuration explanation and inbox refresh. React Native and Flutter component tests also verify all five channels' payloads without contacting a delivery provider.

```powershell
./Run-UiTests.ps1 -App All -Feature Admin
./Run-UiTests.ps1 -App All -Feature Notifications
```

To verify real Firebase delivery to Android, install push-enabled builds and configure the backend Firebase provider and its credentials, then explicitly opt in:

```powershell
./Run-UiTests.ps1 -App All -Feature Notifications -IncludePushDelivery
```

The live test enables notification permission, registers the installation, queues a uniquely named Mobile Push message, backgrounds the app, and checks for a new Android notification belonging to that app. It also verifies queue history. Each queued message can reach all registered devices belonging to the signed-in user. The test leaves notifications enabled; it does not trigger a Crashlytics crash. Ordinary runs skip live delivery.

To queue one real Web Push notification from an installed mobile app, explicitly opt in:

```powershell
./Run-UiTests.ps1 -App Capacitor -Feature Admin -TestMethod webPushPlaygroundQueuesBrowserNotification -IncludePushDelivery
```

This requires the VAPID provider and a browser subscription belonging to the same user as the mobile session. It verifies queue acceptance and message history; browser display also depends on provider delivery and browser/OS notification permissions. The delivery test is skipped in normal runs without `-IncludePushDelivery`.

Install updated apps and start the updated API/Identity Server first. Apply the existing notification-context migration so the push queue tables exist, and sign in to each app. Actual device delivery requires separately configured Firebase/APNs credentials.

The runner keeps the latest 10 dated artifact runs by default (`-KeepArtifactRuns 20` changes the limit). After successfully copying screenshots to the host, it removes that run's temporary screenshots from the device. Source files, installed apps, and APKs are not part of artifact retention.


### Common mobile interaction contract

All five Android apps use the same feature scenarios. Keep Refresh in the heading and float Add or Upload above the footer on the right. Place secondary actions and the `Search records` field before the list. Show the current page and total together above Previous and Next. Paging actions use 48dp touch targets with 12dp gaps and equal-width columns.

Record cards expose View, Edit, and Delete. Details return with Back; editors use Cancel and Save; destructive confirmations use Cancel and Confirm. Configuration groups use View entries, Edit, and Delete, with Save for their editor. Product exports use Export CSV and Export PDF. Role membership uses Search users, Select <username>, Assign user, and a Confirm/Cancel removal dialog. Audit cards toggle between View event details and Hide event details. Playground validation appears after the form actions.

Feature tests must not branch on app names. Package/activity launch details and framework-specific input or development-runtime handling belong only in the shared device support layer. Native controls can have different accessibility hierarchies, so helpers resolve accessible labels rather than assuming a framework's widget tree.
