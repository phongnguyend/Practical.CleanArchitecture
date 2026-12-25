import { randomUUID } from 'node:crypto';
import { test, expect, writes, json } from '../support/fixtures.js';
import type { User } from '../support/models.js';

type Group = { name: string; permissions: { key: string; label: string }[] };
type Grants = { groups: Group[]; permissions: string[] };

test('role permissions replace, validate and combine grants @writes', async ({ api, data }) => {
  writes();
  const groups = await json<Group[]>(await api.get('permissions'));
  const keys = groups.flatMap(group => group.permissions.map(item => item.key));
  expect(new Set(keys).size).toBe(keys.length);
  expect(keys).toContain('UpdateProduct');
  expect(await json(await api.get('me/permissions'))).toBeInstanceOf(Array);
  const user = await data.create<User>('users', { userName: data.prefix, email: `${data.prefix}@example.invalid` });
  const role = await data.create('roles', { name: `${data.prefix}-role` });
  const second = await data.create('roles', { name: `${data.prefix}-second` });
  const path = `roles/${role.id}/permissions`;
  const users = `users/${user.id}/permissions`;
  const read = async () => json<Grants>(await api.get(path));
  const save = async (permissions: string[], expectedPermissions?: string[]) =>
    (await api.put(path, { data: { permissions, expectedPermissions } })).status();
  expect(await read()).toEqual({ groups, permissions: [] });
  expect((await api.get(`roles/${randomUUID()}/permissions`)).status()).toBe(404);
  expect((await api.get(`users/${randomUUID()}/permissions`)).status()).toBe(404);
  const key = 'UpdateProduct';
  expect(await save([key, key], [])).toBe(204);
  expect(await save([key], [])).toBe(204);
  expect(await save([], [])).toBe(409);
  expect(await save(['Unknown'])).toBe(400);
  expect((await api.put(path, { data: {} })).status()).toBe(400);
  expect((await read()).permissions).toEqual([key]);
  expect((await api.put(`roles/${second.id}/permissions`, { data: { permissions: [key] } })).status()).toBe(204);
  for (const item of [role, second]) {
    expect((await api.put(`roles/${item.id}/users/${user.id}`)).status()).toBe(204);
  }
  expect(await json(await api.get(users))).toEqual([{ key, roles: [role.name, second.name] }]);
  expect(await save([], [key])).toBe(204);
  expect((await read()).permissions).toEqual([]);
  expect(await json(await api.get(users))).toEqual([{ key, roles: [second.name] }]);
});
