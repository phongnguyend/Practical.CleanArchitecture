import { ScreenHeader } from "../../shared/ui/ScreenHeader";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { getTokenTimes } from "../../core/auth/session";
import { Button, useStyles } from "../../shared/ui/ui";
import { timeAgo, timestamp, useRefreshStatus } from "../notifications/refreshStatus";

function StatusRow({ label, status }: { label: string; status: string }) {
  const s = useStyles();
  const [backgroundColor, color] = ["Connected", "Refreshed"].includes(status)
    ? ["#dcfce7", "#166534"]
    : ["Failed", "Disconnected"].includes(status)
      ? ["#ffe4e6", "#9f1239"]
      : ["#fef3c7", "#92400e"];
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
      <Text style={s.text}>{label}</Text>
      <View style={{ backgroundColor, borderRadius: 24, paddingHorizontal: 12, paddingVertical: 5 }}>
        <Text style={{ color, fontWeight: "600" }}>{status}</Text>
      </View>
    </View>
  );
}

export default function DiagnosticsScreen({ signalRStatus, onReauthenticate }: { signalRStatus: string; onReauthenticate: () => void }) {
  const s = useStyles();
  const refresh = useRefreshStatus();
  const tokens = getTokenTimes();
  const sectionHeading = [s.heading, { borderTopWidth: 1, borderColor: s.card.borderColor, paddingTop: 12 }];
  const [selected, setSelected] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <>
      <ScreenHeader title="Diagnostics" />
      <Text style={sectionHeading}>Notification refresh</Text>
      <StatusRow label="Last refresh status" status={refresh.status} />
      {([
        ["Last refresh started at", refresh.startedAt, "Not yet"],
        ["Last refresh finished at", refresh.finishedAt, "-"],
      ] as const).map(([label, at, fallback]) => (
        <View key={label}>
          <Text style={s.text}>{label}</Text>
          <Text style={[s.secondaryButtonText, { paddingVertical: 9 }]} accessibilityRole="button" onPress={at == null ? undefined : () => setSelected(selected === label ? null : label)}>
            {selected === label && at != null ? timestamp(at) : timeAgo(now, at, fallback)}
          </Text>
        </View>
      ))}
      <Text style={s.muted}>Tap a time for UTC</Text>
      <Text style={sectionHeading}>SignalR</Text>
      <StatusRow label="Connection status" status={signalRStatus} />
      <Text style={sectionHeading}>Authentication</Text>
      {([
        ["Access token issued at", tokens.access.issuedAt],
        ["Access token expires at", tokens.access.expiresAt],
        ...(tokens.refresh ? [
          ["Refresh token issued at", tokens.refresh.issuedAt],
          ["Refresh token expires at", tokens.refresh.expiresAt],
        ] as const : []),
      ] as const).map(([label, at]) => (
        <View key={label}>
          <Text style={s.text}>{label}</Text>
          <Text style={[s.secondaryButtonText, { paddingVertical: 9 }]} accessibilityRole="button"
            onPress={at == null ? undefined : () => setSelected(selected === label ? null : label)}>
            {selected === label && at != null ? timestamp(at) : timeAgo(now, at, "Unavailable")}
          </Text>
        </View>
      ))}
      {!tokens.refresh && <Text style={s.text}>Refresh token: Not issued</Text>}
      <Button title="Reauthenticate" icon="Sign in" variant="primary" onPress={onReauthenticate} />
    </>
  );
}
