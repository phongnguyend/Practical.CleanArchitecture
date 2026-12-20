"use client";

import { useEffect, useState } from "react";
import { timeAgo, timestamp, useNotificationStatus, useRefreshStatus } from "../Notifications/refreshStatus";

export default function Diagnostics() {
  const signalRStatus = useNotificationStatus();
  const { status, startedAt, finishedAt } = useRefreshStatus();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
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
    </div>
  );
}
