import { Text } from "react-native";
import { Button, useStyles } from "../../shared/ui/ui";
import type { AdminPage } from "./AdminScreen";

export default function PlaygroundsScreen({ onNavigate }: { onNavigate: (page: AdminPage) => void }) {
  const s = useStyles();
  return (
    <>
      <Button title="Back to Admin" onPress={() => onNavigate("admin")} />
      <Text accessibilityRole="header" style={s.sectionTitle}>Playgrounds</Text>
      <Button title="Notifications" onPress={() => onNavigate("notification")} />
      <Button title="Crashlytics" onPress={() => onNavigate("crashlytics")} />
      <Button title="Sentry" onPress={() => onNavigate("sentry")} />
    </>
  );
}
