# iOS simulator tests with Maestro

The four **E2E Mobile iOS** workflows test Flutter, React Native, Capacitor and MAUI. Kotlin is Android-only. The Android UI Automator suite is unchanged.

## Run from Windows

1. In GitHub Actions choose **E2E Mobile iOS - Flutter**, **React Native**, **Capacitor** or **MAUI**.
2. Select **Run workflow** on a trusted branch. Keep **Start the disposable backend and run authenticated feature tests** checked for the full suite. Clear it for a signed-out smoke test without Tailscale or a backend.
3. Leave **Simulator build** set to `latest` to reuse the newest available simulator archive on the selected branch. Enter a numeric Actions run ID (the number after `/actions/runs/` in the URL) to pin a build, or enter `new` to build iOS from the selected revision. Allow two concurrent runners for authenticated tests.
4. Choose **Capture iOS screenshots**. Download the **<app>-ios-screenshots** artifact from the run summary, extract the entire ZIP, and open `index.html` in your browser. The gallery works offline. Select a thumbnail to enlarge it, use the arrow keys to browse, and press Escape to close. Select the caption to open the original PNG.

The job summary links to the selected run and commit. Tests and backend code come from the current workflow checkout, so a reused application can be older than the tests. Use `new` after changing app code if there is no matching build yet. Reuse accepts successful same-repository push or manual builds, including archives from successful manual UI runs. Archives expire after 14 days. If none is available, selection fails before the backend or simulator starts. There is no automatic rebuild.

The **Build Mobile** workflows only build, package and run their existing framework checks. After a successful push build on the default branch, a separate UI workflow downloads that run's simulator archive and runs the smoke test. Set the Actions repository variable `MOBILE_IOS_E2E_AUTO=true` to include authenticated tests on those runs. Pull request builds never trigger a privileged follow-up. Use **Re-run all jobs** to retry a paired run, since the backend and simulator must share the same run attempt.

The macOS runner needs Homebrew and an installed iPhone runtime for the chosen Xcode. MAUI retains the existing `xcode-27` runner with Xcode 27.2. Other apps use macOS 15 with Xcode 26.2.

## Screenshot modes

| Mode | Published screenshots |
| --- | --- |
| `all` (manual default) | Signed-out startup, selected feature screens and dialogs, and eligible failures |
| `failures` (automatic default) | Startup or feature failure only. Passing runs produce no gallery. |
| `none` | No screenshot artifact |

The gallery groups PNGs by feature with failures first. Artifacts expire after 14 days. Sign-in credentials, the Diagnostics flow, and raw Maestro logs and debug screenshots are excluded. Feature screenshots can show seeded test data. Use only disposable data and choose `none` if it should not be published.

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
3. Run an authenticated test manually before enabling automatic authenticated runs. The UI workflow needs no hosted API, mobile endpoint variables, public tunnels or dedicated login secrets.

## How the jobs work

- Ubuntu uses the same [backend preparation action](../../../../.github/actions/prepare-ui-backend/action.yml) as the web tests. It creates the Docker network, starts SQL Server, RabbitMQ and HTML-to-PDF, generates migrations and builds ModularMonolith and OpenIddict. Aspire starts the migrators and services. The API readiness check signs in as the seeded user and queries protected endpoints.
- Once ready, the backend forwards only its two HTTPS ports through Tailscale. A run-scoped artifact contains startup status, the private runner IP and the public development certificate. The private key stays on Ubuntu.
- macOS forwards loopback ports 44312 and 44367 to that runner and checks both services over HTTPS. The new simulator trusts the run's certificate. All clients keep their normal localhost API, SignalR and OpenID Connect URLs.
- The [web credential script](../../../e2e/ui/scripts/prepare-ci-auth.py) reads the same seeded user as web E2E. Credentials are scoped to the login flow. Capture checkpoints begin after successful sign-in.
- The simulator job signals completion even when tests fail. Ubuntu stops Aspire and removes the Docker containers, volumes and network. Both jobs have time limits.

## Feature coverage

Each file under `features/` starts and ends on Home. The runner signs in once and lists results by feature in the job summary. It stops on failure to avoid carrying an unexpected screen into the next feature.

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
for flow in features/*.yaml; do
  maestro test "$flow" || break
done
```

The shared selectors use English UI labels.
