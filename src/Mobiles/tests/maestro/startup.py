"""Bound the signed-out Maestro flow, including driver startup and launchApp."""
import os
import signal
import subprocess
import sys
from pathlib import Path

from screenshot import capture

DRIVER_SECONDS = int(os.environ.get("MAESTRO_DRIVER_STARTUP_TIMEOUT", "300000")) // 1000
# Allow time for app launch and the signed-out screen after XCTest starts.
STARTUP_SECONDS = DRIVER_SECONDS + 120


def startup(simulator, failures, mode):
    for attempt, filename in enumerate(("startup.png", "startup-retry.png"), 1):
        print(f"Starting Maestro sign-in check (attempt {attempt}/2)", flush=True)
        process = subprocess.Popen(
            ["maestro", "--device", simulator, "test", "startup.yaml"],
            env=dict(os.environ, MAESTRO_DRIVER_STARTUP_TIMEOUT=str(DRIVER_SECONDS * 1000)),
            start_new_session=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
            text=True, errors="replace",
        )
        try:
            output, _ = process.communicate(timeout=STARTUP_SECONDS)
        except subprocess.TimeoutExpired:
            # Stop the CLI wrapper and its Java process before restarting the simulator.
            try:
                os.killpg(process.pid, signal.SIGKILL)
            except ProcessLookupError:
                pass
            output, _ = process.communicate(timeout=10)
            reason = f"Maestro startup timed out after {STARTUP_SECONDS}s"
        else:
            if process.returncode == 0:
                print(output, flush=True)
                return
            reason = None
            if "IOSDriverTimeoutException" in output or "iOS driver not ready in time" in output:
                reason = f"Maestro iOS driver did not start within {DRIVER_SECONDS}s"
            elif "NSPOSIXErrorDomain, code=3)" in output and "Simulator device failed to launch" in output:
                reason = "Simulator did not return an app process handle"

        print(output, flush=True)
        if mode != "none":
            capture(simulator, failures / filename)
        if not reason:
            raise SystemExit(f"Maestro startup failed with exit code {process.returncode}")
        if attempt == 2:
            raise SystemExit(f"{reason} after simulator restart")
        print(f"::warning::{reason}", flush=True)
        print("Restarting the simulator before retrying Maestro", flush=True)
        subprocess.run(["xcrun", "simctl", "shutdown", simulator], check=True, timeout=45)
        subprocess.run(["xcrun", "simctl", "bootstatus", simulator, "-b"], check=True, timeout=180)


if __name__ == "__main__":
    startup(sys.argv[1], Path(sys.argv[2]), sys.argv[3])
