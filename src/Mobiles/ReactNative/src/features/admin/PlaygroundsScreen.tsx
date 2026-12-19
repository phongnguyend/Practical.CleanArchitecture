import { ScreenHeader } from "../../shared/ui/ScreenHeader";
import { Button } from "../../shared/ui/ui";
import type { AdminPage } from "./AdminScreen";

export default function PlaygroundsScreen({ onCalendar, onNavigate }: { onCalendar: () => void; onNavigate: (page: AdminPage) => void }) {
  return (
    <>
      <ScreenHeader title="Playgrounds" />
      <Button title="Notifications" onPress={() => onNavigate("notification")} />
      <Button title="Calendar" onPress={onCalendar} />
      <Button title="Contacts" onPress={() => onNavigate("contacts")} />
      <Button title="Crashlytics" onPress={() => onNavigate("crashlytics")} />
      <Button title="Sentry" onPress={() => onNavigate("sentry")} />
    </>
  );
}
