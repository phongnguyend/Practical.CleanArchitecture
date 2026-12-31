# Mobile UI tests with Maestro

## Android on GitHub Actions

Run **E2E Mobile Android - Multiple Apps** manually on a trusted branch. Choose Kotlin, Flutter, React Native, Capacitor or MAUI. Each selected app runs in a separate workflow. You can also open an individual app workflow directly.

- Choose **latest** to reuse a successful same-branch APK, or **new** to build only Android first. An individual workflow also accepts a successful build run ID. The manual workflows must exist on the default branch before dispatch.
- Leave authenticated tests enabled for all 12 feature flows. The job starts ModularMonolith and OpenIddict, waits for migrations and API readiness, then signs in with the seeded E2E credentials. Disable this option for a signed-out smoke check only.
- Choose **all**, **failures** or **none** for screenshots. Extract the app's Android screenshots artifact and open index.html. The gallery can include the OpenIddict form, seeded username and a masked password checkpoint when the expected username and Show password control are visible. Raw login logs and automatic failure screenshots are excluded.
- Each job runs on Ubuntu with KVM. The API 33 Google APIs emulator uses Chrome and ADB reverse for ports 44312 and 44367. The runner temporarily overlays the emulator trust store with the existing roots and the job's public HTTPS certificate. This setup requires a disposable rootable emulator and never changes the APK. No Tailscale secrets are needed.

All six apps use the same Maestro steps. Both runners call `authenticated.sh` to run `login.yaml` and the 12 flows in `features/`. The browser flow handles the localhost consent prompt when it appears. The runner retries a driver startup failure once. Before typing, it can recover once by resuming the open form or restarting sign-in after a discovery failure or a stalled browser handoff. It checks a delayed callback without resubmitting credentials. The Android UI Automator tests remain available separately.

When changing controls, keep the accessible names and actions consistent across apps. Record lists use `Search records`. Empty editors show the first required-field message with `Cancel` and `Save` in view. Use `new` for the first run after an app change so an older binary does not expose stale labels.

## iOS simulator tests

The **E2E Mobile iOS** workflows test Flutter, React Native, Capacitor, MAUI and Swift. Kotlin is Android-only. The Android UI Automator suite is unchanged.

### Run from Windows

1. In GitHub Actions choose **E2E Mobile iOS - Multiple Apps** or an individual app's workflow. Open **Run workflow** and select a trusted branch.
2. In **Multiple Apps**, check the apps you want to test. All five are selected by default. Leave authenticated tests enabled for the full suite or clear that checkbox for a signed-out smoke test without Tailscale or a backend.
3. Choose `latest` to reuse each app's newest available simulator archive on the selected branch or `new` to rebuild the selected apps. Individual workflows also accept a numeric Actions run ID to pin a specific build. Allow two concurrent runners per app for authenticated tests.
4. Choose **Capture iOS screenshots** and click **Run workflow**. Download the `<app>-ios-screenshots` artifact from each app's run summary, extract the entire ZIP, and open `index.html` in your browser. The gallery works offline. Select a thumbnail to enlarge it, use the arrow keys to browse, and press Escape to close. Select the caption to open the original PNG.

**Multiple Apps** starts a separate workflow run for each checked app on the selected branch. The runs can proceed in parallel. The launcher reports whether each run started and links to it in the summary. Open the individual runs to see test results, download screenshots, cancel or retry an app.

Each app's job summary links to the selected build and commit. Tests and backend code come from the current workflow checkout, so a reused application can be older than the tests. Use `new` after changing app code if there is no matching build yet. Reuse accepts successful same-repository push or manual builds, including archives from successful manual UI runs. Archives expire after 14 days. If none is available, selection fails before the backend or simulator starts. There is no automatic rebuild.

The **E2E Mobile iOS** workflows run only when started manually. Completing a **Build Mobile** workflow makes its simulator archive available for reuse. Use **Re-run all jobs** to retry a paired run, since the backend and simulator must share the same run attempt.

