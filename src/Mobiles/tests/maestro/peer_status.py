"""Report when a sibling job no longer needs its peer in this workflow attempt."""
import json
import sys


def peer_status(jobs, peer):
    for job in jobs:
        # Reusable workflow jobs can have names such as "test / simulator".
        if job["name"].split(" / ")[-1] != peer:
            continue
        if job["status"] == "completed":
            return job.get("conclusion") or "completed"
        for step in job.get("steps") or []:
            if step.get("conclusion") in ("failure", "cancelled", "timed_out"):
                return step["conclusion"]
            if (peer == "simulator" and step["name"] == "Run authenticated Maestro feature tests"
                    and step.get("conclusion") == "success"):
                return "tests completed"
        return "waiting"
    return ""


if __name__ == "__main__":
    print(peer_status(json.load(sys.stdin)["jobs"], sys.argv[1]))
