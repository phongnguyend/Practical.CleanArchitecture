#!/usr/bin/env bash
set -euo pipefail

peer=${1:?Expected backend or simulator}
run="repos/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID"
marker="backend-$GITHUB_RUN_ATTEMPT"
misses=0

while true; do
  if [[ "$peer" == backend ]]; then
    if count=$(gh api "$run/artifacts?name=$marker" --jq '.total_count') && [[ "$count" -gt 0 ]]; then
      gh run download "$GITHUB_RUN_ID" --name "$marker" --dir "$RUNNER_TEMP/connection"
      if [[ "$(cat "$RUNNER_TEMP/connection/status")" != success ]]; then
        echo "::error::Backend startup failed. See the Ubuntu job."
        exit 1
      fi
      exit 0
    fi
  elif ! kill -0 "$(cat artifacts/apphost.pid)" 2>/dev/null; then
    echo "::error::Aspire exited while the simulator was running."
    exit 1
  fi

  if status=$(gh api "$run/attempts/$GITHUB_RUN_ATTEMPT/jobs?per_page=100" |
      python3 "$(dirname "$0")/peer_status.py" "$peer") && [[ -n "$status" ]]; then
    misses=0
    if [[ "$status" != waiting ]]; then
      if [[ "$peer" == simulator ]]; then
        echo "Simulator reported $status. Stopping Aspire."
        exit 0
      fi
      echo "::error::Backend job ended before its connection details were available."
      exit 1
    fi
  else
    misses=$((misses + 1))
    if [[ "$misses" -ge 6 ]]; then
      echo "::error::Could not determine $peer job status for attempt $GITHUB_RUN_ATTEMPT."
      exit 1
    fi
  fi
  sleep 10
done
