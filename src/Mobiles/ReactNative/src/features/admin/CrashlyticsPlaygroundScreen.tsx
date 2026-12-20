import { ScreenHeader } from "../../shared/ui/ScreenHeader";
import { useState } from "react";
import { Alert, Text, View } from "react-native";
import { crashForCrashlyticsTest, crashlyticsAvailable, recordCrashlyticsTest } from "../../core/diagnostics/crashlytics";
import { Button, useStyles } from "../../shared/ui/ui";

export default function CrashlyticsPlaygroundScreen() {
  const s = useStyles();
  const available = crashlyticsAvailable();
  const [status, setStatus] = useState("");
  function record() {
    try {
      recordCrashlyticsTest();
      setStatus("Test report recorded locally. Check Firebase for delivery.");
    } catch {
      setStatus("Could not record the Crashlytics test report.");
    }
  }
  return <View style={[s.card, { gap: 12 }]}>
    <ScreenHeader title="Crashlytics" />
    {!available && <Text style={s.secondaryButtonText}>Crashlytics is not enabled for this build.</Text>}
    <Text style={s.text}>Record a handled error while keeping the app open.</Text>
    <Button variant="primary" title="Record non-fatal test report" disabled={!available} onPress={record} />
    <View style={{ borderTopWidth: 1, borderTopColor: "#94a3b855", paddingTop: 16, marginTop: 6, gap: 8 }}>
      <Text style={s.heading}>Test crash</Text>
      <Text style={s.muted}>This closes the app immediately. Reopen it to send the report.</Text>
    </View>
    <Button title="Trigger test crash" danger disabled={!available} onPress={() => Alert.alert(
      "Trigger test crash",
      "Crash this app now? Reopen it to send the test report.",
      [{ text: "Cancel", style: "cancel" }, { text: "Confirm crash", style: "destructive", onPress: crashForCrashlyticsTest }],
    )} />
    {!!status && <Text accessibilityLiveRegion="polite" style={s.secondaryButtonText}>{status}</Text>}
  </View>;
}
