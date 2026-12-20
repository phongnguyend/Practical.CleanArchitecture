import { useMemo, useState } from "react";
import { ConfigurationGroups, ConfigurationGroup } from "./ConfigurationGroups";
import { auditSnapshot } from "../../shared/models/record";
import { ImportButton } from "../../shared/ui/ImportButton";
import { RecordPage } from "../../shared/ui/RecordPage";
import { Button } from "../../shared/ui/ui";
import {
  ConfigurationEntryDetails,
  ConfigurationEntryHistory,
  ConfigurationEntrySummary,
} from "./ConfigurationEntryDetails";
import { ConfigurationEntryForm } from "./ConfigurationEntryForm";
import * as service from "./api";
import {
  emptyConfigurationEntry,
  parseConfigurationEntry,
  validateConfigurationEntry,
} from "./model";
export default function ConfigurationEntryScreen() {
  const [group, setGroup] = useState<ConfigurationGroup | null>(null);
  return group ? (
    <Entries key={group.id} group={group} back={() => setGroup(null)} />
  ) : (
    <ConfigurationGroups open={setGroup} />
  );
}
function Entries({
  group,
  back,
}: {
  group: ConfigurationGroup;
  back: () => void;
}) {
  const repository = useMemo(
    () => service.configurationentriesRepository(group.id),
    [group.id],
  );
  return (
    <RecordPage
      title={`Configuration Entries (${group.name})`}
      leading={<Button title="Back to groups" iconOnly icon="Back" onPress={back} />}
      repository={repository}
      empty={() => ({ ...emptyConfigurationEntry(), groupId: group.id })}
      label={(value) => value.key}
      searchText={(value) => JSON.stringify(value)}
      validate={validateConfigurationEntry}
      Form={ConfigurationEntryForm}
      Details={ConfigurationEntryDetails}
      Summary={ConfigurationEntrySummary}
      History={(entry) => (
        <ConfigurationEntryHistory
          value={parseConfigurationEntry(auditSnapshot(entry))}
          changed={entry.highLight}
        />
      )}
      toolbar={(actions) => (
        <>
          <ImportButton
            suffix=".xlsx"
            submit={(file) => service.importRecords(file, group.id)}
            done={async () => {
              await actions.reload();
              actions.notify("Import processed");
            }}
          />
          <Button
            title="Export XLSX"
            onPress={() =>
              void actions.run(() => service.ExportAsExcel(group.id))
            }
          />
        </>
      )}
    />
  );
}
