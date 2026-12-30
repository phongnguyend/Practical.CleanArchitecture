# Sentry for mobile apps

Sentry is optional in Kotlin, Flutter, React Native, MAUI, Swift, and Capacitor. It is independent of Firebase Crashlytics: either provider, both, or neither can be configured. No Sentry account is required to build or run the apps. Missing configuration leaves Sentry uninitialized.

## Create projects later

Create one Sentry project per framework (Kotlin/Android, Flutter, React Native, .NET MAUI, Swift/iOS, and Capacitor/React). Android and iOS can share the framework project's DSN. Kotlin has only an Android target.

Record each project's **client DSN**, organization slug, and project slug. The client DSN is public app configuration. The **organization auth token** is a build secret for symbol uploads: never put it in app settings, source control, or `EXPO_PUBLIC_*` variables.

## Local configuration

Each app folder contains a committed `sentry.config.json.sample`. Copy it to the ignored `sentry.config.json` and edit the values:

```powershell
Copy-Item src/Mobiles/Flutter/sentry.config.json.sample src/Mobiles/Flutter/sentry.config.json
```

Repeat for `Kotlin`, `ReactNative`, `MAUI`, `Swift`, or `Capacitor` using that folder. Then replace the placeholder DSN with the project's HTTPS client DSN (`https://PUBLIC_KEY@HOST/PROJECT_ID`) and adjust `SENTRY_ENVIRONMENT` and `SENTRY_RELEASE`:

```json
{
  "SENTRY_ENABLED": true,
  "SENTRY_DSN": "https://PUBLIC_KEY@HOST/PROJECT_ID",
  "SENTRY_ENVIRONMENT": "development",
  "SENTRY_RELEASE": "mobile-flutter@1.0.0+1"
}
```

The file holds only four public settings: `SENTRY_ENABLED`, `SENTRY_DSN`, `SENTRY_ENVIRONMENT`, and `SENTRY_RELEASE`. Never add upload credentials. Set `SENTRY_ENABLED` to `false` (or delete the file) to disable reporting. Rebuild after changing settings.

`tools/prepare_sentry.py` is retained for the GitHub Actions workflows, which generate the same file from repository secrets and variables. It is not needed for local configuration.

| App | How configuration reaches the app | When reporting runs |
| --- | --- | --- |
| Kotlin | Gradle generates BuildConfig constants from the JSON | Configured builds of any type |
| Flutter | Pass `--dart-define-from-file=sentry.config.json` to `flutter build` | Configured builds of any type |
| React Native | Expo app config includes public settings in `extra.sentry` | Configured native builds of any type; rebuild the native app after adding the SDK |
| MAUI | The optional JSON is embedded in the app assembly | Configured builds of any configuration |
| Capacitor | Vite injects the public configuration at build time | Configured production web bundles running inside the native app; includes bundled debug APKs |

Flutter's Firebase and Sentry define files can be used together:

```powershell
flutter build apk --release --dart-define-from-file=firebase-defines.json --dart-define-from-file=sentry.config.json
```

For React Native, run `npx expo prebuild --platform android --no-install` or the equivalent iOS command before building. The Sentry Expo plugin is enabled when configuration is enabled. Metro uses Sentry's configuration for JavaScript debug IDs. This requires a native build, not Expo Go.

For Capacitor, run `npm run build` then `npx cap sync`. Both Android and iOS plugin registrations are included.

Keep Capacitor's `@sentry/capacitor` and `@sentry/react` versions pinned exactly and update them together. The Capacitor SDK's install check rejects version ranges for its React sibling, even when the lockfile resolves to the required version. The current compatible pair is `@sentry/capacitor@4.6.0` and `@sentry/react@10.76.2`.

Upload integrations are guarded by the presence of all required upload settings. React Native also accepts `SENTRY_DISABLE_AUTO_UPLOAD=true` to explicitly skip uploads; rerun prebuild after changing upload settings. Keep reporting disabled for ordinary UI automation; use a separate development Sentry project for deliberate reporting checks.

