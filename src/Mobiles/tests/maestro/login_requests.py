"""Summarize completed login requests without publishing request URLs or log lines."""
import re
from pathlib import Path

REQUEST = re.compile(
    r"Request finished HTTP/[\d.]+ (GET|POST) https://localhost:44367/"
    r"(\.well-known/openid-configuration|connect/authorize|Account/Login|connect/token)"
    r"/?(?:\?\S*)? - (\d{3})\b", re.IGNORECASE,
)


def report(logs):
    print("### OpenIddict login requests")
    print("Token requests are listed only after a login form submission to exclude backend readiness probes.\n")
    found = False
    submitted = False
    for path in sorted(logs.glob("log*.txt")):
        with path.open(encoding="utf-8", errors="replace") as log:
            for line in log:
                match = REQUEST.search(line)
                if not match:
                    continue
                method, route, status = match.groups()
                if route.lower() == "connect/token":
                    if not submitted or method != "POST":
                        continue
                elif method == "POST" and route.lower() == "account/login":
                    submitted = True
                found = True
                print(f"- {method} /{route} returned HTTP {status}")
    if not found:
        print("No matching request diagnostics were available.")


if __name__ == "__main__":
    report(Path("src/IdentityServers/OpenIddict/ClassifiedAds.IdentityServer/logs"))
