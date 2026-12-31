"""Run Android and iOS login flows without printing raw UI content or credentials."""
import json
import os
import re
import shutil
import signal
import subprocess
import time
from dataclasses import dataclass
from pathlib import Path
from tempfile import TemporaryDirectory
from typing import Optional

from gallery import AUTH_CAPTURES
from screenshot import capture
from startup import DRIVER_SECONDS

LOGIN_SECONDS = 720
STALL_SECONDS = 240
RECOVERY_SECONDS = 210
ROOT = Path(__file__).parent
START = "login.yaml"
FORM = "shared/login-form.yaml"
BROWSER = "shared/browser-login.yaml"
RESPONSE = "shared/login-response.yaml"
BROWSER_WAITS = {
    "OIDC: wait for browser", "OIDC: wait for OpenIddict",
    "OIDC: wait for username field", "OIDC: wait for password field", "OIDC: verify login form",
}
PROMPT_STAGES = {
    "OIDC: tap Continue", "OIDC: retry localhost Continue", "OIDC: verify localhost prompt closed",
}


@dataclass
class LoginResult:
    success: bool
    submitted: bool
    screen: str
    reason: str
    startup_failed: bool
    retry_driver: bool
    recovery_flow: Optional[str]


def pre_input_recovery(last, seen, timed_out, screen):
    text = screen.casefold()
    if "welcome to classified ads" in text:
        return None
    # A trust warning requires a configuration fix. Never click through one.
    if any(marker in text for marker in ("err_cert_", "connection is not private", "certificate")):
        return None
    if any(marker in text for marker in ("remember me", "forgot password", "username")):
        return BROWSER
    # AppAuth discovery runs before the browser exists. Reattaching to a
    # browser in that state only repeats the same wait on the native alert.
    if last in ("OIDC: verify discovery connection", "OIDC: verify browser connection") or any(
        marker in text for marker in ("discovery document", "tls error", "secure connection to fail")
    ):
        return START
    # After a hard stall during the transition, the old browser sheet can
    # remain unresponsive even to a new driver. Resume a usable form above.
    if timed_out and last == "OIDC: wait for OpenIddict" and "OIDC: verify localhost prompt closed" in seen:
        return START
    if last in BROWSER_WAITS or (timed_out and last in PROMPT_STAGES):
        return BROWSER
    return None


def diagnosis(screen):
    # Only report known states. The UI tree can contain credentials and callback URLs.
    text = screen.casefold()
    for keywords, message in (
        (("invalid username or password",), "OpenIddict rejected the submitted credentials."),
        (("fill out this field", "required field", "please fill in"), "A required login field is empty."),
        (("two-factor authentication", "authenticator code"), "OpenIddict requested a second factor."),
        (("welcome to chrome", "use without an account"), "Chrome first-run setup is blocking sign-in."),
        (("save password", "save this password"), "The password prompt is still open."),
        (("open in \u201cclassified ads", "open this page in"), "iOS is waiting for the application callback."),
        (("required entitlement", "getvaluewithkeyasync", "deletevaluewithkeyasync", "setvaluewithkeyasync", "errsecmissingentitlement"), "Keychain access failed. Rebuild the simulator app."),
        (("invalid_request", "invalid_client", "invalid_grant"), "OpenIddict returned a protocol error."),
        (("net::err_cert", "connection is not private", "certificate"), "The device could not establish a trusted TLS connection."),
        (("tls error", "ssl error", "secure connection", "tls handshake"), "The device reported a TLS connection failure."),
        (("err_connection_refused", "err_connection_reset", "network request failed", "network connection was lost", "connection refused", "timed out"), "A network request failed during sign-in."),
        (("discovery document", "fetchdiscoveryasync"), "The app could not load OpenID discovery."),
        (("wants to use", "wants to sign in"), "iOS is still displaying the browser sign-in prompt."),
        (("server stopped responding",), "Safari reported that the server stopped responding."),
        (("cannot open the page", "could not connect", "connection failure"), "The browser could not reach the service."),
        (("forgot password", "remember me"), "The OpenIddict login form is visible."),
        (("sign-in was cancelled", "authentication did not complete"), "The authentication session was cancelled or failed."),
        (("dismiss error",), "The app displayed an error before sign-in completed."),
        (("your workspace, anywhere",), "The app is on the signed-out screen."),
        (("welcome to classified ads",), "Home appeared after Maestro failed."),
    ):
        if any(keyword in text for keyword in keywords):
            return message
    return "No recognized sign-in screen. Check the last OIDC stage."


