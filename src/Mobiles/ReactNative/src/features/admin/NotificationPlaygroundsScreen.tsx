import { Text } from "react-native";
import { ScreenHeader } from "../../shared/ui/ScreenHeader";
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
        <NotificationPlayground key={page} channel={page} onInboxChanged={onInboxChanged} />
      </>
    );
  }

  return (
    <>
      <ScreenHeader title="Notifications" />
      <Text style={s.muted}>Choose a channel to compose a message and review its history.</Text>
      <Text style={s.heading}>Push notifications</Text>
      <Button title="Web Push" onPress={() => onNavigate("webpush")} />
      <Button title="Mobile Push" onPress={() => onNavigate("mobilepush")} />
      <Text style={s.heading}>Messages</Text>
      <Button title="In-App" onPress={() => onNavigate("inapp")} />
      <Button title="Email" onPress={() => onNavigate("email")} />
      <Button title="SMS" onPress={() => onNavigate("sms")} />
    </>
  );
}
