import { useWorkspaceScroll } from "../../shared/ui/WorkspaceScroll";
import { Alert, FlatList, Pressable, Text, TextInput, View } from "react-native";
import { Button, Sheet, useStyles } from "../../shared/ui/ui";
import { DeviceScreen, type ScreenProps } from "./DeviceScreen";
import { useContacts } from "./device";

export default function ContactsPlaygroundScreen({ dark, onBack }: ScreenProps) {
  const scroll = useWorkspaceScroll({ floating: true, gap: 1 });
  const directory = useContacts();
  const { people, person, select, send } = directory;
  const s = useStyles();
  const surface = dark ? "#1e293b" : "#fff";
  function act(action: string) {
    select(undefined);
    void send(action, { id: person?.id });
  }
  return <DeviceScreen title="Contacts" device={directory} onBack={onBack} label="Add contact" add={() => send("create")}>
    {header => <>
      <FlatList {...scroll} data={people} keyExtractor={p => p.id}
        ListHeaderComponent={<View style={{ gap: 12, paddingBottom: 12 }}>
          {header}
          <TextInput style={[s.input, { height: 50, borderRadius: 12, backgroundColor: surface }]}
            accessibilityLabel="Search contacts" placeholder="Search name, phone or email"
            placeholderTextColor={s.muted.color} value={directory.query} onChangeText={directory.search} />
          <View style={{ flexDirection: "row", gap: 8 }}>
            {["All", "Phone", "Email"].map(label => <Button key={label} title={label}
              style={{ flex: 1, paddingHorizontal: 2, borderRadius: 12, minHeight: 44, backgroundColor: surface }} variant={directory.filter === label ? "primary" : "secondary"}
              onPress={() => directory.choose(label)} />)}
          </View>
          <Text style={[s.muted, { marginVertical: 0 }]}>{directory.count}</Text>
        </View>}
        renderItem={({ item }) => <Pressable style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 12, backgroundColor: surface }}
          onPress={() => select(item)}>
          <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center",
            backgroundColor: dark ? "#36355c" : "#eef2ff" }}>
            <Text style={{ color: dark ? "#b6b5ff" : "#4338ca", fontSize: 18, fontWeight: "600" }}>{item.name.slice(0, 1).toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={[s.text, { fontWeight: "600", fontSize: 16 }]}>{item.name}</Text>
            <Text style={[s.muted, { marginVertical: 0 }]}>{item.phones[0] || item.emails[0] || item.company}</Text>
          </View>
          <Text style={[s.muted, { fontSize: 24 }]}>{"\u203a"}</Text>
        </Pressable>} />
      {person && <Sheet title={person.name} close={() => select(undefined)} footer={<>
        <Button title="Delete" danger onPress={() => Alert.alert("Delete " + person.name + "?",
          "This also deletes it from your phone.", [{ text: "Cancel" }, { text: "Delete", style: "destructive", onPress: () => act("delete") }])} />
        <Button title="Edit" variant="primary" onPress={() => act("edit")} />
      </>}>
        <Text style={s.text}>{person.company}</Text>
        {person.phones.map(value => <View key={value} style={{ gap: 6 }}>
          <Text style={s.text}>{value}</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Button title="Call" icon="Phone" onPress={() => send("call", { value })} />
            <Button title="Message" onPress={() => send("message", { value })} />
          </View>
        </View>)}
        {person.emails.map(value => <Button key={value} title={value} icon="Email" onPress={() => send("email", { value })} />)}
        <Button title="Open in Contacts" icon="Contacts" onPress={() => act("view")} />
      </Sheet>}
    </>}
  </DeviceScreen>;
}
