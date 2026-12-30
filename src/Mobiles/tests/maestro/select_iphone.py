"""Select an available iPhone and its matching simctl runtime."""

import json
import re
import sys


def select_iphone(devices):
    phones = []
    for runtime, entries in devices.items():
        # Rank by the numeric version, preserving any hardware suffix for simctl create.
        match = re.search(r"\.iOS-([0-9]+(?:-[0-9]+)*)(?:-|$)", runtime)
        if not match:
            continue
        version = tuple(map(int, match[1].split("-")))
        for device in entries:
            model = device.get("deviceTypeIdentifier")
            if model and device["name"].startswith("iPhone"):
                # Prefer a standard single-screen iPhone over specialty profiles.
                standard = bool(re.search(r"\.iPhone-1[2-7](?:$|-)", model))
                compact = ".iPhone-SE" in model
                phones.append((version, standard, compact, model, runtime))
    if not phones:
        raise SystemExit("No available iPhone simulator for the selected Xcode")
    return max(phones)[-2:]


if __name__ == "__main__":
    print(*select_iphone(json.load(sys.stdin)["devices"]))
