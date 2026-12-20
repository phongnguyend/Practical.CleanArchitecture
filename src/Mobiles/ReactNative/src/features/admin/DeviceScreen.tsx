import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { ScreenBack, ScreenHeader } from "../../shared/ui/ScreenHeader";
import { FloatingCreateButton } from "../../shared/ui/FloatingCreateButton";
import { Button, useStyles } from "../../shared/ui/ui";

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
  children: ReactNode;
};

export function DeviceScreen({ title, device, onBack, label, add, children }: Props) {
  const styles = useStyles();
  return <View style={[styles.body, { flex: 1, paddingBottom: 16 }]}>
    <ScreenBack.Provider value={{ label: "Back to Playgrounds", go: onBack }}>
      <ScreenHeader title={title} refresh={device.refresh} />
    </ScreenBack.Provider>
    {!!device.error && <Text style={styles.error}>{device.error}</Text>}
    {device.data?.allowed === false && <>
      <Button title={"Allow " + title.toLowerCase() + " access"} icon={title} variant="primary" onPress={() => device.send("allow")} />
      <Button title="Open settings" onPress={() => device.send("settings")} />
    </>}
    {device.data?.allowed && <>
      {children}
      {add && <FloatingCreateButton title={label} onPress={add} />}
    </>}
  </View>;
}
