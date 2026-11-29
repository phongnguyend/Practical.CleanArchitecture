import { api, download, PickedFile, upload } from "../../core/services";
import {
  configurationentriesPayload,
  ConfigurationEntry,
  parseConfigurationEntry,
} from "./model";
export const configurationentriesRepository = (groupId: string) => ({
  list: async () =>
    (
      (await api(
        `configurationgroups/${encodeURIComponent(groupId)}/entries`,
      )) as Record<string, unknown>[]
    ).map(parseConfigurationEntry),
  get: async (id: string) =>
    parseConfigurationEntry(
      await api(`configurationgroups/${encodeURIComponent(groupId)}/entries/${encodeURIComponent(id)}`),
    ),
  remove: async (id: string) => {
    await api(`configurationgroups/${encodeURIComponent(groupId)}/entries/${encodeURIComponent(id)}`, "DELETE");
  },
  save: async (value: ConfigurationEntry, file: PickedFile | null) => {
    await api(
      `configurationgroups/${encodeURIComponent(groupId)}/entries` +
        (value.id ? "/" + encodeURIComponent(value.id) : ""),
      value.id ? "PUT" : "POST",
      configurationentriesPayload({ ...value, groupId }),
    );
  },
});
export const importRecords = (file: PickedFile, groupId: string) =>
  upload(
    `configurationgroups/${encodeURIComponent(groupId)}/entries/ImportExcel`,
    file,
  );
export const ExportAsExcel = (groupId: string) =>
  download(
    `configurationgroups/${encodeURIComponent(groupId)}/entries/ExportAsExcel`,
    "ConfigurationEntries.xlsx",
  );
