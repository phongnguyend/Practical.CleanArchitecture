import { messagesByDate } from "../Notifications/messagesByDate";
import { Fragment, useEffect, useState } from "react";
import axios from "axios";
import env from "../../environments";
import addAuthInterceptors from "../Auth/authInterceptors";
import ActionIcon from "../../components/ActionIcon/ActionIcon";

const client = axios.create({
  baseURL: env.ResourceServer.Endpoint + "notifications/",
});
addAuthInterceptors(client);

type Item = {
  pending?: number;
  completed?: number;
  failed?: number;
  id: string;
  title: string;
  body: string;
  recipient: string;
  createdAt: string;
  status: string;
  attempts: number;
};
type Queue = { deviceCount?: number; provider: string; items: Item[] };

export default function NotificationPlayground({
  channel,
}: {
  channel: "webpush" | "inapp" | "mobilepush" | "email" | "sms";
}) {
  const web = channel === "webpush";
  const inApp = channel === "inapp";
  const forSelf = inApp || web || channel === "mobilepush";
  const path =
    channel === "mobilepush" ? "playground" : `playgrounds/${channel}`;
  const email = channel === "email";
  const name = { inapp: "In-App", webpush: "Web Push", mobilepush: "Mobile Push", email: "Email", sms: "SMS" }[channel];
  const [from, setFrom] = useState("");
  const [recipient, setRecipient] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [info, setInfo] = useState<Queue>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  async function refresh() {
    try {
      setInfo((await client.get<Queue>(path)).data);
      setError("");
    } catch {
      setError(inApp ? "Unable to load notifications." : "Unable to load the queue. Please try again.");
    }
  }
  useEffect(() => {
    let active = true;
    void client
      .get<Queue>(path)
      .then(({ data }) => {
        if (active) {
          setInfo(data);
        }
      })
      .catch(() => {
        if (active) {
          setError(inApp ? "Unable to load notifications." : "Unable to load the queue. Please try again.");
        }
      });
    return () => {
      active = false;
    };
  }, [inApp, path]);
  async function queue(event: React.FormEvent) {
    event.preventDefault();
    if (busy) {
      return;
    }
    setSuccess("");
    if (
      (!forSelf && !recipient.trim()) ||
      !body.trim() ||
      ((email || forSelf) && !subject.trim()) ||
      (email && !from.trim())
    ) {
      setError(
        forSelf
          ? "Title and message are required."
          : "Complete all required fields.",
      );
      return;
    }
    if (
      !forSelf &&
      (email
        ? !/^[^\s@;]+@[^\s@;]+\.[^\s@;]+$/.test(recipient.trim()) ||
          !/^[^\s@;]+@[^\s@;]+\.[^\s@;]+$/.test(from.trim())
        : !/^\+[1-9][0-9]{7,14}$/.test(recipient.trim()))
    ) {
      setError(
        email
          ? "Enter valid From and To email addresses."
          : "Enter a phone number in international format, for example +15551234567.",
      );
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await client.post<{ id: string }>(
        path,
        forSelf
          ? { title: subject.trim(), body: body.trim() }
          : {
              from: from.trim(),
              recipient: recipient.trim(),
              subject: subject.trim(),
              body: body.trim(),
            },
      );
      setSuccess(inApp ? "Notification created." : `Message queued. ID: ${result.data.id}`);
      window.dispatchEvent(new Event("notifications-changed"));
      await refresh();
    } catch {
      setError(inApp ? "Unable to create the notification." : "Unable to queue the message. Check the fields and try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      <div className="notification-playground">
        <div>
          <h1>{name}</h1>
          <p>
            {inApp ? "Create an unread notification in your own inbox." : web
              ? "Queue a notification for your own subscribed browsers."
              : forSelf
                ? "Queue a notification for your own registered devices."
                : `Queue a message for delivery by the existing ${name} worker.`}
          </p>
          {info && !inApp && (
            <div role="status" className="alert alert-info">
              Provider: <strong>{info.provider}</strong>.{" "}
              {forSelf && (
                <>
                  {web ? "Browser subscriptions" : "Registered devices"}:{" "}
                  {info.deviceCount}.{" "}
                </>
              )}{" "}
              {info.provider === "Fake"
                ? "Delivery is simulated; no message is sent."
                : "Queued messages may be delivered to the specified recipient."}
            </div>
          )}
          {error && (
            <p role="alert" className="alert alert-danger">
              {error}
            </p>
          )}
          {success && (
            <p role="status" className="alert alert-success">
              {success}
            </p>
          )}
          <form
            noValidate
            onSubmit={queue}
            className="d-grid gap-3"
          >
            {email && (
              <div>
                <label htmlFor="message-from" className="form-label">
                  From
                </label>
                <input
                  id="message-from"
                  type="email"
                  className="form-control"
                  maxLength={254}
                  value={from}
                  onChange={(event) => setFrom(event.target.value)}
                  disabled={busy}
                  required
                />
              </div>
            )}
            {!forSelf && (
              <div>
                <label htmlFor="message-recipient" className="form-label">
                  {email ? "To" : "Phone number"}
                </label>
                <input
                  id="message-recipient"
                  type={email ? "email" : "tel"}
                  className="form-control"
                  maxLength={email ? 254 : 16}
                  value={recipient}
                  onChange={(event) => setRecipient(event.target.value)}
                  disabled={busy}
                  required
                />
                {!email && (
                  <small>International format, for example +15551234567.</small>
                )}
              </div>
            )}
            {(email || forSelf) && (
              <div>
                <label htmlFor="message-subject" className="form-label">
                  {forSelf ? "Title" : "Subject"}
                </label>
                <input
                  id="message-subject"
                  className="form-control"
                  maxLength={forSelf ? 100 : 200}
                  value={subject}
                  onChange={(event) => setSubject(event.target.value)}
                  disabled={busy}
                  required
                />
              </div>
            )}
            <div>
              <label htmlFor="message-body" className="form-label">
                Message
              </label>
              <textarea
                id="message-body"
                className="form-control"
                rows={4}
                maxLength={forSelf ? 500 : email ? 10000 : 1600}
                value={body}
                onChange={(event) => setBody(event.target.value)}
                disabled={busy}
                required
              />
              <small>
                {body.length}/{forSelf ? 500 : email ? 10000 : 1600} characters
              </small>
            </div>
            {forSelf && !inApp && <p>Push notifications open the Notifications page.</p>}
            <div className="d-flex flex-wrap gap-2">
              <button
                type="submit"
                className="btn btn-primary"
                disabled={busy || !info}
              >
                <ActionIcon action="notification" />
                {inApp ? "Create notification" : busy ? "Queueing..." : "Queue message"}
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary"
                disabled={busy}
                onClick={() => void refresh()}
              >
                <ActionIcon action="refresh" />
                {inApp ? "Refresh messages" : "Refresh queue"}
              </button>
            </div>
          </form>
        </div>
        <div className="notification-history">
          <h2>Recent messages</h2>
          {info?.items.length === 0 && <p>{inApp ? "No notifications yet." : "No queued messages yet."}</p>}
          <div className="d-grid gap-3">
            {messagesByDate(info?.items).map(({ day, label, messages }) => (
              <Fragment key={day}>
                <h3 className="message-date">
                  {label && <strong>{label}</strong>}
                  <span className="message-day">{day}</span>
                  <span className="message-count" aria-label={messages.length + " messages on this page"}>{messages.length}</span>
                </h3>
                {messages.map((item) => (
                  <article key={item.id} className={inApp && item.status === "Unread" ? "is-unread" : undefined}>
                    <h3 className="h5">{item.title}</h3>
                    {!forSelf && <p>To: {item.recipient}</p>}
                    <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                      {item.body}
                    </p>
                    <p className="mb-0">
                      {inApp ? item.status : forSelf
                        ? `Pending: ${item.pending} / Completed: ${item.completed} / Failed: ${item.failed}`
                        : `${item.status} / Attempts: ${item.attempts}`}{" "}
                      / {item.localTime}
                    </p>
                  </article>
                ))}
              </Fragment>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
