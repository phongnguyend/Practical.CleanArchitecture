import { Text } from "react-native";
import { api } from "../../core/services";
import { Input } from "../../shared/ui/fields";
import { RecordPage } from "../../shared/ui/RecordPage";
import { Button, useStyles } from "../../shared/ui/ui";
export type ConfigurationGroup = { id: string; name: string };
const path = "configurationgroups";
const repository = {
  list: async () => (await api(path)) as ConfigurationGroup[],
  get: async (id: string) => (await api(`${path}/${id}`)) as ConfigurationGroup,
  save: async (group: ConfigurationGroup) => {
    await api(
      path + (group.id ? `/${group.id}` : ""),
      group.id ? "PUT" : "POST",
      { name: group.name.trim() },
    );
  },
  remove: async (id: string) => {
    await api(`${path}/${id}`, "DELETE");
  },
};
export function ConfigurationGroups({
  open,
}: {
  open: (group: ConfigurationGroup) => void;
}) {
  const styles = useStyles();
  return (
    <RecordPage
      title="Configuration Groups"
      createTitle="Add group"
      showSummary={false}
      repository={repository}
      empty={() => ({ id: "", name: "" })}
      label={(group) => group.name}
      searchText={(group) => group.name}
      validate={(group) =>
        !group.name.trim()
          ? "Group name is required."
          : group.name.trim().length > 200
            ? "Group name must be at most 200 characters."
            : undefined
      }
      Form={({ value, change, busy }) => (
        <Input
          label="Group name"
          value={value.name}
          onChange={(name) => change({ ...value, name })}
          disabled={busy}
        />
      )}
      Summary={({ value }) => <Text style={styles.text}>{value.name}</Text>}
      Details={({ value }) => <Text style={styles.text}>{value.name}</Text>}
      primaryAction={(value, busy) => (
        <Button title="View entries" icon="View" variant="primary" disabled={busy} onPress={() => open(value)} />
      )}
    />
  );
}