The macOS runner needs Homebrew and an installed iPhone runtime for the chosen Xcode. MAUI retains the existing `xcode-27` runner with Xcode 27.2. Other apps use macOS 15 with Xcode 26.2.

The macOS runner checks the OpenIddict discovery document, form and assets through the HTTPS tunnel. The backend summary shows method, route and status for discovery, authorization, login and token requests. Readiness checks also issue GETs. Look for a GET to `/connect/authorize` to confirm that the browser reached OpenIddict, then a POST to `/Account/Login` to confirm submission. The summary omits query strings.

The login runner allows five minutes for the Maestro driver and another minute for the first stage to appear. It checks progress every ten seconds, with a four-minute stall limit and a twelve-minute login limit per attempt. Each browser and form wait allows three minutes. If the app reports a discovery transport error or the driver stalls after the consent prompt closes, the runner can relaunch the signed-out app once. A visible login form is reused. Recovery checks for an empty username before typing. Certificate warnings stop sign-in. Callback recovery has a separate 210-second limit and never resubmits credentials.

The smoke test allows five minutes for the iOS driver to start and seven minutes total per Maestro attempt. On timeout or a simulator launch failure with POSIX error 3, it captures the screen if enabled, restarts the simulator and retries once. Assertion failures stop the test immediately. The entire smoke step, including simulator setup and recovery, has a 26-minute limit.

## Screenshot modes

| Mode | Published screenshots |
| --- | --- |
| `all` (default) | Signed-out startup, authentication checkpoints, selected feature screens and dialogs, and eligible failures |
| `failures` | Startup or feature failures, plus authentication checkpoints if login fails. Passing runs produce no gallery. |
| `none` | No screenshot artifact |

Simulator screenshots retry once after a 15-second timeout, with 30 seconds for the retry. A missed capture produces a warning and leaves the test result unchanged.

The gallery groups PNGs by feature with failures first. Artifacts expire after 14 days. The **Authentication** section can include the screen at an early failure before credential entry, the iOS browser prompt, the loading screen after the prompt closes, the OpenIddict form, verified username and filled form before submission. The filled form shows the seeded username. Capture requires the expected username and the **Show password** control indicating a masked password. If iOS does not expose those labels, the filled screenshot is skipped. In `all` mode, **Diagnostics** includes an overview of notification refresh and SignalR, plus the Authentication section showing token status and timestamps. The apps do not display token values. Raw Maestro logs and debug screenshots are excluded. Feature screenshots can show seeded test data. Use only disposable data and choose `none` if it should not be published.

## Private network setup for authenticated runs

