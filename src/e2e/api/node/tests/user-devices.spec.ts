import { randomUUID } from 'node:crypto';
import { test, expect, json, writes } from '../support/fixtures.js';

type Device = { id: string; deviceName: string; revokedAt?: string | null };
const path = 'me/devices';

test('device list excludes installation identifiers and rejects invalid registrations', async ({ api }) => {
  const devices = await json<Device[]>(await api.get(path));
  expect(Array.isArray(devices)).toBe(true);
  for (const device of devices) {
    expect(device).not.toHaveProperty('deviceIdentifier');
    expect(device).not.toHaveProperty('userId');
  }
  const response = await api.post(path, { data: {
    deviceIdentifier: randomUUID(), deviceName: ' ', deviceType: 'Browser', applicationName: 'Playwright',
  } });
  expect(response.status()).toBe(400);
});

test('concurrent registration, rename and revocation on a disposable account @writes', async ({ api }) => {
  writes();
  test.skip(process.env.API_DEVICE_WRITES !== '1', 'Requires a disposable account because revoked registrations are retained.');
  const data = {
    deviceIdentifier: randomUUID(), deviceName: 'Test browser', deviceType: 'Browser', applicationName: 'Playwright',
  };
  const register = async () => json<Device>(await api.post(path, { data }));
  const [first, second] = await Promise.all([register(), register()]);
  expect(first.id).toBeTruthy();
  expect(second.id).toBe(first.id);
  const devicePath = path + '/' + first.id;
  expect((await api.put(devicePath, { data: { deviceName: 'Renamed browser' } })).status()).toBe(204);
  await register();
  const devices = await json<Device[]>(await api.get(path));
  expect(devices.filter(device => device.id === first.id)).toEqual([
    expect.objectContaining({ deviceName: 'Renamed browser', revokedAt: null }),
  ]);
  expect((await api.delete(devicePath)).status()).toBe(204);
  const revoked = await register();
  expect(revoked.id).toBe(first.id);
  expect(revoked.revokedAt).toBeTruthy();
  expect((await api.put(devicePath, { data: { deviceName: 'Ignored' } })).status()).toBe(404);
});