## GitHub Actions

All six mobile build workflows prepare optional configuration. Missing secrets remain valid, including fork pull requests. Existing Android/iOS jobs remain independent.

Repository secrets:

- `SENTRY_KOTLIN_DSN`
- `SENTRY_FLUTTER_DSN`
- `SENTRY_REACTNATIVE_DSN`
- `SENTRY_MAUI_DSN`
- `SENTRY_CAPACITOR_DSN`
- `SENTRY_AUTH_TOKEN` (organization upload token)

Repository variables:

- `SENTRY_ORG`
- `SENTRY_KOTLIN_PROJECT`, `SENTRY_FLUTTER_PROJECT`, `SENTRY_REACTNATIVE_PROJECT`, `SENTRY_MAUI_PROJECT`, `SENTRY_CAPACITOR_PROJECT`
- `SENTRY_ENVIRONMENT` (defaults to `ci`)

CI releases are `mobile-<framework>@<git SHA>`. Symbol uploads require the token, organization, and matching project variable. Upload failures with supplied credentials fail the build so broken symbolication is visible. Configuring a DSN does not change the workflow's build type; debug artifacts report as well, so use a development Sentry project for them.

### React Native Expo cloud builds

The manual Expo workflow includes the public JSON in the EAS archive. Also configure `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, and `SENTRY_PROJECT` in the Expo **preview** environment used by `eas.json`. The GitHub runner's environment is not automatically forwarded to cloud workers. Keep the token secret. Set `SENTRY_DISABLE_AUTO_UPLOAD=true` in that Expo environment if you intentionally omit upload credentials, or `false` when uploads are configured. The Sentry Expo plugin and Metro integration handle native symbols and JavaScript source maps in cloud builds.

## Debug symbols

- Kotlin: Sentry Gradle plugin uploads R8/ProGuard mappings and native symbols when credentials are available. Current debug builds are not minified.
- Flutter: Sentry Gradle plugin handles Android mappings; `dart run sentry_dart_plugin` uploads available Dart/native debug files after the build. Source-code upload is disabled. If adding obfuscation, preserve `--split-debug-info` output and configure the Dart symbol map as described in Sentry's guide.
- React Native: the Expo plugin adds native build upload steps; Metro supplies JavaScript debug IDs.
- Capacitor: the Vite plugin generates and uploads hidden source maps, then removes `.map` files before packaging. The iOS workflow uploads available native debug files. Android is currently not minified.
- MAUI: CI uploads available managed PDBs and native debug files from `App/bin/Release` and `App/obj/Release` (including trimmed PDBs and native build outputs) using the pinned Sentry CLI.

Simulator/debug builds do not generate all symbols available in signed device releases. Retain the matching release symbols when adding store deployment workflows.

## Errors and privacy

All five apps share the same reporting contract:

- Sentry starts only when `SENTRY_ENABLED` is true, a DSN is present, and the build is configured, in any build type (Capacitor additionally requires a native platform, so browser previews do not report). The environment defaults to `development`; the release is optional.
- Options are identical: no default PII, zero breadcrumbs, zero tracing sampling, and a `beforeSend` filter that removes user, request, message, breadcrumbs and extras and reduces each exception value to its type name while keeping stack frames. MAUI cannot clear extras (the .NET event exposes them read-only), but the app never attaches any.
- The explicit record helper ignores cancellations (`CancellationException`, `AbortError`, `OperationCanceledException`; Dart has no equivalent). It sends the original error to Sentry, where the filter scrubs it, and a type-name-only copy with the stack to Crashlytics. Unhandled errors reach Sentry through its automatic handlers and Crashlytics through the app's handlers, never twice.
- The Crashlytics and Sentry playgrounds offer the same actions and messages. Both test crashes are available in any build where their provider is active. Test events use the exception type `SentryPlaygroundTestException`.

Known differences: Capacitor's JavaScript errors reach Crashlytics as non-fatal events with a fixed `Unhandled <source> failure` message, and caught React failures are forwarded to Sentry explicitly because the error boundary hides them from its global handlers. The Sentry test crash is a JVM exception in Kotlin, a managed crash in MAUI, and a native crash through `nativeCrash()` elsewhere.

Automatic SDK handlers capture unhandled errors. Existing explicit error-reporting helpers also send unexpected caught failures to Sentry when enabled. Firebase automatic-handler forwarding avoids calling Sentry's explicit helper a second time. If both providers are enabled, each dashboard can receive the same failure by design.

Reporting starts with error monitoring only: tracing sampling is zero, replay is not enabled, default PII collection is off, and breadcrumb capacity is zero. Application-level event filters remove user/request/message data and replace exception messages while preserving stack frames. Native crash reports in hybrid SDKs do not necessarily pass through JavaScript or Dart filters: configure Sentry server-side scrubbing as well, and never include credentials or user input in native exception messages. This integration does not attach account identities or API bodies.

## Verification after provisioning

1. Build a configured app (any build type) against a development Sentry project, with matching upload settings.
2. Open **Admin → Playgrounds → Sentry** and select **Record non-fatal test event**. The app captures a synthetic `SentryPlaygroundTestException` exception with no user input; confirm one event and readable stack frames in Sentry. The playground reports "Sentry is not enabled for this build." and keeps both buttons disabled unless Sentry initialized, which only happens when the build has an enabled configuration with a DSN (not browser previews). Alternatively, invoke the app's caught-error helper with a fixed, non-sensitive test exception.
3. In the same playground, select **Trigger test crash**, confirm, then relaunch the app so the pending crash uploads. Kotlin throws an uncaught `SentryPlaygroundTestCrashException`; Flutter, React Native, and Capacitor call the SDK's `nativeCrash()`; MAUI calls `SentrySdk.CauseCrash(CrashType.Managed)`. Because this button exists in any build where Sentry is active, only use it against a development Sentry project and do not hand builds with it to end users. Native crash reports may bypass the JavaScript/Dart event filters. Do not include intentional crashes in the regular UI suite.
4. Verify both providers separately if enabling Sentry and Crashlytics together.
5. Rebuild without configuration and confirm normal startup and UI tests still pass.

Local compilation and mocked tests cannot prove dashboard delivery or symbol upload. Those checks need your Sentry project information.

Official setup references: [Android](https://docs.sentry.io/platforms/android/), [Flutter](https://docs.sentry.io/platforms/dart/guides/flutter/), [Expo](https://docs.expo.dev/guides/using-sentry/), [MAUI](https://docs.sentry.io/platforms/dotnet/guides/maui/), [Capacitor](https://docs.sentry.io/platforms/javascript/guides/capacitor/), [Flutter symbols](https://docs.sentry.io/platforms/dart/guides/flutter/debug-symbols/dart-plugin/).

## Implementation verification (2026-11-22)

- Android builds passed for Kotlin, Flutter (x86_64 debug), MAUI (Release), and Capacitor.
- Kotlin: 6 unit tests passed. Flutter: analyzer and 12 tests passed. MAUI: 11 tests passed.
- React Native: TypeScript, lint, 10 contract/config tests, and 10 Jest tests passed. Expo Android prebuild and Sentry Java compilation passed. Full APK and isolated Sentry native-library packaging were blocked by the documented Windows CMake/Ninja path-length limit in this checkout (worklets and Sentry C++ object paths). A full native build still needs verification in the Linux CI job or a physically shorter checkout.
- Capacitor: TypeScript, lint, 10 unit tests, and 16 browser UI tests passed.
- Four shared Sentry configuration tests passed; all six workflow YAML files were checked.
- iOS compilation was not run on this Windows host. Event delivery, symbol uploads, and simultaneous native crash delivery to both providers remain unverified until Sentry projects and credentials are supplied.

## Swift

Use `SENTRY_SWIFT_DSN` and `SENTRY_SWIFT_PROJECT` for the [Swift app](Swift/README.md). The simulator build uploads debug symbols when the shared upload token and organization are configured.
