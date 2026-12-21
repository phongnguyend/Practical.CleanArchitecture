import { ScreenBack } from "../../shared/ui/ScreenHeader";
import { Text, View } from "react-native";
import { Button, useStyles } from "../../shared/ui/ui";
import LocationPlaygroundScreen from "./LocationPlaygroundScreen";
import MediaPlaygroundScreen from "./MediaPlaygroundScreen";
import DiagnosticsScreen from "./DiagnosticsScreen";
import PlaygroundsScreen from "./PlaygroundsScreen";
import NotificationPlaygroundsScreen from "./NotificationPlaygroundsScreen";
import CrashlyticsPlaygroundScreen from "./CrashlyticsPlaygroundScreen";
import SentryPlaygroundScreen from "./SentryPlaygroundScreen";

export type AdminPage = "admin" | "calendar" | "contacts" | "media" | "location" | "diagnostics" | "playgrounds" | "notification" | "mobilepush" | "webpush" | "inapp" | "email" | "sms" | "crashlytics" | "sentry";

export default function AdminScreen({ onReauthenticate, onCalendar, page = "admin", signalRStatus = "Disconnected", onInboxChanged, onNavigate }: {
  onCalendar: () => void;
  onReauthenticate: () => void;
  page?: AdminPage;
  signalRStatus?: string;
  onInboxChanged?: () => void;
  onNavigate: (page: AdminPage) => void;
}) {
  const s = useStyles();
  const parent = page === "diagnostics" || page === "playgrounds" ? "admin"
    : ["location", "media", "notification", "crashlytics", "sentry"].includes(page) ? "playgrounds" : "notification";
  const back = page === "admin" ? undefined : {
    label: parent === "admin" ? "Back to Admin" : parent === "playgrounds" ? "Back to Playgrounds" : "Back to Notifications",
    go: () => onNavigate(parent),
  };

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
        return <DiagnosticsScreen onReauthenticate={onReauthenticate} signalRStatus={signalRStatus} />;
      case "location":
        return <LocationPlaygroundScreen />;
      case "media":
        return <MediaPlaygroundScreen />;
      case "contacts":
      case "calendar":
      case "playgrounds":
        return <PlaygroundsScreen onCalendar={onCalendar} onNavigate={onNavigate} />;
      case "crashlytics":
        return <CrashlyticsPlaygroundScreen />;
      case "sentry":
        return <SentryPlaygroundScreen />;
      default:
        return <NotificationPlaygroundsScreen page={page} onNavigate={onNavigate} onInboxChanged={onInboxChanged} />;
    }
  }

  return (
    <View style={{ gap: 12 }}>
      <ScreenBack.Provider value={back}>{content()}</ScreenBack.Provider>
    </View>
  );
}
