import { MessageDateHeader } from "../notifications/MessageDateHeader";
import { messagesByDate } from "../notifications/messagesByDate";
import { ScreenHeader } from "../../shared/ui/ScreenHeader";
import { Fragment, useEffect, useState } from "react";
import { Text, TextInput, View } from "react-native";
import { api } from "../../core/network/api";
import { Button, useStyles } from "../../shared/ui/ui";

type Queue = { deviceCount?: number; provider: string; items: { createdAt: string; pending?: number; completed?: number; failed?: number; id: string; title: string; body: string; recipient: string; status: string; attempts: number }[] };
export default function NotificationPlayground({ channel, onInboxChanged }: { onInboxChanged?: () => void; channel: "mobilepush" | "webpush" | "inapp" | "email" | "sms" }) {
  const s = useStyles();
  const webPush = channel === "webpush";
  const inApp = channel === "inapp";
  const forSelf = inApp || channel === "mobilepush" || webPush;
  const email = channel === "email";
  const path = channel === "mobilepush" ? "notifications/playground" : `notifications/playgrounds/${channel}`;
  const [from, setFrom] = useState("");
  const [recipient, setRecipient] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [info, setInfo] = useState<Queue>();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function refresh() {
    setInfo(await api(path));
  }
  useEffect(() => {
    let active = true;
    void api(path).then(data => {
      if (active) {
        setInfo(data);
      }
    }).catch(() => {
      if (active) {
        setError("Unable to load messages. Please try again.");
      }
    });
    return () => {
      active = false;
    };
  }, [path]);
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch {
      setError("Unable to access messages. Check the fields and try again.");
    } finally {
      setBusy(false);
    }
  }
  function queue() {
    setMessage("");
    if ((!forSelf && !recipient.trim()) || !body.trim() || ((email || forSelf) && !subject.trim()) || (email && !from.trim())) {
      setError(forSelf ? "Title and message are required." : "Complete all required fields.");
      return;
    }
    const pattern = /^[^\s@;]+@[^\s@;]+\.[^\s@;]+$/;
    if (!forSelf && (email ? !pattern.test(from.trim()) || !pattern.test(recipient.trim()) : !/^\+[1-9][0-9]{7,14}$/.test(recipient.trim()))) {
      setError(email ? "Enter valid From and To email addresses." : "Enter a phone number in international format, for example +15551234567.");
      return;
    }
    void run(async () => {
      await api(path, "POST", forSelf ? { title: subject.trim(), body: body.trim() } : { from: from.trim(), recipient: recipient.trim(), subject: subject.trim(), body: body.trim() });
      setMessage(inApp ? "Notification created." : "Message queued successfully.");
      if (forSelf) {
        onInboxChanged?.();
      }
      await refresh();
    });
  }
  return <View style={s.card}>
    <ScreenHeader title={inApp ? "In-App" : webPush ? "Web Push" : forSelf ? "Mobile Push" : email ? "Email" : "SMS"} busy={busy} refreshLabel={inApp ? "Refresh messages" : "Refresh queue"} refresh={() => void run(refresh)} />
    <Text style={s.text}>{inApp ? "Create an unread notification in your own inbox." : webPush ? "Queue a notification for your own subscribed browsers." : forSelf ? "Queue a notification for your own registered devices." : `Queue a message for delivery by the existing ${email ? "Email" : "SMS"} worker.`}</Text>
    {info && !inApp && <Text style={[s.text, { padding: 14, borderRadius: 12, backgroundColor: "#818cf81a" }]}>Provider: {info.provider}. {forSelf && `${webPush ? "Browser subscriptions" : "Registered devices"}: ${info.deviceCount}. `} {info.provider === "Fake" ? "Delivery is simulated; no message is sent." : "Queued messages may be delivered to the specified recipient."}</Text>}
    {email && <><Text style={s.text}>From</Text><TextInput accessibilityLabel="From" style={s.input} value={from} onChangeText={setFrom} keyboardType="email-address" autoCapitalize="none" maxLength={254} editable={!busy} /></>}
    {!forSelf && <><Text style={s.text}>{email ? "To" : "Phone number"}</Text>
    <TextInput accessibilityLabel={email ? "To" : "Phone number"} style={s.input} value={recipient} onChangeText={setRecipient} keyboardType={email ? "email-address" : "phone-pad"} autoCapitalize="none" maxLength={email ? 254 : 16} editable={!busy} />
    {!email && <Text style={s.text}>International format, for example +15551234567.</Text>}</>}
    {(email || forSelf) && <><Text style={s.text}>{forSelf ? "Title" : "Subject"}</Text><TextInput accessibilityLabel={forSelf ? "Title" : "Subject"} style={s.input} value={subject} onChangeText={setSubject} maxLength={forSelf ? 100 : 200} editable={!busy} /></>}
    <Text style={s.text}>Message</Text><TextInput accessibilityLabel="Message" style={[s.input, { minHeight: 120, textAlignVertical: "top" }]} multiline value={body} onChangeText={setBody} maxLength={forSelf ? 500 : email ? 10000 : 1600} editable={!busy} />
    <Text style={[s.muted, { textAlign: "right" }]}>{body.length}/{forSelf ? 500 : email ? 10000 : 1600} characters</Text>
    {forSelf && !inApp && <Text style={s.text}>Push notifications open the Notifications screen.</Text>}
    <Button variant="primary" title={inApp ? "Create notification" : "Queue message"} icon="Notifications" disabled={busy || !info} onPress={queue} />
    {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    {!!message && <Text accessibilityRole="alert" style={s.text}>{message}</Text>}
    <Text style={[s.heading, { borderTopWidth: 1, borderColor: "#94a3b855", paddingTop: 16 }]}>Recent messages</Text>
    {info?.items.length === 0 && <Text style={s.text}>{inApp ? "No notifications yet." : "No queued messages yet."}</Text>}
    {messagesByDate(info?.items).map(({ day, label, messages }) => (
      <Fragment key={day}>
        <MessageDateHeader label={label} day={day} count={messages.length} />
        {messages.map(item => <View key={item.id} style={[s.card, inApp && item.status === "Unread" && s.unreadMessage]}>
          {!!item.title && <Text style={s.heading}>{item.title}</Text>}
          {!forSelf && <Text style={s.text}>To: {item.recipient}</Text>}
          <Text style={s.text}>{item.body}</Text>
          <Text style={s.muted}>{item.localTime}</Text>
          <Text style={s.muted}>{inApp ? item.status : forSelf ? `Pending: ${item.pending} / Completed: ${item.completed} / Failed: ${item.failed}` : `${item.status} / Attempts: ${item.attempts}`}</Text>
        </View>)}
      </Fragment>
    ))}
  </View>;
}
