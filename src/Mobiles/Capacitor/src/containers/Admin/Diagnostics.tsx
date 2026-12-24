import { getTokenTimes, login } from "../Auth/authService";
import ScreenHeader from "../../components/PageHeader/ScreenHeader";
import { useEffect, useState } from "react";
import { useNotificationStatus } from "../../core/notifications";
import { timeAgo, timestamp, useRefreshStatus } from "../Notifications/refreshStatus";

export default function Diagnostics() {
  const tokens = getTokenTimes();
  const [loginError, setLoginError] = useState(false);
  const signalRStatus = useNotificationStatus();
  const { status, startedAt, finishedAt } = useRefreshStatus();
  const [selected, setSelected] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  function tokenTime(label: string, at?: number) {
    return (
      <>
        <dt>{label}</dt>
        <dd title={timestamp(at)}>
          {at == null ? "Unknown" : (
            <button type="button" className="btn btn-link p-0" onClick={() => setSelected(selected === label ? null : label)}>
              {selected === label ? timestamp(at) : timeAgo(now, at)}
            </button>
          )}
        </dd>
      </>
    );
  }
  return (
    <div>
      <ScreenHeader title="Diagnostics" />
      <section aria-label="Notification refresh" className="diagnostic-section">
        <h2 className="h5">Notification refresh</h2>
        <dl>
          <dt>Last refresh status</dt>
          <dd data-status={status} role="status">{status}</dd>
          <dt>Last refresh started</dt>
          <dd title={timestamp(startedAt)}>
            <button type="button" className="btn btn-link p-0" disabled={startedAt == null}
              onClick={() => setSelected(selected === "startedAt" ? null : "startedAt")}>
              {selected === "startedAt" && startedAt != null ? timestamp(startedAt) : timeAgo(now, startedAt, "Not yet")}
            </button>
          </dd>
          <dt>Last refresh finished</dt>
          <dd title={timestamp(finishedAt)}>
            <button type="button" className="btn btn-link p-0" disabled={finishedAt == null}
              onClick={() => setSelected(selected === "finishedAt" ? null : "finishedAt")}>
              {selected === "finishedAt" && finishedAt != null ? timestamp(finishedAt) : timeAgo(now, finishedAt, "-")}
            </button>
          </dd>
        </dl>
        <small className="text-body-secondary">Tap a time for UTC</small>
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
