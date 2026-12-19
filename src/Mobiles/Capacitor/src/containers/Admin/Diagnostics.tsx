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
      <section aria-label="Notification refresh" className="border-top mt-3 pt-3">
        <h2 className="h5">Notification refresh</h2>
        <p className="text-body-secondary">Tap a time for UTC</p>
        <dl className="row mb-0">
          <dt className="col-sm-4">Last refresh status</dt>
          <dd className="col-sm-8" role="status">{status}</dd>
          <dt className="col-sm-4">Last refresh started at</dt>
          <dd className="col-sm-8" title={timestamp(startedAt)}>
            <button type="button" className="btn btn-link p-0" disabled={startedAt == null}
              onClick={() => setSelected(selected === "startedAt" ? null : "startedAt")}>
              {selected === "startedAt" && startedAt != null ? timestamp(startedAt) : timeAgo(now, startedAt, "Not yet")}
            </button>
          </dd>
          <dt className="col-sm-4">Last refresh finished at</dt>
          <dd className="col-sm-8" title={timestamp(finishedAt)}>
            <button type="button" className="btn btn-link p-0" disabled={finishedAt == null}
              onClick={() => setSelected(selected === "finishedAt" ? null : "finishedAt")}>
              {selected === "finishedAt" && finishedAt != null ? timestamp(finishedAt) : timeAgo(now, finishedAt, "-")}
            </button>
          </dd>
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
