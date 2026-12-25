import { MessageDateHeader } from "./MessageDateHeader";
import { messagesByDate } from "./messagesByDate";
import { ScreenHeader } from "../../shared/ui/ScreenHeader";
import { Fragment, useEffect, useState } from "react";
import { Text, View } from "react-native";
import { api } from "../../core/network/api";
import { disablePush, enablePush, InboxMessage, pushConfigured } from "../../core/notifications/push";
import { Button, useStyles } from "../../shared/ui/ui";
import { Pagination } from "../../shared/ui/Pagination";

export default function NotificationInbox({ onChanged }: { onChanged: () => void }) {
  const s = useStyles();
  const [items, setItems] = useState<InboxMessage[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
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
    const data = await api(`notifications/inbox?page=${page}`);
    setItems(data.items);
    setTotal(data.total);
    onChanged();
  }
  useEffect(() => {
    let active = true;
    void api(`notifications/inbox?page=${page}`).then((data) => {
      if (active) {
        setItems(data.items);
        setTotal(data.total);
      }
    }).catch(() => {
      if (active) {
        setError("Unable to load notifications. Refresh to try again.");
      }
    });
    return () => {
      active = false;
    };
  }, [page]);
  useEffect(() => { void api("notifications/status").then((status) => setTesting(status.allowTestMessages)).catch(() => undefined); }, []);
  return <>
    <ScreenHeader title="Notifications" busy={busy} refreshLabel="Refresh inbox" refresh={() => void run(refresh)} />
    <Text style={s.heading}>Device notifications</Text>
    {!pushConfigured() && <Text style={s.text}>Push notifications are not configured for this build.</Text>}
    <Button title="Enable notifications" icon="Notifications" disabled={busy || !pushConfigured()} onPress={() => void run(enablePush)} />
    <Button title="Disable notifications" icon="Close" disabled={busy || !pushConfigured()} onPress={() => void run(disablePush)} />
    {testing && <Button title="Send test notification" icon="Notifications" disabled={busy} onPress={() => void run(async () => { await api("notifications/test", "POST"); await refresh(); })} />}
    {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    <Text style={[s.heading, { borderTopWidth: 1, borderColor: "#94a3b855", paddingTop: 16 }]}>Saved messages</Text>
    {!items.length && <Text style={s.text}>No saved notifications yet.</Text>}
    {messagesByDate(items).map(({ day, label, messages }) => (
      <Fragment key={day}>
        <MessageDateHeader label={label} day={day} count={messages.length} />
        {messages.map((item) => <View key={item.id} style={[s.card, !item.readAt && s.unreadMessage]}>
          <Text style={s.heading}>{item.title}</Text><Text style={s.text}>{item.body}</Text>
          <Text style={s.muted}>{item.localTime} / {item.readAt ? "Read" : "Unread"}</Text>
          {!item.readAt && (
            <Button title="Mark as read" icon="View" disabled={busy} onPress={() => void run(async () => {
              await api(`notifications/inbox/${item.id}/read`, "PUT");
              await refresh();
            })} />
          )}
        </View>)}
      </Fragment>
    ))}
    <Pagination page={page} total={total} pageSize={20} busy={busy} itemLabel="notifications" onPage={setPage} />
  </>;
}
