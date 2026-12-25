import { messagesByDate } from "./messagesByDate";
import ScreenHeader from "../../components/PageHeader/ScreenHeader";
import { Fragment, useEffect, useState } from "react";
import { disablePush, enablePush, InboxMessage, pushApi, pushConfigured } from "../../core/push";
import ActionIcon from "../../components/ActionIcon/ActionIcon";
import Pagination from "../../components/Pagination/Pagination";

export default function NotificationInbox() {
  const [items, setItems] = useState<InboxMessage[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Notification request failed.");
    } finally {
      setBusy(false);
    }
  }
  async function refresh() {
    const result = await pushApi(`inbox?page=${page}`);
    setItems(result.items);
    setTotal(result.total);
    window.dispatchEvent(new Event("notifications-changed"));
  }
  useEffect(() => {
    void run(refresh);
  }, [page]);
  useEffect(() => {
    void pushApi("status").then((status) => setTesting(status.allowTestMessages)).catch(() => undefined);
  }, []);
  return <section className="mb-4">
    <ScreenHeader title="Notifications" busy={busy} onRefresh={() => run(refresh)} refreshLabel="Refresh inbox" />
    <h2 className="h6 fw-semibold mt-3">Device notifications</h2>
    {!pushConfigured() && <p>Push notifications are not configured for this build.</p>}
    <div className="d-grid gap-2 mb-3">
      <button className="btn btn-primary" disabled={busy || !pushConfigured()} onClick={() => void run(enablePush)}><ActionIcon action="notification" />Enable notifications</button>
      <button className="btn btn-secondary" disabled={busy || !pushConfigured()} onClick={() => void run(disablePush)}><ActionIcon action="close" />Disable notifications</button>
      {testing && <button className="btn btn-secondary" disabled={busy} onClick={() => void run(async () => {
        await pushApi("test", "POST");
        await refresh();
      })}><ActionIcon action="notification" />Send test notification</button>}
    </div>
    {!!error && <p role="alert">{error}</p>}
    <h2 className="h6 fw-semibold border-top pt-3 mb-3">Saved messages</h2>
    {!items.length && <p>No saved notifications yet.</p>}
    {messagesByDate(items).map(({ day, label, messages }) => (
      <Fragment key={day}>
        <h3 className="message-date">
          {label && <strong>{label}</strong>}
          <span className="message-day">{day}</span>
          <span className="message-count" aria-label={messages.length + " messages on this page"}>{messages.length}</span>
        </h3>
        {messages.map((item) => <article className={"card rounded-4 text-break p-3 mb-3 message-card" + (item.readAt ? "" : " is-unread")} key={item.id}>
          <h3 className="h6 fw-semibold">{item.title}</h3><p style={{ whiteSpace: "pre-wrap" }}>{item.body}</p>
          <p className="small text-body-secondary">{item.localTime} / {item.readAt ? "Read" : "Unread"}</p>
          {!item.readAt && (
            <button className="btn btn-secondary" disabled={busy} onClick={() => void run(async () => {
              await pushApi(`inbox/${item.id}/read`, "PUT");
              await refresh();
            })}><ActionIcon action="view" />Mark as read</button>
          )}
        </article>)}
      </Fragment>
    ))}
    <Pagination
      currentPage={page}
      totalItems={total}
      pageSize={20}
      pageSelected={setPage}
      disabled={busy}
      itemLabel="notifications"
    />
  </section>;
}
