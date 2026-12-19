import { requireNativeView } from "expo";
import { useRef, useState, type Ref } from "react";
import { View, type ViewProps } from "react-native";
import { ScreenBack, ScreenHeader } from "../../shared/ui/ScreenHeader";
import { FloatingCreateButton } from "../../shared/ui/FloatingCreateButton";
import { useStyles } from "../../shared/ui/ui";

type CalendarHandle = {
  refresh(): Promise<void>;
  addEvent(): Promise<void>;
};

const PhoneCalendar = requireNativeView<ViewProps & {
  ref: Ref<CalendarHandle>;
  dark: boolean;
  onAvailabilityChange: (event: { nativeEvent: { writable: boolean } }) => void;
}>("PhoneCalendar");

export default function CalendarScreen({ dark, onBack }: { dark: boolean; onBack: () => void }) {
  const calendar = useRef<CalendarHandle>(null);
  const [writable, setWritable] = useState(false);
  const styles = useStyles();
  return (
    <View style={[styles.body, { flex: 1, paddingBottom: 16 }]}>
      <ScreenBack.Provider value={{ label: "Back to Playgrounds", go: onBack }}>
        <ScreenHeader title="Calendar" refresh={() => void calendar.current?.refresh()} />
      </ScreenBack.Provider>
      <PhoneCalendar ref={calendar} style={{ flex: 1 }} dark={dark}
        onAvailabilityChange={event => setWritable(event.nativeEvent.writable)} />
      {writable && <FloatingCreateButton title="Add event" onPress={() => void calendar.current?.addEvent()} />}
    </View>
  );
}
