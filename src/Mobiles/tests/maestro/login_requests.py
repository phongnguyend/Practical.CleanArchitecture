"""Summarize completed login requests without publishing request URLs or log lines."""
import re
from pathlib import Path

REQUEST = re.compile(
    r"Request finished HTTP/[\d.]+ (GET|POST) https://localhost:44367/Account/Login"
    r"/?(?:\?\S*)? - (\d{3})\b", re.IGNORECASE,
)


def report(logs):
    print("### OpenIddict login requests")
    print("GET includes the HTTPS readiness probe. POST indicates a form submission.\n")
    found = False
    for path in sorted(logs.glob("log*.txt")):
        with path.open(encoding="utf-8", errors="replace") as log:
            for line in log:
                match = REQUEST.search(line)
                if match:
                    found = True
                    print(f"- {match[1]} /Account/Login returned HTTP {match[2]}")
    if not found:
        print("No matching request diagnostics were available.")


if __name__ == "__main__":
    report(Path("src/IdentityServers/OpenIddict/ClassifiedAds.IdentityServer/logs"))
