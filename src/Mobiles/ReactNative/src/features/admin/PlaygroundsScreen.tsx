import { Text } from "react-native";
import { ScreenHeader } from "../../shared/ui/ScreenHeader";
import { Button, useStyles } from "../../shared/ui/ui";
import type { AdminPage } from "./AdminScreen";

export default function PlaygroundsScreen({ onCalendar, onNavigate }: { onCalendar: () => void; onNavigate: (page: AdminPage) => void }) {
  const s = useStyles();
  return (
    <>
      <ScreenHeader title="Playgrounds" />
      <Button title="Notifications" onPress={() => onNavigate("notification")} />
      <Text style={s.heading}>Device tools</Text>
      <Button title="Calendar" onPress={onCalendar} />
      <Button title="Contacts" onPress={() => onNavigate("contacts")} />
      <Button title="Media" onPress={() => onNavigate("media")} />
      <Button title="Location" onPress={() => onNavigate("location")} />
      <Text style={s.heading}>Error reporting</Text>
      <Button title="Crashlytics" onPress={() => onNavigate("crashlytics")} />
      <Button title="Sentry" onPress={() => onNavigate("sentry")} />
    </>
  );
}
