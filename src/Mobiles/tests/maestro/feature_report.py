"""Summarize the Maestro feature suite without publishing raw UI data."""
import json
import os
import re
import shutil
import sys
import time
import xml.etree.ElementTree as ET
from pathlib import Path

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
    for line in lines:
        line = ANSI.sub("", line).strip()
        start = START.search(line)
        if start and start[1] in FEATURES:
            name = start[1]
            started[name] = time.monotonic()
            print(f"Running {name}", flush=True)
            continue

        finish = FINISH.search(line)
        if finish and finish[2] in FEATURES:
            status, name, duration = finish.groups()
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
                    print(label, flush=True)
                    break
        if "IOSDriverTimeoutException" in line or "iOS driver not ready" in line:
            print("Maestro driver startup timed out", flush=True)
        elif "Invalid Flow" in line or "Flow Syntax Error" in line or "Failed to parse" in line:
            print("Maestro could not parse the flow", flush=True)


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
    return failure


def report(temp, summary, mode):
    print("### Authenticated iOS tests", file=summary)
    try:
        cases = ET.parse(temp / "features.xml").findall(".//testcase")
    except (OSError, ET.ParseError):
        print("::error::Maestro did not produce a complete feature report")
        print("- Missing or invalid Maestro report", file=summary)
        return False

    passed = True
    output = temp / "maestro-output"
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
        print(f"::error::{FAILED} features/{name}.yaml{timing}{reason}")
        print(f"- {FAILED} {name}{timing}{reason}", file=summary)
        if bundle and mode != "none":
            image = bundle / "takeScreenshot" / "feature-end.png"
            if image.is_file() and not image.is_symlink():
                destination = temp / "ios-screens" / "failures"
                destination.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(image, destination / f"{name}.png")
    return passed


if __name__ == "__main__":
    progress(sys.stdin)
    with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as summary:
        if not report(Path(os.environ["RUNNER_TEMP"]), summary, os.environ["MAESTRO_SCREENSHOTS"]):
            sys.exit(1)
