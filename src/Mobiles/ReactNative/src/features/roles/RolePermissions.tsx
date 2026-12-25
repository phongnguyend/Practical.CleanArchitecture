import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { api } from "../../core/services";
import { Input } from "../../shared/ui/fields";
import { Button, useStyles } from "../../shared/ui/ui";

type Group = { name: string; permissions: { key: string; label: string }[] };
type Grants = { groups: Group[]; permissions: string[] };

export function RolePermissions({ roleId }: { roleId: string }) {
  const s = useStyles();
  const [data, setData] = useState<Grants>();
  const [selected, setSelected] = useState(new Set<string>());
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const dirty = data && (selected.size !== data.permissions.length || data.permissions.some(key => !selected.has(key)));

  const search = query.trim().toLowerCase();
  const groups = data?.groups.map(group => ({
    ...group,
    visible: group.permissions.filter(item => (group.name + " " + item.label).toLowerCase().includes(search)),
  })).filter(group => group.visible.length > 0);

  async function request(save: boolean) {
    if (busy) {
      return;
    }
    setBusy(true);
    setMessage("");
    const path = `roles/${roleId}/permissions`;
    try {
      if (save && data) {
        const permissions = Array.from(selected);
        await api(path, "PUT", { permissions, expectedPermissions: data.permissions });
        setData({ ...data, permissions });
        setMessage("Permissions saved.");
      } else {
        const loaded: Grants = await api(path);
        setData(loaded);
        setSelected(new Set(loaded.permissions));
      }
    } catch {
      setMessage("Check your access and reload permissions before trying again.");
    } finally {
      setBusy(false);
    }
  }

  function checkbox(label: string, keys: string[]) {
    const checked = keys.every(key => selected.has(key));
    return (
      <Pressable key={label} accessibilityRole="checkbox" accessibilityState={{ checked, disabled: busy }}
        accessibilityLabel={label} disabled={busy} style={{ flexDirection: "row", gap: 12, alignItems: "center", minHeight: 46 }}
        onPress={() => {
          const next = new Set(selected);
          for (const key of keys) {
            if (checked) {
              next.delete(key);
            } else {
              next.add(key);
            }
          }
          setSelected(next);
          setMessage("");
        }}>
        <View style={{ width: 22, height: 22, borderWidth: 1, borderRadius: 5, alignItems: "center",
          justifyContent: "center", backgroundColor: checked ? "#4f46e5" : "transparent", borderColor: checked ? "#4f46e5" : "#8896aa" }}>
          {checked && <Text style={{ color: "white" }}>✓</Text>}
        </View>
        <Text style={[s.text, { flex: 1 }]}>{label}</Text>
      </Pressable>
    );
  }

  return (
    <View style={{ gap: 12, borderTopWidth: 1, borderColor: s.card.borderColor, paddingTop: 16 }}>
      <Text style={s.heading}>Permissions</Text>
      <Button title={data ? "Reload permissions" : "Manage permissions"} icon={data ? "Refresh" : "Roles"}
        disabled={busy || dirty} onPress={() => request(false)} />
      {data && <Input label="Filter permissions" value={query} onChange={setQuery} />}
      {groups?.length === 0 && <Text style={s.muted}>No matching permissions.</Text>}
      {groups?.map(group => (
        <View key={group.name} style={{ borderTopWidth: 1, borderColor: s.card.borderColor, paddingTop: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text style={[s.text, { fontWeight: "700", flex: 1 }]}>{group.name}</Text>
            <Text style={s.muted}>{group.permissions.filter(item => selected.has(item.key)).length} / {group.permissions.length}</Text>
          </View>
          {checkbox(group.visible.length === group.permissions.length ? "Select all" : "Select matches", group.visible.map(item => item.key))}
          {group.visible.map(item => checkbox(item.label, [item.key]))}
        </View>
      ))}
      {data && (
        <>
          <Text style={s.muted}>{selected.size} selected</Text>
          {dirty && (
            <Button title="Discard changes" icon="Cancel" disabled={busy} onPress={() => {
              setSelected(new Set(data.permissions));
              setMessage("");
            }} />
          )}
          <Button title="Save permissions" icon="Save" variant="primary" disabled={busy || !dirty} onPress={() => request(true)} />
        </>
      )}
      {(busy || !!message) && <Text accessibilityLiveRegion="polite" style={s.text}>{busy ? "Please wait..." : message}</Text>}
    </View>
  );
}
