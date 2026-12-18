import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Button, useStyles } from "../../shared/ui/ui";
import { timeAgo, timestamp, useRefreshStatus } from "../notifications/refreshStatus";

export default function DiagnosticsScreen({ signalRStatus, onBack }: { signalRStatus: string; onBack: () => void }) {
  const s = useStyles();
  const refresh = useRefreshStatus();
  const sectionHeading = [s.heading, { borderTopWidth: 1, borderColor: s.card.borderColor, paddingTop: 12 }];
  const [selected, setSelected] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <>
      <Button title="Back to Admin" onPress={onBack} />
      <Text accessibilityRole="header" style={s.sectionTitle}>Diagnostics</Text>
      <Text style={sectionHeading}>Notification refresh</Text>
      <Text style={s.text}>Tap a time for UTC</Text>
      <View>
        <Text style={s.heading}>Last refresh status</Text>
        <Text style={s.text}>{refresh.status}</Text>
      </View>
      {([
        ["Last refresh started at", refresh.startedAt, "Not yet"],
        ["Last refresh finished at", refresh.finishedAt, "-"],
      ] as const).map(([label, at, fallback]) => (
        <View key={label}>
          <Text style={s.heading}>{label}</Text>
          <Text style={s.text} onPress={at == null ? undefined : () => setSelected(selected === label ? null : label)}>
            {selected === label && at != null ? timestamp(at) : timeAgo(now, at, fallback)}
          </Text>
        </View>
      ))}
      <Text style={sectionHeading}>SignalR</Text>
      <View>
        <Text style={s.heading}>Connection status</Text>
        <Text style={s.text}>{signalRStatus}</Text>
      </View>
    </>
  );
}
