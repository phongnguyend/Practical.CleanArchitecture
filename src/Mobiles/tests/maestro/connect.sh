#!/usr/bin/env bash
set -euo pipefail
connection="$RUNNER_TEMP/connection"
host=$(cat "$connection/address")
if ! [[ "$host" =~ ^100\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}$ ]]; then
  echo "::error::Invalid private runner address"
  exit 1
fi

# Preserve the localhost issuer, TLS certificates and WebSocket upgrades end to end.
for port in 44312 44367; do
  nohup socat "TCP4-LISTEN:$port,bind=127.0.0.1,reuseaddr,fork" "EXEC:tailscale nc $host $port" \
    </dev/null >"$RUNNER_TEMP/forward-$port.log" 2>&1 &
  echo $! >> "$RUNNER_TEMP/forward.pids"
done

cert="$connection/localhost.crt"
curl_args=(--silent --show-error --ipv4 --cacert "$cert" --retry 10 --retry-delay 2 --retry-all-errors --max-time 10)
curl "${curl_args[@]}" --fail https://localhost:44367/.well-known/openid-configuration -o /dev/null
status=$(curl "${curl_args[@]}" -o /dev/null -w '%{http_code}' https://localhost:44312/api/me/permissions)
if [[ "$status" != 401 ]]; then
  echo "::error::Expected the protected permissions endpoint to return 401, got $status."
  exit 1
fi
echo "IOS_BACKEND_CERT=$cert" >> "$GITHUB_ENV"
