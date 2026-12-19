import { requireNativeView } from "expo";
import { useRef, useState, type Ref } from "react";
import { View, type ViewProps } from "react-native";
import { ScreenBack, ScreenHeader } from "../../shared/ui/ScreenHeader";
import { FloatingCreateButton } from "../../shared/ui/FloatingCreateButton";
import { useStyles } from "../../shared/ui/ui";

type ContactsHandle = {
  refresh(): Promise<void>;
  addContact(): Promise<void>;
};

const PhoneContacts = requireNativeView<ViewProps & {
  ref: Ref<ContactsHandle>;
  dark: boolean;
  onAvailabilityChange: (event: { nativeEvent: { writable: boolean } }) => void;
}>("PhoneContacts");

export default function ContactsScreen({ dark, onBack }: { dark: boolean; onBack: () => void }) {
  const contacts = useRef<ContactsHandle>(null);
  const [writable, setWritable] = useState(false);
  const styles = useStyles();
  return (
    <View style={[styles.body, { flex: 1, paddingBottom: 16 }]}>
      <ScreenBack.Provider value={{ label: "Back to Playgrounds", go: onBack }}>
        <ScreenHeader title="Contacts" refresh={() => void contacts.current?.refresh()} />
      </ScreenBack.Provider>
      <PhoneContacts ref={contacts} style={{ flex: 1 }} dark={dark}
        onAvailabilityChange={event => setWritable(event.nativeEvent.writable)} />
      {writable && <FloatingCreateButton title="Add contact" onPress={() => void contacts.current?.addContact()} />}
    </View>
  );
}