def failed_screen(directory):
    # Search only failed-step UI snapshots. The command text itself contains
    # expected labels, credentials and regexes that would produce false diagnoses.
    for path in Path(directory).rglob("commands*.json"):
        try:
            commands = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        if not isinstance(commands, list):
            continue
        for command in reversed(commands):
            if not isinstance(command, dict):
                continue
            metadata = command.get("metadata") or command
            if not isinstance(metadata, dict) or metadata.get("status") != "FAILED":
                continue
            error = metadata.get("error")
            if isinstance(error, dict):
                tree = error.get("hierarchyRoot") or error.get("viewHierarchy")
                if tree:
                    return json.dumps(tree, ensure_ascii=False)
    return ""


def save_checkpoints(directory, target):
    # Never copy automatic failure screenshots, logs or command metadata.
    try:
        target.mkdir(parents=True, exist_ok=True)
        for name in AUTH_CAPTURES:
            for image in Path(directory).rglob(f"auth-{name}.png"):
                if image.is_file() and not image.is_symlink() and image.stat().st_size:
                    shutil.copyfile(image, target / f"{name}.png")
                    break
    except OSError:
        print("::warning::Could not save authentication screenshots.", flush=True)


def run_flow(device, flow, seconds, credentials, checkpoints=None):
    android = os.environ.get("MOBILE_PLATFORM") == "android"
    sequence = [START, BROWSER, FORM, RESPONSE]
    files = sequence[sequence.index(flow):]
    stages = [stage for name in files for stage in re.findall(r'label: "(OIDC: [^"]+)"', (ROOT / name).read_text(encoding="utf-8"))]
    with TemporaryDirectory(prefix="maestro-login-") as directory:
        process = subprocess.Popen(
            [*device, "test", "--test-output-dir", directory, "--debug-output", directory, flow],
            env=dict(os.environ, **credentials), cwd=ROOT,
            stdout=subprocess.PIPE, stderr=subprocess.STDOUT, start_new_session=True,
            text=True, errors="replace",
        )
        # communicate() retains partial output across timeouts. Print only
        # known labels, never Maestro output containing typed credentials.
        started = progress = time.monotonic()
        # Each Maestro invocation may need a fresh driver. Start the
        # flow budget only when the first known command appears.
        deadline = started + DRIVER_SECONDS + 60
        seen = set()
        last = None
        timed_out = False
        while True:
            try:
                output, _ = process.communicate(timeout=10)
                finished = True
            except subprocess.TimeoutExpired as error:
                output = error.output or b""
                if isinstance(output, bytes):
                    output = output.decode(errors="replace")
                finished = False
            for line in output.splitlines():
                for stage in stages:
                    if stage not in seen and stage in line:
                        progress = time.monotonic()
                        if not seen:
                            deadline = progress + seconds
                        seen.add(stage)
                        print(stage, flush=True)
                        last = stage
            if finished:
                break
            now = time.monotonic()
            if now >= deadline or (seen and now - progress >= STALL_SECONDS):
                timed_out = True
                print(f"::warning::Maestro sign-in timed out after {int(now - started)}s "
                      f"({int(now - progress)}s without a new stage).", flush=True)
                try:
                    os.killpg(process.pid, signal.SIGKILL)
                except ProcessLookupError:
                    pass
                # Include any final labels flushed as the driver stopped. A stale
                # pre-login label must never authorize replaying credential entry.
                output, _ = process.communicate(timeout=10)
                seen.update(stage for stage in stages if stage in output)
                break

        success = not timed_out and process.returncode == 0
        screen = "" if success else failed_screen(directory)
        submitted = not seen.isdisjoint({"OIDC: submit login", "OIDC: wait for login response",
                                        "OIDC: wait for app callback or Home"})
        # Recheck the final buffered stages before permitting any login recovery.
        before_input = False
        if flow == START and not success and last:
            first_input = stages.index("OIDC: enter username")
            before_input = seen.isdisjoint(stages[first_input:])
        if checkpoints is not None:
            save_checkpoints(directory, checkpoints)
            if before_input and not timed_out and not android:
                capture(os.environ["SIMULATOR_UDID"], checkpoints / "00-before-credentials.png")
        driver_timeout = not seen and any(marker in output.casefold() for marker in (
            "iosdrivertimeoutexception", "ios driver not ready in time",
            "androiddrivertimeoutexception", "android driver not ready in time",
            "unable to start instrumentation", "failed to start maestro driver",
        ))
        if driver_timeout:
            platform = "Android" if android else "iOS"
            reason = f"Maestro timed out starting the {platform} driver."
        elif last:
            reason = f"Last stage was '{last}'."
        else:
            reason = "Maestro stopped before reporting its first login stage."
        recovery = None
        if before_input and not driver_timeout:
            recovery = pre_input_recovery(last, seen, timed_out, screen)
        return LoginResult(
            success=success,
            submitted=submitted,
            screen=screen,
            reason=reason,
            retry_driver=driver_timeout,
            startup_failed=driver_timeout or (timed_out and not seen),
            recovery_flow=recovery,
        )


