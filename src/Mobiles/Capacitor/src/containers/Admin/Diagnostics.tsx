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
      <ScreenHeader title="Diagnostics" />
      <section aria-label="Notification refresh" className="diagnostic-section">
        <h2 className="h5">Notification refresh</h2>
        <dl>
          <dt>Last refresh status</dt>
          <dd data-status={status} role="status">{status}</dd>
          <dt>Last refresh started at</dt>
          <dd title={timestamp(startedAt)}>
            <button type="button" className="btn btn-link p-0" disabled={startedAt == null}
              onClick={() => setSelected(selected === "startedAt" ? null : "startedAt")}>
              {selected === "startedAt" && startedAt != null ? timestamp(startedAt) : timeAgo(now, startedAt, "Not yet")}
            </button>
          </dd>
          <dt>Last refresh finished at</dt>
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
          {times.map(([label, at]) => (
            <div key={label} style={{ display: "contents" }}>
              <dt>{label}</dt>
              <dd title={timestamp(at)}><button type="button" className="btn btn-link p-0" disabled={at == null}
                    onClick={() => setSelected(selected === label ? null : label)}>
                    {selected === label && at != null ? timestamp(at) : timeAgo(now, at, "Unavailable")}
                  </button></dd>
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
