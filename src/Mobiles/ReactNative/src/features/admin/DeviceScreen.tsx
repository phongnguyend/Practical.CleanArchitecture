import type { ReactNode } from "react";
import { ScrollView, Text, View } from "react-native";
import { ScreenBack, ScreenHeader } from "../../shared/ui/ScreenHeader";
import { FloatingCreateButton } from "../../shared/ui/FloatingCreateButton";
import { Button, useStyles } from "../../shared/ui/ui";
import { useWorkspaceScroll } from "../../shared/ui/WorkspaceScroll";

export type ScreenProps = { dark: boolean; onBack(): void };

type Props = {
  title: string;
  device: {
    data?: { allowed: boolean };
    refresh(): void;
    send(action: string): Promise<void>;
    error: string;
  };
  onBack(): void;
  label: string;
  add?: () => void;
  children: (header: ReactNode) => ReactNode;
};

export function DeviceScreen({ title, device, onBack, label, add, children }: Props) {
  const scroll = useWorkspaceScroll();
  const styles = useStyles();
  const header = <>
    <ScreenBack.Provider value={{ label: "Back to Playgrounds", go: onBack }}>
      <ScreenHeader title={title} refresh={device.refresh} />
    </ScreenBack.Provider>
    {!!device.error && <Text style={styles.error}>{device.error}</Text>}
  </>;
  if (!device.data?.allowed) {
    return <ScrollView {...scroll}>
      {header}
      {device.data?.allowed === false && <>
        <Button title={"Allow " + title.toLowerCase() + " access"} icon={title} variant="primary" onPress={() => device.send("allow")} />
        <Button title="Open settings" onPress={() => device.send("settings")} />
      </>}
    </ScrollView>;
  }
  return <View style={{ flex: 1 }}>
    {children(header)}
    {add && <FloatingCreateButton title={label} onPress={add} />}
  </View>;
}
