import { Text, View } from "react-native";
import { Button, useStyles } from "../../shared/ui/ui";
import DiagnosticsScreen from "./DiagnosticsScreen";
import PlaygroundsScreen from "./PlaygroundsScreen";
import NotificationPlaygroundsScreen from "./NotificationPlaygroundsScreen";
import CrashlyticsPlaygroundScreen from "./CrashlyticsPlaygroundScreen";
import SentryPlaygroundScreen from "./SentryPlaygroundScreen";

export type AdminPage = "admin" | "diagnostics" | "playgrounds" | "notification" | "mobilepush" | "webpush" | "inapp" | "email" | "sms" | "crashlytics" | "sentry";

export default function AdminScreen({ page = "admin", signalRStatus = "Disconnected", onInboxChanged, onNavigate }: {
  page?: AdminPage;
  signalRStatus?: string;
  onInboxChanged?: () => void;
  onNavigate: (page: AdminPage) => void;
}) {
  const s = useStyles();
  const backToPlaygrounds = <Button title="Back to Playgrounds" onPress={() => onNavigate("playgrounds")} />;

  function content() {
    switch (page) {
      case "admin":
        return (
          <>
            <Text accessibilityRole="header" style={s.sectionTitle}>Admin</Text>
            <Button title="Playgrounds" onPress={() => onNavigate("playgrounds")} />
            <Button title="Diagnostics" onPress={() => onNavigate("diagnostics")} />
          </>
        );
      case "diagnostics":
        return <DiagnosticsScreen signalRStatus={signalRStatus} onBack={() => onNavigate("admin")} />;
      case "playgrounds":
        return <PlaygroundsScreen onNavigate={onNavigate} />;
      case "crashlytics":
        return <>{backToPlaygrounds}<CrashlyticsPlaygroundScreen /></>;
      case "sentry":
        return <>{backToPlaygrounds}<SentryPlaygroundScreen /></>;
      default:
        return <NotificationPlaygroundsScreen page={page} onNavigate={onNavigate} onInboxChanged={onInboxChanged} />;
    }
  }

  return (
    <View style={{ gap: 12 }}>
      {content()}
    </View>
  );
}
