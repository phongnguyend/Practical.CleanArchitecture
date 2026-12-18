import { Text } from "react-native";
import { Button, useStyles } from "../../shared/ui/ui";
import type { AdminPage } from "./AdminScreen";
import NotificationPlayground from "./NotificationPlayground";

export default function NotificationPlaygroundsScreen({ page, onNavigate, onInboxChanged }: {
  page: "notification" | "webpush" | "mobilepush" | "inapp" | "email" | "sms";
  onNavigate: (page: AdminPage) => void;
  onInboxChanged?: () => void;
}) {
  const s = useStyles();
  if (page !== "notification") {
    return (
      <>
        <Button title="Back to Notifications" onPress={() => onNavigate("notification")} />
        <NotificationPlayground key={page} channel={page} onInboxChanged={onInboxChanged} />
      </>
    );
  }

  return (
    <>
      <Button title="Back to Playgrounds" onPress={() => onNavigate("playgrounds")} />
      <Text accessibilityRole="header" style={s.sectionTitle}>Notifications</Text>
      <Button title="Web Push" onPress={() => onNavigate("webpush")} />
      <Button title="Mobile Push" onPress={() => onNavigate("mobilepush")} />
      <Button title="In-App" onPress={() => onNavigate("inapp")} />
      <Button title="Email" onPress={() => onNavigate("email")} />
      <Button title="SMS" onPress={() => onNavigate("sms")} />
    </>
  );
}
