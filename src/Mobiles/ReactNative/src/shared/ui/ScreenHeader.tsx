import { createContext, useContext, type ReactNode } from "react";
import { Text, View } from "react-native";
import { Button, useStyles } from "./ui";

export const ScreenBack = createContext<{ label: string; go: () => void } | undefined>(undefined);

export function ScreenHeader({ title, leading, refresh, refreshLabel = "Refresh", busy }: {
  title: string;
  leading?: ReactNode;
  refresh?: () => void;
  refreshLabel?: string;
  busy?: boolean;
}) {
  const s = useStyles();
  const back = useContext(ScreenBack);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      {leading ?? (back && <Button iconOnly icon="Back" title={back.label} onPress={back.go} />)}
      <Text accessibilityRole="header" style={[s.sectionTitle, { flex: 1, fontSize: 23 }]}>{title}</Text>
      {refresh && <Button iconOnly icon="Refresh" title={refreshLabel} disabled={busy} onPress={refresh} />}
    </View>
  );
}
