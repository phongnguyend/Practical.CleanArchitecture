"use client";

import { messagesByDate } from "./messagesByDate";
import { Fragment, useCallback, useEffect, useState } from "react";
import ActionIcon from "../../components/ActionIcon/ActionIcon";
import { notificationApi, notificationsChanged, type Inbox } from "./api";
import BrowserNotifications from "./BrowserNotifications";

export default function Notifications() {
  const [page, setPage] = useState(1);
  const [inbox, setInbox] = useState<Inbox>({ items: [], total: 0, unreadCount: 0 });
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    setBusy(true);
    try {
      setInbox((await notificationApi.get<Inbox>(`inbox?page=${page}`)).data);
      setError("");
      notificationsChanged();
    } catch {
      setError("Unable to load notifications. Please try again.");
    } finally {
      setBusy(false);
    }
  }, [page]);
  useEffect(() => {
    let active = true;
    void notificationApi.get<Inbox>(`inbox?page=${page}`).then(({ data }) => {
      if (active) {
        setInbox(data);
        setError("");
        notificationsChanged();
      }
    }).catch(() => {
      if (active) {
        setError("Unable to load notifications. Please try again.");
      }
    }).finally(() => {
      if (active) {
        setBusy(false);
      }
    });
    return () => {
      active = false;
    };
  }, [page]);
  async function markRead(id: string) {
    setBusy(true);
    try {
      await notificationApi.put(`inbox/${id}/read`);
      await refresh();
    } catch {
      setError("Unable to mark notification as read. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return <section className="card notification-inbox">
    <div className="card-header">
      <h1 className="mb-0"><ActionIcon action="notification" />Notifications</h1>
      <button className="btn btn-outline-secondary" disabled={busy} onClick={() => void refresh()}><ActionIcon action="refresh" />Refresh inbox</button>
    </div>
    <div className="card-body" aria-busy={busy}>
      <BrowserNotifications />
      <div className="inbox-summary"><h2>Saved messages</h2><p>{inbox.unreadCount} unread notifications</p></div>
      {error && <p role="alert" className="text-danger">{error}</p>}
      {!busy && !error && !inbox.items.length && <p className="inbox-empty">No saved notifications yet.</p>}
      {messagesByDate(inbox.items).map(({ day, label, messages }) => (
        <Fragment key={day}>
          <h3 className="message-date">
            {label && <strong>{label}</strong>}
            <span className="message-day">{day}</span>
            <span className="message-count" aria-label={messages.length + " messages on this page"}>{messages.length}</span>
          </h3>
          {messages.map(item => <article key={item.id} className={item.readAt ? undefined : "is-unread"}>
            <div className="d-flex align-items-center gap-2"><h2 className="h6 mb-0">{item.title}</h2>{!item.readAt && <span className="badge bg-primary">Unread</span>}</div>
            <p className="my-2" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{item.body}</p>
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
              <time className="text-body-secondary" dateTime={item.createdAt}>{item.localTime}</time>
              {item.readAt ? <span>Read</span> : <button className="btn btn-outline-primary" disabled={busy} onClick={() => void markRead(item.id)}><ActionIcon action="view" />Mark as read</button>}
            </div>
          </article>)}
        </Fragment>
      ))}
      <div className="d-flex justify-content-center align-items-center gap-3 mt-3" aria-label="Notification pagination">
        <button className="btn btn-outline-secondary" disabled={busy || page === 1} onClick={() => {
          setBusy(true);
          setPage(page - 1);
        }}>Previous</button>
        <span>Page {page} | {inbox.total} notifications</span>
        <button className="btn btn-outline-secondary" disabled={busy || page * 20 >= inbox.total} onClick={() => {
          setBusy(true);
          setPage(page + 1);
        }}>Next</button>
      </div>
    </div>
  </section>;
}
