"""Preserve the macOS runner resolver when Tailscale changes the network service."""
import json
import os
import subprocess
import sys
from pathlib import Path


def network(*args):
    return subprocess.check_output(["networksetup", *args], text=True).splitlines()


def settings(service, field):
    values = network("-get" + field, service)
    if values and values[0].startswith("There aren't any"):
        return []
    return values


def save(path):
    original = {}
    for service in network("-listallnetworkservices")[1:]:
        if service and not service.startswith("*"):
            original[service] = {field: settings(service, field) for field in ("dnsservers", "searchdomains")}
    path.write_text(json.dumps(original))


def restore(path):
    # Forwarding uses the backend IP, so no tailnet DNS lookup is needed.
    for service, original in json.loads(path.read_text()).items():
        if settings(service, "dnsservers") != ["100.100.100.100"]:
            continue
        for field, values in original.items():
            if settings(service, field) != values:
                subprocess.run(["sudo", "networksetup", "-set" + field, service, *(values or ["Empty"])], check=True)


if __name__ == "__main__":
    snapshot = Path(os.environ["RUNNER_TEMP"]) / "runner-dns.json"
    if sys.argv[1] == "save":
        save(snapshot)
    else:
        restore(snapshot)
