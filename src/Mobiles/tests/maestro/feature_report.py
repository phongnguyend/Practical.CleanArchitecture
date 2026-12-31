"""Summarize the Maestro feature suite without publishing raw UI data."""
import json
import os
import re
import shutil
import sys
import time
import xml.etree.ElementTree as ET
from pathlib import Path

from screenshot import capture

ROOT = Path(__file__).parent
FEATURES = sorted(path.stem for path in (ROOT / "features").glob("*.yaml"))
PASSED = "✅ Passed"
FAILED = "❌ Failed"
# Only log literal labels from the checked-in tests. Maestro output, command
# arguments, UI hierarchies and JUnit failure messages can contain private data.
LABELS = {
    label
    for folder in ("features", "shared")
    for path in (ROOT / folder).glob("*.yaml")
    for label in re.findall(r'^\s+label: "([A-Za-z0-9: -]+)"', path.read_text(encoding="utf-8"), re.M)
    if not label.startswith("OIDC:")
}

ANSI = re.compile(r"\x1b\[[0-9;]*m")
START = re.compile(r"\bRunning flow\s+([\w-]+)$")
FINISH = re.compile(
    r"\[(Passed|Failed)\]\s+([\w-]+)(?=\s|$)"
    r"(?:\s+\(((?:\d+(?:\.\d+)?(?:ms|s|m|h) *)+)\))?"
)


def elapsed(seconds):
    if seconds < 1:
        return f"{round(seconds * 1000)}ms"
    minutes, seconds = divmod(int(seconds + 0.5), 60)
    return f"{minutes}m {seconds}s" if minutes else f"{seconds}s"


def progress(lines):
    started = {}
    last_steps = {}
    current = None
    for line in lines:
        line = ANSI.sub("", line).strip()
        start = START.search(line)
        if start and start[1] in FEATURES:
            name = start[1]
            current = name
            started[name] = time.monotonic()
            print(f"Running {name}", flush=True)
            continue

        finish = FINISH.search(line)
        if finish and finish[2] in FEATURES:
            status, name, duration = finish.groups()
            current = None
            since = started.pop(name, None)
            if not duration and since is not None:
                duration = elapsed(time.monotonic() - since)
            timing = f" ({duration})" if duration else ""
            label = PASSED if status == "Passed" else FAILED
            print(f"{label} {name}{timing}", flush=True)
            continue

        # Verbose mode logs every command twice. Keep only the start and
        # never forward the rest of a line (including assertion failures).
        if line.endswith(" RUNNING"):
            for label in LABELS:
                if line.endswith(f"{label} RUNNING"):
                    if current:
                        last_steps[current] = label
                    print(label, flush=True)
                    break
        if "IOSDriverTimeoutException" in line or "iOS driver not ready" in line:
            print("Maestro driver startup timed out", flush=True)
        elif "Invalid Flow" in line or "Flow Syntax Error" in line or "Failed to parse" in line:
            print("Maestro could not parse the flow", flush=True)
    return last_steps


def product_search_hint(bundle, number):
    # Maestro names each hierarchy with a one-based step index. Never log the
    # hierarchy, its filename (which can contain input), or the command text.
    stem = f"step-{number + 1:03d}"
    folder = bundle / "screen-hierarchy"
    path = next(folder.glob(f"{stem}-*.json"), folder / f"{stem}.json")
    try:
        tree = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return "UI snapshot unavailable"
    snapshot = json.dumps(tree, ensure_ascii=False)
    message = "present" if "No records found" in snapshot else "absent"
    total = "present" if "Page 1 · 0 records" in snapshot else "absent"
    return f"UI snapshot (empty message {message}, zero count {total})"


