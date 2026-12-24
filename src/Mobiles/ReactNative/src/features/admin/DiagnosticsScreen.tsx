import { ScreenHeader } from "../../shared/ui/ScreenHeader";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { getTokenTimes } from "../../core/auth/session";
import { Button, useStyles } from "../../shared/ui/ui";
import { timeAgo, timestamp, useRefreshStatus } from "../notifications/refreshStatus";

function StatusRow({ label, status }: { label: string; status: string }) {
  const s = useStyles();
  const [backgroundColor, color] = ["Connected", "Refreshed", "Available"].includes(status)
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
  function timeRow(label: string, at?: number, fallback = "Unknown") {
    return (
      <View>
        <Text style={s.text}>{label}</Text>
        {at == null ? <Text style={s.muted}>{fallback}</Text> : (
          <Text style={[s.secondaryButtonText, { paddingVertical: 9 }]} accessibilityRole="button"
            onPress={() => setSelected(selected === label ? null : label)}>
            {selected === label ? timestamp(at) : timeAgo(now, at)}
          </Text>
        )}
      </View>
    );
  }
  return (
    <>
      <ScreenHeader title="Diagnostics" />
      <Text style={sectionHeading}>Notification refresh</Text>
      <StatusRow label="Last refresh status" status={refresh.status} />
      {timeRow("Last refresh started", refresh.startedAt, "Not yet")}
      {timeRow("Last refresh finished", refresh.finishedAt, "-")}
      <Text style={s.muted}>Tap a time for UTC</Text>
      <Text style={sectionHeading}>SignalR</Text>
      <StatusRow label="Connection status" status={signalRStatus} />
      <Text style={sectionHeading}>Authentication</Text>
      {timeRow("Access token issued", tokens.access.issuedAt)}
      {timeRow("Access token expires", tokens.access.expiresAt)}
      <StatusRow label="Refresh token status" status={tokens.refresh ? "Available" : "Not issued"} />
      {tokens.refresh && (
        <>
          {timeRow("Refresh token issued", tokens.refresh.issuedAt)}
          {timeRow("Refresh token expires", tokens.refresh.expiresAt)}
        </>
      )}
      <Button title="Reauthenticate" icon="Sign in" variant="primary" onPress={onReauthenticate} />
    </>
  );
}
