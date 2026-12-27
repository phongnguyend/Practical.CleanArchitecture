#!/usr/bin/env bash

start_host() {
  local project="$1" name="$2" url="$3" expected="$4"
  dotnet build "$project"
  nohup dotnet run --no-build --project "$project" --launch-profile https > "$RUNNER_TEMP/$name.log" 2>&1 &
  local pid=$!
  for attempt in {1..90}; do
    if ! kill -0 "$pid" 2>/dev/null; then
      break
    fi
    if [ "$(curl -s --max-time 5 -o /dev/null -w '%{http_code}' "$url")" = "$expected" ]; then
      return 0
    fi
    sleep 2
  done
  echo "$name failed readiness" >&2
  tail -n 40 "$RUNNER_TEMP/$name.log"
  return 1
}
