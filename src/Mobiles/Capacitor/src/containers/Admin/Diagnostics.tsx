import ScreenHeader from "../../components/PageHeader/ScreenHeader";
import { useEffect, useState } from "react";
import { useNotificationStatus } from "../../core/notifications";
import { timeAgo, timestamp, useRefreshStatus } from "../Notifications/refreshStatus";

export default function Diagnostics() {
  const signalRStatus = useNotificationStatus();
  const { status, startedAt, finishedAt } = useRefreshStatus();
  const [selected, setSelected] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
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
    </div>
  );
}
