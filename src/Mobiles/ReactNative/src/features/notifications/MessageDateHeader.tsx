import { Text, View } from "react-native";
import { useStyles } from "../../shared/ui/ui";

export function MessageDateHeader({ label, day, count }: { label: string; day: string; count: number }) {
  const s = useStyles();
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={label + " " + day + ", " + count + " messages on this page"}
      style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 10, marginBottom: 4 }}>
      {!!label && <Text style={[s.heading, { fontSize: 13, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 9, backgroundColor: "#818cf82b" }]}>{label}</Text>}
      <Text style={[s.muted, { fontSize: 13, fontWeight: "500", flexShrink: 1 }]}>{day}</Text>
      <View style={{ flex: 1, height: 1, backgroundColor: "#94a3b866" }} />
      <Text style={[s.heading, { fontSize: 12, minWidth: 26, textAlign: "center", paddingHorizontal: 7, paddingVertical: 4, borderRadius: 14, backgroundColor: "#94a3b826" }]}>{count}</Text>
    </View>
  );
}
