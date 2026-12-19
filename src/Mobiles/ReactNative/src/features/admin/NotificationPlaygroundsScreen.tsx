import { ScreenHeader } from "../../shared/ui/ScreenHeader";
import { Button } from "../../shared/ui/ui";
import type { AdminPage } from "./AdminScreen";
import NotificationPlayground from "./NotificationPlayground";

export default function NotificationPlaygroundsScreen({ page, onNavigate, onInboxChanged }: {
  page: "notification" | "webpush" | "mobilepush" | "inapp" | "email" | "sms";
  onNavigate: (page: AdminPage) => void;
  onInboxChanged?: () => void;
}) {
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
      <Button title="Web Push" onPress={() => onNavigate("webpush")} />
      <Button title="Mobile Push" onPress={() => onNavigate("mobilepush")} />
      <Button title="In-App" onPress={() => onNavigate("inapp")} />
      <Button title="Email" onPress={() => onNavigate("email")} />
      <Button title="SMS" onPress={() => onNavigate("sms")} />
    </>
  );
}