def failed_step(bundle):
    try:
        entries = json.loads((bundle / "commands.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return ""
    if not isinstance(entries, list):
        return ""
    # A nested failure also fails the enclosing runFlow. Prefer the command
    # that actually failed and retain its enclosing channel/navigation labels.
    labels = {}
    failure = ""
    for entry in entries:
        metadata = entry.get("metadata", entry)
        if metadata.get("status") != "FAILED":
            continue
        depth = metadata.get("depth", 0)
        labels = {key: value for key, value in labels.items() if key < depth}
        command = entry.get("command", {})
        kind, params = next(iter(command.items()), ("", {}))
        label = params.get("label") if isinstance(params, dict) else None
        if label in LABELS:
            labels[depth] = label
        if kind in ("runFlowCommand", "retryCommand") and failure:
            continue
        number = metadata.get("sequenceNumber")
        action = kind if re.fullmatch(r"[a-zA-Z]+", kind) else "command"
        step = f"step {number} ({action})" if isinstance(number, int) else action
        failure = " / ".join([*labels.values(), step])
        if isinstance(number, int) and label in LABELS and label.startswith((
            "Products: verify empty search", "Products: verify filtered total",
        )):
            failure += f" / {product_search_hint(bundle, number)}"
    return failure


def failure_hint(case):
    # Match known platform errors without exposing exception text or UI data.
    for node in case.findall("failure") + case.findall("error"):
        message = node.get("message", "") + " " + (node.text or "")
        if "NSPOSIXErrorDomain, code=3)" in message:
            return "Simulator did not return an app process"
        if "Simulator device failed to launch" in message:
            return "Simulator could not launch the app"
        if "IOSDriverTimeoutException" in message or "iOS driver not ready" in message:
            return "Maestro driver startup timed out"
        if "java.net.ConnectException" in message:
            return "Maestro could not establish a connection"
        if "java.net.SocketTimeoutException" in message:
            return "Maestro socket timed out"
    return ""


def capture_suite_end(destination, simulator, mode):
    # XCTest can fail before any onFlowComplete hook runs. Preserve one
    # simulator image without attributing it to a specific test.
    if simulator and mode in ("failures", "all"):
        destination.mkdir(parents=True, exist_ok=True)
        capture(simulator, destination / "suite-end.png")


def report(temp, summary, mode, last_steps=None, simulator=None):
    platform = os.environ.get("MOBILE_PLATFORM", "ios")
    print("### Authenticated " + ("Android" if platform == "android" else "iOS") + " tests", file=summary)
    destination = temp / f"{platform}-screens" / "failures"
    try:
        cases = ET.parse(temp / "features.xml").findall(".//testcase")
    except (OSError, ET.ParseError):
        print("::error::Maestro did not produce a complete feature report")
        print("- Missing or invalid Maestro report", file=summary)
        capture_suite_end(destination, simulator, mode)
        return False

    passed = True
    output = temp / "maestro-output"
    saved_image = False
    for name in FEATURES:
        found = [case for case in cases if case.get("name") == name]
        if len(found) != 1:
            print(f"::error::Expected one result for {name}, got {len(found)}")
            print(f"- Incomplete {name}", file=summary)
            passed = False
            continue

        case = found[0]
        seconds = case.get("time", "")
        timing = f" ({elapsed(float(seconds))})" if re.fullmatch(r"\d+(?:\.\d+)?", seconds) else ""
        if case.get("status") == "SUCCESS" and not any(case.find(tag) is not None for tag in ("failure", "error", "skipped")):
            print(f"- {PASSED} {name}{timing}", file=summary)
            continue

        passed = False
        bundle = next(output.rglob(name), None)
        detail = failed_step(bundle) if bundle else ""
        reason = f" at {detail}" if detail else ""
        if not detail and last_steps and name in last_steps:
            reason = f" (last logged step {last_steps[name]})"
        hint = failure_hint(case)
        if hint:
            reason += f" ({hint})"
        print(f"::error::{FAILED} features/{name}.yaml{timing}{reason}")
        print(f"- {FAILED} {name}{timing}{reason}", file=summary)
        if bundle and mode != "none":
            image = bundle / "takeScreenshot" / "feature-end.png"
            if image.is_file() and not image.is_symlink() and image.stat().st_size:
                destination.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(image, destination / f"{name}.png")
                saved_image = True

    if not passed and not saved_image:
        capture_suite_end(destination, simulator, mode)
    return passed


if __name__ == "__main__":
    last_steps = progress(sys.stdin)
    with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as summary:
        if not report(Path(os.environ["RUNNER_TEMP"]), summary, os.environ["MAESTRO_SCREENSHOTS"],
                      last_steps, os.environ.get("SIMULATOR_UDID")):
            sys.exit(1)
