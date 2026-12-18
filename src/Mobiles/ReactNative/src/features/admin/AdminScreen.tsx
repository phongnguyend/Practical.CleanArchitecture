import { Text, View } from "react-native";
import { Button, useStyles } from "../../shared/ui/ui";
import NotificationPlaygrounds from "./NotificationPlaygrounds";
import CrashlyticsPlayground from "./CrashlyticsPlayground";
import SentryPlayground from "./SentryPlayground";

export type AdminPage = "admin" | "playgrounds" | "mobilepush" | "webpush" | "inapp" | "email" | "sms" | "crashlytics" | "sentry";

export default function AdminScreen({ page = "admin", onInboxChanged, onNavigate }: {
  page?: AdminPage;
  onInboxChanged?: () => void;
  onNavigate: (page: AdminPage) => void;
}) {
  const s = useStyles();
  return (
    <View style={{ gap: 12 }}>
      {page === "admin" ? (
        <>
          <Text accessibilityRole="header" style={s.sectionTitle}>Admin</Text>
          <Button title="Playgrounds" onPress={() => onNavigate("playgrounds")} />
        </>
      ) : page === "playgrounds" ? (
        <>
          <Button title="Back to Admin" onPress={() => onNavigate("admin")} />
          <Text accessibilityRole="header" style={s.sectionTitle}>Playgrounds</Text>
          <Button title="Web Push" onPress={() => onNavigate("webpush")} />
          <Button title="Mobile Push" onPress={() => onNavigate("mobilepush")} />
          <Button title="In-App" onPress={() => onNavigate("inapp")} />
          <Button title="Email" onPress={() => onNavigate("email")} />
          <Button title="SMS" onPress={() => onNavigate("sms")} />
          <Button title="Crashlytics" onPress={() => onNavigate("crashlytics")} />
          <Button title="Sentry" onPress={() => onNavigate("sentry")} />
        </>
      ) : (
        <>
          <Button title="Back to Playgrounds" onPress={() => onNavigate("playgrounds")} />
          {page === "crashlytics" ? <CrashlyticsPlayground /> :
            page === "sentry" ? <SentryPlayground /> :
            <NotificationPlaygrounds key={page} channel={page} onInboxChanged={onInboxChanged} />}
        </>
      )}
    </View>
  );
}
