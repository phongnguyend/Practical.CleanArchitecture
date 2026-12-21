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
  function tokenTime(label: string, at?: number) {
    return (
      <>
        <dt>{label}</dt>
        <dd title={timestamp(at)}>{timeAgo(now, at, "Unknown")}</dd>
      </>
    );
  }
  return (
    <div>
      <h1 className="diagnostics-title">Diagnostics</h1>
      <section aria-label="Notification refresh" className="diagnostic-section">
        <h2 className="h5">Notification refresh</h2>
        <dl>
          <dt>Last refresh status</dt>
          <dd data-status={status} role="status">{status}</dd>
          <dt>Last refresh started</dt>
          <dd title={timestamp(startedAt)}>{timeAgo(now, startedAt, "Not yet")}</dd>
          <dt>Last refresh finished</dt>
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
          {tokenTime("Access token issued", tokens?.access.issuedAt)}
          {tokenTime("Access token expires", tokens?.access.expiresAt)}
          <dt>Refresh token status</dt>
          <dd>{tokens.refresh ? "Available" : "Not issued"}</dd>
          {tokens?.refresh && (
            <>
              {tokenTime("Refresh token issued", tokens.refresh.issuedAt)}
              {tokenTime("Refresh token expires", tokens.refresh.expiresAt)}
            </>
          )}
        </dl>
        <button type="button" className="btn btn-primary" onClick={() => void login("/admin/diagnostics", true).catch(() => setLoginError(true))}>Reauthenticate</button>
        {loginError && <p role="alert">Sign-in was cancelled or failed. Please try again.</p>}
      </section>
    </div>
  );
}