def main():
    android = os.environ.get("MOBILE_PLATFORM") == "android"
    device = ["maestro"] if android else ["maestro", "--device", os.environ["SIMULATOR_UDID"]]
    credentials = {
        "MAESTRO_USERNAME": os.environ.pop("E2E_USERNAME"),
        "MAESTRO_PASSWORD": os.environ.pop("E2E_PASSWORD"),
    }
    credentials["MAESTRO_USERNAME_PATTERN"] = re.escape(credentials["MAESTRO_USERNAME"])
    checkpoints = None
    if os.environ.get("SCREENSHOT_MODE") in ("all", "failures"):
        checkpoints = Path(os.environ["RUNNER_TEMP"]) / ("android-screens" if android else "ios-screens") / "authentication"
        credentials["MAESTRO_CAPTURE_LOGIN"] = "true"
    terminal = ("invalid username or password", "two-factor authentication", "authenticator code",
                "fill out this field", "sign-in was cancelled", "required entitlement")
    result = run_flow(device, START, LOGIN_SECONDS, credentials, checkpoints)
    if result.retry_driver and not result.screen:
        print("OIDC: retrying driver startup once before sign-in", flush=True)
        result = run_flow(device, START, LOGIN_SECONDS, credentials, checkpoints)
    if result.recovery_flow and not any(message in result.screen.casefold() for message in terminal):
        recovery = dict(credentials, MAESTRO_RESUME_BROWSER="true")
        if result.recovery_flow == START:
            print(f"OIDC: restarting sign-in once before credential entry. {result.reason}", flush=True)
            recovery["MAESTRO_RESTART_LOGIN"] = "true"
        else:
            print("OIDC: reconnecting once to the open browser before entering credentials", flush=True)
        result = run_flow(device, result.recovery_flow, LOGIN_SECONDS, recovery, checkpoints)
    if result.success:
        return

    screen = result.screen
    reason = result.reason
    startup_failed = result.startup_failed
    if result.submitted and not any(message in screen.casefold() for message in terminal):
        print("OIDC: checking the existing browser session without resubmitting", flush=True)
        callback = run_flow(device, RESPONSE, RECOVERY_SECONDS, {})
        if callback.success:
            return
        screen = callback.screen or screen
        startup_failed = callback.startup_failed
        reason += f" Callback recovery failed. {callback.reason}"

    if checkpoints is not None and checkpoints.is_dir():
        (checkpoints / "failed").touch()
    if not screen and startup_failed:
        raise SystemExit(f"::error::Sign-in failed. {reason}")
    if not screen:
        try:
            tree = subprocess.run(
                [*device, "hierarchy"], capture_output=True, text=True,
                errors="replace", timeout=90, check=True,
            )
            screen = tree.stdout
        except subprocess.TimeoutExpired:
            raise SystemExit(f"::error::Sign-in failed. {reason} Screen inspection also timed out after 90 seconds.")
        except subprocess.CalledProcessError as error:
            raise SystemExit(f"::error::Sign-in failed. {reason} Maestro hierarchy exited with code {error.returncode}.")
    # Safari can submit from the keyboard before the explicit Login tap.
    # Verify Home and Menu even when Home was only found by the later inspection.
    if not result.submitted and "welcome to classified ads" in screen.casefold():
        print("OIDC: verifying early return to Home without resubmitting", flush=True)
        callback = run_flow(device, RESPONSE, RECOVERY_SECONDS, {})
        if callback.success:
            if checkpoints is not None:
                (checkpoints / "failed").unlink(missing_ok=True)
            return
        raise SystemExit(f"::error::Home appeared but navigation verification failed. {callback.reason}")
    raise SystemExit(f"::error::Sign-in failed. {reason} {diagnosis(screen)}")


if __name__ == "__main__":
    main()
