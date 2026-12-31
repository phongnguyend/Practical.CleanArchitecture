# Dependency installation

- Do not use `--force` or `--legacy-peer-deps` with `npm install` unless the user explicitly requests it.

# Coding conventions

- Always use braces for control-flow bodies, even when the body contains only one statement. This applies to `if`, `else if`, `else`, `for`, `foreach`, `while`, `do`, and similar constructs in languages that support braces.
- Put the body on separate lines rather than writing a single-line control-flow statement. Follow the surrounding language's brace placement style.
- Never compress a braced block onto one line, such as `if (condition) { DoSomething(); return; }`. Put each statement on its own line. In C#, put opening and closing braces on separate lines as well. Preferred C# formatting:

```csharp
if (context.User.Identity?.IsAuthenticated != true)
{
    context.Response.StatusCode = 401;
    return;
}
```

- In C#, separate each property declaration from the next with one blank line, including auto-properties.
- Follow the applicable `.editorconfig` for C# using directives. This repository sets `dotnet_sort_system_directives_first = false`: sort namespace imports alphabetically without a separate System-first group.
- Sort by namespace, not the complete `using ...;` line. Put a parent namespace before its children (for example, `System` before `System.Threading`, and `Microsoft.EntityFrameworkCore` before `Microsoft.EntityFrameworkCore.Infrastructure`). The trailing semicolon must not affect ordering.
- Insert new using directives in their correct position. Preserve aliases, `using static`, conditional directives, and attached comments; do not blindly sort whole import blocks. Check using order in every added or modified C# file before finishing.
- Apply convention to new and modified code, including tests.

# Temporary diagnostic files

- Store temporary build, test, and troubleshooting logs in the existing repository-root `.tmp` folder. Do not scatter `.log` files across project folders or create another folder for temporary diagnostic logs.
- Remove temporary diagnostic files created for a task after verification when they are no longer needed. Preserve unrelated files and existing test-runner report locations.

# Mobile UI consistency and shared tests

- When adding or changing a shared feature, review Kotlin, Swift, Flutter, React Native, MAUI, and Capacitor together. Keep screen structure, navigation, action placement, visible labels, accessible names, validation messages, and behavior consistent across apps.
- Use the same [Maestro flows](src/Mobiles/tests/maestro/README.md), interaction steps, and assertions on Android and iOS. If an app requires a different selector or an extra step, fix the app first. Avoid app-specific or OS-specific branches, alternative labels, and coordinate-based workarounds for app controls.
- Keep platform-specific setup in the device runners. Handle system prompts in shared flows only when the prompt is visible.
- For example, use `Search records` for record searches. After submitting an empty editor, keep the first validation message, `Cancel`, and `Save` visible together on small screens.
- Verify changes with the affected shared flows across all supported apps and platforms. Use builds that include the UI changes and report any combinations you could not verify.

# Local mobile builds and UI tests

- Build only one mobile project at a time. Wait for its build process to finish before starting another mobile build, including builds started in background sessions.
- Do not run emulator UI tests while a mobile native build is running. Run tests for one app at a time after builds finish.
- Avoid overlapping mobile builds with other resource-intensive builds or test suites on the local PC. Lightweight source inspection and edits may continue while a build runs.
- Reuse existing build outputs and incremental caches when possible. Do not start duplicate builds or clean/rebuild projects without a specific reason.
- These limits apply to work on the local PC; independent GitHub Actions runners may build projects in parallel.

## Local mobile build feature defaults

- For local Flutter, Kotlin, React Native, MAUI, and Capacitor builds, enable Firebase Crashlytics, Sentry, and mobile push by default unless the user or a more specific build instruction explicitly disables any of them. Do not change CI or cloud-build defaults.
- Prepare and validate each app's platform-specific Firebase client configuration before building. Use `python src/Mobiles/tools/prepare_firebase.py --app <App> --platform <Platform> --require-config` with `MOBILE_PUSH_ENABLED=true`, and apply the app-specific build flags documented in [src/Mobiles/FIREBASE.md](src/Mobiles/FIREBASE.md). Keep Crashlytics enabled unless explicitly disabled.
- Sentry is configured through each app's ignored `src/Mobiles/<App>/sentry.config.json` (copy it from `sentry.config.json.sample` if missing). Keep `SENTRY_ENABLED` true with the app's client DSN, and apply the app-specific build steps in [src/Mobiles/SENTRY.md](src/Mobiles/SENTRY.md), such as Flutter's `--dart-define-from-file=sentry.config.json`. Sentry starts in any build type once configured; keep that behavior and do not force it on when the configuration is disabled or missing. Never put the upload auth token in app settings or commit it, and do not commit `sentry.config.json`.
- If a required Firebase or Sentry client configuration is missing or invalid, stop and report the blocker; do not silently fall back to a build with push, Crashlytics, or Sentry disabled. Never bundle or commit Firebase service-account credentials.
- Enabling push in a build does not authorize sending notifications. Run UI tests with `-IncludePushDelivery` only when the user explicitly requests live delivery; those tests can notify all devices registered to the signed-in account.
- Enabling Crashlytics or Sentry in a build does not authorize sending reports. Run UI tests with `-IncludeCrashlyticsReports` or `-IncludeSentryReports` only when the user explicitly requests it, and never trigger the test crash actions unless asked.
