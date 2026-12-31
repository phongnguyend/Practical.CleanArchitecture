import { useWorkspaceScroll } from "../../shared/ui/WorkspaceScroll";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useState } from "react";
import { Alert, Platform, Pressable, ScrollView, Switch, Text, TextInput, View } from "react-native";
import { Button, Sheet, useStyles } from "../../shared/ui/ui";
import { DeviceScreen, type ScreenProps } from "./DeviceScreen";
import { dayLabel, colorOf, modes, summary, useCalendar } from "./device";

export default function CalendarPlaygroundScreen({ dark, onBack }: ScreenProps) {
  const scroll = useWorkspaceScroll({ floating: true });
  const calendar = useCalendar();
  const { date, select, month, mode, draft, patch, sources, send } = calendar;
  const s = useStyles();
  const surface = dark ? "#1e293b" : "#fff";
  const accent = dark ? "#b6b5ff" : "#4f46e5";
  const panel = { backgroundColor: surface, borderColor: "#7c8ca840", borderWidth: 1, borderRadius: 16, padding: 8 };
  const nav = { width: 40, borderWidth: 0, backgroundColor: surface };
  const [picker, setPicker] = useState<{ key: "start" | "end"; type: "date" | "time" }>();
  function close() {
    setPicker(undefined);
    calendar.edit(undefined);
  }
  function act(action: string) {
    void send(action, draft);
    close();
  }
  return <DeviceScreen title="Calendar" device={calendar} onBack={onBack}
    label="Add event" add={sources.length ? calendar.add : undefined}>
    {header => <>
      {calendar.menu && <Sheet title="Calendar view" close={() => calendar.showMenu(false)}>
        {modes.map(option => <Button key={option} title={option} variant={mode === option ? "primary" : "secondary"}
          onPress={() => {
            calendar.choose(option);
            calendar.showMenu(false);
          }} />)}
      </Sheet>}
      <ScrollView {...scroll}>
        {header}
        <View style={panel}>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <Text adjustsFontSizeToFit numberOfLines={1} style={[s.text, { flex: 1, marginHorizontal: 5, fontSize: 18, fontWeight: "600" }]}>{calendar.label}</Text>
            <Button title="Today" style={{ height: 44, minHeight: 44, paddingHorizontal: 6, paddingVertical: 0, borderWidth: 0,
              backgroundColor: dark ? "#343459" : "#eeedff" }} onPress={calendar.goToday} />
            <Button title="Previous month" iconOnly style={nav} onPress={() => select(month(-1))} />
            <Button title="Next month" iconOnly style={nav} onPress={() => select(month(1))} />
            <Button title="Calendar view" icon={mode} iconOnly style={nav} onPress={() => calendar.showMenu(true)} />
          </View>
          {mode !== "List" && <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(name =>
              <Text key={name} style={[s.muted, { width: "14.2857%", textAlign: "center", fontSize: 12, lineHeight: 20 }]}>{name}</Text>)}
            {Array.from({ length: calendar.offset }, (_, i) => <View key={"blank" + i} style={{ width: "14.2857%" }} />)}
            {calendar.days.map(day => <Pressable key={day.start} accessibilityLabel={day.description}
              accessibilityRole="button" accessibilityState={{ selected: day.start === date }} onPress={() => select(day.start)}
              style={{ height: mode === "Details" && day.events.length > 1 ? 80 : calendar.height, width: "14.2857%", alignItems: "center", padding: 1, gap: 3 }}>
              <View style={{ height: 34, width: 34, alignItems: "center", justifyContent: "center", borderRadius: 17,
                borderColor: accent, borderWidth: day.start === calendar.today ? 2 : 0,
                backgroundColor: date === day.start ? "#4f46e5" : "transparent" }}>
                <Text style={[s.text, { fontSize: 16 }, date === day.start && { color: "white", fontWeight: "600" }]}>{day.number}</Text>
              </View>
              <View style={{ width: "100%", flexDirection: mode === "Compact" ? "row" : "column", justifyContent: "center", alignItems: "center", gap: 2 }}>
                {day.events.slice(0, mode === "Details" ? 2 : 3).map((e, i) =>
                  mode === "Details" ? <Text key={i} numberOfLines={1}
                    style={[s.text, { backgroundColor: colorOf(e) + "33", fontSize: 11, lineHeight: 18, width: "100%",
                      paddingHorizontal: 2, borderRadius: 5, borderLeftWidth: 3, borderLeftColor: colorOf(e) }]}>{e.title}</Text>
                    : <View key={i} style={{ backgroundColor: colorOf(e), width: mode === "Compact" ? 5 : "80%", height: 5, borderRadius: 3 }} />)}
              </View>
            </Pressable>)}
          </View>}
        </View>
        {!sources.length && <Text style={s.muted}>No writable calendar. Enable a calendar account and refresh.</Text>}
        {!calendar.agenda.length && <Text style={[s.muted, panel, { textAlign: "center", padding: 22 }]}>No events scheduled{"\n"}Choose another date or add an event.</Text>}
        {calendar.agenda.map(day => <View key={day.start} style={{ gap: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text style={[s.text, { fontSize: 19, fontWeight: "600" }]}>{dayLabel(day.start)}</Text>
            <Text style={s.muted}>{day.events.length} {day.events.length === 1 ? "event" : "events"}</Text>
          </View>
          {!day.events.length && <Text style={[s.muted, panel, { textAlign: "center", padding: 22 }]}>No events scheduled{"\n"}Choose another date or add an event.</Text>}
          {day.events.map(event => <Pressable key={event.id + "-" + event.start} disabled={!event.editable}
            style={[panel, { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14 }]} onPress={() => calendar.edit(event)}>
            <View style={{ borderRadius: 2, width: 4, height: "85%", backgroundColor: colorOf(event) }} />
            <View style={{ flex: 1 }}>
              <Text style={s.muted}>{summary(event)}</Text>
              <Text style={[s.text, { fontWeight: "600", fontSize: 18 }]}>{event.title || "Untitled"}</Text>
              <Text style={s.muted}>{[event.calendar, event.location, !event.editable && "Read only"].filter(Boolean).join("  \u00b7  ")}</Text>
            </View>
            {event.editable && <Text style={[s.muted, { fontSize: 24 }]}>{"\u203a"}</Text>}
          </Pressable>)}
        </View>)}
      </ScrollView>
      {draft && <Sheet title={draft.id ? "Edit event" : "Add event"} close={close} footer={<>
        <Button title="Cancel" onPress={close} />
        <Button title="Save" disabled={!calendar.valid} variant="primary" onPress={() => act("save")} />
      </>}>
        <TextInput style={s.input} accessibilityLabel="Title" placeholder="Title" placeholderTextColor={s.muted.color}
          value={draft.title} onChangeText={title => patch({ title })} />
        <TextInput style={s.input} accessibilityLabel="Location" placeholder="Location" placeholderTextColor={s.muted.color}
          value={draft.location} onChangeText={location => patch({ location })} />
        {!draft.id && sources.map(source => <Button key={source.id} title={source.name} icon="Calendar"
          variant={draft.source === source.id ? "primary" : "secondary"} onPress={() => patch({ source: source.id })} />)}
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Text style={s.text}>All day</Text><Switch value={draft.allDay} onValueChange={allDay => patch({ allDay })} />
        </View>
        {(["start", "end"] as const).map(key => <View key={key} style={{ gap: 6 }}>
          <Text style={s.text}>{key === "start" ? "Starts" : draft.allDay ? "Ends (exclusive)" : "Ends"}</Text>
          <Button title={new Date(draft[key]).toLocaleDateString()} icon="Calendar" onPress={() => setPicker({ key, type: "date" })} />
          {!draft.allDay && <Button title={new Date(draft[key]).toLocaleTimeString()} icon="Choose time"
            onPress={() => setPicker({ key, type: "time" })} />}
        </View>)}
        {picker && <DateTimePicker value={new Date(draft[picker.key])} mode={picker.type} onChange={(event, value) => {
          if (Platform.OS === "android") {
            setPicker(undefined);
          }
          if (event.type === "set" && value) {
            patch({ [picker.key]: +value });
          }
        }} />}
        {draft.end <= draft.start && <Text style={s.error}>End must follow start.</Text>}
        {draft.id && <Button title="Delete" danger onPress={() => Alert.alert("Delete " + draft.title + "?",
          "This also deletes it from your phone.", [{ text: "Cancel" }, { text: "Delete", style: "destructive", onPress: () => act("delete") }])} />}
      </Sheet>}
    </>}
  </DeviceScreen>;
}
