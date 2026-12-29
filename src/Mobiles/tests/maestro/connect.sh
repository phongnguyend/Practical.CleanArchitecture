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
  for listener in "TCP4-LISTEN:$port,bind=127.0.0.1" "TCP6-LISTEN:$port,bind=[::1],ipv6only=1"; do
    nohup socat "$listener,reuseaddr,fork" "EXEC:tailscale nc $host $port" \
      </dev/null >>"$RUNNER_TEMP/forward-$port.log" 2>&1 &
    echo $! >> "$RUNNER_TEMP/forward.pids"
  done
done

cert="$connection/localhost.crt"
curl_args=(--silent --show-error --noproxy localhost --cacert "$cert" --retry 5 --retry-delay 2 --retry-all-errors --max-time 10)
for family in --ipv4 --ipv6; do
  echo "Checking Identity Server and API via localhost $family"
  curl "${curl_args[@]}" "$family" --fail https://localhost:44367/.well-known/openid-configuration -o /dev/null
  status=$(curl "${curl_args[@]}" "$family" -o /dev/null -w '%{http_code}' https://localhost:44312/api/me/permissions)
  if [[ "$status" != 401 ]]; then
    echo "::error::Expected the protected permissions endpoint to return 401, got $status."
    exit 1
  fi
done
echo "Checking OpenIddict login HTML and static assets through the HTTPS tunnel"
issuer=https://localhost:44367
form=$(curl "${curl_args[@]}" --fail "$issuer/Account/Login")
for marker in 'name="Username"' 'type="password"' 'id="btnLogin"'; do
  if [[ "$form" != *"$marker"* ]]; then
    echo "::error::OpenIddict did not return the expected login form."
    exit 1
  fi
done
unset form
for asset in css/bundle.min.css css/identity.css js/bundle.min.js js/identity.js; do
  curl "${curl_args[@]}" --fail "$issuer/$asset" -o /dev/null -w "$asset HTTP %{http_code} in %{time_total}s\n"
done
xcrun simctl keychain "$SIMULATOR_UDID" add-root-cert "$cert"
