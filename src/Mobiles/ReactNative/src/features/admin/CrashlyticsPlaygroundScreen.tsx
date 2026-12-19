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
    <Button title="Record non-fatal test report" disabled={!available} onPress={record} />
    <Button title="Trigger test crash" danger disabled={!available} onPress={() => Alert.alert(
      "Trigger test crash",
      "Crash this app now? Reopen it to send the test report.",
      [{ text: "Cancel", style: "cancel" }, { text: "Confirm crash", style: "destructive", onPress: crashForCrashlyticsTest }],
    )} />
    {!!status && <Text accessibilityLiveRegion="polite" style={s.secondaryButtonText}>{status}</Text>}
  </View>;
}
