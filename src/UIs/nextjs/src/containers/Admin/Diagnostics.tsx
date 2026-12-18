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
      <h1>Diagnostics</h1>
      <section aria-label="Notification refresh" className="border-top mt-3 pt-3">
        <h2 className="h5">Notification refresh</h2>
        <dl className="row mb-0">
          <dt className="col-sm-4">Last refresh status</dt>
          <dd className="col-sm-8" role="status">{status}</dd>
          <dt className="col-sm-4">Last refresh started at</dt>
          <dd className="col-sm-8" title={timestamp(startedAt)}>{timeAgo(now, startedAt, "Not yet")}</dd>
          <dt className="col-sm-4">Last refresh finished at</dt>
          <dd className="col-sm-8" title={timestamp(finishedAt)}>{timeAgo(now, finishedAt, "-")}</dd>
        </dl>
      </section>
      <section aria-label="SignalR" className="border-top mt-3 pt-3">
        <h2 className="h5">SignalR</h2>
        <dl className="row mb-0">
          <dt className="col-sm-4">Connection status</dt>
          <dd className="col-sm-8" role="status">{signalRStatus}</dd>
        </dl>
      </section>
    </div>
  );
}
