#!/usr/bin/env bash
set -euo pipefail
# The workflow bounds each wait. Check the current attempt only, including reruns.
marker="$1-$GITHUB_RUN_ATTEMPT"
endpoint="repos/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID/artifacts?name=$marker"
until count=$(gh api "$endpoint" --jq '.total_count') && [[ "$count" -gt 0 ]]; do
  if [[ "$1" == finished ]] && ! kill -0 "$(cat artifacts/apphost.pid)" 2>/dev/null; then
    echo "::error::Aspire exited while the simulator was running."
    exit 1
  fi
  sleep 10
done
if [[ "$1" == backend ]]; then
  gh run download "$GITHUB_RUN_ID" --name "$marker" --dir "$RUNNER_TEMP/connection"
  if [[ "$(cat "$RUNNER_TEMP/connection/status")" != success ]]; then
    echo "::error::Backend startup failed. See the Ubuntu job."
    exit 1
  fi
fi
