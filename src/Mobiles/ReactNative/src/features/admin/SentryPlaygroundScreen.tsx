import { ScreenHeader } from "../../shared/ui/ScreenHeader";
import { useState } from "react";
import { Alert, Text, View } from "react-native";
import { crashForSentryTest, recordSentryTest, sentryAvailable } from "../../core/diagnostics/sentry";
import { Button, useStyles } from "../../shared/ui/ui";

export default function SentryPlaygroundScreen() {
  const s = useStyles();
  const available = sentryAvailable();
  const [status, setStatus] = useState("");
  function record() {
    try {
      recordSentryTest();
      setStatus("Test event recorded locally. Check Sentry for delivery.");
    } catch {
      setStatus("Could not record the Sentry test event.");
    }
  }
  return <View style={[s.card, { gap: 12 }]}>
    <ScreenHeader title="Sentry" />
    {!available && <Text style={s.secondaryButtonText}>Sentry is not enabled for this build.</Text>}
    <Text style={s.text}>Record a handled error while keeping the app open.</Text>
    <Button variant="primary" title="Record non-fatal test event" disabled={!available} onPress={record} />
    <View style={{ borderTopWidth: 1, borderTopColor: "#94a3b855", paddingTop: 16, marginTop: 6, gap: 8 }}>
      <Text style={s.heading}>Test crash</Text>
      <Text style={s.muted}>This closes the app immediately. Reopen it to send the report.</Text>
    </View>
    <Button title="Trigger test crash" danger disabled={!available} onPress={() => Alert.alert(
      "Trigger test crash",
      "Crash this app now? Reopen it to send the test report.",
      [{ text: "Cancel", style: "cancel" }, { text: "Confirm crash", style: "destructive", onPress: crashForSentryTest }],
    )} />
    {!!status && <Text accessibilityLiveRegion="polite" style={s.secondaryButtonText}>{status}</Text>}
  </View>;
}