Use a dedicated test tailnet with no access to production or developer machines. The runners use the [Tailscale GitHub Action](https://github.com/tailscale/github-action) to register ephemeral devices.

1. Create the tag `tag:mobile-e2e` and a grant allowing that tag to connect to itself on TCP ports 44312 and 44367 only. Remove any broader rules allowing access to or from these test devices. Example policy for an otherwise empty test tailnet:

   ```json
   {
     "tagOwners": { "tag:mobile-e2e": ["autogroup:admin"] },
     "grants": [
       { "src": ["tag:mobile-e2e"], "dst": ["tag:mobile-e2e"], "ip": ["tcp:44312", "tcp:44367"] }
     ]
   }
   ```

2. Create a Tailscale OAuth client with write access to auth keys and only that tag. Store the client ID and secret in **Settings / Secrets and variables / Actions** as `TS_OAUTH_CLIENT_ID` and `TS_OAUTH_SECRET`.
3. Start a manual run with authenticated tests enabled to verify the connection. The UI workflow needs no hosted API, mobile endpoint variables, public tunnels or dedicated login secrets.

## How the jobs work

- Ubuntu uses the same [backend preparation action](../../../../.github/actions/prepare-ui-backend/action.yml) as the web tests. It creates the Docker network, starts SQL Server, RabbitMQ and HTML-to-PDF, generates migrations and builds ModularMonolith and OpenIddict. Aspire starts the migrators and services. The API readiness check signs in as the seeded user and queries protected endpoints.
- Once ready, the backend forwards only its two HTTPS ports through Tailscale. A run-scoped artifact contains startup status, the private runner IP and the public development certificate. The private key stays on Ubuntu.
- macOS runs the signed-out smoke test while Ubuntu prepares the backend. After the smoke test passes, authenticated runs wait for the connection details.
- macOS forwards loopback ports 44312 and 44367 to that runner and checks both services over HTTPS. The new simulator trusts the run's certificate. All clients keep their normal localhost API, SignalR and OpenID Connect URLs.
- The [web credential script](../../../e2e/ui/scripts/prepare-ci-auth.py) reads the same seeded user as web E2E. Credentials are scoped to the login flow. If the browser handoff stalls, the runner checks the pending callback once more without submitting the form again. It requires both the Home heading and Menu. Only the named authentication checkpoints are copied from the temporary login directory. Only fixed status messages appear in the log.
- Ubuntu checks the simulator job status every 10 seconds and starts cleanup as soon as the authenticated tests finish or a simulator step fails. Screenshot uploads can finish independently. Ubuntu stops Aspire and removes the Docker containers, volumes and network. Both jobs have time limits.

## Feature coverage

Both Android and iOS sign in once and run the features in one Maestro session. You can change the [execution order](features/config.yml) at any time.

Each feature reuses the signed-in Home screen when the footer is visible. If a previous feature left another screen, the menu or a confirmation open, the next feature restarts the app with its saved session. Home also tests session persistence across a restart, and Products restarts to clear its search. Maestro can retry a launch once. The session checks run outside that retry. Navigation checks the destination before repeating a missed tap once. The suite never retries a form submission.

The live log prints the name as each feature starts, then its result and duration (for example, `Running roles` followed by `✅ Passed roles (1m 12s)` or `❌ Failed roles (42s)`). The job summary uses the same icons and lists durations from the JUnit report. Failures include the command number and test labels when available. If Maestro loses the command trace, the report shows the last logged step and identifies known simulator errors. A failed, skipped or missing result fails the job. Only named screenshots are published. When screenshots are enabled, the suite saves the final screen of each failed feature, including Diagnostics. If no failure images are available, it tries to capture the simulator once at the end as `suite-end.png`.

| Area | Checks |
| --- | --- |
| Home | Drawer destinations, dismiss, cancel sign-out, session after app restart |
| Products | Empty search, refresh, validation, keep and discard draft, reopen editor |
| Files, Users and Roles | Required fields, cancel invalid forms and return to the list |
| Configuration groups | Open entries, validate required key and return to groups |
| Audit logs | Refresh, expand and collapse available details, pagination when available |
| Inbox and Diagnostics | Refresh, SignalR connection, token metadata, return navigation |
| Notification playgrounds | Reject empty Web Push, Mobile Push, In-App, Email and SMS forms, refresh history |
| Device tools | Calendar, Contacts, Location, Media and signature preview |
| Error reporting | Check Crashlytics and Sentry controls without sending reports or triggering crashes |

The suite does not create or delete business records, send messages, mark inbox items read or grant device permissions. Android UI Automator retains its separate write, native-device and delivery tests.

## Run from a Mac

Install the [Maestro CLI](https://docs.maestro.dev/maestro-cli/how-to-install-maestro-cli) and install the simulator app on a fresh booted simulator. Run from this directory, using the installed bundle ID.

```bash
export MAESTRO_APP_ID=com.classifiedads.mobile.flutter
maestro test startup.yaml
# With MAESTRO_USERNAME and MAESTRO_PASSWORD supplied securely and the login screen open
maestro test login.yaml
maestro test features
# Or run one feature after signing in
maestro test features/products.yaml
```

The shared selectors use English UI labels.
