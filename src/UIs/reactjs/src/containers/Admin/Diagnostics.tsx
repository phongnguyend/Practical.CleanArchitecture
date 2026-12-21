import { getTokenTimes, login } from "../Auth/authService";
import { useEffect, useState } from "react";
import { timeAgo, timestamp, useNotificationStatus, useRefreshStatus } from "../Notifications/refreshStatus";

export default function Diagnostics() {
  const tokens = getTokenTimes();
  const [loginError, setLoginError] = useState(false);
  const signalRStatus = useNotificationStatus();
  const { status, startedAt, finishedAt } = useRefreshStatus();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const times = [
    ["Access token issued at", tokens?.access.issuedAt],
    ["Access token expires at", tokens?.access.expiresAt],
    ...(tokens?.refresh ? [
      ["Refresh token issued at", tokens.refresh.issuedAt],
      ["Refresh token expires at", tokens.refresh.expiresAt],
    ] as const : []),
  ] as const;
  return (
    <div>
      <h1 className="diagnostics-title">Diagnostics</h1>
      <section aria-label="Notification refresh" className="diagnostic-section">
        <h2 className="h5">Notification refresh</h2>
        <dl>
          <dt>Last refresh status</dt>
          <dd data-status={status} role="status">{status}</dd>
          <dt>Last refresh started at</dt>
          <dd title={timestamp(startedAt)}>{timeAgo(now, startedAt, "Not yet")}</dd>
          <dt>Last refresh finished at</dt>
          <dd title={timestamp(finishedAt)}>{timeAgo(now, finishedAt, "-")}</dd>
        </dl>
      </section>
      <section aria-label="SignalR" className="diagnostic-section">
        <h2 className="h5">SignalR</h2>
        <dl>
          <dt>Connection status</dt>
          <dd data-status={signalRStatus} role="status">{signalRStatus}</dd>
        </dl>
      </section>
      <section aria-label="Authentication" className="diagnostic-section">
        <h2 className="h5">Authentication</h2>
        <dl>
          {times.map(([label, at]) => (
            <div key={label} style={{ display: "contents" }}>
              <dt>{label}</dt>
              <dd title={timestamp(at)}>{timeAgo(now, at, "Unavailable")}</dd>
            </div>
          ))}
          {!tokens?.refresh && <><dt>Refresh token</dt><dd>{tokens ? "Not issued" : "Unavailable"}</dd></>}
        </dl>
        <button type="button" className="btn btn-primary" onClick={() => void login("/admin/diagnostics", true).catch(() => setLoginError(true))}>Reauthenticate</button>
        {loginError && <p role="alert">Sign-in was cancelled or failed. Please try again.</p>}
      </section>
    </div>
  );
}
