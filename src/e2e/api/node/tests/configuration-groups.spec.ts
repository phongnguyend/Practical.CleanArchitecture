import { randomUUID } from 'node:crypto';
import { test, expect, writes, json } from '../support/fixtures.js';
import type { ConfigurationEntry, RecordModel } from '../support/models.js';

test('configuration groups enforce membership and isolate Excel export/import @writes', async ({ api, data }) => {
  writes();
  const path = 'configurationgroups';
  const first = await data.create<RecordModel>(path, { name: `${data.prefix}-first` });
  const second = await data.create<RecordModel>(path, { name: `${data.prefix}-second` });
  const entries = `${path}/${first.id}/entries`;
  const otherEntries = `${path}/${second.id}/entries`;
  const missingEntries = `${path}/${randomUUID()}/entries`;
  const values = { key: `${data.prefix}-setting`, value: 'group-only', description: 'Group isolation', isSensitive: false };
  expect((await api.get(missingEntries)).status()).toBe(404);
  expect((await api.post(missingEntries, { data: values })).status()).toBe(404);
  expect((await api.get(`${missingEntries}/ExportAsExcel`)).status()).toBe(404);
  expect((await api.post(path, { data: { name: ' ' } })).status()).toBe(400);
  expect((await api.post(path, { data: { name: first.name } })).status()).toBe(409);
  data.watch(entries);
  const entry = await json<ConfigurationEntry>(await api.post(entries, { data: values }));
  expect(entry.groupId).toBe(first.id);
  expect((await api.delete(`${path}/${first.id}`)).status()).toBe(409);
  expect(await json<ConfigurationEntry[]>(await api.get(otherEntries))).toEqual([]);
  expect((await api.get(`${otherEntries}/${entry.id}`)).status()).toBe(404);
  expect((await api.put(`${otherEntries}/${entry.id}`, { data: { ...values, groupId: second.id } })).status()).toBe(404);
  expect((await api.delete(`${otherEntries}/${entry.id}`)).status()).toBe(404);
  expect((await api.put(`${entries}/${entry.id}`, { data: { ...entry, groupId: second.id } })).status()).toBe(400);
  expect((await api.post(entries, { data: { ...values, groupId: second.id } })).status()).toBe(400);
  const renamed = await json<RecordModel>(await api.put(`${path}/${first.id}`, { data: { name: `${data.prefix}-renamed` } }));
  expect(renamed.name).toBe(`${data.prefix}-renamed`);
  const file = await api.get(`${entries}/ExportAsExcel`);
  expect(file.ok()).toBeTruthy();
  const preview = await json<ConfigurationEntry[]>(await api.post(`${otherEntries}/ImportExcel`, {
    multipart: { formFile: { name: 'settings.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: await file.body() } },
  }));
  expect(preview).toEqual([expect.objectContaining({ key: values.key, groupId: second.id })]);
  // Import remains a preview; it must not create entries in either group.
  expect(await json<ConfigurationEntry[]>(await api.get(otherEntries))).toEqual([]);
  expect(await json<ConfigurationEntry>(await api.get(`${entries}/${entry.id}`))).toMatchObject({ id: entry.id, groupId: first.id });
  await data.remove(entries, entry.id);
});
